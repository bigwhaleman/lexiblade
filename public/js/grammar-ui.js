// LexiBlade V11 — Grammar Dojo Studio UI & Pre-Battle Grammar Preview Card
// V10 Warm Paper Editorial (Light) / Linear Obsidian Craft (Dark)
// Exports: renderGrammarDojo, renderBattleGrammarPreview, cleanupGrammarDojo, resumeGrammarAiTask

import {
  GRAMMAR_TIERS,
  GRAMMAR_TOPICS,
  getTierMeta,
  getTopicsByTier,
  getTopicById,
  getQuestionsByTopic,
  resolveTopicForQuestion,
  resolveQuickHintForQuestion
} from './grammar-curriculum.js';
import { grammarStore } from './grammar-store.js';
import { getAuthState } from './clarvy-ai-client.js';
import { radioPlayer } from './radio-player.js';
import {
  configureGrammarAiHost,
  bindGrammarAiContainer,
  abortAllGrammarAi,
  renderSentenceCoachPanel,
  renderVariantStatusBox,
  renderMistakeExplainBox,
  estimateVariantDrillTok,
  estimateMistakeExplainTok,
  getActiveModelCostTag,
  setSentenceDraftForTopic,
  triggerSentenceCoach,
  triggerVariantDrill,
  triggerMistakeExplain
} from './grammar-ai-panel.js';

// ==================== LINEAR SVG ICONS (RESTRAINED V10) ====================

const SVG_ICONS = {
  book: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  target: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/></svg>',
  sword: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5"/><line x1="13" y1="19" x2="19" y2="13"/><line x1="16" y1="16" x2="20" y2="20"/><line x1="19" y1="21" x2="21" y2="19"/></svg>',
  bulb: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V16a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-1.3A7 7 0 0 0 12 2z"/></svg>',
  volume: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
  checkCircle: '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
  xMark: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  arrowLeft: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
  arrowRight: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>',
  rotate: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>',
  undo: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>',
  sliders: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 3v3"/><path d="M20.5 4.5h-3"/><path d="M5 18v3"/><path d="M6.5 19.5h-3"/></svg>'
};

const TIER_PILL_LABELS = {
  junior: '初中筑基',
  senior: '高中 / 新概念',
  college: '四六级 / 考研',
  ielts: '雅思 / 托福学术'
};

const SKILL_KIND_LABELS = {
  fill: '语境填空',
  fix: '句式排雷',
  order: '语序重组'
};

const SOURCE_LABELS = {
  barrier: '竞技场结界',
  syntax_barrier: '竞技场结界',
  skill: '语法奥义',
  grammar_skill: '语法奥义',
  modal: '语法奥义',
  dojo: '道场演练'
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

function escapeRegex(value) {
  return String(value ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeTier(tierId) {
  if (tierId && getTierMeta(tierId)) return tierId;
  return GRAMMAR_TIERS[0]?.id || 'college';
}

function getTierDisplayLabel(tierId) {
  const meta = getTierMeta(tierId);
  return TIER_PILL_LABELS[tierId] || meta?.shortLabel || meta?.label || tierId;
}

function inferSkillKind(question) {
  if (!question) return 'fill';
  if (question.skillKind === 'fill' || question.skillKind === 'fix' || question.skillKind === 'order') {
    return question.skillKind;
  }
  if (Array.isArray(question.chunks) && question.chunks.length > 0) return 'order';
  if (typeof question.prompt === 'string' && /选出/.test(question.prompt)) return 'fix';
  return 'fill';
}

function getMistakeUid(mistake) {
  return String(mistake?.id || mistake?.key || `${mistake?.tier || 'all'}:${mistake?.point || ''}:${mistake?.prompt || mistake?.zh || ''}`);
}

function getSourceLabel(source) {
  return SOURCE_LABELS[source] || '实战记录';
}

function speakEnglish(text, onSpeak) {
  const clean = String(text || '').trim();
  if (!clean) return;
  if (typeof onSpeak === 'function') {
    try {
      onSpeak(clean);
      return;
    } catch {
      // Fallback to native speechSynthesis
    }
  }
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = 'en-US';
      utter.rate = 0.94;
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // Ignore audio errors in headless environments
  }
}

function buildSentenceForQuestion(question) {
  const kind = inferSkillKind(question);
  if (kind === 'order') {
    return Array.isArray(question.chunks) ? question.chunks.join(' ') : '';
  }
  const ansIdx = Number.isInteger(question.answer) ? question.answer : 0;
  const correctOpt = Array.isArray(question.options) ? (question.options[ansIdx] || '') : '';
  if (kind === 'fix') {
    return correctOpt;
  }
  const prompt = String(question.prompt || '');
  if (/_+/.test(prompt) && correctOpt) {
    return prompt.replace(/_+/, correctOpt);
  }
  return correctOpt || prompt;
}

function formatPromptWithBlank(prompt, filledWord = null, isCorrect = true) {
  const safe = escapeHtml(prompt || '');
  if (!/_+/.test(safe)) return safe;
  if (filledWord) {
    const cls = isCorrect ? 'v10-gr-blank-slot is-filled is-correct' : 'v10-gr-blank-slot is-filled is-reveal';
    return safe.replace(/_+/, `<span class="${cls}">${escapeHtml(filledWord)}</span>`);
  }
  return safe.replace(/_+/, '<span class="v10-gr-blank-slot" aria-label="填空位">&nbsp;</span>');
}

function highlightExampleSentence(en, highlight) {
  const safeEn = escapeHtml(en || '');
  const hl = String(highlight || '').trim();
  if (!hl) return safeEn;
  const escapedHl = escapeHtml(hl);
  try {
    const re = new RegExp(`(${escapeRegex(escapedHl)})`, 'i');
    if (re.test(safeEn)) {
      return safeEn.replace(re, '<mark class="v10-gr-ex-mark">$1</mark>');
    }
  } catch {
    // Fallback to plain sentence
  }
  return safeEn;
}

function deterministicShuffle(items, seedStr) {
  const arr = items.slice();
  if (arr.length <= 1) return arr;
  let hash = 2166136261;
  const str = String(seedStr || 'lexiblade');
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  let s = hash || 1337;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function createOrderPool(chunks, seedStr) {
  const indexed = chunks.map((text, origIdx) => ({ text, origIdx }));
  if (indexed.length <= 1) return indexed;
  let shuffled = deterministicShuffle(indexed, seedStr);
  const sameOrder = shuffled.every((item, i) => item.origIdx === i);
  if (sameOrder) {
    shuffled = [...shuffled.slice(1), shuffled[0]];
  }
  return shuffled;
}

function createOptionOrder(options, seedStr) {
  const indices = (Array.isArray(options) ? options : []).map((_, idx) => idx);
  return deterministicShuffle(indices, seedStr);
}

function sortQuestionsForDrill(questions) {
  const rank = { fill: 0, fix: 1, order: 2 };
  return (Array.isArray(questions) ? questions : []).slice().sort((a, b) => {
    const ra = rank[inferSkillKind(a)] ?? 9;
    const rb = rank[inferSkillKind(b)] ?? 9;
    if (ra !== rb) return ra - rb;
    return (a.index ?? 0) - (b.index ?? 0);
  });
}

function describePolicy(policy) {
  const mode = policy?.mode || 'all';
  if (mode === 'studied') {
    return { short: '仅考已学', detail: '防超纲 · 仅从已预习专题抽题', tone: 'is-emerald' };
  }
  if (mode === 'topic') {
    const topic = policy?.focusTopicId ? getTopicById(policy.focusTopicId) : null;
    if (topic) {
      return { short: `锁定：${topic.title}`, detail: `特训模式 · ${getTierDisplayLabel(topic.tier)}`, tone: 'is-accent' };
    }
    return { short: '锁定专题', detail: '特训模式 · 请选择目标专题', tone: 'is-accent' };
  }
  return { short: '全阶混出', detail: '当前教材所属阶梯全量随机', tone: 'is-neutral' };
}

// ==================== MODULE STATE & LIFECYCLE ====================

const dojoState = {
  container: null,
  context: null,
  activeTier: 'college',
  viewMode: 'hall', // 'hall' | 'workspace' | 'mistake-drill'
  hallTab: 'topics', // 'topics' | 'mistakes'
  workspaceTab: 'learn', // 'learn' | 'drill'
  activeTopicId: null,
  mistakeTierFilter: 'all', // 'all' | 'current'
  policyPanelOpen: false,
  toastMessage: null,
  toastTimer: null,

  // Active drill state (for topic drill or batch mistake drill)
  drill: null,

  // Inline mistake retry state: { uid, optionOrder, orderPool, selectedPoolIds, showHint, answered, isCorrect, chosenOrigIdx }
  inlineRetry: null
};

let boundKeyHandler = null;
const containerListeners = new WeakMap();

function notifyStateChange() {
  try {
    dojoState.context?.onStateChange?.();
  } catch {
    // Do not block UI updates if host callback throws
  }
}

function showToast(message) {
  dojoState.toastMessage = message;
  if (dojoState.toastTimer) {
    clearTimeout(dojoState.toastTimer);
    dojoState.toastTimer = null;
  }
  if (dojoState.container && typeof document !== 'undefined') {
    const pageEl = dojoState.container.querySelector('.v10-gr-page');
    if (pageEl) {
      let toastEl = pageEl.querySelector('.v10-gr-toast');
      if (!toastEl) {
        toastEl = document.createElement('div');
        toastEl.className = 'v10-gr-toast';
        toastEl.setAttribute('role', 'status');
        pageEl.prepend(toastEl);
      }
      toastEl.innerHTML = `${SVG_ICONS.check} ${escapeHtml(message)}`;
    }
  }
  if (typeof window !== 'undefined') {
    dojoState.toastTimer = window.setTimeout(() => {
      dojoState.toastMessage = null;
      dojoState.toastTimer = null;
      if (dojoState.container) {
        const el = dojoState.container.querySelector('.v10-gr-toast');
        if (el) el.remove();
      }
    }, 2800);
  }
}

function initDrillSession(questions, { mode = 'topic', topicId = null, roundSeed = 0, isAiVariant = false, aiIntro = '' }) {
  const list = Array.isArray(questions) ? questions.filter(Boolean) : [];
  const session = {
    mode,
    topicId,
    roundSeed,
    isAiVariant: Boolean(isAiVariant),
    aiIntro: String(aiIntro || ''),
    questions: list,
    index: 0,
    results: [], // { question, isCorrect }
    clearedCount: 0,
    finished: list.length === 0,
    showHint: false,
    answered: false,
    isCorrect: false,
    chosenOrigIdx: null,
    optionOrder: [],
    orderPool: [],
    selectedPoolIds: []
  };
  if (list.length > 0) {
    prepareCurrentDrillQuestion(session);
  }
  return session;
}

function getDrillExplainKey(session, q) {
  if (!session || !q) return '';
  return `drill:${session.roundSeed}:${session.index}:${q.id || q.key || q.point || ''}`;
}

function findStoredMistakeUidForQuestion(q) {
  if (!q) return '';
  const all = grammarStore.getMistakes('all');
  const qKey = q.key || q.id || '';
  const match = all.find((m) => {
    if (qKey && (m.key === qKey || m.id === qKey)) return true;
    if (q.prompt && m.prompt === q.prompt) return true;
    if (q.zh && m.zh === q.zh) return true;
    return false;
  });
  return match ? getMistakeUid(match) : getMistakeUid(q);
}

function prepareCurrentDrillQuestion(session) {
  const q = session.questions[session.index];
  session.showHint = false;
  session.answered = false;
  session.isCorrect = false;
  session.chosenOrigIdx = null;
  session.selectedPoolIds = [];
  if (!q) return;

  const kind = inferSkillKind(q);
  const seed = `${q.key || q.prompt || q.zh || session.index}:${session.roundSeed}:${session.index}`;
  if (kind === 'order') {
    session.optionOrder = [];
    session.orderPool = createOrderPool(Array.isArray(q.chunks) ? q.chunks : [], seed);
  } else {
    session.orderPool = [];
    session.optionOrder = createOptionOrder(q.options || [], seed);
  }
}

function initInlineRetry(mistake) {
  const uid = getMistakeUid(mistake);
  const kind = inferSkillKind(mistake);
  const seed = `inline:${uid}:${Date.now()}`;
  return {
    uid,
    mistake,
    showHint: false,
    answered: false,
    isCorrect: false,
    chosenOrigIdx: null,
    optionOrder: kind === 'order' ? [] : createOptionOrder(mistake.options || [], seed),
    orderPool: kind === 'order' ? createOrderPool(mistake.chunks || [], seed) : [],
    selectedPoolIds: []
  };
}

// ==================== KEYBOARD CONTROLLER ====================

function isGrammarViewActive() {
  if (typeof document === 'undefined') return false;
  if (!dojoState.container || !dojoState.container.isConnected) return false;
  const viewEl = document.getElementById('view-grammar');
  if (viewEl && !viewEl.classList.contains('active')) return false;
  return true;
}

function handleDojoKeydown(e) {
  if (!isGrammarViewActive()) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;

  const active = document.activeElement;
  if (active) {
    const tag = active.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active.isContentEditable) {
      return;
    }
  }

  const inDrill = (dojoState.viewMode === 'workspace' && dojoState.workspaceTab === 'drill') ||
    dojoState.viewMode === 'mistake-drill';
  const session = dojoState.drill;
  if (!inDrill || !session || session.finished) return;

  const q = session.questions[session.index];
  if (!q) return;
  const kind = inferSkillKind(q);

  // '1'-'4' to select option in fill / fix
  if (!session.answered && kind !== 'order' && ['1', '2', '3', '4'].includes(e.key)) {
    const displayIdx = Number(e.key) - 1;
    if (displayIdx >= 0 && displayIdx < session.optionOrder.length) {
      e.preventDefault();
      submitDrillOption(displayIdx);
    }
    return;
  }

  // 'Enter' to advance after answering, or submit completed order sentence
  if (e.key === 'Enter') {
    if (session.answered) {
      e.preventDefault();
      advanceDrillQuestion();
      return;
    }
    if (kind === 'order' && session.selectedPoolIds.length === session.orderPool.length && session.orderPool.length > 0) {
      e.preventDefault();
      submitDrillOrder();
    }
    return;
  }

  // 'h' or 'H' toggles formula hint
  if (e.key === 'h' || e.key === 'H') {
    e.preventDefault();
    session.showHint = !session.showHint;
    renderCurrentDojo();
  }
}

function ensureKeyListener() {
  if (typeof window === 'undefined') return;
  if (!boundKeyHandler) {
    boundKeyHandler = handleDojoKeydown;
    window.addEventListener('keydown', boundKeyHandler);
  }
}

export function cleanupGrammarDojo() {
  abortAllGrammarAi();
  if (typeof window !== 'undefined' && boundKeyHandler) {
    window.removeEventListener('keydown', boundKeyHandler);
    boundKeyHandler = null;
  }
  if (dojoState.toastTimer) {
    clearTimeout(dojoState.toastTimer);
    dojoState.toastTimer = null;
  }
}

// ==================== DRILL & ACTION HANDLERS ====================

function submitDrillOption(displayIdx) {
  const session = dojoState.drill;
  if (!session || session.finished || session.answered) return;
  const q = session.questions[session.index];
  if (!q) return;

  const origIdx = session.optionOrder[displayIdx];
  const ansIdx = Number.isInteger(q.answer) ? q.answer : 0;
  const isCorrect = origIdx === ansIdx;

  session.answered = true;
  session.isCorrect = isCorrect;
  session.chosenOrigIdx = origIdx;
  session.results.push({ question: q, isCorrect });
  if (session.mode === 'mistakes' && isCorrect) {
    session.clearedCount += 1;
  }

  const tier = q.tier || dojoState.activeTier;
  grammarStore.recordAttempt({
    question: q,
    isCorrect,
    source: 'dojo',
    tier
  });
  notifyStateChange();
  renderCurrentDojo();
}

function submitDrillOrder() {
  const session = dojoState.drill;
  if (!session || session.finished || session.answered) return;
  const q = session.questions[session.index];
  if (!q || !Array.isArray(q.chunks)) return;
  if (session.selectedPoolIds.length < session.orderPool.length) return;

  const built = session.selectedPoolIds.map(idx => session.orderPool[idx]?.text ?? '').join(' ').trim();
  const expected = q.chunks.join(' ').trim();
  const isCorrect = built === expected;

  session.answered = true;
  session.isCorrect = isCorrect;
  session.results.push({ question: q, isCorrect });
  if (session.mode === 'mistakes' && isCorrect) {
    session.clearedCount += 1;
  }

  const tier = q.tier || dojoState.activeTier;
  grammarStore.recordAttempt({
    question: q,
    isCorrect,
    source: 'dojo',
    tier
  });
  notifyStateChange();
  renderCurrentDojo();
}

function advanceDrillQuestion() {
  const session = dojoState.drill;
  if (!session || session.finished) return;
  if (session.index + 1 >= session.questions.length) {
    session.finished = true;
  } else {
    session.index += 1;
    prepareCurrentDrillQuestion(session);
  }
  renderCurrentDojo();
}

function submitInlineRetryOption(displayIdx) {
  const retry = dojoState.inlineRetry;
  if (!retry || retry.answered) return;
  const q = retry.mistake;
  const origIdx = retry.optionOrder[displayIdx];
  const ansIdx = Number.isInteger(q.answer) ? q.answer : 0;
  const isCorrect = origIdx === ansIdx;

  retry.answered = true;
  retry.isCorrect = isCorrect;
  retry.chosenOrigIdx = origIdx;

  grammarStore.recordAttempt({
    question: q,
    isCorrect,
    source: 'dojo',
    tier: q.tier || dojoState.activeTier
  });
  notifyStateChange();

  if (isCorrect) {
    dojoState.inlineRetry = null;
    showToast('回答正确，已从实战语法错题本清零 ✓');
  }
  renderCurrentDojo();
}

function submitInlineRetryOrder() {
  const retry = dojoState.inlineRetry;
  if (!retry || retry.answered) return;
  const q = retry.mistake;
  if (!Array.isArray(q.chunks) || retry.selectedPoolIds.length < retry.orderPool.length) return;

  const built = retry.selectedPoolIds.map(idx => retry.orderPool[idx]?.text ?? '').join(' ').trim();
  const expected = q.chunks.join(' ').trim();
  const isCorrect = built === expected;

  retry.answered = true;
  retry.isCorrect = isCorrect;

  grammarStore.recordAttempt({
    question: q,
    isCorrect,
    source: 'dojo',
    tier: q.tier || dojoState.activeTier
  });
  notifyStateChange();

  if (isCorrect) {
    dojoState.inlineRetry = null;
    showToast('语序完全正确，已从实战语法错题本清零 ✓');
  }
  renderCurrentDojo();
}

function openTopicWorkspace(topicId, tab = 'learn') {
  const topic = getTopicById(topicId);
  if (!topic) return;
  dojoState.activeTier = topic.tier;
  dojoState.activeTopicId = topic.id;
  dojoState.viewMode = 'workspace';
  dojoState.workspaceTab = tab === 'drill' ? 'drill' : 'learn';
  dojoState.inlineRetry = null;
  dojoState.policyPanelOpen = false;

  if (dojoState.workspaceTab === 'drill') {
    grammarStore.markTopicStudied(topic.id);
    notifyStateChange();
    const qs = sortQuestionsForDrill(getQuestionsByTopic(topic.id));
    dojoState.drill = initDrillSession(qs, { mode: 'topic', topicId: topic.id, roundSeed: 1 });
  } else {
    dojoState.drill = null;
  }

  renderCurrentDojo();
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

function launchTopicBattle(topicId) {
  const topic = getTopicById(topicId);
  if (!topic) return;
  grammarStore.setBattlePolicy({ mode: 'topic', focusTopicId: topic.id });
  notifyStateChange();
  if (typeof dojoState.context?.onStartBattleWithFocus === 'function') {
    dojoState.context.onStartBattleWithFocus({
      mode: 'topic',
      focusTopicId: topic.id,
      tier: topic.tier
    });
  } else {
    showToast(`已锁定「${topic.title}」为下局语法特训专题`);
    renderCurrentDojo();
  }
}

function startMistakesBatchDrill() {
  const tierFilter = dojoState.mistakeTierFilter === 'current' ? dojoState.activeTier : 'all';
  const list = grammarStore.getMistakes(tierFilter);
  if (!list.length) return;
  dojoState.viewMode = 'mistake-drill';
  dojoState.inlineRetry = null;
  dojoState.drill = initDrillSession(list.slice(), { mode: 'mistakes', topicId: null, roundSeed: Date.now() % 997 });
  renderCurrentDojo();
}

function startAiVariantDrillSession({ questions, intro = '', topicId = null, tier = null } = {}) {
  const list = Array.isArray(questions) ? questions.filter(Boolean) : [];
  if (!list.length) return;

  const fallbackTier = normalizeTier(tier || list[0]?.tier || dojoState.activeTier);
  const resolvedTopic =
    (topicId ? getTopicById(topicId) : null) ||
    resolveTopicForQuestion(list[0], fallbackTier) ||
    getTopicsByTier(fallbackTier)[0] ||
    GRAMMAR_TOPICS[0] ||
    null;

  dojoState.activeTier = normalizeTier(resolvedTopic?.tier || fallbackTier);
  dojoState.activeTopicId = resolvedTopic ? resolvedTopic.id : null;
  dojoState.viewMode = resolvedTopic ? 'workspace' : 'mistake-drill';
  dojoState.workspaceTab = 'drill';
  dojoState.inlineRetry = null;
  dojoState.policyPanelOpen = false;

  if (resolvedTopic) {
    grammarStore.markTopicStudied(resolvedTopic.id);
    notifyStateChange();
  }

  dojoState.drill = initDrillSession(list, {
    mode: 'topic',
    topicId: resolvedTopic?.id || null,
    roundSeed: (Date.now() % 9973) + 1,
    isAiVariant: true,
    aiIntro: intro
  });

  showToast(`✦ 已装填 ${list.length} 道 AI 同考点变式题，键盘 1-4 即可作答`);
  renderCurrentDojo();
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

// ==================== HTML RENDERERS: HALL ====================

function renderPolicyQuickPanel(policy, activeTier) {
  const tierTopics = getTopicsByTier(activeTier);
  const lockedTopic = policy.focusTopicId ? getTopicById(policy.focusTopicId) : null;
  const tierSummary = grammarStore.getTierSummary(activeTier);

  return `
    <div class="v10-gr-policy-panel" role="region" aria-label="对战语法出题策略设置">
      <div class="v10-gr-policy-head">
        <div>
          <strong>对战语法出题策略</strong>
          <span>决定进入竞技场时，Boss 句法结界与语法奥义从哪个范围抽题</span>
        </div>
        <button type="button" class="v10-gr-btn v10-gr-btn-ghost v10-gr-btn-xs" data-gr-action="toggle-policy-panel">收起</button>
      </div>
      <div class="v10-gr-policy-modes" role="radiogroup" aria-label="出题模式">
        <button type="button" class="v10-gr-policy-pill ${policy.mode === 'all' ? 'is-active' : ''}" data-gr-action="set-policy-mode" data-mode="all">
          <span class="v10-gr-policy-pill-title">全阶混出</span>
          <span class="v10-gr-policy-pill-sub">覆盖当前阶梯全部 4 专题</span>
        </button>
        <button type="button" class="v10-gr-policy-pill ${policy.mode === 'studied' ? 'is-active' : ''}" data-gr-action="set-policy-mode" data-mode="studied">
          <span class="v10-gr-policy-pill-title">仅考已学（防超纲）</span>
          <span class="v10-gr-policy-pill-sub">仅考已预习专题（当前 ${tierSummary.studiedTopics}/4）</span>
        </button>
        <button type="button" class="v10-gr-policy-pill ${policy.mode === 'topic' ? 'is-active' : ''}" data-gr-action="set-policy-mode" data-mode="topic">
          <span class="v10-gr-policy-pill-title">锁定专题特训</span>
          <span class="v10-gr-policy-pill-sub">整局精准考单一薄弱专题</span>
        </button>
      </div>
      ${policy.mode === 'topic' ? `
        <div class="v10-gr-policy-topic-row">
          <span class="v10-gr-policy-topic-label">当前锁定专题：</span>
          <div class="v10-gr-policy-topic-chips">
            ${tierTopics.map(t => `
              <button type="button"
                class="v10-gr-mini-chip ${lockedTopic?.id === t.id ? 'is-active' : ''}"
                data-gr-action="set-policy-topic"
                data-topic-id="${escapeHtml(t.id)}">
                <span>${escapeHtml(t.index)}</span> ${escapeHtml(t.title)}
              </button>
            `).join('')}
          </div>
        </div>
      ` : ''}
      ${policy.mode === 'studied' && tierSummary.studiedTopics === 0 ? `
        <p class="v10-gr-policy-note is-amber">当前阶梯还没有已预习专题；直接开战将平稳回退到全阶抽题，建议先点下方任意专题 1 分钟精讲。</p>
      ` : ''}
    </div>
  `;
}

function renderTopicCard(topic, policy) {
  const prog = grammarStore.getTopicProgress(topic.id);
  const questions = getQuestionsByTopic(topic.id);
  const isLocked = policy.mode === 'topic' && policy.focusTopicId === topic.id;
  const isMastered = prog.masteryPct >= 80 && prog.attempts >= 3;

  let statusHtml = '<span class="v10-gr-status-pill is-pending">待预习</span>';
  if (isMastered) {
    statusHtml = `<span class="v10-gr-status-pill is-mastered">${SVG_ICONS.check} 已掌握</span>`;
  } else if (prog.studied) {
    statusHtml = `<span class="v10-gr-status-pill is-studied">${SVG_ICONS.check} 已预习</span>`;
  }

  const masteryText = prog.attempts > 0
    ? `掌握度 ${prog.masteryPct}% · 已练 ${prog.attempts} 题`
    : (prog.studied ? '已预习公式 · 尚未演练' : '尚未开始 · 建议先看 1 分钟精讲');

  const radioState = radioPlayer.getState();
  const radioTrackId = `gr-${topic.id}`;
  const isRadioPlaying =
    radioState.activeEngine === 'radio' &&
    radioState.activeTrackId === radioTrackId &&
    radioState.isPlaying;
  const isRadioListened = radioState.completedIds.has(radioTrackId);

  return `
    <article class="v10-gr-topic-card ${isLocked ? 'is-locked' : ''}" data-topic-id="${escapeHtml(topic.id)}">
      <div class="v10-gr-card-top">
        <div class="v10-gr-card-id-group">
          <span class="v10-gr-topic-num">${escapeHtml(topic.index)}</span>
          <span class="v10-gr-tag">${escapeHtml(topic.tag || '核心专题')}</span>
          ${isLocked ? '<span class="v10-gr-status-pill is-locked">对战锁定中</span>' : ''}
        </div>
        ${statusHtml}
      </div>

      <div class="v10-gr-card-head">
        <h3 class="v10-gr-card-title">${escapeHtml(topic.title)}</h3>
        <p class="v10-gr-card-sub">${escapeHtml(topic.subtitle)}</p>
      </div>

      <div class="v10-gr-formula-mini" title="核心结构公式">
        <span class="v10-gr-formula-mini-label">核心公式</span>
        <code class="v10-gr-formula-mini-code">${escapeHtml(topic.formula)}</code>
      </div>

      <div class="v10-gr-progress-block">
        <div class="v10-gr-progress-meta">
          <span class="v10-gr-progress-text">${escapeHtml(masteryText)}</span>
          <span class="v10-gr-progress-right">
            ${prog.mistakeCount > 0 ? `<em class="v10-gr-mistake-chip">${prog.mistakeCount} 错题</em>` : ''}
            <span class="v10-gr-qcount">共 ${questions.length} 题</span>
          </span>
        </div>
        <div class="v10-gr-bar-track">
          <div class="v10-gr-bar-fill ${isMastered ? 'is-mastered' : ''}" style="width: ${Math.max(0, Math.min(100, prog.masteryPct || 0))}%"></div>
        </div>
      </div>

      <div class="v10-gr-card-actions">
        <button type="button" class="v10-gr-btn v10-gr-btn-ink" data-gr-action="open-learn" data-topic-id="${escapeHtml(topic.id)}">
          ${SVG_ICONS.book} 精讲公式
        </button>
        <button type="button" class="v10-gr-btn v10-gr-btn-secondary" data-gr-action="open-drill" data-topic-id="${escapeHtml(topic.id)}">
          ${SVG_ICONS.target} 无压演练
        </button>
        <button type="button" class="lb-inpage-listen-btn ${isRadioPlaying ? 'is-playing' : ''} ${isRadioListened ? 'is-listened' : ''}" data-gr-action="listen-radio" data-track-id="${escapeHtml(radioTrackId)}" title="收听本专题语法秒杀音频微课">
          ${isRadioPlaying ? '⏸ 暂停微课' : '🎧 听微课'}
        </button>
        <button type="button" class="v10-gr-btn v10-gr-btn-accent-soft" data-gr-action="lock-battle" data-topic-id="${escapeHtml(topic.id)}">
          ${SVG_ICONS.sword} 锁定开战
        </button>
      </div>
    </article>
  `;
}

function renderInlineRetryBox(retry) {
  const q = retry.mistake;
  const kind = inferSkillKind(q);
  const hintText = q.quickHint || resolveQuickHintForQuestion(q, q.tier || dojoState.activeTier);
  const ansIdx = Number.isInteger(q.answer) ? q.answer : 0;
  const correctSentence = buildSentenceForQuestion(q);

  let bodyHtml = '';
  if (kind === 'order') {
    const selectedSet = new Set(retry.selectedPoolIds);
    const allPlaced = retry.selectedPoolIds.length === retry.orderPool.length && retry.orderPool.length > 0;
    bodyHtml = `
      <div class="v10-gr-inline-order">
        <p class="v10-gr-order-zh">${escapeHtml(q.zh || q.prompt || '请按正确英语语序排列下列词块：')}</p>
        <div class="v10-gr-order-tray ${retry.answered ? (retry.isCorrect ? 'is-correct' : 'is-wrong') : ''}">
          ${retry.selectedPoolIds.length === 0
            ? '<span class="v10-gr-order-placeholder">依次点击下方词块拼接完整句子…</span>'
            : retry.selectedPoolIds.map((poolIdx, pos) => `
                <button type="button" class="v10-gr-chunk is-placed" ${retry.answered ? 'disabled' : ''} data-gr-action="inline-order-remove" data-pos="${pos}">
                  ${escapeHtml(retry.orderPool[poolIdx]?.text || '')}
                </button>
              `).join('')}
        </div>
        <div class="v10-gr-order-pool">
          ${retry.orderPool.map((item, poolIdx) => `
            <button type="button" class="v10-gr-chunk ${selectedSet.has(poolIdx) ? 'is-used' : ''}"
              ${selectedSet.has(poolIdx) || retry.answered ? 'disabled' : ''}
              data-gr-action="inline-order-pick" data-pool-idx="${poolIdx}">
              ${escapeHtml(item.text)}
            </button>
          `).join('')}
        </div>
        ${!retry.answered ? `
          <div class="v10-gr-order-actions">
            <button type="button" class="v10-gr-btn v10-gr-btn-ghost v10-gr-btn-xs" data-gr-action="inline-order-reset" ${retry.selectedPoolIds.length === 0 ? 'disabled' : ''}>
              ${SVG_ICONS.rotate} 重置
            </button>
            <button type="button" class="v10-gr-btn v10-gr-btn-primary v10-gr-btn-xs" data-gr-action="inline-order-submit" ${allPlaced ? '' : 'disabled'}>
              提交校验
            </button>
          </div>
        ` : ''}
      </div>
    `;
  } else {
    const isLongOpts = (q.options || []).some(opt => String(opt || '').length > 26);
    bodyHtml = `
      <p class="v10-gr-inline-prompt">${kind === 'fill'
        ? formatPromptWithBlank(q.prompt, retry.answered ? q.options?.[ansIdx] : null, retry.isCorrect)
        : escapeHtml(q.prompt || '')}</p>
      <div class="v10-gr-options-grid ${isLongOpts ? 'is-single-col' : ''}">
        ${retry.optionOrder.map((origIdx, displayIdx) => {
          const text = q.options?.[origIdx] ?? '';
          let stateCls = '';
          if (retry.answered) {
            if (origIdx === ansIdx) stateCls = 'is-correct';
            else if (origIdx === retry.chosenOrigIdx) stateCls = 'is-wrong';
          }
          return `
            <button type="button" class="v10-gr-option-btn ${stateCls}" ${retry.answered ? 'disabled' : ''}
              data-gr-action="inline-option" data-display-idx="${displayIdx}">
              <kbd class="v10-gr-kbd">${displayIdx + 1}</kbd>
              <span class="v10-gr-option-text">${escapeHtml(text)}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
  }

  return `
    <div class="v10-gr-inline-retry">
      <div class="v10-gr-inline-retry-head">
        <span class="v10-gr-inline-retry-label">原地重练 · 答对即清零</span>
        <div class="v10-gr-inline-retry-tools">
          <button type="button" class="v10-gr-hint-toggle ${retry.showHint ? 'is-open' : ''}" data-gr-action="inline-toggle-hint">
            ${SVG_ICONS.bulb} 口诀
          </button>
          <button type="button" class="v10-gr-link-btn" data-gr-action="inline-close">收起</button>
        </div>
      </div>

      ${retry.showHint ? `
        <div class="v10-gr-hint-drawer is-compact">
          <strong>3 秒判题口诀：</strong>${escapeHtml(hintText)}
        </div>
      ` : ''}

      ${bodyHtml}

      ${retry.answered && !retry.isCorrect ? `
        <div class="v10-gr-feedback-box is-wrong">
          <div class="v10-gr-feedback-head">
            <strong>本次未答对 · 看看解析再试一次</strong>
            ${correctSentence ? `
              <button type="button" class="v10-gr-audio-btn" data-gr-action="speak" data-text="${escapeHtml(correctSentence)}">
                ${SVG_ICONS.volume} 朗读正句
              </button>
            ` : ''}
          </div>
          ${kind === 'order' ? `<p class="v10-gr-feedback-sentence">正确语序：<strong>${escapeHtml(correctSentence)}</strong></p>` : ''}
          <p class="v10-gr-feedback-exp">${escapeHtml(q.explanation || '请结合核心公式重新判断。')}</p>
          <div class="v10-gr-feedback-actions">
            <button type="button" class="v10-gr-btn v10-gr-btn-secondary v10-gr-btn-xs" data-gr-action="start-inline-retry" data-uid="${escapeHtml(retry.uid)}">
              ${SVG_ICONS.rotate} 再试一次
            </button>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

function renderMistakesPanel(activeTier) {
  const allMistakes = grammarStore.getMistakes('all');
  const tierMistakes = grammarStore.getMistakes(activeTier);
  const filtered = dojoState.mistakeTierFilter === 'current' ? tierMistakes : allMistakes;

  return `
    <section class="v10-gr-mistakes-section" aria-label="实战语法错题本">
      <div class="v10-gr-mistakes-bar">
        <div class="v10-gr-seg-inline" role="tablist">
          <button type="button" class="v10-gr-seg-btn ${dojoState.mistakeTierFilter === 'all' ? 'is-active' : ''}"
            data-gr-action="mistake-filter" data-filter="all">
            全部阶梯 <span class="v10-gr-count-pill">${allMistakes.length}</span>
          </button>
          <button type="button" class="v10-gr-seg-btn ${dojoState.mistakeTierFilter === 'current' ? 'is-active' : ''}"
            data-gr-action="mistake-filter" data-filter="current">
            当前阶梯 · ${escapeHtml(getTierDisplayLabel(activeTier))} <span class="v10-gr-count-pill">${tierMistakes.length}</span>
          </button>
        </div>

        ${filtered.length > 0 ? `
          <button type="button" class="v10-gr-btn v10-gr-btn-primary" data-gr-action="start-mistake-batch">
            ${SVG_ICONS.target} 一键开始错题清零专练 (${filtered.length} 题)
          </button>
        ` : ''}
      </div>

      ${filtered.length === 0 ? `
        <div class="v10-gr-empty-card">
          <div class="v10-gr-empty-icon">${SVG_ICONS.checkCircle}</div>
          <h3>${allMistakes.length === 0 ? '实战语法错题本已全部清零' : '当前阶梯暂无待清零错题'}</h3>
          <p>${allMistakes.length === 0
            ? '竞技场结界、语法奥义与道场演练中答错的语法题都会自动收录在此，答对一次即刻划除。'
            : `其他阶梯还有 ${allMistakes.length} 道待清零错题，可切换「全部阶梯」查看。`}</p>
          <div class="v10-gr-empty-actions">
            ${allMistakes.length > 0 ? `
              <button type="button" class="v10-gr-btn v10-gr-btn-primary" data-gr-action="mistake-filter" data-filter="all">查看全部错题 (${allMistakes.length})</button>
            ` : `
              <button type="button" class="v10-gr-btn v10-gr-btn-primary" data-gr-action="switch-hall-tab" data-tab="topics">浏览专题精讲 →</button>
              ${typeof dojoState.context?.onGoLobby === 'function'
                ? '<button type="button" class="v10-gr-btn v10-gr-btn-secondary" data-gr-action="go-lobby">返回备战大厅</button>'
                : ''}
            `}
          </div>
        </div>
      ` : `
        <div class="v10-gr-mistake-list">
          ${filtered.map(m => {
            const uid = getMistakeUid(m);
            const topic = resolveTopicForQuestion(m, m.tier || activeTier);
            const kind = inferSkillKind(m);
            const isRetrying = dojoState.inlineRetry && dojoState.inlineRetry.uid === uid;
            const previewPrompt = kind === 'order'
              ? (m.zh || (Array.isArray(m.chunks) ? m.chunks.join(' / ') : ''))
              : (m.prompt || '');

            return `
              <article class="v10-gr-mistake-card ${isRetrying ? 'is-expanded' : ''}" data-uid="${escapeHtml(uid)}">
                <div class="v10-gr-mistake-top">
                  <div class="v10-gr-mistake-badges">
                    <span class="v10-gr-tag">${escapeHtml(getTierDisplayLabel(m.tier || activeTier))}</span>
                    <span class="v10-gr-tag">${escapeHtml(SKILL_KIND_LABELS[kind] || '语法题')}</span>
                    <span class="v10-gr-tag is-source">${escapeHtml(getSourceLabel(m.lastSource))}</span>
                    ${m.point ? `<span class="v10-gr-point-text">${escapeHtml(m.point)}</span>` : ''}
                  </div>
                  <span class="v10-gr-wrong-badge">错 ${Math.max(1, Number(m.wrongCount) || 1)} 次</span>
                </div>

                <div class="v10-gr-mistake-body">
                  <p class="v10-gr-mistake-prompt">${escapeHtml(previewPrompt)}</p>
                  ${topic ? `<p class="v10-gr-mistake-topic-ref">归属专题：<strong>${escapeHtml(topic.index)} ${escapeHtml(topic.title)}</strong></p>` : ''}
                </div>

                <div class="v10-gr-mistake-actions">
                  ${topic ? `
                    <button type="button" class="v10-gr-btn v10-gr-btn-ghost v10-gr-btn-xs" data-gr-action="open-learn" data-topic-id="${escapeHtml(topic.id)}">
                      ${SVG_ICONS.book} 看对应公式精讲
                    </button>
                  ` : ''}
                  <button type="button" class="v10-gr-btn v10-gr-btn-accent-soft v10-gr-btn-xs"
                    data-grai-action="run-explain-mistake" data-uid="${escapeHtml(uid)}">
                    ${SVG_ICONS.sparkle} <span>AI 拆解错因</span>
                    <span class="v10-gr-ai-btn-cost is-soft" data-grai-rate-badge data-grai-est-base="${estimateMistakeExplainTok(m, topic, m.tier || activeTier)}">~${estimateMistakeExplainTok(m, topic, m.tier || activeTier)} tok · ${escapeHtml(getActiveModelCostTag())}</span>
                  </button>
                  <button type="button" class="v10-gr-btn v10-gr-btn-secondary v10-gr-btn-xs"
                    data-grai-action="run-variant"
                    data-slot-key="mistake:${escapeHtml(uid)}"
                    data-mistake-uid="${escapeHtml(uid)}"
                    data-topic-id="${escapeHtml(topic?.id || '')}"
                    data-tier="${escapeHtml(m.tier || activeTier)}">
                    ${SVG_ICONS.sparkle} <span>AI 3题变式加练</span>
                    <span class="v10-gr-ai-btn-cost is-muted" data-grai-rate-badge data-grai-est-base="${estimateVariantDrillTok(topic, m, m.tier || activeTier)}">~${estimateVariantDrillTok(topic, m, m.tier || activeTier)} tok · ${escapeHtml(getActiveModelCostTag())}</span>
                  </button>
                  <button type="button" class="v10-gr-btn ${isRetrying ? 'v10-gr-btn-secondary' : 'v10-gr-btn-primary'} v10-gr-btn-xs"
                    data-gr-action="${isRetrying ? 'inline-close' : 'start-inline-retry'}" data-uid="${escapeHtml(uid)}">
                    ${isRetrying ? '收起重练' : `${SVG_ICONS.target} 立即原地重练清零`}
                  </button>
                </div>

                <div data-grai-slot="explain-box" data-explain-key="mistake:${escapeHtml(uid)}">
                  ${renderMistakeExplainBox(`mistake:${uid}`)}
                </div>
                <div data-grai-slot="variant-status" data-slot-key="mistake:${escapeHtml(uid)}">
                  ${renderVariantStatusBox(`mistake:${uid}`)}
                </div>

                ${isRetrying ? renderInlineRetryBox(dojoState.inlineRetry) : ''}
              </article>
            `;
          }).join('')}
        </div>
      `}
    </section>
  `;
}

function renderHallView() {
  const ctx = dojoState.context || {};
  const currentTier = normalizeTier(ctx.currentTier);
  const activeTier = normalizeTier(dojoState.activeTier);
  const tierSummary = grammarStore.getTierSummary(activeTier);
  const globalSummary = grammarStore.getGlobalSummary();
  const policy = grammarStore.getBattlePolicy();
  const policyDesc = describePolicy(policy);
  const tierTopics = getTopicsByTier(activeTier);

  // Determine hero primary CTA
  const nextUnstudied = tierTopics.find(t => !grammarStore.isTopicStudied(t.id));
  const primaryTopic = nextUnstudied || tierTopics[0];
  const primaryAction = nextUnstudied ? 'open-learn' : 'open-drill';
  const primaryLabel = nextUnstudied
    ? `从「${nextUnstudied.index} ${nextUnstudied.title}」开始精讲`
    : `继续${getTierDisplayLabel(activeTier)}无压演练`;

  const studiedPct = tierSummary.totalTopics > 0
    ? Math.round((tierSummary.studiedTopics / tierSummary.totalTopics) * 100)
    : 0;
  const accuracyDisplay = globalSummary.totalAttempts > 0 ? `${globalSummary.accuracyPct}%` : '--';

  return `
    <div class="v10-gr-page">
      ${dojoState.toastMessage ? `<div class="v10-gr-toast" role="status">${SVG_ICONS.check} ${escapeHtml(dojoState.toastMessage)}</div>` : ''}

      <header class="v10-gr-header">
        <div class="v10-gr-header-copy">
          <div class="v10-eyebrow v10-gr-eyebrow">GRAMMAR DOJO · 先学后战 · 句法道场</div>
          <h1 class="v10-gr-title">语法精讲与无压演练</h1>
          <p class="v10-gr-lead">
            先花 1 分钟吃透高频句法公式与中式避坑，再在无倒计时环境刷透真题，最后锁定专题带入竞技场实战破防。
          </p>
        </div>

        <div class="v10-gr-header-actions">
          ${primaryTopic ? `
            <button type="button" class="v10-gr-btn v10-gr-btn-primary v10-gr-cta-main"
              data-gr-action="${primaryAction}" data-topic-id="${escapeHtml(primaryTopic.id)}">
              <span>${escapeHtml(primaryLabel)}</span> ${SVG_ICONS.arrowRight}
            </button>
          ` : ''}
          ${globalSummary.pendingMistakes > 0 && dojoState.hallTab !== 'mistakes' ? `
            <button type="button" class="v10-gr-btn v10-gr-btn-secondary" data-gr-action="switch-hall-tab" data-tab="mistakes">
              清零实战错题 (${globalSummary.pendingMistakes})
            </button>
          ` : ''}
        </div>
      </header>

      <!-- Stripe-Style 4-Column Hairline KPI Strip -->
      <section class="v10-gr-kpi-strip" aria-label="语法道场学习指标">
        <div class="v10-gr-kpi">
          <div class="v10-gr-kpi-head">
            <span class="v10-gr-kpi-label">已预习专题</span>
            <span class="v10-gr-dot ${tierSummary.studiedTopics >= tierSummary.totalTopics ? 'is-emerald' : 'is-accent'}"></span>
          </div>
          <div class="v10-gr-kpi-val-row">
            <span class="v10-gr-kpi-num">${tierSummary.studiedTopics}<small> / ${tierSummary.totalTopics}</small></span>
          </div>
          <div class="v10-gr-kpi-sub">全 4 阶总进度 ${globalSummary.studiedTopics} / ${globalSummary.totalTopics} 专题</div>
          <div class="v10-gr-kpi-bar"><div class="v10-gr-kpi-bar-fill" style="width:${studiedPct}%"></div></div>
        </div>

        <div class="v10-gr-kpi">
          <div class="v10-gr-kpi-head">
            <span class="v10-gr-kpi-label">演练正确率</span>
            <span class="v10-gr-dot ${globalSummary.totalAttempts === 0 ? 'is-muted' : (globalSummary.accuracyPct >= 80 ? 'is-emerald' : 'is-amber')}"></span>
          </div>
          <div class="v10-gr-kpi-val-row">
            <span class="v10-gr-kpi-num ${globalSummary.totalAttempts === 0 ? 'is-muted' : (globalSummary.accuracyPct >= 80 ? 'is-emerald' : '')}">${accuracyDisplay}</span>
          </div>
          <div class="v10-gr-kpi-sub">${globalSummary.totalAttempts > 0
            ? `累计作答 ${globalSummary.totalAttempts} 题 · 命中 ${globalSummary.totalCorrect} 题`
            : '无压演练与实战记录将汇总于此'}</div>
        </div>

        <button type="button" class="v10-gr-kpi v10-gr-kpi-interactive" data-gr-action="switch-hall-tab" data-tab="mistakes">
          <div class="v10-gr-kpi-head">
            <span class="v10-gr-kpi-label">实战待清零错题</span>
            <span class="v10-gr-dot ${globalSummary.pendingMistakes > 0 ? 'is-crimson' : 'is-emerald'}"></span>
          </div>
          <div class="v10-gr-kpi-val-row">
            <span class="v10-gr-kpi-num ${globalSummary.pendingMistakes > 0 ? 'is-crimson' : 'is-emerald'}">${globalSummary.pendingMistakes}</span>
            <span class="v10-gr-kpi-unit">题</span>
          </div>
          <div class="v10-gr-kpi-sub">${globalSummary.pendingMistakes > 0 ? '点击进入错题本，答对即划除 →' : '目前零错题，状态极佳'}</div>
        </button>

        <button type="button" class="v10-gr-kpi v10-gr-kpi-interactive" data-gr-action="toggle-policy-panel">
          <div class="v10-gr-kpi-head">
            <span class="v10-gr-kpi-label">当前对战出题策略</span>
            <span class="v10-gr-policy-edit">${SVG_ICONS.sliders} 调整</span>
          </div>
          <div class="v10-gr-kpi-val-row">
            <span class="v10-gr-kpi-policy ${policyDesc.tone}">${escapeHtml(policyDesc.short)}</span>
          </div>
          <div class="v10-gr-kpi-sub">${escapeHtml(policyDesc.detail)}</div>
        </button>
      </section>

      ${dojoState.policyPanelOpen ? renderPolicyQuickPanel(policy, activeTier) : ''}

      <!-- Monkeytype Single-Row Tier & View Toolbar -->
      <div class="v10-gr-toolbar">
        <div class="v10-gr-tier-pills" role="tablist" aria-label="语法难度阶梯">
          ${GRAMMAR_TIERS.map(t => {
            const isSelected = t.id === activeTier;
            const isCurrentBook = t.id === currentTier;
            return `
              <button type="button" role="tab" aria-selected="${isSelected ? 'true' : 'false'}"
                class="v10-gr-tier-btn ${isSelected ? 'is-active' : ''}"
                data-gr-action="select-tier" data-tier="${escapeHtml(t.id)}">
                ${isCurrentBook ? '<span class="v10-gr-current-dot" title="当前教材匹配阶梯"></span>' : ''}
                <span>${escapeHtml(getTierDisplayLabel(t.id))}</span>
                ${isCurrentBook ? '<em class="v10-gr-current-tag">当前教材</em>' : ''}
              </button>
            `;
          }).join('')}
        </div>

        <div class="v10-gr-view-seg" role="tablist" aria-label="道场视图切换">
          <button type="button" role="tab" aria-selected="${dojoState.hallTab === 'topics' ? 'true' : 'false'}"
            class="v10-gr-seg-btn ${dojoState.hallTab === 'topics' ? 'is-active' : ''}"
            data-gr-action="switch-hall-tab" data-tab="topics">
            专题体系
          </button>
          <button type="button" role="tab" aria-selected="${dojoState.hallTab === 'mistakes' ? 'true' : 'false'}"
            class="v10-gr-seg-btn ${dojoState.hallTab === 'mistakes' ? 'is-active' : ''}"
            data-gr-action="switch-hall-tab" data-tab="mistakes">
            实战错题本 <span class="v10-gr-count-pill ${globalSummary.pendingMistakes > 0 ? 'is-alert' : ''}">${globalSummary.pendingMistakes}</span>
          </button>
        </div>
      </div>

      ${dojoState.hallTab === 'mistakes'
        ? renderMistakesPanel(activeTier)
        : `
          <div class="v10-gr-tier-banner">
            <div class="v10-gr-tier-banner-info">
              <strong>${escapeHtml(getTierMeta(activeTier)?.label || getTierDisplayLabel(activeTier))}</strong>
              <span>${escapeHtml(getTierMeta(activeTier)?.desc || getTierMeta(activeTier)?.textbooksLabel || '')}</span>
            </div>
            ${ctx.currentTextbookName && activeTier === currentTier
              ? `<span class="v10-gr-book-match">已自动对齐教材：${escapeHtml(ctx.currentTextbookName)}</span>`
              : ''}
          </div>
          <section class="v10-gr-topic-grid" aria-label="语法核心专题列表">
            ${tierTopics.map(topic => renderTopicCard(topic, policy)).join('')}
          </section>
        `}
    </div>
  `;
}

// ==================== HTML RENDERERS: WORKSPACE (LEARN + DRILL) ====================

function renderLearnTab(topic) {
  const questions = getQuestionsByTopic(topic.id);
  const studied = grammarStore.isTopicStudied(topic.id);
  const signalWords = Array.isArray(topic.signalWords) ? topic.signalWords : [];
  const pitfalls = Array.isArray(topic.pitfalls) ? topic.pitfalls : [];
  const examples = Array.isArray(topic.examples) ? topic.examples : [];

  return `
    <div class="v10-gr-learn-stack">
      <!-- Card 1: Core Structure Formula & 3-Second Mnemonic -->
      <section class="v10-gr-card v10-gr-formula-card">
        <div class="v10-gr-card-sec-head">
          <span class="v10-gr-sec-num">01</span>
          <div>
            <h2>核心结构公式 & 3 秒判题口诀</h2>
            <p>${escapeHtml(topic.subtitle)}</p>
          </div>
        </div>

        <div class="v10-gr-formula-hero">
          <span class="v10-gr-formula-kicker">STRUCTURE FORMULA</span>
          <div class="v10-gr-formula-expr">${escapeHtml(topic.formula)}</div>
        </div>

        <div class="v10-gr-mnemonic-box">
          <div class="v10-gr-mnemonic-label">${SVG_ICONS.bulb} 3 秒判题口诀</div>
          <p class="v10-gr-mnemonic-text">${escapeHtml(topic.mnemonic)}</p>
        </div>

        ${signalWords.length > 0 ? `
          <div class="v10-gr-signals-row">
            <span class="v10-gr-signals-label">判题触发信号词</span>
            <div class="v10-gr-signals-chips">
              ${signalWords.map(w => `<span class="v10-gr-signal-chip">${escapeHtml(w)}</span>`).join('')}
            </div>
          </div>
        ` : ''}
      </section>

      <!-- Card 2: Chinglish Pitfalls (Wrong vs Right) -->
      <section class="v10-gr-card">
        <div class="v10-gr-card-sec-head">
          <span class="v10-gr-sec-num">02</span>
          <div>
            <h2>中式英语避坑对照</h2>
            <p>把最容易凭中文直觉踩雷的错句与地道表达并排对比，一眼记牢边界</p>
          </div>
        </div>

        <div class="v10-gr-pitfall-list">
          ${pitfalls.map(pf => `
            <div class="v10-gr-pitfall-item">
              <div class="v10-gr-pitfall-cols">
                <div class="v10-gr-pitfall-box is-wrong">
                  <div class="v10-gr-pitfall-badge is-wrong">${SVG_ICONS.xMark} 常见误区</div>
                  <p class="v10-gr-pitfall-sent">${escapeHtml(pf.wrong)}</p>
                </div>
                <div class="v10-gr-pitfall-box is-right">
                  <div class="v10-gr-pitfall-box-head">
                    <div class="v10-gr-pitfall-badge is-right">${SVG_ICONS.check} 地道规范</div>
                    <button type="button" class="v10-gr-audio-btn" data-gr-action="speak" data-text="${escapeHtml(pf.right)}" title="朗读地道表达">
                      ${SVG_ICONS.volume} 朗读
                    </button>
                  </div>
                  <p class="v10-gr-pitfall-sent">${escapeHtml(pf.right)}</p>
                </div>
              </div>
              <div class="v10-gr-pitfall-why">
                <strong>点破原因：</strong>${escapeHtml(pf.why)}
              </div>
            </div>
          `).join('')}
        </div>
      </section>

      <!-- Card 3: Authentic Examples Breakdown -->
      <section class="v10-gr-card">
        <div class="v10-gr-card-sec-head">
          <span class="v10-gr-sec-num">03</span>
          <div>
            <h2>真题例句拆解</h2>
            <p>留意高亮的核心句法结构，结合语境跟读培养语感</p>
          </div>
        </div>

        <div class="v10-gr-example-list">
          ${examples.map((ex, idx) => `
            <div class="v10-gr-example-row">
              <span class="v10-gr-example-idx">0${idx + 1}</span>
              <div class="v10-gr-example-copy">
                <p class="v10-gr-example-en">${highlightExampleSentence(ex.en, ex.highlight)}</p>
                <p class="v10-gr-example-zh">${escapeHtml(ex.zh)}</p>
              </div>
              <button type="button" class="v10-gr-audio-btn" data-gr-action="speak" data-text="${escapeHtml(ex.en)}" title="朗读例句">
                ${SVG_ICONS.volume} 听读
              </button>
            </div>
          `).join('')}
        </div>
      </section>

      <!-- Card 4: AI Sentence Coach, Persistent Notes & Variant Drill Entry -->
      <div data-grai-slot="sentence-coach" data-topic-id="${escapeHtml(topic.id)}">
        ${renderSentenceCoachPanel(topic)}
      </div>

      <!-- Bottom Conversion CTA -->
      <div class="v10-gr-learn-footer">
        <div class="v10-gr-learn-footer-note">
          ${studied
            ? `<span class="v10-gr-status-pill is-studied">${SVG_ICONS.check} 已标记为已预习</span>`
            : '<span>点击进入演练将自动把本专题标记为「已预习」，支持战前防超纲聚焦</span>'}
        </div>
        <button type="button" class="v10-gr-btn v10-gr-btn-primary v10-gr-cta-main"
          data-gr-action="finish-learn-to-drill" data-topic-id="${escapeHtml(topic.id)}">
          <span>已看懂规则，进入无计时演练 (${questions.length} 题)</span> ${SVG_ICONS.arrowRight}
        </button>
      </div>
    </div>
  `;
}

function renderDrillSummary(session, topic) {
  const total = session.results.length;
  const correct = session.results.filter(r => r.isCorrect).length;
  const acc = total > 0 ? Math.round((correct / total) * 100) : 100;

  if (session.mode === 'mistakes') {
    const remaining = grammarStore.getMistakes('all').length;
    return `
      <section class="v10-gr-summary-card">
        <div class="v10-gr-summary-badge is-emerald">${SVG_ICONS.check} 错题清零专练完成</div>
        <h2 class="v10-gr-summary-title">本轮清零 ${session.clearedCount} 道语法错题</h2>
        <p class="v10-gr-summary-lead">答对的题目已自动从实战语法错题本划除；未答对的题目仍保留在错题本中，随时可再练。</p>

        <div class="v10-gr-summary-kpis">
          <div class="v10-gr-summary-kpi">
            <span>本轮正确率</span>
            <strong>${acc}%</strong>
            <small>${correct} / ${total} 题</small>
          </div>
          <div class="v10-gr-summary-kpi">
            <span>成功清零</span>
            <strong class="is-emerald">${session.clearedCount}</strong>
            <small>道错题</small>
          </div>
          <div class="v10-gr-summary-kpi">
            <span>剩余待清零</span>
            <strong class="${remaining > 0 ? 'is-crimson' : 'is-emerald'}">${remaining}</strong>
            <small>全阶总计</small>
          </div>
        </div>

        <div class="v10-gr-summary-actions">
          <button type="button" class="v10-gr-btn v10-gr-btn-primary" data-gr-action="back-to-mistakes">
            返回实战错题本
          </button>
          <button type="button" class="v10-gr-btn v10-gr-btn-secondary" data-gr-action="back-to-hall">
            浏览全部语法专题
          </button>
        </div>
      </section>
    `;
  }

  const prog = topic ? grammarStore.getTopicProgress(topic.id) : { masteryPct: acc };
  const tierTopics = topic ? getTopicsByTier(topic.tier) : [];
  const curIdx = topic ? tierTopics.findIndex(t => t.id === topic.id) : -1;
  const nextTopic = curIdx >= 0 && curIdx + 1 < tierTopics.length ? tierTopics[curIdx + 1] : null;
  const summaryVariantSlotKey = `summary:${topic?.id || 'general'}`;
  const estVarTok = estimateVariantDrillTok(topic, null, topic?.tier || dojoState.activeTier);
  const costTag = getActiveModelCostTag();

  return `
    <section class="v10-gr-summary-card">
      <div class="v10-gr-summary-badge ${acc >= 80 ? 'is-emerald' : 'is-accent'}">
        ${session.isAiVariant ? `${SVG_ICONS.sparkle} AI 变式加练完工` : `${SVG_ICONS.check} 无压演练完工`}
      </div>
      <h2 class="v10-gr-summary-title">${escapeHtml(topic?.title || '专项演练')} · ${session.isAiVariant ? 'AI 变式加练成绩单' : '演练成绩单'}</h2>
      <p class="v10-gr-summary-lead">
        ${acc >= 80
          ? '句法规律已基本稳固！建议立刻锁定本专题进入竞技场实战，把规则练成肌肉记忆。'
          : '错题已自动收进实战语法错题本，可先回看精讲公式或再刷一轮，也可以带着口诀进竞技场强化。'}
      </p>

      <div class="v10-gr-summary-kpis">
        <div class="v10-gr-summary-kpi">
          <span>本轮正确率</span>
          <strong class="${acc >= 80 ? 'is-emerald' : ''}">${acc}%</strong>
          <small>${correct} / ${total} 题命中</small>
        </div>
        <div class="v10-gr-summary-kpi">
          <span>专题最新掌握度</span>
          <strong class="is-accent">${prog.masteryPct}%</strong>
          <small>累计练习 ${prog.attempts} 题</small>
        </div>
        <div class="v10-gr-summary-kpi">
          <span>本专题待清错题</span>
          <strong class="${prog.mistakeCount > 0 ? 'is-crimson' : 'is-emerald'}">${prog.mistakeCount}</strong>
          <small>${prog.mistakeCount > 0 ? '已收录至错题本' : '全部清零'}</small>
        </div>
      </div>

      <div class="v10-gr-summary-actions">
        <div class="v10-gr-summary-primary-row">
          ${topic ? `
            <button type="button" class="v10-gr-btn v10-gr-btn-primary v10-gr-cta-main" data-gr-action="lock-battle" data-topic-id="${escapeHtml(topic.id)}">
              ${SVG_ICONS.sword} 锁定本专题去竞技场实战 →
            </button>
          ` : ''}
          <button type="button" class="v10-gr-btn v10-gr-btn-accent-soft v10-gr-cta-main"
            data-grai-action="run-variant"
            data-slot-key="${escapeHtml(summaryVariantSlotKey)}"
            data-topic-id="${escapeHtml(topic?.id || '')}"
            data-tier="${escapeHtml(topic?.tier || dojoState.activeTier)}">
            ${SVG_ICONS.sparkle}
            <span>${session.isAiVariant ? '再生成 3 道 AI 同考点变式加练' : 'AI 生成 3 道同考点变式加练'}</span>
            <span class="v10-gr-ai-btn-cost is-soft" data-grai-rate-badge data-grai-est-base="${estVarTok}">~${estVarTok} tok · ${escapeHtml(costTag)}</span>
          </button>
        </div>
        <div class="v10-gr-summary-sub-actions">
          ${nextTopic ? `
            <button type="button" class="v10-gr-btn v10-gr-btn-secondary" data-gr-action="open-learn" data-topic-id="${escapeHtml(nextTopic.id)}">
              下一专题：${escapeHtml(nextTopic.index)} ${escapeHtml(nextTopic.title)} →
            </button>
          ` : ''}
          <button type="button" class="v10-gr-btn v10-gr-btn-ghost" data-gr-action="restart-drill">
            ${SVG_ICONS.rotate} ${session.isAiVariant ? '回到本专题标准题库' : '再刷一遍'}
          </button>
          <button type="button" class="v10-gr-btn v10-gr-btn-ghost" data-gr-action="back-to-hall">
            返回专题列表
          </button>
        </div>
      </div>

      <div class="v10-gr-summary-ai-slot" data-grai-slot="variant-status" data-slot-key="${escapeHtml(summaryVariantSlotKey)}">
        ${renderVariantStatusBox(summaryVariantSlotKey)}
      </div>
    </section>
  `;
}

function renderDrillRunner(session, topic) {
  if (!session || session.finished) {
    return renderDrillSummary(session || { results: [], mode: 'topic', clearedCount: 0 }, topic);
  }

  const q = session.questions[session.index];
  if (!q) return renderDrillSummary(session, topic);

  const kind = inferSkillKind(q);
  const resolvedTopic = topic || resolveTopicForQuestion(q, q.tier || dojoState.activeTier);
  const hintFormula = resolvedTopic?.formula || '';
  const hintMnemonic = q.quickHint || resolvedTopic?.mnemonic || resolveQuickHintForQuestion(q, q.tier || dojoState.activeTier);
  const ansIdx = Number.isInteger(q.answer) ? q.answer : 0;
  const fullSentence = buildSentenceForQuestion(q);
  const total = session.questions.length;
  const pct = Math.round(((session.index + (session.answered ? 1 : 0)) / Math.max(1, total)) * 100);
  const isLast = session.index + 1 >= total;
  const drillExplainKey = getDrillExplainKey(session, q);
  const matchedMistakeUid = session.answered && !session.isCorrect ? findStoredMistakeUidForQuestion(q) : '';
  const estExplainTok = session.answered && !session.isCorrect
    ? estimateMistakeExplainTok(q, resolvedTopic, q.tier || dojoState.activeTier)
    : 420;
  const costTag = getActiveModelCostTag();

  let questionBodyHtml = '';
  if (kind === 'order') {
    const selectedSet = new Set(session.selectedPoolIds);
    const allPlaced = session.selectedPoolIds.length === session.orderPool.length && session.orderPool.length > 0;
    questionBodyHtml = `
      <div class="v10-gr-order-stage">
        <div class="v10-gr-order-zh-card">
          <span class="v10-gr-order-zh-label">中文句意</span>
          <p class="v10-gr-order-zh">${escapeHtml(q.zh || q.prompt || '请按正确英语语序拼接词块：')}</p>
        </div>

        <div class="v10-gr-order-tray ${session.answered ? (session.isCorrect ? 'is-correct' : 'is-wrong') : ''}" aria-label="已拼接语序区">
          ${session.selectedPoolIds.length === 0
            ? '<span class="v10-gr-order-placeholder">依次点击下方词块完成造句（点击已选词块可撤销）</span>'
            : session.selectedPoolIds.map((poolIdx, pos) => `
                <button type="button" class="v10-gr-chunk is-placed" ${session.answered ? 'disabled' : ''}
                  data-gr-action="drill-order-remove" data-pos="${pos}">
                  ${escapeHtml(session.orderPool[poolIdx]?.text || '')}
                </button>
              `).join('')}
        </div>

        <div class="v10-gr-order-pool" aria-label="备选词块池">
          ${session.orderPool.map((item, poolIdx) => `
            <button type="button" class="v10-gr-chunk ${selectedSet.has(poolIdx) ? 'is-used' : ''}"
              ${selectedSet.has(poolIdx) || session.answered ? 'disabled' : ''}
              data-gr-action="drill-order-pick" data-pool-idx="${poolIdx}">
              ${escapeHtml(item.text)}
            </button>
          `).join('')}
        </div>

        ${!session.answered ? `
          <div class="v10-gr-order-actions">
            <button type="button" class="v10-gr-btn v10-gr-btn-ghost" data-gr-action="drill-order-undo" ${session.selectedPoolIds.length === 0 ? 'disabled' : ''}>
              ${SVG_ICONS.undo} 撤销一词
            </button>
            <button type="button" class="v10-gr-btn v10-gr-btn-ghost" data-gr-action="drill-order-reset" ${session.selectedPoolIds.length === 0 ? 'disabled' : ''}>
              ${SVG_ICONS.rotate} 清空重置
            </button>
            <button type="button" class="v10-gr-btn v10-gr-btn-primary" data-gr-action="drill-order-submit" ${allPlaced ? '' : 'disabled'}>
              提交校验 <kbd class="v10-gr-btn-kbd">Enter</kbd>
            </button>
          </div>
        ` : ''}
      </div>
    `;
  } else {
    const isLongOpts = (q.options || []).some(opt => String(opt || '').length > 26);
    questionBodyHtml = `
      <div class="v10-gr-prompt-box">
        <p class="v10-gr-prompt-text">${kind === 'fill'
          ? formatPromptWithBlank(q.prompt, session.answered ? q.options?.[ansIdx] : null, session.isCorrect)
          : escapeHtml(q.prompt || '')}</p>
      </div>

      <div class="v10-gr-options-grid ${isLongOpts ? 'is-single-col' : ''}">
        ${session.optionOrder.map((origIdx, displayIdx) => {
          const text = q.options?.[origIdx] ?? '';
          let stateCls = '';
          if (session.answered) {
            if (origIdx === ansIdx) stateCls = 'is-correct';
            else if (origIdx === session.chosenOrigIdx) stateCls = 'is-wrong';
          }
          return `
            <button type="button" class="v10-gr-option-btn ${stateCls}" ${session.answered ? 'disabled' : ''}
              data-gr-action="drill-option" data-display-idx="${displayIdx}">
              <kbd class="v10-gr-kbd">${displayIdx + 1}</kbd>
              <span class="v10-gr-option-text">${escapeHtml(text)}</span>
            </button>
          `;
        }).join('')}
      </div>
    `;
  }

  return `
    <section class="v10-gr-drill-card" aria-label="无计时语法演练">
      <div class="v10-gr-drill-top">
        <div class="v10-gr-drill-meta">
          <span class="v10-gr-drill-step">第 <strong>${session.index + 1}</strong> / ${total} 题</span>
          ${session.isAiVariant ? `<span class="v10-gr-ai-variant-badge">${SVG_ICONS.sparkle} AI 变式加练 · ${total} 题</span>` : ''}
          <span class="v10-gr-tag">${escapeHtml(SKILL_KIND_LABELS[kind] || '语法题')}</span>
          ${q.point ? `<span class="v10-gr-tag is-point">${escapeHtml(q.point)}</span>` : ''}
          <span class="v10-gr-calm-pill">无计时 · 零扣血</span>
        </div>
        <button type="button" class="v10-gr-hint-toggle ${session.showHint ? 'is-open' : ''}" data-gr-action="drill-toggle-hint" title="随时展开公式口诀 (快捷键 H)">
          ${SVG_ICONS.bulb} <span>公式口诀</span> <kbd class="v10-gr-kbd-sm">H</kbd>
        </button>
      </div>

      <div class="v10-gr-bar-track v10-gr-drill-track">
        <div class="v10-gr-bar-fill" style="width:${pct}%"></div>
      </div>

      ${session.isAiVariant && session.aiIntro ? `
        <div class="v10-gr-ai-variant-intro">${SVG_ICONS.sparkle} <span>${escapeHtml(session.aiIntro)}</span></div>
      ` : ''}

      ${session.showHint ? `
        <div class="v10-gr-hint-drawer" role="note">
          ${hintFormula ? `<div class="v10-gr-hint-formula"><span>核心公式</span><code>${escapeHtml(hintFormula)}</code></div>` : ''}
          <div class="v10-gr-hint-mnemonic"><strong>判题口诀：</strong>${escapeHtml(hintMnemonic)}</div>
        </div>
      ` : ''}

      ${questionBodyHtml}

      ${session.answered ? `
        <div class="v10-gr-feedback-box ${session.isCorrect ? 'is-correct' : 'is-wrong'}">
          <div class="v10-gr-feedback-head">
            <strong>
              ${session.isCorrect
                ? (session.mode === 'mistakes' ? '回答正确 · 已从实战错题本清零 ✓' : '回答正确 · 句法结构精准命中')
                : '答错了 · 已自动收录至实战语法错题本'}
            </strong>
            ${fullSentence ? `
              <button type="button" class="v10-gr-audio-btn" data-gr-action="speak" data-text="${escapeHtml(fullSentence)}">
                ${SVG_ICONS.volume} 朗读完整句
              </button>
            ` : ''}
          </div>
          ${kind === 'order' ? `<p class="v10-gr-feedback-sentence">标准句：<strong>${escapeHtml(fullSentence)}</strong></p>` : ''}
          <p class="v10-gr-feedback-exp">${escapeHtml(q.explanation || '')}</p>
          <div class="v10-gr-feedback-actions">
            ${!session.isCorrect ? `
              <button type="button" class="v10-gr-btn v10-gr-btn-accent-soft"
                data-grai-action="run-explain-drill"
                data-explain-key="${escapeHtml(drillExplainKey)}"
                data-topic-id="${escapeHtml(resolvedTopic?.id || '')}"
                data-mistake-uid="${escapeHtml(matchedMistakeUid)}">
                ${SVG_ICONS.sparkle} <span>AI 拆解错因</span>
                <span class="v10-gr-ai-btn-cost is-soft" data-grai-rate-badge data-grai-est-base="${estExplainTok}">~${estExplainTok} tok · ${escapeHtml(costTag)}</span>
              </button>
            ` : ''}
            <button type="button" class="v10-gr-btn v10-gr-btn-primary" data-gr-action="drill-next">
              <span>${isLast ? '查看演练成绩单' : '下一题'}</span> <kbd class="v10-gr-btn-kbd">Enter</kbd>
            </button>
          </div>
          ${!session.isCorrect ? `
            <div data-grai-slot="explain-box" data-explain-key="${escapeHtml(drillExplainKey)}">
              ${renderMistakeExplainBox(drillExplainKey)}
            </div>
          ` : ''}
        </div>
      ` : `
        <div class="v10-gr-drill-foot-hint">
          ${kind === 'order'
            ? '点击词块按语序拼接 · 全部排完按 Enter 提交 · 拿不准可随时按 H 看公式口诀'
            : '键盘按 1–4 快速选答 · 按 H 随时展开公式口诀，零压力学透再选'}
        </div>
      `}
    </section>
  `;
}

function renderWorkspaceView() {
  const topic = getTopicById(dojoState.activeTopicId);
  if (!topic) {
    dojoState.viewMode = 'hall';
    return renderHallView();
  }

  const tierMeta = getTierMeta(topic.tier);

  return `
    <div class="v10-gr-page v10-gr-workspace-page">
      ${dojoState.toastMessage ? `<div class="v10-gr-toast" role="status">${SVG_ICONS.check} ${escapeHtml(dojoState.toastMessage)}</div>` : ''}

      <header class="v10-gr-ws-bar">
        <div class="v10-gr-ws-left">
          <button type="button" class="v10-gr-btn v10-gr-btn-ghost v10-gr-btn-xs" data-gr-action="back-to-hall">
            ${SVG_ICONS.arrowLeft} 返回专题列表
          </button>
          <div class="v10-gr-ws-crumb">
            <span class="v10-gr-tag">${escapeHtml(getTierDisplayLabel(topic.tier))}</span>
            <strong class="v10-gr-ws-title">${escapeHtml(topic.index)} ${escapeHtml(topic.title)}</strong>
          </div>
        </div>

        <div class="v10-gr-ws-tabs" role="tablist" aria-label="学习与演练切换">
          <button type="button" role="tab" aria-selected="${dojoState.workspaceTab === 'learn' ? 'true' : 'false'}"
            class="v10-gr-seg-btn ${dojoState.workspaceTab === 'learn' ? 'is-active' : ''}"
            data-gr-action="ws-tab" data-tab="learn">
            01 精讲学习
          </button>
          <button type="button" role="tab" aria-selected="${dojoState.workspaceTab === 'drill' ? 'true' : 'false'}"
            class="v10-gr-seg-btn ${dojoState.workspaceTab === 'drill' ? 'is-active' : ''}"
            data-gr-action="ws-tab" data-tab="drill">
            02 无压演练
          </button>
        </div>

        <div class="v10-gr-ws-right">
          <button type="button" class="lb-inpage-listen-btn"
            data-gr-action="listen-radio" data-track-id="gr-${escapeHtml(topic.id)}"
            title="收听本专题语法秒杀音频微课（锁屏/蓝牙可播）">
            🎧 听微课
          </button>
          <button type="button" class="v10-gr-btn v10-gr-btn-accent-soft v10-gr-btn-xs"
            data-gr-action="lock-battle" data-topic-id="${escapeHtml(topic.id)}"
            title="锁定 ${escapeHtml(tierMeta?.shortLabel || topic.tier)}·${escapeHtml(topic.title)} 直接开战">
            ${SVG_ICONS.sword} 带本专题去开战 →
          </button>
        </div>
      </header>

      ${dojoState.workspaceTab === 'drill'
        ? renderDrillRunner(dojoState.drill, topic)
        : renderLearnTab(topic)}
    </div>
  `;
}

function renderMistakeDrillView() {
  return `
    <div class="v10-gr-page v10-gr-workspace-page">
      ${dojoState.toastMessage ? `<div class="v10-gr-toast" role="status">${SVG_ICONS.check} ${escapeHtml(dojoState.toastMessage)}</div>` : ''}

      <header class="v10-gr-ws-bar">
        <div class="v10-gr-ws-left">
          <button type="button" class="v10-gr-btn v10-gr-btn-ghost v10-gr-btn-xs" data-gr-action="back-to-mistakes">
            ${SVG_ICONS.arrowLeft} 返回错题本
          </button>
          <div class="v10-gr-ws-crumb">
            <span class="v10-gr-status-pill is-crimson">错题清零专练</span>
            <strong class="v10-gr-ws-title">无压重练 · 答对即划除</strong>
          </div>
        </div>
      </header>

      ${renderDrillRunner(dojoState.drill, null)}
    </div>
  `;
}

function renderCurrentDojo() {
  const container = dojoState.container;
  if (!container) return;

  if (dojoState.viewMode === 'workspace') {
    container.innerHTML = renderWorkspaceView();
  } else if (dojoState.viewMode === 'mistake-drill') {
    container.innerHTML = renderMistakeDrillView();
  } else {
    container.innerHTML = renderHallView();
  }
}

// ==================== EVENT DELEGATION FOR DOJO ====================

function handleDojoClick(e) {
  const target = e.target.closest('[data-gr-action]');
  if (!target || !dojoState.container?.contains(target)) return;
  if (target.disabled) return;

  const action = target.dataset.grAction;
  switch (action) {
    case 'select-tier': {
      const tier = normalizeTier(target.dataset.tier);
      dojoState.activeTier = tier;
      dojoState.inlineRetry = null;
      renderCurrentDojo();
      break;
    }
    case 'switch-hall-tab': {
      const tab = target.dataset.tab === 'mistakes' ? 'mistakes' : 'topics';
      dojoState.viewMode = 'hall';
      dojoState.hallTab = tab;
      dojoState.inlineRetry = null;
      renderCurrentDojo();
      break;
    }
    case 'toggle-policy-panel': {
      dojoState.policyPanelOpen = !dojoState.policyPanelOpen;
      renderCurrentDojo();
      break;
    }
    case 'set-policy-mode': {
      const mode = target.dataset.mode || 'all';
      const cur = grammarStore.getBattlePolicy();
      let focusTopicId = cur.focusTopicId;
      if (mode === 'topic' && (!focusTopicId || !getTopicById(focusTopicId))) {
        focusTopicId = getTopicsByTier(dojoState.activeTier)[0]?.id || null;
      }
      grammarStore.setBattlePolicy({ mode, focusTopicId });
      notifyStateChange();
      renderCurrentDojo();
      break;
    }
    case 'set-policy-topic': {
      const topicId = target.dataset.topicId;
      if (getTopicById(topicId)) {
        grammarStore.setBattlePolicy({ mode: 'topic', focusTopicId: topicId });
        notifyStateChange();
        renderCurrentDojo();
      }
      break;
    }
    case 'open-learn': {
      openTopicWorkspace(target.dataset.topicId, 'learn');
      break;
    }
    case 'open-drill': {
      openTopicWorkspace(target.dataset.topicId, 'drill');
      break;
    }
    case 'finish-learn-to-drill': {
      const topicId = target.dataset.topicId || dojoState.activeTopicId;
      if (topicId) {
        grammarStore.markTopicStudied(topicId);
        notifyStateChange();
        openTopicWorkspace(topicId, 'drill');
      }
      break;
    }
    case 'ws-tab': {
      const tab = target.dataset.tab === 'drill' ? 'drill' : 'learn';
      if (dojoState.activeTopicId) {
        openTopicWorkspace(dojoState.activeTopicId, tab);
      }
      break;
    }
    case 'back-to-hall': {
      dojoState.viewMode = 'hall';
      dojoState.hallTab = 'topics';
      dojoState.drill = null;
      dojoState.inlineRetry = null;
      renderCurrentDojo();
      break;
    }
    case 'back-to-mistakes': {
      dojoState.viewMode = 'hall';
      dojoState.hallTab = 'mistakes';
      dojoState.drill = null;
      dojoState.inlineRetry = null;
      renderCurrentDojo();
      break;
    }
    case 'listen-radio': {
      const tid = target.dataset.trackId;
      if (tid) {
        radioPlayer.toggleTrack(tid, { channel: 'grammar' });
        renderCurrentDojo();
      }
      break;
    }
    case 'lock-battle': {
      launchTopicBattle(target.dataset.topicId || dojoState.activeTopicId);
      break;
    }
    case 'go-lobby': {
      dojoState.context?.onGoLobby?.();
      break;
    }
    case 'speak': {
      speakEnglish(target.dataset.text || '', dojoState.context?.onSpeak);
      break;
    }
    case 'drill-toggle-hint': {
      if (dojoState.drill) {
        dojoState.drill.showHint = !dojoState.drill.showHint;
        renderCurrentDojo();
      }
      break;
    }
    case 'drill-option': {
      const displayIdx = Number(target.dataset.displayIdx);
      if (Number.isInteger(displayIdx)) submitDrillOption(displayIdx);
      break;
    }
    case 'drill-order-pick': {
      const poolIdx = Number(target.dataset.poolIdx);
      const session = dojoState.drill;
      if (session && !session.answered && Number.isInteger(poolIdx) && !session.selectedPoolIds.includes(poolIdx)) {
        session.selectedPoolIds.push(poolIdx);
        renderCurrentDojo();
      }
      break;
    }
    case 'drill-order-remove': {
      const pos = Number(target.dataset.pos);
      const session = dojoState.drill;
      if (session && !session.answered && Number.isInteger(pos) && pos >= 0 && pos < session.selectedPoolIds.length) {
        session.selectedPoolIds.splice(pos, 1);
        renderCurrentDojo();
      }
      break;
    }
    case 'drill-order-undo': {
      const session = dojoState.drill;
      if (session && !session.answered && session.selectedPoolIds.length > 0) {
        session.selectedPoolIds.pop();
        renderCurrentDojo();
      }
      break;
    }
    case 'drill-order-reset': {
      const session = dojoState.drill;
      if (session && !session.answered) {
        session.selectedPoolIds = [];
        renderCurrentDojo();
      }
      break;
    }
    case 'drill-order-submit': {
      submitDrillOrder();
      break;
    }
    case 'drill-next': {
      advanceDrillQuestion();
      break;
    }
    case 'restart-drill': {
      if (dojoState.activeTopicId) {
        const qs = sortQuestionsForDrill(getQuestionsByTopic(dojoState.activeTopicId));
        const nextSeed = (dojoState.drill?.roundSeed || 1) + 1;
        dojoState.drill = initDrillSession(qs, { mode: 'topic', topicId: dojoState.activeTopicId, roundSeed: nextSeed });
        renderCurrentDojo();
      }
      break;
    }
    case 'mistake-filter': {
      dojoState.mistakeTierFilter = target.dataset.filter === 'current' ? 'current' : 'all';
      dojoState.inlineRetry = null;
      renderCurrentDojo();
      break;
    }
    case 'start-mistake-batch': {
      startMistakesBatchDrill();
      break;
    }
    case 'start-inline-retry': {
      const uid = target.dataset.uid;
      const all = grammarStore.getMistakes('all');
      const found = all.find(m => getMistakeUid(m) === uid);
      if (found) {
        dojoState.inlineRetry = initInlineRetry(found);
        renderCurrentDojo();
      }
      break;
    }
    case 'inline-close': {
      dojoState.inlineRetry = null;
      renderCurrentDojo();
      break;
    }
    case 'inline-toggle-hint': {
      if (dojoState.inlineRetry) {
        dojoState.inlineRetry.showHint = !dojoState.inlineRetry.showHint;
        renderCurrentDojo();
      }
      break;
    }
    case 'inline-option': {
      const displayIdx = Number(target.dataset.displayIdx);
      if (Number.isInteger(displayIdx)) submitInlineRetryOption(displayIdx);
      break;
    }
    case 'inline-order-pick': {
      const poolIdx = Number(target.dataset.poolIdx);
      const retry = dojoState.inlineRetry;
      if (retry && !retry.answered && Number.isInteger(poolIdx) && !retry.selectedPoolIds.includes(poolIdx)) {
        retry.selectedPoolIds.push(poolIdx);
        renderCurrentDojo();
      }
      break;
    }
    case 'inline-order-remove': {
      const pos = Number(target.dataset.pos);
      const retry = dojoState.inlineRetry;
      if (retry && !retry.answered && Number.isInteger(pos) && pos >= 0 && pos < retry.selectedPoolIds.length) {
        retry.selectedPoolIds.splice(pos, 1);
        renderCurrentDojo();
      }
      break;
    }
    case 'inline-order-reset': {
      if (dojoState.inlineRetry && !dojoState.inlineRetry.answered) {
        dojoState.inlineRetry.selectedPoolIds = [];
        renderCurrentDojo();
      }
      break;
    }
    case 'inline-order-submit': {
      submitInlineRetryOrder();
      break;
    }
    default:
      break;
  }
}

// ==================== PUBLIC EXPORT 1: renderGrammarDojo ====================

export function renderGrammarDojo(containerEl, context = {}) {
  if (!containerEl) return;

  // Bind delegated click listener once per container element
  if (!containerListeners.has(containerEl)) {
    containerEl.addEventListener('click', handleDojoClick);
    containerListeners.set(containerEl, true);
  }

  dojoState.container = containerEl;
  dojoState.context = context || {};
  dojoState.inlineRetry = null;
  dojoState.policyPanelOpen = false;

  configureGrammarAiHost({
    getContainer: () => dojoState.container,
    getContext: () => dojoState.context || {},
    onNotify: (msg) => showToast(msg),
    onStartVariantDrill: (payload) => startAiVariantDrillSession(payload),
    getTopicById: (id) => getTopicById(id),
    resolveTopicForQuestion: (q, tier) => resolveTopicForQuestion(q, tier),
    getMistakeByUid: (uid) => {
      const all = grammarStore.getMistakes('all');
      return all.find((m) => getMistakeUid(m) === uid || m.id === uid || m.key === uid) || null;
    },
    getDrillQuestionByKey: (key) => {
      const session = dojoState.drill;
      if (!session || !Array.isArray(session.questions)) return null;
      const cur = session.questions[session.index];
      if (cur && getDrillExplainKey(session, cur) === key) return cur;
      for (let i = 0; i < session.questions.length; i += 1) {
        const q = session.questions[i];
        const candidateKey = `drill:${session.roundSeed}:${i}:${q?.id || q?.key || q?.point || ''}`;
        if (candidateKey === key) return q;
      }
      return null;
    },
    getActiveTier: () => dojoState.activeTier
  });
  bindGrammarAiContainer(containerEl);

  const fallbackTier = normalizeTier(context.currentTier);
  const initialTab = context.initialTab || 'topics';
  const initialTopic = context.initialTopicId ? getTopicById(context.initialTopicId) : null;

  if (initialTopic && (initialTab === 'learn' || initialTab === 'drill')) {
    dojoState.activeTier = initialTopic.tier;
    dojoState.activeTopicId = initialTopic.id;
    dojoState.viewMode = 'workspace';
    dojoState.workspaceTab = initialTab;
    if (initialTab === 'drill') {
      grammarStore.markTopicStudied(initialTopic.id);
      notifyStateChange();
      const qs = sortQuestionsForDrill(getQuestionsByTopic(initialTopic.id));
      dojoState.drill = initDrillSession(qs, { mode: 'topic', topicId: initialTopic.id, roundSeed: 1 });
    } else {
      dojoState.drill = null;
    }
  } else if (initialTab === 'learn' || initialTab === 'drill') {
    const first = getTopicsByTier(fallbackTier)[0] || GRAMMAR_TOPICS[0];
    dojoState.activeTier = first ? first.tier : fallbackTier;
    dojoState.activeTopicId = first ? first.id : null;
    dojoState.viewMode = first ? 'workspace' : 'hall';
    dojoState.workspaceTab = initialTab;
    if (first && initialTab === 'drill') {
      grammarStore.markTopicStudied(first.id);
      notifyStateChange();
      dojoState.drill = initDrillSession(sortQuestionsForDrill(getQuestionsByTopic(first.id)), {
        mode: 'topic',
        topicId: first.id,
        roundSeed: 1
      });
    } else {
      dojoState.drill = null;
    }
  } else if (initialTab === 'mistakes') {
    dojoState.activeTier = fallbackTier;
    dojoState.viewMode = 'hall';
    dojoState.hallTab = 'mistakes';
    dojoState.drill = null;
  } else {
    dojoState.activeTier = fallbackTier;
    dojoState.viewMode = 'hall';
    dojoState.hallTab = 'topics';
    dojoState.drill = null;
  }

  ensureKeyListener();
  renderCurrentDojo();
}

// ==================== PUBLIC EXPORT 1B: resumeGrammarAiTask ====================

export function resumeGrammarAiTask(task) {
  if (!task || typeof task !== 'object') return false;
  if (!dojoState.container) return false;

  const action = String(task.action || '').trim();
  if (task.tier && getTierMeta(task.tier)) {
    dojoState.activeTier = normalizeTier(task.tier);
  }
  const isConnected = Boolean(getAuthState()?.connected);
  const shouldAutoRun = Boolean(task.autoRun) && isConnected;

  if (action === 'sentence') {
    const topic =
      (task.topicId ? getTopicById(task.topicId) : null) ||
      getTopicsByTier(dojoState.activeTier)[0] ||
      GRAMMAR_TOPICS[0];
    if (!topic) return false;

    if (typeof task.sentence === 'string') {
      setSentenceDraftForTopic(topic.id, task.sentence);
    }
    openTopicWorkspace(topic.id, 'learn');
    if (shouldAutoRun && String(task.sentence || '').trim()) {
      triggerSentenceCoach(topic.id);
    }
    return true;
  }

  if (action === 'explain') {
    const allMistakes = grammarStore.getMistakes('all');
    const uid = String(task.mistakeUid || '').trim();
    const matched = uid
      ? allMistakes.find((m) => getMistakeUid(m) === uid || m.id === uid || m.key === uid)
      : null;

    dojoState.viewMode = 'hall';
    dojoState.hallTab = 'mistakes';
    dojoState.mistakeTierFilter = 'all';
    dojoState.inlineRetry = null;
    renderCurrentDojo();

    if (matched && shouldAutoRun) {
      const resolvedUid = getMistakeUid(matched);
      const topic = resolveTopicForQuestion(matched, matched.tier || dojoState.activeTier);
      triggerMistakeExplain({
        explainKey: `mistake:${resolvedUid}`,
        question: matched,
        topic,
        tier: matched.tier || topic?.tier || dojoState.activeTier,
        mistakeUid: resolvedUid
      });
      return true;
    }
    return Boolean(matched);
  }

  if (action === 'variant') {
    const uid = String(task.mistakeUid || '').trim();
    const matchedMistake = uid
      ? grammarStore.getMistakes('all').find((m) => getMistakeUid(m) === uid || m.id === uid || m.key === uid)
      : null;

    if (matchedMistake) {
      const resolvedUid = getMistakeUid(matchedMistake);
      const topic = resolveTopicForQuestion(matchedMistake, matchedMistake.tier || dojoState.activeTier);
      dojoState.viewMode = 'hall';
      dojoState.hallTab = 'mistakes';
      dojoState.mistakeTierFilter = 'all';
      dojoState.inlineRetry = null;
      renderCurrentDojo();

      if (shouldAutoRun) {
        triggerVariantDrill({
          slotKey: `mistake:${resolvedUid}`,
          topic,
          mistakeQuestion: matchedMistake,
          mistakeUid: resolvedUid,
          tier: matchedMistake.tier || topic?.tier || dojoState.activeTier
        });
      }
      return true;
    }

    const topic =
      (task.topicId ? getTopicById(task.topicId) : null) ||
      getTopicsByTier(dojoState.activeTier)[0] ||
      GRAMMAR_TOPICS[0];
    if (!topic) return false;

    openTopicWorkspace(topic.id, 'learn');
    if (shouldAutoRun) {
      triggerVariantDrill({
        slotKey: `learn:${topic.id}`,
        topic,
        tier: topic.tier
      });
    }
    return true;
  }

  return false;
}

// ==================== PUBLIC EXPORT 2: renderBattleGrammarPreview ====================

const previewBindings = new WeakMap();

export function renderBattleGrammarPreview(containerEl, context = {}) {
  if (!containerEl) return;

  const tier = normalizeTier(context.currentTier);
  const tierTopics = getTopicsByTier(tier);
  const tierSummary = grammarStore.getTierSummary(tier);
  const policy = grammarStore.getBattlePolicy();
  const lockedTopic = policy.focusTopicId ? getTopicById(policy.focusTopicId) : null;

  const renderCard = () => {
    const curPolicy = grammarStore.getBattlePolicy();
    const curLocked = curPolicy.focusTopicId ? getTopicById(curPolicy.focusTopicId) : null;
    const curSummary = grammarStore.getTierSummary(tier);

    containerEl.innerHTML = `
      <div class="v11-gp-card">
        <div class="v11-gp-head">
          <div class="v11-gp-title-wrap">
            <span class="v11-gp-dot"></span>
            <h4 class="v11-gp-title">本局语法预告 · ${escapeHtml(getTierDisplayLabel(tier))}</h4>
          </div>
          <button type="button" class="v11-gp-link" data-gp-action="open-dojo">
            打开语法道场 →
          </button>
        </div>

        <p class="v11-gp-sub">
          点击任意专题可先看 1 分钟公式精讲；已预习 <strong>${curSummary.studiedTopics}/${curSummary.totalTopics}</strong> 节
        </p>

        <div class="v11-gp-topics">
          ${tierTopics.map(topic => {
            const studied = grammarStore.isTopicStudied(topic.id);
            const isLocked = curPolicy.mode === 'topic' && curLocked?.id === topic.id;
            return `
              <button type="button"
                class="v11-gp-topic-pill ${studied ? 'is-studied' : ''} ${isLocked ? 'is-locked' : ''}"
                data-gp-action="open-topic"
                data-topic-id="${escapeHtml(topic.id)}"
                title="点击进入「${escapeHtml(topic.title)}」精讲学习">
                <span class="v11-gp-topic-state" aria-hidden="true">${studied ? '✓' : topic.index}</span>
                <span class="v11-gp-topic-name">${escapeHtml(topic.title)}</span>
              </button>
            `;
          }).join('')}
        </div>

        <div class="v11-gp-policy-block">
          <span class="v11-gp-policy-label">对战抽题策略</span>
          <div class="v11-gp-policy-seg" role="radiogroup" aria-label="对战语法抽题策略">
            <button type="button" class="v11-gp-seg-btn ${curPolicy.mode === 'all' ? 'is-active' : ''}"
              data-gp-action="set-mode" data-mode="all">全阶混出</button>
            <button type="button" class="v11-gp-seg-btn ${curPolicy.mode === 'studied' ? 'is-active' : ''}"
              data-gp-action="set-mode" data-mode="studied">仅考已学</button>
            <button type="button" class="v11-gp-seg-btn ${curPolicy.mode === 'topic' ? 'is-active' : ''}"
              data-gp-action="set-mode" data-mode="topic">锁定专题</button>
          </div>

          ${curPolicy.mode === 'studied' && curSummary.studiedTopics === 0 ? `
            <p class="v11-gp-hint is-amber">本阶暂未预习专题，开战将先按全阶抽题；点上方胶囊 1 分钟即可防超纲。</p>
          ` : ''}

          ${curPolicy.mode === 'studied' && curSummary.studiedTopics > 0 ? `
            <p class="v11-gp-hint is-emerald">防超纲已生效：本局仅考已预习的 ${curSummary.studiedTopics} 个专题。</p>
          ` : ''}

          ${curPolicy.mode === 'topic' ? `
            <div class="v11-gp-lock-row">
              <label class="v11-gp-lock-label" for="v11-gp-topic-select">特训锁定</label>
              <select id="v11-gp-topic-select" class="v11-gp-select" data-gp-action="select-topic">
                ${GRAMMAR_TIERS.map(tMeta => {
                  const list = getTopicsByTier(tMeta.id);
                  return `
                    <optgroup label="${escapeHtml(getTierDisplayLabel(tMeta.id))}${tMeta.id === tier ? '（当前教材）' : ''}">
                      ${list.map(t => `
                        <option value="${escapeHtml(t.id)}" ${curLocked?.id === t.id ? 'selected' : ''}>
                          ${escapeHtml(t.index)} ${escapeHtml(t.title)}
                        </option>
                      `).join('')}
                    </optgroup>
                  `;
                }).join('')}
              </select>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  };

  // Store latest context & re-renderer so delegated listeners stay single-bound and fresh
  const state = { context, tier, renderCard };
  const existing = previewBindings.get(containerEl);
  if (existing) {
    existing.context = context;
    existing.tier = tier;
    existing.renderCard = renderCard;
  } else {
    const onClick = (e) => {
      const btn = e.target.closest('[data-gp-action]');
      if (!btn || !containerEl.contains(btn)) return;
      const latest = previewBindings.get(containerEl);
      if (!latest) return;

      const action = btn.dataset.gpAction;
      if (action === 'open-dojo') {
        latest.context?.onOpenDojoTopic?.(null, 'topics');
        return;
      }
      if (action === 'open-topic') {
        latest.context?.onOpenDojoTopic?.(btn.dataset.topicId, 'learn');
        return;
      }
      if (action === 'set-mode') {
        const mode = btn.dataset.mode || 'all';
        const cur = grammarStore.getBattlePolicy();
        let focusTopicId = cur.focusTopicId;
        if (mode === 'topic' && (!focusTopicId || !getTopicById(focusTopicId))) {
          focusTopicId = getTopicsByTier(latest.tier)[0]?.id || GRAMMAR_TOPICS[0]?.id || null;
        }
        const nextPolicy = { mode, focusTopicId };
        grammarStore.setBattlePolicy(nextPolicy);
        latest.renderCard();
        latest.context?.onPolicyChange?.(grammarStore.getBattlePolicy());
      }
    };

    const onChange = (e) => {
      const sel = e.target.closest('select[data-gp-action="select-topic"]');
      if (!sel || !containerEl.contains(sel)) return;
      const latest = previewBindings.get(containerEl);
      if (!latest) return;
      const topicId = sel.value;
      if (getTopicById(topicId)) {
        grammarStore.setBattlePolicy({ mode: 'topic', focusTopicId: topicId });
        latest.renderCard();
        latest.context?.onPolicyChange?.(grammarStore.getBattlePolicy());
      }
    };

    containerEl.addEventListener('click', onClick);
    containerEl.addEventListener('change', onChange);
    previewBindings.set(containerEl, state);
  }

  // Keep lint happy on initial read
  void tierSummary;
  void policy;
  void lockedTopic;

  renderCard();
}
