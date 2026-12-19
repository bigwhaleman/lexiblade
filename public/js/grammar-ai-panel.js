// LexiBlade Phase 1B — Grammar Dojo Native AI Panel
// Features:
// 1. Topic Learn "04 ✦ AI 造句实战批改与地道升格" + persistent local syntax notes
// 2. Unlimited 3-question AI Variant Drill (injected directly into Grammar Dojo drill engine)
// 3. Mistake Card & Drill Wrong-Answer "✦ AI 深度拆解错因"
// Strict visitor_only_quota, zero silent token burn, strict escapeHtml XSS protection.

import {
  CLARVY_MODEL_PRESETS,
  getSelectedModelKey,
  setSelectedModelKey,
  getModelPreset,
  getAuthState,
  loginWithClarvy,
  streamClarvyChat,
  estimateTokens,
  getSessionUsage,
  trackClarvyEvent,
  buildClarvyExternalUrl,
  buildGrammarSentenceCoachMessages,
  parseGrammarSentenceCoachOutput,
  buildGrammarVariantDrillMessages,
  parseGrammarVariantDrillOutput,
  buildGrammarMistakeExplainMessages,
  parseGrammarMistakeExplainOutput
} from './clarvy-ai-client.js';

const STORAGE_MISTAKES_KEY = 'lexiblade_mistakes_v1';
const STORAGE_NOTES_KEY = 'lexiblade_grammar_ai_notes_v1';
const DEFAULT_MAX_TOKENS = 3072;
const LARGE_RETRY_MAX_TOKENS = 6144;
const MAX_NOTES_PER_TOPIC = 20;

const AI_ICONS = {
  sparkle: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 3v3"/><path d="M20.5 4.5h-3"/><path d="M5 18v3"/><path d="M6.5 19.5h-3"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
  stop: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
  volume: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
  save: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
  alert: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
  wand: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4V2"/><path d="M15 16v-2"/><path d="M8 9h2"/><path d="M20 9h2"/><path d="M17.8 11.8L19 13"/><path d="M15 9h.01"/><path d="M17.8 6.2L19 5"/><path d="M3 21l9-9"/><path d="M12.2 6.2L11 5"/></svg>'
};

// ==================== HOST BRIDGE & MODULE STATE ====================

let hostBridge = {
  getContainer: () => null,
  getContext: () => ({}),
  onNotify: () => {},
  onStartVariantDrill: () => {},
  getTopicById: () => null,
  resolveTopicForQuestion: () => null,
  getMistakeByUid: () => null,
  getDrillQuestionByKey: () => null,
  getActiveTier: () => 'college'
};

const coachByTopic = new Map();
const explainByKey = new Map();

const variantState = {
  slotKey: null,
  topic: null,
  mistakeQuestion: null,
  mistakeUid: null,
  tier: 'college',
  streaming: false,
  rawText: '',
  reasoning: '',
  error: null,
  lastMaxTokens: DEFAULT_MAX_TOKENS
};

let sentenceAbortController = null;
let variantAbortController = null;
const explainAbortControllers = new Map();

const boundContainers = new WeakSet();
let authListenerBound = false;

export function configureGrammarAiHost(bridge = {}) {
  hostBridge = { ...hostBridge, ...bridge };
  ensureAuthChangeListener();
}

export function bindGrammarAiContainer(containerEl) {
  if (!containerEl || boundContainers.has(containerEl)) return;
  containerEl.addEventListener('click', handleGrammarAiClick);
  containerEl.addEventListener('input', handleGrammarAiInput);
  containerEl.addEventListener('change', handleGrammarAiChange);
  boundContainers.add(containerEl);
  ensureAuthChangeListener();
}

export function abortAllGrammarAi() {
  if (sentenceAbortController) {
    try { sentenceAbortController.abort(); } catch {}
    sentenceAbortController = null;
  }
  if (variantAbortController) {
    try { variantAbortController.abort(); } catch {}
    variantAbortController = null;
  }
  for (const ctrl of explainAbortControllers.values()) {
    try { ctrl.abort(); } catch {}
  }
  explainAbortControllers.clear();

  for (const entry of coachByTopic.values()) {
    entry.streaming = false;
  }
  variantState.streaming = false;
  for (const entry of explainByKey.values()) {
    entry.streaming = false;
  }
}

// ==================== SAFE HELPERS ====================

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function notifyUser(message, tone = 'info') {
  const ctx = hostBridge.getContext?.() || {};
  if (typeof ctx.onNotify === 'function') {
    try {
      ctx.onNotify(message, tone);
      return;
    } catch {
      // Fall back to dojo toast
    }
  }
  try {
    hostBridge.onNotify?.(message, tone);
  } catch {
    // Ignore
  }
}

function stripTrailingJsonBlock(text) {
  const raw = String(text || '');
  if (!raw) return { previewText: '', hasJsonStarted: false };
  const fenceMatch = raw.match(/```(?:json)?\s*[\r\n]?[\s\S]*$/i);
  if (fenceMatch && typeof fenceMatch.index === 'number') {
    return {
      previewText: raw.slice(0, fenceMatch.index).trim(),
      hasJsonStarted: true
    };
  }
  return { previewText: raw.trim(), hasJsonStarted: false };
}

/**
 * Strictly XSS-safe lightweight text/markdown renderer:
 * Escapes HTML FIRST, then formats **bold**, `code`, and simple bullet/paragraph lines.
 */
function renderSafeRichText(text) {
  const raw = String(text || '').trim();
  if (!raw) return '';
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let para = [];
  let bullets = [];

  const formatInline = (line) => {
    let safe = escapeHtml(line);
    safe = safe.replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');
    safe = safe.replace(/`([^`\n]+?)`/g, '<code class="v10-gr-ai-inline-code">$1</code>');
    return safe;
  };

  const flushPara = () => {
    if (!para.length) return;
    blocks.push(`<p class="v10-gr-ai-md-p">${para.map(formatInline).join('<br />')}</p>`);
    para = [];
  };

  const flushBullets = () => {
    if (!bullets.length) return;
    blocks.push(`<ul class="v10-gr-ai-md-ul">${bullets.map((b) => `<li>${formatInline(b)}</li>`).join('')}</ul>`);
    bullets = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushPara();
      flushBullets();
      continue;
    }
    const heading = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (heading) {
      flushPara();
      flushBullets();
      blocks.push(`<div class="v10-gr-ai-md-h">${formatInline(heading[1])}</div>`);
      continue;
    }
    const bullet = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bullet) {
      flushPara();
      bullets.push(bullet[1]);
      continue;
    }
    flushBullets();
    para.push(trimmed);
  }
  flushPara();
  flushBullets();
  return blocks.join('');
}

function getSafeStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Restricted environment
  }
  return null;
}

function normalizeMistakeWords(rawInput) {
  let list = [];
  if (Array.isArray(rawInput)) {
    list = rawInput;
  } else if (rawInput && typeof rawInput === 'object') {
    list = Object.entries(rawInput).map(([k, v]) => (
      v && typeof v === 'object' ? { key: k, ...v } : { word: k }
    ));
  }

  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item) continue;
    const word = String(typeof item === 'string' ? item : (item.word || item.en || item.headword || '')).trim();
    if (!word || !/^[a-zA-Z]/.test(word)) continue;
    const low = word.toLowerCase();
    if (seen.has(low)) continue;
    seen.add(low);
    out.push({
      word,
      zh: String(item.zh || item.meaning || '').trim(),
      wrongCount: Math.max(0, Number(item.wrongCount ?? item.mistakes ?? 0) || 0),
      updatedAt: Number(item.updatedAt || 0) || 0
    });
  }

  out.sort((a, b) => {
    if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
    if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
    return a.word.localeCompare(b.word);
  });
  return out;
}

function getHighRiskVocabWords(limit = 3) {
  const ctx = hostBridge.getContext?.() || {};
  try {
    if (typeof ctx.getMistakes === 'function') {
      const fromCb = normalizeMistakeWords(ctx.getMistakes());
      if (fromCb.length > 0) return fromCb.slice(0, limit);
    }
  } catch {
    // Fallback to localStorage
  }

  const storage = getSafeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(STORAGE_MISTAKES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return normalizeMistakeWords(parsed).slice(0, limit);
  } catch {
    return [];
  }
}

// ==================== PERSISTENT SYNTAX NOTES ====================

function loadAllNotesStore() {
  const storage = getSafeStorage();
  if (!storage) return { version: 1, byTopic: {} };
  try {
    const raw = storage.getItem(STORAGE_NOTES_KEY);
    if (!raw) return { version: 1, byTopic: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.byTopic && typeof parsed.byTopic === 'object') {
      return { version: 1, byTopic: parsed.byTopic };
    }
    return { version: 1, byTopic: {} };
  } catch {
    return { version: 1, byTopic: {} };
  }
}

function saveAllNotesStore(store) {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_NOTES_KEY, JSON.stringify({ version: 1, byTopic: store.byTopic || {} }));
    return true;
  } catch {
    return false;
  }
}

export function getTopicAiNotes(topicId) {
  if (!topicId) return [];
  const store = loadAllNotesStore();
  const list = store.byTopic[topicId];
  return Array.isArray(list) ? list : [];
}

function addTopicAiNote(topicId, notePayload) {
  if (!topicId || !notePayload) return null;
  const store = loadAllNotesStore();
  const prev = Array.isArray(store.byTopic[topicId]) ? store.byTopic[topicId] : [];
  const id = `grn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const record = {
    id,
    topicId,
    createdAt: Date.now(),
    originalSentence: String(notePayload.originalSentence || '').trim(),
    score: Number.isFinite(Number(notePayload.score)) ? Math.max(0, Math.min(100, Math.round(Number(notePayload.score)))) : null,
    verdict: String(notePayload.verdict || '').trim(),
    corrected: String(notePayload.corrected || '').trim(),
    upgraded: String(notePayload.upgraded || '').trim(),
    whyBetter: String(notePayload.whyBetter || '').trim(),
    bonusTip: String(notePayload.bonusTip || '').trim()
  };
  store.byTopic[topicId] = [record, ...prev].slice(0, MAX_NOTES_PER_TOPIC);
  saveAllNotesStore(store);
  return record;
}

function deleteTopicAiNote(topicId, noteId) {
  if (!topicId || !noteId) return false;
  const store = loadAllNotesStore();
  const prev = Array.isArray(store.byTopic[topicId]) ? store.byTopic[topicId] : [];
  const next = prev.filter((n) => n && n.id !== noteId);
  if (next.length === prev.length) return false;
  store.byTopic[topicId] = next;
  saveAllNotesStore(store);
  return true;
}

function formatNoteTime(ts) {
  const n = Number(ts);
  if (!Number.isFinite(n) || n <= 0) return '刚刚';
  try {
    const d = new Date(n);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${mm}-${dd} ${hh}:${mi}`;
  } catch {
    return '刚刚';
  }
}

// ==================== COACH & TOKEN HELPERS ====================

function ensureCoachEntry(topicId) {
  const key = String(topicId || '');
  if (!coachByTopic.has(key)) {
    coachByTopic.set(key, {
      draft: '',
      selectedTargetWords: [],
      streaming: false,
      rawText: '',
      reasoning: '',
      result: null,
      lastSentence: '',
      savedNoteId: null,
      error: null,
      lastMaxTokens: DEFAULT_MAX_TOKENS
    });
  }
  return coachByTopic.get(key);
}

export function setSentenceDraftForTopic(topicId, sentence) {
  if (!topicId) return;
  const entry = ensureCoachEntry(topicId);
  entry.draft = String(sentence ?? '');
}

function getCurrentPreset() {
  return getModelPreset(getSelectedModelKey());
}

function formatTokenCount(n) {
  const num = Math.max(1, Math.round(Number(n) || 0));
  return num.toLocaleString('en-US');
}

function estimateSentenceCoachTok(topic, sentence, targetWords = []) {
  try {
    const ctx = hostBridge.getContext?.() || {};
    const sample = String(sentence || '').trim() || topic?.pitfalls?.[0]?.wrong || 'I am looking forward to hear from you soon.';
    const msgs = buildGrammarSentenceCoachMessages({
      topic,
      sentence: sample,
      targetWords,
      textbookName: ctx.currentTextbookName || ''
    });
    return Math.max(80, estimateTokens(msgs) + 280);
  } catch {
    return 420;
  }
}

export function estimateVariantDrillTok(topic, mistakeQuestion = null, tier = 'college') {
  try {
    const weakWords = getHighRiskVocabWords(4).map((w) => w.word);
    const msgs = buildGrammarVariantDrillMessages({
      topic,
      mistakeQuestion,
      count: 3,
      weakWords,
      tier: tier || topic?.tier || 'college'
    });
    return Math.max(120, estimateTokens(msgs) + 460);
  } catch {
    return 680;
  }
}

export function estimateMistakeExplainTok(question, topic = null, tier = 'college') {
  try {
    const msgs = buildGrammarMistakeExplainMessages({
      question,
      topic,
      tier: tier || question?.tier || topic?.tier || 'college'
    });
    return Math.max(80, estimateTokens(msgs) + 260);
  } catch {
    return 420;
  }
}

export function getActiveModelCostTag() {
  const preset = getCurrentPreset();
  return `${preset.shortLabel} · ${preset.rate}`;
}

function ensureConnectedOrRedirect(pendingAiTask) {
  const auth = getAuthState();
  if (auth && auth.connected) return true;

  const ctx = hostBridge.getContext?.() || {};
  let snapshot = {
    view: 'grammar',
    pendingAiTask,
    savedAt: Date.now()
  };
  if (typeof ctx.captureReturnSnapshot === 'function') {
    try {
      const captured = ctx.captureReturnSnapshot(pendingAiTask);
      if (captured && typeof captured === 'object') {
        snapshot = captured;
      }
    } catch {
      // Fallback to default snapshot
    }
  }
  loginWithClarvy(snapshot);
  return false;
}

function normalizeAiError(err) {
  const code = String(err?.code || 'API_ERROR');
  const message = String(err?.message || 'AI 请求遇到异常，请稍后重试');
  return {
    code,
    message,
    model: err?.model || '',
    canFallbackAuto: Boolean(err?.canFallbackAuto || code === 'MODEL_UNAVAILABLE'),
    canRetryLargerTokens: Boolean(err?.canRetryLargerTokens || code === 'LENGTH_TRUNCATED')
  };
}

// ==================== SHARED ERROR RECOVERY RENDERER ====================

function renderAiErrorBox(error, { scope, key = '', topicId = '', slotKey = '' }) {
  if (!error) return '';
  const code = error.code || 'API_ERROR';
  const dataAttrs = `data-grai-err-scope="${escapeHtml(scope)}" data-grai-err-key="${escapeHtml(key)}" data-topic-id="${escapeHtml(topicId)}" data-slot-key="${escapeHtml(slotKey)}"`;

  let actionsHtml = '';
  if (code === 'AUTH_EXPIRED' || code === 'AUTH_REQUIRED') {
    actionsHtml = `
      <button type="button" class="v10-gr-btn v10-gr-btn-primary v10-gr-btn-xs" data-grai-action="err-reauth" ${dataAttrs}>
        重新一键授权并继续
      </button>
    `;
  } else if (code === 'MODEL_UNAVAILABLE') {
    actionsHtml = `
      <button type="button" class="v10-gr-btn v10-gr-btn-primary v10-gr-btn-xs" data-grai-action="err-switch-model" data-model-key="auto" ${dataAttrs}>
        切回「平台自动调度」重试
      </button>
      <button type="button" class="v10-gr-btn v10-gr-btn-secondary v10-gr-btn-xs" data-grai-action="err-switch-model" data-model-key="deepseek-v4-flash" ${dataAttrs}>
        切「DS-V4 0.5x」重试
      </button>
    `;
  } else if (code === 'LENGTH_TRUNCATED') {
    actionsHtml = `
      <button type="button" class="v10-gr-btn v10-gr-btn-primary v10-gr-btn-xs" data-grai-action="err-retry-large" ${dataAttrs}>
        放宽上限 (6144 tok) 重试
      </button>
      <button type="button" class="v10-gr-btn v10-gr-btn-ghost v10-gr-btn-xs" data-grai-action="err-retry" ${dataAttrs}>
        ${AI_ICONS.refresh} 标准重试
      </button>
    `;
  } else if (code === 'QUOTA_EXCEEDED') {
    actionsHtml = `
      <a class="v10-gr-btn v10-gr-btn-primary v10-gr-btn-xs" href="${escapeHtml(buildClarvyExternalUrl('grammar-quota'))}" target="_blank" rel="noopener noreferrer">
        前往从简查看额度 ↗
      </a>
      <button type="button" class="v10-gr-btn v10-gr-btn-ghost v10-gr-btn-xs" data-grai-action="err-retry" ${dataAttrs}>
        ${AI_ICONS.refresh} 重试
      </button>
    `;
  } else {
    actionsHtml = `
      <button type="button" class="v10-gr-btn v10-gr-btn-secondary v10-gr-btn-xs" data-grai-action="err-retry" ${dataAttrs}>
        ${AI_ICONS.refresh} 重新生成
      </button>
    `;
  }

  return `
    <div class="v10-gr-ai-error" role="alert">
      <div class="v10-gr-ai-error-head">
        ${AI_ICONS.alert}
        <span>${escapeHtml(error.message)}</span>
      </div>
      ${code === 'MODEL_UNAVAILABLE'
        ? '<p class="v10-gr-ai-error-hint">为避免额外费用，系统不会静默切换到更贵模型，请手动选择上方档位重试。</p>'
        : ''}
      <div class="v10-gr-ai-error-actions">
        ${actionsHtml}
        <button type="button" class="v10-gr-link-btn" data-grai-action="err-dismiss" ${dataAttrs}>关闭提示</button>
      </div>
    </div>
  `;
}

// ==================== 1. SENTENCE COACH PANEL RENDERER ====================

function renderSentenceCoachResult(topic, entry) {
  if (entry.streaming) {
    const { previewText, hasJsonStarted } = stripTrailingJsonBlock(entry.rawText);
    return `
      <div class="v10-gr-ai-stream-card" data-grai-stream-box="sentence:${escapeHtml(topic.id)}">
        <div class="v10-gr-ai-stream-head">
          <span class="v10-gr-ai-pulse"></span>
          <strong>AI 教练正在逐词批改并构思地道升格…</strong>
          <button type="button" class="v10-gr-btn v10-gr-btn-ghost v10-gr-btn-xs" data-grai-action="stop-sentence" data-topic-id="${escapeHtml(topic.id)}">
            ${AI_ICONS.stop} 停止生成
          </button>
        </div>
        <div class="v10-gr-ai-stream-body" data-grai-stream-preview="sentence:${escapeHtml(topic.id)}">
          ${previewText
            ? renderSafeRichText(previewText)
            : '<p class="v10-gr-ai-muted">正在对照本专题公式扫描句法结构…</p>'}
          ${hasJsonStarted ? '<p class="v10-gr-ai-muted">正在生成结构化诊断卡与升格句…</p>' : ''}
        </div>
      </div>
    `;
  }

  if (entry.error) {
    return renderAiErrorBox(entry.error, { scope: 'sentence', topicId: topic.id });
  }

  const res = entry.result;
  if (!res) return '';

  const score = Number.isFinite(Number(res.score)) ? Math.max(0, Math.min(100, Math.round(Number(res.score)))) : 0;
  const scoreTone = score >= 85 ? 'is-emerald' : (score >= 65 ? 'is-accent' : 'is-crimson');
  const issues = Array.isArray(res.issues) ? res.issues.filter(Boolean) : [];
  const isSaved = Boolean(entry.savedNoteId);

  return `
    <div class="v10-gr-ai-result-card" data-grai-result-box="sentence">
      <div class="v10-gr-ai-result-head">
        <div class="v10-gr-ai-score-group">
          <span class="v10-gr-ai-score-badge ${scoreTone}">
            <strong>${score}</strong><small>/100</small>
          </span>
          <div class="v10-gr-ai-verdict-wrap">
            <span class="v10-gr-ai-verdict-pill ${scoreTone}">${escapeHtml(res.verdict || (score >= 85 ? '精准命中' : '可进一步优化'))}</span>
            ${res.grammarCheck ? `<p class="v10-gr-ai-check-line">${escapeHtml(res.grammarCheck)}</p>` : ''}
          </div>
        </div>
        <button type="button" class="v10-gr-btn ${isSaved ? 'v10-gr-btn-secondary' : 'v10-gr-btn-accent-soft'} v10-gr-btn-xs"
          data-grai-action="save-note" data-topic-id="${escapeHtml(topic.id)}" ${isSaved ? 'disabled' : ''}>
          ${isSaved ? `${AI_ICONS.check} 已存入本专题笔记` : `${AI_ICONS.save} 存入本专题句法笔记`}
        </button>
      </div>

      ${res.rawSummary ? `
        <div class="v10-gr-ai-summary-prose">
          ${renderSafeRichText(res.rawSummary)}
        </div>
      ` : ''}

      ${issues.length > 0 ? `
        <div class="v10-gr-ai-issues">
          <div class="v10-gr-ai-sublabel">逐项句法排查</div>
          <ul>
            ${issues.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
          </ul>
        </div>
      ` : ''}

      ${(res.corrected || res.upgraded) ? `
        <div class="v10-gr-ai-compare-grid">
          ${res.corrected ? `
            <div class="v10-gr-ai-sent-box is-corrected">
              <div class="v10-gr-ai-sent-head">
                <span class="v10-gr-ai-sent-tag is-corrected">纠错规范版</span>
                <button type="button" class="v10-gr-audio-btn" data-gr-action="speak" data-text="${escapeHtml(res.corrected)}">
                  ${AI_ICONS.volume} 朗读
                </button>
              </div>
              <p class="v10-gr-ai-sent-en">${escapeHtml(res.corrected)}</p>
            </div>
          ` : ''}

          ${res.upgraded ? `
            <div class="v10-gr-ai-sent-box is-upgraded">
              <div class="v10-gr-ai-sent-head">
                <span class="v10-gr-ai-sent-tag is-upgraded">✦ 高阶地道升格版</span>
                <button type="button" class="v10-gr-audio-btn" data-gr-action="speak" data-text="${escapeHtml(res.upgraded)}">
                  ${AI_ICONS.volume} 朗读
                </button>
              </div>
              <p class="v10-gr-ai-sent-en">${escapeHtml(res.upgraded)}</p>
            </div>
          ` : ''}
        </div>
      ` : ''}

      ${(res.whyBetter || res.bonusTip) ? `
        <div class="v10-gr-ai-tips-grid">
          ${res.whyBetter ? `
            <div class="v10-gr-ai-tip-item">
              <strong>升格原因：</strong>${escapeHtml(res.whyBetter)}
            </div>
          ` : ''}
          ${res.bonusTip ? `
            <div class="v10-gr-ai-tip-item is-amber">
              <strong>考场避坑建议：</strong>${escapeHtml(res.bonusTip)}
            </div>
          ` : ''}
        </div>
      ` : ''}

      ${!res.parseOk && !res.corrected && !res.upgraded && !res.rawSummary ? `
        <div class="v10-gr-ai-summary-prose">${renderSafeRichText(entry.rawText)}</div>
      ` : ''}
    </div>
  `;
}

function renderTopicNotesSection(topicId) {
  const notes = getTopicAiNotes(topicId);
  if (!notes.length) return '';

  return `
    <div class="v10-gr-ai-notes-block" data-grai-notes-list="${escapeHtml(topicId)}">
      <div class="v10-gr-ai-notes-head">
        <strong>本专题个人句法笔记</strong>
        <span class="v10-gr-tag">${notes.length} 条沉淀</span>
      </div>
      <div class="v10-gr-ai-notes-list">
        ${notes.map((n) => {
          const speakTarget = n.upgraded || n.corrected || n.originalSentence;
          return `
            <article class="v10-gr-ai-note-item" data-note-id="${escapeHtml(n.id)}">
              <div class="v10-gr-ai-note-top">
                <div class="v10-gr-ai-note-meta">
                  ${n.score !== null ? `<span class="v10-gr-tag is-point">${n.score} 分</span>` : ''}
                  ${n.verdict ? `<span class="v10-gr-tag">${escapeHtml(n.verdict)}</span>` : ''}
                  <span class="v10-gr-ai-note-time">${escapeHtml(formatNoteTime(n.createdAt))}</span>
                </div>
                <div class="v10-gr-ai-note-actions">
                  ${speakTarget ? `
                    <button type="button" class="v10-gr-audio-btn" data-gr-action="speak" data-text="${escapeHtml(speakTarget)}">
                      ${AI_ICONS.volume} 朗读
                    </button>
                  ` : ''}
                  <button type="button" class="v10-gr-btn v10-gr-btn-ghost v10-gr-btn-xs"
                    data-grai-action="delete-note" data-topic-id="${escapeHtml(topicId)}" data-note-id="${escapeHtml(n.id)}" title="删除此条笔记">
                    ${AI_ICONS.trash} 删除
                  </button>
                </div>
              </div>
              ${n.originalSentence ? `<p class="v10-gr-ai-note-orig">原句：${escapeHtml(n.originalSentence)}</p>` : ''}
              ${n.corrected ? `<p class="v10-gr-ai-note-fix"><strong>规范版：</strong>${escapeHtml(n.corrected)}</p>` : ''}
              ${n.upgraded ? `<p class="v10-gr-ai-note-up"><strong>✦ 升格版：</strong>${escapeHtml(n.upgraded)}</p>` : ''}
              ${(n.whyBetter || n.bonusTip) ? `
                <p class="v10-gr-ai-note-tip">${escapeHtml([n.whyBetter, n.bonusTip].filter(Boolean).join(' · '))}</p>
              ` : ''}
            </article>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

export function renderSentenceCoachPanel(topic) {
  if (!topic) return '';
  const entry = ensureCoachEntry(topic.id);
  const auth = getAuthState();
  const usage = getSessionUsage();
  const selectedKey = getSelectedModelKey();
  const preset = getModelPreset(selectedKey);
  const weakWords = getHighRiskVocabWords(3);
  const sampleWrong = topic.pitfalls?.[0]?.wrong || '';
  const estCoachTok = estimateSentenceCoachTok(topic, entry.draft, entry.selectedTargetWords);
  const estVarTok = estimateVariantDrillTok(topic, null, topic.tier);
  const learnVariantSlotKey = `learn:${topic.id}`;

  return `
    <section class="v10-gr-card v10-gr-ai-card" aria-label="AI 造句实战批改与地道升格">
      <div class="v10-gr-card-sec-head">
        <span class="v10-gr-sec-num v10-gr-sec-num-ai">04</span>
        <div>
          <h2>✦ AI 造句实战批改与地道升格</h2>
          <p>用本专题核心公式写一句英文，AI 逐项排查中式语法雷区、给出高阶改写，并支持沉淀到个人句法笔记</p>
        </div>
      </div>

      <!-- Compact AI Status Toolbar -->
      <div class="v10-gr-ai-toolbar">
        <label class="v10-gr-ai-model-wrap">
          <span class="v10-gr-ai-toolbar-label">模型档位</span>
          <select class="v10-gr-ai-model-select" data-grai-model-select aria-label="选择 AI 模型档位">
            ${CLARVY_MODEL_PRESETS.map((p) => `
              <option value="${escapeHtml(p.key)}" ${p.key === selectedKey ? 'selected' : ''}>
                ${escapeHtml(p.shortLabel)} · ${escapeHtml(p.rate)} (${escapeHtml(p.label.split('·')[0].trim())})
              </option>
            `).join('')}
          </select>
        </label>

        <div class="v10-gr-ai-status-chips">
          <span class="v10-gr-ai-auth-pill ${auth.connected ? 'is-connected' : 'is-guest'}" data-grai-auth-pill>
            <span class="v10-gr-ai-auth-dot"></span>
            ${auth.connected
              ? `已连接 ${escapeHtml(auth.user?.displayName || 'Clarvy')}`
              : '未连接 · 点击生成自动一键轻授权'}
          </span>
          <span class="v10-gr-ai-tok-pill" data-grai-est-tok="${escapeHtml(topic.id)}">
            预估 ~${formatTokenCount(estCoachTok)} tok · ${escapeHtml(preset.rate)}
          </span>
          ${usage.calls > 0 ? `
            <span class="v10-gr-ai-usage-pill" title="本次会话已消耗 Token">
              会话 ${usage.calls} 次 · ${formatTokenCount(usage.totalTokens)} tok
            </span>
          ` : ''}
        </div>
      </div>

      <!-- Challenge Words + One-Click Chinglish Sample -->
      <div class="v10-gr-ai-chips-row">
        ${weakWords.length > 0 ? `
          <div class="v10-gr-ai-challenge-group">
            <span class="v10-gr-ai-chips-label">错词本挑战词</span>
            <div class="v10-gr-ai-chips-list">
              ${weakWords.map((w) => `
                <button type="button" class="v10-gr-ai-word-chip"
                  data-grai-action="insert-word"
                  data-topic-id="${escapeHtml(topic.id)}"
                  data-word="${escapeHtml(w.word)}"
                  title="${escapeHtml(w.zh ? `${w.word}（${w.zh}）— 点击插入输入框` : `点击插入 ${w.word}`)}">
                  + 插入挑战词 <strong>${escapeHtml(w.word)}</strong>${w.zh ? `<small>${escapeHtml(w.zh.slice(0, 8))}</small>` : ''}
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${sampleWrong ? `
          <button type="button" class="v10-gr-btn v10-gr-btn-secondary v10-gr-btn-xs v10-gr-ai-sample-btn"
            data-grai-action="fill-sample-pitfall"
            data-topic-id="${escapeHtml(topic.id)}">
            ${AI_ICONS.wand} 填入典型中式病句试用
          </button>
        ` : ''}
      </div>

      <!-- Sentence Input + Primary Trigger -->
      <div class="v10-gr-ai-composer">
        <textarea
          class="v10-gr-ai-textarea"
          rows="3"
          data-grai-input="sentence"
          data-topic-id="${escapeHtml(topic.id)}"
          placeholder="试着用「${escapeHtml(topic.formula)}」写一句英文，或点击上方「填入典型中式病句试用」零门槛体验…"
          aria-label="造句实战输入框"
        >${escapeHtml(entry.draft)}</textarea>

        <div class="v10-gr-ai-composer-foot">
          <span class="v10-gr-ai-composer-hint">仅在点击按钮后请求 AI，绝不后台偷跑 Token</span>
          <div class="v10-gr-ai-composer-btns">
            ${entry.streaming ? `
              <button type="button" class="v10-gr-btn v10-gr-btn-ghost" data-grai-action="stop-sentence" data-topic-id="${escapeHtml(topic.id)}">
                ${AI_ICONS.stop} 停止生成
              </button>
            ` : ''}
            <button type="button"
              class="v10-gr-btn v10-gr-btn-primary"
              data-grai-action="run-sentence"
              data-topic-id="${escapeHtml(topic.id)}"
              ${entry.streaming ? 'disabled' : ''}>
              ${AI_ICONS.bolt}
              <span>AI 批改并升级地道表达</span>
              <span class="v10-gr-ai-btn-cost" data-grai-btn-cost="${escapeHtml(topic.id)}">~${formatTokenCount(estCoachTok)} tok · ${escapeHtml(preset.rate)}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Streaming / Result / Error Output -->
      <div data-grai-coach-output="${escapeHtml(topic.id)}">
        ${renderSentenceCoachResult(topic, entry)}
      </div>

      <!-- Persistent Topic Syntax Notes -->
      <div data-grai-notes-host="${escapeHtml(topic.id)}">
        ${renderTopicNotesSection(topic.id)}
      </div>

      <!-- Bottom Quick Entry for 3-Question AI Variant Drill -->
      <div class="v10-gr-ai-panel-foot">
        <div class="v10-gr-ai-panel-foot-copy">
          <strong>想立刻检验本考点掌握度？</strong>
          <span>让 AI 结合你的薄弱词汇现场出 3 道同考点变式题，直接进入无压演练。</span>
        </div>
        <button type="button"
          class="v10-gr-btn v10-gr-btn-accent-soft"
          data-grai-action="run-variant"
          data-slot-key="${escapeHtml(learnVariantSlotKey)}"
          data-topic-id="${escapeHtml(topic.id)}"
          data-tier="${escapeHtml(topic.tier)}"
          ${variantState.streaming ? 'disabled' : ''}>
          ${AI_ICONS.sparkle}
          <span>AI 生成 3 道同考点变式题原地加练</span>
          <span class="v10-gr-ai-btn-cost is-soft" data-grai-rate-badge data-grai-est-base="${estVarTok}">~${formatTokenCount(estVarTok)} tok · ${escapeHtml(preset.shortLabel)} · ${escapeHtml(preset.rate)}</span>
        </button>
      </div>

      <div data-grai-slot="variant-status" data-slot-key="${escapeHtml(learnVariantSlotKey)}">
        ${renderVariantStatusBox(learnVariantSlotKey)}
      </div>
    </section>
  `;
}

// ==================== 2. VARIANT DRILL STATUS RENDERER ====================

export function renderVariantStatusBox(slotKey) {
  if (!slotKey || variantState.slotKey !== slotKey) return '';

  if (variantState.streaming) {
    const { previewText, hasJsonStarted } = stripTrailingJsonBlock(variantState.rawText);
    return `
      <div class="v10-gr-ai-variant-bar" data-grai-stream-box="variant:${escapeHtml(slotKey)}">
        <div class="v10-gr-ai-stream-head">
          <span class="v10-gr-ai-pulse"></span>
          <strong>正在生成 3 道同考点变式加练题…</strong>
          <button type="button" class="v10-gr-btn v10-gr-btn-ghost v10-gr-btn-xs" data-grai-action="stop-variant">
            ${AI_ICONS.stop} 停止生成
          </button>
        </div>
        <div class="v10-gr-ai-stream-body" data-grai-stream-preview="variant:${escapeHtml(slotKey)}">
          ${previewText
            ? renderSafeRichText(previewText)
            : '<p class="v10-gr-ai-muted">正在出题并校验四选一干扰项…</p>'}
          ${hasJsonStarted ? '<p class="v10-gr-ai-muted">正在装填题目到无压演练引擎…</p>' : ''}
        </div>
      </div>
    `;
  }

  if (variantState.error) {
    return renderAiErrorBox(variantState.error, {
      scope: 'variant',
      slotKey,
      topicId: variantState.topic?.id || '',
      key: variantState.mistakeUid || ''
    });
  }

  return '';
}

// ==================== 3. MISTAKE EXPLAIN BOX RENDERER ====================

export function renderMistakeExplainBox(explainKey) {
  const entry = explainByKey.get(String(explainKey || ''));
  if (!entry || !entry.open) return '';

  const preset = getCurrentPreset();
  const estVarTok = estimateVariantDrillTok(entry.topic, entry.question, entry.tier);
  const variantSlotKey = `explain:${explainKey}`;

  if (entry.streaming) {
    const { previewText, hasJsonStarted } = stripTrailingJsonBlock(entry.rawText);
    return `
      <div class="v10-gr-ai-explain-box" data-grai-stream-box="explain:${escapeHtml(explainKey)}">
        <div class="v10-gr-ai-stream-head">
          <span class="v10-gr-ai-pulse"></span>
          <strong>✦ AI 正在深度拆解错因与母语干扰源…</strong>
          <button type="button" class="v10-gr-btn v10-gr-btn-ghost v10-gr-btn-xs" data-grai-action="stop-explain" data-explain-key="${escapeHtml(explainKey)}">
            ${AI_ICONS.stop} 停止生成
          </button>
        </div>
        <div class="v10-gr-ai-stream-body" data-grai-stream-preview="explain:${escapeHtml(explainKey)}">
          ${previewText
            ? renderSafeRichText(previewText)
            : '<p class="v10-gr-ai-muted">正在定位中式思维干扰点与 3 秒秒杀法则…</p>'}
          ${hasJsonStarted ? '<p class="v10-gr-ai-muted">正在整理结构化正反例句对照…</p>' : ''}
        </div>
      </div>
    `;
  }

  if (entry.error) {
    return `
      <div class="v10-gr-ai-explain-box">
        ${renderAiErrorBox(entry.error, {
          scope: 'explain',
          key: explainKey,
          topicId: entry.topic?.id || ''
        })}
      </div>
    `;
  }

  const res = entry.result;
  if (!res) return '';

  return `
    <div class="v10-gr-ai-explain-box" data-grai-explain-result="${escapeHtml(explainKey)}">
      <div class="v10-gr-ai-explain-head">
        <span class="v10-gr-ai-explain-badge">${AI_ICONS.sparkle} AI 深度错因拆解</span>
        <button type="button" class="v10-gr-link-btn" data-grai-action="close-explain" data-explain-key="${escapeHtml(explainKey)}">收起</button>
      </div>

      ${res.summaryMd ? `
        <div class="v10-gr-ai-explain-summary">${renderSafeRichText(res.summaryMd)}</div>
      ` : ''}

      <div class="v10-gr-ai-explain-cards">
        ${res.interference ? `
          <div class="v10-gr-ai-explain-item is-crimson">
            <span class="v10-gr-ai-explain-kicker">母语干扰源</span>
            <p>${escapeHtml(res.interference)}</p>
          </div>
        ` : ''}
        ${res.fastRule ? `
          <div class="v10-gr-ai-explain-item is-accent">
            <span class="v10-gr-ai-explain-kicker">3 秒秒杀步</span>
            <p>${escapeHtml(res.fastRule)}</p>
          </div>
        ` : ''}
      </div>

      ${(res.contrastWrong || res.contrastRight) ? `
        <div class="v10-gr-ai-contrast-row">
          ${res.contrastWrong ? `
            <div class="v10-gr-ai-contrast-cell is-wrong">
              <span class="v10-gr-ai-sent-tag is-wrong">✗ 易错类比</span>
              <p>${escapeHtml(res.contrastWrong)}</p>
            </div>
          ` : ''}
          ${res.contrastRight ? `
            <div class="v10-gr-ai-contrast-cell is-right">
              <div class="v10-gr-ai-sent-head">
                <span class="v10-gr-ai-sent-tag is-upgraded">✓ 地道正句</span>
                <button type="button" class="v10-gr-audio-btn" data-gr-action="speak" data-text="${escapeHtml(res.contrastRight)}">
                  ${AI_ICONS.volume} 朗读
                </button>
              </div>
              <p>${escapeHtml(res.contrastRight)}</p>
            </div>
          ` : ''}
        </div>
      ` : ''}

      <div class="v10-gr-ai-explain-foot">
        <button type="button"
          class="v10-gr-btn v10-gr-btn-accent-soft v10-gr-btn-xs"
          data-grai-action="run-variant-from-explain"
          data-explain-key="${escapeHtml(explainKey)}"
          data-slot-key="${escapeHtml(variantSlotKey)}"
          ${variantState.streaming ? 'disabled' : ''}>
          ${AI_ICONS.sparkle}
          <span>生成 3 道同类变式加练</span>
          <span class="v10-gr-ai-btn-cost is-soft" data-grai-rate-badge data-grai-est-base="${estVarTok}">~${formatTokenCount(estVarTok)} tok · ${escapeHtml(preset.shortLabel)} · ${escapeHtml(preset.rate)}</span>
        </button>
      </div>

      <div data-grai-slot="variant-status" data-slot-key="${escapeHtml(variantSlotKey)}">
        ${renderVariantStatusBox(variantSlotKey)}
      </div>
    </div>
  `;
}

// ==================== TARGETED DOM PATCHERS (NO FOCUS LOSS) ====================

function patchSentenceCoachOutput(topicId) {
  const container = hostBridge.getContainer?.();
  if (!container) return;
  const topic = hostBridge.getTopicById?.(topicId);
  if (!topic) return;
  const entry = ensureCoachEntry(topicId);
  const outEl = container.querySelector(`[data-grai-coach-output="${cssEscape(topicId)}"]`);
  if (outEl) {
    outEl.innerHTML = renderSentenceCoachResult(topic, entry);
  }
  const runBtn = container.querySelector(`[data-grai-action="run-sentence"][data-topic-id="${cssEscape(topicId)}"]`);
  if (runBtn) {
    runBtn.disabled = Boolean(entry.streaming);
  }
  // Sync stop button visibility in composer foot
  const panelSlot = container.querySelector(`[data-grai-slot="sentence-coach"][data-topic-id="${cssEscape(topicId)}"]`);
  if (panelSlot) {
    const composerBtns = panelSlot.querySelector('.v10-gr-ai-composer-btns');
    if (composerBtns) {
      const existingStop = composerBtns.querySelector('[data-grai-action="stop-sentence"]');
      if (entry.streaming && !existingStop) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'v10-gr-btn v10-gr-btn-ghost';
        btn.dataset.graiAction = 'stop-sentence';
        btn.dataset.topicId = topicId;
        btn.innerHTML = `${AI_ICONS.stop} 停止生成`;
        composerBtns.prepend(btn);
      } else if (!entry.streaming && existingStop) {
        existingStop.remove();
      }
    }
  }
  refreshUsageAndAuthBadges();
}

function patchStreamPreview(streamKey, rawText, jsonHintText) {
  const container = hostBridge.getContainer?.();
  if (!container) return;
  const previewEl = container.querySelector(`[data-grai-stream-preview="${cssEscape(streamKey)}"]`);
  if (!previewEl) return false;
  const { previewText, hasJsonStarted } = stripTrailingJsonBlock(rawText);
  previewEl.innerHTML = `
    ${previewText ? renderSafeRichText(previewText) : '<p class="v10-gr-ai-muted">正在生成中…</p>'}
    ${hasJsonStarted ? `<p class="v10-gr-ai-muted">${escapeHtml(jsonHintText)}</p>` : ''}
  `;
  return true;
}

function patchTopicNotes(topicId) {
  const container = hostBridge.getContainer?.();
  if (!container) return;
  const host = container.querySelector(`[data-grai-notes-host="${cssEscape(topicId)}"]`);
  if (host) {
    host.innerHTML = renderTopicNotesSection(topicId);
  }
}

function patchVariantSlot(slotKey) {
  const container = hostBridge.getContainer?.();
  if (!container || !slotKey) return;
  const slot = container.querySelector(`[data-grai-slot="variant-status"][data-slot-key="${cssEscape(slotKey)}"]`);
  if (slot) {
    slot.innerHTML = renderVariantStatusBox(slotKey);
  }
  // Update disabled state on variant trigger buttons
  container.querySelectorAll('[data-grai-action="run-variant"], [data-grai-action="run-variant-from-explain"]').forEach((btn) => {
    btn.disabled = Boolean(variantState.streaming);
  });
  refreshUsageAndAuthBadges();
}

function patchExplainSlot(explainKey) {
  const container = hostBridge.getContainer?.();
  if (!container || !explainKey) return;
  const slot = container.querySelector(`[data-grai-slot="explain-box"][data-explain-key="${cssEscape(explainKey)}"]`);
  if (slot) {
    slot.innerHTML = renderMistakeExplainBox(explainKey);
  }
  refreshUsageAndAuthBadges();
}

function refreshTokenAndModelUI() {
  const container = hostBridge.getContainer?.();
  if (!container) return;
  const selectedKey = getSelectedModelKey();
  const preset = getModelPreset(selectedKey);

  container.querySelectorAll('[data-grai-model-select]').forEach((sel) => {
    if (sel.value !== selectedKey) sel.value = selectedKey;
  });

  // Refresh sentence coach estimated token displays
  container.querySelectorAll('[data-grai-est-tok]').forEach((el) => {
    const topicId = el.dataset.graiEstTok;
    const topic = hostBridge.getTopicById?.(topicId);
    if (!topic) return;
    const entry = ensureCoachEntry(topicId);
    const tok = estimateSentenceCoachTok(topic, entry.draft, entry.selectedTargetWords);
    el.textContent = `预估 ~${formatTokenCount(tok)} tok · ${preset.rate}`;
    const btnCost = container.querySelector(`[data-grai-btn-cost="${cssEscape(topicId)}"]`);
    if (btnCost) btnCost.textContent = `~${formatTokenCount(tok)} tok · ${preset.rate}`;
  });

  // Refresh variant / explain button rate badges
  container.querySelectorAll('[data-grai-rate-badge]').forEach((el) => {
    const tok = el.dataset.graiEstBase || '420';
    el.textContent = `~${formatTokenCount(tok)} tok · ${preset.shortLabel} · ${preset.rate}`;
  });
}

function refreshUsageAndAuthBadges() {
  const container = hostBridge.getContainer?.();
  if (!container) return;
  const auth = getAuthState();
  container.querySelectorAll('[data-grai-auth-pill]').forEach((el) => {
    el.classList.toggle('is-connected', Boolean(auth.connected));
    el.classList.toggle('is-guest', !auth.connected);
    el.innerHTML = `
      <span class="v10-gr-ai-auth-dot"></span>
      ${auth.connected
        ? `已连接 ${escapeHtml(auth.user?.displayName || 'Clarvy')}`
        : '未连接 · 点击生成自动一键轻授权'}
    `;
  });
}

function cssEscape(value) {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(String(value ?? ''));
  }
  return String(value ?? '').replace(/["\\]/g, '\\$&');
}

function ensureAuthChangeListener() {
  if (authListenerBound || typeof window === 'undefined') return;
  authListenerBound = true;
  window.addEventListener('lexiblade:clarvy-auth-changed', () => {
    refreshUsageAndAuthBadges();
  });
}

// ==================== ASYNC AI EXECUTION PIPELINES ====================

export async function triggerSentenceCoach(topicId, { maxTokens = DEFAULT_MAX_TOKENS } = {}) {
  const topic = hostBridge.getTopicById?.(topicId);
  if (!topic) return false;

  const entry = ensureCoachEntry(topic.id);
  const sentence = String(entry.draft || '').trim();
  if (!sentence) {
    notifyUser('请先输入一句英文造句，或点击「填入典型中式病句试用」', 'warn');
    const ta = hostBridge.getContainer?.()?.querySelector(`textarea[data-grai-input="sentence"][data-topic-id="${cssEscape(topic.id)}"]`);
    if (ta) ta.focus();
    return false;
  }

  const pendingTask = {
    scope: 'grammar',
    action: 'sentence',
    topicId: topic.id,
    tier: topic.tier,
    sentence,
    mistakeUid: null,
    autoRun: true
  };
  if (!ensureConnectedOrRedirect(pendingTask)) {
    return false;
  }

  if (sentenceAbortController) {
    try { sentenceAbortController.abort(); } catch {}
  }
  const controller = new AbortController();
  sentenceAbortController = controller;

  entry.streaming = true;
  entry.rawText = '';
  entry.reasoning = '';
  entry.error = null;
  entry.result = null;
  entry.savedNoteId = null;
  entry.lastSentence = sentence;
  entry.lastMaxTokens = maxTokens;
  patchSentenceCoachOutput(topic.id);

  const ctx = hostBridge.getContext?.() || {};
  const messages = buildGrammarSentenceCoachMessages({
    topic,
    sentence,
    targetWords: entry.selectedTargetWords.slice(0, 5),
    textbookName: ctx.currentTextbookName || ''
  });

  trackClarvyEvent('ai_grammar_sentence_start', topic.id, getSelectedModelKey());

  try {
    const res = await streamClarvyChat({
      messages,
      modelKey: getSelectedModelKey(),
      maxTokens,
      signal: controller.signal,
      onDelta: (_delta, full) => {
        if (sentenceAbortController !== controller) return;
        entry.rawText = full;
        if (!patchStreamPreview(`sentence:${topic.id}`, full, '正在生成结构化诊断卡与升格句…')) {
          patchSentenceCoachOutput(topic.id);
        }
      },
      onReasoningDelta: (_delta, fullReasoning) => {
        if (sentenceAbortController !== controller) return;
        entry.reasoning = fullReasoning;
      }
    });

    if (sentenceAbortController !== controller) return false;
    entry.streaming = false;
    entry.rawText = res.content || entry.rawText;
    entry.result = parseGrammarSentenceCoachOutput(entry.rawText);
    entry.error = null;
    sentenceAbortController = null;
    trackClarvyEvent('ai_grammar_sentence_done', topic.id, res.model || getSelectedModelKey());
    patchSentenceCoachOutput(topic.id);
    return true;
  } catch (err) {
    if (sentenceAbortController === controller) {
      sentenceAbortController = null;
    }
    entry.streaming = false;
    if (err?.code === 'ABORTED') {
      notifyUser('已停止造句批改生成', 'info');
      patchSentenceCoachOutput(topic.id);
      return false;
    }
    entry.error = normalizeAiError(err);
    patchSentenceCoachOutput(topic.id);
    return false;
  }
}

export async function triggerVariantDrill({
  slotKey,
  topic = null,
  mistakeQuestion = null,
  mistakeUid = null,
  tier = null,
  maxTokens = DEFAULT_MAX_TOKENS
} = {}) {
  const resolvedTopic = topic || (mistakeQuestion ? hostBridge.resolveTopicForQuestion?.(mistakeQuestion, tier || mistakeQuestion.tier) : null);
  const resolvedTier = tier || resolvedTopic?.tier || mistakeQuestion?.tier || hostBridge.getActiveTier?.() || 'college';
  const resolvedSlotKey = slotKey || (mistakeUid ? `mistake:${mistakeUid}` : `learn:${resolvedTopic?.id || 'general'}`);

  const pendingTask = {
    scope: 'grammar',
    action: 'variant',
    topicId: resolvedTopic?.id || null,
    tier: resolvedTier,
    sentence: '',
    mistakeUid: mistakeUid || null,
    autoRun: true
  };
  if (!ensureConnectedOrRedirect(pendingTask)) {
    return false;
  }

  if (variantAbortController) {
    try { variantAbortController.abort(); } catch {}
  }
  const prevSlotKey = variantState.slotKey;
  const controller = new AbortController();
  variantAbortController = controller;

  variantState.slotKey = resolvedSlotKey;
  variantState.topic = resolvedTopic;
  variantState.mistakeQuestion = mistakeQuestion;
  variantState.mistakeUid = mistakeUid;
  variantState.tier = resolvedTier;
  variantState.streaming = true;
  variantState.rawText = '';
  variantState.reasoning = '';
  variantState.error = null;
  variantState.lastMaxTokens = maxTokens;

  if (prevSlotKey && prevSlotKey !== resolvedSlotKey) {
    patchVariantSlot(prevSlotKey);
  }
  patchVariantSlot(resolvedSlotKey);

  const weakWords = getHighRiskVocabWords(4).map((w) => w.word);
  const messages = buildGrammarVariantDrillMessages({
    topic: resolvedTopic,
    mistakeQuestion,
    count: 3,
    weakWords,
    tier: resolvedTier
  });

  trackClarvyEvent('ai_grammar_variant_start', resolvedTopic?.id || resolvedTier, getSelectedModelKey());

  try {
    const res = await streamClarvyChat({
      messages,
      modelKey: getSelectedModelKey(),
      maxTokens,
      signal: controller.signal,
      onDelta: (_delta, full) => {
        if (variantAbortController !== controller) return;
        variantState.rawText = full;
        if (!patchStreamPreview(`variant:${resolvedSlotKey}`, full, '正在校验 3 道变式题选项与答案…')) {
          patchVariantSlot(resolvedSlotKey);
        }
      },
      onReasoningDelta: (_delta, fullReasoning) => {
        if (variantAbortController !== controller) return;
        variantState.reasoning = fullReasoning;
      }
    });

    if (variantAbortController !== controller) return false;
    variantAbortController = null;
    variantState.streaming = false;
    variantState.rawText = res.content || variantState.rawText;

    const parsed = parseGrammarVariantDrillOutput(variantState.rawText, {
      topicId: resolvedTopic?.id || null,
      tier: resolvedTier,
      defaultPoint: mistakeQuestion?.point || resolvedTopic?.title || '同考点变式'
    });

    if (!parsed || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
      variantState.error = {
        code: 'LENGTH_TRUNCATED',
        message: 'AI 未能解析出合规的四选一变式题，请重试或放宽输出上限',
        canFallbackAuto: false,
        canRetryLargerTokens: true
      };
      patchVariantSlot(resolvedSlotKey);
      return false;
    }

    // Clear status box and inject directly into Grammar Dojo drill engine
    variantState.slotKey = null;
    variantState.error = null;
    trackClarvyEvent('ai_grammar_variant_done', resolvedTopic?.id || resolvedTier, String(parsed.questions.length));
    hostBridge.onStartVariantDrill?.({
      questions: parsed.questions,
      intro: parsed.intro || '',
      topicId: resolvedTopic?.id || null,
      tier: resolvedTier
    });
    return true;
  } catch (err) {
    if (variantAbortController === controller) {
      variantAbortController = null;
    }
    variantState.streaming = false;
    if (err?.code === 'ABORTED') {
      variantState.slotKey = null;
      notifyUser('已取消 AI 变式题生成', 'info');
      patchVariantSlot(resolvedSlotKey);
      return false;
    }
    variantState.error = normalizeAiError(err);
    patchVariantSlot(resolvedSlotKey);
    return false;
  }
}

export async function triggerMistakeExplain({
  explainKey,
  question,
  topic = null,
  tier = null,
  mistakeUid = null,
  maxTokens = DEFAULT_MAX_TOKENS
} = {}) {
  if (!explainKey || !question) return false;
  const resolvedTopic = topic || hostBridge.resolveTopicForQuestion?.(question, tier || question.tier) || null;
  const resolvedTier = tier || question.tier || resolvedTopic?.tier || hostBridge.getActiveTier?.() || 'college';

  const pendingTask = {
    scope: 'grammar',
    action: 'explain',
    topicId: resolvedTopic?.id || null,
    tier: resolvedTier,
    sentence: '',
    mistakeUid: mistakeUid || null,
    autoRun: true
  };
  if (!ensureConnectedOrRedirect(pendingTask)) {
    return false;
  }

  const prevCtrl = explainAbortControllers.get(explainKey);
  if (prevCtrl) {
    try { prevCtrl.abort(); } catch {}
  }
  const controller = new AbortController();
  explainAbortControllers.set(explainKey, controller);

  const entry = {
    key: explainKey,
    question,
    topic: resolvedTopic,
    tier: resolvedTier,
    mistakeUid: mistakeUid || null,
    open: true,
    streaming: true,
    rawText: '',
    reasoning: '',
    result: null,
    error: null,
    lastMaxTokens: maxTokens
  };
  explainByKey.set(explainKey, entry);
  patchExplainSlot(explainKey);

  const messages = buildGrammarMistakeExplainMessages({
    question,
    topic: resolvedTopic,
    tier: resolvedTier
  });

  trackClarvyEvent('ai_grammar_explain_start', resolvedTopic?.id || resolvedTier, getSelectedModelKey());

  try {
    const res = await streamClarvyChat({
      messages,
      modelKey: getSelectedModelKey(),
      maxTokens,
      signal: controller.signal,
      onDelta: (_delta, full) => {
        if (explainAbortControllers.get(explainKey) !== controller) return;
        entry.rawText = full;
        if (!patchStreamPreview(`explain:${explainKey}`, full, '正在整理母语干扰源与类比正反对照…')) {
          patchExplainSlot(explainKey);
        }
      },
      onReasoningDelta: (_delta, fullReasoning) => {
        if (explainAbortControllers.get(explainKey) !== controller) return;
        entry.reasoning = fullReasoning;
      }
    });

    if (explainAbortControllers.get(explainKey) !== controller) return false;
    explainAbortControllers.delete(explainKey);
    entry.streaming = false;
    entry.rawText = res.content || entry.rawText;
    entry.result = parseGrammarMistakeExplainOutput(entry.rawText);
    entry.error = null;
    trackClarvyEvent('ai_grammar_explain_done', resolvedTopic?.id || resolvedTier, res.model || getSelectedModelKey());
    patchExplainSlot(explainKey);
    return true;
  } catch (err) {
    if (explainAbortControllers.get(explainKey) === controller) {
      explainAbortControllers.delete(explainKey);
    }
    entry.streaming = false;
    if (err?.code === 'ABORTED') {
      entry.open = false;
      notifyUser('已停止错因拆解', 'info');
      patchExplainSlot(explainKey);
      return false;
    }
    entry.error = normalizeAiError(err);
    patchExplainSlot(explainKey);
    return false;
  }
}

// ==================== DELEGATED EVENT HANDLERS ====================

function handleGrammarAiInput(e) {
  const ta = e.target.closest('textarea[data-grai-input="sentence"]');
  if (!ta) return;
  const topicId = ta.dataset.topicId;
  if (!topicId) return;
  const entry = ensureCoachEntry(topicId);
  entry.draft = ta.value;

  // Update only token estimate pill without touching textarea DOM
  const topic = hostBridge.getTopicById?.(topicId);
  if (topic) {
    const preset = getCurrentPreset();
    const tok = estimateSentenceCoachTok(topic, entry.draft, entry.selectedTargetWords);
    const container = hostBridge.getContainer?.();
    const estEl = container?.querySelector(`[data-grai-est-tok="${cssEscape(topicId)}"]`);
    if (estEl) estEl.textContent = `预估 ~${formatTokenCount(tok)} tok · ${preset.rate}`;
    const costEl = container?.querySelector(`[data-grai-btn-cost="${cssEscape(topicId)}"]`);
    if (costEl) costEl.textContent = `~${formatTokenCount(tok)} tok · ${preset.rate}`;
  }
}

function handleGrammarAiChange(e) {
  const sel = e.target.closest('select[data-grai-model-select]');
  if (!sel) return;
  setSelectedModelKey(sel.value);
  refreshTokenAndModelUI();
}

function handleGrammarAiClick(e) {
  const target = e.target.closest('[data-grai-action]');
  if (!target || target.disabled) return;

  const action = target.dataset.graiAction;
  const topicId = target.dataset.topicId || '';

  switch (action) {
    case 'insert-word': {
      const word = target.dataset.word || '';
      if (!topicId || !word) return;
      const entry = ensureCoachEntry(topicId);
      const trimmed = String(entry.draft || '').trimEnd();
      entry.draft = trimmed ? `${trimmed} ${word} ` : `${word} `;
      if (!entry.selectedTargetWords.includes(word)) {
        entry.selectedTargetWords.push(word);
      }
      const ta = hostBridge.getContainer?.()?.querySelector(`textarea[data-grai-input="sentence"][data-topic-id="${cssEscape(topicId)}"]`);
      if (ta) {
        ta.value = entry.draft;
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
      }
      refreshTokenAndModelUI();
      break;
    }

    case 'fill-sample-pitfall': {
      const topic = hostBridge.getTopicById?.(topicId);
      const sample = topic?.pitfalls?.[0]?.wrong;
      if (!topic || !sample) return;
      const entry = ensureCoachEntry(topic.id);
      entry.draft = sample;
      entry.error = null;
      const ta = hostBridge.getContainer?.()?.querySelector(`textarea[data-grai-input="sentence"][data-topic-id="${cssEscape(topic.id)}"]`);
      if (ta) {
        ta.value = sample;
        ta.focus();
      }
      refreshTokenAndModelUI();
      break;
    }

    case 'run-sentence': {
      triggerSentenceCoach(topicId);
      break;
    }

    case 'stop-sentence': {
      if (sentenceAbortController) {
        try { sentenceAbortController.abort(); } catch {}
        sentenceAbortController = null;
      }
      break;
    }

    case 'save-note': {
      const entry = ensureCoachEntry(topicId);
      if (!entry.result || entry.savedNoteId) return;
      const saved = addTopicAiNote(topicId, {
        originalSentence: entry.lastSentence || entry.draft,
        score: entry.result.score,
        verdict: entry.result.verdict,
        corrected: entry.result.corrected,
        upgraded: entry.result.upgraded,
        whyBetter: entry.result.whyBetter,
        bonusTip: entry.result.bonusTip
      });
      if (saved) {
        entry.savedNoteId = saved.id;
        notifyUser('已存入本专题个人句法笔记 ✓', 'success');
        patchSentenceCoachOutput(topicId);
        patchTopicNotes(topicId);
      }
      break;
    }

    case 'delete-note': {
      const noteId = target.dataset.noteId || '';
      if (deleteTopicAiNote(topicId, noteId)) {
        const entry = coachByTopic.get(topicId);
        if (entry && entry.savedNoteId === noteId) {
          entry.savedNoteId = null;
          patchSentenceCoachOutput(topicId);
        }
        patchTopicNotes(topicId);
        notifyUser('已删除该条句法笔记', 'info');
      }
      break;
    }

    case 'run-variant': {
      const slotKey = target.dataset.slotKey || '';
      const tier = target.dataset.tier || hostBridge.getActiveTier?.() || 'college';
      const mistakeUid = target.dataset.mistakeUid || null;
      const mistakeQuestion = mistakeUid ? hostBridge.getMistakeByUid?.(mistakeUid) : null;
      const topic = topicId
        ? hostBridge.getTopicById?.(topicId)
        : (mistakeQuestion ? hostBridge.resolveTopicForQuestion?.(mistakeQuestion, tier) : null);
      triggerVariantDrill({
        slotKey,
        topic,
        mistakeQuestion,
        mistakeUid,
        tier
      });
      break;
    }

    case 'run-variant-from-explain': {
      const explainKey = target.dataset.explainKey || '';
      const slotKey = target.dataset.slotKey || `explain:${explainKey}`;
      const entry = explainByKey.get(explainKey);
      if (!entry) return;
      triggerVariantDrill({
        slotKey,
        topic: entry.topic,
        mistakeQuestion: entry.question,
        mistakeUid: entry.mistakeUid,
        tier: entry.tier
      });
      break;
    }

    case 'stop-variant': {
      if (variantAbortController) {
        try { variantAbortController.abort(); } catch {}
        variantAbortController = null;
      }
      break;
    }

    case 'run-explain-mistake': {
      const uid = target.dataset.uid || '';
      const explainKey = `mistake:${uid}`;
      const existing = explainByKey.get(explainKey);
      if (existing && existing.streaming) return;
      if (existing && existing.result && !existing.error) {
        existing.open = !existing.open;
        patchExplainSlot(explainKey);
        return;
      }
      const mistake = hostBridge.getMistakeByUid?.(uid);
      if (!mistake) return;
      const topic = hostBridge.resolveTopicForQuestion?.(mistake, mistake.tier || hostBridge.getActiveTier?.());
      triggerMistakeExplain({
        explainKey,
        question: mistake,
        topic,
        tier: mistake.tier || topic?.tier || hostBridge.getActiveTier?.(),
        mistakeUid: uid
      });
      break;
    }

    case 'run-explain-drill': {
      const drillKey = target.dataset.explainKey || '';
      const mistakeUid = target.dataset.mistakeUid || null;
      const existing = explainByKey.get(drillKey);
      if (existing && existing.streaming) return;
      if (existing && existing.result && !existing.error) {
        existing.open = !existing.open;
        patchExplainSlot(drillKey);
        return;
      }
      const q = hostBridge.getDrillQuestionByKey?.(drillKey);
      if (!q) return;
      const topic = topicId
        ? hostBridge.getTopicById?.(topicId)
        : hostBridge.resolveTopicForQuestion?.(q, q.tier || hostBridge.getActiveTier?.());
      triggerMistakeExplain({
        explainKey: drillKey,
        question: q,
        topic,
        tier: q.tier || topic?.tier || hostBridge.getActiveTier?.(),
        mistakeUid
      });
      break;
    }

    case 'stop-explain': {
      const explainKey = target.dataset.explainKey || '';
      const ctrl = explainAbortControllers.get(explainKey);
      if (ctrl) {
        try { ctrl.abort(); } catch {}
        explainAbortControllers.delete(explainKey);
      }
      break;
    }

    case 'close-explain': {
      const explainKey = target.dataset.explainKey || '';
      const entry = explainByKey.get(explainKey);
      if (entry) {
        entry.open = false;
        patchExplainSlot(explainKey);
      }
      break;
    }

    case 'err-dismiss': {
      const scope = target.dataset.graiErrScope;
      if (scope === 'sentence' && topicId) {
        const entry = coachByTopic.get(topicId);
        if (entry) {
          entry.error = null;
          patchSentenceCoachOutput(topicId);
        }
      } else if (scope === 'variant') {
        const sk = variantState.slotKey;
        variantState.error = null;
        variantState.slotKey = null;
        if (sk) patchVariantSlot(sk);
      } else if (scope === 'explain') {
        const ek = target.dataset.graiErrKey || '';
        const entry = explainByKey.get(ek);
        if (entry) {
          entry.error = null;
          entry.open = false;
          patchExplainSlot(ek);
        }
      }
      break;
    }

    case 'err-reauth':
    case 'err-retry':
    case 'err-retry-large':
    case 'err-switch-model': {
      const scope = target.dataset.graiErrScope;
      const nextMaxTokens = action === 'err-retry-large' ? LARGE_RETRY_MAX_TOKENS : DEFAULT_MAX_TOKENS;

      if (action === 'err-switch-model') {
        const modelKey = target.dataset.modelKey || 'auto';
        setSelectedModelKey(modelKey);
        refreshTokenAndModelUI();
      }

      if (scope === 'sentence' && topicId) {
        triggerSentenceCoach(topicId, { maxTokens: nextMaxTokens });
      } else if (scope === 'variant') {
        triggerVariantDrill({
          slotKey: target.dataset.slotKey || variantState.slotKey,
          topic: variantState.topic || (topicId ? hostBridge.getTopicById?.(topicId) : null),
          mistakeQuestion: variantState.mistakeQuestion,
          mistakeUid: variantState.mistakeUid || target.dataset.graiErrKey || null,
          tier: variantState.tier,
          maxTokens: nextMaxTokens
        });
      } else if (scope === 'explain') {
        const ek = target.dataset.graiErrKey || '';
        const entry = explainByKey.get(ek);
        if (entry) {
          triggerMistakeExplain({
            explainKey: ek,
            question: entry.question,
            topic: entry.topic,
            tier: entry.tier,
            mistakeUid: entry.mistakeUid,
            maxTokens: nextMaxTokens
          });
        }
      }
      break;
    }

    default:
      break;
  }
}
