/**
 * LexiBlade V12 Phase 3 — 全场景 AI 助教问答台核心引擎（原生 ESM，零外部依赖）
 * - 多会话持久化（localStorage: lexiblade_ai_tutor_sessions_v1，最多 6 会话 × 30 消息）
 * - 上下文语境感知 + 零未授权偷跑 Token + PKCE 轻授权续发
 * - 严格防 XSS 的安全 Markdown 渲染（先转义再受控替换）
 * - 流式增量更新（避免整棵 DOM 闪烁）+ 401/模型不可用/长度截断/中止恢复
 */

import {
  streamClarvyChat,
  getAuthState,
  getSelectedModelKey,
  setSelectedModelKey,
  getModelPreset,
  estimateTokens,
  trackClarvyEvent,
  buildTutorChatMessages,
  buildTutorQuickPrompts,
  extractSpeakableEnglish,
  formatTutorContextBadge,
  buildClarvyExternalUrl
} from './clarvy-ai-client.js';
import { copyTextSafe } from './clarvy-growth.js';

const STORAGE_SESSIONS_KEY = 'lexiblade_ai_tutor_sessions_v1';
const MAX_SESSIONS = 6;
const MAX_MESSAGES_PER_SESSION = 30;
const MAX_CLEARED_SESSIONS = 30;
const DEFAULT_MAX_TOKENS = 3072;
const LARGE_RETRY_MAX_TOKENS = 6144;

let callbacks = {};
let sessionsLoaded = false;
let pendingHydrateAfterStream = false;
let activeAbortController = null;
let boundRootEl = null;
let uidCounter = 0;

const state = {
  sessions: [],
  activeSessionId: '',
  clearedSessions: {},
  context: null,
  hasPinnedWord: false,
  includeContext: true,
  draftText: '',
  streaming: false,
  streamingModelKey: 'auto',
  liveContent: '',
  liveReasoning: '',
  error: null, // { code, message, canFallbackAuto, canRetryLargerTokens }
  lastQuickPrompts: []
};

/* ============================================================================
 * Safe Utilities & Escaping (Zero-XSS Foundation)
 * ============================================================================ */

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function nextId(prefix = 't') {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter.toString(36)}`;
}

function formatTokenNum(num) {
  const n = Math.max(0, Math.round(Number(num) || 0));
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  return n.toLocaleString('en-US');
}

function notify(message, tone = 'info') {
  if (typeof callbacks.onNotify === 'function') {
    try {
      callbacks.onNotify(message, tone);
    } catch {
      // Ignore notification errors
    }
  }
}

function requestRender() {
  if (typeof callbacks.onRequestRender === 'function') {
    try {
      callbacks.onRequestRender();
    } catch {
      // Ignore render callback errors
    }
  }
}

function getRootEl() {
  if (boundRootEl && (typeof document === 'undefined' || document.contains(boundRootEl))) {
    return boundRootEl;
  }
  if (typeof document !== 'undefined') {
    return document.getElementById('v10-ai-drawer-root');
  }
  return null;
}

function deriveSessionTitle(text = '', context = null) {
  const clean = String(text || '')
    .replace(/[*_`>#\-\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean) {
    return clean.length > 18 ? `${clean.slice(0, 17).trimEnd()}…` : clean;
  }
  const activeWord = context?.activeWord?.word;
  if (activeWord) {
    return `关于 ${String(activeWord).trim().slice(0, 14)}`;
  }
  return '新对话';
}

/* ============================================================================
 * LocalStorage Multi-Session Persistence
 * ============================================================================ */

function createBlankSession() {
  const now = Date.now();
  return {
    id: nextId('ts'),
    title: '新对话',
    createdAt: now,
    updatedAt: now,
    messages: []
  };
}

function sanitizeStoredMessage(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const role = raw.role === 'assistant' ? 'assistant' : raw.role === 'user' ? 'user' : '';
  if (!role) return null;
  const content = typeof raw.content === 'string' ? raw.content : '';
  if (!content.trim()) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : nextId('tm'),
    role,
    content,
    reasoning: role === 'assistant' && typeof raw.reasoning === 'string' ? raw.reasoning : '',
    model: role === 'assistant' && typeof raw.model === 'string' ? raw.model : '',
    createdAt: Number(raw.createdAt) || Date.now()
  };
}

function sanitizeStoredSession(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' && raw.id ? raw.id : nextId('ts');
  const rawMsgs = Array.isArray(raw.messages) ? raw.messages : [];
  const messages = rawMsgs
    .map(sanitizeStoredMessage)
    .filter(Boolean)
    .slice(-MAX_MESSAGES_PER_SESSION);
  const title =
    typeof raw.title === 'string' && raw.title.trim()
      ? raw.title.trim().slice(0, 28)
      : messages.length
        ? deriveSessionTitle(messages[0].content)
        : '新对话';
  return {
    id,
    title,
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Date.now(),
    messages
  };
}

function getLocalStorageSafe() {
  try {
    const ls = globalThis?.localStorage;
    if (ls && typeof ls.getItem === 'function' && typeof ls.setItem === 'function') {
      return ls;
    }
  } catch {
    // Restricted storage environment
  }
  return null;
}

function sanitizeClearedSessions(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries = [];
  for (const [k, v] of Object.entries(raw)) {
    const id = String(k || '').trim();
    const ts = Math.round(Number(v));
    if (id && Number.isFinite(ts) && ts > 0) {
      entries.push([id, ts]);
    }
  }
  entries.sort((a, b) => b[1] - a[1]);
  const out = {};
  for (const [id, ts] of entries.slice(0, MAX_CLEARED_SESSIONS)) {
    out[id] = ts;
  }
  return out;
}

function readStoredSessionsBundle() {
  const ls = getLocalStorageSafe();
  if (!ls) return null;
  try {
    const raw = ls.getItem(STORAGE_SESSIONS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const sessions = Array.isArray(parsed.sessions)
      ? parsed.sessions.map(sanitizeStoredSession).filter(Boolean).slice(0, MAX_SESSIONS)
      : [];
    const clearedSessions = sanitizeClearedSessions(parsed.clearedSessions);
    const activeSessionId = typeof parsed.activeSessionId === 'string' ? parsed.activeSessionId : '';
    return { sessions, clearedSessions, activeSessionId };
  } catch {
    return null;
  }
}

function ensureSessionsLoaded() {
  if (sessionsLoaded && state.sessions.length > 0) {
    if (!state.sessions.some((s) => s.id === state.activeSessionId)) {
      state.activeSessionId = state.sessions[0].id;
    }
    return;
  }
  sessionsLoaded = true;

  const stored = readStoredSessionsBundle();
  if (stored) {
    state.clearedSessions = stored.clearedSessions;
    if (stored.sessions.length > 0) {
      state.sessions = stored.sessions;
      state.activeSessionId = stored.sessions.some((s) => s.id === stored.activeSessionId)
        ? stored.activeSessionId
        : stored.sessions[0].id;
      return;
    }
  } else {
    state.clearedSessions = {};
  }

  const initial = createBlankSession();
  state.sessions = [initial];
  state.activeSessionId = initial.id;
}

function notifySessionsChanged(reason) {
  const cleanReason = typeof reason === 'string' ? reason.trim() : '';
  if (!cleanReason) return;
  if (typeof callbacks.onSessionsChanged === 'function') {
    try {
      callbacks.onSessionsChanged(cleanReason);
    } catch {
      // Ignore sync notification callback errors
    }
  }
}

function persistSessions(notifyReason = '') {
  const ls = getLocalStorageSafe();
  if (!ls) return;

  // Enforce limits in place without replacing session object references
  if (state.sessions.length > MAX_SESSIONS) {
    state.sessions.length = MAX_SESSIONS;
  }
  for (const s of state.sessions) {
    if (!Array.isArray(s.messages)) {
      s.messages = [];
    } else if (s.messages.length > MAX_MESSAGES_PER_SESSION) {
      s.messages = s.messages.slice(-MAX_MESSAGES_PER_SESSION);
    }
  }
  state.clearedSessions = sanitizeClearedSessions(state.clearedSessions);

  const payload = {
    version: 1,
    activeSessionId: state.activeSessionId,
    sessions: state.sessions,
    clearedSessions: state.clearedSessions
  };

  try {
    ls.setItem(STORAGE_SESSIONS_KEY, JSON.stringify(payload));
  } catch {
    // Quota fallback: strip reasoning blocks and keep fewer sessions
    try {
      const compactSessions = state.sessions.slice(0, 3).map((s) => ({
        ...s,
        messages: s.messages.slice(-16).map((m) => ({
          ...m,
          reasoning: ''
        }))
      }));
      ls.setItem(
        STORAGE_SESSIONS_KEY,
        JSON.stringify({
          version: 1,
          activeSessionId: compactSessions.some((s) => s.id === state.activeSessionId)
            ? state.activeSessionId
            : compactSessions[0]?.id || '',
          sessions: compactSessions,
          clearedSessions: state.clearedSessions
        })
      );
    } catch {
      // Storage completely unavailable or full; ignore safely
    }
  }

  notifySessionsChanged(notifyReason);
}

function mergeStorageSessionsIntoMemory() {
  const stored = readStoredSessionsBundle();
  if (!stored) return;

  const mergedCleared = { ...state.clearedSessions };
  for (const [id, ts] of Object.entries(stored.clearedSessions || {})) {
    mergedCleared[id] = Math.max(Number(mergedCleared[id]) || 0, Number(ts) || 0);
  }
  state.clearedSessions = sanitizeClearedSessions(mergedCleared);

  const byId = new Map();
  const upsert = (src) => {
    if (!src || !src.id) return;
    const clearedAt = Number(state.clearedSessions[src.id]) || 0;
    const existing = byId.get(src.id);
    if (!existing) {
      const msgs = (Array.isArray(src.messages) ? src.messages : [])
        .filter((m) => (Number(m.createdAt) || 0) > clearedAt)
        .slice(-MAX_MESSAGES_PER_SESSION);
      byId.set(src.id, {
        ...src,
        messages: msgs,
        updatedAt: Math.max(Number(src.updatedAt) || 0, clearedAt)
      });
      return;
    }
    const seen = new Set();
    const combined = [];
    for (const m of [...existing.messages, ...(Array.isArray(src.messages) ? src.messages : [])]) {
      if (!m || (Number(m.createdAt) || 0) <= clearedAt) continue;
      const key = m.id || `${m.role}:${m.createdAt}:${m.content.slice(0, 40)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(m);
    }
    combined.sort((a, b) => (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0));
    existing.messages = combined.slice(-MAX_MESSAGES_PER_SESSION);
    if (existing.messages.length === 0) {
      existing.title = '新对话';
    } else if (existing.title === '新对话' && src.title && src.title !== '新对话') {
      existing.title = src.title;
    }
    existing.createdAt = Math.min(Number(existing.createdAt) || Date.now(), Number(src.createdAt) || Date.now());
    existing.updatedAt = Math.max(Number(existing.updatedAt) || 0, Number(src.updatedAt) || 0, clearedAt);
  };

  for (const s of state.sessions) upsert(s);
  for (const s of stored.sessions) upsert(s);

  const activeId = state.activeSessionId;
  const mergedList = Array.from(byId.values()).sort((a, b) => {
    const aNonEmpty = a.messages.length > 0 ? 1 : 0;
    const bNonEmpty = b.messages.length > 0 ? 1 : 0;
    if (a.id === activeId && b.id !== activeId && aNonEmpty >= bNonEmpty) return -1;
    if (b.id === activeId && a.id !== activeId && bNonEmpty >= aNonEmpty) return 1;
    if (aNonEmpty !== bNonEmpty) return bNonEmpty - aNonEmpty;
    return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
  });

  if (mergedList.length > 0) {
    state.sessions = mergedList.slice(0, MAX_SESSIONS);
    if (!state.sessions.some((s) => s.id === state.activeSessionId)) {
      state.activeSessionId = state.sessions[0].id;
    }
  }
}

export function reloadTutorSessionsFromStorage() {
  if (state.streaming) {
    pendingHydrateAfterStream = true;
    return;
  }

  sessionsLoaded = true;
  const stored = readStoredSessionsBundle();
  state.clearedSessions = stored ? stored.clearedSessions : {};

  if (stored && stored.sessions.length > 0) {
    state.sessions = stored.sessions;
    if (stored.activeSessionId && stored.sessions.some((s) => s.id === stored.activeSessionId)) {
      state.activeSessionId = stored.activeSessionId;
    } else if (state.activeSessionId && stored.sessions.some((s) => s.id === state.activeSessionId)) {
      // Keep current active session if still present
    } else {
      state.activeSessionId = stored.sessions[0].id;
    }
  } else {
    const fresh = createBlankSession();
    state.sessions = [fresh];
    state.activeSessionId = fresh.id;
  }

  if (getRootEl()) {
    requestRender();
  }
}

function getActiveSession() {
  ensureSessionsLoaded();
  let session = state.sessions.find((s) => s.id === state.activeSessionId);
  if (!session) {
    session = state.sessions[0] || createBlankSession();
    if (!state.sessions.includes(session)) {
      state.sessions.unshift(session);
    }
    state.activeSessionId = session.id;
  }
  return session;
}

function createAndSelectNewSession() {
  ensureSessionsLoaded();
  const active = getActiveSession();
  // If current session is already empty, reuse it cleanly
  if (active.messages.length === 0) {
    state.error = null;
    notify('当前已是空白新对话', 'info');
    return active;
  }
  const fresh = createBlankSession();
  state.sessions.unshift(fresh);
  if (state.sessions.length > MAX_SESSIONS) {
    state.sessions = state.sessions.slice(0, MAX_SESSIONS);
  }
  state.activeSessionId = fresh.id;
  state.error = null;
  persistSessions();
  return fresh;
}

function clearActiveSession() {
  const session = getActiveSession();
  const now = Date.now();
  session.messages = [];
  session.title = '新对话';
  session.updatedAt = now;
  if (session.id) {
    state.clearedSessions = sanitizeClearedSessions({
      ...state.clearedSessions,
      [session.id]: now
    });
  }
  state.error = null;
  persistSessions('tutor_clear');
}

/* ============================================================================
 * Strict XSS-Safe Markdown Renderer
 * Always escapes HTML FIRST before controlled tag replacements.
 * Supports: headings, paragraphs, unordered/ordered lists, bold, italic,
 * inline code, fenced code blocks, blockquotes, and GFM tables.
 * ============================================================================ */

function formatSafeInlineMarkdown(rawLine) {
  let safe = escapeHtml(rawLine);

  // Extract inline code spans first so markers inside code are untouched
  const codeTokens = [];
  safe = safe.replace(/`([^`\n]+?)`/g, (_m, codeBody) => {
    const token = `\u0000CODE${codeTokens.length}\u0000`;
    codeTokens.push(`<code class="v10-tutor-code">${codeBody}</code>`);
    return token;
  });

  // Bold **text**
  safe = safe.replace(/\*\*([^*\n]+?)\*\*/g, '<strong class="v10-tutor-hl">$1</strong>');

  // Italic *text* (avoid matching stray asterisks or already replaced tags)
  safe = safe.replace(/(^|[\s(>（【])\*([^*\n]+?)\*(?=[\s).,!?;:）】，。！？]|$)/g, '$1<em>$2</em>');

  // Restore inline code tokens
  for (let i = 0; i < codeTokens.length; i += 1) {
    safe = safe.replace(`\u0000CODE${i}\u0000`, codeTokens[i]);
  }
  return safe;
}

function isTableSeparatorLine(line) {
  return /^\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?$/.test(line.trim());
}

function splitTableCells(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  return trimmed.split('|').map((c) => c.trim());
}

function renderSafeTutorMarkdown(mdText) {
  const raw = String(mdText || '').replace(/\r\n/g, '\n').trim();
  if (!raw) return '';

  const lines = raw.split('\n');
  const blocks = [];
  let paraBuf = [];
  let ulBuf = [];
  let olBuf = [];
  let quoteBuf = [];
  let inCodeFence = false;
  let codeBuf = [];

  const flushPara = () => {
    if (!paraBuf.length) return;
    blocks.push(`<p class="v10-tutor-p">${paraBuf.map(formatSafeInlineMarkdown).join('<br />')}</p>`);
    paraBuf = [];
  };

  const flushUl = () => {
    if (!ulBuf.length) return;
    blocks.push(
      `<ul class="v10-tutor-ul">${ulBuf.map((it) => `<li>${formatSafeInlineMarkdown(it)}</li>`).join('')}</ul>`
    );
    ulBuf = [];
  };

  const flushOl = () => {
    if (!olBuf.length) return;
    blocks.push(
      `<ol class="v10-tutor-ol">${olBuf.map((it) => `<li>${formatSafeInlineMarkdown(it)}</li>`).join('')}</ol>`
    );
    olBuf = [];
  };

  const flushQuote = () => {
    if (!quoteBuf.length) return;
    blocks.push(
      `<blockquote class="v10-tutor-quote">${quoteBuf.map(formatSafeInlineMarkdown).join('<br />')}</blockquote>`
    );
    quoteBuf = [];
  };

  const flushCode = () => {
    blocks.push(`<pre class="v10-tutor-pre"><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
    codeBuf = [];
    inCodeFence = false;
  };

  const flushAll = () => {
    flushPara();
    flushUl();
    flushOl();
    flushQuote();
  };

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (inCodeFence) {
      if (trimmed.startsWith('```')) {
        flushCode();
      } else {
        codeBuf.push(rawLine);
      }
      continue;
    }

    if (trimmed.startsWith('```')) {
      flushAll();
      inCodeFence = true;
      codeBuf = [];
      continue;
    }

    if (!trimmed) {
      flushAll();
      continue;
    }

    // Horizontal rule
    if (/^[-*_]{3,}$/.test(trimmed)) {
      flushAll();
      blocks.push('<hr class="v10-tutor-hr" />');
      continue;
    }

    // Headings #..####
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      flushAll();
      const level = headingMatch[1].length;
      blocks.push(`<div class="v10-tutor-h is-h${level}">${formatSafeInlineMarkdown(headingMatch[2])}</div>`);
      continue;
    }

    // Markdown table: current line contains '|' and next line is separator
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
      flushAll();
      const headers = splitTableCells(trimmed);
      i += 2; // skip header & separator
      const rows = [];
      while (i < lines.length) {
        const rowLine = lines[i].trim();
        if (!rowLine || !rowLine.includes('|')) {
          i -= 1;
          break;
        }
        rows.push(splitTableCells(rowLine));
        i += 1;
      }
      const thHtml = headers.map((h) => `<th>${formatSafeInlineMarkdown(h)}</th>`).join('');
      const bodyHtml = rows
        .map((row) => {
          const cells = headers.map((_, colIdx) => `<td>${formatSafeInlineMarkdown(row[colIdx] || '')}</td>`).join('');
          return `<tr>${cells}</tr>`;
        })
        .join('');
      blocks.push(
        `<div class="v10-tutor-table-wrap"><table class="v10-tutor-table"><thead><tr>${thHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`
      );
      continue;
    }

    // Blockquote
    const quoteMatch = trimmed.match(/^>\s?(.*)$/);
    if (quoteMatch) {
      flushPara();
      flushUl();
      flushOl();
      quoteBuf.push(quoteMatch[1]);
      continue;
    }

    // Unordered list
    const ulMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (ulMatch) {
      flushPara();
      flushOl();
      flushQuote();
      ulBuf.push(ulMatch[1]);
      continue;
    }

    // Ordered list
    const olMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (olMatch) {
      flushPara();
      flushUl();
      flushQuote();
      olBuf.push(olMatch[1]);
      continue;
    }

    flushUl();
    flushOl();
    flushQuote();
    paraBuf.push(trimmed);
  }

  if (inCodeFence) {
    flushCode();
  }
  flushAll();
  return blocks.join('');
}

function formatSafeUserText(text) {
  return escapeHtml(String(text || '')).replace(/\r?\n/g, '<br />');
}

/* ============================================================================
 * Token Estimation & Error Card HTML
 * ============================================================================ */

function buildTutorEstimateText() {
  const preset = getModelPreset(getSelectedModelKey());
  const session = getActiveSession();
  const draft = state.draftText.trim();
  try {
    const msgs = buildTutorChatMessages({
      history: session.messages,
      userText: draft || '请解析当前英语知识点',
      context: state.context,
      includeContext: state.includeContext
    });
    const inputTok = Math.max(24, estimateTokens(msgs));
    if (!draft) {
      return `预估输入 ~${formatTokenNum(inputTok)} tok · ${preset.shortLabel}（${preset.rate}）`;
    }
    return `本次输入 ~${formatTokenNum(inputTok)} tok · ${preset.shortLabel}（${preset.rate}）`;
  } catch {
    return `${preset.shortLabel}（${preset.rate}）`;
  }
}

function buildTutorErrorHtml(errObj) {
  if (!errObj) return '';
  const code = String(errObj.code || 'ERROR');
  const message = String(errObj.message || '请求未能完成，请重试');

  if (code === 'ABORTED') {
    return `
      <div class="v10-ai-error-box is-muted" role="status">
        <div class="v10-ai-error-head"><strong>已停止本次回答</strong></div>
        <p class="v10-ai-error-msg">草稿与对话记录已完整保留，可随时重新生成。</p>
        <div class="v10-ai-error-actions">
          <button type="button" class="v10-ai-btn v10-ai-btn-sec v10-ai-btn-sm" data-tutor-action="retry-same">
            🔄 重新生成
          </button>
        </div>
      </div>
    `;
  }

  if (code === 'AUTH_EXPIRED' || code === 'AUTH_REQUIRED') {
    return `
      <div class="v10-ai-error-box is-warn" role="alert">
        <div class="v10-ai-error-head"><strong>授权已过期，问题与记录已保留</strong></div>
        <p class="v10-ai-error-msg">${escapeHtml(message)}。重新完成 PKCE 轻授权后将自动续发本题。</p>
        <div class="v10-ai-error-actions">
          <button type="button" class="v10-ai-btn v10-ai-btn-primary v10-ai-btn-sm" data-tutor-action="retry-reauth">
            ⚡ 一键重新授权并续发
          </button>
        </div>
      </div>
    `;
  }

  if (code === 'MODEL_UNAVAILABLE') {
    return `
      <div class="v10-ai-error-box is-warn" role="alert">
        <div class="v10-ai-error-head"><strong>所选模型当前暂不可用</strong></div>
        <p class="v10-ai-error-msg">${escapeHtml(message)}（绝不静默升级高价模型，请主动选择降级方案）：</p>
        <div class="v10-ai-error-actions">
          <button type="button" class="v10-ai-btn v10-ai-btn-primary v10-ai-btn-sm" data-tutor-action="retry-model" data-tutor-model="auto">
            ⚡ 切平台自动调度重试
          </button>
          <button type="button" class="v10-ai-btn v10-ai-btn-sec v10-ai-btn-sm" data-tutor-action="retry-model" data-tutor-model="deepseek-v4-flash">
            ⚡ 切 DeepSeek 0.5x 重试
          </button>
        </div>
      </div>
    `;
  }

  if (code === 'LENGTH_TRUNCATED') {
    return `
      <div class="v10-ai-error-box is-warn" role="alert">
        <div class="v10-ai-error-head"><strong>思考过程较长导致正文截断</strong></div>
        <p class="v10-ai-error-msg">${escapeHtml(message)}。可放宽单次输出上限至 6144 tok 重试。</p>
        <div class="v10-ai-error-actions">
          <button type="button" class="v10-ai-btn v10-ai-btn-primary v10-ai-btn-sm" data-tutor-action="retry-larger-tokens">
            ⚡ 放宽上限 (6144 tok) 重试
          </button>
          <button type="button" class="v10-ai-btn v10-ai-btn-sec v10-ai-btn-sm" data-tutor-action="retry-model" data-tutor-model="gpt-6-luna">
            ⚡ 切 Luna 0.2x 极速重试
          </button>
        </div>
      </div>
    `;
  }

  const quotaLink =
    code === 'QUOTA_EXCEEDED' || code === 'RATE_LIMITED'
      ? `
        <a
          class="v10-ai-btn v10-ai-btn-ghost v10-ai-btn-sm"
          href="${escapeHtml(buildClarvyExternalUrl('ai_tutor_quota'))}"
          target="_blank"
          rel="noopener noreferrer"
        >
          查看从简额度 ↗
        </a>
      `
      : '';

  return `
    <div class="v10-ai-error-box is-danger" role="alert">
      <div class="v10-ai-error-head"><strong>回答遇到异常</strong></div>
      <p class="v10-ai-error-msg">${escapeHtml(message)}</p>
      <div class="v10-ai-error-actions">
        <button type="button" class="v10-ai-btn v10-ai-btn-sec v10-ai-btn-sm" data-tutor-action="retry-same">
          🔄 重试
        </button>
        ${quotaLink}
      </div>
    </div>
  `;
}

/* ============================================================================
 * Live Streaming DOM Patching (Flicker-Free)
 * ============================================================================ */

function scrollThreadToBottom(root, force = false) {
  const thread = root?.querySelector('[data-tutor-thread]');
  if (!thread) return;
  const distFromBottom = thread.scrollHeight - thread.scrollTop - thread.clientHeight;
  if (force || distFromBottom < 140) {
    thread.scrollTop = thread.scrollHeight;
  }
}

function updateLiveTutorDom() {
  const root = getRootEl();
  if (!root) return;

  const bodyEl = root.querySelector('[data-tutor-live-body]');
  if (bodyEl) {
    bodyEl.innerHTML = state.liveContent
      ? renderSafeTutorMarkdown(state.liveContent)
      : '<p class="v10-ai-stream-wait"><span class="v10-ai-pulse-dot" aria-hidden="true"></span>AI 助教正在思考并生成回复…</p>';
  }

  if (state.liveReasoning) {
    let rEl = root.querySelector('[data-tutor-live-reasoning]');
    if (!rEl) {
      const host = root.querySelector('[data-tutor-live-reasoning-host]');
      if (host) {
        host.innerHTML = `
          <details class="v10-ai-reasoning v10-tutor-reasoning">
            <summary>查看模型推理过程…</summary>
            <div class="v10-ai-reasoning-body" data-tutor-live-reasoning></div>
          </details>
        `;
        rEl = root.querySelector('[data-tutor-live-reasoning]');
      }
    }
    if (rEl) {
      rEl.textContent = state.liveReasoning;
    }
  }

  scrollThreadToBottom(root, false);
}

function updateTutorEstimateInPlace(rootEl) {
  const root = rootEl || getRootEl();
  if (!root) return;
  const estEl = root.querySelector('[data-tutor-estimate]');
  if (estEl) {
    estEl.textContent = buildTutorEstimateText();
  }
}

/* ============================================================================
 * Context Management
 * ============================================================================ */

function mergeLiveContext(overrideCtx = null, forceRefresh = false) {
  let live = null;
  if (typeof callbacks.getLearningContext === 'function') {
    try {
      live = callbacks.getLearningContext(overrideCtx || null);
    } catch {
      live = null;
    }
  }

  if (overrideCtx && typeof overrideCtx === 'object') {
    const merged = live && typeof live === 'object' ? { ...live, ...overrideCtx } : { ...overrideCtx };
    if (overrideCtx.activeWord) {
      merged.activeWord = { ...overrideCtx.activeWord };
      state.hasPinnedWord = true;
    }
    state.context = merged;
    return state.context;
  }

  if (live && typeof live === 'object') {
    if (!forceRefresh && state.hasPinnedWord && state.context?.activeWord && !live.activeWord) {
      state.context = { ...live, activeWord: state.context.activeWord };
    } else {
      if (forceRefresh) {
        state.hasPinnedWord = false;
      }
      state.context = live;
    }
  } else if (forceRefresh) {
    state.hasPinnedWord = false;
  }

  return state.context;
}

/* ============================================================================
 * Public API (Exact Contract with clarvy-ai-ui.js)
 * ============================================================================ */

export function initTutorChat(cbs = {}) {
  callbacks = { ...callbacks, ...(cbs || {}) };
  ensureSessionsLoaded();
  if (!state.context) {
    mergeLiveContext(null, false);
  }
}

export function refreshTutorContext(overrideCtx = null) {
  ensureSessionsLoaded();
  return mergeLiveContext(overrideCtx, false);
}

export function renderTutorChatHtml() {
  ensureSessionsLoaded();
  const session = getActiveSession();
  const auth = getAuthState();
  const badgeText = formatTutorContextBadge(state.context);
  const hasActiveWord = Boolean(state.context?.activeWord?.word);
  const quickPrompts = buildTutorQuickPrompts(state.context);
  state.lastQuickPrompts = quickPrompts;

  const sessionOptionsHtml = state.sessions
    .map((s) => {
      const selectedAttr = s.id === session.id ? ' selected' : '';
      const countTag = s.messages.length ? ` (${Math.ceil(s.messages.length / 2)}轮)` : ' (空)';
      return `<option value="${escapeHtml(s.id)}"${selectedAttr}>${escapeHtml(s.title)}${escapeHtml(countTag)}</option>`;
    })
    .join('');

  // Find index of the latest assistant message for showing "regenerate"
  let lastAssistantIdx = -1;
  for (let i = session.messages.length - 1; i >= 0; i -= 1) {
    if (session.messages[i].role === 'assistant') {
      lastAssistantIdx = i;
      break;
    }
  }

  let threadInnerHtml = '';
  if (session.messages.length === 0 && !state.streaming) {
    const activeWordLabel = hasActiveWord
      ? `当前聚焦 <strong>${escapeHtml(state.context.activeWord.word)}</strong>，点下方卡片立刻拆解，或直接输入任何英语问题。`
      : '词根拆解、近义词辨析、语法公式、中式英语改写，随学随问即刻直给。';
    threadInnerHtml = `
      <div class="v10-tutor-empty">
        <div class="v10-tutor-welcome">
          <div class="v10-tutor-welcome-title">💬 词锋 AI 英语助教</div>
          <p class="v10-tutor-welcome-desc">${activeWordLabel}</p>
        </div>
        <div class="v10-tutor-quick-grid" role="group" aria-label="快捷提问推荐">
          ${quickPrompts
            .map(
              (item, idx) => `
              <button
                type="button"
                class="v10-tutor-quick-chip"
                data-tutor-quick-idx="${idx}"
                title="${escapeHtml(item.prompt)}"
              >
                <span class="v10-tutor-quick-label">${escapeHtml(item.label)}</span>
                <span class="v10-tutor-quick-preview">${escapeHtml(item.prompt.replace(/\*\*/g, ''))}</span>
              </button>
            `
            )
            .join('')}
        </div>
      </div>
    `;
  } else {
    const msgHtmlList = session.messages.map((msg, idx) => {
      if (msg.role === 'user') {
        return `
          <div class="v10-tutor-msg is-user" data-tutor-msg-id="${escapeHtml(msg.id)}">
            <div class="v10-tutor-bubble is-user">
              <div class="v10-tutor-user-text">${formatSafeUserText(msg.content)}</div>
            </div>
          </div>
        `;
      }

      const speakable = extractSpeakableEnglish(msg.content);
      const isLastAssistant = idx === lastAssistantIdx;
      const reasoningBlock = msg.reasoning
        ? `
          <details class="v10-ai-reasoning v10-tutor-reasoning">
            <summary>查看推理过程（${formatTokenNum(estimateTokens(msg.reasoning))} tok）</summary>
            <div class="v10-ai-reasoning-body">${escapeHtml(msg.reasoning)}</div>
          </details>
        `
        : '';

      return `
        <div class="v10-tutor-msg is-assistant" data-tutor-msg-id="${escapeHtml(msg.id)}">
          <div class="v10-tutor-bubble is-assistant">
            ${reasoningBlock}
            <div class="v10-tutor-md">${renderSafeTutorMarkdown(msg.content)}</div>
            <div class="v10-tutor-msg-actions">
              <button
                type="button"
                class="v10-tutor-msg-btn"
                data-tutor-action="copy-msg"
                data-tutor-msg-id="${escapeHtml(msg.id)}"
                title="复制完整回答"
              >
                📋 复制
              </button>
              ${
                speakable
                  ? `
                <button
                  type="button"
                  class="v10-tutor-msg-btn"
                  data-tutor-action="speak-msg"
                  data-tutor-msg-id="${escapeHtml(msg.id)}"
                  title="朗读英文例句：${escapeHtml(speakable.slice(0, 80))}"
                >
                  🔊 朗读英文
                </button>
              `
                  : ''
              }
              ${
                isLastAssistant
                  ? `
                <button
                  type="button"
                  class="v10-tutor-msg-btn"
                  data-tutor-action="regen-msg"
                  data-tutor-msg-id="${escapeHtml(msg.id)}"
                  title="用当前模型档位重新生成回答"
                  ${state.streaming ? 'disabled' : ''}
                >
                  🔄 重新生成
                </button>
              `
                  : ''
              }
              ${msg.model ? `<span class="v10-tutor-msg-meta">${escapeHtml(msg.model)}</span>` : ''}
            </div>
          </div>
        </div>
      `;
    });

    if (state.streaming) {
      const liveReasoningHtml = state.liveReasoning
        ? `
          <details class="v10-ai-reasoning v10-tutor-reasoning">
            <summary>思考推理中…</summary>
            <div class="v10-ai-reasoning-body" data-tutor-live-reasoning>${escapeHtml(state.liveReasoning)}</div>
          </details>
        `
        : '<div class="v10-tutor-reasoning-host" data-tutor-live-reasoning-host></div>';

      const liveBodyHtml = state.liveContent
        ? renderSafeTutorMarkdown(state.liveContent)
        : '<p class="v10-ai-stream-wait"><span class="v10-ai-pulse-dot" aria-hidden="true"></span>AI 助教正在思考并生成回复…</p>';

      msgHtmlList.push(`
        <div class="v10-tutor-msg is-assistant is-streaming">
          <div class="v10-tutor-bubble is-assistant is-streaming">
            ${liveReasoningHtml}
            <div class="v10-tutor-md" data-tutor-live-body>${liveBodyHtml}</div>
          </div>
        </div>
      `);
    }

    threadInnerHtml = msgHtmlList.join('');
  }

  const errorHtml = !state.streaming && state.error ? buildTutorErrorHtml(state.error) : '';
  const placeholder = hasActiveWord
    ? `向助教提问「${state.context.activeWord.word}」的词根、辨析、搭配或例句… (Enter 发送)`
    : '输入任何单词辨析、语法疑惑或中式英语改写… (Enter 发送，Shift+Enter 换行)';

  return `
    <div class="v10-tutor-chat" data-tutor-root>
      <div class="v10-tutor-ctx-bar${state.includeContext ? '' : ' is-muted'}" title="勾选后将自动附带紧凑学习语境（≤450字符）">
        <label class="v10-tutor-ctx-toggle">
          <input
            type="checkbox"
            data-tutor-ctx-toggle
            ${state.includeContext ? 'checked' : ''}
            ${state.streaming ? 'disabled' : ''}
          />
          <span class="v10-tutor-ctx-badge" data-tutor-ctx-badge>${escapeHtml(badgeText)}</span>
        </label>
        <div class="v10-tutor-ctx-actions">
          ${
            hasActiveWord
              ? `
            <button
              type="button"
              class="v10-tutor-icon-btn"
              data-tutor-action="clear-word"
              title="清除当前聚焦词"
              aria-label="清除聚焦词"
              ${state.streaming ? 'disabled' : ''}
            >✕</button>
          `
              : ''
          }
          <button
            type="button"
            class="v10-tutor-icon-btn"
            data-tutor-action="refresh-ctx"
            title="同步当前页面学习语境"
            aria-label="刷新学习语境"
            ${state.streaming ? 'disabled' : ''}
          >↻</button>
        </div>
      </div>

      <div class="v10-tutor-session-bar">
        <select
          class="v10-tutor-session-select"
          data-tutor-session-select
          aria-label="切换历史对话"
          ${state.streaming ? 'disabled' : ''}
        >
          ${sessionOptionsHtml}
        </select>
        <div class="v10-tutor-session-actions">
          <span
            class="v10-tutor-sync-tag${auth.connected ? ' is-cloud' : ''}"
            data-tutor-sync-badge
            title="登录从简账号后跨设备自动无损同步，0 Token"
            style="display:inline-flex;align-items:center;height:22px;padding:0 6px;border-radius:999px;font-size:10.5px;font-weight:600;line-height:1;white-space:nowrap;flex-shrink:0;${auth.connected ? 'color:var(--v10-emerald,#059669);background:var(--v10-emerald-soft,rgba(16,185,129,0.1));border:1px solid var(--v10-emerald-border,rgba(16,185,129,0.28));' : 'color:var(--v10-ink-3,#71717a);background:var(--v10-surface-2,rgba(127,127,127,0.08));border:1px solid var(--v10-border,rgba(127,127,127,0.2));'}"
          >${auth.connected ? '☁️ 云同步' : '本地存储'}</span>
          <button
            type="button"
            class="v10-ai-mini-btn"
            data-tutor-action="new-session"
            title="开启一段全新对话"
            ${state.streaming ? 'disabled' : ''}
          >＋ 新对话</button>
          <button
            type="button"
            class="v10-ai-mini-btn"
            data-tutor-action="clear-session"
            title="清空当前对话记录"
            ${state.streaming || session.messages.length === 0 ? 'disabled' : ''}
          >清空</button>
        </div>
      </div>

      <div class="v10-tutor-thread" data-tutor-thread role="log" aria-live="polite" aria-label="AI 助教问答记录">
        ${threadInnerHtml}
        ${errorHtml}
      </div>

      <div class="v10-tutor-composer">
        <div class="v10-tutor-input-wrap">
          <textarea
            class="v10-tutor-textarea"
            data-tutor-input
            rows="2"
            placeholder="${escapeHtml(placeholder)}"
            aria-label="向 AI 英语助教提问"
            ${state.streaming ? 'disabled' : ''}
          >${escapeHtml(state.draftText)}</textarea>
        </div>
        <div class="v10-tutor-composer-foot">
          <div class="v10-tutor-cost-meta">
            <span class="v10-tutor-estimate" data-tutor-estimate>${escapeHtml(buildTutorEstimateText())}</span>
            <span class="v10-tutor-zero-burn">仅在发送时按本人额度计费</span>
          </div>
          <div class="v10-tutor-send-wrap">
            ${
              state.streaming
                ? `
              <button
                type="button"
                class="v10-ai-btn v10-ai-btn-danger v10-ai-btn-sm v10-tutor-stop-btn"
                data-tutor-action="abort"
              >⏹ 停止</button>
            `
                : `
              <button
                type="button"
                class="v10-ai-btn v10-ai-btn-primary v10-ai-btn-sm v10-tutor-send-btn"
                data-tutor-action="send"
                data-tutor-send-btn
                ${!state.draftText.trim() ? 'disabled' : ''}
              >${auth.connected ? '发送 ↵' : '授权并发送'}</button>
            `
            }
          </div>
        </div>
      </div>
    </div>
  `;
}

export function bindTutorChatEvents(rootEl) {
  if (!rootEl) return;
  boundRootEl = rootEl;

  // Context toggle
  rootEl.querySelector('[data-tutor-ctx-toggle]')?.addEventListener('change', (e) => {
    state.includeContext = Boolean(e.currentTarget.checked);
    const bar = rootEl.querySelector('.v10-tutor-ctx-bar');
    if (bar) bar.classList.toggle('is-muted', !state.includeContext);
    updateTutorEstimateInPlace(rootEl);
  });

  // Refresh context manually
  rootEl.querySelector('[data-tutor-action="refresh-ctx"]')?.addEventListener('click', () => {
    mergeLiveContext(null, true);
    notify('已同步当前页面学习语境', 'info');
    requestRender();
  });

  // Clear pinned active word
  rootEl.querySelector('[data-tutor-action="clear-word"]')?.addEventListener('click', () => {
    state.hasPinnedWord = false;
    if (state.context && typeof state.context === 'object') {
      const nextCtx = { ...state.context };
      delete nextCtx.activeWord;
      state.context = nextCtx;
    }
    requestRender();
  });

  // Switch session
  rootEl.querySelector('[data-tutor-session-select]')?.addEventListener('change', (e) => {
    const nextIdVal = String(e.currentTarget.value || '');
    const targetSession = state.sessions.find((s) => s.id === nextIdVal);
    if (targetSession) {
      const changed = state.activeSessionId !== nextIdVal;
      state.activeSessionId = nextIdVal;
      state.error = null;
      persistSessions(changed && targetSession.messages.length > 0 ? 'tutor_session' : '');
      requestRender();
    }
  });

  // New session
  rootEl.querySelector('[data-tutor-action="new-session"]')?.addEventListener('click', () => {
    if (state.streaming) return;
    createAndSelectNewSession();
    requestRender();
  });

  // Clear current session
  rootEl.querySelector('[data-tutor-action="clear-session"]')?.addEventListener('click', () => {
    if (state.streaming) return;
    clearActiveSession();
    notify('已清空当前对话', 'info');
    requestRender();
  });

  // Quick prompt chips (preserves prompt and triggers OAuth resume if disconnected)
  rootEl.querySelectorAll('[data-tutor-quick-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.streaming) return;
      const idx = Number(btn.getAttribute('data-tutor-quick-idx'));
      const item = state.lastQuickPrompts[idx];
      if (!item || !item.prompt) return;
      state.draftText = item.prompt;
      sendTutorMessage({ text: item.prompt });
    });
  });

  // Message actions: copy / speak / regenerate
  rootEl.querySelectorAll('[data-tutor-action="copy-msg"]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const msgId = btn.getAttribute('data-tutor-msg-id');
      const session = getActiveSession();
      const msg = session.messages.find((m) => m.id === msgId);
      if (!msg) return;
      await copyTextSafe(msg.content);
      notify('已复制助教回答', 'success');
    });
  });

  rootEl.querySelectorAll('[data-tutor-action="speak-msg"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const msgId = btn.getAttribute('data-tutor-msg-id');
      const session = getActiveSession();
      const msg = session.messages.find((m) => m.id === msgId);
      if (!msg) return;
      const enText = extractSpeakableEnglish(msg.content);
      if (!enText) {
        notify('当前回答未找到可朗读的英文例句', 'info');
        return;
      }
      if (typeof callbacks.onSpeakEnglish === 'function') {
        try {
          callbacks.onSpeakEnglish(enText);
          notify('正在朗读英文例句', 'info');
          return;
        } catch {
          // Fall through to Web Speech API
        }
      }
      if (typeof window !== 'undefined' && window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function') {
        try {
          window.speechSynthesis.cancel();
          const utter = new window.SpeechSynthesisUtterance(enText);
          utter.lang = 'en-US';
          window.speechSynthesis.speak(utter);
          notify('正在朗读英文例句', 'info');
        } catch {
          notify('当前浏览器暂不支持语音朗读', 'warn');
        }
      }
    });
  });

  rootEl.querySelectorAll('[data-tutor-action="regen-msg"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.streaming) return;
      sendTutorMessage({ regenerate: true });
    });
  });

  // Error recovery buttons
  rootEl.querySelector('[data-tutor-action="retry-reauth"]')?.addEventListener('click', () => {
    if (typeof callbacks.onRequireOAuth === 'function') {
      callbacks.onRequireOAuth(getTutorPendingSnapshot(true));
    }
  });

  rootEl.querySelectorAll('[data-tutor-action="retry-model"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const modelKey = btn.getAttribute('data-tutor-model') || 'auto';
      setSelectedModelKey(modelKey);
      const shouldRegen = shouldRetryAsRegenerate();
      sendTutorMessage({ modelKey, regenerate: shouldRegen });
    });
  });

  rootEl.querySelector('[data-tutor-action="retry-larger-tokens"]')?.addEventListener('click', () => {
    const shouldRegen = shouldRetryAsRegenerate();
    sendTutorMessage({ maxTokens: LARGE_RETRY_MAX_TOKENS, regenerate: shouldRegen });
  });

  rootEl.querySelector('[data-tutor-action="retry-same"]')?.addEventListener('click', () => {
    const shouldRegen = shouldRetryAsRegenerate();
    sendTutorMessage({ regenerate: shouldRegen });
  });

  // Composer textarea
  const textarea = rootEl.querySelector('[data-tutor-input]');
  const sendBtn = rootEl.querySelector('[data-tutor-send-btn]');
  if (textarea) {
    const autoResize = () => {
      try {
        textarea.style.height = 'auto';
        const nextH = Math.min(120, Math.max(44, textarea.scrollHeight));
        textarea.style.height = `${nextH}px`;
      } catch {
        // Ignore in non-layout environments
      }
    };
    autoResize();

    textarea.addEventListener('input', () => {
      state.draftText = textarea.value;
      if (sendBtn) {
        sendBtn.disabled = !state.draftText.trim();
      }
      autoResize();
      updateTutorEstimateInPlace(rootEl);
    });

    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        if (!state.streaming && state.draftText.trim()) {
          sendTutorMessage();
        }
      }
    });
  }

  rootEl.querySelector('[data-tutor-action="send"]')?.addEventListener('click', () => {
    sendTutorMessage();
  });

  rootEl.querySelector('[data-tutor-action="abort"]')?.addEventListener('click', () => {
    abortTutorStream();
  });

  // Keep latest message visible on render
  const session = getActiveSession();
  if (session.messages.length > 0 || state.streaming || state.error) {
    scrollThreadToBottom(rootEl, true);
  }
}

function shouldRetryAsRegenerate() {
  const session = getActiveSession();
  const last = session.messages[session.messages.length - 1];
  if (last && last.role === 'user') return true;
  if (state.draftText.trim()) return false;
  return session.messages.some((m) => m.role === 'user');
}

export function prepareTutorPrompt({ prompt = '', context = null, autoSend = false } = {}) {
  ensureSessionsLoaded();
  if (context && typeof context === 'object') {
    mergeLiveContext(context, false);
    state.includeContext = true;
  }
  if (typeof prompt === 'string' && prompt.length > 0) {
    state.draftText = prompt;
  }
  state.error = null;

  if (autoSend) {
    if (getAuthState().connected) {
      if (state.draftText.trim()) {
        sendTutorMessage({ text: state.draftText });
        return;
      }
    } else {
      if (typeof callbacks.onRequireOAuth === 'function') {
        callbacks.onRequireOAuth(getTutorPendingSnapshot(true));
      }
      return;
    }
  }
  requestRender();
}

export async function sendTutorMessage(overrideOpts = {}) {
  ensureSessionsLoaded();
  const session = getActiveSession();
  const isRegen = Boolean(overrideOpts.regenerate);

  let promptText = '';
  let priorHistory = [];
  let reuseTrailingUser = false;

  if (isRegen) {
    const msgs = session.messages;
    if (msgs.length > 0 && msgs[msgs.length - 1].role === 'assistant') {
      // Remove the latest assistant reply and regenerate for its preceding user prompt
      const lastUserIdx = findLastUserIndex(msgs);
      if (lastUserIdx >= 0) {
        promptText = msgs[lastUserIdx].content;
        priorHistory = msgs.slice(0, lastUserIdx);
        session.messages = msgs.slice(0, lastUserIdx + 1);
        reuseTrailingUser = true;
      }
    } else if (msgs.length > 0 && msgs[msgs.length - 1].role === 'user') {
      promptText = msgs[msgs.length - 1].content;
      priorHistory = msgs.slice(0, -1);
      reuseTrailingUser = true;
    }
    if (!promptText) {
      promptText = String(overrideOpts.text !== undefined ? overrideOpts.text : state.draftText).trim();
      priorHistory = session.messages.slice();
    }
  } else {
    promptText = String(overrideOpts.text !== undefined ? overrideOpts.text : state.draftText).trim();
    priorHistory = session.messages.slice();
  }

  if (!promptText) {
    notify('请先输入你想问的英语问题', 'warn');
    return null;
  }

  // Strictly require visitor auth — zero unauthorized API calls
  const auth = getAuthState();
  if (!auth.connected) {
    state.draftText = promptText;
    if (typeof callbacks.onRequireOAuth === 'function') {
      callbacks.onRequireOAuth(getTutorPendingSnapshot(true));
    } else {
      notify('请先一键授权连接从简 Clarvy 账号', 'warn');
    }
    return null;
  }

  abortTutorStream();
  const controller = new AbortController();
  activeAbortController = controller;

  const modelKey = overrideOpts.modelKey || getSelectedModelKey();
  const preset = getModelPreset(modelKey);
  const maxTokens = Number(overrideOpts.maxTokens) || DEFAULT_MAX_TOKENS;

  let addedUserMsgId = '';
  if (!reuseTrailingUser) {
    const minTs = (Number(state.clearedSessions[session.id]) || 0) + 1;
    const nowTs = Math.max(Date.now(), minTs);
    const userMsg = {
      id: nextId('tm'),
      role: 'user',
      content: promptText,
      reasoning: '',
      model: '',
      createdAt: nowTs
    };
    addedUserMsgId = userMsg.id;
    session.messages.push(userMsg);
    if (session.messages.length > MAX_MESSAGES_PER_SESSION) {
      session.messages = session.messages.slice(-MAX_MESSAGES_PER_SESSION);
    }
    if (session.title === '新对话' || session.messages.filter((m) => m.role === 'user').length === 1) {
      session.title = deriveSessionTitle(promptText, state.context);
    }
    session.updatedAt = nowTs;
    // Move active session to top of session list
    state.sessions = [session, ...state.sessions.filter((s) => s.id !== session.id)].slice(0, MAX_SESSIONS);
    state.draftText = '';
    persistSessions();
  }

  state.streaming = true;
  state.streamingModelKey = modelKey;
  state.liveContent = '';
  state.liveReasoning = '';
  state.error = null;

  requestRender();
  trackClarvyEvent('ai_generate_start', 'tutor_chat', modelKey);

  const requestMessages = buildTutorChatMessages({
    history: priorHistory,
    userText: promptText,
    context: state.context,
    includeContext: state.includeContext
  });

  try {
    const res = await streamClarvyChat({
      messages: requestMessages,
      modelKey,
      maxTokens,
      signal: controller.signal,
      onDelta: (chunk, fullContent) => {
        state.liveContent =
          typeof fullContent === 'string' ? fullContent : state.liveContent + String(chunk || '');
        updateLiveTutorDom();
      },
      onReasoningDelta: (rChunk, fullReasoning) => {
        state.liveReasoning =
          typeof fullReasoning === 'string' ? fullReasoning : state.liveReasoning + String(rChunk || '');
        updateLiveTutorDom();
      }
    });

    const finalContent = String(res?.content || state.liveContent || '').trim();
    const finalReasoning = String(res?.reasoning || state.liveReasoning || '').trim();

    if (finalContent) {
      const targetSession = state.sessions.find((s) => s.id === session.id) || getActiveSession();
      const minReplyTs = Math.max(
        (Number(state.clearedSessions[targetSession.id]) || 0) + 1,
        (Number(targetSession.messages[targetSession.messages.length - 1]?.createdAt) || 0) + 1
      );
      const replyTs = Math.max(Date.now(), minReplyTs);
      targetSession.messages.push({
        id: nextId('tm'),
        role: 'assistant',
        content: finalContent,
        reasoning: finalReasoning,
        model: preset.shortLabel || res?.model || '',
        createdAt: replyTs
      });
      if (targetSession.messages.length > MAX_MESSAGES_PER_SESSION) {
        targetSession.messages = targetSession.messages.slice(-MAX_MESSAGES_PER_SESSION);
      }
      targetSession.updatedAt = replyTs;
      if (pendingHydrateAfterStream) {
        pendingHydrateAfterStream = false;
        mergeStorageSessionsIntoMemory();
      }
      persistSessions('tutor_reply');
    }

    trackClarvyEvent('ai_generate_success', 'tutor_chat', modelKey);
    return res;
  } catch (err) {
    const errCode = String(err?.code || 'ERROR');
    state.error = {
      code: errCode,
      message: err?.message || '请求失败，请稍后重试',
      canFallbackAuto: Boolean(err?.canFallbackAuto),
      canRetryLargerTokens: Boolean(err?.canRetryLargerTokens)
    };

    // On 401/auth expiry: restore draft cleanly so OAuth return auto-resumes without duplicate user bubble
    if (errCode === 'AUTH_EXPIRED' || errCode === 'AUTH_REQUIRED') {
      state.draftText = promptText;
      if (addedUserMsgId) {
        const targetSession = state.sessions.find((s) => s.id === session.id) || getActiveSession();
        const last = targetSession.messages[targetSession.messages.length - 1];
        if (last && last.id === addedUserMsgId) {
          targetSession.messages.pop();
          if (targetSession.messages.length === 0) {
            targetSession.title = '新对话';
          }
          persistSessions();
        }
      }
    } else if (errCode === 'ABORTED' && !state.liveContent.trim() && addedUserMsgId) {
      // Preserve draft when aborted before any output arrived
      if (!state.draftText.trim()) {
        state.draftText = promptText;
      }
    }

    if (errCode !== 'ABORTED') {
      trackClarvyEvent('ai_generate_error', 'tutor_chat', errCode);
    }
    return null;
  } finally {
    state.streaming = false;
    state.liveContent = '';
    state.liveReasoning = '';
    if (activeAbortController === controller) {
      activeAbortController = null;
    }
    if (pendingHydrateAfterStream) {
      pendingHydrateAfterStream = false;
      mergeStorageSessionsIntoMemory();
      persistSessions();
    }
    if (typeof callbacks.onUsageUpdated === 'function') {
      try {
        callbacks.onUsageUpdated();
      } catch {
        // Ignore usage callback errors
      }
    }
    requestRender();
  }
}

function findLastUserIndex(messages) {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i]?.role === 'user') return i;
  }
  return -1;
}

export function abortTutorStream() {
  if (activeAbortController) {
    try {
      activeAbortController.abort();
    } catch {
      // Ignore abort errors
    }
    activeAbortController = null;
  }
}

export function isTutorStreaming() {
  return Boolean(state.streaming);
}

export function getTutorPendingSnapshot(autoRun = true) {
  return {
    tab: 'chat',
    autoRun: Boolean(autoRun),
    draftText: state.draftText,
    includeContext: state.includeContext,
    context: state.context
  };
}

export function restoreTutorPendingSnapshot(task) {
  if (!task || typeof task !== 'object') return;
  ensureSessionsLoaded();

  if (task.context && typeof task.context === 'object') {
    mergeLiveContext(task.context, false);
  }
  if (typeof task.includeContext === 'boolean') {
    state.includeContext = task.includeContext;
  }
  if (typeof task.draftText === 'string') {
    state.draftText = task.draftText;
  } else if (typeof task.prompt === 'string') {
    state.draftText = task.prompt;
  }
  state.error = null;

  if (task.autoRun && getAuthState().connected && state.draftText.trim()) {
    sendTutorMessage({ text: state.draftText });
  } else {
    requestRender();
  }
}

export function updateTutorAuthUi(rootEl) {
  const root = rootEl || getRootEl();
  if (!root) return;

  updateTutorEstimateInPlace(root);

  const connected = getAuthState().connected;
  const sendBtn = root.querySelector('[data-tutor-send-btn]');
  if (sendBtn && !state.streaming) {
    sendBtn.textContent = connected ? '发送 ↵' : '授权并发送';
    sendBtn.disabled = !state.draftText.trim();
  }

  const syncBadge = root.querySelector('[data-tutor-sync-badge]');
  if (syncBadge) {
    syncBadge.textContent = connected ? '☁️ 云同步' : '本地存储';
    syncBadge.classList.toggle('is-cloud', Boolean(connected));
    syncBadge.style.color = connected ? 'var(--v10-emerald,#059669)' : 'var(--v10-ink-3,#71717a)';
    syncBadge.style.background = connected
      ? 'var(--v10-emerald-soft,rgba(16,185,129,0.1))'
      : 'var(--v10-surface-2,rgba(127,127,127,0.08))';
    syncBadge.style.borderColor = connected
      ? 'var(--v10-emerald-border,rgba(16,185,129,0.28))'
      : 'var(--v10-border,rgba(127,127,127,0.2))';
  }
}
