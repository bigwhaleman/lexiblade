/**
 * LexiBlade Phase 1B — Scenario Studio AI Engine (scenario-ai-engine.js)
 * Powers:
 * 1. Classic 8-Scenario "✦ AI 自由开口" free-form reply evaluation & dynamic NPC follow-up
 * 2. Scenario Hall "✦ AI 定制任意实战剧场" live multi-turn English roleplay
 *
 * Strictly adheres to:
 * - Zero background token burn (only sends requests on explicit user submit / OAuth resume)
 * - Visitor-only Clarvy OAuth PKCE S256 with full return snapshot restoration
 * - Explicit cost transparency (token estimate + model tier multiplier)
 * - Strict XSS protection via escapeHtml on all model outputs
 * - Graceful recovery for ABORTED, AUTH_EXPIRED, MODEL_UNAVAILABLE (never silent upgrade), LENGTH_TRUNCATED
 */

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
  buildScenarioFreeReplyMessages,
  parseScenarioFreeReplyOutput,
  buildCustomScenarioStartMessages,
  parseCustomScenarioStartOutput,
  buildCustomScenarioTurnMessages,
  parseCustomScenarioTurnOutput
} from './clarvy-ai-client.js';

export {
  CLARVY_MODEL_PRESETS,
  getSelectedModelKey,
  setSelectedModelKey,
  getModelPreset,
  getAuthState,
  getSessionUsage,
  trackClarvyEvent,
  buildClarvyExternalUrl
};

const STORAGE_MISTAKES_KEY = 'lexiblade_mistakes_v1';

export const CUSTOM_SCENARIO_MAX_TURNS = 5;

export const CUSTOM_SCENARIO_LEVELS = Object.freeze([
  'L1 日常',
  'L2 进阶',
  'L3 职场',
  'L4 学术高阶'
]);

export const CUSTOM_SCENARIO_PRESETS = Object.freeze([
  Object.freeze({
    id: 'silicon-valley-interview',
    label: '硅谷技术面试官',
    topic: '硅谷技术面试官：用英语探讨高并发系统设计、排查线上故障与跨团队技术权衡',
    levelTag: 'L3 职场'
  }),
  Object.freeze({
    id: 'overseas-er',
    label: '海外急诊看病描述症状',
    topic: '海外医院急诊分诊：清晰描述突发症状、持续时间、药物过敏史并确认检查与用药说明',
    levelTag: 'L2 进阶'
  }),
  Object.freeze({
    id: 'meeting-pushback',
    label: '全英文会议反驳需求延期',
    topic: '全英文产品评审会：专业且有理有据地反驳临时插入需求，协商排期延期与风险缓解方案',
    levelTag: 'L3 职场'
  }),
  Object.freeze({
    id: 'ielts-part3',
    label: '雅思口语 Part 3 考官追问',
    topic: '雅思口语 Part 3 深度追问：辩证讨论人工智能对未来职场技能与高等教育的影响',
    levelTag: 'L4 学术高阶'
  })
]);

// ============================================================================
// 1. SAFE HELPERS & TEXT UTILITIES
// ============================================================================

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function formatTokenCount(num) {
  const n = Math.max(0, Math.round(Number(num) || 0));
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  return n.toLocaleString('en-US');
}

export function stripTrailingJsonBlock(text) {
  const raw = String(text || '');
  if (!raw) return { previewText: '', hasJsonStarted: false };

  const fenceMatch = raw.match(/```(?:json)?\s*[\r\n]?[\s\S]*$/i);
  if (fenceMatch && typeof fenceMatch.index === 'number') {
    return {
      previewText: raw.slice(0, fenceMatch.index).trim(),
      hasJsonStarted: true
    };
  }
  const bareJsonIdx = raw.search(/\n\s*\{[\s\S]*"(?:npcFollowUpEn|npcReplyEn|openingEn|communicativeScore)"/);
  if (bareJsonIdx >= 0) {
    return {
      previewText: raw.slice(0, bareJsonIdx).trim(),
      hasJsonStarted: true
    };
  }
  return { previewText: raw.trim(), hasJsonStarted: false };
}

export function clampScore(val, fallback = 75) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function calcAiFreeReplyScore(aiEval) {
  const comm = clampScore(aiEval?.communicativeScore, 75);
  const nat = clampScore(aiEval?.naturalnessScore, 75);
  const bonus = aiEval?.usedTargetWord ? 2 : 0;
  return Math.round(Math.max(10, Math.min(22, ((comm * 0.5 + nat * 0.5) / 100) * 20 + bonus)));
}

/**
 * Generates a realistic Chinglish attempt draft for quick testing / editing in Classic Scenario AI Free Reply.
 */
export function buildChinglishTryDraft(turn) {
  if (!turn) return 'Excuse me, can you help me with this problem please?';
  if (turn.chinglish && String(turn.chinglish).trim()) {
    return String(turn.chinglish).trim();
  }
  const target = String(turn.targetWord || '').trim();
  if (turn.type === 'cloze' && target) {
    return `Sorry, I really want to ${target} about this thing, can you help me do it right now?`;
  }
  if (turn.type === 'builder' && target) {
    return `Please tell me, how can I ${target} this one? I am very worry about it.`;
  }
  if (target) {
    return `Hello, I want to talk about ${target}, please give me some help.`;
  }
  return 'Sorry, I have a small problem here, can you help me solve it quickly?';
}

/**
 * Reads top weak words from options.getMistakes?.() or localStorage('lexiblade_mistakes_v1').
 */
export function loadWeakMistakeWords(options = {}, limit = 4) {
  let raw = null;
  try {
    if (typeof options.getMistakes === 'function') {
      raw = options.getMistakes();
    }
  } catch {
    raw = null;
  }

  if (!raw || (Array.isArray(raw) && raw.length === 0)) {
    try {
      if (typeof localStorage !== 'undefined') {
        const stored = localStorage.getItem(STORAGE_MISTAKES_KEY);
        if (stored) raw = JSON.parse(stored);
      }
    } catch {
      raw = null;
    }
  }

  let list = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (raw && typeof raw === 'object') {
    list = Object.entries(raw).map(([k, v]) => (
      v && typeof v === 'object' ? { word: v.word || k, ...v } : { word: k }
    ));
  }

  const seen = new Set();
  const normalized = [];
  for (const item of list) {
    if (!item) continue;
    const word = String(typeof item === 'string' ? item : (item.word || item.en || item.headword || '')).trim();
    if (!word) continue;
    const low = word.toLowerCase();
    if (seen.has(low)) continue;
    seen.add(low);
    normalized.push({
      word,
      zh: String(item.zh || item.meaning || '').trim(),
      pos: String(item.pos || '').trim(),
      phonetic: String(item.phonetic || '').trim(),
      wrongCount: Math.max(0, Number(item.wrongCount ?? item.mistakes ?? 0) || 0),
      updatedAt: Number(item.updatedAt || 0) || 0
    });
  }

  normalized.sort((a, b) => {
    if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
    if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
    return a.word.localeCompare(b.word);
  });

  return normalized.slice(0, Math.max(1, limit));
}

/**
 * Local detection of target vocabulary words (including regular inflections) in English text.
 */
export function detectUsedVocabInText(text, vocabWords = []) {
  const raw = String(text || '').trim();
  if (!raw || !Array.isArray(vocabWords) || vocabWords.length === 0) return [];

  const matched = [];
  for (const item of vocabWords) {
    const word = String(typeof item === 'string' ? item : item?.word || '').trim();
    if (!word || word.length < 2) continue;
    const lower = word.toLowerCase();
    const stem = lower.endsWith('e') && lower.length > 4 ? lower.slice(0, -1) : lower;
    const escapedBase = escapeRegex(lower);
    const escapedStem = escapeRegex(stem);
    const pattern = stem !== lower
      ? `\\b(?:${escapedBase}(?:s|d)?|${escapedStem}(?:ing|ed))\\b`
      : `\\b${escapedBase}(?:s|es|ed|ing|er)?\\b`;
    try {
      if (new RegExp(pattern, 'i').test(raw)) {
        matched.push(word);
      }
    } catch {
      if (raw.toLowerCase().includes(lower)) {
        matched.push(word);
      }
    }
  }
  return matched;
}

export function mergeMatchedVocabWords(modelMatched = [], text = '', vocabWords = []) {
  const vocabLookup = new Map();
  for (const v of (vocabWords || [])) {
    const w = String(typeof v === 'string' ? v : v?.word || '').trim();
    if (w) vocabLookup.set(w.toLowerCase(), w);
  }

  const resultSet = new Set();
  if (Array.isArray(modelMatched)) {
    for (const m of modelMatched) {
      const s = String(m || '').trim().toLowerCase();
      if (!s) continue;
      if (vocabLookup.has(s)) {
        resultSet.add(vocabLookup.get(s));
      } else {
        for (const [k, orig] of vocabLookup.entries()) {
          if (s.includes(k) || k.includes(s)) {
            resultSet.add(orig);
            break;
          }
        }
      }
    }
  }
  for (const localHit of detectUsedVocabInText(text, vocabWords)) {
    const canonical = vocabLookup.get(localHit.toLowerCase()) || localHit;
    resultSet.add(canonical);
  }
  return Array.from(resultSet);
}

// ============================================================================
// 2. TOKEN ESTIMATION & COMPACT UI SNIPPETS
// ============================================================================

function estimateMessagesTotal(messages, expectedOutputTok = 420) {
  const inputTokens = Math.max(40, Number(estimateTokens(messages)) || 0);
  const estTotal = inputTokens + expectedOutputTok;
  const preset = getModelPreset(getSelectedModelKey());
  return {
    inputTokens,
    estTotal,
    preset,
    label: `预估 ~${formatTokenCount(estTotal)} tok · ${preset.shortLabel}（${preset.rate}）`
  };
}

export function estimateFreeReplyCost({ scenario, turn, userReply, history = [] }) {
  try {
    const msgs = buildScenarioFreeReplyMessages({
      scenario,
      turn,
      userReply: String(userReply || '').trim() || 'Could you help me with this?',
      history
    });
    return estimateMessagesTotal(msgs, 380);
  } catch {
    const preset = getModelPreset(getSelectedModelKey());
    return {
      inputTokens: 280,
      estTotal: 660,
      preset,
      label: `预估 ~660 tok · ${preset.shortLabel}（${preset.rate}）`
    };
  }
}

export function estimateCustomStartCost({ customTopic, levelTag, weakWords = [], textbookName = '' }) {
  try {
    const msgs = buildCustomScenarioStartMessages({
      customTopic: String(customTopic || '').trim() || '硅谷技术面试官',
      levelTag: levelTag || 'L2 进阶',
      weakWords,
      textbookName
    });
    return estimateMessagesTotal(msgs, 650);
  } catch {
    const preset = getModelPreset(getSelectedModelKey());
    return {
      inputTokens: 320,
      estTotal: 970,
      preset,
      label: `预估 ~970 tok · ${preset.shortLabel}（${preset.rate}）`
    };
  }
}

export function estimateCustomTurnCost({ customScenario, history = [], userReply = '', turnNumber = 1, maxTurns = CUSTOM_SCENARIO_MAX_TURNS }) {
  try {
    const msgs = buildCustomScenarioTurnMessages({
      customScenario,
      history,
      userReply: String(userReply || '').trim() || 'I would like to explain my point clearly.',
      turnNumber,
      maxTurns
    });
    return estimateMessagesTotal(msgs, 440);
  } catch {
    const preset = getModelPreset(getSelectedModelKey());
    return {
      inputTokens: 420,
      estTotal: 860,
      preset,
      label: `预估 ~860 tok · ${preset.shortLabel}（${preset.rate}）`
    };
  }
}

export function renderModelOptionsHtml(selectedKey = getSelectedModelKey()) {
  return CLARVY_MODEL_PRESETS.map((p) => {
    const sel = p.key === selectedKey ? 'selected' : '';
    return `<option value="${escapeHtml(p.key)}" ${sel}>${escapeHtml(p.shortLabel)} · ${escapeHtml(p.rate)}</option>`;
  }).join('');
}

export function renderCompactAiMetaBar({
  selectId = 'v10-sc-ai-model',
  estimateText = '',
  estimateAttr = '',
  streaming = false,
  compact = false
} = {}) {
  const auth = getAuthState();
  const selectedKey = getSelectedModelKey();
  const preset = getModelPreset(selectedKey);
  const authText = auth.connected
    ? `已连接 ${auth.user?.displayName || 'Clarvy'}`
    : '未授权（点击提交一键连接）';

  return `
    <div class="v10-sc-ai-meta-bar ${compact ? 'is-compact' : ''}">
      <div class="v10-sc-ai-model-picker">
        <label class="v10-sc-ai-meta-lbl" for="${escapeHtml(selectId)}">模型</label>
        <select id="${escapeHtml(selectId)}" class="v10-sc-ai-select" data-sc-ai-model-select="1" ${streaming ? 'disabled' : ''}>
          ${renderModelOptionsHtml(selectedKey)}
        </select>
        <span class="v10-sc-ai-rate-badge">${escapeHtml(preset.rate)}</span>
      </div>
      <div class="v10-sc-ai-meta-right">
        <span class="v10-sc-ai-est" ${estimateAttr ? `${estimateAttr}="1"` : ''}>${escapeHtml(estimateText)}</span>
        <span class="v10-sc-ai-auth-pill ${auth.connected ? 'is-connected' : ''}">
          <span class="v10-sc-ai-auth-dot" aria-hidden="true"></span>
          <span>${escapeHtml(authText)}</span>
        </span>
      </div>
    </div>
  `;
}

export function renderAiErrorRecoveryHtml(errObj, scope) {
  if (!errObj) return '';
  const code = String(errObj.code || 'ERROR');
  const message = String(errObj.message || '请求未能完成，请重试');
  const safeScope = escapeHtml(scope || 'free-reply');

  if (code === 'ABORTED') {
    return `
      <div class="v10-sc-ai-error is-muted" role="status">
        <div class="v10-sc-ai-error-head"><strong>已停止生成</strong></div>
        <p class="v10-sc-ai-error-msg">你的英文输入草稿已完整保留，可随时修改或重新发送。</p>
        <div class="v10-sc-ai-error-actions">
          <button type="button" class="v10-sc-btn v10-sc-btn-secondary" data-sc-ai-retry="same" data-sc-ai-scope="${safeScope}">
            重新生成
          </button>
        </div>
      </div>
    `;
  }

  if (code === 'AUTH_EXPIRED' || code === 'AUTH_REQUIRED') {
    return `
      <div class="v10-sc-ai-error is-warn" role="alert">
        <div class="v10-sc-ai-error-head"><strong>授权已过期 · 草稿已保留</strong></div>
        <p class="v10-sc-ai-error-msg">${escapeHtml(message)}。点击下方一键重连后将自动返回当前场景并继续生成。</p>
        <div class="v10-sc-ai-error-actions">
          <button type="button" class="v10-btn-primary v10-btn-sm" data-sc-ai-retry="reauth" data-sc-ai-scope="${safeScope}">
            ⚡ 一键重新授权并继续
          </button>
        </div>
      </div>
    `;
  }

  if (code === 'MODEL_UNAVAILABLE') {
    return `
      <div class="v10-sc-ai-error is-warn" role="alert">
        <div class="v10-sc-ai-error-head"><strong>所选模型当前暂不可用</strong></div>
        <p class="v10-sc-ai-error-msg">${escapeHtml(message)}（为保护你的积分，绝不静默升级至高价模型，请主动选择降级模型重试）：</p>
        <div class="v10-sc-ai-error-actions">
          <button type="button" class="v10-btn-primary v10-btn-sm" data-sc-ai-retry="model" data-sc-ai-model="auto" data-sc-ai-scope="${safeScope}">
            ⚡ 切平台自动调度 (auto) 重试
          </button>
          <button type="button" class="v10-sc-btn v10-sc-btn-secondary" data-sc-ai-retry="model" data-sc-ai-model="deepseek-v4-flash" data-sc-ai-scope="${safeScope}">
            ⚡ 切 DeepSeek 0.5x 重试
          </button>
        </div>
      </div>
    `;
  }

  if (code === 'LENGTH_TRUNCATED') {
    return `
      <div class="v10-sc-ai-error is-warn" role="alert">
        <div class="v10-sc-ai-error-head"><strong>输出达到长度上限被截断</strong></div>
        <p class="v10-sc-ai-error-msg">${escapeHtml(message)}。可放宽单次输出上限至 6144 tok 或切换极速档位重试。</p>
        <div class="v10-sc-ai-error-actions">
          <button type="button" class="v10-btn-primary v10-btn-sm" data-sc-ai-retry="larger" data-sc-ai-scope="${safeScope}">
            ⚡ 放宽上限 (6144 tok) 重试
          </button>
          <button type="button" class="v10-sc-btn v10-sc-btn-secondary" data-sc-ai-retry="model" data-sc-ai-model="gpt-6-luna" data-sc-ai-scope="${safeScope}">
            ⚡ 切 Luna 0.2x 重试
          </button>
        </div>
      </div>
    `;
  }

  return `
    <div class="v10-sc-ai-error is-danger" role="alert">
      <div class="v10-sc-ai-error-head"><strong>AI 请求遇到异常</strong></div>
      <p class="v10-sc-ai-error-msg">${escapeHtml(message)}</p>
      <div class="v10-sc-ai-error-actions">
        <button type="button" class="v10-sc-btn v10-sc-btn-secondary" data-sc-ai-retry="same" data-sc-ai-scope="${safeScope}">
          重试
        </button>
      </div>
    </div>
  `;
}

// ============================================================================
// 3. OAUTH GUARD & SNAPSHOT HANDOFF
// ============================================================================

export function ensureClarvyAuthOrLogin(options = {}, pendingAiTask = null) {
  const auth = getAuthState();
  if (auth && auth.connected) {
    return true;
  }
  const snapshot = typeof options.captureReturnSnapshot === 'function'
    ? options.captureReturnSnapshot(pendingAiTask)
    : {
        view: 'scenarios',
        pendingAiTask,
        savedAt: Date.now()
      };
  loginWithClarvy(snapshot);
  return false;
}

// ============================================================================
// 4. NORMALIZATION & STREAMING RUNNERS
// ============================================================================

function normalizeCustomVocabList(rawList, fallbackWeakWords = []) {
  const list = Array.isArray(rawList) ? rawList : [];
  const seen = new Set();
  const result = [];

  for (const item of list) {
    if (!item) continue;
    const word = String(typeof item === 'string' ? item : (item.word || item.en || '')).trim();
    if (!word) continue;
    const low = word.toLowerCase();
    if (seen.has(low)) continue;
    seen.add(low);
    result.push({
      word,
      pos: String(item.pos || 'v./n.').trim(),
      phonetic: String(item.phonetic || '').trim(),
      zh: String(item.zh || item.meaning || '核心场景表达词').trim(),
      collocation: String(item.collocation || '').trim(),
      example: String(item.example || '').trim(),
      exampleZh: String(item.exampleZh || '').trim(),
      tip: String(item.tip || '').trim()
    });
    if (result.length >= 8) break;
  }

  // Ensure at least 4 words so "用本场词开词锋对决" always has enough forged cards
  if (result.length < 4 && Array.isArray(fallbackWeakWords)) {
    for (const fw of fallbackWeakWords) {
      const word = String(typeof fw === 'string' ? fw : fw?.word || '').trim();
      if (!word || seen.has(word.toLowerCase())) continue;
      seen.add(word.toLowerCase());
      result.push({
        word,
        pos: String(fw.pos || 'n./v.').trim(),
        phonetic: String(fw.phonetic || '').trim(),
        zh: String(fw.zh || '高频重点词').trim(),
        collocation: '',
        example: '',
        exampleZh: '',
        tip: ''
      });
      if (result.length >= 5) break;
    }
  }

  return result;
}

function makeInitials(name) {
  const parts = String(name || 'AI').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  }
  return String(name || 'AI').slice(0, 2).toUpperCase();
}

export async function runScenarioFreeReply({
  scenario,
  turn,
  userReply,
  history = [],
  modelKey = getSelectedModelKey(),
  maxTokens = 3072,
  signal,
  onDelta,
  onReasoningDelta
}) {
  const messages = buildScenarioFreeReplyMessages({
    scenario,
    turn,
    userReply,
    history
  });

  trackClarvyEvent('ai_generate_start', 'scenario_free_reply', modelKey);

  let rawText = '';
  let reasoning = '';

  const res = await streamClarvyChat({
    messages,
    modelKey,
    maxTokens,
    signal,
    onDelta: (chunk) => {
      rawText += String(chunk || '');
      onDelta?.(chunk, rawText);
    },
    onReasoningDelta: (rChunk) => {
      reasoning += String(rChunk || '');
      onReasoningDelta?.(rChunk, reasoning);
    }
  });

  const finalContent = String(res?.content || rawText || '');
  const finalReasoning = String(res?.reasoning || reasoning || '');
  const parsedRaw = parseScenarioFreeReplyOutput(finalContent, {
    targetWord: turn?.targetWord || '',
    userReply
  }) || {};

  const localUsedTarget = turn?.targetWord
    ? detectUsedVocabInText(userReply, [{ word: turn.targetWord }]).length > 0
    : false;

  const parsed = {
    npcFollowUpEn: String(parsedRaw.npcFollowUpEn || '').trim() || stripTrailingJsonBlock(finalContent).previewText || 'That makes sense—thank you for explaining clearly.',
    npcFollowUpZh: String(parsedRaw.npcFollowUpZh || '').trim(),
    communicativeScore: parsedRaw.parseOk
      ? clampScore(parsedRaw.communicativeScore, 78)
      : clampScore(parsedRaw.communicativeScore || 78, 78),
    naturalnessScore: parsedRaw.parseOk
      ? clampScore(parsedRaw.naturalnessScore, 76)
      : clampScore(parsedRaw.naturalnessScore || 76, 76),
    usedTargetWord: Boolean(parsedRaw.usedTargetWord || localUsedTarget),
    feedback: String(parsedRaw.feedback || '').trim() || '沟通意图清晰，可结合下方母语升格表达进一步打磨语气与搭配。',
    fixes: Array.isArray(parsedRaw.fixes) ? parsedRaw.fixes.map((x) => String(x || '').trim()).filter(Boolean) : [],
    nativeUpgrade: String(parsedRaw.nativeUpgrade || '').trim() || String(turn?.fullReplyEn || userReply || ''),
    nativeUpgradeZh: String(parsedRaw.nativeUpgradeZh || '').trim() || String(turn?.fullReplyZh || ''),
    parseOk: Boolean(parsedRaw.parseOk)
  };

  const pointsEarned = calcAiFreeReplyScore(parsed);
  trackClarvyEvent('ai_generate_success', 'scenario_free_reply', modelKey);

  return {
    rawText: finalContent,
    reasoning: finalReasoning,
    parsed,
    pointsEarned,
    modelKey
  };
}

export async function runCustomScenarioStart({
  customTopic,
  levelTag = 'L2 进阶',
  weakWords = [],
  textbookName = '',
  modelKey = getSelectedModelKey(),
  maxTokens = 3072,
  signal,
  onDelta,
  onReasoningDelta
}) {
  const messages = buildCustomScenarioStartMessages({
    customTopic,
    levelTag,
    weakWords,
    textbookName
  });

  trackClarvyEvent('ai_generate_start', 'scenario_custom_start', modelKey);

  let rawText = '';
  let reasoning = '';

  const res = await streamClarvyChat({
    messages,
    modelKey,
    maxTokens,
    signal,
    onDelta: (chunk) => {
      rawText += String(chunk || '');
      onDelta?.(chunk, rawText);
    },
    onReasoningDelta: (rChunk) => {
      reasoning += String(rChunk || '');
      onReasoningDelta?.(rChunk, reasoning);
    }
  });

  const finalContent = String(res?.content || rawText || '');
  const finalReasoning = String(res?.reasoning || reasoning || '');
  const parsed = parseCustomScenarioStartOutput(finalContent) || {};

  const npcName = String(parsed.npcName || '').trim() || 'Alex Morgan';
  const vocabWords = normalizeCustomVocabList(parsed.vocabWords, weakWords);
  const openingEn = String(parsed.openingEn || '').trim()
    || stripTrailingJsonBlock(finalContent).previewText
    || 'Hello! Thanks for taking the time to talk with me today. How shall we get started?';

  const customScenario = {
    id: `custom-ai-${Date.now()}`,
    isCustomAi: true,
    customTopic: String(customTopic || '').trim(),
    levelTag: String(levelTag || 'L2 进阶').trim(),
    categoryLabel: 'AI 定制剧场',
    title: String(parsed.title || '').trim() || String(customTopic || 'AI 定制英语实战').slice(0, 28),
    enTitle: String(parsed.enTitle || '').trim() || 'Live AI Roleplay Session',
    setting: String(parsed.setting || '').trim() || 'AI 沉浸式实战对话现场',
    goal: String(parsed.goal || '').trim() || '围绕主题完成多轮自然英文沟通，并尽量融入右侧目标任务词',
    npcName,
    npcRole: String(parsed.npcRole || '').trim() || 'Roleplay Partner',
    npcInitials: String(parsed.npcInitials || '').trim() || makeInitials(npcName),
    openingEn,
    openingZh: String(parsed.openingZh || '').trim(),
    hintZh: String(parsed.hintZh || '').trim() || '用 1~2 句自然英文回应对方开场，并尝试带入 1 个右侧目标任务词',
    vocabWords
  };

  trackClarvyEvent('ai_generate_success', 'scenario_custom_start', modelKey);

  return {
    rawText: finalContent,
    reasoning: finalReasoning,
    customScenario,
    parseOk: Boolean(parsed.parseOk),
    modelKey
  };
}

export async function runCustomScenarioTurn({
  customScenario,
  history = [],
  userReply,
  turnNumber = 1,
  maxTurns = CUSTOM_SCENARIO_MAX_TURNS,
  modelKey = getSelectedModelKey(),
  maxTokens = 3072,
  signal,
  onDelta,
  onReasoningDelta
}) {
  const messages = buildCustomScenarioTurnMessages({
    customScenario,
    history,
    userReply,
    turnNumber,
    maxTurns
  });

  trackClarvyEvent('ai_generate_start', 'scenario_custom_turn', modelKey);

  let rawText = '';
  let reasoning = '';

  const res = await streamClarvyChat({
    messages,
    modelKey,
    maxTokens,
    signal,
    onDelta: (chunk) => {
      rawText += String(chunk || '');
      onDelta?.(chunk, rawText);
    },
    onReasoningDelta: (rChunk) => {
      reasoning += String(rChunk || '');
      onReasoningDelta?.(rChunk, reasoning);
    }
  });

  const finalContent = String(res?.content || rawText || '');
  const finalReasoning = String(res?.reasoning || reasoning || '');
  const parsedRaw = parseCustomScenarioTurnOutput(finalContent, {
    vocabWords: customScenario?.vocabWords || [],
    userReply,
    turnNumber,
    maxTurns
  }) || {};

  const matchedWords = mergeMatchedVocabWords(
    parsedRaw.matchedWords,
    userReply,
    customScenario?.vocabWords || []
  );

  const parsed = {
    npcReplyEn: String(parsedRaw.npcReplyEn || '').trim()
      || stripTrailingJsonBlock(finalContent).previewText
      || 'That is a very clear point. Could you elaborate a bit more on your next step?',
    npcReplyZh: String(parsedRaw.npcReplyZh || '').trim(),
    nextHintZh: String(parsedRaw.nextHintZh || '').trim()
      || (turnNumber >= maxTurns ? '本场对话即将收尾，可查看复盘金句卡总结本场表达。' : '顺着对方追问继续展开，顺手用出 1~2 个未命中的目标任务词。'),
    communicativeScore: parsedRaw.parseOk
      ? clampScore(parsedRaw.communicativeScore, 80)
      : clampScore(parsedRaw.communicativeScore || 80, 80),
    naturalnessScore: parsedRaw.parseOk
      ? clampScore(parsedRaw.naturalnessScore, 78)
      : clampScore(parsedRaw.naturalnessScore || 78, 78),
    feedback: String(parsedRaw.feedback || '').trim() || '回应紧扣对话语境，可参考下方母语升格表达提升地道度。',
    fixes: Array.isArray(parsedRaw.fixes) ? parsedRaw.fixes.map((x) => String(x || '').trim()).filter(Boolean) : [],
    nativeUpgrade: String(parsedRaw.nativeUpgrade || '').trim() || String(userReply || ''),
    nativeUpgradeZh: String(parsedRaw.nativeUpgradeZh || '').trim(),
    matchedWords,
    isClosing: Boolean(parsedRaw.isClosing) || turnNumber >= maxTurns,
    parseOk: Boolean(parsedRaw.parseOk)
  };

  trackClarvyEvent('ai_generate_success', 'scenario_custom_turn', modelKey);

  return {
    rawText: finalContent,
    reasoning: finalReasoning,
    parsed,
    matchedWords,
    modelKey
  };
}
