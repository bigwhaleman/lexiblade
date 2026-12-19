/**
 * LexiBlade Phase 1A — 从简 Clarvy 站内 AI 助教工作台 UI
 * 挂载容器: #v10-ai-drawer-root (位于 #v10-drawer-ai 内)
 * 严格遵循 visitor_only_quota、成本透明与零 XSS 规范
 */

import {
  CLARVY_MODEL_PRESETS,
  getSelectedModelKey,
  setSelectedModelKey,
  getModelPreset,
  getAuthState,
  loginWithClarvy,
  logoutClarvyAuth,
  streamClarvyChat,
  estimateTokens,
  getSessionUsage,
  resetSessionUsage,
  trackClarvyEvent,
  buildClarvyExternalUrl,
  buildMistakesCoachMessages,
  parseMistakesCoachOutput,
  buildCustomDeckMessages,
  parseCustomDeckOutput
} from './clarvy-ai-client.js';
import { copyTextSafe } from './clarvy-growth.js';
import {
  initTutorChat,
  renderTutorChatHtml,
  bindTutorChatEvents,
  refreshTutorContext,
  prepareTutorPrompt,
  sendTutorMessage,
  abortTutorStream,
  isTutorStreaming,
  getTutorPendingSnapshot,
  restoreTutorPendingSnapshot,
  updateTutorAuthUi,
  reloadTutorSessionsFromStorage
} from './ai-tutor-chat.js';

const STORAGE_MISTAKES_KEY = 'lexiblade_mistakes_v1';
const STORAGE_MASTERED_KEY = 'lexiblade_mastered_v1';

const SAMPLE_MISTAKE_WORDS = [
  { word: 'accommodate', zh: '容纳；适应', lastWrong: 'acomodate', wrongCount: 3, pos: 'v.' },
  { word: 'necessary', zh: '必要的；必需的', lastWrong: 'neccessary', wrongCount: 2, pos: 'adj.' },
  { word: 'definitely', zh: '明确地；肯定地', lastWrong: 'definately', wrongCount: 3, pos: 'adv.' },
  { word: 'embarrass', zh: '使尴尬；使窘迫', lastWrong: 'embarass', wrongCount: 2, pos: 'v.' }
];

const DECK_PRESET_CHIPS = [
  {
    label: '计算机复试口语 8 词',
    count: 8,
    text: '计算机考研复试英语口语高频核心词（涵盖算法复杂度、系统架构、项目协作与科研表达）'
  },
  {
    label: '雅思环保大作文动词 8 词',
    count: 8,
    text: '雅思写作环保与可持续发展主题高分核心动词及学术表达'
  },
  {
    label: '粘贴一段科技新闻提词',
    count: 8,
    text: 'Researchers unveiled a resilient low-power chip that can accelerate on-device AI inference while slashing energy consumption. By integrating photonic interconnects, the prototype mitigates thermal bottlenecks and enables sustainable edge computing across healthcare, robotics, and climate modeling.'
  }
];

let registeredCallbacks = {};
let initialized = false;
let authListenerBound = false;
let activeAbortController = null;

const state = {
  tab: 'chat', // 'chat' | 'mistakes' | 'deck'
  statusBanner: null, // { tone: 'success'|'info'|'warn', text: string }

  mistakes: {
    words: [],
    sourceLabel: '本地错词熔炉',
    textbookName: '',
    unitName: '',
    mode: 'mistakes',
    streaming: false,
    rawText: '',
    reasoning: '',
    storyMd: '',
    items: [], // [{ word, zh, rootCause, tip, example, exampleZh, _selected }]
    parseOk: false,
    hasResult: false,
    appliedNotice: '',
    error: null, // { code, message, canFallbackAuto, canRetryLargerTokens }
    lastMaxTokens: 3072
  },

  deck: {
    sourceText: '',
    count: 8,
    avoidMastered: true,
    textbookName: '',
    streaming: false,
    rawText: '',
    reasoning: '',
    title: '',
    summary: '',
    words: [], // [{ word, zh, pos, phonetic, tip, example, exampleZh, alreadyMastered, _selected }]
    filteredMasteredCount: 0,
    parseOk: false,
    hasResult: false,
    savedNotice: '',
    error: null,
    lastMaxTokens: 3072
  }
};

// ==================== SAFE HELPERS ====================

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function notify(message, tone = 'info') {
  const fn = registeredCallbacks.onNotify || registeredCallbacks.onToast;
  if (typeof fn === 'function') {
    try {
      fn(message, tone);
      return;
    } catch {
      // Fallback to inline banner
    }
  }
  setStatusBanner(message, tone);
}

function setStatusBanner(text, tone = 'info') {
  state.statusBanner = text ? { text: String(text), tone } : null;
  const host = getRootEl()?.querySelector('[data-ai-banner-host]');
  if (host) {
    host.innerHTML = buildBannerHtml();
  }
}

function getRootEl() {
  if (typeof document === 'undefined') return null;
  return document.getElementById('v10-ai-drawer-root');
}

function loadLocalMistakesList() {
  try {
    if (typeof registeredCallbacks.getMistakes === 'function') {
      const fromCb = registeredCallbacks.getMistakes();
      const normalized = normalizeInputWords(fromCb);
      if (normalized.length) return normalized;
    }
  } catch {
    // Fallback to localStorage
  }

  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORAGE_MISTAKES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return normalizeInputWords(parsed);
  } catch {
    return [];
  }
}

function loadLocalMasteredList() {
  try {
    if (typeof registeredCallbacks.getMasteredWords === 'function') {
      const fromCb = registeredCallbacks.getMasteredWords();
      if (fromCb instanceof Set) return Array.from(fromCb).filter(Boolean);
      if (Array.isArray(fromCb)) return fromCb.map(w => String(w || '').trim()).filter(Boolean);
    }
  } catch {
    // Fallback to localStorage
  }

  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORAGE_MASTERED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(w => String(w || '').trim()).filter(Boolean);
  } catch {
    return [];
  }
}

function normalizeInputWords(rawInput) {
  let list = [];
  if (Array.isArray(rawInput)) {
    list = rawInput;
  } else if (rawInput && typeof rawInput === 'object') {
    list = Object.entries(rawInput).map(([k, v]) => (
      v && typeof v === 'object' ? { key: k, ...v } : { word: k }
    ));
  }

  const seen = new Set();
  const result = [];
  for (const raw of list) {
    if (!raw) continue;
    const word = String(typeof raw === 'string' ? raw : (raw.word || raw.en || raw.headword || '')).trim();
    if (!word) continue;
    const low = word.toLowerCase();
    if (seen.has(low)) continue;
    seen.add(low);

    const wrongList = Array.isArray(raw.wrongInputs)
      ? raw.wrongInputs
      : Array.isArray(raw.wrongList)
        ? raw.wrongList
        : [];
    const lastWrong = String(raw.lastWrong || wrongList[wrongList.length - 1] || '').trim();
    const wrongCount = Math.max(0, Math.floor(Number(raw.wrongCount ?? raw.mistakes ?? 0) || 0));

    result.push({
      key: String(raw.key || low),
      word,
      zh: String(raw.zh || raw.meaning || '').trim(),
      pos: String(raw.pos || '').trim(),
      phonetic: String(raw.phonetic || '').trim(),
      lastWrong,
      wrongCount,
      updatedAt: Number(raw.updatedAt || 0) || 0
    });
  }

  result.sort((a, b) => {
    if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
    if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
    return a.word.localeCompare(b.word);
  });

  return result;
}

function readUsageSummary() {
  try {
    const u = getSessionUsage() || {};
    const calls = Math.max(0, Math.floor(Number(u.calls ?? u.requests ?? u.count ?? 0) || 0));
    const totalTokens = Math.max(
      0,
      Math.floor(
        Number(
          u.totalTokens ??
          u.tokens ??
          ((Number(u.promptTokens || 0) || 0) + (Number(u.completionTokens || 0) || 0))
        ) || 0
      )
    );
    const estimated = Boolean(u.estimated);
    return { calls, totalTokens, estimated };
  } catch {
    return { calls: 0, totalTokens: 0, estimated: false };
  }
}

function formatTokenNum(num) {
  const n = Math.max(0, Math.round(Number(num) || 0));
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  return n.toLocaleString('en-US');
}

function estimateMessagesTokens(messages) {
  if (!Array.isArray(messages)) return 0;
  let total = 0;
  for (const m of messages) {
    total += Number(estimateTokens(m?.content || '')) || 0;
  }
  return Math.max(24, Math.round(total));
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
 * 严格转义的安全 Markdown 渲染：仅支持标题、列表、段落、换行、**加粗** 与 `行内代码`
 * 绝不透传任何原始 HTML 标签，杜绝 XSS
 */
function renderSafeStoryMarkdown(mdText) {
  const raw = String(mdText || '').trim();
  if (!raw) return '';

  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const htmlBlocks = [];
  let paraBuf = [];
  let listBuf = [];

  const formatInline = (line) => {
    let safe = escapeHtml(line);
    safe = safe.replace(/\*\*([^*\n]+?)\*\*/g, '<strong class="v10-ai-hl">$1</strong>');
    safe = safe.replace(/`([^`\n]+?)`/g, '<code class="v10-ai-code">$1</code>');
    return safe;
  };

  const flushPara = () => {
    if (!paraBuf.length) return;
    htmlBlocks.push(`<p class="v10-ai-p">${paraBuf.map(formatInline).join('<br />')}</p>`);
    paraBuf = [];
  };

  const flushList = () => {
    if (!listBuf.length) return;
    htmlBlocks.push(
      `<ul class="v10-ai-ul">${listBuf.map((item) => `<li>${formatInline(item)}</li>`).join('')}</ul>`
    );
    listBuf = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushPara();
      flushList();
      continue;
    }

    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      flushPara();
      flushList();
      htmlBlocks.push(`<div class="v10-ai-h">${formatInline(headingMatch[1])}</div>`);
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      flushPara();
      listBuf.push(bulletMatch[1]);
      continue;
    }

    flushList();
    paraBuf.push(trimmed);
  }

  flushPara();
  flushList();

  return htmlBlocks.join('');
}

function buildPendingTaskSnapshot(autoRun = true) {
  if (state.tab === 'chat') {
    return getTutorPendingSnapshot(autoRun);
  }
  if (state.tab === 'deck') {
    return {
      tab: 'deck',
      autoRun: Boolean(autoRun),
      sourceText: state.deck.sourceText,
      count: state.deck.count,
      avoidMastered: state.deck.avoidMastered,
      textbookName: state.deck.textbookName
    };
  }
  return {
    tab: 'mistakes',
    autoRun: Boolean(autoRun),
    words: state.mistakes.words.slice(0, 12),
    sourceLabel: state.mistakes.sourceLabel,
    textbookName: state.mistakes.textbookName,
    unitName: state.mistakes.unitName,
    mode: state.mistakes.mode
  };
}

function triggerOAuthWithPendingTask(pendingAiTask) {
  let snapshot = { pendingAiTask, savedAt: Date.now() };
  if (typeof registeredCallbacks.captureReturnSnapshot === 'function') {
    try {
      const captured = registeredCallbacks.captureReturnSnapshot(pendingAiTask);
      if (captured && typeof captured === 'object') {
        snapshot = captured;
      }
    } catch {
      // Fallback to minimal snapshot
    }
  }
  loginWithClarvy(snapshot);
}

function triggerOAuthWithSnapshot(autoRun = true) {
  const pendingAiTask = buildPendingTaskSnapshot(autoRun);
  triggerOAuthWithPendingTask(pendingAiTask);
}

function triggerOpenDrawer() {
  if (typeof registeredCallbacks.onOpenDrawer === 'function') {
    try {
      registeredCallbacks.onOpenDrawer();
      return;
    } catch {
      // Fallback to window event
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('lexiblade:open-drawer', { detail: { name: 'ai' } }));
  }
}

function abortActiveStream() {
  abortTutorStream();
  if (activeAbortController) {
    try {
      activeAbortController.abort();
    } catch {
      // Ignore abort errors
    }
    activeAbortController = null;
  }
}

function isAnyStreaming() {
  return state.mistakes.streaming || state.deck.streaming || Boolean(isTutorStreaming());
}

// ==================== HTML BUILDERS ====================

function buildBannerHtml() {
  if (!state.statusBanner || !state.statusBanner.text) return '';
  const toneCls =
    state.statusBanner.tone === 'success'
      ? 'is-success'
      : state.statusBanner.tone === 'warn'
        ? 'is-warn'
        : 'is-info';
  return `
    <div class="v10-ai-banner ${toneCls}" role="status" aria-live="polite">
      <span>${escapeHtml(state.statusBanner.text)}</span>
      <button type="button" class="v10-ai-banner-close" data-ai-action="dismiss-banner" aria-label="关闭提示">✕</button>
    </div>
  `;
}

function buildAuthBarHtml() {
  const auth = getAuthState();
  const authExtUrl = buildClarvyExternalUrl('ai_drawer_auth');

  if (!auth.connected) {
    return `
      <section class="v10-ai-auth-bar is-disconnected" aria-label="从简账号轻授权">
        <div class="v10-ai-auth-copy">
          <div class="v10-ai-auth-title">
            <span class="v10-ai-status-dot" aria-hidden="true"></span>
            <strong>未连接从简 Clarvy 账号</strong>
          </div>
          <p class="v10-ai-auth-desc">
            一键连接你的从简 Clarvy 账号，直接消耗本人免费/会员额度在站内生成，绝不索要密码。
          </p>
        </div>
        <div class="v10-ai-auth-actions">
          <button type="button" class="v10-ai-btn v10-ai-btn-primary" data-ai-action="login">
            ⚡ 一键授权连接从简 AI
          </button>
          <a
            class="v10-ai-btn v10-ai-btn-ghost clarvy-ext-link"
            data-clarvy-slot="ai_drawer_auth"
            href="${escapeHtml(authExtUrl)}"
            target="_blank"
            rel="noopener noreferrer"
          >
            前往从简注册 / 查额度 ↗
          </a>
        </div>
      </section>
    `;
  }

  const userName = auth.user?.displayName || auth.user?.name || auth.user?.sub || '从简用户';
  const selectedKey = getSelectedModelKey();
  const preset = getModelPreset(selectedKey);
  const usage = readUsageSummary();

  const optionsHtml = CLARVY_MODEL_PRESETS.map((p) => {
    const selectedAttr = p.key === selectedKey ? ' selected' : '';
    return `<option value="${escapeHtml(p.key)}"${selectedAttr}>${escapeHtml(p.label)}（${escapeHtml(p.rate)}）</option>`;
  }).join('');

  return `
    <section class="v10-ai-auth-bar is-connected" aria-label="从简账号与模型费率配置">
      <div class="v10-ai-auth-top-row">
        <div class="v10-ai-identity-pill" title="已通过 PKCE 轻授权直连从简账号（仅消耗本人额度）">
          <span class="v10-ai-status-dot is-online" aria-hidden="true"></span>
          <span class="v10-ai-identity-name">${escapeHtml(userName)}</span>
          <span class="v10-ai-identity-tag">本人额度</span>
        </div>

        <div class="v10-ai-usage-ledger" title="本会话累计站内 AI 请求与 Token 消耗">
          <span>累计 <strong>${usage.calls}</strong> 次 · <strong>${formatTokenNum(usage.totalTokens)}</strong> tok${usage.estimated ? '（估）' : ''}</span>
          <button
            type="button"
            class="v10-ai-mini-link"
            data-ai-action="reset-usage"
            ${usage.calls === 0 && usage.totalTokens === 0 ? 'disabled' : ''}
          >
            清零
          </button>
        </div>

        <button type="button" class="v10-ai-mini-link is-danger" data-ai-action="logout">
          退出授权
        </button>
      </div>

      <div class="v10-ai-model-row">
        <label class="v10-ai-model-label" for="v10-ai-model-select">模型档位</label>
        <div class="v10-ai-select-wrap">
          <select id="v10-ai-model-select" class="v10-ai-select" data-ai-model-select ${isAnyStreaming() ? 'disabled' : ''}>
            ${optionsHtml}
          </select>
        </div>
        <span class="v10-ai-rate-chip">${escapeHtml(preset.rate)}</span>
      </div>
      <div class="v10-ai-model-desc">${escapeHtml(preset.desc)}</div>
    </section>
  `;
}

function buildErrorRecoveryHtml(errObj, tabName) {
  if (!errObj) return '';
  const code = String(errObj.code || 'ERROR');
  const message = String(errObj.message || '请求未能完成，请重试');

  if (code === 'ABORTED') {
    return `
      <div class="v10-ai-error-box is-muted" role="status">
        <div class="v10-ai-error-head">
          <strong>已停止本次生成</strong>
        </div>
        <p class="v10-ai-error-msg">草稿和已输入内容已保留，你可以随时重新生成。</p>
        <div class="v10-ai-error-actions">
          <button type="button" class="v10-ai-btn v10-ai-btn-sec v10-ai-btn-sm" data-ai-action="retry-same" data-ai-tab="${tabName}">
            🔄 重新生成
          </button>
        </div>
      </div>
    `;
  }

  if (code === 'AUTH_EXPIRED' || code === 'AUTH_REQUIRED') {
    return `
      <div class="v10-ai-error-box is-warn" role="alert">
        <div class="v10-ai-error-head">
          <strong>授权已过期，草稿已完整保留</strong>
        </div>
        <p class="v10-ai-error-msg">${escapeHtml(message)}。重新完成 PKCE 一键授权后将自动继续本次生成。</p>
        <div class="v10-ai-error-actions">
          <button type="button" class="v10-ai-btn v10-ai-btn-primary v10-ai-btn-sm" data-ai-action="retry-reauth">
            ⚡ 一键重新授权并继续
          </button>
        </div>
      </div>
    `;
  }

  if (code === 'MODEL_UNAVAILABLE') {
    return `
      <div class="v10-ai-error-box is-warn" role="alert">
        <div class="v10-ai-error-head">
          <strong>所选模型当前暂不可用</strong>
        </div>
        <p class="v10-ai-error-msg">${escapeHtml(message)}（为保护你的积分，绝不静默切换高价模型，请主动选择降级方案）：</p>
        <div class="v10-ai-error-actions">
          <button type="button" class="v10-ai-btn v10-ai-btn-primary v10-ai-btn-sm" data-ai-action="retry-model" data-ai-model="auto" data-ai-tab="${tabName}">
            ⚡ 切平台自动调度重试
          </button>
          <button type="button" class="v10-ai-btn v10-ai-btn-sec v10-ai-btn-sm" data-ai-action="retry-model" data-ai-model="deepseek-v4-flash" data-ai-tab="${tabName}">
            ⚡ 切 DeepSeek 0.5x 重试
          </button>
        </div>
      </div>
    `;
  }

  if (code === 'LENGTH_TRUNCATED') {
    return `
      <div class="v10-ai-error-box is-warn" role="alert">
        <div class="v10-ai-error-head">
          <strong>推理过程较长导致正文被截断</strong>
        </div>
        <p class="v10-ai-error-msg">${escapeHtml(message)}。可一键放宽单次输出上限至 6144 tok 后重试。</p>
        <div class="v10-ai-error-actions">
          <button type="button" class="v10-ai-btn v10-ai-btn-primary v10-ai-btn-sm" data-ai-action="retry-larger-tokens" data-ai-tab="${tabName}">
            ⚡ 放宽输出上限 (6144 tok) 重试
          </button>
          <button type="button" class="v10-ai-btn v10-ai-btn-sec v10-ai-btn-sm" data-ai-action="retry-model" data-ai-model="gpt-6-luna" data-ai-tab="${tabName}">
            ⚡ 切 Luna 0.2x 极速重试
          </button>
        </div>
      </div>
    `;
  }

  return `
    <div class="v10-ai-error-box is-danger" role="alert">
      <div class="v10-ai-error-head">
        <strong>生成遇到异常</strong>
      </div>
      <p class="v10-ai-error-msg">${escapeHtml(message)}</p>
      <div class="v10-ai-error-actions">
        <button type="button" class="v10-ai-btn v10-ai-btn-sec v10-ai-btn-sm" data-ai-action="retry-same" data-ai-tab="${tabName}">
          🔄 重试
        </button>
      </div>
    </div>
  `;
}

function buildMistakesEstimateText() {
  const m = state.mistakes;
  const preset = getModelPreset(getSelectedModelKey());
  if (!m.words.length) {
    return `等待选择目标词 · 当前档位：${preset.shortLabel}（${preset.rate}）`;
  }
  try {
    const msgs = buildMistakesCoachMessages({
      words: m.words,
      textbookName: m.textbookName,
      unitName: m.unitName,
      mode: m.mode
    });
    const inputTok = estimateMessagesTokens(msgs);
    const estTotal = inputTok + Math.min(1100, 360 + m.words.length * 95);
    return `预估 ~${formatTokenNum(estTotal)} tok（输入 ~${inputTok}）· ${preset.shortLabel}（${preset.rate}）`;
  } catch {
    return `当前档位：${preset.shortLabel}（${preset.rate}）`;
  }
}

function buildMistakesTabHtml() {
  const m = state.mistakes;
  const auth = getAuthState();
  const hasWords = m.words.length > 0;
  const selectedItems = m.items.filter((it) => it._selected !== false);
  const selectedCount = selectedItems.length;

  const pillsHtml = hasWords
    ? `
      <div class="v10-ai-pills" aria-label="待诊断词汇列表">
        ${m.words.map((w, idx) => `
          <span class="v10-ai-word-pill">
            <strong class="v10-ai-pill-word">${escapeHtml(w.word)}</strong>
            ${w.zh ? `<span class="v10-ai-pill-zh">${escapeHtml(w.zh)}</span>` : ''}
            ${w.lastWrong ? `<span class="v10-ai-pill-wrong" title="曾误写为 ${escapeHtml(w.lastWrong)}">曾误写: ${escapeHtml(w.lastWrong)}</span>` : ''}
            ${w.wrongCount > 0 ? `<span class="v10-ai-pill-count">×${w.wrongCount}</span>` : ''}
            <button
              type="button"
              class="v10-ai-pill-remove"
              data-ai-remove-word="${idx}"
              aria-label="移除 ${escapeHtml(w.word)}"
              ${m.streaming ? 'disabled' : ''}
            >✕</button>
          </span>
        `).join('')}
      </div>
    `
    : `
      <div class="v10-ai-empty-words">
        <p>本地错词本暂无待诊断词。你可以先打一局积累薄弱词，或一键填入示例易错词立即体验站内 AI 锻造。</p>
        <div class="v10-ai-empty-actions">
          <button type="button" class="v10-ai-btn v10-ai-btn-sec v10-ai-btn-sm" data-ai-action="fill-sample-mistakes">
            ✨ 一键填入 4 个示例易错词试用
          </button>
          <button type="button" class="v10-ai-btn v10-ai-btn-ghost v10-ai-btn-sm" data-ai-action="sync-mistakes">
            🔄 重新检查本地错词
          </button>
        </div>
      </div>
    `;

  const previewInfo = stripTrailingJsonBlock(m.streaming ? m.rawText : (m.storyMd || m.rawText));
  const showOutputSection = m.streaming || m.hasResult || Boolean(m.rawText) || Boolean(m.error);

  const reasoningHtml = m.reasoning
    ? `
      <details class="v10-ai-reasoning">
        <summary>查看模型推理过程（${formatTokenNum(estimateTokens(m.reasoning))} tok）</summary>
        <div class="v10-ai-reasoning-body" data-ai-mistakes-reasoning-body>${escapeHtml(m.reasoning)}</div>
      </details>
    `
    : `<div class="v10-ai-reasoning-placeholder" data-ai-mistakes-reasoning-host></div>`;

  const storyHtml = previewInfo.previewText
    ? renderSafeStoryMarkdown(previewInfo.previewText)
    : (m.streaming ? '<p class="v10-ai-stream-wait">正在连接从简模型并构思语境微故事…</p>' : '');

  const writebackCardsHtml = !m.streaming && m.hasResult
    ? (m.items.length > 0
      ? `
        <div class="v10-ai-writeback-sec">
          <div class="v10-ai-section-head">
            <div>
              <strong>⚒️ 武器助记回写预览（已选 ${selectedCount} / ${m.items.length} 词）</strong>
              <span class="v10-ai-sub-hint">回写后将直接出现在错词熔炉与 60FPS 竞技场武器提示中</span>
            </div>
          </div>

          <div class="v10-ai-cards-list">
            ${m.items.map((item, idx) => {
              const checked = item._selected !== false;
              return `
                <label class="v10-ai-enrichment-card${checked ? ' is-selected' : ''}">
                  <div class="v10-ai-card-check-row">
                    <input
                      type="checkbox"
                      class="v10-ai-checkbox"
                      data-ai-mistake-check="${idx}"
                      ${checked ? 'checked' : ''}
                    />
                    <strong class="v10-ai-card-word">${escapeHtml(item.word)}</strong>
                    ${item.zh ? `<span class="v10-ai-card-zh">${escapeHtml(item.zh)}</span>` : ''}
                  </div>
                  ${item.rootCause ? `
                    <div class="v10-ai-card-line is-cause">
                      <span class="v10-ai-tag">错因归因</span>
                      <span>${escapeHtml(item.rootCause)}</span>
                    </div>
                  ` : ''}
                  ${item.tip ? `
                    <div class="v10-ai-card-line is-tip">
                      <span class="v10-ai-tag is-amber">💡 避坑口诀</span>
                      <span>${escapeHtml(item.tip)}</span>
                    </div>
                  ` : ''}
                  ${item.example ? `
                    <div class="v10-ai-card-example">
                      <div class="v10-ai-card-en">${escapeHtml(item.example)}</div>
                      ${item.exampleZh ? `<div class="v10-ai-card-cn">${escapeHtml(item.exampleZh)}</div>` : ''}
                    </div>
                  ` : ''}
                </label>
              `;
            }).join('')}
          </div>

          ${m.appliedNotice ? `<div class="v10-ai-inline-done">✓ ${escapeHtml(m.appliedNotice)}</div>` : ''}

          <div class="v10-ai-closed-loop-actions">
            <button
              type="button"
              class="v10-ai-btn v10-ai-btn-primary"
              data-ai-action="apply-mistakes"
              ${selectedCount === 0 ? 'disabled' : ''}
            >
              ⚒️ 一键回写进错词本与武器库
            </button>
            <button
              type="button"
              class="v10-ai-btn v10-ai-btn-sec"
              data-ai-action="revenge-mistakes"
              ${selectedCount === 0 ? 'disabled' : ''}
            >
              ⚔️ 带新弹药开错词复仇局
            </button>
            <button
              type="button"
              class="v10-ai-btn v10-ai-btn-ghost"
              data-ai-action="handoff-mistakes"
            >
              ↗ 带上下文去从简深度追问
            </button>
          </div>
        </div>
      `
      : (!m.error ? `
        <div class="v10-ai-parse-fallback">
          <span>微故事已生成，但未解析出结构化回写卡片。你可以重试或直接带上下文去从简追问。</span>
          <div class="v10-ai-closed-loop-actions">
            <button type="button" class="v10-ai-btn v10-ai-btn-sec v10-ai-btn-sm" data-ai-action="retry-same" data-ai-tab="mistakes">
              🔄 重新生成结构化助记
            </button>
            <button type="button" class="v10-ai-btn v10-ai-btn-ghost v10-ai-btn-sm" data-ai-action="handoff-mistakes">
              ↗ 带上下文去从简深度追问
            </button>
          </div>
        </div>
      ` : ''))
    : '';

  return `
    <div class="v10-ai-panel-stack">
      <section class="v10-ai-card-box">
        <div class="v10-ai-section-head">
          <div>
            <strong>待诊断词清单（${m.words.length} 词）</strong>
            <span class="v10-ai-source-chip">${escapeHtml(m.sourceLabel || '错词熔炉')}</span>
          </div>
          <div class="v10-ai-head-tools">
            <button type="button" class="v10-ai-mini-btn" data-ai-action="sync-mistakes" ${m.streaming ? 'disabled' : ''}>
              🔄 同步最新错词
            </button>
            ${!hasWords ? '' : `
              <button type="button" class="v10-ai-mini-btn" data-ai-action="fill-sample-mistakes" ${m.streaming ? 'disabled' : ''}>
                示例词
              </button>
            `}
          </div>
        </div>

        ${pillsHtml}

        <div class="v10-ai-cost-row">
          <span class="v10-ai-cost-text" data-ai-mistakes-estimate>${escapeHtml(buildMistakesEstimateText())}</span>
          <span class="v10-ai-zero-burn">仅在点击后消耗额度</span>
        </div>

        <div class="v10-ai-cta-row">
          ${m.streaming ? `
            <button type="button" class="v10-ai-btn v10-ai-btn-danger" data-ai-action="abort">
              ⏹ 停止生成
            </button>
          ` : `
            <button
              type="button"
              class="v10-ai-btn v10-ai-btn-primary v10-ai-btn-block"
              data-ai-action="run-mistakes"
              ${!hasWords ? 'disabled' : ''}
            >
              ⚡ ${auth.connected ? '站内生成错因微故事 & 武器助记' : '授权连接并生成错因微故事 & 武器助记'}
            </button>
          `}
        </div>
      </section>

      ${showOutputSection ? `
        <section class="v10-ai-output-box">
          <div class="v10-ai-output-head">
            <span class="v10-ai-output-title">
              ${m.streaming ? '<span class="v10-ai-pulse-dot" aria-hidden="true"></span>正在流式生成中…' : '✦ 双语错因微故事'}
            </span>
            ${m.streaming && previewInfo.hasJsonStarted ? '<span class="v10-ai-json-badge">正在锻造武器助记卡片…</span>' : ''}
          </div>

          ${reasoningHtml}

          <div class="v10-ai-story-body" data-ai-mistakes-stream-body>
            ${storyHtml}
          </div>

          <div data-ai-mistakes-json-hint>${m.streaming && previewInfo.hasJsonStarted ? '<div class="v10-ai-forging-pill">⚒️ 正在封装错词归因、口诀与地道例句…</div>' : ''}</div>

          ${buildErrorRecoveryHtml(m.error, 'mistakes')}
          ${writebackCardsHtml}
        </section>
      ` : ''}
    </div>
  `;
}

function buildDeckEstimateText(masteredCount) {
  const d = state.deck;
  const preset = getModelPreset(getSelectedModelKey());
  const text = d.sourceText.trim();
  if (!text) {
    return `输入课文或主题后自动估算 · ${preset.shortLabel}（${preset.rate}）`;
  }
  try {
    const masteredWords = d.avoidMastered ? loadLocalMasteredList().slice(0, 80) : [];
    const msgs = buildCustomDeckMessages({
      sourceText: text.length > 60 ? text : '',
      topic: text.length <= 60 ? text : '',
      count: d.count,
      textbookName: d.textbookName,
      masteredWords
    });
    const inputTok = estimateMessagesTokens(msgs);
    const estTotal = inputTok + Math.min(1200, 320 + d.count * 90);
    return `预估 ~${formatTokenNum(estTotal)} tok（输入 ~${inputTok}）· ${preset.shortLabel}（${preset.rate}）${d.avoidMastered && masteredCount > 0 ? ` · 避熟词` : ''}`;
  } catch {
    return `当前档位：${preset.shortLabel}（${preset.rate}）`;
  }
}

function buildDeckTabHtml() {
  const d = state.deck;
  const auth = getAuthState();
  const masteredList = loadLocalMasteredList();
  const masteredCount = masteredList.length;
  const hasInput = d.sourceText.trim().length > 0;
  const selectedWords = d.words.filter((w) => w._selected !== false);
  const selectedCount = selectedWords.length;

  const previewInfo = stripTrailingJsonBlock(d.streaming ? d.rawText : d.rawText);
  const showOutputSection = d.streaming || d.hasResult || Boolean(d.rawText) || Boolean(d.error);

  const reasoningHtml = d.reasoning
    ? `
      <details class="v10-ai-reasoning">
        <summary>查看模型推理过程（${formatTokenNum(estimateTokens(d.reasoning))} tok）</summary>
        <div class="v10-ai-reasoning-body" data-ai-deck-reasoning-body>${escapeHtml(d.reasoning)}</div>
      </details>
    `
    : `<div class="v10-ai-reasoning-placeholder" data-ai-deck-reasoning-host></div>`;

  const resultCardsHtml = !d.streaming && d.hasResult
    ? (d.words.length > 0
      ? `
        <div class="v10-ai-writeback-sec">
          <div class="v10-ai-deck-meta-card">
            <div class="v10-ai-deck-title-row">
              <strong>${escapeHtml(d.title || 'AI 定制专属词单')}</strong>
              <span class="v10-ai-source-chip">已选 ${selectedCount} / ${d.words.length} 词</span>
            </div>
            ${d.summary ? `<p class="v10-ai-deck-summary">${escapeHtml(d.summary)}</p>` : ''}
            ${d.filteredMasteredCount > 0 ? `
              <div class="v10-ai-mastered-note">
                ✓ 已自动标记 ${d.filteredMasteredCount} 个本地已掌握熟词（默认取消勾选，也可手动重新勾入）
              </div>
            ` : ''}
          </div>

          <div class="v10-ai-cards-list">
            ${d.words.map((w, idx) => {
              const checked = w._selected !== false;
              return `
                <label class="v10-ai-enrichment-card${checked ? ' is-selected' : ''}${w.alreadyMastered ? ' is-mastered' : ''}">
                  <div class="v10-ai-card-check-row">
                    <input
                      type="checkbox"
                      class="v10-ai-checkbox"
                      data-ai-deck-check="${idx}"
                      ${checked ? 'checked' : ''}
                    />
                    <strong class="v10-ai-card-word">${escapeHtml(w.word)}</strong>
                    ${w.pos ? `<span class="v10-ai-pos-tag">${escapeHtml(w.pos)}</span>` : ''}
                    ${w.phonetic ? `<span class="v10-ai-phonetic-tag">${escapeHtml(w.phonetic)}</span>` : ''}
                    ${w.alreadyMastered ? `<span class="v10-ai-tag is-emerald">已掌握熟词</span>` : ''}
                  </div>
                  <div class="v10-ai-deck-zh">${escapeHtml(w.zh || '核心词汇')}</div>
                  ${w.tip ? `
                    <div class="v10-ai-card-line is-tip">
                      <span class="v10-ai-tag is-amber">💡 助记</span>
                      <span>${escapeHtml(w.tip)}</span>
                    </div>
                  ` : ''}
                  ${w.example ? `
                    <div class="v10-ai-card-example">
                      <div class="v10-ai-card-en">${escapeHtml(w.example)}</div>
                      ${w.exampleZh ? `<div class="v10-ai-card-cn">${escapeHtml(w.exampleZh)}</div>` : ''}
                    </div>
                  ` : ''}
                </label>
              `;
            }).join('')}
          </div>

          ${d.savedNotice ? `<div class="v10-ai-inline-done">✓ ${escapeHtml(d.savedNotice)}</div>` : ''}

          <div class="v10-ai-closed-loop-actions">
            <button
              type="button"
              class="v10-ai-btn v10-ai-btn-primary"
              data-ai-action="deck-launch"
              ${selectedCount === 0 ? 'disabled' : ''}
            >
              ⚔️ 锻造神兵立即开战
            </button>
            <button
              type="button"
              class="v10-ai-btn v10-ai-btn-sec"
              data-ai-action="deck-fill"
              ${selectedCount === 0 ? 'disabled' : ''}
            >
              📋 填入自建词单编辑器
            </button>
            <button
              type="button"
              class="v10-ai-btn v10-ai-btn-ghost"
              data-ai-action="deck-save"
              ${selectedCount === 0 ? 'disabled' : ''}
            >
              💾 存入我的词单库
            </button>
          </div>
        </div>
      `
      : (!d.error ? `
        <div class="v10-ai-parse-fallback">
          <span>未从返回内容中识别到有效英文词条，请重试或补充更清晰的主题描述。</span>
          <button type="button" class="v10-ai-btn v10-ai-btn-sec v10-ai-btn-sm" data-ai-action="retry-same" data-ai-tab="deck">
            🔄 重新提取
          </button>
        </div>
      ` : ''))
    : '';

  return `
    <div class="v10-ai-panel-stack">
      <section class="v10-ai-card-box">
        <div class="v10-ai-section-head">
          <strong>粘贴英语课文 / 阅读段落，或输入一句主题</strong>
          ${hasInput && !d.streaming ? `<button type="button" class="v10-ai-mini-link" data-ai-action="clear-deck-input">清空</button>` : ''}
        </div>

        <textarea
          class="v10-ai-textarea"
          data-ai-deck-input
          rows="4"
          placeholder="例如：粘贴一段英语新闻/课文，或直接写「高二物理电磁学英语核心词」「雅思大作文科技类动词」…"
          ${d.streaming ? 'disabled' : ''}
        >${escapeHtml(d.sourceText)}</textarea>

        <div class="v10-ai-presets-row" aria-label="快捷示例芯片">
          ${DECK_PRESET_CHIPS.map((chip, idx) => `
            <button
              type="button"
              class="v10-ai-preset-chip"
              data-ai-deck-preset="${idx}"
              ${d.streaming ? 'disabled' : ''}
            >
              ✦ ${escapeHtml(chip.label)}
            </button>
          `).join('')}
        </div>

        <div class="v10-ai-deck-options">
          <div class="v10-ai-count-group">
            <span class="v10-ai-opt-label">提取词数</span>
            <div class="v10-ai-count-pills" role="radiogroup" aria-label="提取词数">
              ${[6, 8, 10, 12].map((n) => `
                <button
                  type="button"
                  class="v10-ai-count-pill${d.count === n ? ' is-active' : ''}"
                  data-ai-deck-count="${n}"
                  aria-pressed="${d.count === n ? 'true' : 'false'}"
                  ${d.streaming ? 'disabled' : ''}
                >${n} 词</button>
              `).join('')}
            </div>
          </div>

          <label class="v10-ai-check-option">
            <input
              type="checkbox"
              class="v10-ai-checkbox"
              data-ai-deck-avoid-mastered
              ${d.avoidMastered ? 'checked' : ''}
              ${d.streaming ? 'disabled' : ''}
            />
            <span>自动避开本地已掌握熟词（已掌握 <strong>${masteredCount}</strong> 词）</span>
          </label>
        </div>

        <div class="v10-ai-cost-row">
          <span class="v10-ai-cost-text" data-ai-deck-estimate>${escapeHtml(buildDeckEstimateText(masteredCount))}</span>
          <span class="v10-ai-zero-burn">仅在点击后消耗额度</span>
        </div>

        <div class="v10-ai-cta-row">
          ${d.streaming ? `
            <button type="button" class="v10-ai-btn v10-ai-btn-danger" data-ai-action="abort">
              ⏹ 停止提取
            </button>
          ` : `
            <button
              type="button"
              class="v10-ai-btn v10-ai-btn-primary v10-ai-btn-block"
              data-ai-action="run-deck"
              ${!hasInput ? 'disabled' : ''}
            >
              ⚡ ${auth.connected ? '站内流式提取词单' : '授权连接并流式提取词单'}
            </button>
          `}
        </div>
      </section>

      ${showOutputSection ? `
        <section class="v10-ai-output-box">
          <div class="v10-ai-output-head">
            <span class="v10-ai-output-title">
              ${d.streaming ? '<span class="v10-ai-pulse-dot" aria-hidden="true"></span>正在流式提取词单…' : '📚 提取结果'}
            </span>
            ${d.streaming && previewInfo.hasJsonStarted ? '<span class="v10-ai-json-badge">正在构建结构化词卡…</span>' : ''}
          </div>

          ${reasoningHtml}

          <div class="v10-ai-story-body" data-ai-deck-stream-body>
            ${previewInfo.previewText
              ? renderSafeStoryMarkdown(previewInfo.previewText)
              : (d.streaming ? '<p class="v10-ai-stream-wait">正在分析文本并挑选核心目标词…</p>' : '')}
          </div>

          <div data-ai-deck-json-hint>${d.streaming && previewInfo.hasJsonStarted ? '<div class="v10-ai-forging-pill">⚔️ 正在封装释义、助记口诀与例句…</div>' : ''}</div>

          ${buildErrorRecoveryHtml(d.error, 'deck')}
          ${resultCardsHtml}
        </section>
      ` : ''}
    </div>
  `;
}

// ==================== RENDER & EVENT BINDING ====================

function renderAuthBarOnly() {
  const root = getRootEl();
  const host = root?.querySelector('[data-ai-auth-host]');
  if (host) {
    host.innerHTML = buildAuthBarHtml();
    bindAuthBarEvents(host);
    updateEstimatesInPlace();
    updateTutorAuthUi(root);
  }
}

function updateEstimatesInPlace() {
  const root = getRootEl();
  if (!root) return;
  const mEst = root.querySelector('[data-ai-mistakes-estimate]');
  if (mEst) mEst.textContent = buildMistakesEstimateText();
  const dEst = root.querySelector('[data-ai-deck-estimate]');
  if (dEst) dEst.textContent = buildDeckEstimateText(loadLocalMasteredList().length);
}

function renderAll() {
  const root = getRootEl();
  if (!root) return;

  const isChatMode = state.tab === 'chat';
  const drawerPanel =
    root.closest('.v10-drawer-panel-ai') ||
    (typeof document !== 'undefined' ? document.querySelector('.v10-drawer-panel-ai') : null);
  drawerPanel?.classList.toggle('is-chat-mode', isChatMode);

  root.innerHTML = `
    <div class="v10-ai-studio${isChatMode ? ' is-chat-mode' : ''}">
      <div data-ai-auth-host>
        ${buildAuthBarHtml()}
      </div>

      <div data-ai-banner-host>${buildBannerHtml()}</div>

      <nav class="v10-ai-tabs" role="tablist" aria-label="AI 助教功能页签">
        <button
          type="button"
          role="tab"
          class="v10-ai-tab-btn${state.tab === 'chat' ? ' is-active' : ''}"
          aria-selected="${state.tab === 'chat' ? 'true' : 'false'}"
          data-ai-switch-tab="chat"
        >
          <span>💬 随学随问</span>
        </button>
        <button
          type="button"
          role="tab"
          class="v10-ai-tab-btn${state.tab === 'mistakes' ? ' is-active' : ''}"
          aria-selected="${state.tab === 'mistakes' ? 'true' : 'false'}"
          data-ai-switch-tab="mistakes"
        >
          <span>✦ 错词微故事</span>
        </button>
        <button
          type="button"
          role="tab"
          class="v10-ai-tab-btn${state.tab === 'deck' ? ' is-active' : ''}"
          aria-selected="${state.tab === 'deck' ? 'true' : 'false'}"
          data-ai-switch-tab="deck"
        >
          <span>📚 造词单</span>
        </button>
      </nav>

      <div class="v10-ai-tab-panel${isChatMode ? ' is-chat-mode' : ''}" data-ai-tab-panel>
        ${isChatMode
          ? renderTutorChatHtml()
          : (state.tab === 'mistakes' ? buildMistakesTabHtml() : buildDeckTabHtml())}
      </div>
    </div>
  `;

  bindEvents(root);
  if (isChatMode) {
    bindTutorChatEvents(root);
  }
}

function bindAuthBarEvents(scopeEl) {
  scopeEl.querySelector('[data-ai-action="login"]')?.addEventListener('click', () => {
    triggerOAuthWithSnapshot(false);
  });

  scopeEl.querySelector('[data-ai-action="logout"]')?.addEventListener('click', () => {
    abortTutorStream();
    abortActiveStream();
    state.mistakes.streaming = false;
    state.deck.streaming = false;
    logoutClarvyAuth();
    notify('已断开从简 Clarvy 授权连接', 'info');
    renderAll();
  });

  scopeEl.querySelector('[data-ai-action="reset-usage"]')?.addEventListener('click', () => {
    resetSessionUsage();
    renderAuthBarOnly();
    notify('本会话 Token 账本已清零', 'info');
  });

  scopeEl.querySelector('[data-ai-model-select]')?.addEventListener('change', (e) => {
    const nextKey = e.currentTarget.value;
    setSelectedModelKey(nextKey);
    renderAuthBarOnly();
    updateTutorAuthUi(getRootEl());
  });
}

function bindEvents(root) {
  bindAuthBarEvents(root);

  root.querySelector('[data-ai-action="dismiss-banner"]')?.addEventListener('click', () => {
    setStatusBanner('', 'info');
  });

  // Tab switch
  root.querySelectorAll('[data-ai-switch-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextTab = btn.getAttribute('data-ai-switch-tab');
      if (nextTab !== 'chat' && nextTab !== 'mistakes' && nextTab !== 'deck') return;
      if (state.tab === nextTab) return;
      state.tab = nextTab;
      if (nextTab === 'chat') {
        refreshTutorContext();
      } else if (nextTab === 'mistakes' && state.mistakes.words.length === 0) {
        syncMistakesFromLocal({ silent: true });
      }
      renderAll();
    });
  });

  // Mistakes tab events
  root.querySelectorAll('[data-ai-remove-word]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-ai-remove-word'));
      if (Number.isInteger(idx) && idx >= 0 && idx < state.mistakes.words.length) {
        state.mistakes.words.splice(idx, 1);
        renderAll();
      }
    });
  });

  root.querySelector('[data-ai-action="sync-mistakes"]')?.addEventListener('click', () => {
    syncMistakesFromLocal({ silent: false });
    renderAll();
  });

  root.querySelector('[data-ai-action="fill-sample-mistakes"]')?.addEventListener('click', () => {
    state.mistakes.words = SAMPLE_MISTAKE_WORDS.map((w) => ({ ...w, key: w.word.toLowerCase() }));
    state.mistakes.sourceLabel = '示例易错词试用';
    state.mistakes.error = null;
    renderAll();
  });

  root.querySelector('[data-ai-action="run-mistakes"]')?.addEventListener('click', () => {
    runMistakesCoach();
  });

  root.querySelectorAll('[data-ai-mistake-check]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const idx = Number(chk.getAttribute('data-ai-mistake-check'));
      if (state.mistakes.items[idx]) {
        state.mistakes.items[idx]._selected = chk.checked;
        renderAll();
      }
    });
  });

  root.querySelector('[data-ai-action="apply-mistakes"]')?.addEventListener('click', () => {
    const selected = state.mistakes.items.filter((it) => it._selected !== false);
    if (!selected.length) return;
    const cleanItems = selected.map(({ _selected, ...rest }) => rest);
    registeredCallbacks.onApplyMistakesEnrichment?.(cleanItems);
    trackClarvyEvent('ai_writeback_apply', 'mistakes');
    state.mistakes.appliedNotice = `已将 ${cleanItems.length} 词的避坑口诀与地道例句回写进错词本与武器库`;
    notify(state.mistakes.appliedNotice, 'success');
    renderAll();
  });

  root.querySelector('[data-ai-action="revenge-mistakes"]')?.addEventListener('click', () => {
    const selected = state.mistakes.items.filter((it) => it._selected !== false);
    if (!selected.length) return;
    const cleanItems = selected.map(({ _selected, ...rest }) => rest);
    trackClarvyEvent('ai_writeback_apply', 'revenge_battle');
    registeredCallbacks.onLaunchAiRevengeBattle?.(cleanItems);
  });

  root.querySelector('[data-ai-action="handoff-mistakes"]')?.addEventListener('click', async () => {
    const wordsText = state.mistakes.words.map((w) => `${w.word} (${w.zh || '重点词'})`).join('、');
    const handoffText = [
      `我刚刚在「词锋对决 LexiBlade」用从简 AI 诊断了这组易错词：${wordsText}`,
      state.mistakes.storyMd ? `\n【已生成的微故事】\n${state.mistakes.storyMd}` : '',
      '\n请在此基础上继续帮我出 3 道结合这些单词的语境辨析或语法选择题，并做深度答疑！'
    ].filter(Boolean).join('\n');

    await copyTextSafe(handoffText);
    trackClarvyEvent('ai_deep_handoff', 'mistakes');
    const url = buildClarvyExternalUrl('ai_drawer_mistakes');
    if (typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
    notify('已复制微故事与错词上下文，正在打开从简深度追问！', 'success');
  });

  // Deck tab events
  const deckTextarea = root.querySelector('[data-ai-deck-input]');
  deckTextarea?.addEventListener('input', () => {
    state.deck.sourceText = deckTextarea.value;
    const runBtn = root.querySelector('[data-ai-action="run-deck"]');
    if (runBtn) runBtn.disabled = !state.deck.sourceText.trim();
    updateEstimatesInPlace();
  });

  root.querySelector('[data-ai-action="clear-deck-input"]')?.addEventListener('click', () => {
    state.deck.sourceText = '';
    state.deck.error = null;
    renderAll();
  });

  root.querySelectorAll('[data-ai-deck-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-ai-deck-preset'));
      const chip = DECK_PRESET_CHIPS[idx];
      if (!chip) return;
      state.deck.sourceText = chip.text;
      state.deck.count = chip.count;
      state.deck.error = null;
      renderAll();
    });
  });

  root.querySelectorAll('[data-ai-deck-count]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const n = Number(btn.getAttribute('data-ai-deck-count'));
      if ([6, 8, 10, 12].includes(n)) {
        state.deck.count = n;
        renderAll();
      }
    });
  });

  root.querySelector('[data-ai-deck-avoid-mastered]')?.addEventListener('change', (e) => {
    state.deck.avoidMastered = Boolean(e.currentTarget.checked);
    updateEstimatesInPlace();
  });

  root.querySelector('[data-ai-action="run-deck"]')?.addEventListener('click', () => {
    runCustomDeck();
  });

  root.querySelectorAll('[data-ai-deck-check]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const idx = Number(chk.getAttribute('data-ai-deck-check'));
      if (state.deck.words[idx]) {
        state.deck.words[idx]._selected = chk.checked;
        renderAll();
      }
    });
  });

  root.querySelector('[data-ai-action="deck-launch"]')?.addEventListener('click', () => {
    const selected = state.deck.words.filter((w) => w._selected !== false).map(({ _selected, ...rest }) => rest);
    if (!selected.length) return;
    trackClarvyEvent('ai_custom_deck_apply', 'launch_battle');
    registeredCallbacks.onLaunchCustomAiDeck?.({
      title: state.deck.title || 'AI 定制专属词单',
      words: selected
    });
  });

  root.querySelector('[data-ai-action="deck-fill"]')?.addEventListener('click', () => {
    const selected = state.deck.words.filter((w) => w._selected !== false).map(({ _selected, ...rest }) => rest);
    if (!selected.length) return;
    trackClarvyEvent('ai_custom_deck_apply', 'fill_editor');
    registeredCallbacks.onFillCustomDeck?.({
      title: state.deck.title || 'AI 定制专属词单',
      words: selected
    });
    registeredCallbacks.onCloseDrawer?.();
    notify('已填入自建词单编辑器，可微调后开战', 'success');
  });

  root.querySelector('[data-ai-action="deck-save"]')?.addEventListener('click', () => {
    const selected = state.deck.words.filter((w) => w._selected !== false).map(({ _selected, ...rest }) => rest);
    if (!selected.length) return;
    trackClarvyEvent('ai_custom_deck_apply', 'save_deck');
    registeredCallbacks.onSaveCustomAiDeck?.({
      title: state.deck.title || 'AI 定制专属词单',
      words: selected
    });
    state.deck.savedNotice = `已保存「${state.deck.title || 'AI 定制专属词单'}」（${selected.length} 词）到我的词单库`;
    notify(state.deck.savedNotice, 'success');
    renderAll();
  });

  // Shared streaming / error recovery actions
  root.querySelector('[data-ai-action="abort"]')?.addEventListener('click', () => {
    abortActiveStream();
  });

  root.querySelector('[data-ai-action="retry-reauth"]')?.addEventListener('click', () => {
    triggerOAuthWithSnapshot(true);
  });

  root.querySelectorAll('[data-ai-action="retry-model"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const modelKey = btn.getAttribute('data-ai-model') || 'auto';
      const tab = btn.getAttribute('data-ai-tab') || state.tab;
      if (tab === 'chat') return;
      setSelectedModelKey(modelKey);
      if (tab === 'deck') runCustomDeck({ modelKey });
      else if (tab === 'mistakes') runMistakesCoach({ modelKey });
    });
  });

  root.querySelectorAll('[data-ai-action="retry-larger-tokens"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-ai-tab') || state.tab;
      if (tab === 'chat') return;
      if (tab === 'deck') runCustomDeck({ maxTokens: 6144 });
      else if (tab === 'mistakes') runMistakesCoach({ maxTokens: 6144 });
    });
  });

  root.querySelectorAll('[data-ai-action="retry-same"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-ai-tab') || state.tab;
      if (tab === 'chat') return;
      if (tab === 'deck') runCustomDeck();
      else if (tab === 'mistakes') runMistakesCoach();
    });
  });
}

// ==================== STREAMING RUNNERS ====================

function syncMistakesFromLocal({ silent = false } = {}) {
  const localWords = loadLocalMistakesList().slice(0, 8);
  state.mistakes.words = localWords;
  state.mistakes.sourceLabel = localWords.length ? '本地错词熔炉' : '暂无本地错词';
  state.mistakes.mode = 'mistakes';
  if (!silent) {
    if (localWords.length) {
      notify(`已同步本地错词本高危词 ${localWords.length} 个`, 'info');
    } else {
      notify('本地错词本目前为空，可填入示例易错词试用', 'info');
    }
  }
}

function updateLiveStreamDom(tabName, rawText, reasoningText) {
  const root = getRootEl();
  if (!root || state.tab !== tabName) return;

  const { previewText, hasJsonStarted } = stripTrailingJsonBlock(rawText);
  const bodySel = tabName === 'mistakes' ? '[data-ai-mistakes-stream-body]' : '[data-ai-deck-stream-body]';
  const bodyEl = root.querySelector(bodySel);
  if (bodyEl) {
    bodyEl.innerHTML = previewText
      ? renderSafeStoryMarkdown(previewText)
      : '<p class="v10-ai-stream-wait">正在流式接收从简 AI 响应…</p>';
  }

  const hintSel = tabName === 'mistakes' ? '[data-ai-mistakes-json-hint]' : '[data-ai-deck-json-hint]';
  const hintEl = root.querySelector(hintSel);
  if (hintEl && hasJsonStarted && !hintEl.dataset.shown) {
    hintEl.dataset.shown = '1';
    hintEl.innerHTML = tabName === 'mistakes'
      ? '<div class="v10-ai-forging-pill">⚒️ 正在封装错词归因、口诀与地道例句…</div>'
      : '<div class="v10-ai-forging-pill">⚔️ 正在封装释义、助记口诀与例句…</div>';
  }

  if (reasoningText) {
    const rBodySel = tabName === 'mistakes' ? '[data-ai-mistakes-reasoning-body]' : '[data-ai-deck-reasoning-body]';
    let rBody = root.querySelector(rBodySel);
    if (!rBody) {
      const rHostSel = tabName === 'mistakes' ? '[data-ai-mistakes-reasoning-host]' : '[data-ai-deck-reasoning-host]';
      const rHost = root.querySelector(rHostSel);
      if (rHost) {
        rHost.innerHTML = `
          <details class="v10-ai-reasoning">
            <summary>查看模型推理过程…</summary>
            <div class="v10-ai-reasoning-body" ${tabName === 'mistakes' ? 'data-ai-mistakes-reasoning-body' : 'data-ai-deck-reasoning-body'}></div>
          </details>
        `;
        rBody = root.querySelector(rBodySel);
      }
    }
    if (rBody) {
      rBody.textContent = reasoningText;
    }
  }
}

async function runMistakesCoach(overrideOpts = {}) {
  const m = state.mistakes;
  if (!m.words.length) {
    notify('请先同步错词或填入示例词后再生成', 'warn');
    return;
  }

  const auth = getAuthState();
  if (!auth.connected) {
    triggerOAuthWithSnapshot(true);
    return;
  }

  abortActiveStream();
  const controller = new AbortController();
  activeAbortController = controller;

  const modelKey = overrideOpts.modelKey || getSelectedModelKey();
  const maxTokens = Number(overrideOpts.maxTokens) || 3072;

  m.streaming = true;
  m.rawText = '';
  m.reasoning = '';
  m.storyMd = '';
  m.items = [];
  m.parseOk = false;
  m.hasResult = false;
  m.appliedNotice = '';
  m.error = null;
  m.lastMaxTokens = maxTokens;

  renderAll();
  trackClarvyEvent('ai_generate_start', 'mistakes', modelKey);

  const selectedCtx = typeof registeredCallbacks.getSelectedContext === 'function'
    ? (registeredCallbacks.getSelectedContext() || {})
    : {};
  const messages = buildMistakesCoachMessages({
    words: m.words,
    textbookName: m.textbookName || selectedCtx.textbookName || '',
    unitName: m.unitName || selectedCtx.unitName || '',
    mode: m.mode
  });

  try {
    const res = await streamClarvyChat({
      messages,
      modelKey,
      maxTokens,
      signal: controller.signal,
      onDelta: (chunk) => {
        m.rawText += String(chunk || '');
        updateLiveStreamDom('mistakes', m.rawText, m.reasoning);
      },
      onReasoningDelta: (rChunk) => {
        m.reasoning += String(rChunk || '');
        updateLiveStreamDom('mistakes', m.rawText, m.reasoning);
      }
    });

    const finalContent = String(res?.content || m.rawText || '');
    const finalReasoning = String(res?.reasoning || m.reasoning || '');
    m.rawText = finalContent;
    m.reasoning = finalReasoning;

    const parsed = parseMistakesCoachOutput(finalContent, m.words);
    m.storyMd = parsed.storyMd || stripTrailingJsonBlock(finalContent).previewText;
    m.parseOk = Boolean(parsed.parseOk);

    const zhLookup = new Map(m.words.map((w) => [w.word.toLowerCase(), w.zh]));
    m.items = (Array.isArray(parsed.items) ? parsed.items : []).map((it) => ({
      ...it,
      zh: it.zh || zhLookup.get(String(it.word || '').toLowerCase()) || '',
      _selected: true
    }));
    m.hasResult = true;
    trackClarvyEvent('ai_generate_success', 'mistakes', modelKey);
  } catch (err) {
    m.error = {
      code: err?.code || 'ERROR',
      message: err?.message || '生成失败，请稍后重试',
      canFallbackAuto: Boolean(err?.canFallbackAuto),
      canRetryLargerTokens: Boolean(err?.canRetryLargerTokens)
    };
    if (m.error.code !== 'ABORTED') {
      trackClarvyEvent('ai_generate_error', 'mistakes', m.error.code);
    }
  } finally {
    m.streaming = false;
    if (activeAbortController === controller) {
      activeAbortController = null;
    }
    renderAll();
  }
}

async function runCustomDeck(overrideOpts = {}) {
  const d = state.deck;
  const trimmed = d.sourceText.trim();
  if (!trimmed) {
    notify('请先粘贴英语课文段落或输入主题', 'warn');
    return;
  }

  const auth = getAuthState();
  if (!auth.connected) {
    triggerOAuthWithSnapshot(true);
    return;
  }

  abortActiveStream();
  const controller = new AbortController();
  activeAbortController = controller;

  const modelKey = overrideOpts.modelKey || getSelectedModelKey();
  const maxTokens = Number(overrideOpts.maxTokens) || 3072;

  d.streaming = true;
  d.rawText = '';
  d.reasoning = '';
  d.title = '';
  d.summary = '';
  d.words = [];
  d.filteredMasteredCount = 0;
  d.parseOk = false;
  d.hasResult = false;
  d.savedNotice = '';
  d.error = null;
  d.lastMaxTokens = maxTokens;

  renderAll();
  trackClarvyEvent('ai_generate_start', 'deck', modelKey);

  const masteredList = loadLocalMasteredList();
  const masteredSet = new Set(masteredList.map((w) => w.toLowerCase()));

  const messages = buildCustomDeckMessages({
    sourceText: trimmed.length > 60 ? trimmed : '',
    topic: trimmed.length <= 60 ? trimmed : '',
    count: d.count,
    textbookName: d.textbookName,
    masteredWords: d.avoidMastered ? masteredList.slice(0, 80) : []
  });

  try {
    const res = await streamClarvyChat({
      messages,
      modelKey,
      maxTokens,
      signal: controller.signal,
      onDelta: (chunk) => {
        d.rawText += String(chunk || '');
        updateLiveStreamDom('deck', d.rawText, d.reasoning);
      },
      onReasoningDelta: (rChunk) => {
        d.reasoning += String(rChunk || '');
        updateLiveStreamDom('deck', d.rawText, d.reasoning);
      }
    });

    const finalContent = String(res?.content || d.rawText || '');
    const finalReasoning = String(res?.reasoning || d.reasoning || '');
    d.rawText = finalContent;
    d.reasoning = finalReasoning;

    const parsed = parseCustomDeckOutput(finalContent, d.avoidMastered ? masteredSet : new Set());
    d.title = String(parsed.title || '').trim() || 'AI 定制专属词单';
    d.summary = String(parsed.summary || '').trim();
    d.parseOk = Boolean(parsed.parseOk);
    d.filteredMasteredCount = Number(parsed.filteredMasteredCount) || 0;

    const rawWords = Array.isArray(parsed.words) ? parsed.words : [];
    const hasUnmastered = rawWords.some((w) => !w.alreadyMastered);
    d.words = rawWords.map((w) => ({
      ...w,
      _selected: d.avoidMastered && hasUnmastered ? !w.alreadyMastered : true
    }));
    d.hasResult = true;
    trackClarvyEvent('ai_generate_success', 'deck', modelKey);
  } catch (err) {
    d.error = {
      code: err?.code || 'ERROR',
      message: err?.message || '词单提取失败，请稍后重试',
      canFallbackAuto: Boolean(err?.canFallbackAuto),
      canRetryLargerTokens: Boolean(err?.canRetryLargerTokens)
    };
    if (d.error.code !== 'ABORTED') {
      trackClarvyEvent('ai_generate_error', 'deck', d.error.code);
    }
  } finally {
    d.streaming = false;
    if (activeAbortController === controller) {
      activeAbortController = null;
    }
    renderAll();
  }
}

// ==================== PUBLIC EXPORTS ====================

export function initClarvyAiUI(callbacks = {}) {
  registeredCallbacks = { ...registeredCallbacks, ...(callbacks || {}) };
  initialized = true;

  initTutorChat({
    getLearningContext: registeredCallbacks.getLearningContext,
    onNotify: notify,
    onSpeakEnglish: registeredCallbacks.onSpeakEnglish,
    onUsageUpdated: () => renderAuthBarOnly(),
    onRequestRender: () => renderAll(),
    onRequireOAuth: (pendingTask) => triggerOAuthWithPendingTask(pendingTask),
    onSessionsChanged: registeredCallbacks.onTutorSessionsChanged
  });

  if (!authListenerBound && typeof window !== 'undefined') {
    authListenerBound = true;
    window.addEventListener('lexiblade:clarvy-auth-changed', () => {
      renderAuthBarOnly();
      // Also update primary CTA labels without resetting results/drafts
      const root = getRootEl();
      if (!root) return;
      updateTutorAuthUi(root);
      const connected = getAuthState().connected;
      const mBtn = root.querySelector('[data-ai-action="run-mistakes"]');
      if (mBtn && !state.mistakes.streaming) {
        mBtn.textContent = connected
          ? '⚡ 站内生成错因微故事 & 武器助记'
          : '⚡ 授权连接并生成错因微故事 & 武器助记';
      }
      const dBtn = root.querySelector('[data-ai-action="run-deck"]');
      if (dBtn && !state.deck.streaming) {
        dBtn.textContent = connected
          ? '⚡ 站内流式提取词单'
          : '⚡ 授权连接并流式提取词单';
      }
    });
  }

  if (state.mistakes.words.length === 0) {
    syncMistakesFromLocal({ silent: true });
  }
  refreshTutorContext();
  renderAll();
}

export function openClarvyAiDrawer(opts = {}) {
  if (!initialized) {
    initClarvyAiUI({});
  }

  const targetTab = (opts.tab === 'chat' || opts.tab === 'mistakes' || opts.tab === 'deck')
    ? opts.tab
    : 'chat';
  state.tab = targetTab;

  const isChatPendingRestore =
    targetTab === 'chat' &&
    (opts.source === 'oauth_resume' || typeof opts.draftText === 'string');
  const hasChatPrompt =
    targetTab === 'chat' &&
    typeof opts.prompt === 'string' &&
    opts.prompt.trim().length > 0;

  if (targetTab === 'chat') {
    refreshTutorContext(opts.context || null);
    if (!isChatPendingRestore && hasChatPrompt) {
      prepareTutorPrompt({
        prompt: opts.prompt,
        context: opts.context || null,
        autoSend: false
      });
    }
  } else if (targetTab === 'mistakes') {
    if (Array.isArray(opts.words) && opts.words.length > 0) {
      state.mistakes.words = normalizeInputWords(opts.words).slice(0, 12);
      state.mistakes.sourceLabel = String(opts.sourceLabel || '精选目标词');
      state.mistakes.error = null;
      state.mistakes.appliedNotice = '';
    } else if (state.mistakes.words.length === 0) {
      syncMistakesFromLocal({ silent: true });
    }
    if (opts.textbookName !== undefined) state.mistakes.textbookName = String(opts.textbookName || '');
    if (opts.unitName !== undefined) state.mistakes.unitName = String(opts.unitName || '');
    if (opts.mode !== undefined) state.mistakes.mode = String(opts.mode || 'mistakes');
  } else {
    if (typeof opts.sourceText === 'string' && opts.sourceText.trim()) {
      state.deck.sourceText = opts.sourceText.trim();
      state.deck.error = null;
      state.deck.savedNotice = '';
    } else if (typeof opts.topic === 'string' && opts.topic.trim()) {
      state.deck.sourceText = opts.topic.trim();
      state.deck.error = null;
      state.deck.savedNotice = '';
    }
    if ([6, 8, 10, 12].includes(Number(opts.count))) {
      state.deck.count = Number(opts.count);
    }
    if (typeof opts.avoidMastered === 'boolean') {
      state.deck.avoidMastered = opts.avoidMastered;
    }
    if (opts.textbookName !== undefined) state.deck.textbookName = String(opts.textbookName || '');
  }

  renderAll();
  triggerOpenDrawer();
  trackClarvyEvent('ai_drawer_open', String(opts.source || targetTab));

  if (targetTab === 'chat') {
    if (isChatPendingRestore) {
      restoreTutorPendingSnapshot({
        ...opts,
        autoRun: opts.autoRun === true
      });
    } else if (hasChatPrompt && (opts.autoRun === true || opts.autoSend === true)) {
      prepareTutorPrompt({
        prompt: opts.prompt,
        context: opts.context || null,
        autoSend: true
      });
    } else if (opts.autoRun === true && getAuthState().connected) {
      sendTutorMessage({ maxTokens: opts.maxTokens });
    }
  } else if (opts.autoRun === true && getAuthState().connected) {
    if (targetTab === 'deck') {
      runCustomDeck({ maxTokens: opts.maxTokens });
    } else {
      runMistakesCoach({ maxTokens: opts.maxTokens });
    }
  }
}

export function resumePendingAiTask(task) {
  if (!task || typeof task !== 'object') return;
  openClarvyAiDrawer({
    ...task,
    source: 'oauth_resume',
    autoRun: task.autoRun !== false
  });
}

export function reloadAiTutorFromStorage() {
  reloadTutorSessionsFromStorage();
}
