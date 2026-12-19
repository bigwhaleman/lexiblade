// LexiBlade V10 — Scenario Studio UI, Persistence & Lobby/Report Widgets
// Warm Paper Editorial (Light) / Linear Obsidian Craft (Dark)
// Renders Scenario Hall, Immersive Dialogue Theatre + Target Vocab Rail,
// Scenario Debrief, Lobby 3-Card Strip, and Post-Battle Recommendation Card.

import {
  SCENARIO_CATEGORIES,
  SCENARIOS,
  getScenarioById,
  getRecommendedScenariosForTextbook
} from './scenario-data.js';
import { radioPlayer } from './radio-player.js';
import {
  CUSTOM_SCENARIO_MAX_TURNS,
  CUSTOM_SCENARIO_LEVELS,
  CUSTOM_SCENARIO_PRESETS,
  getSelectedModelKey,
  setSelectedModelKey,
  getModelPreset,
  getAuthState,
  trackClarvyEvent,
  stripTrailingJsonBlock,
  buildChinglishTryDraft,
  loadWeakMistakeWords,
  mergeMatchedVocabWords,
  estimateFreeReplyCost,
  estimateCustomStartCost,
  estimateCustomTurnCost,
  renderModelOptionsHtml,
  renderCompactAiMetaBar,
  renderAiErrorRecoveryHtml,
  ensureClarvyAuthOrLogin,
  runScenarioFreeReply,
  runCustomScenarioStart,
  runCustomScenarioTurn
} from './scenario-ai-engine.js';

const STORAGE_SCENARIOS_KEY = 'lexiblade_scenarios_v1';
let lastMountedStudio = null;

// Deterministic per-turn option presentation helper so answers are evenly spread
// even if any turn data keeps the canonical answer at index 0.
function getOptionOrder(turn) {
  const opts = Array.isArray(turn?.options) ? turn.options : [];
  if (opts.length <= 1) return opts.map((_, i) => i);
  const seedStr = String(turn.id || turn.targetWord || 'turn');
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = ((hash * 31) + seedStr.charCodeAt(i)) >>> 0;
  }
  const indices = opts.map((_, i) => i);
  let s = hash || 1337;
  for (let i = indices.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices;
}

function escapeHtml(value) {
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

function normalizeProgress(raw) {
  const safe = raw && typeof raw === 'object' ? raw : {};
  const completed = safe.completed && typeof safe.completed === 'object' ? safe.completed : {};
  const recentIds = Array.isArray(safe.recentIds)
    ? safe.recentIds.filter(id => typeof id === 'string' && getScenarioById(id))
    : [];
  return { completed, recentIds };
}

export function getScenarioProgress() {
  try {
    if (typeof localStorage === 'undefined') {
      return { completed: {}, recentIds: [] };
    }
    const raw = localStorage.getItem(STORAGE_SCENARIOS_KEY);
    if (!raw) return { completed: {}, recentIds: [] };
    return normalizeProgress(JSON.parse(raw));
  } catch {
    return { completed: {}, recentIds: [] };
  }
}

function writeScenarioProgress(progress) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_SCENARIOS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore quota/private mode errors gracefully
  }
}

function recordScenarioCompletion(scenarioId, { score, stars, spellingCleared }) {
  const prog = getScenarioProgress();
  const prev = prog.completed[scenarioId] || {};
  prog.completed[scenarioId] = {
    stars: Math.max(prev.stars || 0, stars),
    bestScore: Math.max(prev.bestScore || 0, score),
    lastScore: score,
    completedAt: Date.now(),
    attempts: (prev.attempts || 0) + 1,
    spellingChallengesCleared: Math.max(prev.spellingChallengesCleared || 0, spellingCleared || 0)
  };
  prog.recentIds = [scenarioId, ...prog.recentIds.filter(id => id !== scenarioId)].slice(0, 8);
  writeScenarioProgress(prog);
  return prog;
}

export function getScenarioStats() {
  const prog = getScenarioProgress();
  const totalCount = SCENARIOS.length;
  const maxStars = totalCount * 3;
  let completedCount = 0;
  let totalStars = 0;
  let scoreSum = 0;
  let practicedWordsCount = 0;
  let totalVocabCount = 0;

  for (const sc of SCENARIOS) {
    const wordLen = Array.isArray(sc.vocabWords) ? sc.vocabWords.length : 0;
    totalVocabCount += wordLen;
    const rec = prog.completed[sc.id];
    if (rec && rec.stars > 0) {
      completedCount += 1;
      totalStars += Math.min(3, Math.max(0, Number(rec.stars) || 0));
      scoreSum += Math.min(100, Math.max(0, Number(rec.bestScore) || 0));
      practicedWordsCount += wordLen;
    }
  }

  return {
    completedCount,
    totalCount,
    totalStars,
    maxStars,
    avgBestScore: completedCount > 0 ? Math.round(scoreSum / completedCount) : null,
    practicedWordsCount,
    totalVocabCount,
    recentIds: prog.recentIds
  };
}

// ---- Minimalist Linear SVG Icons (Zero Emoji Clutter) ----

function iconSvg(name, size = 15) {
  const attrs = `viewBox="0 0 20 20" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
  switch (name) {
    case 'speaker':
      return `<svg ${attrs}><polygon points="3.5 8 7 8 11 4.5 11 15.5 7 12 3.5 12 3.5 8"></polygon><path d="M14 7.2a4 4 0 0 1 0 5.6"></path><path d="M16.4 5a7 7 0 0 1 0 10"></path></svg>`;
    case 'speaker-off':
      return `<svg ${attrs}><polygon points="3.5 8 7 8 11 4.5 11 15.5 7 12 3.5 12 3.5 8"></polygon><path d="M14 8l4 4M18 8l-4 4"></path></svg>`;
    case 'slow':
      return `<svg ${attrs}><circle cx="10" cy="10" r="6.8"></circle><path d="M10 6.5V10l2.4 1.6"></path></svg>`;
    case 'back':
      return `<svg ${attrs}><path d="M12.5 5L7.5 10l5 5"></path></svg>`;
    case 'arrow-right':
      return `<svg ${attrs}><path d="M4.5 10h11M11 5.5L15.5 10 11 14.5"></path></svg>`;
    case 'blade':
      return `<svg ${attrs}><path d="M15.5 4.5L7.5 12.5"></path><path d="M11.5 4.5h4v4"></path><path d="M4.5 15.5l3-3"></path><path d="M5.5 10.5l4 4"></path></svg>`;
    case 'copy':
      return `<svg ${attrs}><rect x="7" y="7" width="9" height="9" rx="1.8"></rect><path d="M5 13H4.5A1.5 1.5 0 0 1 3 11.5v-7A1.5 1.5 0 0 1 4.5 3h7A1.5 1.5 0 0 1 13 4.5V5"></path></svg>`;
    case 'check':
      return `<svg ${attrs}><path d="M4.5 10.5l3.5 3.5 7.5-8"></path></svg>`;
    case 'bookmark':
      return `<svg ${attrs}><path d="M5.5 3.5h9a1 1 0 0 1 1 1v12l-5.5-3.2L4.5 16.5v-12a1 1 0 0 1 1-1z"></path></svg>`;
    case 'chevron':
      return `<svg ${attrs}><path d="M6 8l4 4 4-4"></path></svg>`;
    case 'translate':
      return `<svg ${attrs}><path d="M3.5 5.5h7M7 4v1.5M5 5.5c0 3 1.5 5.2 4 6.5M9 5.5c-.7 2.8-2.4 5-5 6.5"></path><path d="M11.5 15.5l2.5-6.5 2.5 6.5M12.3 13.5h3.4"></path></svg>`;
    case 'travel':
      return `<svg ${attrs}><path d="M16.5 3.5L9.5 10.5"></path><path d="M16.5 3.5l-4.5 13-2.5-5.5-5.5-2.5 12.5-5z"></path></svg>`;
    case 'daily':
      return `<svg ${attrs}><path d="M4.5 7.5h8.5v5a3.5 3.5 0 0 1-3.5 3.5H8a3.5 3.5 0 0 1-3.5-3.5v-5z"></path><path d="M13 8.5h1.5a2 2 0 0 1 0 4H13"></path><path d="M7 4.2v1.3M10.5 4.2v1.3"></path></svg>`;
    case 'campus':
      return `<svg ${attrs}><path d="M10 4L3 7.5 10 11l7-3.5L10 4z"></path><path d="M5.5 9v4.2c0 1.2 2 2.3 4.5 2.3s4.5-1.1 4.5-2.3V9"></path></svg>`;
    case 'workplace':
      return `<svg ${attrs}><rect x="3.5" y="6.5" width="13" height="9.5" rx="1.8"></rect><path d="M7.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 12.5 5v1.5"></path><path d="M3.5 10.8h13"></path></svg>`;
    case 'academic':
      return `<svg ${attrs}><path d="M4.5 4.5h8.5a2 2 0 0 1 2 2v9.5l-5.25-2.2L4.5 16V4.5z"></path><path d="M7.5 8h4.5M7.5 10.8h3"></path></svg>`;
    default:
      return `<svg ${attrs}><circle cx="10" cy="10" r="6"></circle></svg>`;
  }
}

function renderStarsMarkup(stars = 0, max = 3) {
  const filled = Math.max(0, Math.min(max, Number(stars) || 0));
  let out = `<span class="v10-sc-stars" aria-label="${filled} / ${max} 星">`;
  for (let i = 0; i < max; i++) {
    out += `<span class="v10-sc-star ${i < filled ? 'is-filled' : ''}" aria-hidden="true">★</span>`;
  }
  out += '</span>';
  return out;
}

function getRapportTier(score) {
  if (score >= 90) return { label: '游刃有余', cls: 'tier-master' };
  if (score >= 70) return { label: '自然地道', cls: 'tier-strong' };
  if (score >= 40) return { label: '渐入佳境', cls: 'tier-steady' };
  return { label: '破冰起步', cls: 'tier-start' };
}

function calcStars(score) {
  if (score >= 85) return 3;
  if (score >= 65) return 2;
  return 1;
}

function getTurnTypeMeta(type) {
  if (type === 'cloze') return { label: '语境填空', badgeCls: 'type-cloze' };
  if (type === 'builder') return { label: '词块重组', badgeCls: 'type-builder' };
  return { label: '中式英语排雷', badgeCls: 'type-polish' };
}

function createFreshTurnState(turn) {
  return {
    answered: false,
    isCorrect: false,
    usedSpelling: false,
    spellingMode: false,
    spellingInput: '',
    spellingHintRevealed: false,
    selectedDisplayIdx: null,
    optionOrder: turn && (turn.type === 'cloze' || turn.type === 'polish') ? getOptionOrder(turn) : [],
    builderSelected: [],
    userReplyText: '',
    pointsEarned: 0,
    peekNpcZh: false,
    savedWord: false,
    aiFreeMode: false,
    aiFreeInput: '',
    aiFreeStreaming: false,
    aiFreeRawText: '',
    aiFreeReasoning: '',
    aiFreeError: null,
    aiEval: null,
    aiFreeMaxTokens: 3072
  };
}

// Safely highlight scenario target vocabulary inside English lines as clickable audio tokens
function highlightScenarioVocab(text, vocabWords = [], focusWord = '') {
  const raw = String(text ?? '');
  if (!raw || !Array.isArray(vocabWords) || vocabWords.length === 0) {
    return escapeHtml(raw);
  }

  const lookup = new Map();
  const patterns = [];

  for (const item of vocabWords) {
    if (!item || !item.word) continue;
    const base = String(item.word).trim();
    if (base.length < 3) continue;
    const lower = base.toLowerCase();
    lookup.set(lower, item);
    // Match exact word or common regular inflections (s/es/ed/ing/er)
    const stem = lower.endsWith('e') && lower.length > 4 ? lower.slice(0, -1) : lower;
    const escapedBase = escapeRegex(lower);
    const escapedStem = escapeRegex(stem);
    if (stem !== lower) {
      patterns.push(`${escapedBase}(?:s|d)?|${escapedStem}(?:ing|ed)`);
    } else {
      patterns.push(`${escapedBase}(?:s|es|ed|ing|er)?`);
    }
  }

  if (patterns.length === 0) return escapeHtml(raw);

  // Longest patterns first to prevent partial matches
  patterns.sort((a, b) => b.length - a.length);
  const regex = new RegExp(`\\b(${patterns.join('|')})\\b`, 'gi');
  const focusLower = String(focusWord || '').toLowerCase();

  let result = '';
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(raw)) !== null) {
    const start = match.index;
    const matchedText = match[0];
    result += escapeHtml(raw.slice(lastIndex, start));

    const matchedLower = matchedText.toLowerCase();
    let matchedItem = lookup.get(matchedLower);
    if (!matchedItem) {
      for (const [key, item] of lookup.entries()) {
        const stem = key.endsWith('e') && key.length > 4 ? key.slice(0, -1) : key;
        if (matchedLower.startsWith(key) || matchedLower.startsWith(stem)) {
          matchedItem = item;
          break;
        }
      }
    }

    if (matchedItem) {
      const isFocus = focusLower && matchedItem.word.toLowerCase() === focusLower;
      const tip = `${matchedItem.word} ${matchedItem.phonetic || ''} · ${matchedItem.zh || ''}（点击听音）`;
      result += `<button type="button" class="v10-sc-inline-vocab ${isFocus ? 'is-focus' : ''}" data-sc-speak-word="${escapeHtml(matchedItem.word)}" title="${escapeHtml(tip)}">${escapeHtml(matchedText)}</button>`;
    } else {
      result += escapeHtml(matchedText);
    }

    lastIndex = start + matchedText.length;
  }

  result += escapeHtml(raw.slice(lastIndex));
  return result;
}

function speakWordSafe(options, word, voiceEnabled = true) {
  if (!word) return;
  if (!voiceEnabled) {
    notifySafe(options, '当前已关闭场景朗读，点击顶部「朗读」重新开启', 'info');
    return;
  }
  if (typeof options.speak === 'function') {
    options.speak(word);
    return;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(word));
      u.lang = 'en-US';
      window.speechSynthesis.speak(u);
    } catch {}
  }
}

function speakLineSafe(options, line, voiceEnabled = true) {
  if (!line) return;
  if (!voiceEnabled) {
    notifySafe(options, '当前已关闭场景朗读，点击顶部「朗读」重新开启', 'info');
    return;
  }
  if (typeof options.speakExample === 'function') {
    options.speakExample(line);
    return;
  }
  speakWordSafe(options, line, voiceEnabled);
}

function speakLineSlowSafe(options, line, voiceEnabled = true) {
  if (!line) return;
  if (!voiceEnabled) {
    notifySafe(options, '当前已关闭场景朗读，点击顶部「朗读」重新开启', 'info');
    return;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(line));
      u.lang = 'en-US';
      u.rate = 0.72;
      u.pitch = 1.0;
      const voices = window.speechSynthesis.getVoices?.() || [];
      const enVoice = voices.find(v => v.lang && v.lang.toLowerCase().startsWith('en'));
      if (enVoice) u.voice = enVoice;
      window.speechSynthesis.speak(u);
      return;
    } catch {}
  }
  speakLineSafe(options, line, voiceEnabled);
}

function stopSpeechSafe() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
}

function notifySafe(options, message, type = 'info') {
  if (typeof options.onNotify === 'function') {
    options.onNotify(message, type);
  }
}

async function copyTextToClipboard(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  if (typeof document !== 'undefined') {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  }
  return false;
}

// ============================================================================
// 1. FULL SCENARIO STUDIO VIEW (Hall + Active Theatre + Scenario Debrief)
// ============================================================================

export function renderScenarioStudio(mountEl, options = {}) {
  if (!mountEl) return;

  if (typeof mountEl._v9ScenarioCleanup === 'function') {
    mountEl._v9ScenarioCleanup();
    mountEl._v9ScenarioCleanup = null;
  }

  const initialScenario = options.initialScenarioId ? getScenarioById(options.initialScenarioId) : null;

  const state = {
    view: initialScenario ? 'stage' : 'plaza', // 'plaza' | 'stage' | 'summary' | 'ai-roleplay' | 'ai-roleplay-summary'
    category: 'all',
    scenario: initialScenario,
    turnIndex: 0,
    showZh: true,
    voiceEnabled: true,
    railOpenMobile: false,
    rapport: 0,
    history: [],
    turnState: initialScenario ? createFreshTurnState(initialScenario.turns[0]) : null,
    savedWords: new Set(),

    // Live AI Custom Roleplay setup card in Plaza
    customSetup: {
      expanded: true,
      topic: '',
      levelTag: 'L2 进阶',
      includeWeakWords: true,
      streaming: false,
      rawText: '',
      reasoning: '',
      error: null,
      maxTokens: 3072
    },

    // Active Live AI Multi-Turn Roleplay state
    roleplay: {
      scenario: null,
      history: [],
      turnNumber: 1,
      maxTurns: CUSTOM_SCENARIO_MAX_TURNS,
      currentNpcEn: '',
      currentNpcZh: '',
      currentHintZh: '',
      peekNpcZh: false,
      draftInput: '',
      streaming: false,
      rawText: '',
      reasoning: '',
      error: null,
      usedWords: new Set(),
      savedWords: new Set(),
      isClosing: false,
      maxTokens: 3072
    }
  };

  let activeAiAbort = null;

  function abortActiveAi() {
    if (activeAiAbort) {
      try {
        activeAiAbort.abort();
      } catch {}
      activeAiAbort = null;
    }
  }

  function recomputeRoleplayUsedWords() {
    const rp = state.roleplay;
    const used = new Set();
    const vocab = rp.scenario?.vocabWords || [];
    for (const item of rp.history) {
      const merged = mergeMatchedVocabWords(item.matchedWords || [], item.userReply || '', vocab);
      for (const w of merged) {
        used.add(String(w).toLowerCase());
      }
    }
    rp.usedWords = used;
  }

  function getRoleplayAverages() {
    const hist = state.roleplay.history || [];
    if (hist.length === 0) {
      return { avgComm: null, avgNat: null, avgCombined: 0 };
    }
    let commSum = 0;
    let natSum = 0;
    for (const h of hist) {
      commSum += Number(h.communicativeScore || 0);
      natSum += Number(h.naturalnessScore || 0);
    }
    const avgComm = Math.round(commSum / hist.length);
    const avgNat = Math.round(natSum / hist.length);
    return {
      avgComm,
      avgNat,
      avgCombined: Math.round((avgComm + avgNat) / 2)
    };
  }

  function startScenario(scenarioId) {
    const sc = getScenarioById(scenarioId);
    if (!sc) return;
    abortActiveAi();
    stopSpeechSafe();
    state.scenario = sc;
    state.view = 'stage';
    state.turnIndex = 0;
    state.railOpenMobile = false;
    state.rapport = 0;
    state.history = [];
    state.savedWords = new Set();
    state.turnState = createFreshTurnState(sc.turns[0]);
    render();
    mountEl.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }

  function backToPlaza() {
    abortActiveAi();
    stopSpeechSafe();
    state.view = 'plaza';
    state.scenario = null;
    state.turnState = null;
    state.customSetup.streaming = false;
    state.roleplay.streaming = false;
    render();
  }

  function currentTurn() {
    if (!state.scenario) return null;
    return state.scenario.turns[state.turnIndex] || null;
  }

  function findVocabWord(scenario, wordStr) {
    if (!scenario || !wordStr) return null;
    const lower = String(wordStr).toLowerCase();
    return (scenario.vocabWords || []).find(w => String(w.word).toLowerCase() === lower) || null;
  }

  function finalizeTurn({ isCorrect, userReplyText, usedSpelling = false, customPoints = null, aiEval = null }) {
    const turn = currentTurn();
    const ts = state.turnState;
    if (!turn || !ts || ts.answered) return;

    const rawPts = Number.isFinite(Number(customPoints))
      ? Math.max(0, Math.round(Number(customPoints)))
      : (isCorrect ? 20 : 8) + (isCorrect && usedSpelling ? 2 : 0);
    const earned = Math.min(100 - state.rapport, rawPts);

    ts.answered = true;
    ts.isCorrect = isCorrect;
    ts.usedSpelling = usedSpelling;
    ts.userReplyText = userReplyText;
    ts.pointsEarned = rawPts;
    ts.aiEval = aiEval || null;

    state.rapport = Math.min(100, state.rapport + earned);
    state.history.push({
      turn,
      userReply: userReplyText,
      isCorrect,
      usedSpelling,
      pointsEarned: ts.pointsEarned,
      aiEval: aiEval || null
    });

    render();
  }

  function insertWordIntoInput(textareaId, word, onUpdate) {
    const el = mountEl.querySelector(`#${textareaId}`);
    if (!el) {
      onUpdate(word);
      return;
    }
    const val = el.value || '';
    const start = typeof el.selectionStart === 'number' ? el.selectionStart : val.length;
    const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : val.length;
    const before = val.slice(0, start);
    const after = val.slice(end);
    const needSpaceBefore = before.length > 0 && !/\s$/.test(before);
    const needSpaceAfter = after.length > 0 && !/^\s/.test(after);
    const insertText = `${needSpaceBefore ? ' ' : ''}${word}${needSpaceAfter ? ' ' : ''}`;
    const nextVal = `${before}${insertText}${after}`;
    el.value = nextVal;
    onUpdate(nextVal);
    el.focus();
    const cursor = before.length + insertText.length;
    el.setSelectionRange?.(cursor, cursor);
  }

  function updateFreeReplyEstimateInPlace() {
    const el = mountEl.querySelector('[data-sc-free-estimate]');
    const sc = state.scenario;
    const turn = currentTurn();
    const ts = state.turnState;
    if (!el || !sc || !turn || !ts) return;
    const est = estimateFreeReplyCost({
      scenario: sc,
      turn,
      userReply: ts.aiFreeInput,
      history: state.history
    });
    el.textContent = est.label;
  }

  function updateCustomStartEstimateInPlace() {
    const el = mountEl.querySelector('[data-sc-custom-estimate]');
    if (!el) return;
    const cs = state.customSetup;
    const weakWords = cs.includeWeakWords ? loadWeakMistakeWords(options, 4) : [];
    const est = estimateCustomStartCost({
      customTopic: cs.topic,
      levelTag: cs.levelTag,
      weakWords,
      textbookName: options.activeTextbookName || ''
    });
    el.textContent = est.label;
  }

  function updateRoleplayTurnEstimateInPlace() {
    const el = mountEl.querySelector('[data-sc-rp-estimate]');
    const rp = state.roleplay;
    if (!el || !rp.scenario) return;
    const est = estimateCustomTurnCost({
      customScenario: rp.scenario,
      history: rp.history,
      userReply: rp.draftInput,
      turnNumber: rp.turnNumber,
      maxTurns: rp.maxTurns
    });
    el.textContent = est.label;
  }

  function updateLiveStreamBox(bodySel, hintSel, rawText, hintLabel) {
    const { previewText, hasJsonStarted } = stripTrailingJsonBlock(rawText);
    const bodyEl = mountEl.querySelector(bodySel);
    if (bodyEl) {
      bodyEl.textContent = previewText || '正在连接 NPC 并流式生成回应…';
    }
    const hintEl = mountEl.querySelector(hintSel);
    if (hintEl && hasJsonStarted) {
      hintEl.textContent = hintLabel;
      hintEl.classList.remove('is-hidden');
    }
  }

  async function submitFreeReply(overrideOpts = {}) {
    const sc = state.scenario;
    const turn = currentTurn();
    const ts = state.turnState;
    if (!sc || !turn || !ts || ts.answered || ts.aiFreeStreaming) return;

    const trimmed = String(ts.aiFreeInput || '').trim();
    if (!trimmed) {
      notifySafe(options, '请先输入你的英文回应，或点「✨ 填入中式表达试改」体验', 'warn');
      return;
    }

    const pendingTask = {
      scope: 'scenarios',
      mode: 'free-reply',
      scenarioId: sc.id,
      turnIndex: state.turnIndex,
      userReply: trimmed,
      autoRun: true
    };
    if (!ensureClarvyAuthOrLogin(options, pendingTask)) {
      return;
    }

    abortActiveAi();
    const controller = new AbortController();
    activeAiAbort = controller;

    const modelKey = overrideOpts.modelKey || getSelectedModelKey();
    const maxTokens = Number(overrideOpts.maxTokens) || ts.aiFreeMaxTokens || 3072;

    ts.aiFreeStreaming = true;
    ts.aiFreeRawText = '';
    ts.aiFreeReasoning = '';
    ts.aiFreeError = null;
    ts.aiFreeMaxTokens = maxTokens;
    render();

    const compactHistory = state.history.map((h) => ({
      npcLine: h.turn?.npcLine || '',
      userReply: h.userReply || ''
    }));

    try {
      const res = await runScenarioFreeReply({
        scenario: sc,
        turn,
        userReply: trimmed,
        history: compactHistory,
        modelKey,
        maxTokens,
        signal: controller.signal,
        onDelta: (_chunk, fullText) => {
          ts.aiFreeRawText = fullText;
          updateLiveStreamBox(
            '[data-sc-free-stream-body]',
            '[data-sc-free-json-hint]',
            fullText,
            '正在封装评分、逐条纠偏与母语升格表达…'
          );
        },
        onReasoningDelta: (_chunk, fullR) => {
          ts.aiFreeReasoning = fullR;
        }
      });

      if (activeAiAbort === controller) activeAiAbort = null;
      ts.aiFreeStreaming = false;
      ts.aiFreeRawText = res.rawText;
      ts.aiFreeReasoning = res.reasoning;

      const avg = (res.parsed.communicativeScore + res.parsed.naturalnessScore) / 2;
      finalizeTurn({
        isCorrect: avg >= 70,
        userReplyText: trimmed,
        usedSpelling: false,
        customPoints: res.pointsEarned,
        aiEval: res.parsed
      });
    } catch (err) {
      if (activeAiAbort === controller) activeAiAbort = null;
      ts.aiFreeStreaming = false;
      ts.aiFreeError = {
        code: err?.code || 'ERROR',
        message: err?.message || 'AI 评阅遇到异常，请稍后重试',
        canFallbackAuto: Boolean(err?.canFallbackAuto),
        canRetryLargerTokens: Boolean(err?.canRetryLargerTokens)
      };
      if (ts.aiFreeError.code !== 'ABORTED') {
        trackClarvyEvent('ai_generate_error', 'scenario_free_reply', ts.aiFreeError.code);
      }
      render();
    }
  }

  async function startCustomAiRoleplay(overrideOpts = {}) {
    const cs = state.customSetup;
    if (cs.streaming) return;
    const topic = String(cs.topic || '').trim();
    if (!topic) {
      notifySafe(options, '请先输入想演练的英语场景主题，或点击上方快捷主题芯片', 'warn');
      return;
    }

    const pendingTask = {
      scope: 'scenarios',
      mode: 'custom-start',
      customTopic: topic,
      levelTag: cs.levelTag,
      includeWeakWords: Boolean(cs.includeWeakWords),
      autoRun: true
    };
    if (!ensureClarvyAuthOrLogin(options, pendingTask)) {
      return;
    }

    abortActiveAi();
    const controller = new AbortController();
    activeAiAbort = controller;

    const modelKey = overrideOpts.modelKey || getSelectedModelKey();
    const maxTokens = Number(overrideOpts.maxTokens) || cs.maxTokens || 3072;
    const weakWords = cs.includeWeakWords ? loadWeakMistakeWords(options, 4) : [];

    cs.expanded = true;
    cs.streaming = true;
    cs.rawText = '';
    cs.reasoning = '';
    cs.error = null;
    cs.maxTokens = maxTokens;
    render();

    try {
      const res = await runCustomScenarioStart({
        customTopic: topic,
        levelTag: cs.levelTag,
        weakWords,
        textbookName: options.activeTextbookName || '',
        modelKey,
        maxTokens,
        signal: controller.signal,
        onDelta: (_chunk, fullText) => {
          cs.rawText = fullText;
          updateLiveStreamBox(
            '[data-sc-custom-stream-body]',
            '[data-sc-custom-json-hint]',
            fullText,
            '正在布景、设定 NPC 角色与本场必用目标任务词…'
          );
        },
        onReasoningDelta: (_chunk, fullR) => {
          cs.reasoning = fullR;
        }
      });

      if (activeAiAbort === controller) activeAiAbort = null;
      cs.streaming = false;
      cs.error = null;

      stopSpeechSafe();
      state.railOpenMobile = false;
      state.roleplay = {
        scenario: res.customScenario,
        history: [],
        turnNumber: 1,
        maxTurns: CUSTOM_SCENARIO_MAX_TURNS,
        currentNpcEn: res.customScenario.openingEn,
        currentNpcZh: res.customScenario.openingZh,
        currentHintZh: res.customScenario.hintZh,
        peekNpcZh: false,
        draftInput: '',
        streaming: false,
        rawText: '',
        reasoning: '',
        error: null,
        usedWords: new Set(),
        savedWords: new Set(),
        isClosing: false,
        maxTokens: 3072
      };
      state.view = 'ai-roleplay';
      render();
      mountEl.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      if (activeAiAbort === controller) activeAiAbort = null;
      cs.streaming = false;
      cs.error = {
        code: err?.code || 'ERROR',
        message: err?.message || '定制剧场启动失败，请重试',
        canFallbackAuto: Boolean(err?.canFallbackAuto),
        canRetryLargerTokens: Boolean(err?.canRetryLargerTokens)
      };
      if (cs.error.code !== 'ABORTED') {
        trackClarvyEvent('ai_generate_error', 'scenario_custom_start', cs.error.code);
      }
      render();
    }
  }

  async function submitCustomRoleplayTurn(overrideOpts = {}) {
    const rp = state.roleplay;
    if (!rp.scenario || rp.streaming) return;
    if (rp.turnNumber > rp.maxTurns) return;

    const trimmed = String(rp.draftInput || '').trim();
    if (!trimmed) {
      notifySafe(options, '请先输入你的英文回复再发送给 NPC', 'warn');
      return;
    }

    const pendingTask = {
      scope: 'scenarios',
      mode: 'custom-turn',
      customScenario: rp.scenario,
      history: rp.history,
      userReply: trimmed,
      turnNumber: rp.turnNumber,
      autoRun: true
    };
    if (!ensureClarvyAuthOrLogin(options, pendingTask)) {
      return;
    }

    abortActiveAi();
    const controller = new AbortController();
    activeAiAbort = controller;

    const modelKey = overrideOpts.modelKey || getSelectedModelKey();
    const maxTokens = Number(overrideOpts.maxTokens) || rp.maxTokens || 3072;

    rp.streaming = true;
    rp.rawText = '';
    rp.reasoning = '';
    rp.error = null;
    rp.maxTokens = maxTokens;
    render();

    const apiHistory = [];
    if (rp.scenario.openingEn) {
      apiHistory.push({ role: 'npc', text: rp.scenario.openingEn });
    }
    for (const h of rp.history) {
      apiHistory.push({ role: 'user', text: h.userReply });
      if (h.npcReplyEn) apiHistory.push({ role: 'npc', text: h.npcReplyEn });
    }

    try {
      const res = await runCustomScenarioTurn({
        customScenario: rp.scenario,
        history: apiHistory,
        userReply: trimmed,
        turnNumber: rp.turnNumber,
        maxTurns: rp.maxTurns,
        modelKey,
        maxTokens,
        signal: controller.signal,
        onDelta: (_chunk, fullText) => {
          rp.rawText = fullText;
          updateLiveStreamBox(
            '[data-sc-rp-stream-body]',
            '[data-sc-rp-json-hint]',
            fullText,
            '正在解析本轮评分、目标词命中与母语升格表达…'
          );
        },
        onReasoningDelta: (_chunk, fullR) => {
          rp.reasoning = fullR;
        }
      });

      if (activeAiAbort === controller) activeAiAbort = null;
      rp.streaming = false;
      rp.rawText = res.rawText;
      rp.reasoning = res.reasoning;

      rp.history.push({
        turnNumber: rp.turnNumber,
        npcPromptEn: rp.currentNpcEn,
        npcPromptZh: rp.currentNpcZh,
        userReply: trimmed,
        npcReplyEn: res.parsed.npcReplyEn,
        npcReplyZh: res.parsed.npcReplyZh,
        communicativeScore: res.parsed.communicativeScore,
        naturalnessScore: res.parsed.naturalnessScore,
        feedback: res.parsed.feedback,
        fixes: res.parsed.fixes,
        nativeUpgrade: res.parsed.nativeUpgrade,
        nativeUpgradeZh: res.parsed.nativeUpgradeZh,
        matchedWords: res.matchedWords
      });

      for (const w of res.matchedWords) {
        rp.usedWords.add(String(w).toLowerCase());
      }

      rp.currentNpcEn = res.parsed.npcReplyEn;
      rp.currentNpcZh = res.parsed.npcReplyZh;
      rp.currentHintZh = res.parsed.nextHintZh;
      rp.draftInput = '';
      rp.peekNpcZh = false;
      rp.isClosing = Boolean(res.parsed.isClosing) || rp.turnNumber >= rp.maxTurns;
      rp.turnNumber += 1;

      render();
    } catch (err) {
      if (activeAiAbort === controller) activeAiAbort = null;
      rp.streaming = false;
      rp.error = {
        code: err?.code || 'ERROR',
        message: err?.message || '本轮 AI 对话请求异常，你的回复草稿已保留',
        canFallbackAuto: Boolean(err?.canFallbackAuto),
        canRetryLargerTokens: Boolean(err?.canRetryLargerTokens)
      };
      if (rp.error.code !== 'ABORTED') {
        trackClarvyEvent('ai_generate_error', 'scenario_custom_turn', rp.error.code);
      }
      render();
    }
  }

  function finishCustomRoleplay() {
    abortActiveAi();
    stopSpeechSafe();
    state.roleplay.streaming = false;
    state.view = 'ai-roleplay-summary';
    render();
    mountEl.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }

  function resumeAiTask(task) {
    if (!task || typeof task !== 'object') return false;
    const mode = String(task.mode || '').trim();
    const shouldAutoRun = task.autoRun !== false && Boolean(getAuthState()?.connected);

    if (mode === 'free-reply') {
      const sc = getScenarioById(task.scenarioId) || SCENARIOS[0];
      if (!sc) return false;
      abortActiveAi();
      stopSpeechSafe();
      const idx = Math.max(0, Math.min(sc.turns.length - 1, Math.floor(Number(task.turnIndex) || 0)));
      state.scenario = sc;
      state.view = 'stage';
      state.turnIndex = idx;
      state.railOpenMobile = false;
      state.rapport = idx * 18;
      state.history = sc.turns.slice(0, idx).map((t) => ({
        turn: t,
        userReply: t.fullReplyEn,
        isCorrect: true,
        usedSpelling: false,
        pointsEarned: 18
      }));
      state.turnState = createFreshTurnState(sc.turns[idx]);
      state.turnState.aiFreeMode = true;
      state.turnState.aiFreeInput = String(task.userReply || '');
      render();
      if (shouldAutoRun && state.turnState.aiFreeInput.trim()) {
        setTimeout(() => submitFreeReply(), 40);
      }
      return true;
    }

    if (mode === 'custom-start') {
      abortActiveAi();
      stopSpeechSafe();
      state.view = 'plaza';
      state.customSetup.expanded = true;
      state.customSetup.topic = String(task.customTopic || task.topic || '');
      if (task.levelTag && CUSTOM_SCENARIO_LEVELS.includes(task.levelTag)) {
        state.customSetup.levelTag = task.levelTag;
      }
      if (typeof task.includeWeakWords === 'boolean') {
        state.customSetup.includeWeakWords = task.includeWeakWords;
      }
      state.customSetup.error = null;
      render();
      if (shouldAutoRun && state.customSetup.topic.trim()) {
        setTimeout(() => startCustomAiRoleplay(), 40);
      }
      return true;
    }

    if (mode === 'custom-turn' && task.customScenario) {
      abortActiveAi();
      stopSpeechSafe();
      const hist = Array.isArray(task.history) ? task.history : [];
      const lastEntry = hist.length > 0 ? hist[hist.length - 1] : null;
      state.roleplay = {
        scenario: task.customScenario,
        history: hist,
        turnNumber: Math.max(1, Math.floor(Number(task.turnNumber) || (hist.length + 1))),
        maxTurns: CUSTOM_SCENARIO_MAX_TURNS,
        currentNpcEn: lastEntry?.npcReplyEn || task.customScenario.openingEn || '',
        currentNpcZh: lastEntry?.npcReplyZh || task.customScenario.openingZh || '',
        currentHintZh: task.customScenario.hintZh || '继续用英文自然回应对方',
        peekNpcZh: false,
        draftInput: String(task.userReply || ''),
        streaming: false,
        rawText: '',
        reasoning: '',
        error: null,
        usedWords: new Set(),
        savedWords: new Set(),
        isClosing: false,
        maxTokens: 3072
      };
      recomputeRoleplayUsedWords();
      state.view = 'ai-roleplay';
      render();
      if (shouldAutoRun && state.roleplay.draftInput.trim()) {
        setTimeout(() => submitCustomRoleplayTurn(), 40);
      }
      return true;
    }

    return false;
  }

  function submitChoiceOption(displayIdx) {
    const turn = currentTurn();
    const ts = state.turnState;
    if (!turn || !ts || ts.answered) return;
    const originalIdx = ts.optionOrder[displayIdx];
    if (originalIdx === undefined) return;

    ts.selectedDisplayIdx = displayIdx;
    const chosenText = turn.options[originalIdx];
    const isCorrect = originalIdx === turn.answerIndex;
    const replyDisplay =
      turn.type === 'cloze'
        ? turn.template.replace('___', chosenText)
        : chosenText;

    finalizeTurn({ isCorrect, userReplyText: replyDisplay, usedSpelling: false });
  }

  function submitSpellingAnswer() {
    const turn = currentTurn();
    const ts = state.turnState;
    if (!turn || !ts || ts.answered || turn.type !== 'cloze') return;

    const typed = String(ts.spellingInput || '').trim();
    if (!typed) {
      notifySafe(options, '请先输入空格处对应的英文单词', 'warn');
      return;
    }

    const accepted = (Array.isArray(turn.acceptSpelling) && turn.acceptSpelling.length > 0
      ? turn.acceptSpelling
      : [turn.answerWord || turn.options[turn.answerIndex]]
    ).map(s => String(s).trim().toLowerCase());

    const isCorrect = accepted.includes(typed.toLowerCase());
    const replyDisplay = turn.template.replace('___', typed);
    finalizeTurn({ isCorrect, userReplyText: replyDisplay, usedSpelling: true });
  }

  function submitBuilderAnswer() {
    const turn = currentTurn();
    const ts = state.turnState;
    if (!turn || !ts || ts.answered || turn.type !== 'builder') return;

    const pool = turn.shuffled || turn.chunks || [];
    if (ts.builderSelected.length < pool.length) {
      notifySafe(options, '请把所有词块按正确语序拼接完整后再提交', 'warn');
      return;
    }
    const built = ts.builderSelected.map(idx => pool[idx]).join(' ').trim();
    const expected = (turn.chunks || []).join(' ').trim();
    const isCorrect = built.toLowerCase() === expected.toLowerCase();
    finalizeTurn({ isCorrect, userReplyText: built, usedSpelling: false });
  }

  function goNextTurn() {
    const sc = state.scenario;
    if (!sc) return;
    stopSpeechSafe();
    if (state.turnIndex + 1 < sc.turns.length) {
      state.turnIndex += 1;
      state.turnState = createFreshTurnState(sc.turns[state.turnIndex]);
      render();
    } else {
      const spellingCleared = state.history.filter(h => h.usedSpelling && h.isCorrect).length;
      const stars = calcStars(state.rapport);
      recordScenarioCompletion(sc.id, {
        score: state.rapport,
        stars,
        spellingCleared
      });
      state.view = 'summary';
      render();
      mountEl.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }
  }

  function pickNextScenarioId(currentId) {
    const prog = getScenarioProgress();
    const curIdx = SCENARIOS.findIndex(s => s.id === currentId);
    for (let offset = 1; offset <= SCENARIOS.length; offset++) {
      const cand = SCENARIOS[(curIdx + offset) % SCENARIOS.length];
      if (!prog.completed[cand.id]) return cand.id;
    }
    return SCENARIOS[(curIdx + 1) % SCENARIOS.length].id;
  }

  // ---- HTML Renderers ----

  function renderCustomRoleplayLauncherHtml() {
    const cs = state.customSetup;
    const auth = getAuthState();
    const weakWords = loadWeakMistakeWords(options, 4);
    const est = estimateCustomStartCost({
      customTopic: cs.topic,
      levelTag: cs.levelTag,
      weakWords: cs.includeWeakWords ? weakWords : [],
      textbookName: options.activeTextbookName || ''
    });
    const streamPreview = stripTrailingJsonBlock(cs.rawText);

    return `
      <section class="v10-sc-ai-launcher ${cs.expanded ? 'is-expanded' : 'is-collapsed'}" aria-label="AI 定制任意实战剧场">
        <div class="v10-sc-ai-launcher-head">
          <div class="v10-sc-ai-launcher-title-wrap">
            <span class="v10-sc-ai-spark-badge">✦ LIVE AI ROLEPLAY</span>
            <h3 class="v10-sc-ai-launcher-title">AI 定制任意实战剧场 · 多轮真实英语角色扮演</h3>
            <span class="v10-sc-ai-launcher-sub">输入任意场景，AI 扮演 NPC 与你展开 5 轮实时对话、逐轮点评并标绿已运用目标词</span>
          </div>
          <button
            type="button"
            class="v10-sc-btn v10-sc-btn-ghost v10-sc-ai-collapse-btn"
            data-sc-custom-toggle="1"
            aria-expanded="${cs.expanded ? 'true' : 'false'}"
          >
            <span>${cs.expanded ? '收起配置' : '展开定制'}</span>
            ${iconSvg('chevron', 14)}
          </button>
        </div>

        ${cs.expanded ? `
          <div class="v10-sc-ai-launcher-body">
            <div class="v10-sc-ai-preset-row" aria-label="一键快捷场景主题">
              <span class="v10-sc-ai-preset-lbl">快捷主题：</span>
              ${CUSTOM_SCENARIO_PRESETS.map((p) => {
                const isSelected = cs.topic === p.topic;
                return `
                  <button
                    type="button"
                    class="v10-sc-ai-preset-chip ${isSelected ? 'is-active' : ''}"
                    data-sc-custom-preset="${escapeHtml(p.id)}"
                    ${cs.streaming ? 'disabled' : ''}
                  >
                    ${escapeHtml(p.label)}
                  </button>
                `;
              }).join('')}
            </div>

            <div class="v10-sc-ai-launcher-form">
              <div class="v10-sc-ai-input-group">
                <input
                  type="text"
                  id="v10-sc-custom-topic"
                  class="v10-sc-ai-topic-input"
                  value="${escapeHtml(cs.topic)}"
                  placeholder="输入任意英语场景（如：硅谷前端面试、海外租房砍价、学术会议提问…）"
                  maxlength="160"
                  autocomplete="off"
                  ${cs.streaming ? 'disabled' : ''}
                />
                <select
                  id="v10-sc-custom-level"
                  class="v10-sc-ai-level-select"
                  data-sc-custom-level="1"
                  aria-label="选择场景难度"
                  ${cs.streaming ? 'disabled' : ''}
                >
                  ${CUSTOM_SCENARIO_LEVELS.map((lv) => `
                    <option value="${escapeHtml(lv)}" ${cs.levelTag === lv ? 'selected' : ''}>${escapeHtml(lv)}</option>
                  `).join('')}
                </select>
              </div>

              <div class="v10-sc-ai-launcher-opts">
                <label class="v10-sc-ai-checkbox">
                  <input
                    type="checkbox"
                    data-sc-custom-weak="1"
                    ${cs.includeWeakWords ? 'checked' : ''}
                    ${cs.streaming ? 'disabled' : ''}
                  />
                  <span>优先融入我的错词本作为必用任务词</span>
                  <span class="v10-sc-ai-weak-note">${
                    weakWords.length > 0
                      ? `（已检出 ${weakWords.map((w) => w.word).join(', ')}）`
                      : '（当前错词本为空时自动生成高频场景词）'
                  }</span>
                </label>
              </div>

              ${renderCompactAiMetaBar({
                selectId: 'v10-sc-custom-model',
                estimateText: est.label,
                estimateAttr: 'data-sc-custom-estimate',
                streaming: cs.streaming
              })}

              <div class="v10-sc-ai-cta-row">
                ${cs.streaming ? `
                  <button type="button" class="v10-sc-btn v10-sc-btn-danger" data-sc-ai-abort="1">
                    ⏹ 停止生成
                  </button>
                  <span class="v10-sc-ai-streaming-tip">正在搭建定制剧场与 NPC 开场白…</span>
                ` : `
                  <button
                    type="button"
                    class="v10-btn-primary v10-btn-sm v10-sc-ai-launch-btn"
                    data-sc-custom-start="1"
                  >
                    <span>⚡ ${auth.connected ? '启动 AI 定制多轮剧场' : '一键授权并启动 AI 定制多轮剧场'}</span>
                    <span class="v10-sc-ai-btn-sub">${escapeHtml(est.preset.rate)} · ~${est.estTotal} tok</span>
                  </button>
                `}
              </div>
            </div>

            ${cs.streaming ? `
              <div class="v10-sc-ai-stream-box" role="status" aria-live="polite">
                <div class="v10-sc-ai-stream-head">
                  <span class="v10-sc-ai-pulse-dot" aria-hidden="true"></span>
                  <strong>AI 正在生成专属剧场开场…</strong>
                </div>
                <p class="v10-sc-ai-stream-body" data-sc-custom-stream-body>${
                  streamPreview.previewText
                    ? escapeHtml(streamPreview.previewText)
                    : '正在设计场景设定、NPC 角色与本场必用目标词…'
                }</p>
                <div class="v10-sc-ai-json-hint ${streamPreview.hasJsonStarted ? '' : 'is-hidden'}" data-sc-custom-json-hint>
                  正在封装目标任务词卡与首轮沟通提示…
                </div>
              </div>
            ` : ''}

            ${renderAiErrorRecoveryHtml(cs.error, 'custom-start')}
          </div>
        ` : ''}
      </section>
    `;
  }

  function renderPlazaHtml() {
    const stats = getScenarioStats();
    const prog = getScenarioProgress();
    const pct = stats.totalCount > 0 ? Math.round((stats.completedCount / stats.totalCount) * 100) : 0;

    const filtered = state.category === 'all'
      ? SCENARIOS
      : SCENARIOS.filter(s => s.category === state.category);

    const filterBtns = SCENARIO_CATEGORIES.map(cat => {
      const count = cat.id === 'all'
        ? SCENARIOS.length
        : SCENARIOS.filter(s => s.category === cat.id).length;
      const active = state.category === cat.id;
      return `
        <button type="button" role="tab" aria-selected="${active ? 'true' : 'false'}" class="v10-sc-filter-btn ${active ? 'is-active' : ''}" data-sc-cat="${escapeHtml(cat.id)}">
          <span>${escapeHtml(cat.label)}</span>
          <span class="v10-sc-filter-count">${count}</span>
        </button>
      `;
    }).join('');

    const cardsHtml = filtered.map(sc => {
      const globalIdx = SCENARIOS.findIndex(item => item.id === sc.id);
      const indexLabel = String(globalIdx + 1).padStart(2, '0');
      const rec = prog.completed[sc.id];
      const isTextbookMatch = options.activeTextbookId && Array.isArray(sc.linkedTextbooks) && sc.linkedTextbooks.includes(options.activeTextbookId);
      const previewWords = (sc.vocabWords || []).slice(0, 3);
      const extraWordCount = Math.max(0, (sc.vocabWords || []).length - previewWords.length);
      const turnCount = Array.isArray(sc.turns) ? sc.turns.length : 5;

      const radioState = radioPlayer.getState();
      const radioTrackId = `sc-${sc.id}`;
      const isRadioPlaying =
        radioState.activeEngine === 'radio' &&
        radioState.activeTrackId === radioTrackId &&
        radioState.isPlaying;
      const isRadioListened = radioState.completedIds.has(radioTrackId);

      return `
        <article class="v10-sc-card ${rec ? 'is-completed' : ''}">
          <div class="v10-sc-card-top">
            <div class="v10-sc-card-id">
              <span class="v10-sc-card-index">${indexLabel}</span>
              <span class="v10-sc-cat-icon">${iconSvg(sc.category, 15)}</span>
            </div>
            <div class="v10-sc-card-status">
              <span class="v10-sc-tag">${escapeHtml(sc.categoryLabel)} · ${escapeHtml(sc.levelTag)}</span>
              ${rec
                ? `<span class="v10-sc-status-pill is-done">${rec.bestScore}%</span>`
                : (isTextbookMatch ? `<span class="v10-sc-status-pill is-match">适配教材</span>` : '')
              }
            </div>
          </div>

          <div class="v10-sc-card-body">
            <h3 class="v10-sc-card-title">${escapeHtml(sc.title)}</h3>
            <p class="v10-sc-card-en">${escapeHtml(sc.enTitle)}</p>
            <p class="v10-sc-card-goal">${escapeHtml(sc.goal)}</p>
          </div>

          <div class="v10-sc-card-vocab" aria-label="本场景核心词汇">
            ${previewWords.map(w => `<span class="v10-sc-word-chip">${escapeHtml(w.word)}</span>`).join('')}
            ${extraWordCount > 0 ? `<span class="v10-sc-word-more">+${extraWordCount}</span>` : ''}
          </div>

          <div class="v10-sc-card-foot">
            <div class="v10-sc-card-meta">
              ${rec
                ? `${renderStarsMarkup(rec.stars, 3)}<span class="v10-sc-meta-sep">·</span><span>${turnCount} 回合</span>`
                : `<span>${turnCount} 回合</span><span class="v10-sc-meta-sep">·</span><span>约 ${escapeHtml(sc.durationMin)} 分钟</span>`
              }
            </div>
            <div class="lb-sc-foot-actions">
              <button type="button" class="lb-inpage-listen-btn ${isRadioPlaying ? 'is-playing' : ''} ${isRadioListened ? 'is-listened' : ''}" data-sc-listen="${escapeHtml(radioTrackId)}" title="收听本场双声优情景广播剧">
                <span>${isRadioPlaying ? '⏸ 暂停广播' : '🎧 听广播剧'}</span>
              </button>
              <button type="button" class="v10-sc-enter-btn ${rec ? 'is-replay' : ''}" data-sc-open="${escapeHtml(sc.id)}">
                <span>${rec ? '再次演练' : '开始实战'}</span>
                ${iconSvg('arrow-right', 14)}
              </button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    return `
      <section class="v10-sc-hall">
        <header class="v10-sc-hall-head">
          <div class="v10-sc-hall-copy">
            <div class="v10-eyebrow">SCENARIO STUDIO · 沉浸式英语实战</div>
            <h2 class="v10-sc-hall-title">场景实战剧场</h2>
            <p class="v10-sc-hall-lead">告别孤立背词：把考纲词汇带入 8 大真实英语对话，或启动 AI 定制任意实战剧场，通过自由开口与多轮角色扮演练出地道表达。</p>
          </div>

          <div class="v10-sc-kpi-card" aria-label="场景实战进度统计">
            <div class="v10-sc-kpi-strip">
              <div class="v10-sc-kpi-cell">
                <strong class="v10-sc-kpi-val">${stats.completedCount}<small>/${stats.totalCount}</small></strong>
                <span class="v10-sc-kpi-lbl">已完成场景</span>
              </div>
              <div class="v10-sc-kpi-cell">
                <strong class="v10-sc-kpi-val">${stats.avgBestScore !== null ? `${stats.avgBestScore}<small>%</small>` : '—'}</strong>
                <span class="v10-sc-kpi-lbl">地道度均分</span>
              </div>
              <div class="v10-sc-kpi-cell">
                <strong class="v10-sc-kpi-val">${stats.practicedWordsCount}<small>/${stats.totalVocabCount}</small></strong>
                <span class="v10-sc-kpi-lbl">已实战词数</span>
              </div>
            </div>
            <div class="v10-sc-kpi-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="场景通关进度">
              <div class="v10-sc-kpi-fill" style="width: ${pct}%"></div>
            </div>
          </div>
        </header>

        ${renderCustomRoleplayLauncherHtml()}

        <div class="v10-sc-filter-bar">
          <div class="v10-sc-filters" role="tablist" aria-label="场景分类筛选">
            ${filterBtns}
          </div>
          <span class="v10-sc-filter-summary">共 ${filtered.length} 套经典剧本 · 0 Token 默认模式</span>
        </div>

        <div class="v10-sc-grid">
          ${cardsHtml}
        </div>
      </section>
    `;
  }

  function renderVocabRailHtml(sc, activeTargetWord) {
    const words = sc.vocabWords || [];
    const targetLower = String(activeTargetWord || '').toLowerCase();

    return `
      <aside class="v10-sc-vocab-rail ${state.railOpenMobile ? 'is-mobile-open' : ''}" aria-label="本场景目标考纲词卡">
        <button type="button" class="v10-sc-rail-toggle" data-sc-toggle-rail="1" aria-expanded="${state.railOpenMobile ? 'true' : 'false'}">
          <span class="v10-sc-rail-toggle-left">
            <span class="v10-sc-rail-kicker">TARGET VOCAB</span>
            <strong>本场目标考纲词（${words.length} 词）</strong>
          </span>
          <span class="v10-sc-rail-toggle-icon">${iconSvg('chevron', 16)}</span>
        </button>

        <div class="v10-sc-rail-body">
          <div class="v10-sc-rail-head">
            <div>
              <span class="v10-sc-rail-kicker">TARGET VOCAB · ${words.length} WORDS</span>
              <h3 class="v10-sc-rail-title">本场目标考纲词卡</h3>
            </div>
            <span class="v10-sc-rail-hint">点词听音</span>
          </div>

          <div class="v10-sc-rail-list">
            ${words.map(w => {
              const isCurrentTarget = targetLower && String(w.word).toLowerCase() === targetLower;
              return `
                <div class="v10-sc-rail-word ${isCurrentTarget ? 'is-target' : ''}">
                  <div class="v10-sc-rail-word-top">
                    <div class="v10-sc-rail-word-main">
                      <strong class="v10-sc-rail-en">${escapeHtml(w.word)}</strong>
                      <span class="v10-sc-rail-pos">${escapeHtml(w.pos)}</span>
                      ${isCurrentTarget ? '<span class="v10-sc-target-tag">本回合</span>' : ''}
                    </div>
                    <button type="button" class="v10-sc-audio-btn is-icon-only" data-sc-speak-word="${escapeHtml(w.word)}" title="朗读 ${escapeHtml(w.word)}" aria-label="朗读 ${escapeHtml(w.word)}">
                      ${iconSvg('speaker', 13)}
                    </button>
                  </div>
                  <div class="v10-sc-rail-ipa">${escapeHtml(w.phonetic)}</div>
                  <div class="v10-sc-rail-zh">${escapeHtml(w.zh)}</div>
                  ${w.collocation ? `<div class="v10-sc-rail-colloc">${escapeHtml(w.collocation)}</div>` : ''}
                </div>
              `;
            }).join('')}
          </div>

          <div class="v10-sc-rail-foot">
            <button type="button" class="v10-sc-btn v10-sc-btn-secondary v10-sc-rail-battle-btn" data-sc-battle="1">
              ${iconSvg('blade', 14)}
              <span>用本场词开词锋对决</span>
            </button>
          </div>
        </div>
      </aside>
    `;
  }

  function renderComposerModeSwitchHtml(turn, ts) {
    if (turn.type === 'cloze') {
      return `
        <div class="v10-sc-mode-switch" role="group" aria-label="作答方式切换">
          <button type="button" class="v10-sc-seg ${!ts.aiFreeMode && !ts.spellingMode ? 'is-active' : ''}" data-sc-spellmode="0">选项 (1–${ts.optionOrder.length})</button>
          <button type="button" class="v10-sc-seg ${!ts.aiFreeMode && ts.spellingMode ? 'is-active' : ''}" data-sc-spellmode="1">手拼 +2</button>
          <button type="button" class="v10-sc-seg v10-sc-seg-ai ${ts.aiFreeMode ? 'is-active' : ''}" data-sc-aimode="1">✦ AI 自由开口</button>
        </div>
      `;
    }
    if (turn.type === 'builder') {
      return `
        <div class="v10-sc-mode-switch" role="group" aria-label="作答方式切换">
          <button type="button" class="v10-sc-seg ${!ts.aiFreeMode ? 'is-active' : ''}" data-sc-aimode="0">词块重组</button>
          <button type="button" class="v10-sc-seg v10-sc-seg-ai ${ts.aiFreeMode ? 'is-active' : ''}" data-sc-aimode="1">✦ AI 自由开口</button>
        </div>
      `;
    }
    return `
      <div class="v10-sc-mode-switch" role="group" aria-label="作答方式切换">
        <button type="button" class="v10-sc-seg ${!ts.aiFreeMode ? 'is-active' : ''}" data-sc-aimode="0">选句排雷 (1–${ts.optionOrder.length})</button>
        <button type="button" class="v10-sc-seg v10-sc-seg-ai ${ts.aiFreeMode ? 'is-active' : ''}" data-sc-aimode="1">✦ AI 自由开口</button>
      </div>
    `;
  }

  function renderAiFreeReplyComposerHtml(turn, ts) {
    const sc = state.scenario;
    const auth = getAuthState();
    const est = estimateFreeReplyCost({
      scenario: sc,
      turn,
      userReply: ts.aiFreeInput,
      history: state.history
    });
    const streamPreview = stripTrailingJsonBlock(ts.aiFreeRawText);

    const recommendedWords = [];
    if (turn.targetWord) {
      recommendedWords.push({
        word: turn.targetWord,
        zh: findVocabWord(sc, turn.targetWord)?.zh || '',
        isPrimary: true
      });
    }
    for (const w of (sc?.vocabWords || [])) {
      if (!w?.word) continue;
      if (recommendedWords.some((r) => r.word.toLowerCase() === w.word.toLowerCase())) continue;
      recommendedWords.push({ word: w.word, zh: w.zh || '', isPrimary: false });
      if (recommendedWords.length >= 3) break;
    }

    return `
      <section class="v10-sc-composer v10-sc-composer-ai" aria-label="AI 自由开口评阅作答区">
        <div class="v10-sc-composer-head">
          <div class="v10-sc-composer-tags">
            <span class="v10-sc-type-pill type-ai">✦ AI 自由开口</span>
            <span class="v10-sc-grammar-tag">${escapeHtml(turn.grammarPoint)}</span>
          </div>
          ${renderComposerModeSwitchHtml(turn, ts)}
        </div>

        ${renderCompactAiMetaBar({
          selectId: 'v10-sc-free-model',
          estimateText: est.label,
          estimateAttr: 'data-sc-free-estimate',
          streaming: ts.aiFreeStreaming,
          compact: true
        })}

        <p class="v10-sc-prompt-hint"><strong>回应目标：</strong>${escapeHtml(turn.intentZh || turn.promptHint)}</p>

        <div class="v10-sc-ai-assist-row">
          <div class="v10-sc-ai-chips-group">
            <span class="v10-sc-ai-chips-lbl">推荐目标词（点击插入）：</span>
            ${recommendedWords.map((w) => `
              <button
                type="button"
                class="v10-sc-ai-word-insert ${w.isPrimary ? 'is-primary' : ''}"
                data-sc-insert-free-word="${escapeHtml(w.word)}"
                title="${escapeHtml(w.zh || '点击插入到输入框')}"
                ${ts.aiFreeStreaming ? 'disabled' : ''}
              >
                <span>+ ${escapeHtml(w.word)}</span>
              </button>
            `).join('')}
          </div>
          <button
            type="button"
            class="v10-sc-link-btn v10-sc-ai-try-btn"
            data-sc-fill-chinglish="1"
            ${ts.aiFreeStreaming ? 'disabled' : ''}
          >
            ✨ 填入中式表达试改
          </button>
        </div>

        <div class="v10-sc-ai-input-wrap">
          <textarea
            id="v10-sc-free-input"
            class="v10-sc-ai-textarea"
            rows="3"
            placeholder="用你自己的英语直接回应 ${escapeHtml(sc?.npcName || 'NPC')}（建议自然融入 ${escapeHtml(turn.targetWord || '目标词')}，Ctrl/Cmd + Enter 发送）..."
            ${ts.aiFreeStreaming ? 'disabled' : ''}
          >${escapeHtml(ts.aiFreeInput)}</textarea>
        </div>

        <div class="v10-sc-ai-submit-row">
          <span class="v10-sc-ai-shortcut-hint">Ctrl/Cmd + Enter 发送 · 命中目标词额外 +2 地道度</span>
          ${ts.aiFreeStreaming ? `
            <button type="button" class="v10-sc-btn v10-sc-btn-danger" data-sc-ai-abort="1">
              ⏹ 停止生成
            </button>
          ` : `
            <button
              type="button"
              class="v10-btn-primary v10-btn-sm v10-sc-ai-send-btn"
              data-sc-submit-free="1"
            >
              <span>⚡ ${auth.connected ? '发送给 NPC 并请 AI 评阅' : '一键授权并发送 AI 评阅'}</span>
              <span class="v10-sc-ai-btn-sub">${escapeHtml(est.preset.rate)} · ~${est.estTotal} tok</span>
            </button>
          `}
        </div>

        ${ts.aiFreeStreaming ? `
          <div class="v10-sc-ai-stream-box" role="status" aria-live="polite">
            <div class="v10-sc-ai-stream-head">
              <span class="v10-sc-ai-pulse-dot" aria-hidden="true"></span>
              <strong>${escapeHtml(sc?.npcName || 'NPC')} 正在回应并生成 AI 精评…</strong>
            </div>
            <p class="v10-sc-ai-stream-body" data-sc-free-stream-body>${
              streamPreview.previewText
                ? escapeHtml(streamPreview.previewText)
                : '正在流式接收 NPC 动态接话…'
            }</p>
            <div class="v10-sc-ai-json-hint ${streamPreview.hasJsonStarted ? '' : 'is-hidden'}" data-sc-free-json-hint>
              正在封装评分、逐条纠偏与母语升格表达…
            </div>
          </div>
        ` : ''}

        ${renderAiErrorRecoveryHtml(ts.aiFreeError, 'free-reply')}
      </section>
    `;
  }

  function renderComposerHtml(turn, ts) {
    if (ts.aiFreeMode) {
      return renderAiFreeReplyComposerHtml(turn, ts);
    }

    const meta = getTurnTypeMeta(turn.type);

    if (turn.type === 'cloze') {
      const parts = String(turn.template || '').split('___');
      const blankPreview = ts.spellingMode
        ? (ts.spellingInput ? escapeHtml(ts.spellingInput) : '输入英文词')
        : '________';

      const templateHtml = parts.length >= 2
        ? `${escapeHtml(parts[0])}<span class="v10-sc-blank-slot ${ts.spellingMode ? 'is-typing' : ''}">${blankPreview}</span>${escapeHtml(parts.slice(1).join('___'))}`
        : escapeHtml(turn.template);

      const expectedWord = String(turn.answerWord || turn.options[turn.answerIndex] || '');
      const hintMask = expectedWord.length > 2
        ? `${expectedWord[0]}${'·'.repeat(Math.max(1, expectedWord.length - 2))}${expectedWord[expectedWord.length - 1]} (${expectedWord.length} 字母)`
        : `${expectedWord[0] || ''} (${expectedWord.length} 字母)`;

      return `
        <section class="v10-sc-composer" aria-label="你的回应作答区">
          <div class="v10-sc-composer-head">
            <div class="v10-sc-composer-tags">
              <span class="v10-sc-type-pill ${meta.badgeCls}">${meta.label}</span>
              <span class="v10-sc-grammar-tag">${escapeHtml(turn.grammarPoint)}</span>
            </div>
            ${renderComposerModeSwitchHtml(turn, ts)}
          </div>

          <p class="v10-sc-prompt-hint"><strong>回应目标：</strong>${escapeHtml(turn.promptHint)}</p>
          <div class="v10-sc-cloze-sentence">${templateHtml}</div>

          ${!ts.spellingMode ? `
            <div class="v10-sc-opt-grid">
              ${ts.optionOrder.map((origIdx, dispIdx) => `
                <button type="button" class="v10-sc-opt-btn" data-sc-opt="${dispIdx}">
                  <kbd class="v10-sc-kbd">${dispIdx + 1}</kbd>
                  <span class="v10-sc-opt-text">${escapeHtml(turn.options[origIdx])}</span>
                </button>
              `).join('')}
            </div>
          ` : `
            <div class="v10-sc-spell-box">
              <div class="v10-sc-spell-row">
                <input
                  type="text"
                  class="v10-sc-spell-input"
                  id="v9-sc-spell-input"
                  value="${escapeHtml(ts.spellingInput)}"
                  placeholder="拼写空白处英文单词，按 Enter 提交..."
                  autocomplete="off"
                  autocapitalize="off"
                  spellcheck="false"
                />
                <button type="button" class="v10-btn-primary v10-btn-sm" data-sc-submit-spell="1">提交拼写</button>
              </div>
              <div class="v10-sc-spell-foot">
                ${ts.spellingHintRevealed
                  ? `<span class="v10-sc-spell-hint-text">词形提示：<code>${escapeHtml(hintMask)}</code></span>`
                  : `<button type="button" class="v10-sc-link-btn" data-sc-reveal-hint="1">显示首尾字母提示</button>`
                }
                <span class="v10-sc-spell-tip">手拼答对额外 +2 地道度</span>
              </div>
            </div>
          `}
        </section>
      `;
    }

    if (turn.type === 'builder') {
      const pool = turn.shuffled || turn.chunks || [];
      const selectedSet = new Set(ts.builderSelected);
      const allPlaced = ts.builderSelected.length === pool.length;

      return `
        <section class="v10-sc-composer" aria-label="词块重组作答区">
          <div class="v10-sc-composer-head">
            <div class="v10-sc-composer-tags">
              <span class="v10-sc-type-pill ${meta.badgeCls}">${meta.label}</span>
              <span class="v10-sc-grammar-tag">${escapeHtml(turn.grammarPoint)}</span>
              <span class="v10-sc-builder-count">已拼 ${ts.builderSelected.length} / ${pool.length}</span>
            </div>
            ${renderComposerModeSwitchHtml(turn, ts)}
          </div>

          <p class="v10-sc-prompt-hint"><strong>表达意图：</strong>${escapeHtml(turn.intentZh || turn.promptHint)}</p>

          <div class="v10-sc-builder-tray ${ts.builderSelected.length > 0 ? 'has-items' : ''}" aria-label="已拼接英文句子">
            ${ts.builderSelected.length === 0
              ? '<span class="v10-sc-builder-placeholder">按地道英语语序依次点选下方词块（点击已选词块可撤回）</span>'
              : ts.builderSelected.map((poolIdx, pos) => `
                  <button type="button" class="v10-sc-chunk is-placed" data-sc-remove-chunk="${pos}">
                    ${escapeHtml(pool[poolIdx])}
                  </button>
                `).join('')
            }
          </div>

          <div class="v10-sc-chunk-pool" aria-label="候选词块">
            ${pool.map((chunk, idx) => `
              <button type="button" class="v10-sc-chunk ${selectedSet.has(idx) ? 'is-used' : ''}" data-sc-add-chunk="${idx}" ${selectedSet.has(idx) ? 'disabled' : ''}>
                ${escapeHtml(chunk)}
              </button>
            `).join('')}
          </div>

          <div class="v10-sc-builder-actions">
            <div class="v10-sc-builder-left">
              <button type="button" class="v10-sc-btn v10-sc-btn-ghost" data-sc-builder-undo="1" ${ts.builderSelected.length === 0 ? 'disabled' : ''}>撤回</button>
              <button type="button" class="v10-sc-btn v10-sc-btn-ghost" data-sc-builder-reset="1" ${ts.builderSelected.length === 0 ? 'disabled' : ''}>重置</button>
            </div>
            <button type="button" class="v10-btn-primary v10-btn-sm" data-sc-builder-submit="1" ${allPlaced ? '' : 'disabled'}>
              确认发送回复
            </button>
          </div>
        </section>
      `;
    }

    // type === 'polish' (Chinglish avoidance)
    return `
      <section class="v10-sc-composer" aria-label="地道表达排雷区">
        <div class="v10-sc-composer-head">
          <div class="v10-sc-composer-tags">
            <span class="v10-sc-type-pill ${meta.badgeCls}">${meta.label}</span>
            <span class="v10-sc-grammar-tag">${escapeHtml(turn.grammarPoint)}</span>
          </div>
          ${renderComposerModeSwitchHtml(turn, ts)}
        </div>

        <p class="v10-sc-prompt-hint"><strong>沟通目标：</strong>${escapeHtml(turn.promptHint)}</p>

        <div class="v10-sc-chinglish-box">
          <div class="v10-sc-chinglish-head">
            <span class="v10-sc-chinglish-dot" aria-hidden="true"></span>
            <span class="v10-sc-chinglish-label">中式直译避坑 · 避免这样说</span>
          </div>
          <div class="v10-sc-chinglish-text">${escapeHtml(turn.chinglish)}</div>
          ${turn.chinglishNote ? `<div class="v10-sc-chinglish-note">${escapeHtml(turn.chinglishNote)}</div>` : ''}
        </div>

        <div class="v10-sc-polish-list">
          ${ts.optionOrder.map((origIdx, dispIdx) => `
            <button type="button" class="v10-sc-polish-opt" data-sc-opt="${dispIdx}">
              <kbd class="v10-sc-kbd">${dispIdx + 1}</kbd>
              <span class="v10-sc-polish-text">${escapeHtml(turn.options[origIdx])}</span>
            </button>
          `).join('')}
        </div>
      </section>
    `;
  }

  function renderFeedbackHtml(sc, turn, ts) {
    const isLast = state.turnIndex + 1 >= sc.turns.length;
    const wordObj = findVocabWord(sc, turn.targetWord);
    const alreadySaved = ts.savedWord || (turn.targetWord && state.savedWords.has(turn.targetWord.toLowerCase()));
    const modelEnHtml = highlightScenarioVocab(turn.fullReplyEn, sc.vocabWords, turn.targetWord);

    if (ts.aiEval) {
      const ev = ts.aiEval;
      const npcFollowHtml = highlightScenarioVocab(ev.npcFollowUpEn, sc.vocabWords, turn.targetWord);
      const upgradeHtml = highlightScenarioVocab(ev.nativeUpgrade, sc.vocabWords, turn.targetWord);
      return `
        <section class="v10-sc-feedback v10-sc-feedback-ai ${ts.isCorrect ? 'is-correct' : 'is-review'}" aria-live="polite">
          <div class="v10-sc-feedback-head">
            <div class="v10-sc-feedback-status">
              <span class="v10-sc-status-dot" aria-hidden="true"></span>
              <strong>✦ AI 自由开口评阅 · ${ts.isCorrect ? '沟通自然到位' : '已为你打磨地道升级版'}</strong>
            </div>
            <span class="v10-sc-delta-pill">+${ts.pointsEarned} 地道度</span>
          </div>

          <div class="v10-sc-ai-npc-followup">
            <div class="v10-sc-model-top">
              <span class="v10-sc-ai-followup-kicker">${escapeHtml(sc.npcName)} · 动态接话</span>
              <div class="v10-sc-audio-group">
                <button type="button" class="v10-sc-audio-btn" data-sc-speak-line="${escapeHtml(ev.npcFollowUpEn)}" title="常速朗读 NPC 接话">
                  ${iconSvg('speaker', 13)}
                  <span>朗读</span>
                </button>
                <button type="button" class="v10-sc-audio-btn" data-sc-speak-slow="${escapeHtml(ev.npcFollowUpEn)}" title="0.72× 慢读">
                  ${iconSvg('slow', 13)}
                  <span>慢读</span>
                </button>
              </div>
            </div>
            <p class="v10-sc-model-en">${npcFollowHtml}</p>
            ${ev.npcFollowUpZh ? `<p class="v10-sc-model-zh">${escapeHtml(ev.npcFollowUpZh)}</p>` : ''}
          </div>

          <div class="v10-sc-ai-score-strip">
            <span class="v10-sc-ai-score-pill">沟通达成 <strong>${ev.communicativeScore}</strong>/100</span>
            <span class="v10-sc-ai-score-pill">表达地道 <strong>${ev.naturalnessScore}</strong>/100</span>
            ${turn.targetWord ? `
              <span class="v10-sc-ai-target-pill ${ev.usedTargetWord ? 'is-hit' : ''}">
                ${ev.usedTargetWord
                  ? `✓ 命中目标词 ${escapeHtml(turn.targetWord)} (+2)`
                  : `建议融入目标词：${escapeHtml(turn.targetWord)}`}
              </span>
            ` : ''}
          </div>

          <p class="v10-sc-explanation"><strong>AI 精评：</strong>${escapeHtml(ev.feedback)}</p>

          ${Array.isArray(ev.fixes) && ev.fixes.length > 0 ? `
            <div class="v10-sc-ai-fixes">
              <div class="v10-sc-ai-fixes-lbl">逐条纠偏建议</div>
              <ul class="v10-sc-ai-fixes-list">
                ${ev.fixes.map((fx) => `<li>${escapeHtml(fx)}</li>`).join('')}
              </ul>
            </div>
          ` : ''}

          <div class="v10-sc-model-reply">
            <div class="v10-sc-model-top">
              <span class="v10-sc-model-kicker">✦ 母语升格表达</span>
              <div class="v10-sc-audio-group">
                <button type="button" class="v10-sc-audio-btn" data-sc-speak-line="${escapeHtml(ev.nativeUpgrade)}" title="常速朗读升格表达">
                  ${iconSvg('speaker', 13)}
                  <span>朗读</span>
                </button>
                <button type="button" class="v10-sc-audio-btn" data-sc-speak-slow="${escapeHtml(ev.nativeUpgrade)}" title="0.72× 慢速跟读">
                  ${iconSvg('slow', 13)}
                  <span>慢读</span>
                </button>
              </div>
            </div>
            <p class="v10-sc-model-en">${upgradeHtml}</p>
            ${ev.nativeUpgradeZh ? `<p class="v10-sc-model-zh">${escapeHtml(ev.nativeUpgradeZh)}</p>` : ''}
          </div>

          <details class="v10-sc-ai-ref-details">
            <summary>查看本回合经典参考句与考点（${escapeHtml(turn.takeaway)}）</summary>
            <div class="v10-sc-ai-ref-body">
              <p class="v10-sc-line-en">${modelEnHtml}</p>
              <p class="v10-sc-line-zh">${escapeHtml(turn.fullReplyZh)}</p>
              <p class="v10-sc-ai-ref-note"><strong>语法要点：</strong>${escapeHtml(turn.grammarPoint)} · ${escapeHtml(turn.explanation)}</p>
            </div>
          </details>

          <div class="v10-sc-feedback-foot">
            ${turn.targetWord && typeof options.onSaveMistakeWord === 'function' ? `
              <button type="button" class="v10-sc-btn v10-sc-btn-ghost ${alreadySaved ? 'is-saved' : ''}" data-sc-save-word="${escapeHtml(turn.targetWord)}" ${alreadySaved ? 'disabled' : ''}>
                ${alreadySaved ? iconSvg('check', 14) : iconSvg('bookmark', 14)}
                <span>${alreadySaved
                  ? `已收录「${escapeHtml(turn.targetWord)}」`
                  : `收录「${escapeHtml(turn.targetWord)}」${wordObj ? `· ${escapeHtml(wordObj.zh.split('；')[0])}` : ''}`
                }</span>
              </button>
            ` : '<span></span>'}

            <button type="button" class="v10-btn-primary v10-btn-sm" data-sc-next="1">
              <span>${isLast ? '查看通关复盘' : '下一回合'}</span>
              <kbd class="v10-sc-btn-kbd">Enter</kbd>
            </button>
          </div>
        </section>
      `;
    }

    return `
      <section class="v10-sc-feedback ${ts.isCorrect ? 'is-correct' : 'is-review'}" aria-live="polite">
        <div class="v10-sc-feedback-head">
          <div class="v10-sc-feedback-status">
            <span class="v10-sc-status-dot" aria-hidden="true"></span>
            <strong>${ts.isCorrect ? (ts.usedSpelling ? '手拼破关 · 地道表达精准命中' : '表达地道 · 地道度提升') : '避坑纠偏 · 已解锁母语级地道说法'}</strong>
          </div>
          <span class="v10-sc-delta-pill">+${ts.pointsEarned} 地道度</span>
        </div>

        ${!ts.isCorrect ? `
          <div class="v10-sc-diff-note">
            <span class="v10-sc-diff-lbl">你的回答</span>
            <span class="v10-sc-diff-val">${escapeHtml(ts.userReplyText)}</span>
          </div>
        ` : ''}

        <div class="v10-sc-model-reply">
          <div class="v10-sc-model-top">
            <span class="v10-sc-model-kicker">母语地道表达</span>
            <div class="v10-sc-audio-group">
              <button type="button" class="v10-sc-audio-btn" data-sc-speak-line="${escapeHtml(turn.fullReplyEn)}" title="常速朗读整句">
                ${iconSvg('speaker', 13)}
                <span>朗读</span>
              </button>
              <button type="button" class="v10-sc-audio-btn" data-sc-speak-slow="${escapeHtml(turn.fullReplyEn)}" title="0.72× 慢速跟读">
                ${iconSvg('slow', 13)}
                <span>慢读</span>
              </button>
            </div>
          </div>
          <p class="v10-sc-model-en">${modelEnHtml}</p>
          <p class="v10-sc-model-zh">${escapeHtml(turn.fullReplyZh)}</p>
        </div>

        <div class="v10-sc-breakdown-grid">
          <div class="v10-sc-bk-item">
            <span class="v10-sc-bk-lbl">语法与避坑要点</span>
            <span class="v10-sc-bk-val">${escapeHtml(turn.grammarPoint)}</span>
          </div>
          <div class="v10-sc-bk-item">
            <span class="v10-sc-bk-lbl">核心地道搭配</span>
            <span class="v10-sc-bk-val v10-sc-bk-code">${escapeHtml(turn.takeaway)}</span>
          </div>
        </div>

        <p class="v10-sc-explanation">${escapeHtml(turn.explanation)}</p>

        <div class="v10-sc-feedback-foot">
          ${turn.targetWord && typeof options.onSaveMistakeWord === 'function' ? `
            <button type="button" class="v10-sc-btn v10-sc-btn-ghost ${alreadySaved ? 'is-saved' : ''}" data-sc-save-word="${escapeHtml(turn.targetWord)}" ${alreadySaved ? 'disabled' : ''}>
              ${alreadySaved ? iconSvg('check', 14) : iconSvg('bookmark', 14)}
              <span>${alreadySaved
                ? `已收录「${escapeHtml(turn.targetWord)}」`
                : `收录「${escapeHtml(turn.targetWord)}」${wordObj ? `· ${escapeHtml(wordObj.zh.split('；')[0])}` : ''}`
              }</span>
            </button>
          ` : '<span></span>'}

          <button type="button" class="v10-btn-primary v10-btn-sm" data-sc-next="1">
            <span>${isLast ? '查看通关复盘' : '下一回合'}</span>
            <kbd class="v10-sc-btn-kbd">Enter</kbd>
          </button>
        </div>
      </section>
    `;
  }

  function renderStageHtml() {
    const sc = state.scenario;
    const turn = currentTurn();
    const ts = state.turnState;
    if (!sc || !turn || !ts) return renderPlazaHtml();

    const tier = getRapportTier(state.rapport);
    const totalTurns = sc.turns.length;
    const completedTurns = state.history.length;
    const progressPct = Math.round(((ts.answered ? completedTurns : state.turnIndex) / totalTurns) * 100);

    const stepsHtml = sc.turns.map((_, idx) => {
      const done = state.history[idx];
      let cls = '';
      if (done) cls = done.isCorrect ? 'is-done' : 'is-reviewed';
      else if (idx === state.turnIndex) cls = 'is-current';
      return `<span class="v10-sc-step-seg ${cls}" title="Turn ${idx + 1}"></span>`;
    }).join('');

    const pastHistory = state.history.slice(0, state.turnIndex);
    const historyHtml = pastHistory.length > 0 ? `
      <div class="v10-sc-history" aria-label="历史对话回合">
        ${pastHistory.map((item, idx) => `
          <div class="v10-sc-history-pair">
            <div class="v10-sc-msg v10-sc-msg-npc is-past">
              <span class="v10-sc-avatar-xs">${escapeHtml(sc.npcInitials)}</span>
              <div class="v10-sc-bubble">
                <div class="v10-sc-bubble-top">
                  <span class="v10-sc-speaker">${escapeHtml(sc.npcName)} · Turn ${idx + 1}</span>
                  <button type="button" class="v10-sc-audio-btn is-icon-only" data-sc-speak-line="${escapeHtml(item.turn.npcLine)}" aria-label="重听第 ${idx + 1} 回合 NPC 发言">
                    ${iconSvg('speaker', 13)}
                  </button>
                </div>
                <p class="v10-sc-line-en">${escapeHtml(item.turn.npcLine)}</p>
                ${state.showZh ? `<p class="v10-sc-line-zh">${escapeHtml(item.turn.npcZh)}</p>` : ''}
              </div>
            </div>
            <div class="v10-sc-msg v10-sc-msg-user is-past">
              <div class="v10-sc-bubble is-user">
                <div class="v10-sc-bubble-top">
                  <span class="v10-sc-speaker">你 · ${item.aiEval ? '✦ AI 自由开口' : (item.isCorrect ? '地道回应' : '标准纠偏')}</span>
                  <button type="button" class="v10-sc-audio-btn is-icon-only" data-sc-speak-line="${escapeHtml(item.aiEval?.nativeUpgrade || item.turn.fullReplyEn)}" aria-label="重听标准回复">
                    ${iconSvg('speaker', 13)}
                  </button>
                </div>
                <p class="v10-sc-line-en">${escapeHtml(item.aiEval ? item.userReply : item.turn.fullReplyEn)}</p>
                ${state.showZh ? `<p class="v10-sc-line-zh">${escapeHtml(item.aiEval ? (item.aiEval.nativeUpgrade ? `升格：${item.aiEval.nativeUpgrade}` : item.turn.fullReplyZh) : item.turn.fullReplyZh)}</p>` : ''}
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    ` : '';

    const showCurrentNpcZh = state.showZh || ts.peekNpcZh;
    const npcHighlightedHtml = highlightScenarioVocab(turn.npcLine, sc.vocabWords, turn.targetWord);

    return `
      <section class="v10-sc-stage ${!state.voiceEnabled ? 'is-voice-muted' : ''}">
        <!-- Compact Focus Top Control Bar -->
        <header class="v10-sc-stage-bar">
          <div class="v10-sc-stage-left">
            <button type="button" class="v10-sc-btn v10-sc-btn-ghost v10-sc-back-btn" data-sc-back="1">
              ${iconSvg('back', 14)}
              <span>场景大厅</span>
            </button>
            <div class="v10-sc-stage-identity">
              <h2 class="v10-sc-stage-title">${escapeHtml(sc.title)}</h2>
              <div class="v10-sc-stage-progress-row">
                <span class="v10-sc-turn-badge">Turn ${state.turnIndex + 1}/${totalTurns}</span>
                <div class="v10-sc-steps" role="progressbar" aria-valuenow="${progressPct}" aria-valuemin="0" aria-valuemax="100" aria-label="场景回合进度">
                  ${stepsHtml}
                </div>
              </div>
            </div>
          </div>

          <div class="v10-sc-stage-right">
            <div class="v10-sc-rapport ${tier.cls}">
              <div class="v10-sc-rapport-top">
                <span>地道度</span>
                <strong>${state.rapport}% · ${tier.label}</strong>
              </div>
              <div class="v10-sc-rapport-track">
                <div class="v10-sc-rapport-fill" style="width: ${state.rapport}%"></div>
              </div>
            </div>

            <div class="v10-sc-stage-toggles">
              <button type="button" class="lb-inpage-listen-btn" data-sc-listen="sc-${escapeHtml(sc.id)}" title="播放本场双声优情景广播剧（锁屏/蓝牙可播）">
                <span>🎧 听广播剧</span>
              </button>
              <button type="button" class="v10-sc-ctrl-btn ${state.showZh ? 'is-active' : ''}" data-sc-toggle-zh="1" title="切换中文译文显示" aria-pressed="${state.showZh ? 'true' : 'false'}">
                ${iconSvg('translate', 14)}
                <span>译文</span>
              </button>
              <button type="button" class="v10-sc-ctrl-btn ${state.voiceEnabled ? 'is-active' : ''}" data-sc-toggle-voice="1" title="切换场景朗读开关" aria-pressed="${state.voiceEnabled ? 'true' : 'false'}">
                ${state.voiceEnabled ? iconSvg('speaker', 14) : iconSvg('speaker-off', 14)}
                <span>${state.voiceEnabled ? '朗读开' : '已静音'}</span>
              </button>
            </div>
          </div>
        </header>

        <!-- Asymmetric Two-Column Theatre Workspace -->
        <div class="v10-sc-theatre-grid">
          <div class="v10-sc-theatre-main">
            <div class="v10-sc-context-strip">
              <span class="v10-sc-ctx-item"><strong>场景地点</strong>${escapeHtml(sc.setting)}</span>
              <span class="v10-sc-ctx-sep" aria-hidden="true">·</span>
              <span class="v10-sc-ctx-item"><strong>本场任务</strong>${escapeHtml(sc.goal)}</span>
            </div>

            ${historyHtml}

            <!-- Featured Current NPC Speech Card -->
            <div class="v10-sc-dialogue-active">
              <article class="v10-sc-npc-card">
                <div class="v10-sc-npc-head">
                  <div class="v10-sc-npc-id">
                    <span class="v10-sc-avatar-md">${escapeHtml(sc.npcInitials)}</span>
                    <div class="v10-sc-npc-meta">
                      <span class="v10-sc-npc-name">${escapeHtml(sc.npcName)}</span>
                      <span class="v10-sc-npc-role">${escapeHtml(sc.npcRole)}</span>
                    </div>
                  </div>
                  <div class="v10-sc-audio-group">
                    <button type="button" class="v10-sc-audio-btn" data-sc-speak-line="${escapeHtml(turn.npcLine)}" title="常速朗读 NPC 台词">
                      ${iconSvg('speaker', 13)}
                      <span>朗读</span>
                    </button>
                    <button type="button" class="v10-sc-audio-btn" data-sc-speak-slow="${escapeHtml(turn.npcLine)}" title="0.72× 慢速朗读">
                      ${iconSvg('slow', 13)}
                      <span>慢读</span>
                    </button>
                  </div>
                </div>

                <p class="v10-sc-npc-en">${npcHighlightedHtml}</p>
                ${showCurrentNpcZh
                  ? `<p class="v10-sc-npc-zh">${escapeHtml(turn.npcZh)}</p>`
                  : `<button type="button" class="v10-sc-link-btn" data-sc-peek-zh="1">查看本句中文译文</button>`
                }
              </article>

              ${ts.answered ? `
                <div class="v10-sc-msg v10-sc-msg-user is-current">
                  <div class="v10-sc-bubble is-user ${ts.isCorrect ? 'is-user-ok' : 'is-user-fix'}">
                    <div class="v10-sc-bubble-top">
                      <span class="v10-sc-speaker">你的回应${ts.aiEval ? ' · ✦ AI 自由开口' : (ts.usedSpelling ? ' · 手拼模式' : '')}</span>
                      <span class="v10-sc-mini-tag ${ts.isCorrect ? 'ok' : 'fix'}">${ts.aiEval ? `${ts.aiEval.naturalnessScore} 分` : (ts.isCorrect ? '表达地道' : '已纠偏')}</span>
                    </div>
                    <p class="v10-sc-line-en">${escapeHtml(ts.userReplyText)}</p>
                  </div>
                </div>
              ` : ''}
            </div>

            ${ts.answered ? renderFeedbackHtml(sc, turn, ts) : renderComposerHtml(turn, ts)}
          </div>

          ${renderVocabRailHtml(sc, turn.targetWord)}
        </div>
      </section>
    `;
  }

  function renderSummaryHtml() {
    const sc = state.scenario;
    if (!sc) return renderPlazaHtml();

    const stars = calcStars(state.rapport);
    const tier = getRapportTier(state.rapport);
    const correctCount = state.history.filter(h => h.isCorrect).length;
    const spellingCleared = state.history.filter(h => h.usedSpelling && h.isCorrect).length;
    const aiFreeTurns = state.history.filter(h => h.aiEval);
    const nextId = pickNextScenarioId(sc.id);
    const nextScenario = getScenarioById(nextId);
    const nextShortTitle = nextScenario ? nextScenario.title.split(' · ')[0] : '';
    const vocabWords = sc.vocabWords || [];

    const starHeadline = stars === 3
      ? '完美通关 · 表达地道从容'
      : stars === 2
        ? '顺利达成 · 沟通自然清晰'
        : '演练完成 · 已解锁核心地道表达';

    return `
      <section class="v10-sc-debrief">
        <header class="v10-sc-debrief-hero">
          <div class="v10-sc-debrief-top">
            <div class="v10-sc-debrief-copy">
              <div class="v10-eyebrow">SCENARIO DEBRIEF · 实战通关复盘</div>
              <h2 class="v10-sc-debrief-title">${escapeHtml(starHeadline)}</h2>
              <p class="v10-sc-debrief-sub">${escapeHtml(sc.title)} · ${escapeHtml(sc.enTitle)}</p>
            </div>
            <div class="v10-sc-score-badge ${tier.cls}">
              <div class="v10-sc-score-big">${state.rapport}<small>/100</small></div>
              <div class="v10-sc-score-meta">
                <span>${tier.label}</span>
                ${renderStarsMarkup(stars, 3)}
              </div>
            </div>
          </div>

          <div class="v10-sc-debrief-kpis">
            <div class="v10-sc-debrief-kpi">
              <strong>${state.rapport}%</strong>
              <span>地道度得分</span>
            </div>
            <div class="v10-sc-debrief-kpi">
              <strong>${correctCount}<small>/${sc.turns.length}</small></strong>
              <span>首答命中回合</span>
            </div>
            <div class="v10-sc-debrief-kpi">
              <strong>${aiFreeTurns.length > 0 ? aiFreeTurns.length : spellingCleared}</strong>
              <span>${aiFreeTurns.length > 0 ? '✦ AI 自由开口次数' : '手拼破关次数'}</span>
            </div>
            <div class="v10-sc-debrief-kpi">
              <strong>${vocabWords.length}</strong>
              <span>实战考纲词汇</span>
            </div>
          </div>

          <div class="v10-sc-debrief-actions">
            ${nextScenario ? `
              <button type="button" class="v10-btn-primary" data-sc-open="${escapeHtml(nextScenario.id)}">
                <span>挑战下一场景：${escapeHtml(nextShortTitle)}</span>
                <span class="v10-arrow" aria-hidden="true">→</span>
              </button>
            ` : ''}
            <button type="button" class="v10-btn-secondary" data-sc-back="1">返回场景大厅</button>
            <button type="button" class="v10-btn-secondary" data-sc-open="${escapeHtml(sc.id)}">重刷本场</button>
            <button type="button" class="v10-sc-btn v10-sc-btn-ghost" data-sc-battle="1">
              ${iconSvg('blade', 14)}
              <span>用本场词开词锋对决</span>
            </button>
          </div>
        </header>

        ${aiFreeTurns.length > 0 ? `
          <section class="v10-sc-debrief-card v10-sc-debrief-ai-card">
            <div class="v10-sc-debrief-card-head">
              <div>
                <h3>✦ 本局 AI 自由开口 · 母语升格金句（${aiFreeTurns.length} 句）</h3>
                <p>对比你的自由英语表达与 AI 母语级升格句，反复跟读内化地道表达</p>
              </div>
            </div>

            <ol class="v10-sc-phrase-list">
              ${aiFreeTurns.map((h, idx) => `
                <li class="v10-sc-phrase-item v10-sc-rp-upgrade-item">
                  <span class="v10-sc-phrase-num">AI0${idx + 1}</span>
                  <div class="v10-sc-phrase-content">
                    <div class="v10-sc-rp-yours-line">
                      <span class="v10-sc-rp-tag-yours">你的表达</span>
                      <span>${escapeHtml(h.userReply)}</span>
                    </div>
                    <div class="v10-sc-phrase-en">${highlightScenarioVocab(h.aiEval.nativeUpgrade, vocabWords, h.turn?.targetWord)}</div>
                    ${h.aiEval.nativeUpgradeZh ? `<div class="v10-sc-phrase-zh">${escapeHtml(h.aiEval.nativeUpgradeZh)}</div>` : ''}
                    <div class="v10-sc-phrase-meta">
                      <span class="v10-sc-phrase-takeaway">沟通 ${h.aiEval.communicativeScore} · 地道 ${h.aiEval.naturalnessScore}</span>
                      <span class="v10-sc-phrase-gp">${escapeHtml(h.aiEval.feedback)}</span>
                    </div>
                  </div>
                  <div class="v10-sc-audio-group">
                    <button type="button" class="v10-sc-audio-btn is-icon-only" data-sc-speak-line="${escapeHtml(h.aiEval.nativeUpgrade)}" aria-label="朗读升格金句 ${idx + 1}" title="常速朗读">
                      ${iconSvg('speaker', 14)}
                    </button>
                    <button type="button" class="v10-sc-audio-btn is-icon-only" data-sc-speak-slow="${escapeHtml(h.aiEval.nativeUpgrade)}" aria-label="慢读升格金句 ${idx + 1}" title="慢速朗读">
                      ${iconSvg('slow', 14)}
                    </button>
                  </div>
                </li>
              `).join('')}
            </ol>
          </section>
        ` : ''}

        <section class="v10-sc-debrief-card">
          <div class="v10-sc-debrief-card-head">
            <div>
              <h3>本局掌握地道句型（${sc.turns.length} 句）</h3>
              <p>点击右侧按钮可一键试听母语朗读，建议跟读并复制沉淀至表达笔记</p>
            </div>
            <button type="button" class="v10-sc-btn v10-sc-btn-ghost" data-sc-copy-all="1">
              ${iconSvg('copy', 14)}
              <span>复制全部金句</span>
            </button>
          </div>

          <ol class="v10-sc-phrase-list">
            ${sc.turns.map((t, idx) => `
              <li class="v10-sc-phrase-item">
                <span class="v10-sc-phrase-num">0${idx + 1}</span>
                <div class="v10-sc-phrase-content">
                  <div class="v10-sc-phrase-en">${highlightScenarioVocab(t.fullReplyEn, vocabWords, t.targetWord)}</div>
                  <div class="v10-sc-phrase-zh">${escapeHtml(t.fullReplyZh)}</div>
                  <div class="v10-sc-phrase-meta">
                    <span class="v10-sc-phrase-takeaway">${escapeHtml(t.takeaway)}</span>
                    <span class="v10-sc-phrase-gp">${escapeHtml(t.grammarPoint)}</span>
                  </div>
                </div>
                <button type="button" class="v10-sc-audio-btn is-icon-only" data-sc-speak-line="${escapeHtml(t.fullReplyEn)}" aria-label="朗读金句 ${idx + 1}" title="朗读整句">
                  ${iconSvg('speaker', 14)}
                </button>
              </li>
            `).join('')}
          </ol>
        </section>

        <section class="v10-sc-debrief-card">
          <div class="v10-sc-debrief-card-head">
            <div>
              <h3>本场核心考纲词清单（${vocabWords.length} 词）</h3>
              <p>点击试听发音，未熟练掌握的词可直接收录进错词熔炉</p>
            </div>
          </div>

          <div class="v10-sc-debrief-vocab-grid">
            ${vocabWords.map(w => {
              const saved = state.savedWords.has(String(w.word).toLowerCase());
              return `
                <div class="v10-sc-debrief-vocab-item">
                  <div class="v10-sc-rail-word-top">
                    <div class="v10-sc-rail-word-main">
                      <strong class="v10-sc-rail-en">${escapeHtml(w.word)}</strong>
                      <span class="v10-sc-rail-pos">${escapeHtml(w.pos)}</span>
                    </div>
                    <div class="v10-sc-audio-group">
                      <button type="button" class="v10-sc-audio-btn is-icon-only" data-sc-speak-word="${escapeHtml(w.word)}" title="朗读 ${escapeHtml(w.word)}" aria-label="朗读 ${escapeHtml(w.word)}">
                        ${iconSvg('speaker', 13)}
                      </button>
                      ${typeof options.onSaveMistakeWord === 'function' ? `
                        <button type="button" class="v10-sc-audio-btn is-icon-only ${saved ? 'is-saved' : ''}" data-sc-save-word="${escapeHtml(w.word)}" ${saved ? 'disabled' : ''} title="${saved ? '已收录至错词熔炉' : '收录至错词熔炉'}" aria-label="收录 ${escapeHtml(w.word)}">
                          ${saved ? iconSvg('check', 13) : iconSvg('bookmark', 13)}
                        </button>
                      ` : ''}
                    </div>
                  </div>
                  <div class="v10-sc-rail-ipa">${escapeHtml(w.phonetic)}</div>
                  <div class="v10-sc-rail-zh">${escapeHtml(w.zh)}</div>
                  ${w.collocation ? `<div class="v10-sc-rail-colloc">${escapeHtml(w.collocation)}</div>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        </section>
      </section>
    `;
  }

  // ---- Live AI Multi-Turn Roleplay Renderers ----

  function renderRoleplayVocabRailHtml(rp) {
    const sc = rp.scenario;
    const words = sc?.vocabWords || [];
    const usedCount = words.filter((w) => rp.usedWords.has(String(w.word).toLowerCase())).length;

    return `
      <aside class="v10-sc-vocab-rail ${state.railOpenMobile ? 'is-mobile-open' : ''}" aria-label="本场目标任务词卡">
        <button type="button" class="v10-sc-rail-toggle" data-sc-toggle-rail="1" aria-expanded="${state.railOpenMobile ? 'true' : 'false'}">
          <span class="v10-sc-rail-toggle-left">
            <span class="v10-sc-rail-kicker">MISSION VOCAB · ${usedCount}/${words.length}</span>
            <strong>本场目标任务词（已运用 ${usedCount}/${words.length} 词）</strong>
          </span>
          <span class="v10-sc-rail-toggle-icon">${iconSvg('chevron', 16)}</span>
        </button>

        <div class="v10-sc-rail-body">
          <div class="v10-sc-rail-head">
            <div>
              <span class="v10-sc-rail-kicker">MISSION VOCAB · ${usedCount}/${words.length} USED</span>
              <h3 class="v10-sc-rail-title">本场目标任务词</h3>
            </div>
            <span class="v10-sc-rail-hint">点词插入/听音</span>
          </div>

          <div class="v10-sc-rail-list">
            ${words.map((w) => {
              const lower = String(w.word).toLowerCase();
              const isUsed = rp.usedWords.has(lower);
              const isSaved = rp.savedWords.has(lower);
              return `
                <div class="v10-sc-rail-word ${isUsed ? 'is-used-word' : ''}">
                  <div class="v10-sc-rail-word-top">
                    <div class="v10-sc-rail-word-main">
                      <strong class="v10-sc-rail-en">${escapeHtml(w.word)}</strong>
                      ${w.pos ? `<span class="v10-sc-rail-pos">${escapeHtml(w.pos)}</span>` : ''}
                      ${isUsed ? '<span class="v10-sc-used-tag">✓ 已运用</span>' : ''}
                    </div>
                    <div class="v10-sc-audio-group">
                      <button type="button" class="v10-sc-audio-btn is-icon-only" data-sc-rp-insert-word="${escapeHtml(w.word)}" title="插入 ${escapeHtml(w.word)} 到回复框" aria-label="插入 ${escapeHtml(w.word)}" ${rp.streaming ? 'disabled' : ''}>
                        +
                      </button>
                      <button type="button" class="v10-sc-audio-btn is-icon-only" data-sc-speak-word="${escapeHtml(w.word)}" title="朗读 ${escapeHtml(w.word)}" aria-label="朗读 ${escapeHtml(w.word)}">
                        ${iconSvg('speaker', 13)}
                      </button>
                      ${typeof options.onSaveMistakeWord === 'function' ? `
                        <button type="button" class="v10-sc-audio-btn is-icon-only ${isSaved ? 'is-saved' : ''}" data-sc-rp-save-word="${escapeHtml(w.word)}" ${isSaved ? 'disabled' : ''} title="${isSaved ? '已收录进错词熔炉' : '收录进错词熔炉'}" aria-label="收录 ${escapeHtml(w.word)}">
                          ${isSaved ? iconSvg('check', 13) : iconSvg('bookmark', 13)}
                        </button>
                      ` : ''}
                    </div>
                  </div>
                  ${w.phonetic ? `<div class="v10-sc-rail-ipa">${escapeHtml(w.phonetic)}</div>` : ''}
                  <div class="v10-sc-rail-zh">${escapeHtml(w.zh)}</div>
                  ${w.collocation ? `<div class="v10-sc-rail-colloc">${escapeHtml(w.collocation)}</div>` : ''}
                </div>
              `;
            }).join('')}
          </div>

          <div class="v10-sc-rail-foot">
            <button type="button" class="v10-sc-btn v10-sc-btn-secondary v10-sc-rail-battle-btn" data-sc-rp-battle="1">
              ${iconSvg('blade', 14)}
              <span>⚔️ 用本场词开词锋对决</span>
            </button>
          </div>
        </div>
      </aside>
    `;
  }

  function renderAiRoleplayStageHtml() {
    const rp = state.roleplay;
    const sc = rp.scenario;
    if (!sc) return renderPlazaHtml();

    const auth = getAuthState();
    const avgs = getRoleplayAverages();
    const displayTurn = Math.min(rp.turnNumber, rp.maxTurns);
    const completedCount = rp.history.length;
    const isFinished = rp.turnNumber > rp.maxTurns;
    const tier = getRapportTier(avgs.avgCombined);
    const progressPct = Math.round((completedCount / rp.maxTurns) * 100);

    const stepsHtml = Array.from({ length: rp.maxTurns }, (_, idx) => {
      const done = rp.history[idx];
      let cls = '';
      if (done) cls = ((done.communicativeScore + done.naturalnessScore) / 2) >= 70 ? 'is-done' : 'is-reviewed';
      else if (idx === completedCount && !isFinished) cls = 'is-current';
      return `<span class="v10-sc-step-seg ${cls}" title="Turn ${idx + 1}"></span>`;
    }).join('');

    const est = estimateCustomTurnCost({
      customScenario: sc,
      history: rp.history,
      userReply: rp.draftInput,
      turnNumber: displayTurn,
      maxTurns: rp.maxTurns
    });
    const streamPreview = stripTrailingJsonBlock(rp.rawText);

    const unusedWords = (sc.vocabWords || []).filter((w) => !rp.usedWords.has(String(w.word).toLowerCase()));
    const showCurrentNpcZh = state.showZh || rp.peekNpcZh;
    const activeNpcHtml = highlightScenarioVocab(rp.currentNpcEn, sc.vocabWords, '');

    const historyHtml = rp.history.length > 0 ? `
      <div class="v10-sc-history v10-sc-rp-history" aria-label="定制剧场历史对话">
        ${rp.history.map((item, idx) => {
          const isLatest = idx === rp.history.length - 1;
          return `
            <div class="v10-sc-history-pair">
              <div class="v10-sc-msg v10-sc-msg-npc is-past">
                <span class="v10-sc-avatar-xs">${escapeHtml(sc.npcInitials)}</span>
                <div class="v10-sc-bubble">
                  <div class="v10-sc-bubble-top">
                    <span class="v10-sc-speaker">${escapeHtml(sc.npcName)} · Turn ${item.turnNumber}</span>
                    <button type="button" class="v10-sc-audio-btn is-icon-only" data-sc-speak-line="${escapeHtml(item.npcPromptEn)}" aria-label="重听第 ${item.turnNumber} 轮 NPC 发言">
                      ${iconSvg('speaker', 13)}
                    </button>
                  </div>
                  <p class="v10-sc-line-en">${escapeHtml(item.npcPromptEn)}</p>
                  ${state.showZh && item.npcPromptZh ? `<p class="v10-sc-line-zh">${escapeHtml(item.npcPromptZh)}</p>` : ''}
                </div>
              </div>

              <div class="v10-sc-msg v10-sc-msg-user is-past">
                <div class="v10-sc-bubble is-user is-user-ok">
                  <div class="v10-sc-bubble-top">
                    <span class="v10-sc-speaker">你的回复 · Turn ${item.turnNumber}</span>
                    <span class="v10-sc-mini-tag ok">沟通 ${item.communicativeScore} · 地道 ${item.naturalnessScore}</span>
                  </div>
                  <p class="v10-sc-line-en">${escapeHtml(item.userReply)}</p>
                  ${item.matchedWords && item.matchedWords.length > 0 ? `
                    <div class="v10-sc-rp-hit-row">
                      ${item.matchedWords.map((w) => `<span class="v10-sc-used-tag">✓ 命中 ${escapeHtml(w)}</span>`).join('')}
                    </div>
                  ` : ''}
                  <details class="v10-sc-rp-turn-eval" ${isLatest ? 'open' : ''}>
                    <summary>展开本轮 AI 点评与母语升格表达</summary>
                    <div class="v10-sc-rp-eval-body">
                      <p class="v10-sc-rp-eval-fb"><strong>AI 精评：</strong>${escapeHtml(item.feedback)}</p>
                      ${Array.isArray(item.fixes) && item.fixes.length > 0 ? `
                        <ul class="v10-sc-ai-fixes-list">
                          ${item.fixes.map((fx) => `<li>${escapeHtml(fx)}</li>`).join('')}
                        </ul>
                      ` : ''}
                      <div class="v10-sc-rp-upgrade-box">
                        <div class="v10-sc-model-top">
                          <span class="v10-sc-model-kicker">✦ 母语升格表达</span>
                          <div class="v10-sc-audio-group">
                            <button type="button" class="v10-sc-audio-btn" data-sc-speak-line="${escapeHtml(item.nativeUpgrade)}" title="常速朗读">
                              ${iconSvg('speaker', 13)}
                              <span>朗读</span>
                            </button>
                            <button type="button" class="v10-sc-audio-btn" data-sc-speak-slow="${escapeHtml(item.nativeUpgrade)}" title="慢读">
                              ${iconSvg('slow', 13)}
                              <span>慢读</span>
                            </button>
                          </div>
                        </div>
                        <p class="v10-sc-rp-upgrade-en">${highlightScenarioVocab(item.nativeUpgrade, sc.vocabWords, '')}</p>
                        ${item.nativeUpgradeZh ? `<p class="v10-sc-line-zh">${escapeHtml(item.nativeUpgradeZh)}</p>` : ''}
                      </div>
                    </div>
                  </details>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : '';

    return `
      <section class="v10-sc-stage v10-sc-stage-rp ${!state.voiceEnabled ? 'is-voice-muted' : ''}">
        <header class="v10-sc-stage-bar">
          <div class="v10-sc-stage-left">
            <button type="button" class="v10-sc-btn v10-sc-btn-ghost v10-sc-back-btn" data-sc-back="1">
              ${iconSvg('back', 14)}
              <span>场景大厅</span>
            </button>
            <div class="v10-sc-stage-identity">
              <h2 class="v10-sc-stage-title">✦ ${escapeHtml(sc.title)}</h2>
              <div class="v10-sc-stage-progress-row">
                <span class="v10-sc-turn-badge">Turn ${displayTurn}/${rp.maxTurns}</span>
                <div class="v10-sc-steps" role="progressbar" aria-valuenow="${progressPct}" aria-valuemin="0" aria-valuemax="100" aria-label="AI 剧场回合进度">
                  ${stepsHtml}
                </div>
                <span class="v10-sc-tag">${escapeHtml(sc.levelTag)}</span>
              </div>
            </div>
          </div>

          <div class="v10-sc-stage-right">
            <div class="v10-sc-rapport ${tier.cls}">
              <div class="v10-sc-rapport-top">
                <span>地道度均分</span>
                <strong>${avgs.avgNat !== null ? `${avgs.avgNat} 分` : '待首轮评分'}</strong>
              </div>
              <div class="v10-sc-rapport-track">
                <div class="v10-sc-rapport-fill" style="width: ${avgs.avgNat !== null ? avgs.avgNat : 0}%"></div>
              </div>
            </div>

            <div class="v10-sc-stage-toggles">
              <select class="v10-sc-ai-select v10-sc-stage-model-select" data-sc-ai-model-select="1" aria-label="快速切换 AI 模型" ${rp.streaming ? 'disabled' : ''}>
                ${renderModelOptionsHtml(getSelectedModelKey())}
              </select>
              <button type="button" class="v10-sc-ctrl-btn ${state.showZh ? 'is-active' : ''}" data-sc-toggle-zh="1" title="切换中文译文显示" aria-pressed="${state.showZh ? 'true' : 'false'}">
                ${iconSvg('translate', 14)}
                <span>译文</span>
              </button>
              <button type="button" class="v10-sc-ctrl-btn ${state.voiceEnabled ? 'is-active' : ''}" data-sc-toggle-voice="1" title="切换场景朗读开关" aria-pressed="${state.voiceEnabled ? 'true' : 'false'}">
                ${state.voiceEnabled ? iconSvg('speaker', 14) : iconSvg('speaker-off', 14)}
                <span>${state.voiceEnabled ? '朗读开' : '已静音'}</span>
              </button>
            </div>
          </div>
        </header>

        <div class="v10-sc-theatre-grid">
          <div class="v10-sc-theatre-main">
            <div class="v10-sc-context-strip">
              <span class="v10-sc-ctx-item"><strong>场景设定</strong>${escapeHtml(sc.setting)}</span>
              <span class="v10-sc-ctx-sep" aria-hidden="true">·</span>
              <span class="v10-sc-ctx-item"><strong>沟通目标</strong>${escapeHtml(sc.goal)}</span>
            </div>

            ${historyHtml}

            <div class="v10-sc-dialogue-active">
              <article class="v10-sc-npc-card">
                <div class="v10-sc-npc-head">
                  <div class="v10-sc-npc-id">
                    <span class="v10-sc-avatar-md">${escapeHtml(sc.npcInitials)}</span>
                    <div class="v10-sc-npc-meta">
                      <span class="v10-sc-npc-name">${escapeHtml(sc.npcName)}</span>
                      <span class="v10-sc-npc-role">${escapeHtml(sc.npcRole)}</span>
                    </div>
                  </div>
                  <div class="v10-sc-audio-group">
                    <button type="button" class="v10-sc-audio-btn" data-sc-speak-line="${escapeHtml(rp.currentNpcEn)}" title="常速朗读 NPC 台词">
                      ${iconSvg('speaker', 13)}
                      <span>朗读</span>
                    </button>
                    <button type="button" class="v10-sc-audio-btn" data-sc-speak-slow="${escapeHtml(rp.currentNpcEn)}" title="0.72× 慢速朗读">
                      ${iconSvg('slow', 13)}
                      <span>慢读</span>
                    </button>
                  </div>
                </div>

                <p class="v10-sc-npc-en">${activeNpcHtml}</p>
                ${showCurrentNpcZh
                  ? (rp.currentNpcZh ? `<p class="v10-sc-npc-zh">${escapeHtml(rp.currentNpcZh)}</p>` : '')
                  : `<button type="button" class="v10-sc-link-btn" data-sc-rp-peek-zh="1">查看本句中文译文</button>`
                }
              </article>
            </div>

            ${isFinished ? `
              <section class="v10-sc-composer v10-sc-rp-closing-card">
                <div class="v10-sc-composer-head">
                  <div class="v10-sc-composer-tags">
                    <span class="v10-sc-type-pill type-ai">✦ ${rp.maxTurns} 轮角色扮演已完成</span>
                  </div>
                </div>
                <p class="v10-sc-prompt-hint">太棒了！你已完成全部 ${rp.maxTurns} 轮实时英文角色扮演。点击下方按钮查看完整复盘报告与母语升格金句卡。</p>
                <div class="v10-sc-ai-submit-row">
                  <button type="button" class="v10-btn-primary v10-btn-sm" data-sc-rp-finish="1">
                    ✨ 查看本场复盘金句卡 →
                  </button>
                </div>
              </section>
            ` : `
              <section class="v10-sc-composer v10-sc-composer-ai" aria-label="定制剧场自由回复区">
                <div class="v10-sc-composer-head">
                  <div class="v10-sc-composer-tags">
                    <span class="v10-sc-type-pill type-ai">✦ 自由英文回复 · Turn ${displayTurn}/${rp.maxTurns}</span>
                  </div>
                  <button
                    type="button"
                    class="v10-sc-btn v10-sc-btn-ghost v10-sc-rp-finish-btn"
                    data-sc-rp-finish="1"
                    ${rp.streaming ? 'disabled' : ''}
                  >
                    提前结束并生成复盘金句卡
                  </button>
                </div>

                ${rp.currentHintZh ? `<p class="v10-sc-prompt-hint"><strong>本轮沟通提示：</strong>${escapeHtml(rp.currentHintZh)}</p>` : ''}

                ${unusedWords.length > 0 ? `
                  <div class="v10-sc-ai-assist-row">
                    <div class="v10-sc-ai-chips-group">
                      <span class="v10-sc-ai-chips-lbl">待运用目标词（点击插入）：</span>
                      ${unusedWords.map((w) => `
                        <button
                          type="button"
                          class="v10-sc-ai-word-insert"
                          data-sc-rp-insert-word="${escapeHtml(w.word)}"
                          title="${escapeHtml(w.zh || '')}"
                          ${rp.streaming ? 'disabled' : ''}
                        >
                          + ${escapeHtml(w.word)}
                        </button>
                      `).join('')}
                    </div>
                  </div>
                ` : `
                  <div class="v10-sc-rp-all-used-pill">✓ 太强了！本场全部目标任务词均已成功运用</div>
                `}

                <div class="v10-sc-ai-input-wrap">
                  <textarea
                    id="v10-sc-rp-input"
                    class="v10-sc-ai-textarea"
                    rows="3"
                    placeholder="用英文回复 ${escapeHtml(sc.npcName)}，尽量自然用出右侧未命中的目标任务词（Ctrl/Cmd + Enter 发送）..."
                    ${rp.streaming ? 'disabled' : ''}
                  >${escapeHtml(rp.draftInput)}</textarea>
                </div>

                ${renderCompactAiMetaBar({
                  selectId: 'v10-sc-rp-model',
                  estimateText: est.label,
                  estimateAttr: 'data-sc-rp-estimate',
                  streaming: rp.streaming,
                  compact: true
                })}

                <div class="v10-sc-ai-submit-row">
                  <span class="v10-sc-ai-shortcut-hint">Ctrl/Cmd + Enter 发送 · 实时检测目标词命中并生成母语升格</span>
                  ${rp.streaming ? `
                    <button type="button" class="v10-sc-btn v10-sc-btn-danger" data-sc-ai-abort="1">
                      ⏹ 停止生成
                    </button>
                  ` : `
                    <button type="button" class="v10-btn-primary v10-btn-sm v10-sc-ai-send-btn" data-sc-rp-send="1">
                      <span>⚡ ${auth.connected ? `发送回复（Turn ${displayTurn}/${rp.maxTurns}）` : '一键授权并发送回复'}</span>
                      <span class="v10-sc-ai-btn-sub">${escapeHtml(est.preset.rate)} · ~${est.estTotal} tok</span>
                    </button>
                  `}
                </div>

                ${rp.streaming ? `
                  <div class="v10-sc-ai-stream-box" role="status" aria-live="polite">
                    <div class="v10-sc-ai-stream-head">
                      <span class="v10-sc-ai-pulse-dot" aria-hidden="true"></span>
                      <strong>${escapeHtml(sc.npcName)} 正在回应…</strong>
                    </div>
                    <p class="v10-sc-ai-stream-body" data-sc-rp-stream-body>${
                      streamPreview.previewText
                        ? escapeHtml(streamPreview.previewText)
                        : '正在流式接收 NPC 下一轮对话…'
                    }</p>
                    <div class="v10-sc-ai-json-hint ${streamPreview.hasJsonStarted ? '' : 'is-hidden'}" data-sc-rp-json-hint>
                      正在解析本轮评分、目标词命中与母语升格表达…
                    </div>
                  </div>
                ` : ''}

                ${renderAiErrorRecoveryHtml(rp.error, 'custom-turn')}
              </section>
            `}
          </div>

          ${renderRoleplayVocabRailHtml(rp)}
        </div>
      </section>
    `;
  }

  function renderAiRoleplaySummaryHtml() {
    const rp = state.roleplay;
    const sc = rp.scenario;
    if (!sc) return renderPlazaHtml();

    const avgs = getRoleplayAverages();
    const vocabWords = sc.vocabWords || [];
    const usedCount = vocabWords.filter((w) => rp.usedWords.has(String(w.word).toLowerCase())).length;
    const score = avgs.avgCombined;
    const tier = getRapportTier(score);
    const stars = calcStars(score || 70);

    return `
      <section class="v10-sc-debrief">
        <header class="v10-sc-debrief-hero">
          <div class="v10-sc-debrief-top">
            <div class="v10-sc-debrief-copy">
              <div class="v10-eyebrow">LIVE AI ROLEPLAY DEBRIEF · 定制剧场复盘金句卡</div>
              <h2 class="v10-sc-debrief-title">✦ ${escapeHtml(sc.title)}</h2>
              <p class="v10-sc-debrief-sub">${escapeHtml(sc.enTitle)} · ${escapeHtml(sc.setting)}</p>
            </div>
            <div class="v10-sc-score-badge ${tier.cls}">
              <div class="v10-sc-score-big">${avgs.avgNat !== null ? avgs.avgNat : '—'}<small>/100</small></div>
              <div class="v10-sc-score-meta">
                <span>${avgs.avgNat !== null ? tier.label : '演练复盘'}</span>
                ${renderStarsMarkup(stars, 3)}
              </div>
            </div>
          </div>

          <div class="v10-sc-debrief-kpis">
            <div class="v10-sc-debrief-kpi">
              <strong>${avgs.avgComm !== null ? `${avgs.avgComm}%` : '—'}</strong>
              <span>平均沟通达成</span>
            </div>
            <div class="v10-sc-debrief-kpi">
              <strong>${avgs.avgNat !== null ? `${avgs.avgNat}%` : '—'}</strong>
              <span>平均表达地道度</span>
            </div>
            <div class="v10-sc-debrief-kpi">
              <strong>${usedCount}<small>/${vocabWords.length}</small></strong>
              <span>已运用目标词</span>
            </div>
            <div class="v10-sc-debrief-kpi">
              <strong>${rp.history.length}<small>/${rp.maxTurns}</small></strong>
              <span>完成对话回合</span>
            </div>
          </div>

          <div class="v10-sc-debrief-actions">
            <button type="button" class="v10-btn-primary" data-sc-rp-battle="1">
              ${iconSvg('blade', 14)}
              <span>⚔️ 用本场词开词锋对决</span>
            </button>
            <button type="button" class="v10-btn-secondary" data-sc-rp-restart="1">再开一场定制剧场</button>
            <button type="button" class="v10-btn-secondary" data-sc-back="1">返回场景大厅</button>
          </div>
        </header>

        <section class="v10-sc-debrief-card">
          <div class="v10-sc-debrief-card-head">
            <div>
              <h3>本场「你的表达 → 母语升格金句」对照（${rp.history.length} 轮）</h3>
              <p>点击试听母语朗读，一键复制全部金句沉淀为个人表达资产</p>
            </div>
            ${rp.history.length > 0 ? `
              <button type="button" class="v10-sc-btn v10-sc-btn-ghost" data-sc-rp-copy-all="1">
                ${iconSvg('copy', 14)}
                <span>复制全部金句</span>
              </button>
            ` : ''}
          </div>

          ${rp.history.length > 0 ? `
            <ol class="v10-sc-phrase-list">
              ${rp.history.map((item, idx) => `
                <li class="v10-sc-phrase-item v10-sc-rp-upgrade-item">
                  <span class="v10-sc-phrase-num">0${idx + 1}</span>
                  <div class="v10-sc-phrase-content">
                    <div class="v10-sc-rp-yours-line">
                      <span class="v10-sc-rp-tag-yours">你的表达</span>
                      <span>${escapeHtml(item.userReply)}</span>
                    </div>
                    <div class="v10-sc-phrase-en">${highlightScenarioVocab(item.nativeUpgrade, vocabWords, '')}</div>
                    ${item.nativeUpgradeZh ? `<div class="v10-sc-phrase-zh">${escapeHtml(item.nativeUpgradeZh)}</div>` : ''}
                    <div class="v10-sc-phrase-meta">
                      <span class="v10-sc-phrase-takeaway">沟通 ${item.communicativeScore} · 地道 ${item.naturalnessScore}</span>
                      <span class="v10-sc-phrase-gp">${escapeHtml(item.feedback)}</span>
                    </div>
                  </div>
                  <div class="v10-sc-audio-group">
                    <button type="button" class="v10-sc-audio-btn is-icon-only" data-sc-speak-line="${escapeHtml(item.nativeUpgrade)}" aria-label="朗读升格金句 ${idx + 1}" title="常速朗读">
                      ${iconSvg('speaker', 14)}
                    </button>
                    <button type="button" class="v10-sc-audio-btn is-icon-only" data-sc-speak-slow="${escapeHtml(item.nativeUpgrade)}" aria-label="慢读升格金句 ${idx + 1}" title="慢速朗读">
                      ${iconSvg('slow', 14)}
                    </button>
                  </div>
                </li>
              `).join('')}
            </ol>
          ` : `
            <p class="v10-sc-explanation">本场尚未发送对话回合，可直接收录下方目标词或用本场词开词锋对决。</p>
          `}
        </section>

        <section class="v10-sc-debrief-card">
          <div class="v10-sc-debrief-card-head">
            <div>
              <h3>本场目标任务词清单（${vocabWords.length} 词 · 已运用 ${usedCount} 词）</h3>
              <p>点击试听发音，尚未熟练的词可直接收录进错词熔炉</p>
            </div>
          </div>

          <div class="v10-sc-debrief-vocab-grid">
            ${vocabWords.map((w) => {
              const low = String(w.word).toLowerCase();
              const isUsed = rp.usedWords.has(low);
              const isSaved = rp.savedWords.has(low);
              return `
                <div class="v10-sc-debrief-vocab-item ${isUsed ? 'is-used-word' : ''}">
                  <div class="v10-sc-rail-word-top">
                    <div class="v10-sc-rail-word-main">
                      <strong class="v10-sc-rail-en">${escapeHtml(w.word)}</strong>
                      ${w.pos ? `<span class="v10-sc-rail-pos">${escapeHtml(w.pos)}</span>` : ''}
                      ${isUsed ? '<span class="v10-sc-used-tag">✓ 已运用</span>' : ''}
                    </div>
                    <div class="v10-sc-audio-group">
                      <button type="button" class="v10-sc-audio-btn is-icon-only" data-sc-speak-word="${escapeHtml(w.word)}" title="朗读 ${escapeHtml(w.word)}" aria-label="朗读 ${escapeHtml(w.word)}">
                        ${iconSvg('speaker', 13)}
                      </button>
                      ${typeof options.onSaveMistakeWord === 'function' ? `
                        <button type="button" class="v10-sc-audio-btn is-icon-only ${isSaved ? 'is-saved' : ''}" data-sc-rp-save-word="${escapeHtml(w.word)}" ${isSaved ? 'disabled' : ''} title="${isSaved ? '已收录至错词熔炉' : '收录至错词熔炉'}" aria-label="收录 ${escapeHtml(w.word)}">
                          ${isSaved ? iconSvg('check', 13) : iconSvg('bookmark', 13)}
                        </button>
                      ` : ''}
                    </div>
                  </div>
                  ${w.phonetic ? `<div class="v10-sc-rail-ipa">${escapeHtml(w.phonetic)}</div>` : ''}
                  <div class="v10-sc-rail-zh">${escapeHtml(w.zh)}</div>
                  ${w.collocation ? `<div class="v10-sc-rail-colloc">${escapeHtml(w.collocation)}</div>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        </section>
      </section>
    `;
  }

  function render() {
    if (state.view === 'stage') {
      mountEl.innerHTML = renderStageHtml();
      if (state.turnState && !state.turnState.answered) {
        if (state.turnState.spellingMode && !state.turnState.aiFreeMode) {
          const inp = mountEl.querySelector('#v9-sc-spell-input');
          if (inp) {
            inp.focus();
            const len = inp.value.length;
            inp.setSelectionRange?.(len, len);
          }
        }
      }
    } else if (state.view === 'summary') {
      mountEl.innerHTML = renderSummaryHtml();
    } else if (state.view === 'ai-roleplay') {
      mountEl.innerHTML = renderAiRoleplayStageHtml();
    } else if (state.view === 'ai-roleplay-summary') {
      mountEl.innerHTML = renderAiRoleplaySummaryHtml();
    } else {
      mountEl.innerHTML = renderPlazaHtml();
    }
  }

  // ---- Event Delegation ----

  function handleClick(e) {
    const target = e.target.closest('button');
    if (!target || !mountEl.contains(target)) return;

    if (target.dataset.scCat) {
      state.category = target.dataset.scCat;
      render();
      return;
    }

    if (target.dataset.scListen) {
      radioPlayer.toggleTrack(target.dataset.scListen, { channel: 'scenarios' });
      render();
      return;
    }

    if (target.dataset.scOpen) {
      startScenario(target.dataset.scOpen);
      return;
    }

    if (target.dataset.scBack) {
      backToPlaza();
      return;
    }

    if (target.dataset.scToggleRail) {
      state.railOpenMobile = !state.railOpenMobile;
      render();
      return;
    }

    if (target.dataset.scToggleZh) {
      state.showZh = !state.showZh;
      render();
      return;
    }

    if (target.dataset.scToggleVoice) {
      state.voiceEnabled = !state.voiceEnabled;
      if (!state.voiceEnabled) stopSpeechSafe();
      render();
      return;
    }

    if (target.dataset.scPeekZh && state.turnState) {
      state.turnState.peekNpcZh = true;
      render();
      return;
    }

    if (target.dataset.scRpPeekZh) {
      state.roleplay.peekNpcZh = true;
      render();
      return;
    }

    if (target.dataset.scSpeakWord) {
      speakWordSafe(options, target.dataset.scSpeakWord, state.voiceEnabled);
      return;
    }

    if (target.dataset.scSpeakLine) {
      speakLineSafe(options, target.dataset.scSpeakLine, state.voiceEnabled);
      return;
    }

    if (target.dataset.scSpeakSlow) {
      speakLineSlowSafe(options, target.dataset.scSpeakSlow, state.voiceEnabled);
      return;
    }

    if (target.dataset.scBattle && state.scenario) {
      if (typeof options.onLaunchBattleWithWords === 'function') {
        options.onLaunchBattleWithWords(state.scenario.vocabWords, state.scenario);
      } else {
        notifySafe(options, '词锋对决入口未绑定', 'warn');
      }
      return;
    }

    if (target.dataset.scRpBattle && state.roleplay.scenario) {
      if (typeof options.onLaunchBattleWithWords === 'function') {
        options.onLaunchBattleWithWords(state.roleplay.scenario.vocabWords, state.roleplay.scenario);
      } else {
        notifySafe(options, '词锋对决入口未绑定', 'warn');
      }
      return;
    }

    if (target.dataset.scSpellmode !== undefined && state.turnState) {
      state.turnState.aiFreeMode = false;
      state.turnState.spellingMode = target.dataset.scSpellmode === '1';
      render();
      return;
    }

    if (target.dataset.scAimode !== undefined && state.turnState) {
      const nextAi = target.dataset.scAimode === '1';
      if (state.turnState.aiFreeStreaming) abortActiveAi();
      state.turnState.aiFreeMode = nextAi;
      state.turnState.aiFreeStreaming = false;
      state.turnState.aiFreeError = null;
      render();
      if (nextAi) {
        mountEl.querySelector('#v10-sc-free-input')?.focus();
      }
      return;
    }

    if (target.dataset.scInsertFreeWord && state.turnState && !state.turnState.aiFreeStreaming) {
      const word = target.dataset.scInsertFreeWord;
      insertWordIntoInput('v10-sc-free-input', word, (val) => {
        state.turnState.aiFreeInput = val;
        updateFreeReplyEstimateInPlace();
      });
      return;
    }

    if (target.dataset.scFillChinglish && state.turnState && !state.turnState.aiFreeStreaming) {
      const draft = buildChinglishTryDraft(currentTurn());
      state.turnState.aiFreeInput = draft;
      state.turnState.aiFreeError = null;
      render();
      const ta = mountEl.querySelector('#v10-sc-free-input');
      if (ta) {
        ta.focus();
        ta.setSelectionRange?.(draft.length, draft.length);
      }
      return;
    }

    if (target.dataset.scSubmitFree) {
      submitFreeReply();
      return;
    }

    if (target.dataset.scCustomToggle) {
      state.customSetup.expanded = !state.customSetup.expanded;
      render();
      return;
    }

    if (target.dataset.scCustomPreset) {
      const preset = CUSTOM_SCENARIO_PRESETS.find((p) => p.id === target.dataset.scCustomPreset);
      if (preset) {
        state.customSetup.topic = preset.topic;
        state.customSetup.levelTag = preset.levelTag;
        state.customSetup.error = null;
        render();
      }
      return;
    }

    if (target.dataset.scCustomStart) {
      startCustomAiRoleplay();
      return;
    }

    if (target.dataset.scRpInsertWord && !state.roleplay.streaming) {
      const word = target.dataset.scRpInsertWord;
      insertWordIntoInput('v10-sc-rp-input', word, (val) => {
        state.roleplay.draftInput = val;
        updateRoleplayTurnEstimateInPlace();
      });
      return;
    }

    if (target.dataset.scRpSend) {
      submitCustomRoleplayTurn();
      return;
    }

    if (target.dataset.scRpFinish) {
      finishCustomRoleplay();
      return;
    }

    if (target.dataset.scRpRestart) {
      abortActiveAi();
      stopSpeechSafe();
      state.view = 'plaza';
      state.customSetup.expanded = true;
      state.customSetup.error = null;
      render();
      mountEl.querySelector('#v10-sc-custom-topic')?.focus();
      return;
    }

    if (target.dataset.scRpSaveWord && state.roleplay.scenario) {
      const wordStr = target.dataset.scRpSaveWord;
      const wordObj = findVocabWord(state.roleplay.scenario, wordStr) || {
        word: wordStr,
        zh: 'AI 定制剧场核心词',
        pos: 'n./v.'
      };
      if (typeof options.onSaveMistakeWord === 'function') {
        options.onSaveMistakeWord(wordObj, state.roleplay.scenario);
      }
      state.roleplay.savedWords.add(wordStr.toLowerCase());
      notifySafe(options, `已将「${wordStr}」收录进错词熔炉`, 'success');
      render();
      return;
    }

    if (target.dataset.scRpCopyAll && state.roleplay.scenario) {
      const sc = state.roleplay.scenario;
      const text = [
        `【LexiBlade AI 定制剧场金句】${sc.title} (${sc.enTitle})`,
        ...state.roleplay.history.map((h, i) =>
          `${i + 1}. 你的表达：${h.userReply}\n   母语升格：${h.nativeUpgrade}${h.nativeUpgradeZh ? `\n   译文：${h.nativeUpgradeZh}` : ''}`
        )
      ].join('\n\n');
      copyTextToClipboard(text)
        .then(() => notifySafe(options, '已复制本场 AI 剧场全部升格金句到剪贴板', 'success'))
        .catch(() => notifySafe(options, '复制失败，请手动选中复制', 'warn'));
      return;
    }

    if (target.dataset.scAiAbort) {
      abortActiveAi();
      return;
    }

    if (target.dataset.scAiRetry) {
      const retryKind = target.dataset.scAiRetry;
      const scope = target.dataset.scAiScope || 'free-reply';

      if (retryKind === 'reauth') {
        if (scope === 'free-reply' && state.scenario && state.turnState) {
          ensureClarvyAuthOrLogin(options, {
            scope: 'scenarios',
            mode: 'free-reply',
            scenarioId: state.scenario.id,
            turnIndex: state.turnIndex,
            userReply: state.turnState.aiFreeInput,
            autoRun: true
          });
        } else if (scope === 'custom-start') {
          ensureClarvyAuthOrLogin(options, {
            scope: 'scenarios',
            mode: 'custom-start',
            customTopic: state.customSetup.topic,
            levelTag: state.customSetup.levelTag,
            includeWeakWords: Boolean(state.customSetup.includeWeakWords),
            autoRun: true
          });
        } else if (scope === 'custom-turn' && state.roleplay.scenario) {
          ensureClarvyAuthOrLogin(options, {
            scope: 'scenarios',
            mode: 'custom-turn',
            customScenario: state.roleplay.scenario,
            history: state.roleplay.history,
            userReply: state.roleplay.draftInput,
            turnNumber: state.roleplay.turnNumber,
            autoRun: true
          });
        }
        return;
      }

      const overrideOpts = {};
      if (retryKind === 'model') {
        const nextKey = target.dataset.scAiModel || 'auto';
        setSelectedModelKey(nextKey);
        overrideOpts.modelKey = nextKey;
      } else if (retryKind === 'larger') {
        overrideOpts.maxTokens = 6144;
      }

      if (scope === 'custom-start') {
        startCustomAiRoleplay(overrideOpts);
      } else if (scope === 'custom-turn') {
        submitCustomRoleplayTurn(overrideOpts);
      } else {
        submitFreeReply(overrideOpts);
      }
      return;
    }

    if (target.dataset.scRevealHint && state.turnState) {
      state.turnState.spellingHintRevealed = true;
      render();
      return;
    }

    if (target.dataset.scSubmitSpell) {
      submitSpellingAnswer();
      return;
    }

    if (target.dataset.scOpt !== undefined) {
      submitChoiceOption(Number(target.dataset.scOpt));
      return;
    }

    if (target.dataset.scAddChunk !== undefined && state.turnState && !state.turnState.answered) {
      const idx = Number(target.dataset.scAddChunk);
      if (!state.turnState.builderSelected.includes(idx)) {
        state.turnState.builderSelected.push(idx);
        render();
      }
      return;
    }

    if (target.dataset.scRemoveChunk !== undefined && state.turnState && !state.turnState.answered) {
      const pos = Number(target.dataset.scRemoveChunk);
      state.turnState.builderSelected.splice(pos, 1);
      render();
      return;
    }

    if (target.dataset.scBuilderUndo && state.turnState && !state.turnState.answered) {
      state.turnState.builderSelected.pop();
      render();
      return;
    }

    if (target.dataset.scBuilderReset && state.turnState && !state.turnState.answered) {
      state.turnState.builderSelected = [];
      render();
      return;
    }

    if (target.dataset.scBuilderSubmit) {
      submitBuilderAnswer();
      return;
    }

    if (target.dataset.scSaveWord && state.scenario) {
      const wordStr = target.dataset.scSaveWord;
      const wordObj = findVocabWord(state.scenario, wordStr) || {
        word: wordStr,
        zh: '场景核心词',
        pos: 'n./v.'
      };
      if (typeof options.onSaveMistakeWord === 'function') {
        options.onSaveMistakeWord(wordObj, state.scenario);
      }
      if (state.turnState && currentTurn()?.targetWord?.toLowerCase() === wordStr.toLowerCase()) {
        state.turnState.savedWord = true;
      }
      state.savedWords.add(wordStr.toLowerCase());
      notifySafe(options, `已将「${wordStr}」收录进错词熔炉`, 'success');
      render();
      return;
    }

    if (target.dataset.scNext) {
      goNextTurn();
      return;
    }

    if (target.dataset.scCopyAll && state.scenario) {
      const sc = state.scenario;
      const text = [
        `【LexiBlade 场景金句】${sc.title} (${sc.enTitle})`,
        ...sc.turns.map((t, i) => `${i + 1}. ${t.fullReplyEn}\n   ${t.fullReplyZh}  | 搭配：${t.takeaway}`)
      ].join('\n\n');
      copyTextToClipboard(text)
        .then(() => notifySafe(options, '已复制本场景全部 5 句地道金句到剪贴板', 'success'))
        .catch(() => notifySafe(options, '复制失败，请手动选中复制', 'warn'));
    }
  }

  function handleInput(e) {
    const el = e.target;
    if (!el) return;

    if (el.id === 'v9-sc-spell-input' && state.turnState) {
      state.turnState.spellingInput = el.value;
      const slot = mountEl.querySelector('.v10-sc-blank-slot');
      if (slot) {
        slot.textContent = el.value || '输入英文词';
      }
      return;
    }

    if (el.id === 'v10-sc-free-input' && state.turnState) {
      state.turnState.aiFreeInput = el.value;
      updateFreeReplyEstimateInPlace();
      return;
    }

    if (el.id === 'v10-sc-custom-topic') {
      state.customSetup.topic = el.value;
      updateCustomStartEstimateInPlace();
      return;
    }

    if (el.id === 'v10-sc-rp-input') {
      state.roleplay.draftInput = el.value;
      updateRoleplayTurnEstimateInPlace();
    }
  }

  function handleChange(e) {
    const el = e.target;
    if (!el || !mountEl.contains(el)) return;

    if (el.dataset.scAiModelSelect) {
      setSelectedModelKey(el.value);
      const rateText = getModelPreset(getSelectedModelKey()).rate;
      mountEl.querySelectorAll('[data-sc-ai-model-select]').forEach((sel) => {
        if (sel !== el) sel.value = getSelectedModelKey();
      });
      mountEl.querySelectorAll('.v10-sc-ai-rate-badge').forEach((badge) => {
        badge.textContent = rateText;
      });
      updateFreeReplyEstimateInPlace();
      updateCustomStartEstimateInPlace();
      updateRoleplayTurnEstimateInPlace();
      // Refresh primary button rate text cleanly without losing focus
      const freeBtnSub = mountEl.querySelector('[data-sc-submit-free] .v10-sc-ai-btn-sub');
      if (freeBtnSub && state.scenario && currentTurn() && state.turnState) {
        const est = estimateFreeReplyCost({
          scenario: state.scenario,
          turn: currentTurn(),
          userReply: state.turnState.aiFreeInput,
          history: state.history
        });
        freeBtnSub.textContent = `${est.preset.rate} · ~${est.estTotal} tok`;
      }
      const startBtnSub = mountEl.querySelector('[data-sc-custom-start] .v10-sc-ai-btn-sub');
      if (startBtnSub) {
        const weakWords = state.customSetup.includeWeakWords ? loadWeakMistakeWords(options, 4) : [];
        const est = estimateCustomStartCost({
          customTopic: state.customSetup.topic,
          levelTag: state.customSetup.levelTag,
          weakWords,
          textbookName: options.activeTextbookName || ''
        });
        startBtnSub.textContent = `${est.preset.rate} · ~${est.estTotal} tok`;
      }
      const rpBtnSub = mountEl.querySelector('[data-sc-rp-send] .v10-sc-ai-btn-sub');
      if (rpBtnSub && state.roleplay.scenario) {
        const est = estimateCustomTurnCost({
          customScenario: state.roleplay.scenario,
          history: state.roleplay.history,
          userReply: state.roleplay.draftInput,
          turnNumber: state.roleplay.turnNumber,
          maxTurns: state.roleplay.maxTurns
        });
        rpBtnSub.textContent = `${est.preset.rate} · ~${est.estTotal} tok`;
      }
      return;
    }

    if (el.dataset.scCustomLevel) {
      state.customSetup.levelTag = el.value;
      updateCustomStartEstimateInPlace();
      return;
    }

    if (el.dataset.scCustomWeak) {
      state.customSetup.includeWeakWords = Boolean(el.checked);
      updateCustomStartEstimateInPlace();
    }
  }

  function handleKeydown(e) {
    if (!document.body.contains(mountEl) || mountEl.offsetParent === null) return;

    const activeEl = document.activeElement;
    if (activeEl && activeEl.id === 'v10-sc-free-input') {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        submitFreeReply();
      }
      return;
    }

    if (activeEl && activeEl.id === 'v10-sc-rp-input') {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        submitCustomRoleplayTurn();
      }
      return;
    }

    if (state.view !== 'stage' || !state.turnState) return;

    const turn = currentTurn();
    const ts = state.turnState;
    if (!turn) return;

    const isInSpellInput = activeEl && activeEl.id === 'v9-sc-spell-input';
    const isTypingOtherInput = activeEl && !isInSpellInput &&
      (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT' || activeEl.isContentEditable);
    if (isTypingOtherInput) return;

    if (isInSpellInput) {
      if (e.key === 'Enter' && !ts.answered) {
        e.preventDefault();
        submitSpellingAnswer();
      }
      return;
    }

    if (ts.aiFreeMode && !ts.answered) return;

    if (ts.answered) {
      if (e.key === 'Enter') {
        e.preventDefault();
        goNextTurn();
      }
      return;
    }

    if ((turn.type === 'polish' || (turn.type === 'cloze' && !ts.spellingMode)) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx <= 3 && idx < ts.optionOrder.length) {
        e.preventDefault();
        submitChoiceOption(idx);
      }
    }
  }

  function handleAuthChanged() {
    if (!document.body.contains(mountEl)) return;
    if (state.customSetup.streaming || state.roleplay.streaming || state.turnState?.aiFreeStreaming) return;
    render();
  }

  mountEl.addEventListener('click', handleClick);
  mountEl.addEventListener('input', handleInput);
  mountEl.addEventListener('change', handleChange);
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleKeydown);
    window.addEventListener('lexiblade:clarvy-auth-changed', handleAuthChanged);
  }

  const controller = {
    resumeAiTask,
    abortActiveAi
  };
  mountEl._v10ScenarioController = controller;
  lastMountedStudio = { mountEl, controller, options };

  mountEl._v9ScenarioCleanup = () => {
    abortActiveAi();
    stopSpeechSafe();
    mountEl.removeEventListener('click', handleClick);
    mountEl.removeEventListener('input', handleInput);
    mountEl.removeEventListener('change', handleChange);
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', handleKeydown);
      window.removeEventListener('lexiblade:clarvy-auth-changed', handleAuthChanged);
    }
    if (mountEl._v10ScenarioController === controller) {
      mountEl._v10ScenarioController = null;
    }
  };

  if (options.pendingAiTask && typeof options.pendingAiTask === 'object') {
    if (!resumeAiTask(options.pendingAiTask)) {
      render();
    }
  } else {
    render();
  }
}

export function resumeScenarioAiTask(mountElOrTask, maybeTask) {
  let mountEl = null;
  let task = null;
  if (maybeTask !== undefined) {
    mountEl = mountElOrTask;
    task = maybeTask;
  } else {
    task = mountElOrTask;
    mountEl = lastMountedStudio?.mountEl
      || (typeof document !== 'undefined' ? document.getElementById('scenarios-view-root') : null);
  }
  if (!task || typeof task !== 'object') return false;

  if (mountEl && mountEl._v10ScenarioController && typeof mountEl._v10ScenarioController.resumeAiTask === 'function') {
    return mountEl._v10ScenarioController.resumeAiTask(task);
  }
  if (mountEl) {
    renderScenarioStudio(mountEl, {
      ...(lastMountedStudio?.options || {}),
      pendingAiTask: task
    });
    return true;
  }
  return false;
}

// ============================================================================
// 2. LOBBY COMPACT 3-CARD SCENARIO RECOMMENDATION STRIP
// ============================================================================

export function renderLobbyScenarioStrip(mountEl, options = {}) {
  if (!mountEl) return;

  const stats = getScenarioStats();
  const prog = getScenarioProgress();
  const recommended = getRecommendedScenariosForTextbook(options.textbookId, 3);

  mountEl.innerHTML = `
    <section class="v10-sc-lobby-strip" aria-label="场景实战推荐">
      <div class="v10-sc-strip-head">
        <div class="v10-sc-strip-title-group">
          <span class="v10-sc-strip-kicker">SCENARIO STUDIO</span>
          <h3 class="v10-sc-strip-title">精选场景实战 · 把词汇用进真实对话</h3>
          <span class="v10-sc-strip-progress">已完成 ${stats.completedCount}/${stats.totalCount}${stats.avgBestScore !== null ? ` · 均分 ${stats.avgBestScore}%` : ''}</span>
        </div>
        <button type="button" class="v10-sc-strip-all-btn" data-sc-open-all="1">
          <span>全部 ${SCENARIOS.length} 大场景</span>
          ${iconSvg('arrow-right', 14)}
        </button>
      </div>

      <div class="v10-sc-strip-grid">
        ${recommended.map((sc) => {
          const globalIdx = SCENARIOS.findIndex(item => item.id === sc.id);
          const idxStr = String(globalIdx + 1).padStart(2, '0');
          const rec = prog.completed[sc.id];
          const preview = (sc.vocabWords || []).slice(0, 3);
          return `
            <button type="button" class="v10-sc-strip-card" data-sc-strip-open="${escapeHtml(sc.id)}">
              <div class="v10-sc-strip-card-top">
                <span class="v10-sc-card-index">${idxStr}</span>
                <span class="v10-sc-tag">${escapeHtml(sc.categoryLabel)} · ${escapeHtml(sc.levelTag)}</span>
                <span class="v10-sc-strip-meta">${rec ? `${rec.bestScore}%` : `${sc.durationMin} min`}</span>
              </div>
              <div class="v10-sc-strip-card-title">${escapeHtml(sc.title)}</div>
              <div class="v10-sc-strip-card-sub">${escapeHtml(sc.setting)}</div>
              <div class="v10-sc-strip-words">
                ${preview.map(w => `<span class="v10-sc-word-chip">${escapeHtml(w.word)}</span>`).join('')}
              </div>
            </button>
          `;
        }).join('')}
      </div>
    </section>
  `;

  mountEl.onclick = (e) => {
    const openAll = e.target.closest('[data-sc-open-all]');
    if (openAll && mountEl.contains(openAll)) {
      options.onOpenAll?.();
      return;
    }
    const card = e.target.closest('[data-sc-strip-open]');
    if (card && mountEl.contains(card)) {
      options.onOpenScenario?.(card.dataset.scStripOpen);
    }
  };
}

// ============================================================================
// 3. POST-BATTLE REPORT "APPLY IN REAL SCENARIO" RECOMMENDATION CARD
// ============================================================================

export function renderReportScenarioCard(mountEl, options = {}) {
  if (!mountEl) return;

  const words = Array.isArray(options.words) ? options.words : [];
  const wordSet = new Set(
    words
      .map(w => (typeof w === 'string' ? w : w?.word))
      .filter(Boolean)
      .map(s => String(s).toLowerCase())
  );

  let chosen = null;
  let overlapWords = [];
  if (wordSet.size > 0) {
    let bestScore = 0;
    for (const sc of SCENARIOS) {
      const hits = (sc.vocabWords || []).filter(w => wordSet.has(String(w.word).toLowerCase())).map(w => w.word);
      const tbBonus = options.textbookId && (sc.linkedTextbooks || []).includes(options.textbookId) ? 0.5 : 0;
      if (hits.length + tbBonus > bestScore && hits.length > 0) {
        bestScore = hits.length + tbBonus;
        chosen = sc;
        overlapWords = hits;
      }
    }
  }
  if (!chosen) {
    chosen = getRecommendedScenariosForTextbook(options.textbookId, 1)[0] || SCENARIOS[0];
  }

  const prog = getScenarioProgress();
  const rec = prog.completed[chosen.id];
  const previewWords = (chosen.vocabWords || []).slice(0, 4);
  const unitLabel = options.unitName ? `刚完成「${options.unitName}」词锋训练` : '趁记忆鲜活';

  mountEl.innerHTML = `
    <section class="v10-sc-report-card">
      <div class="v10-sc-report-main">
        <div class="v10-sc-rail-kicker">SCENARIO PRACTICE · 学以致用</div>
        <h3 class="v10-sc-report-title">${escapeHtml(unitLabel)}，把词汇放进真实对话练一遍</h3>
        <p class="v10-sc-report-desc">
          推荐场景：<strong>${escapeHtml(chosen.title)}</strong>（${escapeHtml(chosen.levelTag)} · ${chosen.durationMin} 分钟）— ${escapeHtml(chosen.goal)}
        </p>
        <div class="v10-sc-report-words">
          ${overlapWords.length > 0 ? `<span class="v10-sc-status-pill is-match">含本局词：${escapeHtml(overlapWords.slice(0, 3).join(', '))}</span>` : ''}
          ${previewWords.map(w => `<span class="v10-sc-word-chip">${escapeHtml(w.word)}</span>`).join('')}
          ${rec ? `<span class="v10-sc-status-pill is-done">最佳 ${rec.bestScore}%</span>` : ''}
        </div>
      </div>

      <div class="v10-sc-report-actions">
        <button type="button" class="v10-btn-primary v10-btn-sm" data-sc-report-open="${escapeHtml(chosen.id)}">
          进入场景演练 →
        </button>
        <button type="button" class="v10-btn-secondary v10-btn-sm" data-sc-report-all="1">
          浏览全部 ${SCENARIOS.length} 个场景
        </button>
      </div>
    </section>
  `;

  mountEl.onclick = (e) => {
    const openBtn = e.target.closest('[data-sc-report-open]');
    if (openBtn && mountEl.contains(openBtn)) {
      options.onOpenScenario?.(openBtn.dataset.scReportOpen);
      return;
    }
    const allBtn = e.target.closest('[data-sc-report-all]');
    if (allBtn && mountEl.contains(allBtn)) {
      options.onOpenAll?.();
    }
  };
}
