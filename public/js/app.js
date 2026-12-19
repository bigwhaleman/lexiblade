// LexiBlade Main Application Controller

import { TEXTBOOKS, parseCustomWordText, autoForgeWeapon } from './textbooks.js';
import { renderWeaponSVG } from './weapons-svg.js';
import { audio } from './audio.js';
import { ArenaCanvas } from './arena-canvas.js';
import { MODES, HERO_CLASSES, GameEngine } from './game-engine.js';
import { socialStore, onRaidAction } from './social-backend.js';
import { initSocialUI, renderTeamBattleBar, renderTeamReportCard } from './social-ui.js';
import {
  CLARVY_BRAND,
  renderRadarSVG,
  generateBattlePosterDataUrl,
  downloadBattlePoster,
  buildCustomDeckPrompt,
  buildWeakWordsStoryPrompt,
  buildViralShareCopy,
  copyTextSafe,
  renderClarvyShowcaseHTML,
  renderCustomAiHelperHTML,
  renderReportClarvyCardHTML,
  renderClarvyAboutModalHTML,
  renderPosterPreviewModalHTML
} from './clarvy-growth.js';
import {
  TouchKeyboardController,
  TOUCH_INPUT_MODES,
  detectPreferredInputMode
} from './touch-keyboard.js';
import {
  renderDictationDeck,
  pulseDictationWave,
  renderDictationReportBadge
} from './dictation-ui.js';
import { srsStore } from './srs-engine.js';
import {
  renderLobbySrsBanner,
  renderSrsView,
  renderReportSrsDelta
} from './srs-ui.js?v=11';
import { campaignStore } from './campaign-engine.js';
import {
  renderCampaignView,
  renderLobbyCampaignStrip,
  renderReportCampaignCard
} from './campaign-ui.js?v=11';
import { renderMistakesVault } from './mistakes-ui.js?v=2';
import {
  renderFormationConsole,
  getFormationMeta
} from './formation-duel.js';
import {
  loadVocabManifest,
  loadOfficialTextbookPack,
  getCachedTextbookPack,
  searchUnitsByQuery,
  buildRandomUnmasteredDeck
} from './vocab-loader.js';
import { initThemeController } from './theme.js';
import {
  renderScenarioStudio,
  resumeScenarioAiTask,
  renderLobbyScenarioStrip,
  renderReportScenarioCard,
  getScenarioStats
} from './scenario-ui.js?v=12';
import { getScenarioById } from './scenario-data.js';
import { getGrammarTierForTextbook } from './grammar.js';
import {
  getTopicById,
  resolveTopicForQuestion,
  resolveQuickHintForQuestion
} from './grammar-curriculum.js';
import { grammarStore } from './grammar-store.js';
import {
  renderGrammarDojo,
  resumeGrammarAiTask,
  renderBattleGrammarPreview,
  cleanupGrammarDojo
} from './grammar-ui.js?v=3';
import {
  handleOAuthCallbackOnBoot,
  getAuthState,
  loginWithClarvy,
  logoutClarvyAuth,
  trackClarvyEvent,
  buildClarvyExternalUrl
} from './clarvy-ai-client.js';
import {
  initClarvyAiUI,
  openClarvyAiDrawer,
  resumePendingAiTask,
  reloadAiTutorFromStorage
} from './clarvy-ai-ui.js';
import {
  PROGRESS_HYDRATED_EVENT,
  cloudSyncManager
} from './cloud-sync.js';
import {
  DAILY_TEXTBOOKS,
  normalizeDailyTextbookId,
  getDailyTextbookMeta,
  getShanghaiDateKey,
  getRecentShanghaiDateKeys,
  getNextShanghaiMidnightMs,
  loadDailyChallengeDeck,
  fetchDailyToday,
  submitDailyResult,
  fetchDailyLeaderboard,
  getLocalDailyBest,
  buildDailyShareText
} from './daily-challenge.js';
import {
  renderLobbyDailyCard,
  renderReportDailyCard,
  renderDailyLeaderboardBanner,
  renderDailyLeaderboardRows
} from './daily-ui.js';
import {
  radioPlayer,
  reloadRadioFromStorage
} from './radio-player.js';

const STORAGE_MISTAKES = 'lexiblade_mistakes_v1';
const STORAGE_MASTERED = 'lexiblade_mastered_v1';
const STORAGE_NICK = 'lexiblade_nickname_v1';
const STORAGE_LEADERBOARD = 'lexiblade_leaderboard_v1';
const STORAGE_CUSTOM_DECKS = 'lexiblade_custom_decks_v1';
const STORAGE_PREFS = 'lexiblade_prefs_v2';
const STORAGE_AI_ENRICHMENTS = 'lexiblade_ai_enrichments_v1';
const STORAGE_DAILY_GUEST_ID = 'lexiblade_daily_guest_id_v1';

const FALLBACK_MODE_SPECS = {
  focus: {
    id: 'focus',
    name: '黄金甜点局 (6分钟 · 6词)',
    durationSec: 360,
    wordCount: 6,
    batchSizes: [3, 3],
    capacityDesc: '6分钟 · 6词 (3+3分批滚雪球)'
  },
  standard: {
    id: 'standard',
    name: '标准进阶局 (10分钟 · 10词)',
    durationSec: 600,
    wordCount: 10,
    batchSizes: [3, 3, 4],
    capacityDesc: '10分钟 · 10词 (3+3+4分批滚雪球)'
  },
  quick: {
    id: 'quick',
    name: '碎片速战局 (3分钟 · 4词)',
    durationSec: 180,
    wordCount: 4,
    batchSizes: [4],
    capacityDesc: '3分钟 · 4词 (轻量速战)'
  }
};

function getModeSpec(modeId) {
  const fb = FALLBACK_MODE_SPECS[modeId] || FALLBACK_MODE_SPECS.focus;
  const fromEngine = MODES?.[modeId];
  if (!fromEngine) return fb;
  return {
    ...fb,
    ...fromEngine,
    capacityDesc: fb.capacityDesc
  };
}

const SEED_COMMUNITY_DECKS = [
  {
    id: 'seed-tech',
    title: 'AI 与前沿科技 10 词特训',
    author: 'LexiBlade 教研组',
    playCount: 128,
    words: [
      { word: 'algorithm', zh: '算法；运算规则' },
      { word: 'autonomous', zh: '自主的；自动驾驶的' },
      { word: 'architecture', zh: '架构；体系结构' },
      { word: 'optimize', zh: '优化；使最优化' },
      { word: 'inference', zh: '推理；推断' },
      { word: 'benchmark', zh: '基准；评测标准' },
      { word: 'latency', zh: '延迟；潜伏期' },
      { word: 'scalable', zh: '可扩展的' },
      { word: 'alignment', zh: '对齐；校准' },
      { word: 'synthesis', zh: '合成；综合' }
    ]
  },
  {
    id: 'seed-biz',
    title: '职场会议高频 10 词速战',
    author: 'LexiBlade 教研组',
    playCount: 94,
    words: [
      { word: 'agenda', zh: '议程；日程' },
      { word: 'milestone', zh: '里程碑' },
      { word: 'deliverable', zh: '可交付成果' },
      { word: 'stakeholder', zh: '利益相关方' },
      { word: 'feasibility', zh: '可行性' },
      { word: 'streamline', zh: '精简；提高效率' },
      { word: 'collaborate', zh: '合作；协作' },
      { word: 'proposal', zh: '提案；建议' },
      { word: 'benchmark', zh: '标杆；基准' },
      { word: 'execution', zh: '执行；实施' }
    ]
  }
];

const appState = {
  view: 'lobby',
  selectedTextbookId: TEXTBOOKS[1]?.id || TEXTBOOKS[0].id, // Default: PEP Senior High (balanced showcase)
  selectedUnitId: TEXTBOOKS[1]?.units[0]?.id || TEXTBOOKS[0].units[0].id,
  mode: 'focus',
  heroClass: 'blade_master',
  difficulty: 'knight',
  assistMode: 'guided',
  wordSliceMode: 'smart',
  relaxedGrammar: false,
  dictationMode: false,
  syntaxBarrierEnabled: true,
  inputMode: null,
  accent: 'en-US',
  muted: false,
  speechRate: 0.95,
  engine: null,
  canvas: null,
  touchKeyboard: null,
  lastReport: null,
  lastSrsDeltas: [],
  lastCampaignDelta: null,
  campaignWorldId: null,
  campaignVolumeId: null,
  campaignUnitId: null,
  campaignChapterIndex: null,
  pendingScenarioId: null,
  srsFilter: 'all',
  grammarTimerId: null,
  grammarTimeLeft: 0,
  grammarResolved: false,
  orderSelectedIndices: [],
  currentSnapshot: null,
  lastDockSig: '',
  lastActiveIconSig: '',
  lastContextClozeSig: '',
  lastBarrierSig: '',
  barrierOrderId: '',
  barrierOrderSelected: [],
  barrierHintBarrierId: null,
  barrierHintVisible: false,
  barrierFeedback: null,
  barrierFeedbackTimerId: null,
  activeTeam: null,
  socialUI: null,
  lbScope: 'all',
  lastTeamBarSig: '',
  spellFlashTimerId: null,
  dictationDoubleTimerId: null,
  dictationWrongReplayTimerId: null,
  exampleVisibleForWord: '',
  clearMistakesArmed: false,
  clearMistakesTimerId: null,
  imeComposing: false,
  lastTypedLen: 0,
  pausedByAiTutor: false,
  // V7 Official Full-Scale Vocabulary Browser state
  vocabManifest: null,
  selectedVolumeId: 'curated',
  unitPage: 1,
  vocabSearchQuery: '',
  vocabLoadingTbId: null,
  // V12 Phase 2B Daily Same-Paper Challenge & Streak Shield state
  dailyTextbookId: TEXTBOOKS[1]?.id || TEXTBOOKS[0].id,
  dailyDeckCache: {},
  dailyTodayCache: {},
  dailyPreviewExpanded: true,
  dailyLoadingTbId: null,
  dailyShieldAlert: null,
  dailyLbDateKey: '',
  dailyLbRequestSeq: 0,
  lastDailyResult: null
};

// Local Persistence Helpers
function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

function saveJSON(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
}

function savePrefs() {
  saveJSON(STORAGE_PREFS, {
    selectedTextbookId: appState.selectedTextbookId,
    selectedUnitId: appState.selectedUnitId,
    selectedVolumeId: appState.selectedVolumeId,
    mode: appState.mode,
    heroClass: appState.heroClass,
    difficulty: appState.difficulty,
    assistMode: appState.assistMode,
    wordSliceMode: appState.wordSliceMode,
    relaxedGrammar: !!appState.relaxedGrammar,
    dictationMode: !!appState.dictationMode,
    syntaxBarrierEnabled: appState.syntaxBarrierEnabled !== false,
    inputMode: appState.inputMode,
    accent: appState.accent,
    muted: !!appState.muted,
    speechRate: appState.speechRate
  });
}

function loadPrefs() {
  const saved = loadJSON(STORAGE_PREFS, null);
  if (!saved || typeof saved !== 'object') return;

  if (saved.selectedTextbookId && TEXTBOOKS.some(t => t.id === saved.selectedTextbookId)) {
    appState.selectedTextbookId = saved.selectedTextbookId;
  }
  const tb = TEXTBOOKS.find(t => t.id === appState.selectedTextbookId) || TEXTBOOKS[0];
  if (saved.selectedUnitId) {
    appState.selectedUnitId = saved.selectedUnitId;
  } else {
    appState.selectedUnitId = tb.units[0].id;
  }
  if (typeof saved.selectedVolumeId === 'string' && saved.selectedVolumeId) {
    appState.selectedVolumeId = saved.selectedVolumeId;
  }

  if (['focus', 'standard', 'quick'].includes(saved.mode)) {
    appState.mode = saved.mode;
  }
  if (saved.heroClass && HERO_CLASSES[saved.heroClass]) {
    appState.heroClass = saved.heroClass;
  }
  if (['apprentice', 'knight', 'master'].includes(saved.difficulty)) {
    appState.difficulty = saved.difficulty;
  }
  if (['guided', 'standard', 'hardcore'].includes(saved.assistMode)) {
    appState.assistMode = saved.assistMode;
  }
  if (['smart', 'part1', 'mid', 'part2'].includes(saved.wordSliceMode)) {
    appState.wordSliceMode = saved.wordSliceMode;
  }
  if (typeof saved.relaxedGrammar === 'boolean') {
    appState.relaxedGrammar = saved.relaxedGrammar;
  }
  if (typeof saved.dictationMode === 'boolean') {
    appState.dictationMode = saved.dictationMode;
  }
  if (typeof saved.syntaxBarrierEnabled === 'boolean') {
    appState.syntaxBarrierEnabled = saved.syntaxBarrierEnabled;
  }
  if (saved.inputMode && TOUCH_INPUT_MODES.includes(saved.inputMode)) {
    appState.inputMode = saved.inputMode;
  }
  if (saved.accent === 'en-GB' || saved.accent === 'en-US') {
    appState.accent = saved.accent;
  }
  if (typeof saved.muted === 'boolean') {
    appState.muted = saved.muted;
  }
  if (typeof saved.speechRate === 'number' && Number.isFinite(saved.speechRate)) {
    appState.speechRate = Math.max(0.7, Math.min(1.2, saved.speechRate));
  }
}

function applySpeechRate(rate) {
  const clamped = Math.max(0.7, Math.min(1.2, Number(rate) || 0.95));
  appState.speechRate = clamped;
  if (typeof audio.setSpeechRate === 'function') {
    audio.setSpeechRate(clamped);
  } else {
    audio.speechRate = clamped;
  }
  const btn = document.getElementById('btn-speech-rate');
  if (btn) {
    const isSlow = clamped <= 0.85;
    btn.textContent = isSlow ? '🐢 慢读 0.8×' : '🐇 常速';
    btn.classList.toggle('active-chip', isSlow);
  }
}

function syncControlsWithState() {
  audio.setAccent(appState.accent);
  audio.setMuted(appState.muted);
  applySpeechRate(appState.speechRate);

  const accentBtn = document.getElementById('btn-accent');
  if (accentBtn) accentBtn.textContent = appState.accent === 'en-US' ? '🇺🇸 美音' : '🇬🇧 英音';

  const muteBtn = document.getElementById('btn-mute');
  if (muteBtn) muteBtn.textContent = appState.muted ? '🔇 已静音' : '🔊 音效开';

  document.querySelectorAll('#hero-class-selector .hero-class-card').forEach(b => {
    b.classList.toggle('active', b.dataset.heroClass === appState.heroClass);
  });
  document.querySelectorAll('#mode-selector .seg-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.mode === appState.mode);
  });
  document.querySelectorAll('#diff-selector .seg-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.diff === appState.difficulty);
  });
  document.querySelectorAll('#assist-selector .seg-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.assist === appState.assistMode);
  });

  const relaxedToggle = document.getElementById('toggle-relaxed-grammar');
  if (relaxedToggle) relaxedToggle.checked = !!appState.relaxedGrammar;

  const dictToggle = document.getElementById('toggle-dictation-mode');
  if (dictToggle) dictToggle.checked = !!appState.dictationMode;
  const dictCard = document.getElementById('dictation-toggle-card');
  if (dictCard) dictCard.classList.toggle('active', !!appState.dictationMode);

  const barrierToggle = document.getElementById('toggle-syntax-barrier');
  if (barrierToggle) barrierToggle.checked = appState.syntaxBarrierEnabled !== false;
  const barrierCard = document.getElementById('syntax-barrier-toggle-card');
  if (barrierCard) barrierCard.classList.toggle('active', appState.syntaxBarrierEnabled !== false);
}

function notifyToast(message, type = 'info') {
  const text = String(message || '').trim();
  if (!text) return;
  if (appState.socialUI?.showToast) {
    appState.socialUI.showToast(text, type);
    return;
  }
  let host = document.getElementById('social-toast-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'social-toast-host';
    host.className = 'social-toast-host';
    host.setAttribute('aria-live', 'polite');
    document.body.appendChild(host);
  }
  const icons = { success: '✅', warn: '⚠️', error: '❌', info: '✨' };
  const toast = document.createElement('div');
  toast.className = `social-toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || '✨'}</span><span>${escapeHtml(text)}</span>`;
  host.appendChild(toast);
  while (host.children.length > 4) host.removeChild(host.firstChild);
  setTimeout(() => {
    toast.classList.add('leaving');
    setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 220);
  }, 3200);
}

function getMistakesMap() { return loadJSON(STORAGE_MISTAKES, {}); }
function getSortedMistakesList() {
  return Object.values(getMistakesMap()).sort((a, b) => (b.wrongCount || 0) - (a.wrongCount || 0));
}
function getMasteredSet() { return new Set(loadJSON(STORAGE_MASTERED, [])); }
function getAiEnrichmentsMap() { return loadJSON(STORAGE_AI_ENRICHMENTS, {}); }

function applyAiEnrichmentsToWords(words) {
  if (!Array.isArray(words) || words.length === 0) return words || [];
  const enrichments = getAiEnrichmentsMap();
  if (!enrichments || typeof enrichments !== 'object' || Object.keys(enrichments).length === 0) {
    return words;
  }
  return words.map((w) => {
    if (!w || !w.word) return w;
    const key = String(w.word).trim().toLowerCase();
    const e = enrichments[key];
    if (!e || typeof e !== 'object') return w;
    return {
      ...w,
      tip: e.tip || w.tip,
      example: e.example || w.example,
      exampleZh: e.exampleZh || w.exampleZh,
      rootCause: e.rootCause || w.rootCause || '',
      aiEnriched: true
    };
  });
}

function applyMistakesAiEnrichment(items) {
  if (!Array.isArray(items) || items.length === 0) return 0;
  const enrichments = getAiEnrichmentsMap();
  const mistakes = getMistakesMap();
  const now = Date.now();
  let updatedCount = 0;
  let mistakesTouched = false;

  const findMistakeEntry = (rawWord, lowerKey) => {
    if (Object.prototype.hasOwnProperty.call(mistakes, rawWord)) return mistakes[rawWord];
    if (Object.prototype.hasOwnProperty.call(mistakes, lowerKey)) return mistakes[lowerKey];
    for (const k of Object.keys(mistakes)) {
      const m = mistakes[k];
      const mw = String(m?.word || '').trim().toLowerCase();
      if (k.toLowerCase() === lowerKey || (mw && mw === lowerKey)) return m;
    }
    return null;
  };

  items.forEach((item) => {
    const rawWord = String(item?.word || '').trim();
    const key = rawWord.toLowerCase();
    if (!key) return;

    const prev = enrichments[key] && typeof enrichments[key] === 'object' ? enrichments[key] : {};
    const nextTip = String(item?.tip || '').trim() || prev.tip || '';
    const nextExample = String(item?.example || '').trim() || prev.example || '';
    const nextExampleZh = String(item?.exampleZh || '').trim() || prev.exampleZh || '';
    const nextRootCause = String(item?.rootCause || '').trim() || prev.rootCause || '';

    if (!nextTip && !nextExample && !nextExampleZh && !nextRootCause) return;

    enrichments[key] = {
      tip: nextTip,
      example: nextExample,
      exampleZh: nextExampleZh,
      rootCause: nextRootCause,
      updatedAt: now,
      aiEnriched: true
    };
    updatedCount += 1;

    const targetMistake = findMistakeEntry(rawWord, key);
    if (targetMistake) {
      if (nextTip) targetMistake.tip = nextTip;
      if (nextExample) targetMistake.example = nextExample;
      if (nextExampleZh) targetMistake.exampleZh = nextExampleZh;
      if (nextRootCause) targetMistake.rootCause = nextRootCause;
      targetMistake.aiEnriched = true;
      targetMistake.updatedAt = now;
      mistakesTouched = true;
    }

    if (Array.isArray(appState.lastReport?.weapons)) {
      const repHit = appState.lastReport.weapons.find(
        (rw) => String(rw?.word || '').trim().toLowerCase() === key
      );
      if (repHit) {
        if (nextTip) repHit.tip = nextTip;
        if (nextExample) repHit.example = nextExample;
        if (nextExampleZh) repHit.exampleZh = nextExampleZh;
        if (nextRootCause) repHit.rootCause = nextRootCause;
        repHit.aiEnriched = true;
      }
    }
  });

  if (updatedCount > 0) {
    saveJSON(STORAGE_AI_ENRICHMENTS, enrichments);
  }
  if (mistakesTouched) {
    saveJSON(STORAGE_MISTAKES, mistakes);
  }
  if (updatedCount > 0 || mistakesTouched) {
    cloudSyncManager.schedulePush('ai_enrichment');
  }
  if (appState.view === 'mistakes') {
    renderMistakesView({ preserveClearArmed: true });
  }
  return updatedCount;
}

function captureOAuthReturnSnapshot(pendingAiTask = null) {
  return {
    view: appState.view,
    lastReport: appState.lastReport || null,
    customTitle: document.getElementById('custom-title')?.value || '',
    customDraft: document.getElementById('custom-words-input')?.value || '',
    pendingAiTask: pendingAiTask || null,
    savedAt: Date.now()
  };
}

const LIVE_VIEW_LABELS = {
  lobby: '备战大厅',
  arena: '竞技场对决',
  grammar: '语法道场',
  scenarios: '场景实战',
  campaign: '闯关地图',
  review: '复习曲线',
  mistakes: '错词熔炉',
  report: '战后复盘',
  custom: '自定义词单',
  daily: '每日同卷',
  leaderboard: '荣耀榜单',
  social: '词锋战队'
};

function collectLiveLearningContext(override = null) {
  const view = appState.view || 'lobby';
  const viewLabel = LIVE_VIEW_LABELS[view] || '英语学习';
  let textbookId = '';
  let textbookName = '';
  let unitName = '';
  try {
    textbookId = appState.selectedTextbookId || '';
    textbookName = getSelectedTextbook()?.name || '';
    unitName = getSelectedUnit()?.name || '';
  } catch {
    // Graceful fallback
  }

  const ctx = {
    view,
    viewLabel,
    textbookId,
    textbookName,
    unitName
  };

  try {
    if (view === 'arena' && (appState.currentSnapshot || appState.engine)) {
      const snap = appState.currentSnapshot;
      const eng = appState.engine;
      if (eng?.textbookName) ctx.textbookName = eng.textbookName;
      if (eng?.unitName) ctx.unitName = eng.unitName;

      const activeWeapon = snap?.activeWeapon || (eng?.weapons?.[eng.activeWeaponIdx]) || eng?.weapons?.[0] || null;
      if (activeWeapon && activeWeapon.word) {
        ctx.activeWord = {
          word: String(activeWeapon.word || '').trim(),
          zh: String(activeWeapon.zh || '').trim(),
          phonetic: String(activeWeapon.phonetic || '').trim(),
          pos: String(activeWeapon.pos || '').trim(),
          example: String(activeWeapon.example || '').trim(),
          exampleZh: String(activeWeapon.exampleZh || '').trim()
        };
      }
      const rawWeapons = Array.isArray(snap?.weapons)
        ? snap.weapons
        : (Array.isArray(eng?.weapons) ? eng.weapons : []);
      if (rawWeapons.length > 0) {
        ctx.sessionWords = rawWeapons
          .filter(w => w && w.word)
          .slice(0, 8)
          .map(w => ({
            word: String(w.word || '').trim(),
            zh: String(w.zh || '').trim(),
            pos: String(w.pos || '').trim()
          }));
      }
    } else if (view === 'grammar') {
      const grRoot = document.getElementById('view-grammar');
      if (grRoot) {
        const titleEl = grRoot.querySelector('.v10-gr-ws-title, .v10-gr-card-title');
        const formulaEl = grRoot.querySelector('.v10-gr-formula-expr, .v10-gr-hint-formula code, .v10-gr-formula-mini-code');
        const promptEl = grRoot.querySelector('.v10-gr-prompt-text, .v10-gr-inline-prompt');
        const grammarTopic = titleEl?.textContent?.trim() || '';
        const grammarFormula = formulaEl?.textContent?.trim() || '';
        const grammarPrompt = promptEl?.textContent?.trim() || '';
        if (grammarTopic) ctx.grammarTopic = grammarTopic;
        if (grammarFormula) ctx.grammarFormula = grammarFormula;
        if (grammarPrompt) ctx.grammarPrompt = grammarPrompt.slice(0, 140);
      }
    } else if (view === 'scenarios') {
      const scRoot = document.getElementById('view-scenarios');
      if (scRoot) {
        const titleEl = scRoot.querySelector('.v10-sc-stage-title, .v10-sc-hall-title');
        const promptEl = scRoot.querySelector('.v10-sc-prompt-hint');
        const npcLines = scRoot.querySelectorAll('.v10-sc-msg-npc .v10-sc-line-en, .v10-sc-model-en');
        const lastNpcEl = npcLines.length > 0 ? npcLines[npcLines.length - 1] : null;
        const scenarioTitle = titleEl?.textContent?.trim() || '';
        const scenarioPrompt = promptEl?.textContent?.trim() || '';
        const scenarioLine = lastNpcEl?.textContent?.trim() || '';
        if (scenarioTitle) ctx.scenarioTitle = scenarioTitle;
        if (scenarioPrompt) ctx.scenarioPrompt = scenarioPrompt.slice(0, 140);
        if (scenarioLine) ctx.scenarioLine = scenarioLine.slice(0, 140);
      }
    } else if (view === 'report' && appState.lastReport) {
      if (appState.lastReport.textbookName) ctx.textbookName = appState.lastReport.textbookName;
      if (appState.lastReport.unitName) ctx.unitName = appState.lastReport.unitName;
      const reportWords = extractReportWordsForAi(appState.lastReport);
      if (Array.isArray(reportWords) && reportWords.length > 0) {
        ctx.weakWords = reportWords.slice(0, 6).map(w => ({
          word: String(w.word || '').trim(),
          zh: String(w.zh || '').trim(),
          wrongCount: Number(w.wrongCount || w.mistakeCount || 0)
        }));
      }
    }
  } catch {
    // Never throw on DOM/state read
  }

  try {
    const topMistakes = Object.values(getMistakesMap())
      .filter(m => m && m.word)
      .sort((a, b) => (b.wrongCount || 0) - (a.wrongCount || 0))
      .slice(0, 4)
      .map(m => ({
        word: String(m.word || '').trim(),
        zh: String(m.zh || '').trim(),
        wrongCount: Number(m.wrongCount || 1),
        lastWrong: String(m.lastWrong || '').trim()
      }));
    if (topMistakes.length > 0) {
      ctx.topMistakes = topMistakes;
    }
  } catch {
    // Graceful fallback
  }

  if (override && typeof override === 'object') {
    Object.assign(ctx, override);
    if (Object.prototype.hasOwnProperty.call(override, 'activeWord')) {
      ctx.activeWord = override.activeWord;
    }
  }

  return ctx;
}

function syncTopbarAiAuthState() {
  const auth = getAuthState();
  const connected = Boolean(auth && auth.connected);
  const btn = document.getElementById('btn-topbar-ai');
  if (btn) {
    btn.classList.toggle('is-connected', connected);
    btn.title = connected
      ? `已连接从简 Clarvy（${auth.user?.displayName || '已授权'}）· 全场景 AI 助教（随学随问、错词微故事、一键造词单，快捷键 Alt+/）`
      : '打开从简 Clarvy 全场景 AI 助教（随学随问、错词微故事、一键造词单，快捷键 Alt+/）';
  }
  const fab = document.getElementById('v10-floating-tutor-fab');
  if (fab) {
    fab.classList.toggle('is-connected', connected);
  }
}

function recordBattleProgress(report) {
  const mistakes = getMistakesMap();
  const mastered = getMasteredSet();

  report.weapons.forEach(w => {
    const isMastered = typeof w.isMastered === 'boolean'
      ? w.isMastered
      : (w.masteryScore >= 80 && (w.mistakeCount === 0 || (w.recentStreak || 0) >= 2));

    if (isMastered) {
      mastered.add(w.word);
      if (mistakes[w.word]) {
        delete mistakes[w.word];
        cloudSyncManager.recordMistakeCleared(w.word);
      }
    } else if (w.mistakeCount > 0 || w.masteryScore < 65) {
      const prevMistake = mistakes[w.word];
      mistakes[w.word] = {
        word: w.word,
        syllables: w.syllables || '',
        phonetic: w.phonetic,
        pos: w.pos,
        zh: w.zh,
        example: w.example,
        exampleZh: w.exampleZh,
        tip: w.tip,
        rootCause: w.rootCause || prevMistake?.rootCause || '',
        aiEnriched: Boolean(w.aiEnriched || prevMistake?.aiEnriched),
        weaponType: w.weaponType,
        weaponName: w.weaponName,
        element: w.element,
        wrongCount: (prevMistake?.wrongCount || 0) + Math.max(1, w.mistakeCount),
        lastWrong: w.wrongInputs[w.wrongInputs.length - 1] || '',
        updatedAt: Date.now()
      };
    }
  });

  saveJSON(STORAGE_MISTAKES, mistakes);
  saveJSON(STORAGE_MASTERED, Array.from(mastered));
  appState.lastSrsDeltas = srsStore.recordBattle(report);
  appState.lastCampaignDelta = campaignStore.recordBattle(report);
  updateLocalCounters();
}

function updateLocalCounters() {
  const mistakes = Object.values(getMistakesMap());
  const mastered = getMasteredSet();
  const srsSummary = srsStore.getSummary();
  const campGlobal = campaignStore.getGlobalProgress();

  const badge = document.getElementById('nav-mistake-count');
  if (badge) badge.textContent = String(mistakes.length);
  const masteredEl = document.getElementById('launch-mastered-count');
  if (masteredEl) masteredEl.textContent = `${mastered.size} 词`;

  const campBadge = document.getElementById('nav-campaign-badge');
  if (campBadge) {
    campBadge.textContent = campGlobal.claimableCount > 0 ? `🎁${campGlobal.claimableCount}` : '🎁';
    campBadge.classList.toggle('hidden', campGlobal.claimableCount <= 0);
  }

  const revBadge = document.getElementById('nav-review-badge');
  if (revBadge) {
    revBadge.textContent = String(srsSummary.dueCount);
    revBadge.classList.toggle('hidden', srsSummary.dueCount <= 0);
  }
  updateGrammarNavBadge();
  const srsDueEl = document.getElementById('launch-srs-due');
  if (srsDueEl) {
    if (srsSummary.dueCount > 0) {
      srsDueEl.textContent = `${srsSummary.dueCount} 词待复习 (留存 ${srsSummary.avgRetention}%)`;
    } else if (srsSummary.totalTracked > 0) {
      srsDueEl.textContent = `今日清零 · 已追踪 ${srsSummary.totalTracked} 词`;
    } else {
      srsDueEl.textContent = '完成首局自动排期';
    }
  }
  updatePulseStreakChip(srsSummary);
}

function clearDictationTimers() {
  if (appState.dictationDoubleTimerId) {
    clearTimeout(appState.dictationDoubleTimerId);
    appState.dictationDoubleTimerId = null;
  }
  if (appState.dictationWrongReplayTimerId) {
    clearTimeout(appState.dictationWrongReplayTimerId);
    appState.dictationWrongReplayTimerId = null;
  }
}

function focusSpellInputIfNative() {
  if (appState.touchKeyboard && appState.touchKeyboard.getMode() !== 'native') {
    return;
  }
  const el = document.getElementById('spell-input');
  if (!el) return;
  try {
    el.focus({ preventScroll: true });
  } catch (_) {
    el.focus();
  }
}

function speakActiveWord(mode = 'normal', weaponOverride = null) {
  const w = weaponOverride || appState.currentSnapshot?.activeWeapon;
  if (!w || !w.word) return;
  clearDictationTimers();
  const dictHost = document.getElementById('dictation-deck-host');
  const isDict = !!appState.currentSnapshot?.dictationMode || !!appState.engine?.dictationMode;

  if (mode === 'slow') {
    audio.speak(w.word, { slow: true });
    if (isDict && dictHost) pulseDictationWave(dictHost, 1450);
    return;
  }
  if (mode === 'double') {
    audio.speak(w.word);
    if (isDict && dictHost) pulseDictationWave(dictHost, 1000);
    const targetWord = w.word;
    appState.dictationDoubleTimerId = setTimeout(() => {
      appState.dictationDoubleTimerId = null;
      if (appState.view !== 'arena' || !appState.engine || appState.engine.finished) return;
      if (appState.currentSnapshot?.activeWeapon?.word !== targetWord) return;
      audio.speak(targetWord, { slow: true });
      if (isDict && dictHost) pulseDictationWave(dictHost, 1450);
    }, 920);
    return;
  }
  audio.speak(w.word);
  if (isDict && dictHost) pulseDictationWave(dictHost, 1100);
}

function renderLobbySrsBannerHost() {
  const host = document.getElementById('lobby-srs-banner');
  if (!host) return;
  renderLobbySrsBanner(host, {
    store: srsStore,
    onStartReview: (opts) => startSrsReviewBattle(opts),
    onOpenSrsView: () => switchView('review')
  });
}

function renderLobbyCampaignStripHost() {
  const host = document.getElementById('lobby-campaign-strip');
  if (!host) return;
  renderLobbyCampaignStrip(host, {
    store: campaignStore,
    textbookId: appState.selectedTextbookId,
    volumeId: appState.selectedVolumeId,
    onOpenMap: (tbId, unitId, volumeId) => openCampaignMap(tbId, unitId, volumeId),
    onQuickLaunchStage: ({ textbookId, unitId, volumeId }) => launchCampaignStage({ textbookId, unitId, volumeId })
  });
}

// ==================== V12 PHASE 2B: DAILY SAME-PAPER CHALLENGE & STREAK SHIELD ====================

function getOrCreateDailyGuestId() {
  try {
    const existing = localStorage.getItem(STORAGE_DAILY_GUEST_ID);
    if (existing && existing.trim()) return existing.trim();
    const generated = `guest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(STORAGE_DAILY_GUEST_ID, generated);
    return generated;
  } catch (_) {
    return `guest-${Date.now().toString(36)}`;
  }
}

function getDailyParticipantIdentity() {
  const acct = socialStore.getAccount();
  const auth = getAuthState();
  const savedNick = (() => {
    try { return localStorage.getItem(STORAGE_NICK) || ''; } catch (_) { return ''; }
  })();
  const nickname = String(
    acct?.nickname || auth?.user?.displayName || savedNick || '词锋挑战者'
  ).trim().slice(0, 24);
  return {
    accountId: acct?.accountId || getOrCreateDailyGuestId(),
    nickname: nickname || '词锋挑战者',
    avatar: acct?.avatar || '⚔️',
    displayAccount: acct?.displayAccount || ''
  };
}

function resolveValidDailyTextbookId(tbId) {
  const candidate = String(tbId || '').trim();
  if (DAILY_TEXTBOOKS.some((t) => t.id === candidate)) return candidate;
  if (DAILY_TEXTBOOKS.some((t) => t.id === appState.selectedTextbookId)) return appState.selectedTextbookId;
  return normalizeDailyTextbookId(candidate);
}

function updatePulseStreakChip(srsSummaryOverride = null) {
  const chip = document.getElementById('v10-pulse-streak-chip');
  if (!chip) return;
  const summary = srsSummaryOverride || srsStore.getSummary?.() || {};
  const streakDays = Math.max(0, Number(summary.streakDays ?? 0));
  const shieldCount = Math.max(0, Number(summary.shieldCount ?? 1));
  const shieldMax = Math.max(1, Number(summary.shieldMax ?? 3));
  const atRisk = Boolean(summary.atRiskToday);
  const studiedToday = Boolean(summary.studiedToday);

  chip.textContent = `连胜 ${streakDays} 天 · 护盾 ${shieldCount}/${shieldMax}`;
  chip.classList.toggle('is-at-risk', atRisk);
  chip.classList.toggle('is-active', studiedToday && streakDays > 0);
  chip.title = atRisk
    ? `已连续学习 ${streakDays} 天，今日尚未打卡；当前拥有 ${shieldCount}/${shieldMax} 枚连胜护盾`
    : `连续学习 ${streakDays} 天 · 连胜护盾 ${shieldCount}/${shieldMax}`;
}

function renderLobbyDailyCardSync(tbId, dateKey) {
  const host = document.getElementById('lobby-daily-challenge-strip');
  if (!host) return;
  const cacheKey = `${dateKey}:${tbId}`;
  const deck = appState.dailyDeckCache[cacheKey] || null;
  const todayData = appState.dailyTodayCache[cacheKey] || null;
  const localBest = getLocalDailyBest(dateKey, tbId);
  const streakStatus = typeof srsStore.getStreakStatus === 'function'
    ? srsStore.getStreakStatus()
    : (srsStore.getSummary?.()?.streakStatus || null);

  renderLobbyDailyCard(
    host,
    {
      dateKey,
      resetAtMs: todayData?.resetAtMs || getNextShanghaiMidnightMs(),
      textbookId: tbId,
      textbooks: DAILY_TEXTBOOKS,
      deck,
      todayData,
      localBest,
      streakStatus,
      shieldAlert: appState.dailyShieldAlert,
      loading: appState.dailyLoadingTbId === tbId && !todayData,
      previewExpanded: appState.dailyPreviewExpanded
    },
    {
      onSelectTextbook: (nextTbId) => {
        appState.dailyTextbookId = resolveValidDailyTextbookId(nextTbId);
        renderLobbyDailyCardHost({ forceFetch: true });
      },
      onStartDaily: (targetTbId) => {
        launchDailyChallenge(targetTbId);
      },
      onOpenDailyLeaderboard: (targetTbId, targetDate) => {
        openDailyLeaderboard(targetTbId, targetDate);
      },
      onTogglePreview: (expanded) => {
        appState.dailyPreviewExpanded = Boolean(expanded);
        renderLobbyDailyCardSync(appState.dailyTextbookId, getShanghaiDateKey());
      },
      onSpeakWord: (word) => {
        audio.speak(word);
        audio.playKeyOk(3);
      },
      onOpenReview: () => {
        switchView('review');
      }
    }
  );
}

async function renderLobbyDailyCardHost({ forceFetch = false } = {}) {
  const host = document.getElementById('lobby-daily-challenge-strip');
  if (!host) return;
  const tbId = resolveValidDailyTextbookId(appState.dailyTextbookId || appState.selectedTextbookId);
  appState.dailyTextbookId = tbId;
  const dateKey = getShanghaiDateKey();
  const cacheKey = `${dateKey}:${tbId}`;

  // Paint immediately with cached data so there is never an empty flash
  renderLobbyDailyCardSync(tbId, dateKey);

  // Load deterministic 6-word deck if not cached yet
  if (!appState.dailyDeckCache[cacheKey]) {
    try {
      const deck = await loadDailyChallengeDeck({
        textbookId: tbId,
        dateKey,
        textbooksCatalog: TEXTBOOKS
      });
      appState.dailyDeckCache[cacheKey] = deck;
      if (appState.dailyTextbookId === tbId && appState.view === 'lobby') {
        renderLobbyDailyCardSync(tbId, dateKey);
      }
    } catch (err) {
      console.warn('[LexiBlade] Failed to load daily challenge deck:', err);
    }
  }

  // Fetch today's leaderboard/personal summary if not cached or forced
  if (forceFetch || !appState.dailyTodayCache[cacheKey]) {
    appState.dailyLoadingTbId = tbId;
    if (appState.dailyTextbookId === tbId && appState.view === 'lobby') {
      renderLobbyDailyCardSync(tbId, dateKey);
    }
    try {
      const identity = getDailyParticipantIdentity();
      const todayData = await fetchDailyToday({
        textbookId: tbId,
        accountId: identity.accountId,
        dateKey
      });
      appState.dailyTodayCache[cacheKey] = todayData;
    } catch (err) {
      console.warn('[LexiBlade] Failed to fetch daily today summary:', err);
    } finally {
      if (appState.dailyLoadingTbId === tbId) {
        appState.dailyLoadingTbId = null;
      }
      if (appState.dailyTextbookId === tbId && appState.view === 'lobby') {
        renderLobbyDailyCardSync(tbId, dateKey);
      }
    }
  }
}

async function launchDailyChallenge(textbookId = appState.dailyTextbookId || appState.selectedTextbookId) {
  const tbId = resolveValidDailyTextbookId(textbookId);
  appState.dailyTextbookId = tbId;
  const dateKey = getShanghaiDateKey();
  const cacheKey = `${dateKey}:${tbId}`;

  let deck = appState.dailyDeckCache[cacheKey];
  if (!deck || !Array.isArray(deck.words) || deck.words.length < 4) {
    try {
      deck = await loadDailyChallengeDeck({
        textbookId: tbId,
        dateKey,
        textbooksCatalog: TEXTBOOKS
      });
      appState.dailyDeckCache[cacheKey] = deck;
    } catch (err) {
      console.warn('[LexiBlade] launchDailyChallenge load deck failed:', err);
      notifyToast('今日同卷装载失败，请稍后重试。', 'error');
      return;
    }
  }

  if (!deck || !Array.isArray(deck.words) || deck.words.length < 4) {
    notifyToast('今日同卷词表不足 4 词，请切换其他教材再试。', 'warn');
    return;
  }

  const tbMeta = getDailyTextbookMeta(tbId) || TEXTBOOKS.find((t) => t.id === tbId);
  const textbookName = tbMeta?.name || deck.textbookName || tbId;
  const effectiveDate = deck.dateKey || dateKey;

  startBattleWithDeck({
    textbookId: tbId,
    textbookName,
    unitId: `daily-${effectiveDate}`,
    unitName: `每日同卷 · ${effectiveDate}`,
    words: deck.words,
    modeOverride: 'focus',
    difficultyOverride: 'knight',
    dictationOverride: false,
    syntaxBarrierOverride: true,
    dailyChallengeMeta: {
      dateKey: effectiveDate,
      textbookId: tbId,
      textbookName,
      seed: deck.seed || '',
      wordsSignature: deck.wordsSignature || '',
      grammarTopic: deck.grammarTopic || null
    }
  });
}

function populateDailyDateFilter(selectedDate = '') {
  const select = document.getElementById('lb-filter-date');
  if (!select) return '';
  const dates = getRecentShanghaiDateKeys(7);
  const todayKey = dates[0] || getShanghaiDateKey();
  const targetDate = dates.includes(selectedDate) ? selectedDate : todayKey;

  select.innerHTML = dates.map((dk, idx) => `
    <option value="${escapeHtml(dk)}">${escapeHtml(idx === 0 ? `${dk}（今日）` : dk)}</option>
  `).join('');
  select.value = targetDate;
  appState.dailyLbDateKey = targetDate;
  return targetDate;
}

function updateLeaderboardTableHeaders(isDaily) {
  const ths = document.querySelectorAll('#view-leaderboard .lb-table thead th');
  if (!ths || ths.length < 8) return;
  ths[2].textContent = isDaily ? '同卷日期 / 次数' : '教材 / 单元';
  ths[6].textContent = isDaily ? '正确率 / 用时' : '语法命中';
}

function openDailyLeaderboard(textbookId = null, dateKey = '') {
  const tbId = resolveValidDailyTextbookId(textbookId || appState.dailyTextbookId || appState.selectedTextbookId);
  appState.dailyTextbookId = tbId;
  appState.lbScope = 'daily';
  appState.dailyLbDateKey = dateKey || getShanghaiDateKey();

  document.querySelectorAll('#lb-scope-tabs .lb-scope-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.scope === 'daily');
  });

  const tbSelect = document.getElementById('lb-filter-tb');
  if (tbSelect) tbSelect.value = tbId;
  populateDailyDateFilter(appState.dailyLbDateKey);

  switchView('leaderboard');
}

function openCampaignMap(textbookId = null, unitId = null, volumeId = null) {
  if (textbookId) appState.campaignWorldId = textbookId;
  if (volumeId) {
    appState.campaignVolumeId = volumeId;
  } else if (textbookId && textbookId === appState.selectedTextbookId && !unitId) {
    appState.campaignVolumeId = appState.selectedVolumeId || 'curated';
  }
  if (unitId !== null && unitId !== undefined) {
    appState.campaignUnitId = unitId || null;
  }
  appState.campaignChapterIndex = null;
  switchView('campaign');
}

function renderCampaignViewHost() {
  const root = document.getElementById('campaign-view-root');
  if (!root) return;
  const targetTbId = appState.campaignWorldId || appState.selectedTextbookId;
  const targetVolumeId = appState.campaignVolumeId
    || (targetTbId === appState.selectedTextbookId ? appState.selectedVolumeId : null)
    || 'curated';
  const targetUnitId = appState.campaignUnitId
    || (targetTbId === appState.selectedTextbookId ? appState.selectedUnitId : null);

  if (!getCachedTextbookPack(targetTbId) && appState.vocabLoadingTbId !== targetTbId) {
    ensureOfficialPackLoaded(targetTbId, { silent: targetVolumeId === 'curated' });
  }

  renderCampaignView(root, {
    store: campaignStore,
    selectedTextbookId: targetTbId,
    selectedVolumeId: targetVolumeId,
    selectedUnitId: targetUnitId,
    selectedChapterIndex: appState.campaignChapterIndex,
    mode: appState.mode,
    dictationMode: !!appState.dictationMode,
    isLoadingPack: appState.vocabLoadingTbId === targetTbId && !getCachedTextbookPack(targetTbId),
    onSelectWorld: (tbId) => {
      appState.campaignWorldId = tbId;
      appState.campaignVolumeId = 'curated';
      appState.campaignUnitId = null;
      appState.campaignChapterIndex = null;
      audio.playKeyOk(2);
      if (!getCachedTextbookPack(tbId)) {
        ensureOfficialPackLoaded(tbId, { silent: true });
      }
    },
    onSelectVolume: (tbId, volumeId) => {
      appState.campaignWorldId = tbId;
      appState.campaignVolumeId = volumeId || 'curated';
      appState.campaignUnitId = null;
      appState.campaignChapterIndex = null;
      audio.playKeyOk(3);
      if (volumeId && volumeId !== 'curated' && !getCachedTextbookPack(tbId)) {
        ensureOfficialPackLoaded(tbId);
      }
    },
    onSelectStage: (tbId, unitId, volumeId) => {
      appState.campaignWorldId = tbId;
      if (volumeId) appState.campaignVolumeId = volumeId;
      appState.campaignUnitId = unitId;
      audio.playKeyOk(3);
    },
    onEnsurePack: (tbId) => {
      ensureOfficialPackLoaded(tbId);
    },
    onStartStage: ({ textbookId, unitId, volumeId, mode, dictation }) => {
      launchCampaignStage({ textbookId, unitId, volumeId, mode, dictation });
    },
    onSpeak: (word) => {
      audio.speak(word);
      audio.playKeyOk(3);
    },
    onToggleFreeExplore: (enabled) => {
      audio.playKeyOk(enabled ? 5 : 2);
    },
    onClaimMilestone: (result) => {
      if (result?.ok) {
        audio.playVictory();
        updateLocalCounters();
        notifyToast(`🎖️ 获得词魂勋章「${result.badge.badgeIcon} ${result.badge.title}」！`, 'success');
      }
    }
  });
}

async function launchCampaignStage({ textbookId, unitId, volumeId = null, mode = null, dictation = null } = {}) {
  const tb = TEXTBOOKS.find(t => t.id === textbookId) || getSelectedTextbook();
  if (!tb) {
    notifyToast('未找到对应的教材关卡，请重试。', 'warn');
    return;
  }

  let allUnits = getAllUnitsForTextbook(tb);
  let unit = unitId ? allUnits.find(u => u.id === unitId) : null;

  if (!unit && !getCachedTextbookPack(tb.id) && (unitId || (volumeId && volumeId !== 'curated'))) {
    await ensureOfficialPackLoaded(tb.id, { silent: true });
    allUnits = getAllUnitsForTextbook(tb);
    unit = unitId ? allUnits.find(u => u.id === unitId) : null;
  }

  if (!unit && volumeId) {
    unit = allUnits.find(u => (u.volumeId || 'curated') === volumeId) || null;
  }
  if (!unit) {
    unit = allUnits[0] || tb.units?.[0];
  }

  if (!unit) {
    notifyToast('未找到对应的教材关卡，请重试。', 'warn');
    return;
  }

  const resolvedVolId = unit.volumeId || volumeId || 'curated';
  appState.selectedTextbookId = tb.id;
  appState.selectedVolumeId = resolvedVolId;
  appState.selectedUnitId = unit.id;
  appState.campaignWorldId = tb.id;
  appState.campaignVolumeId = resolvedVolId;
  appState.campaignUnitId = unit.id;

  const volUnits = allUnits.filter(u => (u.volumeId || 'curated') === resolvedVolId);
  const posInVol = volUnits.findIndex(u => u.id === unit.id);
  appState.unitPage = posInVol >= 0 ? Math.floor(posInVol / UNITS_PER_PAGE) + 1 : 1;

  if (mode && ['focus', 'standard', 'quick'].includes(mode)) {
    appState.mode = mode;
  }
  if (typeof dictation === 'boolean') {
    appState.dictationMode = dictation;
  }
  savePrefs();
  syncControlsWithState();

  const effectiveMode = mode && ['focus', 'standard', 'quick'].includes(mode) ? mode : appState.mode;
  const effectiveDictation = typeof dictation === 'boolean' ? dictation : !!appState.dictationMode;
  const stageMeta = campaignStore.getStage(tb.id, unit.id);
  const { words: chosenWords } = selectWordsForLesson(unit, effectiveMode, appState.wordSliceMode);

  startBattleWithDeck({
    textbookId: tb.id,
    textbookName: tb.name,
    unitId: unit.id,
    unitName: unit.name,
    stageMeta,
    words: chosenWords,
    modeOverride: effectiveMode,
    team: null,
    dictationOverride: effectiveDictation
  });
}

function renderReviewView() {
  const root = document.getElementById('srs-view-root');
  if (!root) return;
  renderSrsView(root, {
    store: srsStore,
    filter: appState.srsFilter,
    onStartReview: (opts) => startSrsReviewBattle(opts),
    onSpeak: (word) => audio.speak(word),
    onMarkMastered: (word) => {
      notifyToast(`🌟 「${word}」已标为长效记忆（30天后再复习）`, 'success');
    },
    onResetSchedule: (word) => {
      notifyToast(`🔁 「${word}」已加入今日优先复习队列`, 'info');
    },
    onChange: () => {
      updateLocalCounters();
      renderLobbySrsBannerHost();
    },
    onGoLobby: () => switchView('lobby')
  });
}

function startSrsReviewBattle({ dictation = false, includeUpcoming = true, mode = null } = {}) {
  const summary = srsStore.getSummary();
  if (summary.totalTracked === 0) {
    notifyToast('🧭 跨天曲线尚未收录词汇，请先在大厅完成 1 局词锋对战！', 'info');
    switchView('lobby');
    return;
  }

  let targetLimit = 6;
  if (mode && FALLBACK_MODE_SPECS[mode]) {
    targetLimit = getModeSpec(mode).wordCount;
  } else if (summary.dueCount > 6) {
    targetLimit = 10;
  } else if (summary.dueCount > 0 && summary.dueCount <= 4 && !includeUpcoming) {
    targetLimit = 4;
  }

  const deck = srsStore.buildReviewDeck({ limit: targetLimit, includeUpcoming: true });
  let reviewWords = Array.isArray(deck.words) ? [...deck.words] : [];

  if (reviewWords.length < 4) {
    // Supplement from current selected unit so short tracked vaults can still start a smooth 4-word lesson
    const tb = getSelectedTextbook();
    const unit = getSelectedUnit();
    const seen = new Set(reviewWords.map(w => String(w.word || '').toLowerCase()));
    const pool = [...(unit.words || [])];
    tb.units.forEach(u => {
      if (u.id !== unit.id) pool.push(...(u.words || []));
    });
    const extra = [];
    for (const candidate of pool) {
      const key = String(candidate.word || '').toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        extra.push(candidate);
      }
      if (reviewWords.length + extra.length >= 4) break;
    }
    if (extra.length > 0) {
      notifyToast(`📅 已将 ${reviewWords.length} 个曲线复习词与本单元 ${extra.length} 词组成混合巩固局！`, 'info');
      reviewWords = [...reviewWords, ...extra];
    }
  }

  if (reviewWords.length < 4) {
    notifyToast('至少需要 4 个有效单词才能开启复习对战！', 'warn');
    return;
  }

  const forgedWords = reviewWords.slice(0, 10).map((w, i) => autoForgeWeapon(w, i));
  const effectiveMode = mode || (forgedWords.length <= 4 ? 'quick' : (forgedWords.length <= 6 ? 'focus' : 'standard'));
  const unitLabel = dictation
    ? `听音盲拼复习 (${deck.dueIncluded > 0 ? `${deck.dueIncluded}到期` : '曲线巩固'})`
    : (deck.dueIncluded > 0 ? `今日到期巩固 (${deck.dueIncluded}词到期)` : '跨天曲线提前巩固');

  startBattleWithDeck({
    textbookId: 'custom',
    textbookName: dictation ? '艾宾浩斯曲线 · 听音复习' : '艾宾浩斯跨天复习',
    unitName: unitLabel,
    words: forgedWords,
    modeOverride: effectiveMode,
    dictationOverride: !!dictation
  });
}

function handleVirtualValueChange(nextVal, meta = {}) {
  const snap = appState.currentSnapshot;
  if (!snap || !snap.activeWeapon) return;
  const val = String(nextVal || '').replace(/[^a-zA-Z\-']/g, '');
  const spellInput = document.getElementById('spell-input');
  if (spellInput && spellInput.value !== val) {
    spellInput.value = val;
  }
  setImeWarningVisible(false);
  hideSpellCorrectFlash();

  if (meta.addedChar && val.length > 0) {
    const idx = val.length - 1;
    const expected = snap.activeWeapon.word[idx];
    const isOk = val[idx].toLowerCase() === expected;
    if (isOk) audio.playKeyOk(idx);
    else audio.playKeyError();
    appState.canvas?.triggerKeystrokeLetter?.(val[idx], snap.activeWeapon.element, isOk);
  }
  appState.lastTypedLen = val.length;
  renderLetterSlots(snap.activeWeapon, val, snap.activeHintLevel, snap.assistMode);
}

function ensureTouchKeyboard() {
  if (appState.touchKeyboard) return appState.touchKeyboard;
  const mountEl = document.getElementById('touch-keyboard-host');
  const spellInput = document.getElementById('spell-input');
  if (!mountEl || !spellInput) return null;

  const ctrl = new TouchKeyboardController({
    mountEl,
    spellInputEl: spellInput,
    onValueChange: (val, meta) => handleVirtualValueChange(val, meta),
    onSubmit: () => {
      if (!appState.engine) return;
      const res = appState.engine.submitSpelling(spellInput.value);
      if (res && !res.ok && ctrl.getMode() === 'native') {
        spellInput.select();
      }
    },
    onSpeak: () => {
      speakActiveWord('normal');
    },
    onHint: () => {
      appState.engine?.revealMicroHint();
    },
    onModeChange: (nextMode) => {
      appState.inputMode = nextMode;
      savePrefs();
      if (nextMode === 'native') {
        spellInput.focus();
      }
    }
  });

  const preferred = appState.inputMode && TOUCH_INPUT_MODES.includes(appState.inputMode)
    ? appState.inputMode
    : detectPreferredInputMode();
  ctrl.setMode(preferred, { silent: true });
  appState.touchKeyboard = ctrl;
  return ctrl;
}

function resetClearMistakesConfirm() {
  if (appState.clearMistakesTimerId) {
    clearTimeout(appState.clearMistakesTimerId);
    appState.clearMistakesTimerId = null;
  }
  appState.clearMistakesArmed = false;
  const btn = document.getElementById('btn-clear-mistakes');
  if (btn) {
    btn.textContent = '清空错词本';
    btn.classList.remove('btn-danger-confirm');
  }
}

function closeTopbarMenus() {
  const moreMenu = document.getElementById('nav-more-menu');
  const moreBtn = document.getElementById('btn-nav-more');
  if (moreMenu) moreMenu.classList.remove('open');
  if (moreBtn) moreBtn.setAttribute('aria-expanded', 'false');

  const audioPop = document.getElementById('audio-popover');
  const audioBtn = document.getElementById('btn-audio-menu');
  if (audioPop) audioPop.classList.remove('open');
  if (audioBtn) audioBtn.setAttribute('aria-expanded', 'false');
}

function saveScenarioMistakeWord(wordObj, scenario = null) {
  if (!wordObj || !wordObj.word) return;
  const key = String(wordObj.word).trim().toLowerCase();
  if (!key) return;
  const forged = autoForgeWeapon(wordObj, 0);
  const mistakes = getMistakesMap();
  const prev = mistakes[key];
  mistakes[key] = {
    word: forged.word,
    syllables: forged.syllables || '',
    phonetic: forged.phonetic || '',
    pos: forged.pos || 'n./v.',
    zh: forged.zh || wordObj.zh || '场景核心词',
    example: forged.example || wordObj.example || '',
    exampleZh: forged.exampleZh || wordObj.exampleZh || '',
    tip: forged.tip || wordObj.tip || (scenario ? `来自场景「${scenario.title}」` : ''),
    weaponType: forged.weaponType,
    weaponName: forged.weaponName,
    element: forged.element,
    wrongCount: (prev?.wrongCount || 0) + 1,
    lastWrong: prev?.lastWrong || (scenario ? `场景收录 · ${scenario.title}` : '场景收录'),
    updatedAt: Date.now()
  };
  saveJSON(STORAGE_MISTAKES, mistakes);
  updateLocalCounters();
  cloudSyncManager.schedulePush('scenario_mistake');
}

function openScenarioById(scenarioId) {
  appState.pendingScenarioId = scenarioId && getScenarioById(scenarioId) ? scenarioId : null;
  switchView('scenarios');
}

function renderLobbyRadioStripHost() {
  const host = document.getElementById('lobby-radio-strip');
  if (!host) return;
  const stats = radioPlayer.getSummaryStats();
  const isPlayingBroadcast = stats.isPlaying && stats.activeEngine === 'radio';
  const mistakesCount = Object.keys(getMistakesMap()).length;
  const activeHint = stats.activeTrack
    ? `当前：${stats.activeTrack.title}`
    : '8 集双声优情景广播剧 + 16 讲语法公式微课';

  host.innerHTML = `
    <div class="lb-lobby-strip" role="region" aria-label="词锋双轨随身听快捷入口">
      <div class="lb-lobby-strip-left">
        <span class="lb-lobby-strip-icon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 18v-6a9 9 0 0 1 18 0v6"></path>
            <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path>
          </svg>
        </span>
        <div class="lb-lobby-strip-copy">
          <h4 class="lb-lobby-strip-title">
            <span>词锋随身听 · 24 讲情景广播剧 &amp; 语法微课 + 错词磨耳朵</span>
            <span class="lb-lobby-strip-pill">已听 ${stats.listenedCount}/${stats.totalTracks} 讲</span>
          </h4>
          <p class="lb-lobby-strip-sub">${escapeHtml(activeHint)} · 锁屏/蓝牙可播 · 支持 Alt+R 随时呼出</p>
        </div>
      </div>
      <div class="lb-lobby-strip-actions">
        <button type="button" class="lb-btn lb-btn-primary" data-lobby-radio="resume">
          ${isPlayingBroadcast ? '⏸ 暂停电台' : '▶ 续播电台'}
        </button>
        <button type="button" class="lb-btn lb-btn-sec" data-lobby-radio="drill-mistakes">
          🎧 磨错词${mistakesCount > 0 ? ` (${mistakesCount})` : ''}
        </button>
      </div>
    </div>
  `;

  host.querySelector('[data-lobby-radio="resume"]')?.addEventListener('click', () => {
    if (isPlayingBroadcast) {
      radioPlayer.pause();
    } else {
      radioPlayer.resumeFromBreakpoint();
    }
  });

  host.querySelector('[data-lobby-radio="drill-mistakes"]')?.addEventListener('click', () => {
    radioPlayer.startDrill({ source: 'mistakes', openDrawer: true, restart: true });
  });
}

function renderLobbyScenariosStripHost() {
  const host = document.getElementById('lobby-scenarios-strip');
  if (!host) return;
  renderLobbyScenarioStrip(host, {
    textbookId: appState.selectedTextbookId,
    onOpenScenario: (scenarioId) => openScenarioById(scenarioId),
    onOpenAll: () => switchView('scenarios')
  });
}

function renderScenariosViewHost(initialScenarioId = null, extraOpts = {}) {
  const root = document.getElementById('scenarios-view-root');
  if (!root) return;
  renderScenarioStudio(root, {
    speak: (word) => audio.speak(word),
    speakExample: (line) => {
      if (typeof audio.speakExample === 'function') audio.speakExample(line);
      else audio.speak(line, { slow: true });
    },
    onLaunchBattleWithWords: (vocabWords, scenario) => {
      const list = Array.isArray(vocabWords) ? vocabWords : [];
      if (list.length < 4) {
        notifyToast('该场景核心词不足 4 个，无法开启对决。', 'warn');
        return;
      }
      const forged = list.slice(0, 10).map((w, i) => autoForgeWeapon(w, i));
      const modeOverride = forged.length <= 4 ? 'quick' : (forged.length <= 6 ? 'focus' : 'standard');
      const tbId = scenario?.linkedTextbooks?.[0] || appState.selectedTextbookId || 'custom';
      startBattleWithDeck({
        textbookId: tbId,
        textbookName: `场景实战 · ${scenario?.categoryLabel || '情景特训'}`,
        unitId: '',
        unitName: scenario?.title || '场景核心词对决',
        words: forged,
        modeOverride
      });
    },
    onSaveMistakeWord: (wordObj, scenario) => saveScenarioMistakeWord(wordObj, scenario),
    onNotify: (msg, type) => notifyToast(msg, type),
    getMistakes: () => getSortedMistakesList(),
    captureReturnSnapshot: (pendingAiTask) => captureOAuthReturnSnapshot(pendingAiTask),
    initialScenarioId,
    activeTextbookId: appState.selectedTextbookId,
    activeTextbookName: getSelectedTextbook()?.name || '',
    pendingAiTask: extraOpts?.pendingAiTask || null
  });
}

// ==================== V11 GRAMMAR DOJO & BATTLE BRIDGE ====================
function updateGrammarNavBadge() {
  const badge = document.getElementById('nav-grammar-badge');
  if (!badge) return;
  const summary = grammarStore.getGlobalSummary?.();
  const pending = Number(summary?.pendingMistakes || 0);
  badge.textContent = String(pending);
  badge.classList.toggle('hidden', pending <= 0);
}

function updateLaunchGrammarSummary() {
  const tierEl = document.getElementById('launch-grammar-tier');
  if (!tierEl) return;
  const tb = getSelectedTextbook();
  const tier = tb?.grammarTier || getGrammarTierForTextbook(tb?.id);
  const tierShort = {
    junior: '初中筑基',
    senior: '高中进阶',
    college: '大学冲刺',
    ielts: '学术高阶'
  };
  const policy = grammarStore.getBattlePolicy?.() || { mode: 'all', focusTopicId: null };
  let focusText = '';
  if (policy.mode === 'topic' && policy.focusTopicId) {
    const topic = getTopicById(policy.focusTopicId);
    if (topic) focusText = ` · 锁定：${topic.title}`;
  } else if (policy.mode === 'studied') {
    focusText = ' · 仅考已学';
  }
  tierEl.textContent =
    `${tierShort[tier] || '通用语法'}${focusText}${appState.syntaxBarrierEnabled !== false ? ' · ⚡破壁开' : ''}${appState.relaxedGrammar ? ' (+15s)' : ''}`;
}

function renderBattleGrammarPreviewHost() {
  const host = document.getElementById('v11-grammar-preview-host');
  if (!host) return;
  const tb = getSelectedTextbook();
  const currentTier = tb?.grammarTier || getGrammarTierForTextbook(tb?.id);
  renderBattleGrammarPreview(host, {
    currentTextbookName: tb?.name || '官方考纲教材',
    currentTier,
    onOpenDojoTopic: (topicId = null, tab = 'learn') => {
      window.dispatchEvent(new CustomEvent('lexiblade:close-drawers'));
      switchView('grammar', {
        topicId: topicId || null,
        tab: topicId ? (tab || 'learn') : (tab || 'topics')
      });
    },
    onPolicyChange: () => {
      updateLaunchGrammarSummary();
    }
  });
}

function startBattleWithGrammarFocus({ mode = 'topic', focusTopicId = null, tier = null } = {}) {
  grammarStore.setBattlePolicy({
    mode: mode || 'topic',
    focusTopicId: focusTopicId || null
  });

  if (!appState.syntaxBarrierEnabled) {
    appState.syntaxBarrierEnabled = true;
    const cb = document.getElementById('toggle-syntax-barrier');
    if (cb) cb.checked = true;
    document.getElementById('syntax-barrier-toggle-card')?.classList.add('active');
    savePrefs();
  }

  let tb = getSelectedTextbook();
  let switchedTb = false;
  if (tier && tb?.grammarTier !== tier) {
    const matched = TEXTBOOKS.find(t => t.grammarTier === tier);
    if (matched) {
      appState.selectedTextbookId = matched.id;
      appState.selectedVolumeId = 'curated';
      appState.selectedUnitId = matched.units[0]?.id || appState.selectedUnitId;
      appState.unitPage = 1;
      savePrefs();
      tb = matched;
      switchedTb = true;
    }
  }

  const unit = getSelectedUnit();
  const stageMeta = campaignStore.getStage(tb.id, unit.id);
  const { words: chosenWords } = selectWordsForLesson(unit, appState.mode, appState.wordSliceMode);

  updateGrammarNavBadge();
  updateLaunchGrammarSummary();
  renderBattleGrammarPreviewHost();

  const focusedTopic = focusTopicId ? getTopicById(focusTopicId) : null;
  if (focusedTopic) {
    notifyToast(
      switchedTb
        ? `🎯 已锁定「${focusedTopic.title}」并匹配【${tb.name}】立即开战！`
        : `🎯 已锁定专题「${focusedTopic.title}」进入实战特训！`,
      'success'
    );
  } else if (mode === 'studied') {
    notifyToast('🎯 已开启「仅考已学专题」防超纲模式开战！', 'success');
  }

  startBattleWithDeck({
    textbookId: tb.id,
    textbookName: tb.name,
    unitId: unit.id,
    unitName: unit.name,
    stageMeta,
    words: chosenWords,
    modeOverride: appState.mode,
    team: null
  });
}

function renderGrammarDojoHost(opts = {}) {
  const root = document.getElementById('grammar-view-root');
  if (!root) return;
  const tb = getSelectedTextbook();
  const currentTier = tb?.grammarTier || getGrammarTierForTextbook(tb?.id);
  renderGrammarDojo(root, {
    currentTextbookId: tb?.id || appState.selectedTextbookId,
    currentTextbookName: tb?.name || '官方考纲教材',
    currentTier,
    initialTopicId: opts?.topicId || null,
    initialTab: opts?.tab || (opts?.topicId ? 'learn' : 'topics'),
    getMistakes: () => getSortedMistakesList(),
    captureReturnSnapshot: (pendingAiTask) => captureOAuthReturnSnapshot(pendingAiTask),
    onNotify: (msg, type) => notifyToast(msg, type),
    onSpeak: (text, speakOpts) => audio.speak(text, speakOpts),
    onStartBattleWithFocus: (focusOpts) => startBattleWithGrammarFocus(focusOpts),
    onGoLobby: () => switchView('lobby'),
    onStateChange: () => {
      updateGrammarNavBadge();
      updateLaunchGrammarSummary();
      renderBattleGrammarPreviewHost();
    }
  });
}

// Navigation
function switchView(viewName, opts = {}) {
  closeTopbarMenus();
  if (appState.view === 'arena' && viewName !== 'arena') {
    appState.pausedByAiTutor = false;
    clearDictationTimers();
    clearBarrierFeedback();
    if (appState.engine && !appState.engine.finished) {
      appState.engine.stop();
    }
    radioPlayer.resumeFromArena();
  }
  if (viewName === 'arena' && appState.view !== 'arena') {
    radioPlayer.suspendForArena();
  }
  if (appState.view === 'mistakes' && viewName !== 'mistakes') {
    resetClearMistakesConfirm();
  }
  if (appState.view === 'scenarios' && viewName !== 'scenarios') {
    const scRoot = document.getElementById('scenarios-view-root');
    if (scRoot && typeof scRoot._v9ScenarioCleanup === 'function') {
      scRoot._v9ScenarioCleanup();
      scRoot._v9ScenarioCleanup = null;
    }
  }
  if (appState.view === 'grammar' && viewName !== 'grammar') {
    cleanupGrammarDojo();
  }
  if (['grammar', 'scenarios', 'review'].includes(appState.view) && viewName !== appState.view) {
    cloudSyncManager.schedulePush(`leave_${appState.view}`);
  }
  appState.view = viewName;
  document.body.classList.toggle('v10-in-arena', viewName === 'arena');
  document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  const moreBtn = document.getElementById('btn-nav-more');
  if (moreBtn) {
    moreBtn.classList.toggle('has-active', ['custom', 'social', 'leaderboard'].includes(viewName));
  }

  if (viewName === 'lobby') renderLobby();
  if (viewName === 'grammar') renderGrammarDojoHost(opts);
  if (viewName === 'scenarios') {
    const targetScenario = opts?.scenarioId || appState.pendingScenarioId;
    appState.pendingScenarioId = null;
    renderScenariosViewHost(targetScenario, opts);
  }
  if (viewName === 'campaign') renderCampaignViewHost();
  if (viewName === 'review') renderReviewView();
  if (viewName === 'mistakes') renderMistakesView();
  if (viewName === 'leaderboard') fetchLeaderboard();
  if (viewName === 'custom') fetchCommunityDecks();
  if (viewName === 'social') appState.socialUI?.renderSocialView();
}

// ==================== LOBBY RENDERING & V7 OFFICIAL VOCAB BROWSER ====================
const UNITS_PER_PAGE = 12;

function getSelectedTextbook() {
  return TEXTBOOKS.find(t => t.id === appState.selectedTextbookId) || TEXTBOOKS[0];
}

function getManifestTextbookEntry(tbId) {
  const list = appState.vocabManifest?.textbooks;
  if (!Array.isArray(list)) return null;
  return list.find(t => t.id === tbId) || null;
}

function getAllUnitsForTextbook(tb) {
  if (!tb) return [];
  const curated = (tb.units || []).map(u => (u.volumeId ? u : { ...u, volumeId: 'curated', volumeName: '精编核心闯关', volumeBadge: '精编' }));
  const pack = getCachedTextbookPack(tb.id);
  if (!pack || !Array.isArray(pack.units) || pack.units.length === 0) {
    return curated;
  }
  return [...curated, ...pack.units];
}

function getTextbookTotalCounts(tb) {
  const curatedUnits = tb.units?.length || 0;
  const curatedWords = (tb.units || []).reduce((sum, u) => sum + (u.words?.length || 0), 0);
  const pack = getCachedTextbookPack(tb.id);
  if (pack) {
    return {
      totalUnits: curatedUnits + (pack.totalExtraUnits || pack.units?.length || 0),
      totalWords: curatedWords + (pack.totalExtraWords || 0),
      curatedUnits,
      curatedWords,
      extraWords: pack.totalExtraWords || 0,
      officialTarget: pack.officialTarget || '',
      loaded: true
    };
  }
  const mf = getManifestTextbookEntry(tb.id);
  if (mf) {
    return {
      totalUnits: curatedUnits + (mf.extraUnits || 0),
      totalWords: curatedWords + (mf.extraWords || 0),
      curatedUnits,
      curatedWords,
      extraWords: mf.extraWords || 0,
      officialTarget: mf.officialTarget || '',
      loaded: false
    };
  }
  return {
    totalUnits: curatedUnits,
    totalWords: curatedWords,
    curatedUnits,
    curatedWords,
    extraWords: 0,
    officialTarget: '',
    loaded: false
  };
}

function getSelectedUnit() {
  const tb = getSelectedTextbook();
  const allUnits = getAllUnitsForTextbook(tb);
  return allUnits.find(u => u.id === appState.selectedUnitId) || allUnits[0] || tb.units[0];
}

async function ensureOfficialPackLoaded(tbId, { silent = false } = {}) {
  const id = String(tbId || '').trim();
  if (!id) return null;
  const existing = getCachedTextbookPack(id);
  if (existing) {
    if (typeof campaignStore.isPackLoaded === 'function' && !campaignStore.isPackLoaded(id)) {
      campaignStore.registerOfficialPack?.(id, existing);
      updateLocalCounters();
    }
    return existing;
  }

  appState.vocabLoadingTbId = id;
  if (!silent && appState.view === 'lobby' && appState.selectedTextbookId === id) {
    renderLobby();
  }
  if (!silent && appState.view === 'campaign' && (appState.campaignWorldId || appState.selectedTextbookId) === id) {
    renderCampaignViewHost();
  }
  try {
    const pack = await loadOfficialTextbookPack(id);
    campaignStore.registerOfficialPack?.(id, pack);
    if (appState.vocabLoadingTbId === id) {
      appState.vocabLoadingTbId = null;
    }
    updateLocalCounters();
    if (appState.view === 'lobby' && appState.selectedTextbookId === id) {
      renderLobby();
    }
    if (appState.view === 'campaign' && (appState.campaignWorldId || appState.selectedTextbookId) === id) {
      renderCampaignViewHost();
    }
    return pack;
  } catch (err) {
    if (appState.vocabLoadingTbId === id) {
      appState.vocabLoadingTbId = null;
    }
    console.warn('[LexiBlade] Failed to load official vocab pack:', id, err);
    if (!silent && appState.view === 'lobby' && appState.selectedTextbookId === id) {
      renderLobby();
    }
    if (!silent && appState.view === 'campaign' && (appState.campaignWorldId || appState.selectedTextbookId) === id) {
      renderCampaignViewHost();
    }
    return null;
  }
}

function renderVocabSearchResults(allUnits, query) {
  const host = document.getElementById('vocab-search-results');
  if (!host) return;
  const q = String(query || '').trim();
  if (!q) {
    host.innerHTML = '';
    host.classList.add('hidden');
    return;
  }
  const matches = searchUnitsByQuery(allUnits, q, 18);
  host.classList.remove('hidden');

  if (matches.length === 0) {
    host.innerHTML = `
      <div class="v7-search-header">
        <span>🔍 搜索「${escapeHtml(q)}」</span>
        <span>0 条结果</span>
      </div>
      <div class="v7-search-empty">未在当前教材找到匹配词条，可尝试切换其他教材或缩短英文前缀。</div>
    `;
    return;
  }

  host.innerHTML = `
    <div class="v7-search-header">
      <span>🔍 命中 <strong>${matches.length}</strong> 个关卡（点击关卡直接定位，点词汇试听发音）</span>
      <button type="button" class="v7-pager-btn" data-v7-clear-search="1">清除搜索</button>
    </div>
    <div class="v7-search-list">
      ${matches.map(m => {
        const u = m.unit;
        const volTag = u.volumeBadge || u.volumeName || '精编';
        const chipsHtml = (m.matchedWords || []).slice(0, 5).map(w => `
          <button type="button" class="v7-search-word-chip" data-v7-speak="${escapeHtml(w.word)}" title="点击试听 ${escapeHtml(w.word)}">
            <strong>${escapeHtml(w.word)}</strong>
            <span>${escapeHtml(String(w.zh || '').slice(0, 12))}</span>
          </button>
        `).join('');
        return `
          <div class="v7-search-item" data-v7-pick-unit="${escapeHtml(u.id)}" role="button" tabindex="0">
            <div class="v7-search-item-head">
              <span class="v7-search-item-title">${escapeHtml(u.name)}</span>
              <span class="v7-search-item-vol">${escapeHtml(volTag)} · ${u.words?.length || 0}词</span>
            </div>
            ${chipsHtml ? `<div class="v7-search-words">${chipsHtml}</div>` : ''}
          </div>
        `;
      }).join('')}
    </div>
  `;

  host.querySelector('[data-v7-clear-search]')?.addEventListener('click', () => {
    appState.vocabSearchQuery = '';
    const inp = document.getElementById('v7-vocab-search-input');
    if (inp) inp.value = '';
    renderVocabSearchResults(allUnits, '');
  });

  host.querySelectorAll('[data-v7-speak]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const w = btn.getAttribute('data-v7-speak');
      if (w) {
        audio.speak(w);
        audio.playKeyOk(3);
      }
    });
  });

  host.querySelectorAll('[data-v7-pick-unit]').forEach(item => {
    item.addEventListener('click', () => {
      const uid = item.getAttribute('data-v7-pick-unit');
      const targetUnit = allUnits.find(u => u.id === uid);
      if (!targetUnit) return;
      appState.selectedUnitId = targetUnit.id;
      appState.selectedVolumeId = targetUnit.volumeId || 'curated';
      appState.campaignWorldId = appState.selectedTextbookId;
      appState.campaignVolumeId = appState.selectedVolumeId;
      appState.campaignUnitId = targetUnit.id;
      appState.campaignChapterIndex = null;
      const volUnits = allUnits.filter(u => (u.volumeId || 'curated') === appState.selectedVolumeId);
      const pos = volUnits.findIndex(u => u.id === targetUnit.id);
      appState.unitPage = pos >= 0 ? Math.floor(pos / UNITS_PER_PAGE) + 1 : 1;
      appState.vocabSearchQuery = '';
      savePrefs();
      renderLobby();
      notifyToast(`🎯 已定位至「${targetUnit.name}」`, 'success');
    });
  });
}

function renderVocabAttribution() {
  const host = document.getElementById('vocab-attribution');
  if (!host) return;
  const sources = appState.vocabManifest?.sources;
  if (!Array.isArray(sources) || sources.length === 0) {
    host.innerHTML = '';
    return;
  }
  const totalCurated = TEXTBOOKS.reduce((acc, t) => acc + t.units.reduce((s, u) => s + (u.words?.length || 0), 0), 0);
  const totalAll = totalCurated + (appState.vocabManifest?.totalExtraWords || 0);
  host.innerHTML = `
    <span class="v7-vocab-attr-title">📚 官方大纲词库全量收录 <strong>${totalAll.toLocaleString()}</strong> 词条（精编 ${totalCurated} 词 + 开源清洗 ${(appState.vocabManifest?.totalExtraWords || 0).toLocaleString()} 词）· 词源致谢：</span>
    <span class="v7-vocab-attr-badges">
      ${sources.map(s => `<span class="v7-vocab-attr-badge" title="${escapeHtml(s.usage || '')}">${escapeHtml(s.name)} (${escapeHtml(s.license)})</span>`).join('')}
    </span>
  `;
}

function renderVocabPager(containerEl, currentPage, totalPages, totalItems, onPageChange) {
  if (!containerEl) return;
  if (totalPages <= 1) {
    containerEl.innerHTML = '';
    return;
  }

  const startNum = (currentPage - 1) * UNITS_PER_PAGE + 1;
  const endNum = Math.min(totalItems, currentPage * UNITS_PER_PAGE);

  // Compact page window: always show 1, last, and current ± 1
  const pages = [];
  const pushPage = (p) => {
    if (p >= 1 && p <= totalPages && !pages.includes(p)) pages.push(p);
  };
  pushPage(1);
  for (let p = currentPage - 1; p <= currentPage + 1; p++) pushPage(p);
  pushPage(totalPages);
  pages.sort((a, b) => a - b);

  let btnsHtml = `<button type="button" class="v7-pager-btn" data-page="${currentPage - 1}" ${currentPage <= 1 ? 'disabled' : ''}>‹ 上一页</button>`;
  let prev = 0;
  pages.forEach(p => {
    if (prev && p - prev > 1) {
      btnsHtml += `<span class="v7-pager-ellipsis">…</span>`;
    }
    btnsHtml += `<button type="button" class="v7-pager-btn ${p === currentPage ? 'active' : ''}" data-page="${p}">${p}</button>`;
    prev = p;
  });
  btnsHtml += `<button type="button" class="v7-pager-btn" data-page="${currentPage + 1}" ${currentPage >= totalPages ? 'disabled' : ''}>下一页 ›</button>`;

  containerEl.innerHTML = `
    <span class="v7-pager-info">显示第 <strong>${startNum}–${endNum}</strong> 关 / 共 <strong>${totalItems}</strong> 关（第 ${currentPage}/${totalPages} 页）</span>
    <div class="v7-pager-controls">${btnsHtml}</div>
  `;

  containerEl.querySelectorAll('[data-page]').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = Number(btn.getAttribute('data-page'));
      if (Number.isFinite(target) && target >= 1 && target <= totalPages && target !== currentPage) {
        onPageChange(target);
      }
    });
  });
}

function getWordSliceOptions(totalWords, wordLimit) {
  if (wordLimit >= totalWords) return [];
  const options = [{ id: 'smart', label: '🧠 智能优先未掌握词' }];
  if (wordLimit <= 4 && totalWords >= 10) {
    const midStart = Math.max(0, Math.floor((totalWords - wordLimit) / 2));
    options.push({ id: 'part1', label: `前半组 (第1–${wordLimit}词)` });
    options.push({ id: 'mid', label: `中段组 (第${midStart + 1}–${midStart + wordLimit}词)` });
    options.push({ id: 'part2', label: `后半组 (第${totalWords - wordLimit + 1}–${totalWords}词)` });
  } else {
    options.push({ id: 'part1', label: `前半组 (第1–${wordLimit}词)` });
    options.push({ id: 'part2', label: `后半组 (第${totalWords - wordLimit + 1}–${totalWords}词)` });
  }
  return options;
}

function selectWordsForLesson(unit, modeId = appState.mode, sliceMode = appState.wordSliceMode) {
  const all = Array.isArray(unit?.words) ? unit.words : [];
  const wordLimit = getModeSpec(modeId).wordCount;
  if (wordLimit >= all.length) {
    return { words: all.slice(0, wordLimit), options: [], effectiveSlice: 'all' };
  }

  const options = getWordSliceOptions(all.length, wordLimit);
  const effectiveSlice = options.some(o => o.id === sliceMode) ? sliceMode : 'smart';
  let words;

  if (effectiveSlice === 'part1') {
    words = all.slice(0, wordLimit);
  } else if (effectiveSlice === 'mid') {
    const start = Math.max(0, Math.floor((all.length - wordLimit) / 2));
    words = all.slice(start, start + wordLimit);
  } else if (effectiveSlice === 'part2') {
    words = all.slice(Math.max(0, all.length - wordLimit), all.length);
  } else {
    const mastered = getMasteredSet();
    const unmastered = all.filter(w => !mastered.has(w.word));
    const alreadyMastered = all.filter(w => mastered.has(w.word));
    words = [...unmastered, ...alreadyMastered].slice(0, wordLimit);
  }

  return { words, options, effectiveSlice };
}

function renderLobby() {
  const tbContainer = document.getElementById('textbook-cards');
  let grandTotalWords = 0;
  let grandTotalUnits = 0;

  tbContainer.innerHTML = TEXTBOOKS.map(tb => {
    const ov = campaignStore.getWorldOverview(tb.id);
    const counts = getTextbookTotalCounts(tb);
    grandTotalWords += counts.totalWords;
    grandTotalUnits += counts.totalUnits;
    const starText = ov ? `★ ${ov.earnedStars}/${ov.maxStars}` : '';
    return `
      <button class="tb-card ${tb.id === appState.selectedTextbookId ? 'active' : ''}" data-tb="${tb.id}">
        <div class="tb-top">
          <span class="tb-badge">${tb.badge}</span>
          <span class="tb-level">${tb.levelLabel}</span>
        </div>
        <h4>${tb.name}</h4>
        <p class="tb-desc">${tb.desc}</p>
        <div class="tb-foot">
          <span class="tb-foot-count">🗺️ ${counts.totalUnits} 关 · ${counts.totalWords.toLocaleString()} 词</span>
          <span class="tb-foot-stars">${starText}</span>
        </div>
      </button>
    `;
  }).join('');

  const totalHintEl = document.getElementById('textbook-total-hint');
  if (totalHintEl && grandTotalWords > 0) {
    totalHintEl.textContent = `6 大官方考纲教材 · ${grandTotalWords.toLocaleString()} 词 / ${grandTotalUnits.toLocaleString()} 关（含 360 精编核心词 + 全量按需大纲）`;
  }

  tbContainer.querySelectorAll('.tb-card').forEach(btn => {
    btn.addEventListener('click', () => {
      const nextTbId = btn.dataset.tb;
      appState.selectedTextbookId = nextTbId;
      const tb = getSelectedTextbook();
      appState.selectedVolumeId = 'curated';
      appState.unitPage = 1;
      appState.vocabSearchQuery = '';
      appState.selectedUnitId = tb.units[0].id;
      appState.campaignWorldId = tb.id;
      appState.campaignVolumeId = 'curated';
      appState.campaignUnitId = tb.units[0].id;
      appState.campaignChapterIndex = null;
      savePrefs();
      renderLobby();
      ensureOfficialPackLoaded(tb.id);
    });
  });

  const tb = getSelectedTextbook();
  const counts = getTextbookTotalCounts(tb);
  const pack = getCachedTextbookPack(tb.id);
  const mfEntry = getManifestTextbookEntry(tb.id);
  const allUnits = getAllUnitsForTextbook(tb);
  const masteredSet = getMasteredSet();
  const worldOv = campaignStore.getWorldOverview(tb.id);
  const stageMap = new Map((worldOv?.stages || []).map(s => [s.unitId, s]));

  // Build available volumes list (Curated Core + Official Books/Tiers)
  const officialVolumes = pack?.volumes || mfEntry?.volumes || [];
  const validVolIds = new Set(['curated', ...officialVolumes.map(v => v.id)]);
  if (!validVolIds.has(appState.selectedVolumeId)) {
    appState.selectedVolumeId = 'curated';
    appState.unitPage = 1;
  }

  // Render V7 Official Vocab Toolbar
  const toolbarEl = document.getElementById('vocab-toolbar');
  if (toolbarEl) {
    const isLoading = appState.vocabLoadingTbId === tb.id && !pack;
    toolbarEl.innerHTML = `
      <div class="v7-vocab-toolbar-left">
        <span class="v7-vocab-badge">📚 ${escapeHtml(counts.officialTarget || `${tb.name} · 官方全量`)}</span>
        <span class="v7-vocab-stat-text">共 <strong>${counts.totalWords.toLocaleString()}</strong> 词 / <strong>${counts.totalUnits}</strong> 关</span>
        ${isLoading ? '<span class="v7-vocab-loading-chip"><span class="v7-vocab-spinner"></span> 加载全量词库...</span>' : ''}
      </div>
      <div class="v7-vocab-toolbar-right">
        <div class="v7-vocab-search-wrap">
          <span class="v7-vocab-search-icon" aria-hidden="true">🔍</span>
          <input
            id="v7-vocab-search-input"
            class="v7-vocab-search-input"
            type="search"
            value="${escapeHtml(appState.vocabSearchQuery)}"
            placeholder="搜单词或中文直达关卡..."
            aria-label="搜索当前教材单词或关卡"
          />
          ${appState.vocabSearchQuery ? '<button type="button" id="v7-vocab-search-clear" class="v7-vocab-search-clear" aria-label="清空搜索">✕</button>' : ''}
        </div>
        <button type="button" id="btn-v7-random-unmastered" class="v7-random-deck-btn" title="从当前分卷或全册智能抽选未掌握高频词直接开战">
          🎲 抽未学词开战
        </button>
      </div>
    `;

    const searchInput = document.getElementById('v7-vocab-search-input');
    searchInput?.addEventListener('input', (e) => {
      appState.vocabSearchQuery = e.target.value;
      if (!getCachedTextbookPack(tb.id) && appState.vocabSearchQuery.trim()) {
        ensureOfficialPackLoaded(tb.id, { silent: true }).then(() => {
          renderVocabSearchResults(getAllUnitsForTextbook(getSelectedTextbook()), appState.vocabSearchQuery);
        });
      }
      renderVocabSearchResults(getAllUnitsForTextbook(tb), appState.vocabSearchQuery);
    });

    document.getElementById('v7-vocab-search-clear')?.addEventListener('click', () => {
      appState.vocabSearchQuery = '';
      renderLobby();
    });

    document.getElementById('btn-v7-random-unmastered')?.addEventListener('click', async () => {
      const targetTb = getSelectedTextbook();
      if (!getCachedTextbookPack(targetTb.id)) {
        await ensureOfficialPackLoaded(targetTb.id, { silent: true });
      }
      const unitsPool = getAllUnitsForTextbook(targetTb);
      const targetCount = getModeSpec(appState.mode).wordCount;
      const scopeVol = appState.selectedVolumeId === 'curated' ? 'all' : appState.selectedVolumeId;
      const deck = buildRandomUnmasteredDeck(unitsPool, getMasteredSet(), targetCount, scopeVol);
      if (!deck.words || deck.words.length < 4) {
        notifyToast('当前卷可用词不足 4 词，请切换教材再试。', 'warn');
        return;
      }
      const volObj = officialVolumes.find(v => v.id === scopeVol);
      const scopeLabel = volObj ? volObj.name : '全册官方大纲';
      notifyToast(`🎲 已从「${targetTb.name} · ${scopeLabel}」智能抽选 ${deck.words.length} 词（未掌握 ${deck.unmasteredCount} 词）！`, 'success');
      startBattleWithDeck({
        textbookId: targetTb.id,
        textbookName: targetTb.name,
        unitId: '',
        unitName: `${scopeLabel} · 随机未学特训`,
        words: deck.words,
        modeOverride: appState.mode
      });
    });
  }

  // Render V7 Volume Tabs
  const volTabsEl = document.getElementById('vocab-volume-tabs');
  if (volTabsEl) {
    const tabs = [
      {
        id: 'curated',
        label: '⭐ 精编核心闯关',
        count: `${counts.curatedWords}词`,
        isCurated: true
      },
      ...officialVolumes.map(v => ({
        id: v.id,
        label: v.name || v.badge,
        count: `${v.wordCount}词`,
        isCurated: false
      }))
    ];
    volTabsEl.innerHTML = tabs.map(tab => `
      <button
        type="button"
        class="v7-volume-tab ${tab.isCurated ? 'is-curated' : ''} ${appState.selectedVolumeId === tab.id ? 'active' : ''}"
        data-v7-vol="${escapeHtml(tab.id)}"
      >
        <span>${escapeHtml(tab.label)}</span>
        <span class="v7-volume-tab-count">${escapeHtml(tab.count)}</span>
      </button>
    `).join('');

    volTabsEl.querySelectorAll('[data-v7-vol]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const nextVol = btn.getAttribute('data-v7-vol');
        if (!nextVol) return;
        appState.selectedVolumeId = nextVol;
        appState.unitPage = 1;
        if (nextVol !== 'curated' && !getCachedTextbookPack(tb.id)) {
          await ensureOfficialPackLoaded(tb.id);
        }
        const refreshedUnits = getAllUnitsForTextbook(getSelectedTextbook());
        const volUnits = refreshedUnits.filter(u => (u.volumeId || 'curated') === nextVol);
        if (volUnits.length > 0 && !volUnits.some(u => u.id === appState.selectedUnitId)) {
          appState.selectedUnitId = volUnits[0].id;
        }
        appState.campaignWorldId = tb.id;
        appState.campaignVolumeId = nextVol;
        appState.campaignUnitId = appState.selectedUnitId;
        appState.campaignChapterIndex = null;
        savePrefs();
        renderLobby();
      });
    });
  }

  // Search results (if query active)
  renderVocabSearchResults(allUnits, appState.vocabSearchQuery);

  // Filter units by selected volume & paginate (12 per page)
  const volumeUnits = allUnits.filter(u => (u.volumeId || 'curated') === appState.selectedVolumeId);
  const displayUnits = volumeUnits.length > 0 ? volumeUnits : tb.units;
  let unit = allUnits.find(u => u.id === appState.selectedUnitId) || displayUnits[0] || tb.units[0];
  if (!displayUnits.some(u => u.id === unit.id) && displayUnits.length > 0) {
    unit = displayUnits[0];
    appState.selectedUnitId = unit.id;
  }

  const totalPages = Math.max(1, Math.ceil(displayUnits.length / UNITS_PER_PAGE));
  if (appState.unitPage > totalPages) appState.unitPage = totalPages;
  if (appState.unitPage < 1) appState.unitPage = 1;
  const pageStart = (appState.unitPage - 1) * UNITS_PER_PAGE;
  const pageUnits = displayUnits.slice(pageStart, pageStart + UNITS_PER_PAGE);

  const unitContainer = document.getElementById('unit-pills');
  unitContainer.innerHTML = pageUnits.map((u, localIdx) => {
    const idx = pageStart + localIdx;
    const st = stageMap.get(u.id);
    const stars = st?.stars || 0;
    const starStr = st
      ? (stars > 0 ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : '☆☆☆')
      : (() => {
          const mCount = (u.words || []).filter(w => masteredSet.has(w.word)).length;
          return mCount > 0 ? `✓${mCount}/${u.words.length}` : '未学';
        })();
    const isBoss = !!st?.isBossStage || (u.isOfficialExtra && (idx + 1) % 8 === 0);
    const stageBadge = isBoss ? `👑${idx + 1}` : `S${idx + 1}`;
    const pillTitle = st
      ? `${st.stageTag || `第 ${idx + 1} 关`} · ${st.region || ''} · Boss ${st.bossName || ''}`
      : `${u.name} · ${u.topic || ''}`;
    return `
      <button class="unit-pill ${u.id === unit.id ? 'active' : ''} ${isBoss ? 'is-boss' : ''}" data-unit="${escapeHtml(u.id)}" title="${escapeHtml(pillTitle)}">
        <span class="unit-pill-main">
          <span class="unit-pill-num">${stageBadge}</span>
          <span class="unit-pill-title">${escapeHtml(u.name)}</span>
        </span>
        <span class="unit-pill-meta">
          <span>${u.words.length}词</span>
          <span class="unit-pill-stars ${stars === 0 ? 'is-empty' : ''}">${starStr}</span>
        </span>
      </button>
    `;
  }).join('');

  unitContainer.querySelectorAll('.unit-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      appState.selectedUnitId = btn.dataset.unit;
      appState.campaignWorldId = appState.selectedTextbookId;
      appState.campaignVolumeId = appState.selectedVolumeId || 'curated';
      appState.campaignUnitId = btn.dataset.unit;
      appState.campaignChapterIndex = null;
      savePrefs();
      renderLobby();
    });
  });

  renderVocabPager(
    document.getElementById('vocab-unit-pager'),
    appState.unitPage,
    totalPages,
    displayUnits.length,
    (nextPage) => {
      appState.unitPage = nextPage;
      renderLobby();
    }
  );

  renderVocabAttribution();

  const activeStage = stageMap.get(unit.id);
  const topicText = activeStage
    ? `${activeStage.stageTag} · ${activeStage.region} · Boss ${activeStage.bossEmoji} ${activeStage.bossName} ｜ 主题：${unit.topic}`
    : `${unit.volumeName ? `${unit.volumeName} · ` : ''}主题：${unit.topic}`;
  document.getElementById('selected-unit-topic').textContent = topicText;

  const { words: previewWords, options: sliceOptions, effectiveSlice } = selectWordsForLesson(
    unit,
    appState.mode,
    appState.wordSliceMode
  );

  const previewTitle = document.getElementById('preview-weapons-title');
  if (previewTitle) {
    previewTitle.textContent = `3. 本局 ${previewWords.length} 词具象化武器预览`;
  }

  const sliceContainer = document.getElementById('word-slice-pills');
  if (sliceContainer) {
    if (sliceOptions.length > 0) {
      sliceContainer.innerHTML = sliceOptions.map(opt => `
        <button class="word-slice-pill ${opt.id === effectiveSlice ? 'active' : ''}" data-slice="${opt.id}">
          ${opt.label}
        </button>
      `).join('');

      sliceContainer.querySelectorAll('.word-slice-pill').forEach(btn => {
        btn.addEventListener('click', () => {
          appState.wordSliceMode = btn.dataset.slice;
          savePrefs();
          renderLobby();
        });
      });
    } else {
      sliceContainer.innerHTML = '';
    }
  }

  const previewContainer = document.getElementById('preview-weapons');
  previewContainer.innerHTML = previewWords.map((w, i) => {
    const isMastered = masteredSet.has(w.word);
    const syl = String(w.syllables || w.word).replace(/·/g, ' · ');
    const hoverTip = `点击试听发音 | 音节：${syl}${w.tip ? ` | 助记：${w.tip}` : ''}`;
    return `
      <div class="preview-w-card ${isMastered ? 'mastered' : ''}" data-word="${escapeHtml(w.word)}" title="${escapeHtml(hoverTip)}">
        ${renderWeaponSVG(w.weaponType, w.element, { size: 42, uid: `prev-${i}-${w.word}` })}
        <div class="preview-w-meta">
          <div class="preview-w-word">
            <strong>${escapeHtml(w.word)}</strong>
            <span>${escapeHtml(w.phonetic || '')}</span>
            ${isMastered ? '<span class="mastered-badge">✓ 已掌握</span>' : ''}
          </div>
          <div class="preview-w-zh">${escapeHtml(w.pos || '')} ${escapeHtml(w.zh || '')}</div>
          <div class="preview-w-name">⚔️ ${escapeHtml(w.weaponName || '')}</div>
        </div>
      </div>
    `;
  }).join('');

  previewContainer.querySelectorAll('.preview-w-card').forEach(card => {
    card.addEventListener('click', () => {
      audio.speak(card.dataset.word);
      audio.playKeyOk(3);
    });
  });

  const modeSpec = getModeSpec(appState.mode);
  document.getElementById('launch-tb-name').textContent = `${tb.name} · ${unit.name}`;
  const capEl = document.getElementById('launch-capacity-desc');
  if (capEl) {
    capEl.textContent = `${modeSpec.capacityDesc}${appState.dictationMode ? ' · 🎧 纯听音盲拼' : ''}`;
  }
  updateLaunchGrammarSummary();
  renderBattleGrammarPreviewHost();
  updateLocalCounters();
  renderLobbyDailyCardHost();
  renderLobbyRadioStripHost();
  renderLobbySrsBannerHost();
  renderLobbyCampaignStripHost();
  renderLobbyScenariosStripHost();
}

// ==================== START BATTLE ====================
function buildMergedRaidState(team, snap) {
  const storeRaid = team ? socialStore.getActiveRaid(team.id) : null;
  const participants = { ...(storeRaid?.participants || {}) };
  if (snap?.memberContributions) {
    for (const [aid, entry] of Object.entries(snap.memberContributions)) {
      const prev = participants[aid] || {};
      participants[aid] = {
        ...prev,
        ...entry,
        damage: Math.max(Number(prev.damage || 0), Number(entry.damage || 0)),
        forged: Math.max(Number(prev.forged || 0), Number(entry.forged || 0)),
        mastery: Number(entry.mastery ?? prev.mastery ?? 0),
        combo: Number(entry.combo ?? prev.combo ?? 0)
      };
    }
  }
  return {
    ...(storeRaid || {}),
    totalWords: snap?.totalWords || storeRaid?.totalWords || 10,
    participants
  };
}

function handleTeamCheer() {
  if (!appState.activeTeam) return;
  const me = socialStore.getAccount();
  const label = '鼓舞全队士气!';
  socialStore.broadcastRaidAction(appState.activeTeam.id, {
    type: 'cheer',
    label,
    damage: 0,
    shieldGrant: 0,
    healGrant: 0
  });
  appState.canvas?.triggerTeammateAssist({
    memberName: me?.nickname || '我',
    element: 'light',
    damage: 0,
    label,
    isCheer: true
  });
  setTicker(`📣 你向【${appState.activeTeam.name}】发送了全队鼓舞！保持专注连击！`);
  appState.socialUI?.showToast('已向小队发送全队鼓舞！', 'success');
}

function computeFallbackDiff(typedRaw, expectedRaw) {
  const expected = String(expectedRaw || '').toLowerCase();
  const typed = String(typedRaw || '').toLowerCase();
  const chars = [];
  let matchCount = 0;
  let firstDiffIndex = -1;
  for (let i = 0; i < expected.length; i++) {
    const ok = typed[i] === expected[i];
    if (ok) matchCount += 1;
    else if (firstDiffIndex === -1) firstDiffIndex = i;
    chars.push({ expected: expected[i], actual: typed[i] || '', ok });
  }
  return { expected, typed, chars, matchCount, firstDiffIndex };
}

function hideSpellCorrectFlash() {
  if (appState.spellFlashTimerId) {
    clearTimeout(appState.spellFlashTimerId);
    appState.spellFlashTimerId = null;
  }
  const el = document.getElementById('spell-correct-flash');
  if (el) el.classList.add('hidden');
}

function showSpellCorrectFlash(weapon, typed, diff) {
  const el = document.getElementById('spell-correct-flash');
  if (!el || !weapon) return;
  hideSpellCorrectFlash();

  const d = (diff && Array.isArray(diff.chars) && diff.chars.length > 0)
    ? diff
    : computeFallbackDiff(typed, weapon.word);

  const charsHtml = d.chars.map(c => {
    const cls = c.ok ? 'diff-ok' : 'diff-fix';
    return `<span class="${cls}">${escapeHtml(c.expected)}</span>`;
  }).join('');

  el.innerHTML = `❌ 拼写偏差 — 正确拼写：<span class="diff-word">${charsHtml}</span>（再拼一次巩固正确印痕！）`;
  el.classList.remove('hidden');

  appState.spellFlashTimerId = setTimeout(() => {
    el.classList.add('hidden');
    appState.spellFlashTimerId = null;
  }, 2200);
}

function setImeWarningVisible(visible) {
  const el = document.getElementById('ime-warning');
  if (el) el.classList.toggle('hidden', !visible);
}

function maskExampleSentence(sentence, word) {
  const text = String(sentence || '');
  const target = String(word || '').trim();
  if (!text || !target) return text;
  const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`\\b${escaped}[a-z]*\\b`, 'gi'), '_____');
}

function startBattleWithDeck({
  textbookId,
  textbookName,
  unitId = '',
  unitName,
  stageMeta = null,
  words,
  modeOverride = null,
  team = null,
  dictationOverride = null,
  difficultyOverride = null,
  syntaxBarrierOverride = null,
  dailyChallengeMeta = null
}) {
  const enrichedWords = applyAiEnrichmentsToWords(words);
  if (!enrichedWords || enrichedWords.length < 4) {
    notifyToast('词单至少需要 4 个有效单词才能开启对决！', 'warn');
    return;
  }

  clearDictationTimers();
  clearBarrierFeedback();
  appState.lastCampaignDelta = null;
  appState.lastDailyResult = null;
  appState.activeTeam = team ? { ...team, members: Array.isArray(team.members) ? team.members.map(m => ({ ...m })) : [] } : null;
  appState.lastTeamBarSig = '';
  appState.exampleVisibleForWord = '';
  appState.imeComposing = false;
  appState.lastTypedLen = 0;
  appState.lastContextClozeSig = '';
  appState.lastBarrierSig = '';
  appState.barrierOrderId = '';
  appState.barrierOrderSelected = [];
  appState.barrierHintBarrierId = null;
  appState.barrierHintVisible = false;
  hideSpellCorrectFlash();
  setImeWarningVisible(false);
  document.getElementById('active-example-box')?.classList.add('hidden');
  document.getElementById('v9-context-cloze')?.classList.add('hidden');
  document.getElementById('v9-syntax-barrier-host')?.classList.add('hidden');

  window.dispatchEvent(new CustomEvent('lexiblade:close-drawers'));
  switchView('arena');
  appState.lastDockSig = '';
  appState.lastActiveIconSig = '';

  const canvasEl = document.getElementById('arena-canvas');
  if (appState.canvas) appState.canvas.destroy();
  appState.canvas = new ArenaCanvas(canvasEl);
  appState.canvas.start();

  if (appState.engine) appState.engine.stop();
  const effectiveMode = modeOverride
    || (enrichedWords.length <= 4 ? 'quick' : (enrichedWords.length <= 6 ? 'focus' : 'standard'));
  const effectiveDictation = typeof dictationOverride === 'boolean' ? dictationOverride : !!appState.dictationMode;
  const effectiveDifficulty = difficultyOverride || appState.difficulty;
  const effectiveSyntaxBarrier = typeof syntaxBarrierOverride === 'boolean'
    ? syntaxBarrierOverride
    : (appState.syntaxBarrierEnabled !== false);

  const resolvedStageMeta = dailyChallengeMeta
    ? null
    : (stageMeta || (unitId ? campaignStore.getStage(textbookId, unitId) : null));

  const me = socialStore.getAccount();
  const teamContext = appState.activeTeam
    ? {
        teamId: appState.activeTeam.id,
        teamName: appState.activeTeam.name,
        teamMode: appState.activeTeam.mode || 'raid',
        members: appState.activeTeam.members,
        currentAccountId: me?.accountId || ''
      }
    : null;

  const battleGrammarTier = getGrammarTierForTextbook(textbookId);
  const grammarAllowedKeys = dailyChallengeMeta
    ? null
    : (grammarStore.getAllowedQuestionKeys?.(battleGrammarTier) || null);
  const battlePolicy = grammarStore.getBattlePolicy?.() || { mode: 'all', focusTopicId: null };
  let grammarFocusLabel = '';
  if (dailyChallengeMeta) {
    const topicTitle = typeof dailyChallengeMeta.grammarTopic === 'string'
      ? dailyChallengeMeta.grammarTopic
      : (dailyChallengeMeta.grammarTopic?.title || '');
    grammarFocusLabel = topicTitle ? `每日同卷 · ${topicTitle}` : '每日同卷挑战';
  } else if (battlePolicy.mode === 'topic' && battlePolicy.focusTopicId) {
    const focusedTopic = getTopicById(battlePolicy.focusTopicId);
    if (focusedTopic) grammarFocusLabel = `锁定专题：${focusedTopic.title}`;
  } else if (battlePolicy.mode === 'studied' && grammarAllowedKeys && grammarAllowedKeys.size > 0) {
    grammarFocusLabel = '仅考已学专题';
  }

  appState.engine = new GameEngine(
    {
      textbookId,
      textbookName,
      unitId,
      unitName,
      stageMeta: resolvedStageMeta ? {
        stageIndex: resolvedStageMeta.stageIndex,
        stageTag: resolvedStageMeta.stageTag,
        region: resolvedStageMeta.region,
        bossName: resolvedStageMeta.bossName,
        bossTitle: resolvedStageMeta.bossTitle,
        bossEmoji: resolvedStageMeta.bossEmoji,
        isBossStage: !!resolvedStageMeta.isBossStage
      } : null,
      dailyChallengeMeta: dailyChallengeMeta ? { ...dailyChallengeMeta } : null,
      words: enrichedWords,
      mode: effectiveMode,
      heroClass: appState.heroClass,
      difficulty: effectiveDifficulty,
      assistMode: appState.assistMode,
      relaxedGrammar: !!appState.relaxedGrammar,
      dictationMode: effectiveDictation,
      syntaxBarrierEnabled: effectiveSyntaxBarrier,
      grammarAllowedKeys,
      grammarFocusLabel,
      teamContext
    },
    {
      onUpdate: (snap) => renderArenaSnapshot(snap),
      onEvent: (ev) => handleGameEvent(ev),
      onSkillOpen: (modalData) => openGrammarModal(modalData),
      onFinish: (report) => showBattleReport(report)
    }
  );

  const touchKb = ensureTouchKeyboard();
  if (touchKb) {
    touchKb.setVisible(true);
    touchKb.syncValue('');
  }

  if (effectiveDictation) {
    setTicker('🎧 纯听音暗阵 Boss 战开启！仔细聆听发音点亮隐藏阵眼，无偷看释义触发 +25% 听音贯耳伤害！');
  } else if (grammarFocusLabel) {
    setTicker(`⚔️ 对决开启！本局句法出题已聚焦【${grammarFocusLabel}】，拼词蓄能并在结界期按 1–4 速答破防！`);
  } else {
    setTicker('⚔️ 欢迎来到词锋破阵竞技场！敲击字母点亮元素词阵、推压 Boss 魔阵，红圈破阵眼触发 COUNTER 破招！');
  }

  const teamBarEl = document.getElementById('team-battle-bar');
  if (appState.activeTeam) {
    socialStore.startTeamRaid(appState.activeTeam.id, {
      bossMaxHp: appState.engine.bossMaxHp,
      textbookName,
      unitName
    });
    const initRaid = buildMergedRaidState(appState.activeTeam, appState.engine.getSnapshot());
    renderTeamBattleBar(teamBarEl, {
      team: appState.activeTeam,
      raidState: initRaid,
      currentAccountId: me?.accountId || '',
      onCheer: handleTeamCheer
    });
  } else if (teamBarEl) {
    teamBarEl.innerHTML = '';
    teamBarEl.classList.add('hidden');
  }

  const spellInput = document.getElementById('spell-input');
  spellInput.value = '';
  appState.engine.start();
  try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch (_) { window.scrollTo(0, 0); }
  setTimeout(() => {
    appState.canvas?.resize();
    focusSpellInputIfNative();
    try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch (_) { window.scrollTo(0, 0); }
  }, 60);
}

function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function setTicker(msg) {
  const el = document.getElementById('combat-ticker');
  if (el) el.textContent = msg;
}

function handleGameEvent(ev) {
  switch (ev.type) {
    case 'focus_weapon':
      hideSpellCorrectFlash();
      if (appState.engine?.dictationMode) {
        speakActiveWord('normal', ev.weapon);
      } else {
        audio.speak(ev.weapon.word);
      }
      break;
    case 'dictation_peek':
      audio.playKeyOk(2);
      setTicker(`👀 已揭晓本词中文释义「${ev.weapon?.zh || ''}」，结合读音完成拼写！`);
      break;
    case 'batch_unlocked':
      audio.playGrammarSkill();
      setTicker(ev.message || `🎉 第 ${ev.batch}/${ev.totalBatches} 批新单词武器已解锁！滚雪球继续推进！`);
      break;
    case 'spell_wrong':
      audio.playKeyError();
      appState.canvas?.triggerFormationRecoil?.();
      showSpellCorrectFlash(ev.weapon, ev.typed, ev.diff);
      setTicker(
        ev.dictationMode
          ? `❌ 听音拼写偏差「${ev.typed}」— 已为你慢速重播发音并标出纠偏字母，再听一遍拼出它！`
          : `❌ 拼写偏差「${ev.typed}」— 核对高亮字母并再拼一次！助记：${ev.weapon.tip}`
      );
      if (ev.dictationMode && ev.weapon) {
        clearDictationTimers();
        const wrongWeapon = ev.weapon;
        appState.dictationWrongReplayTimerId = setTimeout(() => {
          appState.dictationWrongReplayTimerId = null;
          if (appState.view !== 'arena' || !appState.engine || appState.engine.finished) return;
          speakActiveWord('slow', wrongWeapon);
        }, 380);
      }
      {
        const consoleEl = document.getElementById('forge-console');
        consoleEl.classList.remove('shake');
        void consoleEl.offsetWidth;
        consoleEl.classList.add('shake');
      }
      break;
    case 'spell_success':
      hideSpellCorrectFlash();
      clearDictationTimers();
      appState.lastTypedLen = 0;
      appState.canvas?.triggerFormationBreak?.();
      if (ev.actionType === 'forge') {
        audio.playForge();
        appState.canvas?.triggerForgeEffect(ev.weapon.element, ev.weapon.word, ev.weapon.zh, ev.weapon.syllables);
      } else if (typeof audio.playSlash === 'function') {
        audio.playSlash(ev.isCrit, !!ev.isDoubleStrike);
      } else {
        audio.playAttack(ev.isCrit);
      }
      appState.canvas?.triggerHeroAttack({
        damage: ev.damage,
        element: ev.weapon.element,
        label: ev.label,
        word: ev.weapon.word,
        syllables: ev.weapon.syllables || ev.weapon.word,
        meaning: ev.weapon.zh || '',
        isCrit: ev.isCrit,
        isRepair: ev.actionType === 'repair' || ev.actionType === 'unseal',
        isCounter: !!ev.isCounter,
        isDoubleStrike: !!ev.isDoubleStrike,
        combo: ev.combo,
        heroClass: ev.heroClass?.id || appState.heroClass
      });
      {
        const extraTag = [
          ev.isPureDictation ? '🎧听音贯耳+25%!' : '',
          ev.isCounter ? '💥破招反杀!' : '',
          ev.isDoubleStrike ? '⚡残影二连斩!' : '',
          ev.syntaxBonusActive ? '⚡易伤×1.35!' : '',
          ev.barrierMitigated ? '🛡️结界减伤至35%·快答句法破壁!' : ''
        ].filter(Boolean).join(' ');
        setTicker(`⚔️ ${ev.label}${extraTag ? ` ${extraTag}` : ''} 造成 ${ev.damage} 点伤害！例句：${ev.weapon.example}`);
      }
      document.getElementById('spell-input').value = '';
      appState.touchKeyboard?.syncValue('');
      if (appState.activeTeam) {
        socialStore.broadcastRaidAction(appState.activeTeam.id, {
          type: ev.actionType === 'forge' ? 'forge' : (ev.actionType === 'repair' ? 'repair' : 'attack'),
          word: ev.weapon.word,
          damage: ev.damage,
          forged: ev.forgedCount,
          mastery: ev.avgMastery,
          combo: ev.combo,
          label: ev.label,
          element: ev.weapon.element
        });
      }
      break;
    case 'counter_parry':
      audio.playCounterParry?.();
      appState.canvas?.triggerFormationBreak?.();
      appState.canvas?.triggerCounterParry?.({
        word: ev.word || ev.weapon?.word || '',
        syllables: ev.syllables || ev.weapon?.syllables || '',
        meaning: ev.meaning || ev.weapon?.zh || '',
        damage: ev.damage || 0,
        element: ev.element || ev.weapon?.element || 'lightning'
      });
      setTicker(`💥 COUNTER! 完美破招打断 Boss 蓄力！暴击反杀并大幅蓄怒！`);
      break;
    case 'max_mode_activated':
      audio.playMaxBurst?.();
      appState.canvas?.triggerMaxBurst?.({
        heroClass: ev.heroClass?.id || appState.heroClass,
        word: appState.currentSnapshot?.activeWeapon?.word || ''
      });
      setTicker('🔥 MAX 词魂爆气觉醒！12秒内伤害×1.6、武器耐久冻结，满屏字母剑气狂潮！');
      break;
    case 'highlight_banner':
      audio.playAnnouncerChime?.(ev.tier || 1);
      appState.canvas?.triggerHighlightBanner?.({
        title: ev.title,
        subtitle: ev.subtitle || '',
        tone: ev.tone || 'gold'
      });
      break;
    case 'ko_finish':
      audio.playKO?.();
      appState.canvas?.triggerKO?.();
      break;
    case 'maintenance_wave':
      audio.playRepairAlert();
      setTicker(ev.message);
      break;
    case 'weapon_rusting':
      audio.playRepairAlert();
      setTicker(`⚠️ 【${ev.weapon.weaponName}】耐久下降！请重新输入对应单词名完成维护重铸！`);
      break;
    case 'weapon_sealed':
      audio.playRepairAlert();
      setTicker(ev.message);
      break;
    case 'wave_change':
      audio.playGrammarSkill();
      setTicker(`🌟 进入【${ev.info.title}】— ${ev.info.desc}`);
      break;
    case 'boss_evolved':
      audio.playGrammarSkill();
      setTicker(ev.message);
      break;
    case 'boss_attack':
      if (ev.blocked) {
        audio.playShieldBlock();
        setTicker('🛡️ 句法圣盾成功格挡了 Boss 的猛击！');
      } else {
        audio.playEnemyHit();
        setTicker(`👹 Boss 发动反击造成 ${ev.damage} 点伤害！保持连击或释放【句法圣盾】回血！`);
      }
      appState.canvas?.triggerBossAttack(ev.damage, ev.blocked);
      break;
    case 'second_wind':
      audio.playShieldBlock();
      setTicker(ev.message);
      appState.canvas?.triggerBossAttack(ev.damage, false);
      break;
    case 'grammar_success':
      if (ev.question) {
        grammarStore.recordAttempt({
          question: ev.question,
          isCorrect: true,
          source: 'arena_skill',
          tier: ev.tier || appState.engine?.grammarTier || 'college'
        });
        updateGrammarNavBadge();
      }
      audio.playGrammarSkill();
      appState.canvas?.triggerGrammarUltimate(ev.skill.kind, ev.value, ev.label, ev.extraText || '');
      setTicker(`⚡ 语法奥义【${ev.skill.name}】发动成功！（考点：${ev.question.point}）`);
      if (appState.activeTeam) {
        const isAegis = ev.skill.id === 'aegis';
        socialStore.broadcastRaidAction(appState.activeTeam.id, {
          type: 'grammar',
          damage: isAegis ? 0 : ev.value,
          shieldGrant: isAegis ? 1 : 0,
          healGrant: isAegis ? 8 : 0,
          forged: ev.forgedCount,
          mastery: ev.avgMastery,
          combo: ev.combo,
          label: ev.label,
          element: ev.skill.id === 'meteor' ? 'arcane' : 'ice'
        });
      }
      break;
    case 'grammar_fail':
      if (ev.question) {
        grammarStore.recordAttempt({
          question: ev.question,
          isCorrect: false,
          source: 'arena_skill',
          tier: ev.tier || appState.engine?.grammarTier || 'college'
        });
        updateGrammarNavBadge();
      }
      audio.playKeyError();
      setTicker(`📖 语法技能施法失误（考点：${ev.question.point}），已自动收入语法道场错题本！`);
      break;
    case 'syntax_barrier_open':
      clearBarrierFeedback();
      audio.playRepairAlert();
      setTicker(ev.message || '⚡ Boss 展开句法破防结界！纯拼伤害降至 35%，按 1–4 速答句法题破防！');
      break;
    case 'syntax_barrier_break':
      if (ev.question) {
        grammarStore.recordAttempt({
          question: ev.question,
          isCorrect: true,
          source: 'arena_barrier',
          tier: ev.tier || appState.engine?.grammarTier || 'college'
        });
        updateGrammarNavBadge();
      }
      audio.playGrammarSkill();
      appState.canvas?.triggerSyntaxBarrierBreak?.(ev.damage, ev.label || 'SYNTAX BREAK!');
      setTicker(`⚡ 句法破壁成功！${ev.label || '真实破甲重击'} 造成 ${ev.damage} 点伤害，开启 12 秒句法易伤 ×1.35！`);
      if (appState.activeTeam) {
        socialStore.broadcastRaidAction(appState.activeTeam.id, {
          type: 'grammar',
          damage: ev.damage || 0,
          shieldGrant: 0,
          healGrant: 0,
          forged: ev.forgedCount,
          mastery: ev.avgMastery,
          combo: ev.combo,
          label: ev.label || '句法破壁',
          element: 'arcane'
        });
      }
      break;
    case 'syntax_barrier_miss':
      if (ev.question) {
        grammarStore.recordAttempt({
          question: ev.question,
          isCorrect: false,
          source: 'arena_barrier',
          tier: ev.tier || appState.engine?.grammarTier || 'college'
        });
        updateGrammarNavBadge();
      }
      audio.playKeyError();
      setTicker(ev.message || `📖 句法结界消散（考点：${ev.question?.point || ''}），已自动收入语法道场错题本！`);
      break;
    case 'syntax_barrier_dismissed':
      setTicker(ev.message || '⏳ 已暂缓句法破壁，15 秒后 Boss 将再次展开结界。');
      break;
    case 'teammate_action': {
      const act = ev.action || {};
      const mName = act.nickname || '队友';
      const isShield = (act.shieldGrant || 0) > 0;
      const isCheer = act.type === 'cheer';
      appState.canvas?.triggerTeammateAssist({
        memberName: mName,
        element: act.element || 'ice',
        damage: act.damage || 0,
        label: act.label || '',
        isShield,
        isCheer
      });
      if (isShield || isCheer) audio.playShieldBlock();
      else audio.playKeyOk(6);
      const actionDesc = isCheer
        ? (act.label || '发送了全队鼓舞！')
        : isShield
          ? `${act.label || '释放句法圣盾'}，全队获得护盾加持！`
          : `${act.label || (act.word ? `拼出 ${act.word}` : '协同攻击')}${act.damage > 0 ? `，对 Boss 造成 ${act.damage} 点协同伤害！` : ''}`;
      setTicker(`🤝 [队友·${mName}] ${actionDesc}`);
      break;
    }
  }
}

function renderLetterSlots(weapon, typedRaw, hintLevel, assistMode) {
  const container = document.getElementById('letter-slots');
  const barEl = document.getElementById('formation-status-bar');
  if (!weapon) return;

  const snap = appState.currentSnapshot;
  const typed = String(typedRaw || '');
  const effectiveAssist = snap?.dictationMode ? 'hardcore' : (assistMode || snap?.assistMode || 'guided');
  const maxActive = (snap?.maxModeTimer || 0) > 0;
  const bossCharge = snap?.bossCharge ?? 0;
  const bossVulnerable = !!snap?.bossVulnerable;

  const layout = renderFormationConsole(container, barEl, {
    weapon,
    word: weapon.word,
    syllables: weapon.syllables || weapon.word,
    typed,
    hintLevel: hintLevel ?? snap?.activeHintLevel ?? 1,
    assistMode: effectiveAssist,
    hintRevealedCount: weapon.hintRevealedCount || 0,
    dictationMode: !!snap?.dictationMode,
    element: weapon.element || 'fire',
    weaponStatus: weapon.status || 'locked',
    bossCharge,
    bossVulnerable,
    maxMode: maxActive
  });

  // Update Top VS Bar Center Dominance Pill
  const vsPill = document.getElementById('vs-dominance-pill');
  if (vsPill && layout) {
    const fmt = getFormationMeta(weapon.element);
    if (layout.isComplete) vsPill.textContent = '⚡ 破阵就绪!';
    else if (bossVulnerable) vsPill.textContent = '⚡ 破阵窗口!';
    else if (maxActive) vsPill.textContent = '🔥 MAX压制';
    else vsPill.textContent = `${fmt.shortName} ${layout.litCount}/${layout.totalCount}`;
  }

  // Push live Word Formation Duel state directly to ArenaCanvas (60fps sync)
  appState.canvas?.updateState({
    activeWord: weapon.word,
    activeSyllables: weapon.syllables || weapon.word,
    typedInput: typed,
    hintLevel: hintLevel ?? snap?.activeHintLevel ?? 1,
    assistMode: effectiveAssist,
    hintRevealedCount: weapon.hintRevealedCount || 0,
    dictationMode: !!snap?.dictationMode,
    activeElement: weapon.element || 'fire',
    activeWeaponStatus: weapon.status || 'locked'
  });
}

// ==================== V9 CONTEXT CLOZE & INLINE SYNTAX BARRIER ====================
function clearBarrierFeedback() {
  if (appState.barrierFeedbackTimerId) {
    clearTimeout(appState.barrierFeedbackTimerId);
    appState.barrierFeedbackTimerId = null;
  }
  appState.barrierFeedback = null;
}

function renderContextClozeBar(snap) {
  const host = document.getElementById('v9-context-cloze');
  if (!host) return;
  const cloze = snap?.activeContextCloze;
  const aw = snap?.activeWeapon;
  if (!cloze || !cloze.sentenceMasked || !aw) {
    if (appState.lastContextClozeSig !== 'none') {
      appState.lastContextClozeSig = 'none';
      host.classList.add('hidden');
      host.innerHTML = '';
    }
    return;
  }

  const sig = `${aw.word}|${cloze.sentenceMasked}|${cloze.zhHidden ? '1' : '0'}|${cloze.zh || ''}|${cloze.grammarHint || ''}|${cloze.collocation || ''}`;
  if (appState.lastContextClozeSig === sig) return;
  appState.lastContextClozeSig = sig;

  const escapedSentence = escapeHtml(cloze.sentenceMasked).replace(
    /_{3,}/g,
    '<span class="v9-cloze-blank">________</span>'
  );
  const showZh = !cloze.zhHidden && cloze.zh;
  host.innerHTML = `
    <div class="v9-cloze-head">
      <span class="v9-cloze-label">词入句中 · Context Cloze</span>
      ${cloze.grammarHint ? `<span class="v9-cloze-hint">${escapeHtml(cloze.grammarHint)}</span>` : ''}
    </div>
    <div class="v9-cloze-sentence">${escapedSentence}</div>
    ${showZh ? `<div class="v9-cloze-zh">${escapeHtml(cloze.zh)}</div>` : ''}
    ${cloze.collocation && !cloze.zhHidden ? `<div class="v9-cloze-collocation">常用搭配：${escapeHtml(cloze.collocation)}</div>` : ''}
  `;
  host.classList.remove('hidden');
}

function submitSyntaxBarrierAnswer(payload) {
  if (!appState.engine) return null;
  const res = appState.engine.answerSyntaxBarrier(payload);
  if (!res) return null;

  clearBarrierFeedback();
  const q = res.question || {};
  appState.barrierOrderId = '';
  appState.barrierOrderSelected = [];
  appState.barrierFeedback = {
    isCorrect: !!res.isCorrect,
    point: q.point || '句法考点',
    title: res.isCorrect
      ? `⚡ 句法破壁成功！真实破甲 ${res.damage || 0} 伤害 · 开启 12s 易伤 ×1.35`
      : `📖 结界消散 — 正确答案：${res.correctText || ''}`,
    explanation: q.explanation || ''
  };
  appState.lastBarrierSig = '';
  if (appState.currentSnapshot) {
    renderSyntaxBarrierHost(appState.currentSnapshot);
  }
  appState.barrierFeedbackTimerId = setTimeout(() => {
    clearBarrierFeedback();
    appState.lastBarrierSig = '';
    if (appState.view === 'arena' && appState.currentSnapshot) {
      renderSyntaxBarrierHost(appState.currentSnapshot);
    }
  }, 3200);
  focusSpellInputIfNative();
  return res;
}

function renderSyntaxBarrierHost(snap) {
  const host = document.getElementById('v9-syntax-barrier-host');
  if (!host) return;

  const barrier = snap?.syntaxBarrier && snap.syntaxBarrier.active ? snap.syntaxBarrier : null;
  const feedback = !barrier ? appState.barrierFeedback : null;
  const bonusSec = Math.ceil(snap?.syntaxBonusTimer || 0);
  const readySkill = !barrier && !feedback ? snap?.readyGrammarSkill : null;

  if (barrier) {
    const ch = barrier.challenge || {};
    const isOrder = ch.skillKind === 'order';
    if (appState.barrierOrderId !== barrier.id) {
      appState.barrierOrderId = barrier.id;
      appState.barrierOrderSelected = [];
    }
    if (appState.barrierHintBarrierId !== barrier.id) {
      appState.barrierHintBarrierId = barrier.id;
      appState.barrierHintVisible = false;
    }
    const hintOpen = !!appState.barrierHintVisible;
    const orderSig = isOrder ? appState.barrierOrderSelected.join(',') : '';
    const sig = `barrier|${barrier.id}|${orderSig}|${hintOpen ? 1 : 0}`;
    if (appState.lastBarrierSig === sig) return;
    appState.lastBarrierSig = sig;
    const quickHint = ch.quickHint || resolveQuickHintForQuestion(ch, snap?.grammarTier || appState.engine?.grammarTier || 'college');

    let bodyHtml = '';
    if (isOrder) {
      const shuffled = Array.isArray(ch.shuffled) ? ch.shuffled : [];
      const selectedHtml = appState.barrierOrderSelected.length === 0
        ? '<span style="font-size:12px;color:#A5B4FC">点击下方词块按正确英语语序拼接...</span>'
        : appState.barrierOrderSelected.map((poolIdx, pos) => `
            <button type="button" class="v9-barrier-chip is-selected" data-v9-order-pos="${pos}">${escapeHtml(shuffled[poolIdx]?.text || '')}</button>
          `).join('');
      const poolHtml = shuffled.map((item, idx) => {
        const used = appState.barrierOrderSelected.includes(idx);
        return `<button type="button" class="v9-barrier-chip ${used ? 'is-used' : ''}" data-v9-order-pool="${idx}" ${used ? 'disabled' : ''}>${escapeHtml(item.text)}</button>`;
      }).join('');
      bodyHtml = `
        <div class="v9-barrier-prompt">请按正确英语语序拼接破防句式：</div>
        ${ch.zh ? `<div class="v9-barrier-zh">「${escapeHtml(ch.zh)}」</div>` : ''}
        <div class="v9-barrier-order">
          <div class="v9-barrier-order-slots">${selectedHtml}</div>
          <div class="v9-barrier-order-pool">${poolHtml}</div>
          <div class="v9-barrier-order-actions">
            <button type="button" class="v9-barrier-reset" data-v9-order-reset="1">↩ 重置</button>
            <button type="button" class="v9-barrier-submit" data-v9-order-submit="1">⚡ 确认语序破壁 (Alt+Enter)</button>
          </div>
        </div>
      `;
    } else {
      const opts = Array.isArray(ch.options) ? ch.options : [];
      bodyHtml = `
        <div class="v9-barrier-prompt">${escapeHtml(ch.prompt || '')}</div>
        ${ch.zh ? `<div class="v9-barrier-zh">${escapeHtml(ch.zh)}</div>` : ''}
        <div class="v9-barrier-opts">
          ${opts.map((opt, idx) => `
            <button type="button" class="v9-barrier-opt" data-v9-barrier-opt="${idx}">
              <span class="v9-barrier-key">${idx + 1}</span>
              <span>${escapeHtml(opt)}</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    host.innerHTML = `
      <div class="v9-barrier-card" role="region" aria-label="Boss 句法破防结界">
        <div class="v9-barrier-head">
          <div class="v9-barrier-title-wrap">
            <span class="v9-barrier-badge">⚡ Boss 句法结界 · 破防真实重击</span>
            <span class="v9-barrier-point">${escapeHtml(ch.badgeLabel || '句法挑战')} · ${escapeHtml(ch.point || '')}</span>
            <button type="button" class="v11-barrier-hint-btn ${hintOpen ? 'active' : ''}" data-v11-barrier-hint="1" aria-expanded="${hintOpen ? 'true' : 'false'}" title="展开或收起本考点核心公式口诀 (Alt+H)">💡 口诀</button>
          </div>
          <button type="button" class="v9-barrier-dismiss" data-v9-barrier-dismiss="1">暂缓 (15s)</button>
        </div>
        <div class="v11-barrier-hint-bar ${hintOpen ? '' : 'hidden'}" data-v11-barrier-hint-box="1">
          <span class="v11-hint-tag">公式口诀</span>
          <span class="v11-hint-text">${escapeHtml(quickHint)}</span>
        </div>
        ${bodyHtml}
        <div class="v9-barrier-foot">
          <span>结界期间纯拼伤害降至 35% · 破防即享 12s 易伤 ×1.35</span>
          <span>${isOrder ? '点击词块拼接 · Alt+Enter 提交 · Alt+H 看口诀' : '快捷键：按 1–4 破壁 · Alt+H 看口诀'}</span>
        </div>
      </div>
    `;
    host.classList.remove('hidden');

    host.querySelector('[data-v11-barrier-hint]')?.addEventListener('click', () => {
      appState.barrierHintVisible = !appState.barrierHintVisible;
      const hintBtn = host.querySelector('[data-v11-barrier-hint]');
      const hintBox = host.querySelector('[data-v11-barrier-hint-box]');
      if (hintBtn) {
        hintBtn.classList.toggle('active', appState.barrierHintVisible);
        hintBtn.setAttribute('aria-expanded', appState.barrierHintVisible ? 'true' : 'false');
      }
      if (hintBox) {
        hintBox.classList.toggle('hidden', !appState.barrierHintVisible);
      }
      appState.lastBarrierSig = `barrier|${barrier.id}|${orderSig}|${appState.barrierHintVisible ? 1 : 0}`;
      focusSpellInputIfNative();
    });

    host.querySelector('[data-v9-barrier-dismiss]')?.addEventListener('click', () => {
      appState.engine?.dismissSyntaxBarrier();
      appState.barrierOrderId = '';
      appState.barrierOrderSelected = [];
      focusSpellInputIfNative();
    });

    if (isOrder) {
      const shuffled = Array.isArray(ch.shuffled) ? ch.shuffled : [];
      host.querySelectorAll('[data-v9-order-pos]').forEach(btn => {
        btn.addEventListener('click', () => {
          const pos = Number(btn.getAttribute('data-v9-order-pos'));
          if (Number.isFinite(pos)) {
            appState.barrierOrderSelected.splice(pos, 1);
            renderSyntaxBarrierHost(appState.currentSnapshot);
          }
        });
      });
      host.querySelectorAll('[data-v9-order-pool]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-v9-order-pool'));
          if (Number.isFinite(idx) && !appState.barrierOrderSelected.includes(idx)) {
            appState.barrierOrderSelected.push(idx);
            audio.playKeyOk(appState.barrierOrderSelected.length);
            renderSyntaxBarrierHost(appState.currentSnapshot);
          }
        });
      });
      host.querySelector('[data-v9-order-reset]')?.addEventListener('click', () => {
        appState.barrierOrderSelected = [];
        renderSyntaxBarrierHost(appState.currentSnapshot);
      });
      host.querySelector('[data-v9-order-submit]')?.addEventListener('click', () => {
        if (appState.barrierOrderSelected.length < shuffled.length) {
          audio.playKeyError();
          notifyToast('请先将全部词块拼入句子后再确认破壁', 'warn');
          return;
        }
        const built = appState.barrierOrderSelected.map(i => shuffled[i]?.text || '').join(' ');
        submitSyntaxBarrierAnswer(built);
      });
    } else {
      host.querySelectorAll('[data-v9-barrier-opt]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-v9-barrier-opt'));
          if (Number.isFinite(idx)) {
            submitSyntaxBarrierAnswer(idx);
          }
        });
      });
    }
    return;
  }

  if (feedback) {
    const sig = `feedback|${feedback.isCorrect ? 1 : 0}|${feedback.title}`;
    if (appState.lastBarrierSig === sig) return;
    appState.lastBarrierSig = sig;
    host.innerHTML = `
      <div class="v9-barrier-card" style="padding:11px 14px;gap:6px;">
        <div class="v9-barrier-head">
          <span class="v9-barrier-point">考点：${escapeHtml(feedback.point)}</span>
          <button type="button" class="v9-barrier-dismiss" data-v9-fb-close="1">收起</button>
        </div>
        <div class="v9-barrier-feedback ${feedback.isCorrect ? 'is-ok' : 'is-err'}">
          <strong>${escapeHtml(feedback.title)}</strong>
          ${feedback.explanation ? `<div style="margin-top:4px;opacity:0.92">${escapeHtml(feedback.explanation)}</div>` : ''}
        </div>
      </div>
    `;
    host.classList.remove('hidden');
    host.querySelector('[data-v9-fb-close]')?.addEventListener('click', () => {
      clearBarrierFeedback();
      appState.lastBarrierSig = '';
      renderSyntaxBarrierHost(appState.currentSnapshot);
      focusSpellInputIfNative();
    });
    return;
  }

  if (bonusSec > 0 || readySkill) {
    const sig = `aux|${bonusSec}|${readySkill ? readySkill.id : ''}`;
    if (appState.lastBarrierSig === sig) return;
    appState.lastBarrierSig = sig;
    const parts = [];
    if (bonusSec > 0) {
      parts.push(`<div class="v9-syntax-bonus-pill">⚡ 句法破壁易伤 ×1.35 生效中 · 剩余 ${bonusSec}s</div>`);
    }
    if (readySkill) {
      parts.push(`
        <button type="button" class="v9-skill-ready-banner" data-v9-cast-ready="${escapeHtml(readySkill.id)}">
          <span class="v9-skill-ready-left">
            <span class="v9-skill-ready-dot" aria-hidden="true"></span>
            <span>⚡ 句法连携就绪：【${escapeHtml(readySkill.name)}】(${escapeHtml(readySkill.badge)}) — 释放语法奥义</span>
          </span>
          <span class="v9-skill-ready-cta">点此 / ${escapeHtml(readySkill.keyHint || 'Alt+1')}</span>
        </button>
      `);
    }
    host.innerHTML = `<div style="display:flex;flex-direction:column;gap:8px;align-items:flex-start;">${parts.join('')}</div>`;
    host.classList.remove('hidden');
    host.querySelector('[data-v9-cast-ready]')?.addEventListener('click', (e) => {
      const skId = e.currentTarget.getAttribute('data-v9-cast-ready');
      if (skId) appState.engine?.openGrammarSkill(skId);
    });
    return;
  }

  if (appState.lastBarrierSig !== 'none') {
    appState.lastBarrierSig = 'none';
    host.classList.add('hidden');
    host.innerHTML = '';
  }
}

function renderArenaSnapshot(snap) {
  appState.currentSnapshot = snap;

  // Update Canvas state
  const aw = snap.activeWeapon;
  const hasAnyForged = snap.forgedCount > 0;
  const displayWeapon = aw && aw.forgedCount > 0
    ? aw
    : (snap.weapons.find(w => w.forgedCount > 0) || aw);

  const unlockedBatchForOrbit = snap.unlockedBatchCount || 1;
  appState.canvas?.updateState({
    wave: snap.wave,
    heroClass: snap.heroClass?.id || appState.heroClass,
    heroWeaponType: displayWeapon?.weaponType || 'blade',
    heroWeaponElement: displayWeapon?.element || 'fire',
    heroWeaponStar: displayWeapon?.star || 0,
    heroHasWeapon: hasAnyForged,
    heroShield: snap.heroShield,
    bossShield: snap.bossShield,
    bossCharge: snap.bossCharge,
    bossVulnerable: !!snap.bossVulnerable,
    syntaxBarrierActive: !!(snap.syntaxBarrier && snap.syntaxBarrier.active),
    bossAlive: snap.bossHp > 0,
    frenzyMode: snap.frenzyTimer > 0,
    maxMode: (snap.maxModeTimer || 0) > 0,
    combo: snap.combo || 0,
    orbitWords: snap.weapons
      .filter(w => {
        if ((w.batchIndex || 1) > unlockedBatchForOrbit) return false;
        if (snap.dictationMode) {
          return w.forgedCount > 0 && w.status === 'ready' && w.index !== snap.activeWeaponIdx;
        }
        return true;
      })
      .map(w => ({ word: w.word, status: w.status, star: w.star || 0 })),
    teamMode: snap.teamContext?.teamMode || null,
    teammateCount: snap.teamContext ? Math.max(0, (snap.teamContext.members?.length || 1) - 1) : 0
  });

  const stageWrap = document.getElementById('stage-wrapper');
  const vsBar = document.getElementById('arena-vs-bar');
  const isMaxOn = (snap.maxModeTimer || 0) > 0;
  const isCounterOn = !!snap.bossVulnerable && !isMaxOn;
  if (stageWrap) {
    stageWrap.classList.toggle('max-mode-active', isMaxOn);
    stageWrap.classList.toggle('counter-window', isCounterOn);
  }
  if (vsBar) {
    vsBar.classList.toggle('max-mode-active', isMaxOn);
    vsBar.classList.toggle('counter-window', isCounterOn);
  }

  if (appState.activeTeam) {
    const me = socialStore.getAccount();
    const mergedRaid = buildMergedRaidState(appState.activeTeam, snap);
    const barSig = Object.values(mergedRaid.participants || {})
      .map(p => `${p.accountId}:${p.forged || 0}:${Math.round(p.damage || 0)}:${p.combo || 0}`)
      .sort()
      .join('|');
    if (appState.lastTeamBarSig !== barSig) {
      appState.lastTeamBarSig = barSig;
      renderTeamBattleBar(document.getElementById('team-battle-bar'), {
        team: appState.activeTeam,
        raidState: mergedRaid,
        currentAccountId: me?.accountId || '',
        onCheer: handleTeamCheer
      });
    }
  }

  // Top HUD
  document.getElementById('hud-timer').textContent = formatClock(snap.timeLeft);
  document.getElementById('hud-wave-title').textContent = snap.waveInfo.title;
  document.getElementById('hud-wave-desc').textContent = snap.waveInfo.desc;
  document.getElementById('hud-forged').textContent = `${snap.forgedCount}/${snap.totalWords}`;
  document.getElementById('hud-mastery').textContent = `${snap.avgMastery}%`;
  document.getElementById('hud-combo').textContent = String(snap.combo);
  document.getElementById('hud-score').textContent = String(snap.score);

  document.querySelectorAll('#hud-wave-dots .wdot').forEach((el, idx) => {
    const wNum = idx + 1;
    el.classList.toggle('active', wNum === snap.wave);
    el.classList.toggle('done', wNum < snap.wave);
  });

  // Combatant bars
  const hcMeta = snap.heroClass || HERO_CLASSES[appState.heroClass] || HERO_CLASSES.blade_master;
  const heroClassEl = document.getElementById('hero-class-label');
  if (heroClassEl && hcMeta) heroClassEl.textContent = `${hcMeta.icon} ${hcMeta.name}`;

  document.getElementById('hero-hp-text').textContent = `${snap.heroHp} / ${snap.heroMaxHp}`;
  document.getElementById('hero-hp-fill').style.width = `${Math.max(0, (snap.heroHp / snap.heroMaxHp) * 100)}%`;
  document.getElementById('hero-sp-text').textContent = `${Math.floor(snap.sp)} / 100`;
  document.getElementById('hero-sp-fill').style.width = `${Math.min(100, snap.sp)}%`;

  const ragePct = Math.max(0, Math.min(100, Math.round(snap.rage || 0)));
  const maxActive = (snap.maxModeTimer || 0) > 0;
  const rageTextEl = document.getElementById('hero-rage-text');
  const rageFillEl = document.getElementById('hero-rage-fill');
  if (rageTextEl) rageTextEl.textContent = maxActive ? `🔥 MAX ${Math.ceil(snap.maxModeTimer)}s` : `${ragePct}%`;
  if (rageFillEl) {
    rageFillEl.style.width = maxActive ? `${Math.min(100, (snap.maxModeTimer / 12) * 100)}%` : `${ragePct}%`;
    rageFillEl.classList.toggle('full', ragePct >= 100 || maxActive);
  }

  const shieldBadge = document.getElementById('hero-shield-badge');
  shieldBadge.classList.toggle('hidden', snap.heroShield <= 0);
  shieldBadge.textContent = `圣盾×${snap.heroShield}`;

  const bossMeta = appState.canvas?.getBossMeta(snap.wave) || { name: '词域守卫' };
  const stageBossName = snap.stageMeta?.bossName || bossMeta.name;
  const stageBossEmoji = snap.stageMeta?.bossEmoji || '👹';
  const bossEmojiEl = document.getElementById('boss-emoji-icon');
  if (bossEmojiEl) bossEmojiEl.textContent = stageBossEmoji;
  document.getElementById('boss-name-text').textContent = stageBossName;
  document.getElementById('boss-hp-text').textContent = `${snap.bossHp} / ${snap.bossMaxHp}`;
  document.getElementById('boss-hp-fill').style.width = `${Math.max(0, (snap.bossHp / snap.bossMaxHp) * 100)}%`;
  document.getElementById('boss-charge-fill').style.width = `${Math.min(100, snap.bossCharge * 100)}%`;

  const bossShieldBadge = document.getElementById('boss-shield-badge');
  bossShieldBadge.classList.toggle('hidden', snap.bossShield <= 0);
  bossShieldBadge.textContent = `遗忘盾×${snap.bossShield}`;

  const counterBadge = document.getElementById('counter-window-badge');
  if (counterBadge) counterBadge.classList.toggle('hidden', !snap.bossVulnerable);

  const maxBadge = document.getElementById('max-mode-badge');
  if (maxBadge) {
    maxBadge.classList.toggle('hidden', !maxActive);
    if (maxActive) maxBadge.textContent = `🔥 MAX ${Math.ceil(snap.maxModeTimer)}s`;
  }

  const frenzyBadge = document.getElementById('frenzy-badge');
  frenzyBadge.classList.toggle('hidden', snap.frenzyTimer <= 0);
  if (snap.frenzyTimer > 0) frenzyBadge.textContent = `🔥 暴走 ${Math.ceil(snap.frenzyTimer)}s`;

  // Active Word Forge Console
  if (aw) {
    const isDictation = !!snap.dictationMode;
    const isPeeked = !!snap.activeMeaningPeeked;
    const consoleEl = document.getElementById('forge-console');
    consoleEl.classList.toggle('mode-rusting', aw.status === 'rusting');
    consoleEl.classList.toggle('mode-sealed', aw.status === 'sealed');
    consoleEl.classList.toggle('mode-dictation', isDictation);

    const activeIconSig = `${aw.index}:${aw.status}`;
    if (appState.lastActiveIconSig !== activeIconSig) {
      appState.lastActiveIconSig = activeIconSig;
      document.getElementById('active-weapon-icon').innerHTML = renderWeaponSVG(aw.weaponType, aw.element, {
        size: 48,
        uid: `act-${aw.index}`,
        locked: aw.status === 'locked',
        rusting: aw.status === 'rusting'
      });
    }

    const statusTag = document.getElementById('active-status-tag');
    const statusMap = {
      locked: { cls: 'locked', txt: isDictation ? '🎧 听音初铸 · 盲拼解锁' : '⚒️ 初铸武器 · Lv.1 认识与锻造' },
      rusting: { cls: 'rusting', txt: isDictation ? '🔥 听音维护重铸 (1.85×暴击)' : `🔥 定时维护重铸 · Lv.${snap.activeHintLevel} (1.85×暴击)` },
      sealed: { cls: 'sealed', txt: '🔮 Boss封印点名 · Lv.3 盲拼破封 (2.15×反击)' },
      ready: { cls: 'ready', txt: isDictation ? '🎧 听音连携 · 听声斩击' : `⚔️ 连携进攻 · Lv.${snap.activeHintLevel} 巩固记忆` }
    };
    const st = statusMap[aw.status] || statusMap.ready;
    statusTag.className = `status-tag ${st.cls}`;
    statusTag.textContent = st.txt;

    document.getElementById('active-weapon-name').textContent = isDictation && !isPeeked ? `未知词锋 #${aw.index + 1}` : aw.weaponName;
    document.getElementById('active-pos-tag').textContent = aw.pos;
    if (isDictation) {
      document.getElementById('active-meaning').textContent = isPeeked ? aw.zh : '🎧 纯听音盲拼中（请聆听发音）';
      document.getElementById('active-phonetic').textContent = isPeeked
        ? (aw.phonetic || '')
        : '(点击声波重播或慢速精听)';
    } else {
      document.getElementById('active-meaning').textContent = aw.zh;
      const hidePhonetic = snap.assistMode === 'hardcore' || snap.activeHintLevel >= 3;
      document.getElementById('active-phonetic').textContent = hidePhonetic
        ? '(盲拼模式 · 按 Tab 听发音)'
        : (aw.phonetic || '');
    }

    // V5 Acoustic Dictation Deck
    const dictHost = document.getElementById('dictation-deck-host');
    renderDictationDeck(dictHost, snap, {
      onSpeakNormal: () => speakActiveWord('normal'),
      onSpeakSlow: () => speakActiveWord('slow'),
      onSpeakDouble: () => speakActiveWord('double'),
      onPeekMeaning: () => {
        appState.engine?.revealMeaningPeek();
        focusSpellInputIfNative();
      }
    });

    // Lv.1 Guided Syllable Encoding Strip (never shown in dictationMode)
    const encodingStrip = document.getElementById('forge-encoding-strip');
    if (encodingStrip) {
      const showEncoding = !isDictation && snap.activeHintLevel === 1 && snap.assistMode === 'guided';
      encodingStrip.classList.toggle('hidden', !showEncoding);
      if (showEncoding) {
        const sylText = String(aw.syllables || aw.word).replace(/·/g, ' · ');
        encodingStrip.innerHTML = `📖 初铸认词编码：<strong class="encoding-syl">${escapeHtml(sylText)}</strong> <span class="encoding-sub">— 边读音节边输入，后续维护将自动隐藏拼写</span>`;
      }
    }

    // V9 Context Cloze Sentence Strip & Boss Syntax Barrier / Ready Skill Banner
    renderContextClozeBar(snap);
    renderSyntaxBarrierHost(snap);

    document.getElementById('active-tip').textContent = isDictation
      ? (aw.hintRevealedCount > 0 ? `💡 助记：${aw.tip}` : '🎧 纯听音冲刺：不偷看释义直接拼对可获 +25% 听音贯耳伤害！')
      : ((snap.activeHintLevel === 1 && snap.assistMode !== 'hardcore')
          ? `💡 助记：${aw.tip}`
          : (aw.hintRevealedCount > 0 ? `💡 助记：${aw.tip}` : '🧠 尝试凭印象独立拼写，卡壳可按 / 获取微提示'));
    document.getElementById('active-example').textContent = aw.forgedCount > 0 ? `掌握度 ${aw.masteryScore}% · 已复习 ${aw.reviewCount} 次` : `共 ${aw.word.length} 个字母`;

    const exBox = document.getElementById('active-example-box');
    if (exBox && appState.exampleVisibleForWord !== aw.word) {
      exBox.classList.add('hidden');
    }

    const typed = document.getElementById('spell-input').value;
    renderLetterSlots(aw, typed, snap.activeHintLevel, isDictation ? 'hardcore' : snap.assistMode);

    if (appState.touchKeyboard) {
      appState.touchKeyboard.setTargetWord(aw, {
        hintLevel: snap.activeHintLevel,
        assistMode: snap.assistMode,
        dictationMode: isDictation
      });
      appState.touchKeyboard.syncValue(typed);
    }
  }

  // Grammar Skills + KOF MAX Burst Button
  document.querySelectorAll('#skill-buttons .skill-btn[data-skill]').forEach(btn => {
    const skId = btn.dataset.skill;
    const sk = snap.skills[skId];
    if (!sk) return;
    const pct = Math.min(100, (snap.sp / sk.cost) * 100);
    btn.classList.toggle('ready', snap.sp >= sk.cost);
    btn.querySelector('.skill-bar-fill').style.width = `${pct}%`;
  });

  const maxBtn = document.getElementById('btn-max-burst');
  if (maxBtn) {
    const isMaxOn = (snap.maxModeTimer || 0) > 0;
    const canMax = !!snap.canMaxBurst;
    maxBtn.classList.toggle('ready', canMax);
    maxBtn.classList.toggle('active', isMaxOn);
    const maxCostEl = document.getElementById('max-burst-cost');
    if (maxCostEl) {
      maxCostEl.textContent = isMaxOn
        ? `🔥 爆气中 ${Math.ceil(snap.maxModeTimer)}s`
        : (canMax ? '✨ 就绪 · Alt+4' : `${Math.round(snap.rage || 0)}/100 怒 · Alt+4`);
    }
    const maxBarEl = document.getElementById('max-burst-bar-fill');
    if (maxBarEl) {
      maxBarEl.style.width = isMaxOn
        ? `${Math.min(100, (snap.maxModeTimer / 12) * 100)}%`
        : `${Math.min(100, Math.round(snap.rage || 0))}%`;
    }
  }

  // Weapon Arsenal Dock (Dynamic Grid + Snowball Batch State)
  const alertCount = snap.weapons.filter(w => w.status === 'rusting' || w.status === 'sealed').length;
  const unlockedBatch = snap.unlockedBatchCount || 1;
  const totalBatches = snap.totalBatches || 1;
  const batchPrefix = totalBatches > 1 ? `📦 第 ${unlockedBatch}/${totalBatches} 批学习中 · ` : '';
  const summaryEl = document.getElementById('dock-alert-summary');
  if (summaryEl) {
    summaryEl.classList.toggle('has-alert', alertCount > 0);
    summaryEl.textContent = alertCount > 0
      ? `${batchPrefix}⚠️ 当前有 ${alertCount} 把武器待维护/解封！`
      : `${batchPrefix}✅ 全军武器状态良好`;
  }

  const dockEl = document.getElementById('weapon-dock');
  const totalW = Math.max(1, snap.totalWords || snap.weapons.length || 6);
  const dockCols = Math.min(10, totalW);
  const dockColsMd = dockCols <= 4 ? dockCols : (dockCols === 6 ? 3 : Math.min(5, dockCols));
  const dockColsSm = dockCols <= 4 ? 2 : (dockCols <= 6 ? 3 : 5);
  dockEl.style.setProperty('--dock-cols', String(dockCols));
  dockEl.style.setProperty('--dock-cols-md', String(dockColsMd));
  dockEl.style.setProperty('--dock-cols-sm', String(dockColsSm));

  const dockSig = `${snap.activeWeaponIdx}|${unlockedBatch}|${totalW}|${snap.dictationMode ? 1 : 0}|` + snap.weapons.map(w => `${w.status}:${w.star}:${Math.round(w.durability / 5)}:${w.batchIndex || 1}`).join(',');
  if (appState.lastDockSig !== dockSig) {
    appState.lastDockSig = dockSig;
    dockEl.innerHTML = snap.weapons.map(w => {
      const isSel = w.index === snap.activeWeaponIdx;
      const batchIdx = w.batchIndex || 1;
      const isFutureBatch = batchIdx > unlockedBatch && w.status === 'locked';
      const badge = isFutureBatch
        ? `<span class="dock-batch-tag">第${batchIdx}批</span>`
        : (w.status === 'locked' ? '🔒' : (w.status === 'rusting' ? '⚠️' : (w.status === 'sealed' ? '🔮' : '')));
      const label = snap.dictationMode
        ? (isFutureBatch ? `#${w.index + 1} 第${batchIdx}批` : (w.forgedCount > 0 && w.status === 'ready' && !isSel ? w.word : `#${w.index + 1} 听写`))
        : (isFutureBatch
          ? `#${w.index + 1} 第${batchIdx}批`
          : (w.status === 'locked' ? `#${w.index + 1} 待铸` : (w.status === 'rusting' || w.status === 'sealed' ? w.zh.slice(0, 4) : w.word)));
      const stars = '★'.repeat(w.star) + '☆'.repeat(3 - w.star);
      const tierCls = w.star >= 3 ? 'tier-3' : (w.star === 2 ? 'tier-2' : (w.star === 1 ? 'tier-1' : ''));
      const tierBadge = w.star >= 3
        ? '<span class="dock-tier-badge">传说</span>'
        : (w.star === 2 ? '<span class="dock-tier-badge">鎏金</span>' : '');
      const slotTitle = snap.dictationMode
        ? `听音武器 #${w.index + 1} · 点击切换并重播发音`
        : (isFutureBatch
          ? `第${batchIdx}批待解锁 · ${w.weaponName}（${w.zh}）· 点击可提前解锁`
          : `${w.weaponName}（${w.zh}）`);
      return `
        <button class="dock-slot ${w.status} ${tierCls} ${isFutureBatch ? 'future-batch' : ''} ${isSel ? 'selected' : ''}" data-widx="${w.index}" title="${escapeHtml(slotTitle)}">
          ${tierBadge}
          <span class="dock-badge">${badge}</span>
          ${renderWeaponSVG(w.weaponType, w.element, { size: 34, uid: `dock-${w.index}`, locked: w.status === 'locked', rusting: w.status === 'rusting' })}
          <span class="dock-word">${escapeHtml(label)}</span>
          <span class="dock-stars">${stars}</span>
          <div class="dock-dur"><div class="dock-dur-fill" style="width:${w.status === 'locked' ? 0 : Math.round(w.durability)}%"></div></div>
        </button>
      `;
    }).join('');

    dockEl.querySelectorAll('.dock-slot').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.widx);
        document.getElementById('spell-input').value = '';
        appState.lastTypedLen = 0;
        appState.touchKeyboard?.syncValue('');
        appState.engine?.selectWeapon(idx, true);
        focusSpellInputIfNative();
      });
    });
  }
}

// ==================== GRAMMAR SKILL MODAL ====================
function clearGrammarTimer() {
  if (appState.grammarTimerId) {
    clearInterval(appState.grammarTimerId);
    appState.grammarTimerId = null;
  }
}

function openGrammarModal({ skill, question, timeLimit }) {
  clearGrammarTimer();
  appState.grammarResolved = false;
  appState.grammarTimeLeft = Number(timeLimit) || skill.timeLimit;
  appState.orderSelectedIndices = [];

  const modal = document.getElementById('grammar-modal');
  modal.classList.remove('hidden');

  document.getElementById('gm-badge').textContent = `⚡ ${skill.badge}`;
  document.getElementById('gm-title').textContent = `${skill.name} · 语法吟唱`;
  document.getElementById('gm-point').textContent = question.point;
  document.getElementById('gm-timer').textContent = `${appState.grammarTimeLeft}s`;
  document.getElementById('gm-feedback').classList.add('hidden');

  const gmHintBtn = document.getElementById('btn-gm-hint');
  const gmHintBox = document.getElementById('gm-hint-box');
  const gmQuickHint = question.quickHint || resolveQuickHintForQuestion(question, appState.engine?.grammarTier || 'college');
  if (gmHintBox) {
    gmHintBox.innerHTML = `<strong>💡 公式口诀：</strong>${escapeHtml(gmQuickHint)}`;
    gmHintBox.classList.add('hidden');
  }
  if (gmHintBtn) {
    gmHintBtn.classList.remove('active');
    gmHintBtn.setAttribute('aria-expanded', 'false');
    gmHintBtn.textContent = '💡 看公式口诀';
    gmHintBtn.onclick = () => {
      if (!gmHintBox) return;
      const nowOpen = gmHintBox.classList.toggle('hidden') === false;
      gmHintBtn.classList.toggle('active', nowOpen);
      gmHintBtn.setAttribute('aria-expanded', nowOpen ? 'true' : 'false');
      gmHintBtn.textContent = nowOpen ? '💡 收起口诀' : '💡 看公式口诀';
    };
  }

  const optsEl = document.getElementById('gm-options');
  const orderEl = document.getElementById('gm-order-area');

  if (question.skillKind === 'order') {
    document.getElementById('gm-prompt').textContent = `请按正确英语语序拼接句子：「${question.zh}」`;
    optsEl.classList.add('hidden');
    orderEl.classList.remove('hidden');
    renderOrderBuilder(question);
  } else {
    document.getElementById('gm-prompt').textContent = question.prompt;
    orderEl.classList.add('hidden');
    optsEl.classList.remove('hidden');
    optsEl.innerHTML = question.options.map((opt, idx) => `
      <button class="gm-opt-btn" data-opt="${idx}">
        <span class="gm-opt-key">${idx + 1}</span>
        <span>${opt}</span>
      </button>
    `).join('');

    optsEl.querySelectorAll('.gm-opt-btn').forEach(btn => {
      btn.addEventListener('click', () => handleChoiceGrammarAnswer(Number(btn.dataset.opt), question));
    });
  }

  appState.grammarTimerId = setInterval(() => {
    if (appState.grammarResolved) return;
    appState.grammarTimeLeft -= 1;
    document.getElementById('gm-timer').textContent = `${Math.max(0, appState.grammarTimeLeft)}s`;
    if (appState.grammarTimeLeft <= 0) {
      finalizeGrammarModal(false, question, '施法超时！');
    }
  }, 1000);
}

function renderOrderBuilder(question) {
  const selEl = document.getElementById('gm-order-selected');
  const poolEl = document.getElementById('gm-order-pool');

  selEl.innerHTML = appState.orderSelectedIndices.length === 0
    ? '<span class="panel-hint">点击下方词块依次组成英文句子...</span>'
    : appState.orderSelectedIndices.map((poolIdx, pos) => `
        <button class="order-chip" data-pos="${pos}">${question.shuffled[poolIdx].text}</button>
      `).join('');

  selEl.querySelectorAll('.order-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      if (appState.grammarResolved) return;
      const pos = Number(btn.dataset.pos);
      appState.orderSelectedIndices.splice(pos, 1);
      renderOrderBuilder(question);
    });
  });

  poolEl.innerHTML = question.shuffled.map((item, idx) => {
    const used = appState.orderSelectedIndices.includes(idx);
    return `<button class="order-chip ${used ? 'used' : ''}" data-pidx="${idx}">${item.text}</button>`;
  }).join('');

  poolEl.querySelectorAll('.order-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      if (appState.grammarResolved) return;
      const idx = Number(btn.dataset.pidx);
      if (!appState.orderSelectedIndices.includes(idx)) {
        appState.orderSelectedIndices.push(idx);
        audio.playKeyOk(appState.orderSelectedIndices.length);
        renderOrderBuilder(question);
      }
    });
  });

  document.getElementById('btn-order-reset').onclick = () => {
    if (appState.grammarResolved) return;
    appState.orderSelectedIndices = [];
    renderOrderBuilder(question);
  };

  document.getElementById('btn-order-submit').onclick = () => {
    if (appState.grammarResolved) return;
    if (appState.orderSelectedIndices.length < question.shuffled.length) {
      audio.playKeyError();
      return;
    }
    const built = appState.orderSelectedIndices.map(i => question.shuffled[i].text).join(' ');
    const target = question.chunks.join(' ');
    finalizeGrammarModal(built === target, question, built);
  };
}

function handleChoiceGrammarAnswer(chosenIdx, question) {
  if (appState.grammarResolved) return;
  const isCorrect = chosenIdx === question.answer;
  document.querySelectorAll('#gm-options .gm-opt-btn').forEach((btn, idx) => {
    btn.disabled = true;
    if (idx === question.answer) btn.classList.add('correct');
    else if (idx === chosenIdx && !isCorrect) btn.classList.add('wrong');
  });
  finalizeGrammarModal(isCorrect, question, question.options[chosenIdx] || '');
}

function finalizeGrammarModal(isCorrect, question, summary) {
  if (appState.grammarResolved) return;
  appState.grammarResolved = true;
  clearGrammarTimer();

  appState.engine?.resolveGrammarSkill(isCorrect, summary);

  const fb = document.getElementById('gm-feedback');
  fb.classList.remove('hidden', 'fail');
  if (!isCorrect) fb.classList.add('fail');

  const correctSentence = question.skillKind === 'order'
    ? `标准句：${question.chunks.join(' ')}`
    : `正确答案：${question.options[question.answer]}`;

  document.getElementById('gm-feedback-title').textContent = isCorrect
    ? '⚡ 语法咏唱成功！奥义已瞬间释放！'
    : `❌ 吟唱偏差 — ${correctSentence}`;
  document.getElementById('gm-feedback-exp').textContent = `【${question.point}】${question.explanation}`;

  const closeAndResume = () => {
    document.getElementById('grammar-modal').classList.add('hidden');
    focusSpellInputIfNative();
  };
  document.getElementById('btn-gm-continue').onclick = closeAndResume;
}

// ==================== REPORT VIEW ====================
function showBattleReport(report, { restored = false } = {}) {
  clearDictationTimers();
  appState.lastReport = report;
  if (!restored) {
    recordBattleProgress(report);
    audio.playVictory();
  }
  document.getElementById('grammar-modal').classList.add('hidden');
  document.getElementById('pause-modal').classList.add('hidden');
  switchView('report');

  document.getElementById('report-grade').textContent = report.grade;
  const modeSpec = getModeSpec(report.mode);
  const plannedMins = Math.max(1, Math.round((modeSpec.durationSec || report.durationSec || 360) / 60));
  let headlineText;
  if (report.reason === 'boss_defeated') {
    headlineText = `🏆 凯旋封印！${report.totalWords} 个单词已深度掌握`;
  } else if (report.reason === 'early_complete') {
    headlineText = `📊 本局提前结课！已锻造 ${report.wordsForged}/${report.totalWords} 词，来看看记忆诊断`;
  } else {
    headlineText = `⏱️ ${plannedMins}分钟 · ${report.totalWords}词对战课圆满完成！来看看你的记忆战果`;
  }
  document.getElementById('report-headline').textContent = headlineText;
  document.getElementById('report-subline').textContent =
    `${report.textbookName} · ${report.unitName} · 用时 ${formatClock(report.durationSec)} · 锻造 ${report.wordsForged}/${report.totalWords} 把武器`;

  const hasGrammarRate = report.grammarRate !== null && report.grammarRate !== undefined
    && (report.grammarAttempts === undefined || report.grammarAttempts > 0);
  document.getElementById('rep-mastery').textContent = `${report.avgMastery}%`;
  document.getElementById('rep-accuracy').textContent = `${report.accuracy}%`;
  document.getElementById('rep-grammar').textContent = hasGrammarRate ? `${report.grammarRate}%` : '未触发';
  document.getElementById('rep-combo').textContent = String(report.maxCombo);
  document.getElementById('rep-score').textContent = String(report.score);

  // V4 Honor-of-Kings MVP Strip + 5-Axis Radar + Clarvy Poster & AI Coaching Card
  const mvpPill = document.getElementById('rep-mvp-pill');
  if (mvpPill) {
    mvpPill.textContent = `★ ${report.mvpScore || '12.5'} · ${report.mvpTitle || '词锋先锋'}`;
  }
  const heroPill = document.getElementById('rep-hero-pill');
  if (heroPill) {
    const hc = report.heroClass || HERO_CLASSES[appState.heroClass] || HERO_CLASSES.blade_master;
    heroPill.textContent = `${hc.icon} ${hc.name}（${hc.passiveName || hc.role}）`;
  }
  const syntaxChip = document.getElementById('rep-syntax-chip');
  if (syntaxChip) {
    const breakCnt = report.syntaxBreakCount || 0;
    syntaxChip.textContent = report.syntaxHonorBadge
      ? `⚡ 句法破壁 ${breakCnt} 次 · ${report.syntaxHonorBadge}`
      : `⚡ 句法破壁 ${breakCnt} 次`;
  }
  const counterChip = document.getElementById('rep-counter-chip');
  if (counterChip) counterChip.textContent = `⚡ 破招反杀 ${report.counterCount || 0} 次`;
  const maxChip = document.getElementById('rep-max-chip');
  if (maxChip) maxChip.textContent = `🔥 MAX 爆气 ${report.maxBurstCount || 0} 次`;

  // V12 Phase 2B Daily Challenge Official Result Card
  const dailyReportHost = document.getElementById('report-daily-card');
  const dailyMeta = report.dailyChallengeMeta || null;
  const dailyReportCallbacks = {
    onReplayDaily: (tbId) => launchDailyChallenge(tbId),
    onOpenDailyLeaderboard: (tbId, dk) => openDailyLeaderboard(tbId, dk),
    onCopyShareText: async (resObj) => {
      const summary = srsStore.getSummary?.() || {};
      const shareText = buildDailyShareText({
        dateKey: resObj?.meta?.dateKey,
        textbookName: resObj?.meta?.textbookName || report.textbookName,
        grade: report.grade,
        score: report.score,
        accuracy: report.accuracy,
        avgMastery: report.avgMastery,
        rank: resObj?.submission?.rank,
        totalEntries: resObj?.submission?.totalEntries,
        beatPercent: resObj?.submission?.beatPercent,
        streakDays: summary.streakDays,
        shieldCount: summary.shieldCount
      });
      const ok = await copyTextSafe(shareText);
      notifyToast(ok ? '📋 已复制每日同卷战绩战书！快发给好友一起同卷比拼吧！' : '复制失败，请稍后重试', ok ? 'success' : 'warn');
    }
  };

  if (dailyReportHost) {
    if (!dailyMeta) {
      appState.lastDailyResult = null;
      renderReportDailyCard(dailyReportHost, null);
    } else if (restored) {
      const restoredPayload = appState.lastDailyResult || {
        meta: dailyMeta,
        report,
        shieldReward: null,
        submitting: false,
        submission: null
      };
      renderReportDailyCard(dailyReportHost, restoredPayload, dailyReportCallbacks);
    } else {
      const shieldReward = typeof srsStore.awardDailyChallengeShield === 'function'
        ? srsStore.awardDailyChallengeShield({ dateKey: dailyMeta.dateKey, grade: report.grade })
        : null;
      if (shieldReward?.awarded) {
        notifyToast(`🛡️ 每日同卷达成 ${report.grade} 级，连胜护盾 +1！（${shieldReward.shieldCount}/${shieldReward.shieldMax}）`, 'success');
      }
      updateLocalCounters();

      const optimisticResult = {
        meta: dailyMeta,
        report,
        shieldReward,
        submitting: true,
        submission: null
      };
      appState.lastDailyResult = optimisticResult;
      renderReportDailyCard(dailyReportHost, optimisticResult, dailyReportCallbacks);

      const identity = getDailyParticipantIdentity();
      submitDailyResult({
        dateKey: dailyMeta.dateKey,
        textbookId: dailyMeta.textbookId,
        seed: dailyMeta.seed,
        wordsSignature: dailyMeta.wordsSignature,
        score: report.score,
        grade: report.grade,
        avgMastery: report.avgMastery,
        accuracy: report.accuracy,
        grammarRate: report.grammarRate,
        maxCombo: report.maxCombo,
        wordsForged: report.wordsForged,
        durationSec: report.durationSec,
        nickname: identity.nickname,
        avatar: identity.avatar,
        accountId: identity.accountId,
        displayAccount: identity.displayAccount
      })
        .then((submission) => {
          const finalResult = {
            meta: dailyMeta,
            report,
            shieldReward,
            submitting: false,
            submission
          };
          appState.lastDailyResult = finalResult;
          const cacheKey = `${dailyMeta.dateKey}:${dailyMeta.textbookId}`;
          delete appState.dailyTodayCache[cacheKey];

          if (appState.lastReport === report && appState.view === 'report') {
            renderReportDailyCard(dailyReportHost, finalResult, dailyReportCallbacks);
          }
          updateLocalCounters();
          cloudSyncManager.schedulePush('daily-complete');
        })
        .catch((err) => {
          console.warn('[LexiBlade] submitDailyResult failed:', err);
          const fallbackResult = {
            meta: dailyMeta,
            report,
            shieldReward,
            submitting: false,
            submission: { ok: true, offline: true, isNewBest: false, rank: null, totalEntries: null, beatPercent: null }
          };
          appState.lastDailyResult = fallbackResult;
          if (appState.lastReport === report && appState.view === 'report') {
            renderReportDailyCard(dailyReportHost, fallbackResult, dailyReportCallbacks);
          }
          cloudSyncManager.schedulePush('daily-complete');
        });
    }
  }

  // V6 Campaign Stage Progression Result Card
  const campCardHost = document.getElementById('report-campaign-card');
  if (campCardHost) {
    renderReportCampaignCard(campCardHost, appState.lastCampaignDelta, {
      onNextStage: ({ textbookId, unitId, volumeId }) => launchCampaignStage({ textbookId, unitId, volumeId }),
      onReplayStage: ({ textbookId, unitId, volumeId }) => launchCampaignStage({ textbookId, unitId, volumeId }),
      onOpenMap: (tbId, unitId, volumeId) => openCampaignMap(tbId, unitId, volumeId)
    });
  }

  // V5 Dictation Mode Badge + Cross-Day SRS Schedule Delta Card
  const dictBadgeHost = document.getElementById('report-dictation-badge');
  if (dictBadgeHost) {
    dictBadgeHost.innerHTML = renderDictationReportBadge(report);
  }
  const srsDeltaHost = document.getElementById('report-srs-delta');
  if (srsDeltaHost) {
    renderReportSrsDelta(srsDeltaHost, appState.lastSrsDeltas, {
      store: srsStore,
      onOpenSrsView: () => switchView('review')
    });
  }

  // V9 Post-Battle Real-World Scenario Recommendation Card
  const reportScenarioHost = document.getElementById('report-scenario-card');
  if (reportScenarioHost) {
    renderReportScenarioCard(reportScenarioHost, {
      textbookId: report.textbookId,
      unitName: report.unitName,
      words: report.weapons,
      onOpenScenario: (scenarioId) => openScenarioById(scenarioId),
      onOpenAll: () => switchView('scenarios')
    });
  }

  const radarHost = document.getElementById('report-radar-svg');
  if (radarHost) radarHost.innerHTML = renderRadarSVG(report.radar || {});

  const clarvyReportHost = document.getElementById('report-clarvy-card');
  if (clarvyReportHost) clarvyReportHost.innerHTML = renderReportClarvyCardHTML(report);

  const matrix = document.getElementById('report-word-matrix');
  matrix.innerHTML = report.weapons.map((w, i) => {
    const stars = '★'.repeat(w.star) + '☆'.repeat(3 - w.star);
    const wrongHtml = w.wrongInputs.length > 0
      ? `<div class="rep-wrong">曾误拼：${w.wrongInputs.join(', ')}</div>`
      : '';
    return `
      <div class="rep-word-card">
        ${renderWeaponSVG(w.weaponType, w.element, { size: 44, uid: `rep-${i}` })}
        <div class="rep-word-body">
          <div class="rep-word-top">
            <strong>${w.word} <span class="phonetic">${w.phonetic}</span></strong>
            <span class="rep-stars">${stars}</span>
          </div>
          <div class="rep-zh">${w.pos} ${w.zh} · <span class="weapon-title-tag">${w.weaponName}</span></div>
          <div class="rep-meta-row">
            <span>记忆掌握度：<strong>${w.masteryScore}%</strong></span>
            <span>提取 ${w.forgedCount + w.reviewCount} 次 (盲拼 ${w.blindSuccessCount})</span>
            <button class="btn-speak btn-sm rep-speak" data-word="${w.word}">🔊</button>
          </div>
          <div class="bar-track thin"><div class="bar-fill hp" style="width:${w.masteryScore}%"></div></div>
          ${wrongHtml}
        </div>
      </div>
    `;
  }).join('');

  matrix.querySelectorAll('.rep-speak').forEach(btn => {
    btn.addEventListener('click', () => audio.speak(btn.dataset.word));
  });

  const gramList = document.getElementById('report-grammar-list');
  const reportTier = report.grammarTier || getGrammarTierForTextbook(report.textbookId);
  if (report.grammarHistory.length === 0) {
    const tipText = report.grammarEngagementTip || '本局未触发句法破壁或语法奥义，下局记得按 1–4 破防结界或攒满 SP 释放大招练语法！';
    gramList.innerHTML = `
      <div class="v9-report-grammar-tip">
        <span>${escapeHtml(tipText)}</span>
        <button type="button" class="v11-rep-gram-btn" data-v11-open-dojo="topics">前往语法道场预习公式 →</button>
      </div>
    `;
  } else {
    const wrongCount = report.grammarHistory.filter(g => !g.isCorrect).length;
    const wrongBannerHtml = wrongCount > 0
      ? `
        <div class="v11-report-grammar-alert">
          <span>本局有 <strong>${wrongCount}</strong> 道语法错题已自动收进语法道场错题本</span>
          <button type="button" class="v11-report-alert-btn" data-v11-open-dojo="mistakes">立即去清零 →</button>
        </div>
      `
      : '';
    const itemsHtml = report.grammarHistory.map(g => {
      const topic = resolveTopicForQuestion(g.question || g, g.tier || reportTier);
      const topicBtnHtml = topic
        ? `<button type="button" class="v11-rep-gram-btn" data-v11-dojo-topic="${escapeHtml(topic.id)}">去道场精讲 →</button>`
        : '';
      return `
        <div class="rep-gram-item ${g.isCorrect ? '' : 'wrong'}">
          <div class="rep-gram-head">
            <strong>${g.isCorrect ? '✅' : '❌'} [${escapeHtml(g.skillName)}] ${escapeHtml(g.point)}</strong>
            ${topicBtnHtml}
          </div>
          <p>${escapeHtml(g.explanation)}</p>
        </div>
      `;
    }).join('');
    gramList.innerHTML = `${wrongBannerHtml}${itemsHtml}`;
  }

  gramList.querySelectorAll('[data-v11-open-dojo]').forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-v11-open-dojo') || 'topics';
      switchView('grammar', { tab });
    });
  });
  gramList.querySelectorAll('[data-v11-dojo-topic]').forEach(btn => {
    btn.addEventListener('click', () => {
      const topicId = btn.getAttribute('data-v11-dojo-topic');
      if (topicId) switchView('grammar', { topicId, tab: 'learn' });
    });
  });

  const nickInput = document.getElementById('submit-nickname');
  const acct = socialStore.getAccount();
  nickInput.value = acct?.nickname || localStorage.getItem(STORAGE_NICK) || '';
  document.getElementById('submit-score-msg').textContent = '';
  document.getElementById('btn-submit-score').disabled = false;
  document.getElementById('btn-submit-score').textContent = '上传战绩';

  if (!restored) {
    autoSubmitLeaderboard(report);
  }

  // Update bound platform account progress (skip on OAuth snapshot restore to avoid double-counting)
  if (!restored) {
    socialStore.updateLocalStats({
      masteredCount: getMasteredSet().size,
      battlesDelta: 1,
      streakDays: Math.max(0, Number(srsStore.getSummary?.()?.streakDays ?? srsStore.getOverview?.()?.streakDays ?? 0))
    });
    cloudSyncManager.schedulePush('battle_report');
  }

  // Co-op Squad check-in & comparative report card
  const teamReportEl = document.getElementById('report-team-card');
  if (appState.activeTeam && !restored) {
    const squad = appState.activeTeam;
    socialStore.broadcastRaidAction(squad.id, {
      type: 'finish',
      forged: report.wordsForged,
      mastery: report.avgMastery,
      combo: report.maxCombo,
      damage: 0,
      label: `结课评级 ${report.grade}`
    });
    const mergedRaid = buildMergedRaidState(squad, report);
    socialStore.recordTeamBattleResult(squad.id, report).then(() => {
      const latestTeam = socialStore.getTeams().find(t => t.id === squad.id) || squad;
      renderTeamReportCard(teamReportEl, {
        report,
        team: latestTeam,
        raidState: mergedRaid,
        onRematchTeamWeak: (sharedWeak) => {
          const weakWords = (sharedWeak || []).length >= 4
            ? sharedWeak.slice(0, 10).map((w, i) => autoForgeWeapon(w, i))
            : report.weapons;
          startBattleWithDeck({
            textbookId: report.textbookId,
            textbookName: report.textbookName,
            unitName: `${latestTeam.name} · 薄弱词复仇局`,
            words: weakWords,
            modeOverride: weakWords.length <= 4 ? 'quick' : (weakWords.length <= 6 ? 'focus' : 'standard'),
            team: latestTeam
          });
        }
      });
    });
  } else if (teamReportEl) {
    teamReportEl.innerHTML = '';
    teamReportEl.classList.add('hidden');
  }
}

function exportReportMarkdown() {
  const r = appState.lastReport;
  if (!r) return;
  const lines = [
    `# 词锋对决 · 单词记忆复习卡`,
    `- 教材单元：${r.textbookName} · ${r.unitName}`,
    `- 课程评级：${r.grade} | 平均掌握度：${r.avgMastery}% | 拼写准确率：${r.accuracy}% | 战分：${r.score}`,
    ``,
    `## 本局核心单词表`,
    `| 单词 | 音标 | 词性 | 中文释义 | 武器名 | 掌握度 | 助记与例句 |`,
    `|---|---|---|---|---|---|---|`,
    ...r.weapons.map(w => `| **${w.word}** | ${w.phonetic} | ${w.pos} | ${w.zh} | ${w.weaponName} | ${w.masteryScore}% | ${w.tip} / *${w.example}* |`),
    ``,
    `## 语法奥义复盘`,
    ...(r.grammarHistory.length
      ? r.grammarHistory.map((g, i) => `${i + 1}. ${g.isCorrect ? '✅' : '❌'} **${g.point}**：${g.explanation}`)
      : ['本局未触发语法技能题。']),
    ``,
    `---`,
    `✨ 本复习卡由 **词锋对决 LexiBlade**（${CLARVY_BRAND.siteUrl}）生成 · 由 **${CLARVY_BRAND.name}**（${CLARVY_BRAND.url}）一站式 AI 工作台构建发布`
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `LexiBlade-${r.textbookId}-review-cards.md`;
  a.click();
  URL.revokeObjectURL(url);
}

// ==================== MISTAKES VAULT (V10 Studio) ====================
function removeMistakeKeyFromMap(mistakes, wordKey) {
  if (!mistakes || typeof mistakes !== 'object') return null;
  const rawKey = String(wordKey || '').trim();
  if (!rawKey) return null;
  const lowerKey = rawKey.toLowerCase();

  let removed = null;
  if (Object.prototype.hasOwnProperty.call(mistakes, rawKey)) {
    removed = mistakes[rawKey];
    delete mistakes[rawKey];
  }
  if (Object.prototype.hasOwnProperty.call(mistakes, lowerKey)) {
    if (!removed) removed = mistakes[lowerKey];
    delete mistakes[lowerKey];
  }
  for (const k of Object.keys(mistakes)) {
    const item = mistakes[k];
    const itemWordLower = String(item?.word || '').trim().toLowerCase();
    if (k.toLowerCase() === lowerKey || (itemWordLower && itemWordLower === lowerKey)) {
      if (!removed) removed = item;
      delete mistakes[k];
    }
  }
  return removed;
}

function startMistakesRevengeBattle() {
  const rawMistakes = Object.values(getMistakesMap()).sort((a, b) => (b.wrongCount || 0) - (a.wrongCount || 0));

  if (rawMistakes.length === 0) {
    const tipMsg = '错词熔炉目前空空如也！先去备战大厅完成一局对决，薄弱词会自动沉淀到这里。';
    renderMistakesView({ noticeMessage: tipMsg, noticeTone: 'info', preserveClearArmed: true });
    notifyToast(tipMsg, 'info');
    return;
  }

  if (rawMistakes.length < 4) {
    // Auto-supplement with unmastered words from current selected unit (and textbook fallback) to 4 or 6 words
    const targetSize = appState.mode === 'quick' ? 4 : 6;
    const tb = getSelectedTextbook();
    const unit = getSelectedUnit();
    const mastered = getMasteredSet();
    const seen = new Set(rawMistakes.map(w => String(w.word || '').toLowerCase()));
    const candidates = [];

    const pushCandidates = (wordList) => {
      const unmastered = wordList.filter(w => !seen.has(w.word.toLowerCase()) && !mastered.has(w.word));
      const others = wordList.filter(w => !seen.has(w.word.toLowerCase()) && mastered.has(w.word));
      [...unmastered, ...others].forEach(w => {
        const key = w.word.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          candidates.push(w);
        }
      });
    };

    pushCandidates(unit.words || []);
    if (rawMistakes.length + candidates.length < targetSize) {
      tb.units.forEach(u => {
        if (u.id !== unit.id) pushCandidates(u.words || []);
      });
    }

    const needed = Math.max(0, targetSize - rawMistakes.length);
    const supplement = candidates.slice(0, needed);
    const combined = applyAiEnrichmentsToWords([...rawMistakes, ...supplement].map((w, i) => autoForgeWeapon(w, i)));
    const mixMsg = `已将 ${rawMistakes.length} 个错词与「${unit.name}」的 ${supplement.length} 个词组合成 ${combined.length} 词「错词混合复仇局」！`;
    const noticeEl = document.getElementById('mistakes-notice');
    if (noticeEl) {
      noticeEl.textContent = mixMsg;
      noticeEl.className = 'mistakes-notice v10-mis-notice is-success';
    }
    notifyToast(mixMsg, 'success');

    startBattleWithDeck({
      textbookId: tb.id,
      textbookName: '错词熔炉 · 混合特训',
      unitName: `错词混合复仇局 (${rawMistakes.length}错词+${supplement.length}单元词)`,
      words: combined,
      modeOverride: combined.length <= 4 ? 'quick' : 'focus'
    });
    return;
  }

  const list = applyAiEnrichmentsToWords(rawMistakes.slice(0, 10).map((w, i) => autoForgeWeapon(w, i)));
  startBattleWithDeck({
    textbookId: 'custom',
    textbookName: '错词熔炉',
    unitName: '顽固词复仇特训',
    words: list,
    modeOverride: list.length <= 4 ? 'quick' : (list.length <= 6 ? 'focus' : 'standard')
  });
}

function findCatalogWordMeta(wordStr) {
  const key = String(wordStr || '').trim().toLowerCase();
  if (!key) return null;
  const mistakes = getMistakesMap();
  for (const m of Object.values(mistakes)) {
    if (String(m?.word || '').trim().toLowerCase() === key) return m;
  }
  if (Array.isArray(appState.lastReport?.weapons)) {
    const repHit = appState.lastReport.weapons.find(
      (w) => String(w?.word || '').trim().toLowerCase() === key
    );
    if (repHit) return repHit;
  }
  for (const tb of TEXTBOOKS) {
    for (const u of (tb.units || [])) {
      const hit = (u.words || []).find((w) => String(w?.word || '').trim().toLowerCase() === key);
      if (hit) return hit;
    }
  }
  return null;
}

function supplementWordsToMinimum(primaryWords, targetSize = 6) {
  const base = Array.isArray(primaryWords) ? [...primaryWords] : [];
  const seen = new Set(base.map((w) => String(w?.word || '').trim().toLowerCase()).filter(Boolean));
  if (base.length >= 4) {
    return { words: base, addedCount: 0, unitName: '' };
  }

  const desired = Math.max(4, targetSize);
  const candidates = [];

  const allMistakes = Object.values(getMistakesMap()).sort((a, b) => (b.wrongCount || 0) - (a.wrongCount || 0));
  for (const m of allMistakes) {
    const key = String(m?.word || '').trim().toLowerCase();
    if (key && !seen.has(key)) {
      seen.add(key);
      candidates.push(m);
    }
    if (base.length + candidates.length >= desired) break;
  }

  const tb = getSelectedTextbook();
  const unit = getSelectedUnit();
  const mastered = getMasteredSet();
  const pushCandidates = (wordList) => {
    const unmastered = wordList.filter((w) => !seen.has(String(w.word || '').toLowerCase()) && !mastered.has(w.word));
    const others = wordList.filter((w) => !seen.has(String(w.word || '').toLowerCase()) && mastered.has(w.word));
    [...unmastered, ...others].forEach((w) => {
      const key = String(w.word || '').toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        candidates.push(w);
      }
    });
  };

  if (base.length + candidates.length < desired) {
    pushCandidates(unit?.words || []);
  }
  if (base.length + candidates.length < desired) {
    (tb?.units || []).forEach((u) => {
      if (u.id !== unit?.id) pushCandidates(u.words || []);
    });
  }

  const needed = Math.max(0, desired - base.length);
  const supplement = candidates.slice(0, needed);
  return {
    words: [...base, ...supplement],
    addedCount: supplement.length,
    unitName: unit?.name || ''
  };
}

function extractReportWordsForAi(report) {
  const weapons = Array.isArray(report?.weapons) ? report.weapons : [];
  if (weapons.length === 0) return [];
  const weak = weapons.filter((w) => w.masteryScore < 85 || w.mistakeCount > 0);
  const picked = (weak.length > 0 ? weak : weapons).slice(0, 8);
  return picked.map((w) => ({
    word: w.word,
    zh: w.zh || '',
    pos: w.pos || '',
    phonetic: w.phonetic || '',
    wrongCount: w.mistakeCount || 0,
    lastWrong: Array.isArray(w.wrongInputs) && w.wrongInputs.length > 0
      ? w.wrongInputs[w.wrongInputs.length - 1]
      : '',
    tip: w.tip || '',
    example: w.example || '',
    exampleZh: w.exampleZh || ''
  }));
}

function launchAiRevengeBattle(items) {
  const list = Array.isArray(items) ? items : [];
  applyMistakesAiEnrichment(list);

  const hydrated = [];
  const seen = new Set();
  list.forEach((item) => {
    const rawWord = String(item?.word || '').trim();
    const key = rawWord.toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    const meta = findCatalogWordMeta(rawWord) || {};
    hydrated.push({
      ...meta,
      word: rawWord,
      zh: item?.zh || meta.zh || '核心词汇',
      pos: item?.pos || meta.pos || 'n./v.',
      phonetic: item?.phonetic || meta.phonetic || '',
      tip: item?.tip || meta.tip || '',
      example: item?.example || meta.example || '',
      exampleZh: item?.exampleZh || meta.exampleZh || '',
      rootCause: item?.rootCause || meta.rootCause || '',
      aiEnriched: true
    });
  });

  if (hydrated.length === 0) {
    startMistakesRevengeBattle();
    return;
  }

  const targetSize = appState.mode === 'quick' ? 4 : 6;
  const { words: padded, addedCount, unitName } = supplementWordsToMinimum(hydrated, targetSize);
  const forged = applyAiEnrichmentsToWords(padded.slice(0, 10).map((w, i) => autoForgeWeapon(w, i)));

  if (forged.length < 4) {
    notifyToast('至少需要 4 个有效单词才能开启 AI 复仇局！', 'warn');
    return;
  }

  window.dispatchEvent(new CustomEvent('lexiblade:close-drawers'));
  if (addedCount > 0) {
    notifyToast(`⚔️ 已将 ${hydrated.length} 个 AI 锻造词与「${unitName || '当前单元'}」${addedCount} 词组成复仇局！`, 'success');
  } else {
    notifyToast(`⚔️ 已载入 ${forged.length} 个 AI 助记弹药，立即开启复仇对决！`, 'success');
  }

  startBattleWithDeck({
    textbookId: 'custom',
    textbookName: '从简 AI · 错词复仇',
    unitName: addedCount > 0 ? `AI 助记混合复仇 (${hydrated.length}+${addedCount}词)` : `AI 助记复仇局 (${forged.length}词)`,
    words: forged,
    modeOverride: forged.length <= 4 ? 'quick' : (forged.length <= 6 ? 'focus' : 'standard')
  });
}

function normalizeAiDeckWords(words) {
  if (!Array.isArray(words)) return [];
  const seen = new Set();
  const out = [];
  words.forEach((w) => {
    const rawWord = String(w?.word || '').trim();
    const key = rawWord.toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push({
      word: rawWord,
      zh: String(w?.zh || '').trim() || '核心词汇',
      pos: String(w?.pos || '').trim() || 'n./v.',
      phonetic: String(w?.phonetic || '').trim(),
      tip: String(w?.tip || '').trim(),
      example: String(w?.example || '').trim(),
      exampleZh: String(w?.exampleZh || '').trim()
    });
  });
  return out;
}

function fillCustomDeckFromAi({ title, words } = {}) {
  const normalized = normalizeAiDeckWords(words);
  if (normalized.length === 0) {
    notifyToast('暂无可填入的有效词条，请先生成词单。', 'warn');
    return;
  }
  applyMistakesAiEnrichment(normalized);

  const titleEl = document.getElementById('custom-title');
  const inputEl = document.getElementById('custom-words-input');
  const msgEl = document.getElementById('custom-msg');
  if (titleEl && title) titleEl.value = String(title).trim().slice(0, 32);
  if (inputEl) {
    inputEl.value = normalized.map((w) => (w.zh ? `${w.word} - ${w.zh}` : w.word)).join('\n');
  }
  window.dispatchEvent(new CustomEvent('lexiblade:close-drawers'));
  switchView('custom');
  if (msgEl) {
    msgEl.textContent = `✦ 已填入从简 AI 生成的 ${normalized.length} 词（含避坑口诀与真例句），可直接点击开战或保存！`;
  }
}

function launchCustomAiDeck({ title, words } = {}) {
  const normalized = normalizeAiDeckWords(words);
  if (normalized.length < 4) {
    notifyToast('AI 词单至少需要 4 个有效单词才能开战！', 'warn');
    return;
  }
  applyMistakesAiEnrichment(normalized);
  const forged = applyAiEnrichmentsToWords(normalized.slice(0, 12).map((w, i) => autoForgeWeapon(w, i)));
  window.dispatchEvent(new CustomEvent('lexiblade:close-drawers'));
  startBattleWithDeck({
    textbookId: 'custom',
    textbookName: '从简 AI 词单',
    unitName: String(title || 'AI 定制武器词单').trim().slice(0, 36),
    words: forged,
    modeOverride: forged.length <= 4 ? 'quick' : (forged.length <= 6 ? 'focus' : 'standard')
  });
}

async function saveCustomAiDeck({ title, words } = {}) {
  const normalized = normalizeAiDeckWords(words);
  if (normalized.length < 4) {
    notifyToast('保存词单至少需要 4 个有效单词！', 'warn');
    return;
  }
  applyMistakesAiEnrichment(normalized);

  const deckTitle = String(title || '从简 AI 定制词单').trim().slice(0, 32);
  const acct = socialStore.getAccount();
  const oauth = getAuthState();
  const author = acct?.nickname || oauth?.user?.displayName || '从简 AI 助教';
  const deckPayload = {
    id: 'ai-deck-' + Date.now(),
    title: deckTitle,
    author,
    playCount: 1,
    words: normalized.map((w) => ({ word: w.word, zh: w.zh }))
  };

  await socialStore.saveCustomDeck(deckPayload);

  // Also ensure STORAGE_CUSTOM_DECKS persists cleanly even if socialStore legacy list wasn't initialized
  const existingDecks = loadJSON(STORAGE_CUSTOM_DECKS, []);
  if (Array.isArray(existingDecks) && !existingDecks.some((d) => d && d.id === deckPayload.id)) {
    existingDecks.unshift({ ...deckPayload, createdAt: Date.now() });
    saveJSON(STORAGE_CUSTOM_DECKS, existingDecks.slice(0, 30));
  }

  cloudSyncManager.schedulePush('custom_deck_ai');
  fetchCommunityDecks();
}

function handleClearMistakesClick(btnEl) {
  const prevMistakes = getMistakesMap();
  const mistakesCount = Object.keys(prevMistakes).length;
  if (mistakesCount === 0) {
    notifyToast('错词本已经是空的啦！', 'info');
    return;
  }

  const btn = btnEl || document.getElementById('btn-clear-mistakes');
  if (!appState.clearMistakesArmed) {
    appState.clearMistakesArmed = true;
    if (btn) {
      btn.textContent = '再次点击确认清空';
      btn.classList.add('btn-danger-confirm');
    }
    if (appState.clearMistakesTimerId) clearTimeout(appState.clearMistakesTimerId);
    appState.clearMistakesTimerId = setTimeout(() => {
      resetClearMistakesConfirm();
    }, 3000);
    return;
  }

  resetClearMistakesConfirm();
  Object.values(prevMistakes).forEach((entry) => {
    if (entry?.word) cloudSyncManager.recordMistakeCleared(entry.word);
  });
  saveJSON(STORAGE_MISTAKES, {});
  cloudSyncManager.schedulePush('mistakes_cleared_all');
  updateLocalCounters();
  renderMistakesView();
  notifyToast('本地错词本已清空', 'success');
}

function renderMistakesView(opts = {}) {
  const {
    noticeMessage = '',
    noticeTone = 'info',
    preserveClearArmed = false
  } = opts || {};

  if (!preserveClearArmed) {
    resetClearMistakesConfirm();
  }

  const root = document.getElementById('mistakes-view-root');
  if (!root) return;
  updateLocalCounters();

  let grammarMistakeCount = 0;
  try {
    const gMistakes = grammarStore?.getMistakes?.();
    grammarMistakeCount = Array.isArray(gMistakes) ? gMistakes.length : 0;
  } catch {
    grammarMistakeCount = 0;
  }

  renderMistakesVault(root, {
    mistakes: getMistakesMap(),
    grammarMistakeCount,
    noticeMessage,
    noticeTone,
    clearArmed: Boolean(appState.clearMistakesArmed),
    onStartRevengeBattle: () => startMistakesRevengeBattle(),
    onClearAll: (btnEl) => handleClearMistakesClick(btnEl),
    onRemoveWord: (wordKey) => {
      const mistakes = getMistakesMap();
      const removed = removeMistakeKeyFromMap(mistakes, wordKey);
      if (!removed) return;
      saveJSON(STORAGE_MISTAKES, mistakes);
      if (removed.word) cloudSyncManager.recordMistakeCleared(removed.word);
      cloudSyncManager.schedulePush('mistake_removed');
      updateLocalCounters();
      renderMistakesView({ preserveClearArmed: true });
      notifyToast(`已将「${removed.word}」标记掌握并移出错词本`, 'success');
    },
    onDrillWordCleared: (wordKey) => {
      const mistakes = getMistakesMap();
      const removed = removeMistakeKeyFromMap(mistakes, wordKey);
      if (!removed) return;
      const mastered = getMasteredSet();
      if (removed.word) {
        mastered.add(removed.word);
        cloudSyncManager.recordMistakeCleared(removed.word);
      }
      saveJSON(STORAGE_MISTAKES, mistakes);
      saveJSON(STORAGE_MASTERED, Array.from(mastered));
      cloudSyncManager.schedulePush('mistake_cleared');
      updateLocalCounters();
      renderMistakesView({ preserveClearArmed: true });
      notifyToast(`速测清零「${removed.word}」，已移出错词本并记入掌握`, 'success');
    },
    onSpeak: (word) => audio.speak(word),
    onOpenGrammarMistakes: () => switchView('grammar', { tab: 'mistakes' }),
    onOpenLobby: () => switchView('lobby'),
    onOpenReview: () => switchView('review'),
    onAiCoachMistakes: (items) => {
      const list = Array.isArray(items) && items.length > 0
        ? items
        : Object.values(getMistakesMap()).sort((a, b) => (b.wrongCount || 0) - (a.wrongCount || 0));
      openClarvyAiDrawer({
        tab: 'mistakes',
        source: 'mistakes_vault',
        sourceLabel: '错词熔炉高危词',
        words: list.slice(0, 8),
        textbookName: '错词熔炉',
        unitName: '顽固词微故事精讲'
      });
    },
    onAiCoachWord: (item) => {
      if (!item || !item.word) return;
      openClarvyAiDrawer({
        tab: 'mistakes',
        source: 'mistakes_card',
        sourceLabel: `单卡诊断 · ${item.word}`,
        words: [item],
        textbookName: '错词熔炉',
        unitName: item.word
      });
    },
    onAskAiWord: (item) => {
      if (!item || !item.word) return;
      openClarvyAiDrawer({
        tab: 'chat',
        source: 'mistake_card',
        context: collectLiveLearningContext({
          activeWord: {
            word: item.word,
            zh: item.zh || '',
            phonetic: item.phonetic || '',
            pos: item.pos || '',
            example: item.example || '',
            exampleZh: item.exampleZh || '',
            lastWrong: item.lastWrong || '',
            wrongCount: item.wrongCount || 1
          }
        })
      });
    }
  });
}

// ==================== LEADERBOARD & SAVED DECKS (SocialStore Synced + Seed Showcase) ====================
function buildLeaderboardEntry(r, nick) {
  const acct = socialStore.getAccount();
  return {
    id: 'lb-' + Date.now(),
    account_id: acct?.accountId || '',
    platform_account: acct?.platformAccount || '',
    display_account: acct?.displayAccount || '',
    avatar: acct?.avatar || '⚔️',
    team_id: appState.activeTeam?.id || '',
    team_name: appState.activeTeam?.name || '',
    nickname: nick,
    textbook_id: r.textbookId,
    textbook_name: r.textbookName,
    unit_name: r.unitName,
    mode: r.mode,
    grade: r.grade,
    score: r.score,
    mastery_avg: r.avgMastery,
    accuracy: r.accuracy,
    grammar_rate: r.grammarRate,
    max_combo: r.maxCombo,
    words_forged: r.wordsForged,
    duration_sec: r.durationSec,
    isSelf: true
  };
}

async function autoSubmitLeaderboard(report) {
  if (!report || report._lbAutoSubmitted) return;
  report._lbAutoSubmitted = true;
  const acct = socialStore.getAccount();
  const nick = (localStorage.getItem(STORAGE_NICK) || '').trim() || acct?.nickname || '匿名词匠';
  try {
    await socialStore.submitLeaderboardEntry(buildLeaderboardEntry(report, nick));
    const btn = document.getElementById('btn-submit-score');
    const msg = document.getElementById('submit-score-msg');
    if (btn) btn.textContent = '改名后重传';
    if (msg) msg.textContent = `✅ 本局已自动上榜（${nick}）。想换名字，改完昵称再点上面的按钮重传一次。`;
  } catch (err) {
    console.warn('[LexiBlade] autoSubmitLeaderboard failed:', err);
    report._lbAutoSubmitted = false;
  }
}

async function submitScoreToServer() {
  const r = appState.lastReport;
  if (!r) return;
  const acct = socialStore.getAccount();
  const nick = (document.getElementById('submit-nickname').value || '').trim() || acct?.nickname || '匿名词匠';
  localStorage.setItem(STORAGE_NICK, nick);
  const btn = document.getElementById('btn-submit-score');
  const msg = document.getElementById('submit-score-msg');
  btn.disabled = true;

  await socialStore.submitLeaderboardEntry(buildLeaderboardEntry(r, nick));

  msg.textContent = `✅ 战绩已成功刻录！「${nick}」现已登上${acct ? '平台与' : ''}教材战榜！`;
  btn.textContent = '已上榜 ✓';
}

async function fetchLeaderboard() {
  const tbSelect = document.getElementById('lb-filter-tb');
  const dateSelect = document.getElementById('lb-filter-date');
  const bannerEl = document.getElementById('lb-daily-banner');
  const scope = appState.lbScope || 'all';
  const tbody = document.getElementById('lb-tbody');
  const isDaily = scope === 'daily';

  if (dateSelect) dateSelect.classList.toggle('hidden', !isDaily);
  updateLeaderboardTableHeaders(isDaily);

  if (isDaily) {
    if (dateSelect && dateSelect.options.length === 0) {
      populateDailyDateFilter(appState.dailyLbDateKey || getShanghaiDateKey());
    }
    let tbId = tbSelect?.value || '';
    if (!DAILY_TEXTBOOKS.some((t) => t.id === tbId)) {
      tbId = resolveValidDailyTextbookId(appState.dailyTextbookId || appState.selectedTextbookId);
      if (tbSelect) tbSelect.value = tbId;
    }
    appState.dailyTextbookId = tbId;
    const dateKey = dateSelect?.value || appState.dailyLbDateKey || getShanghaiDateKey();
    appState.dailyLbDateKey = dateKey;
    const tbMeta = getDailyTextbookMeta(tbId) || TEXTBOOKS.find((t) => t.id === tbId);
    const textbookName = tbMeta?.name || tbId;

    const reqSeq = (appState.dailyLbRequestSeq || 0) + 1;
    appState.dailyLbRequestSeq = reqSeq;

    document.getElementById('lb-global-stats').textContent =
      `每日全站同卷日榜 · ${dateKey} · ${textbookName} · 同步中…`;
    renderDailyLeaderboardRows(tbody, { loading: true });

    const identity = getDailyParticipantIdentity();
    const res = await fetchDailyLeaderboard({
      textbookId: tbId,
      dateKey,
      limit: 50,
      accountId: identity.accountId
    });

    if (appState.lbScope !== 'daily' || appState.dailyLbRequestSeq !== reqSeq) {
      return;
    }

    const totalEntries = Math.max(0, Number(res?.totalEntries ?? res?.items?.length ?? 0));
    document.getElementById('lb-global-stats').textContent = res?.offline
      ? `每日同卷日榜（离线本地视图） · ${dateKey} · ${textbookName}`
      : `每日同卷日榜 · ${dateKey} · ${textbookName} · 共 ${totalEntries} 位词匠参战`;

    renderDailyLeaderboardBanner(
      bannerEl,
      {
        ...res,
        dateKey: res?.dateKey || dateKey,
        textbookId: tbId,
        textbookName
      },
      {
        onLaunchDaily: (targetTbId) => launchDailyChallenge(targetTbId)
      }
    );

    renderDailyLeaderboardRows(tbody, {
      ...res,
      dateKey: res?.dateKey || dateKey,
      loading: false
    });
    return;
  }

  if (bannerEl) {
    bannerEl.innerHTML = '';
    bannerEl.classList.add('hidden');
  }

  const filter = tbSelect?.value || 'all';
  const { items, stats } = socialStore.getLeaderboard(filter, scope);

  const scopeLabel = scope === 'friends' ? '好友战榜' : (scope === 'teams' ? '小队战榜' : '全站战榜');
  document.getElementById('lb-global-stats').textContent =
    `${scopeLabel} · 共收录 ${stats.totalMatches} 场战绩 · 累计锻造 ${stats.totalWords} 把单词武器 · 平均记忆掌握度 ${stats.avgMastery}%`;

  if (items.length === 0) {
    const emptyMsg = scope === 'friends'
      ? '好友榜暂无战绩！快去「👥 好友组队」绑定从简平台账号并添加好友吧！'
      : (scope === 'teams'
          ? '小队榜暂无战绩！先在「👥 好友组队」创建或加入学习小队并完成一局对决吧！'
          : '该教材榜单还空着 —— 打完一局，你就是榜首。');
    tbody.innerHTML = `<tr><td colspan="8" class="empty-hint">${emptyMsg}</td></tr>`;
    return;
  }

  tbody.innerHTML = items.slice(0, 30).map((row, idx) => {
    const acctTag = row.display_account
      ? `<div class="lb-acct-sub">${escapeHtml(row.display_account)}${row.team_name ? ` · 🛡️ ${escapeHtml(row.team_name)}` : ''}</div>`
      : (row.team_name ? `<div class="lb-acct-sub">🛡️ ${escapeHtml(row.team_name)}</div>` : '');
    const canAddFriend = !row.isSelf && !row.isFriend && !row.isSeed && (row.platform_account || row.account_id);
    const addBtn = canAddFriend
      ? ` <button class="lb-add-friend-btn" data-add-acct="${escapeHtml(row.platform_account || row.account_id)}" data-add-nick="${escapeHtml(row.nickname)}">➕ 加好友</button>`
      : '';
    return `
      <tr>
        <td><strong>${idx < 3 ? ['🥇', '🥈', '🥉'][idx] : `#${idx + 1}`}</strong></td>
        <td>
          <strong>${escapeHtml(row.nickname)}</strong>
          ${row.isSelf ? ' <span class="mini-badge">我</span>' : ''}
          ${row.isFriend ? ' <span class="mini-badge" style="background:rgba(16,185,129,0.22);color:#6ee7b7">好友</span>' : ''}
          ${addBtn}
          ${acctTag}
        </td>
        <td>${escapeHtml(row.textbook_name)} · <span class="panel-hint">${escapeHtml(row.unit_name)}</span></td>
        <td><span class="status-tag locked">${escapeHtml(row.grade)}</span></td>
        <td><strong style="color:var(--gold)">${row.score}</strong></td>
        <td>${row.mastery_avg}%</td>
        <td>${(row.grammar_rate === null || row.grammar_rate === undefined) ? '—' : `${row.grammar_rate}%`}</td>
        <td>${row.max_combo}</td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.lb-add-friend-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      appState.socialUI?.handleQuickAddFriend(btn.dataset.addAcct);
    });
  });
}

async function fetchCommunityDecks() {
  const box = document.getElementById('community-decks');
  const decks = socialStore.getCustomDecks(SEED_COMMUNITY_DECKS);

  box.innerHTML = decks.map(d => `
    <div class="deck-item">
      <div>
        <h4>${escapeHtml(d.title)} <span class="pos-tag">${d.words.length} 词</span></h4>
        <p>作者：${escapeHtml(d.author)} · 已有 ${d.playCount || 1} 人次挑战</p>
      </div>
      <button class="btn-primary btn-sm play-comm-deck" data-id="${escapeHtml(d.id)}">⚔️ 挑战</button>
    </div>
  `).join('');

  box.querySelectorAll('.play-comm-deck').forEach(btn => {
    btn.addEventListener('click', () => {
      const deck = decks.find(x => String(x.id) === btn.dataset.id);
      if (!deck) return;
      const forged = deck.words.map((w, i) => autoForgeWeapon(w, i));
      startBattleWithDeck({
        textbookId: 'custom',
        textbookName: '专题词单',
        unitName: deck.title,
        words: forged
      });
    });
  });
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ==================== WIRE UP EVENTS ====================
function init() {
  // Populate leaderboard textbook filter
  const lbSelect = document.getElementById('lb-filter-tb');
  TEXTBOOKS.forEach(tb => {
    const opt = document.createElement('option');
    opt.value = tb.id;
    opt.textContent = tb.name;
    lbSelect.appendChild(opt);
  });
  const customOpt = document.createElement('option');
  customOpt.value = 'custom';
  customOpt.textContent = '自定义 / 社区词单';
  lbSelect.appendChild(customOpt);

  // Initialize Cross-Day Ebbinghaus SRS Engine (auto-migrates legacy mastered & mistakes on first run)
  srsStore.init({
    textbooks: TEXTBOOKS,
    legacyMastered: Array.from(getMasteredSet()),
    legacyMistakes: getMistakesMap()
  });

  // Initialize V6 Campaign World Map Progression Engine (auto-migrates legacy mastered words)
  campaignStore.init({
    textbooks: TEXTBOOKS,
    masteredWords: getMasteredSet()
  });

  // Restore persisted user preferences before binding UI state
  loadPrefs();
  syncControlsWithState();
  initThemeController();

  window.addEventListener('lexiblade:config-drawer-open', () => {
    updateLaunchGrammarSummary();
    renderBattleGrammarPreviewHost();
  });

  window.addEventListener('lexiblade:themechange', () => {
    if (appState.view === 'campaign') renderCampaignViewHost();
    if (appState.view === 'review') renderReviewView();
    if (appState.view === 'mistakes') renderMistakesView({ preserveClearArmed: true });
    if (appState.view === 'report' && appState.lastReport) {
      const radarHost = document.getElementById('report-radar-svg');
      if (radarHost) radarHost.innerHTML = renderRadarSVG(appState.lastReport.radar || {});
    }
    if (appState.canvas && typeof appState.canvas.render === 'function') {
      try { appState.canvas.render(); } catch {}
    }
  });

  // Navigation buttons & V9 Topbar Popover Menus
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  document.getElementById('brand-home').addEventListener('click', () => switchView('lobby'));

  const navMoreBtn = document.getElementById('btn-nav-more');
  const navMoreMenu = document.getElementById('nav-more-menu');
  const audioMenuBtn = document.getElementById('btn-audio-menu');
  const audioPopover = document.getElementById('audio-popover');

  navMoreBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = navMoreMenu?.classList.contains('open');
    closeTopbarMenus();
    if (!isOpen && navMoreMenu) {
      navMoreMenu.classList.add('open');
      navMoreBtn.setAttribute('aria-expanded', 'true');
    }
  });

  audioMenuBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = audioPopover?.classList.contains('open');
    closeTopbarMenus();
    if (!isOpen && audioPopover) {
      audioPopover.classList.add('open');
      audioMenuBtn.setAttribute('aria-expanded', 'true');
    }
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('#nav-more-wrap') && !e.target.closest?.('#audio-popover-wrap')) {
      closeTopbarMenus();
    }
  });

  // Hero quick CTAs
  document.getElementById('btn-hero-scenarios')?.addEventListener('click', () => switchView('scenarios'));
  document.getElementById('btn-hero-quick-battle')?.addEventListener('click', () => {
    document.getElementById('btn-start-battle')?.click();
  });

  // Accent, Speech Rate & Mute toggles (all persisted)
  document.getElementById('btn-accent').addEventListener('click', (e) => {
    const next = audio.accent === 'en-US' ? 'en-GB' : 'en-US';
    appState.accent = next;
    audio.setAccent(next);
    e.currentTarget.textContent = next === 'en-US' ? '🇺🇸 美音' : '🇬🇧 英音';
    savePrefs();
    audio.speak('victory');
  });

  document.getElementById('btn-speech-rate')?.addEventListener('click', () => {
    const nextRate = appState.speechRate <= 0.85 ? 0.95 : 0.8;
    applySpeechRate(nextRate);
    savePrefs();
    audio.speak(nextRate <= 0.85 ? 'clear' : 'speed');
  });

  document.getElementById('btn-mute').addEventListener('click', (e) => {
    appState.muted = !audio.muted;
    audio.setMuted(appState.muted);
    e.currentTarget.textContent = audio.muted ? '🔇 已静音' : '🔊 音效开';
    savePrefs();
  });

  // Lobby hero class selector & segmented settings
  document.querySelectorAll('#hero-class-selector .hero-class-card').forEach(btn => {
    btn.addEventListener('click', () => {
      const hc = btn.dataset.heroClass;
      if (!hc || !HERO_CLASSES[hc]) return;
      appState.heroClass = hc;
      document.querySelectorAll('#hero-class-selector .hero-class-card').forEach(b => b.classList.toggle('active', b === btn));
      audio.playKeyOk(4);
      savePrefs();
    });
  });

  document.querySelectorAll('#mode-selector .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      appState.mode = btn.dataset.mode;
      document.querySelectorAll('#mode-selector .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      savePrefs();
      renderLobby();
    });
  });

  document.querySelectorAll('#diff-selector .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      appState.difficulty = btn.dataset.diff;
      document.querySelectorAll('#diff-selector .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      savePrefs();
    });
  });

  document.querySelectorAll('#assist-selector .seg-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      appState.assistMode = btn.dataset.assist;
      document.querySelectorAll('#assist-selector .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
      savePrefs();
    });
  });

  document.getElementById('toggle-dictation-mode')?.addEventListener('change', (e) => {
    appState.dictationMode = !!e.currentTarget.checked;
    document.getElementById('dictation-toggle-card')?.classList.toggle('active', appState.dictationMode);
    audio.playKeyOk(appState.dictationMode ? 6 : 2);
    savePrefs();
    renderLobby();
  });

  document.getElementById('toggle-relaxed-grammar')?.addEventListener('change', (e) => {
    appState.relaxedGrammar = !!e.currentTarget.checked;
    savePrefs();
    renderLobby();
  });

  document.getElementById('toggle-syntax-barrier')?.addEventListener('change', (e) => {
    appState.syntaxBarrierEnabled = !!e.currentTarget.checked;
    document.getElementById('syntax-barrier-toggle-card')?.classList.toggle('active', appState.syntaxBarrierEnabled);
    audio.playKeyOk(appState.syntaxBarrierEnabled ? 5 : 2);
    savePrefs();
    renderLobby();
  });

  // Quick entry from lobby to Platform Account & Study Squads
  document.getElementById('btn-go-squad')?.addEventListener('click', () => switchView('social'));

  // Launch battle button (uses sliced unit words matching mode + wordSliceMode!)
  document.getElementById('btn-start-battle').addEventListener('click', () => {
    const tb = getSelectedTextbook();
    const unit = getSelectedUnit();
    const stageMeta = campaignStore.getStage(tb.id, unit.id);
    const { words: chosenWords } = selectWordsForLesson(unit, appState.mode, appState.wordSliceMode);
    startBattleWithDeck({
      textbookId: tb.id,
      textbookName: tb.name,
      unitId: unit.id,
      unitName: unit.name,
      stageMeta,
      words: chosenWords,
      modeOverride: appState.mode,
      team: null
    });
  });

  // Spelling input live sync, IME detection & submit
  const spellInput = document.getElementById('spell-input');
  spellInput.addEventListener('compositionstart', () => {
    appState.imeComposing = true;
    setImeWarningVisible(true);
  });

  spellInput.addEventListener('compositionend', () => {
    appState.imeComposing = false;
    const raw = spellInput.value;
    const hasNonAscii = /[^\x00-\x7F]/.test(raw);
    if (hasNonAscii) setImeWarningVisible(true);
    const val = raw.replace(/[^a-zA-Z\-']/g, '');
    if (val !== raw) spellInput.value = val;
    const snap = appState.currentSnapshot;
    if (snap && snap.activeWeapon) {
      renderLetterSlots(snap.activeWeapon, val, snap.activeHintLevel, snap.assistMode);
    }
  });

  spellInput.addEventListener('input', (e) => {
    const snap = appState.currentSnapshot;
    if (!snap || !snap.activeWeapon) return;
    if (e.isComposing || appState.imeComposing) {
      setImeWarningVisible(true);
      return;
    }
    const raw = spellInput.value;
    const hasNonAscii = /[^\x00-\x7F]/.test(raw);
    if (hasNonAscii) {
      setImeWarningVisible(true);
    }
    const val = raw.replace(/[^a-zA-Z\-']/g, '');
    if (val !== raw) spellInput.value = val;
    if (!hasNonAscii && /[a-zA-Z]/.test(val)) {
      setImeWarningVisible(false);
    }
    hideSpellCorrectFlash();

    if (val.length > 0) {
      const idx = val.length - 1;
      const expected = snap.activeWeapon.word[idx];
      const isOk = val[idx].toLowerCase() === expected;
      if (isOk) audio.playKeyOk(idx);
      else audio.playKeyError();
      if (val.length > appState.lastTypedLen) {
        appState.canvas?.triggerKeystrokeLetter?.(val[idx], snap.activeWeapon.element, isOk);
      }
    }
    appState.lastTypedLen = val.length;
    appState.touchKeyboard?.syncValue(val);
    renderLetterSlots(snap.activeWeapon, val, snap.activeHintLevel, snap.dictationMode ? 'hardcore' : snap.assistMode);
  });

  document.getElementById('spell-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!appState.engine) return;
    const res = appState.engine.submitSpelling(spellInput.value);
    if (res && !res.ok && (!appState.touchKeyboard || appState.touchKeyboard.getMode() === 'native')) {
      spellInput.select();
    }
  });

  document.getElementById('btn-speak-word').addEventListener('click', () => {
    speakActiveWord('normal');
    focusSpellInputIfNative();
  });

  document.getElementById('btn-speak-example')?.addEventListener('click', () => {
    const snap = appState.currentSnapshot;
    const w = snap?.activeWeapon;
    if (!w) return;
    const exText = w.example || `Master the word "${w.word}" to forge your blade.`;
    if (typeof audio.speakExample === 'function') {
      audio.speakExample(exText);
    } else {
      audio.speak(exText, { slow: true });
    }
    appState.exampleVisibleForWord = w.word;
    const exBox = document.getElementById('active-example-box');
    if (exBox) {
      const shouldMask = snap.activeHintLevel >= 2 || snap.assistMode === 'hardcore' || snap.dictationMode;
      const displayEn = shouldMask ? maskExampleSentence(exText, w.word) : exText;
      const displayZh = snap.dictationMode && !snap.activeMeaningPeeked ? '' : (w.exampleZh || '');
      exBox.innerHTML = `<div class="ex-en">📖 ${escapeHtml(displayEn)}</div>${displayZh ? `<div class="ex-zh">${escapeHtml(displayZh)}</div>` : ''}`;
      exBox.classList.remove('hidden');
    }
    focusSpellInputIfNative();
  });

  document.getElementById('btn-hint').addEventListener('click', () => {
    appState.engine?.revealMicroHint();
    focusSpellInputIfNative();
  });

  // Grammar skill buttons & KOF MAX Burst button
  document.querySelectorAll('#skill-buttons .skill-btn[data-skill]').forEach(btn => {
    btn.addEventListener('click', () => {
      appState.engine?.openGrammarSkill(btn.dataset.skill);
    });
  });

  document.getElementById('btn-max-burst')?.addEventListener('click', () => {
    if (appState.engine?.activateMaxMode()) {
      focusSpellInputIfNative();
    }
  });

  // Pause & Early Finish helpers
  const pauseArenaForAiTutor = () => {
    if (appState.view !== 'arena' || !appState.engine || appState.engine.finished) return false;
    document.getElementById('pause-modal')?.classList.add('hidden');
    if (!appState.engine.paused) {
      appState.engine.setPaused(true);
    }
    appState.pausedByAiTutor = true;
    return true;
  };

  const openPauseModal = (customDesc = '') => {
    if (!appState.engine || appState.engine.finished) return;
    appState.engine.setPaused(true);
    const totalWords = appState.currentSnapshot?.totalWords || getModeSpec(appState.mode).wordCount;
    const descEl = document.getElementById('pause-modal-desc');
    if (descEl) {
      descEl.textContent = customDesc || `深呼吸，你的 ${totalWords} 把武器与复习计时已安全冻结。`;
    }
    document.getElementById('pause-modal').classList.remove('hidden');
  };

  const closePauseModal = () => {
    appState.pausedByAiTutor = false;
    document.getElementById('pause-modal').classList.add('hidden');
    appState.engine?.setPaused(false);
    focusSpellInputIfNative();
  };

  document.getElementById('btn-pause').addEventListener('click', () => openPauseModal());
  document.getElementById('btn-resume').addEventListener('click', closePauseModal);

  document.getElementById('btn-arena-ask-ai')?.addEventListener('click', () => {
    pauseArenaForAiTutor();
    openClarvyAiDrawer({
      tab: 'chat',
      source: 'arena',
      context: collectLiveLearningContext()
    });
  });

  document.getElementById('btn-pause-ask-ai')?.addEventListener('click', () => {
    pauseArenaForAiTutor();
    openClarvyAiDrawer({
      tab: 'chat',
      source: 'pause',
      context: collectLiveLearningContext()
    });
  });

  window.addEventListener('lexiblade:ai-drawer-closed', () => {
    if (appState.view === 'arena' && appState.engine && !appState.engine.finished && appState.engine.paused && appState.pausedByAiTutor) {
      appState.pausedByAiTutor = false;
      openPauseModal('AI 助教问答已收起，本局战斗与计时仍在安全暂停中，点击「继续对决」随时恢复。');
    }
  });

  document.getElementById('btn-finish-early').addEventListener('click', () => {
    appState.engine?.finishBattle('early_complete');
  });

  document.getElementById('btn-pause-report').addEventListener('click', () => {
    appState.engine?.finishBattle('early_complete');
  });

  document.getElementById('btn-pause-quit').addEventListener('click', () => {
    document.getElementById('pause-modal').classList.add('hidden');
    appState.engine?.stop();
    switchView('lobby');
  });

  // Report buttons
  document.getElementById('btn-submit-score').addEventListener('click', submitScoreToServer);
  document.getElementById('btn-export-cards').addEventListener('click', exportReportMarkdown);
  document.getElementById('btn-back-lobby').addEventListener('click', () => switchView('lobby'));
  document.getElementById('btn-rematch-weak').addEventListener('click', () => {
    const r = appState.lastReport;
    if (!r) return;
    const weak = r.weapons.filter(w => w.masteryScore < 85 || w.mistakeCount > 0);
    const words = weak.length >= 4 ? weak : r.weapons;
    startBattleWithDeck({
      textbookId: r.textbookId,
      textbookName: r.textbookName,
      unitName: `${r.unitName} · 薄弱词复仇`,
      words,
      modeOverride: words.length <= 4 ? 'quick' : (words.length <= 6 ? 'focus' : 'standard'),
      dictationOverride: !!r.dictationMode
    });
  });

  // Custom Deck Builder
  document.getElementById('btn-load-sample-custom').addEventListener('click', () => {
    document.getElementById('custom-title').value = '职场与科技高分10词';
    document.getElementById('custom-words-input').value = [
      'resilient - 有韧性的；能迅速恢复的',
      'ignite - 点燃；激发',
      'clarity - 清晰；明晰',
      'momentum - 势头；动量',
      'strategy - 策略；战略',
      'endeavor - 努力；竭力尝试',
      'luminous - 发光的；明亮的',
      'fortify - 加强；筑牢',
      'catalyst - 催化剂；促进因素',
      'triumph - 胜利；凯旋'
    ].join('\n');
  });

  document.getElementById('btn-play-custom').addEventListener('click', () => {
    const raw = document.getElementById('custom-words-input').value;
    const parsed = applyAiEnrichmentsToWords(parseCustomWordText(raw));
    const msg = document.getElementById('custom-msg');
    if (parsed.length < 4) {
      msg.textContent = '⚠️ 请至少输入 4 个有效的英文单词（每行一个，如 resilient - 有韧性的）';
      return;
    }
    const title = (document.getElementById('custom-title').value || '').trim() || '自定义武器词单';
    startBattleWithDeck({
      textbookId: 'custom',
      textbookName: '自定义教材',
      unitName: title,
      words: parsed
    });
  });

  document.getElementById('btn-publish-custom').addEventListener('click', async () => {
    const raw = document.getElementById('custom-words-input').value;
    const parsed = parseCustomWordText(raw);
    const title = (document.getElementById('custom-title').value || '').trim();
    const acct = socialStore.getAccount();
    const author = (document.getElementById('custom-author').value || '').trim() || acct?.nickname || '自定义词匠';
    const msg = document.getElementById('custom-msg');

    if (!title || parsed.length < 4) {
      msg.textContent = '⚠️ 保存前请填写词单标题并提供至少 4 个有效英文单词。';
      return;
    }
    await socialStore.saveCustomDeck({
      id: 'deck-' + Date.now(),
      title,
      author,
      playCount: 1,
      words: parsed.map(w => ({ word: w.word, zh: w.zh }))
    });
    cloudSyncManager.schedulePush('custom_deck_manual');
    msg.textContent = `✅ 词单「${title}」（${parsed.length}词）已保存到右侧词单库，随时一键开战！`;
    fetchCommunityDecks();
  });

  document.getElementById('btn-refresh-decks').addEventListener('click', fetchCommunityDecks);

  // Leaderboard filters & scope tabs
  document.getElementById('lb-filter-tb').addEventListener('change', fetchLeaderboard);
  document.getElementById('lb-filter-date')?.addEventListener('change', (e) => {
    appState.dailyLbDateKey = e.target.value || getShanghaiDateKey();
    fetchLeaderboard();
  });
  document.getElementById('btn-refresh-lb').addEventListener('click', fetchLeaderboard);
  document.querySelectorAll('#lb-scope-tabs .lb-scope-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      appState.lbScope = btn.dataset.scope || 'all';
      document.querySelectorAll('#lb-scope-tabs .lb-scope-btn').forEach(b => b.classList.toggle('active', b === btn));
      if (appState.lbScope === 'daily') {
        populateDailyDateFilter(appState.dailyLbDateKey || getShanghaiDateKey());
        const tbSel = document.getElementById('lb-filter-tb');
        if (tbSel && !DAILY_TEXTBOOKS.some((t) => t.id === tbSel.value)) {
          tbSel.value = resolveValidDailyTextbookId(appState.dailyTextbookId || appState.selectedTextbookId);
        }
      }
      fetchLeaderboard();
    });
  });

  // V12 Phase 2B: Lobby inline pulse "每日同卷 →" quick scroll
  document.getElementById('btn-v10-pulse-daily')?.addEventListener('click', () => {
    if (appState.view !== 'lobby') {
      switchView('lobby');
    }
    const strip = document.getElementById('lobby-daily-challenge-strip');
    if (strip && typeof strip.scrollIntoView === 'function') {
      strip.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });

  // Hero 主按钮：直接开打每日同卷，不经过滚动跳转
  document.getElementById('btn-hero-daily')?.addEventListener('click', () => {
    const tbId = resolveValidDailyTextbookId(appState.dailyTextbookId || appState.selectedTextbookId);
    launchDailyChallenge(tbId);
  });

  // Global Escape handler for Clarvy, Poster modals & V9 Topbar Popovers across all views
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const moreOpen = document.getElementById('nav-more-menu')?.classList.contains('open');
      const audioOpen = document.getElementById('audio-popover')?.classList.contains('open');
      if (moreOpen || audioOpen) {
        closeTopbarMenus();
        e.preventDefault();
        return;
      }
      const aboutModal = document.getElementById('clarvy-about-modal');
      const posterModal = document.getElementById('poster-preview-modal');
      if (posterModal && !posterModal.classList.contains('hidden')) {
        posterModal.classList.add('hidden');
        e.preventDefault();
        return;
      }
      if (aboutModal && !aboutModal.classList.contains('hidden')) {
        aboutModal.classList.add('hidden');
        e.preventDefault();
        return;
      }
    }
  });

  // Global Arena keyboard shortcuts (Zero Shift conflict!)
  window.addEventListener('keydown', (e) => {
    if (appState.view !== 'arena') return;
    if (!document.getElementById('account-modal')?.classList.contains('hidden')) return;
    if (!document.getElementById('invite-modal')?.classList.contains('hidden')) return;
    if (!document.getElementById('clarvy-about-modal')?.classList.contains('hidden')) return;
    if (!document.getElementById('poster-preview-modal')?.classList.contains('hidden')) return;
    if (document.getElementById('v10-drawer-ai')?.classList.contains('v10-drawer-open')) return;

    const gmOpen = !document.getElementById('grammar-modal').classList.contains('hidden');
    const pauseOpen = !document.getElementById('pause-modal').classList.contains('hidden');

    if (gmOpen) {
      if (e.altKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        document.getElementById('btn-gm-hint')?.click();
        return;
      }
      if (appState.grammarResolved && (e.key === 'Enter' || e.key === 'Escape')) {
        e.preventDefault();
        document.getElementById('btn-gm-continue')?.click();
        return;
      }
      if (!appState.grammarResolved && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const btn = document.querySelector(`#gm-options .gm-opt-btn[data-opt="${idx}"]`);
        if (btn && !btn.disabled && !document.getElementById('gm-options').classList.contains('hidden')) {
          e.preventDefault();
          btn.click();
        }
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      if (pauseOpen) closePauseModal();
      else openPauseModal();
      return;
    }

    if (pauseOpen) return;

    // V9 Inline Boss Syntax Barrier fast keyboard shortcuts (1-4 never occur in English word spelling!)
    const activeBarrier = appState.currentSnapshot?.syntaxBarrier;
    if (activeBarrier && activeBarrier.active) {
      const ch = activeBarrier.challenge || {};
      if (e.altKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        document.querySelector('#v9-syntax-barrier-host [data-v11-barrier-hint]')?.click();
        return;
      }
      if (!e.altKey && !e.ctrlKey && !e.metaKey && ['1', '2', '3', '4'].includes(e.key)) {
        if (ch.skillKind !== 'order') {
          const idx = Number(e.key) - 1;
          if (Array.isArray(ch.options) && idx >= 0 && idx < ch.options.length) {
            e.preventDefault();
            submitSyntaxBarrierAnswer(idx);
            return;
          }
        }
      }
      if (e.altKey && e.key === 'Enter' && ch.skillKind === 'order') {
        e.preventDefault();
        document.querySelector('#v9-syntax-barrier-host [data-v9-order-submit]')?.click();
        return;
      }
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      speakActiveWord('normal');
      return;
    }

    if (e.key === '/' || (e.ctrlKey && e.key.toLowerCase() === 'h')) {
      e.preventDefault();
      appState.engine?.revealMicroHint();
      return;
    }

    if (e.altKey && e.key === '1') { e.preventDefault(); appState.engine?.openGrammarSkill('slash'); return; }
    if (e.altKey && e.key === '2') { e.preventDefault(); appState.engine?.openGrammarSkill('aegis'); return; }
    if (e.altKey && e.key === '3') { e.preventDefault(); appState.engine?.openGrammarSkill('meteor'); return; }
    if (e.altKey && e.key === '4') { e.preventDefault(); appState.engine?.activateMaxMode(); return; }

    // Forward physical keyboard typing seamlessly when a virtual keyboard mode (qwerty/tiles) is active
    const virtualActive = appState.touchKeyboard && appState.touchKeyboard.getMode() !== 'native';
    if (virtualActive) {
      if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[a-zA-Z\-']$/.test(e.key)) {
        e.preventDefault();
        appState.touchKeyboard.handlePhysicalChar(e.key);
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        appState.touchKeyboard.handlePhysicalBackspace();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('spell-form')?.requestSubmit();
        return;
      }
    } else if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[a-zA-Z]$/.test(e.key) && document.activeElement !== spellInput) {
      // Seamless desktop keyboard flow: auto-focus spelling input when typing a single English letter
      spellInput.focus();
    }
  });

  // Mount Clarvy Win-Win Ecosystem Showcases & Event Delegation (once)
  const lobbyClarvyHost = document.getElementById('lobby-clarvy-showcase');
  if (lobbyClarvyHost) lobbyClarvyHost.innerHTML = renderClarvyShowcaseHTML();

  const customClarvyHost = document.getElementById('custom-clarvy-helper');
  if (customClarvyHost) customClarvyHost.innerHTML = renderCustomAiHelperHTML();

  const resolvePosterNickname = () => {
    const inputNick = (document.getElementById('submit-nickname')?.value || '').trim();
    const acct = socialStore.getAccount();
    return inputNick || acct?.nickname || localStorage.getItem(STORAGE_NICK) || '词匠勇者';
  };

  document.addEventListener('click', async (e) => {
    const extLink = e.target.closest?.('.clarvy-ext-link');
    if (extLink) {
      const slot = extLink.dataset.clarvySlot || extLink.dataset.slot || appState.view || 'general';
      const href = extLink.getAttribute('href') || buildClarvyExternalUrl(slot);
      trackClarvyEvent('cta_external_click', slot, href);
    }

    const actionBtn = e.target.closest?.('[data-clarvy-action]');
    if (!actionBtn) return;
    const action = actionBtn.dataset.clarvyAction;
    if (!action) return;

    if (action === 'ai-report-mistakes') {
      const r = appState.lastReport;
      const words = extractReportWordsForAi(r);
      openClarvyAiDrawer({
        tab: 'mistakes',
        source: 'report',
        sourceLabel: '本局战报薄弱词',
        words,
        textbookName: r?.textbookName || getSelectedTextbook()?.name || '',
        unitName: r?.unitName || getSelectedUnit()?.name || ''
      });
      return;
    }
    if (action === 'ai-custom-deck') {
      const sourceText = document.getElementById('custom-words-input')?.value || '';
      const topic = document.getElementById('custom-title')?.value || '';
      openClarvyAiDrawer({
        tab: 'deck',
        source: 'custom',
        sourceText,
        topic
      });
      return;
    }
    if (action === 'oauth-login') {
      loginWithClarvy(captureOAuthReturnSnapshot(null));
      return;
    }
    if (action === 'oauth-logout') {
      logoutClarvyAuth();
      notifyToast('已断开从简 Clarvy 授权', 'info');
      return;
    }

    if (action === 'open-about') {
      const body = document.getElementById('clarvy-about-modal-body');
      if (body) body.innerHTML = renderClarvyAboutModalHTML();
      document.getElementById('clarvy-about-modal')?.classList.remove('hidden');
      return;
    }
    if (action === 'close-about') {
      document.getElementById('clarvy-about-modal')?.classList.add('hidden');
      return;
    }
    if (action === 'close-poster') {
      document.getElementById('poster-preview-modal')?.classList.add('hidden');
      return;
    }
    if (action === 'copy-share') {
      const ok = await copyTextSafe(buildViralShareCopy(null));
      notifyToast(ok ? '📋 已复制推荐分享文案！快发给同学群或家长群一起背词吧！' : '复制失败，请手动复制分享链接', ok ? 'success' : 'warn');
      return;
    }
    if (action === 'copy-battle-share') {
      const ok = await copyTextSafe(buildViralShareCopy(appState.lastReport));
      notifyToast(ok ? '📣 已复制战绩炫耀文案（含本局评分与双站链接）！' : '复制失败，请重试', ok ? 'success' : 'warn');
      return;
    }
    if (action === 'copy-deck-prompt') {
      const ok = await copyTextSafe(buildCustomDeckPrompt());
      notifyToast(ok ? '✨ 已复制 AI 造词单提示词！前往 claudeai.chat 粘贴课文即可秒出词单！' : '复制失败，请重试', ok ? 'success' : 'warn');
      return;
    }
    if (action === 'copy-weak-prompt') {
      const ok = await copyTextSafe(buildWeakWordsStoryPrompt(appState.lastReport));
      notifyToast(ok ? '🧠 已复制错词微故事私教指令！前往 claudeai.chat 粘贴即可生成双语精讲！' : '复制失败，请重试', ok ? 'success' : 'warn');
      return;
    }
    if (action === 'download-poster') {
      if (!appState.lastReport) return;
      downloadBattlePoster(appState.lastReport, { nickname: resolvePosterNickname() });
      notifyToast('🖼️ 900×1280 高清荣耀战绩海报已生成并开始下载！', 'success');
      return;
    }
    if (action === 'preview-poster') {
      if (!appState.lastReport) return;
      const dataUrl = generateBattlePosterDataUrl(appState.lastReport, { nickname: resolvePosterNickname() });
      const body = document.getElementById('poster-preview-modal-body');
      if (body) body.innerHTML = renderPosterPreviewModalHTML(dataUrl);
      document.getElementById('poster-preview-modal')?.classList.remove('hidden');
      return;
    }
  });

  ['clarvy-about-modal', 'poster-preview-modal'].forEach(modalId => {
    const el = document.getElementById(modalId);
    el?.addEventListener('click', (e) => {
      if (e.target === el) el.classList.add('hidden');
    });
  });

  // Initialize Clarvy Native AI Studio Drawer (PKCE visitor_only_quota)
  initClarvyAiUI({
    getMistakes: () => Object.values(getMistakesMap()).sort((a, b) => (b.wrongCount || 0) - (a.wrongCount || 0)),
    getMasteredWords: () => Array.from(getMasteredSet()),
    getMasteredSet: () => getMasteredSet(),
    getSelectedContext: () => ({
      textbookId: appState.selectedTextbookId,
      textbookName: getSelectedTextbook()?.name || '',
      unitName: getSelectedUnit()?.name || '',
      view: appState.view
    }),
    getLearningContext: (override) => collectLiveLearningContext(override),
    getLastReport: () => appState.lastReport || null,
    captureReturnSnapshot: (pendingAiTask) => captureOAuthReturnSnapshot(pendingAiTask),
    onNotify: (msg, type) => notifyToast(msg, type),
    onToast: (msg, type) => notifyToast(msg, type),
    onSpeakEnglish: (text) => (typeof audio.speakExample === 'function' ? audio.speakExample(text) : audio.speak(text)),
    onOpenDrawer: () => window.dispatchEvent(new CustomEvent('lexiblade:open-drawer', { detail: { name: 'ai' } })),
    onCloseDrawer: () => window.dispatchEvent(new CustomEvent('lexiblade:close-drawers')),
    onApplyMistakesEnrichment: (items) => applyMistakesAiEnrichment(items),
    onLaunchAiRevengeBattle: (items) => launchAiRevengeBattle(items),
    onFillCustomDeck: (payload) => fillCustomDeckFromAi(payload),
    onLaunchCustomAiDeck: (payload) => launchCustomAiDeck(payload),
    onSaveCustomAiDeck: (payload) => saveCustomAiDeck(payload),
    onTutorSessionsChanged: (reason) => cloudSyncManager.schedulePush(reason || 'tutor_chat')
  });

  // Initialize V12 Phase 4 Dual-Track Radio & Personal Vocab Drill Engine
  radioPlayer.init({
    onToast: (msg, type) => notifyToast(msg, type),
    onScheduleSync: (reason) => cloudSyncManager.schedulePush(reason || 'radio'),
    onOpenDrawer: () => window.dispatchEvent(new CustomEvent('lexiblade:open-drawer', { detail: { name: 'radio' } })),
    onCloseDrawer: () => window.dispatchEvent(new CustomEvent('lexiblade:close-drawers')),
    onJumpToTarget: (track) => {
      if (!track) return;
      if (track.targetView === 'scenarios') {
        openScenarioById(track.targetId);
      } else if (track.targetView === 'grammar') {
        switchView('grammar', { topicId: track.targetId, tab: 'learn' });
      }
    },
    getSrsWords: () => {
      try {
        const list = srsStore.getAllWords?.() || [];
        return [...list].sort((a, b) => {
          if (Boolean(b.isDue) !== Boolean(a.isDue)) return b.isDue ? 1 : -1;
          return (Number(a.retention) || 0) - (Number(b.retention) || 0);
        });
      } catch {
        return [];
      }
    },
    getSrsDueCount: () => {
      try {
        return Number(srsStore.getSummary?.()?.dueCount) || 0;
      } catch {
        return 0;
      }
    },
    getDailyWords: () => {
      const tbId = resolveValidDailyTextbookId(appState.dailyTextbookId || appState.selectedTextbookId);
      const dateKey = getShanghaiDateKey();
      const cacheKey = `${dateKey}:${tbId}`;
      const cached = appState.dailyDeckCache[cacheKey];
      if (cached && Array.isArray(cached.words) && cached.words.length > 0) {
        return applyAiEnrichmentsToWords(cached.words);
      }
      const tb = TEXTBOOKS.find((t) => t.id === tbId) || getSelectedTextbook();
      const fallbackWords = tb?.units?.[0]?.words || [];
      return applyAiEnrichmentsToWords(fallbackWords.slice(0, 6));
    },
    getCurrentUnitWords: () => {
      const u = getSelectedUnit();
      return Array.isArray(u?.words) ? applyAiEnrichmentsToWords(u.words) : [];
    },
    onMarkWordMastered: (wordObj) => {
      if (!wordObj?.word) return;
      const key = String(wordObj.word).trim().toLowerCase();
      const mastered = getMasteredSet();
      mastered.add(wordObj.word);
      saveJSON(STORAGE_MASTERED, Array.from(mastered));

      const mistakes = getMistakesMap();
      if (mistakes[key]) {
        delete mistakes[key];
        saveJSON(STORAGE_MISTAKES, mistakes);
        cloudSyncManager.recordMistakeCleared(wordObj.word);
      }
      try {
        srsStore.markWordMastered?.(wordObj.word);
      } catch (_) {}
      updateLocalCounters();
      cloudSyncManager.schedulePush('radio_mastered');
    },
    onAddWordToMistakes: (wordObj) => {
      if (!wordObj?.word) return;
      saveScenarioMistakeWord(wordObj, { title: '随身听磨耳朵' });
    }
  });

  radioPlayer.subscribe((_snap, reason) => {
    if (reason === 'time') return;
    if (appState.view === 'lobby') {
      renderLobbyRadioStripHost();
    }
  });

  // Global topbar, FAB, hotkey & cross-view AI Studio opener
  window.addEventListener('lexiblade:open-ai-studio', (e) => {
    e.preventDefault();
    const detail = e.detail || {};
    pauseArenaForAiTutor();

    if (detail.tab && detail.tab !== 'chat') {
      openClarvyAiDrawer(detail);
      return;
    }

    openClarvyAiDrawer({
      ...detail,
      tab: 'chat',
      source: detail.source || (appState.view === 'arena' ? 'arena' : 'topbar'),
      context: collectLiveLearningContext(detail.context || null),
      prompt: detail.prompt || ''
    });
  });

  // Initialize Cloud Progress Sync Manager
  cloudSyncManager.init();

  // V12 Phase 2B: Apply Streak Shield automatically on boot if yesterday was missed
  if (typeof srsStore.applyStreakShieldIfNeeded === 'function') {
    const shieldRes = srsStore.applyStreakShieldIfNeeded();
    if (shieldRes?.applied) {
      appState.dailyShieldAlert = shieldRes;
      notifyToast('🛡️ 连胜护盾已生效，已为你守住昨日断档！', 'success');
      cloudSyncManager.schedulePush('shield-applied');
    }
  }
  appState.dailyTextbookId = resolveValidDailyTextbookId(appState.selectedTextbookId);

  syncTopbarAiAuthState();
  window.addEventListener('lexiblade:clarvy-auth-changed', (evt) => {
    syncTopbarAiAuthState();
    const connected = Boolean(evt?.detail?.connected);
    if (connected) {
      cloudSyncManager.establishServerSession()
        .then(() => cloudSyncManager.syncNow({ reason: 'auth_login' }))
        .catch(() => {});
    } else {
      cloudSyncManager.clearServerSession().catch(() => {});
    }
  });

  window.addEventListener(PROGRESS_HYDRATED_EVENT, () => {
    try { srsStore.reloadFromStorage?.(); } catch (_) {}
    try { campaignStore.reloadFromStorage?.(); } catch (_) {}
    try { grammarStore.reloadFromStorage?.(); } catch (_) {}
    try { reloadAiTutorFromStorage?.(); } catch (_) {}
    try { reloadRadioFromStorage?.(); } catch (_) {}
    if (typeof srsStore.applyStreakShieldIfNeeded === 'function') {
      const hydratedShield = srsStore.applyStreakShieldIfNeeded();
      if (hydratedShield?.applied) {
        appState.dailyShieldAlert = hydratedShield;
        notifyToast('🛡️ 连胜护盾已生效，已为你守住昨日断档！', 'success');
        cloudSyncManager.schedulePush('shield-applied');
      }
    }
    appState.dailyTodayCache = {};
    updateLocalCounters();
    if (socialStore.getAccount()) {
      socialStore.updateLocalStats({
        masteredCount: getMasteredSet().size,
        streakDays: Math.max(0, Number(srsStore.getSummary?.()?.streakDays ?? srsStore.getOverview?.()?.streakDays ?? 0))
      });
    }
    // Soft re-render current view without ever interrupting active #view-arena combat
    if (appState.view === 'arena') return;
    if (appState.view === 'lobby') renderLobby();
    else if (appState.view === 'grammar') renderGrammarDojoHost();
    else if (appState.view === 'scenarios') renderScenariosViewHost();
    else if (appState.view === 'campaign') renderCampaignViewHost();
    else if (appState.view === 'review') renderReviewView();
    else if (appState.view === 'mistakes') renderMistakesView({ preserveClearArmed: true });
    else if (appState.view === 'custom') fetchCommunityDecks();
  });

  renderLobby();

  // Complete Clarvy PKCE OAuth callback & restore pre-auth view/report/draft/AI task seamlessly
  handleOAuthCallbackOnBoot()
    .then((res) => {
      syncTopbarAiAuthState();
      if (!res) return;
      if (res.error) {
        notifyToast(res.error, 'warn');
        return;
      }
      if (res.exchanged) {
        const displayName = res.user?.displayName ? `（${res.user.displayName}）` : '';
        notifyToast(`已连接从简 Clarvy 账号${displayName}！`, 'success');
      }
      const snap = res.returnSnapshot;
      if (snap && typeof snap === 'object') {
        const titleInput = document.getElementById('custom-title');
        const draftInput = document.getElementById('custom-words-input');
        if (snap.customTitle && titleInput) titleInput.value = snap.customTitle;
        if (snap.customDraft && draftInput) draftInput.value = snap.customDraft;

        const pendingTask = snap.pendingAiTask;
        if (pendingTask && pendingTask.scope === 'grammar') {
          switchView('grammar');
          setTimeout(() => {
            resumeGrammarAiTask(pendingTask);
          }, 60);
        } else if (pendingTask && pendingTask.scope === 'scenarios') {
          switchView('scenarios', { scenarioId: pendingTask.scenarioId || null });
          setTimeout(() => {
            const scRoot = document.getElementById('scenarios-view-root');
            if (scRoot) resumeScenarioAiTask(scRoot, pendingTask);
          }, 60);
        } else {
          if (snap.view === 'report' && snap.lastReport) {
            showBattleReport(snap.lastReport, { restored: true });
          } else if (snap.view && snap.view !== 'arena' && snap.view !== appState.view) {
            switchView(snap.view);
          }

          if (pendingTask) {
            setTimeout(() => {
              resumePendingAiTask(pendingTask);
            }, 80);
          }
        }
      }
    })
    .then(() => {
      return cloudSyncManager.establishServerSession()
        .then(() => {
          if (getAuthState().connected || cloudSyncManager.getState().serverSessionActive) {
            return cloudSyncManager.syncNow({ reason: 'boot' });
          }
          return null;
        });
    })
    .catch((err) => {
      console.warn('[LexiBlade] Clarvy OAuth callback / cloud sync boot error:', err);
    });

  // V7 Official Full-Scale Vocab: load lightweight manifest & active textbook shard asynchronously
  loadVocabManifest()
    .then((manifest) => {
      appState.vocabManifest = manifest;
      campaignStore.registerManifest?.(manifest);
      updateLocalCounters();
      if (appState.view === 'lobby') renderLobby();
      if (appState.view === 'campaign') renderCampaignViewHost();
      return ensureOfficialPackLoaded(appState.selectedTextbookId, { silent: true });
    })
    .then(() => {
      if (appState.view === 'lobby') renderLobby();
      if (appState.view === 'campaign') renderCampaignViewHost();
    })
    .catch((err) => {
      console.warn('[LexiBlade] Official vocab manifest fallback to curated units:', err);
    });

  // Initialize 3-layer Clarvy Platform Account + Friends + Study Squads engine
  socialStore.init().then(() => {
    if (socialStore.getAccount()) {
      socialStore.updateLocalStats({
        masteredCount: getMasteredSet().size,
        streakDays: Math.max(0, Number(srsStore.getSummary?.()?.streakDays ?? srsStore.getOverview?.()?.streakDays ?? 0))
      });
    }

    appState.socialUI = initSocialUI({
      onLaunchTeamBattle: ({ team, words, textbookId, textbookName, unitName, modeOverride }) => {
        startBattleWithDeck({
          textbookId,
          textbookName,
          unitName,
          words,
          modeOverride,
          team
        });
      },
      onSwitchView: (v) => switchView(v)
    });

    // Listen to real-time cross-tab / cloud teammate raid actions
    onRaidAction(({ teamId, action }) => {
      if (appState.view !== 'arena' || !appState.engine || appState.engine.finished) return;
      if (!appState.activeTeam || appState.activeTeam.id !== teamId) return;
      const me = socialStore.getAccount();
      if (me && action?.accountId === me.accountId) return;
      appState.engine.applyTeammateAction(action);
    });

    if (appState.view === 'leaderboard') fetchLeaderboard();
    if (appState.view === 'custom') fetchCommunityDecks();
  });
}

init();
