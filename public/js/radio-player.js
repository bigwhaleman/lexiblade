// 词锋对决 · LexiBlade V12 Phase 4 — 双轨随身听核心引擎
// 轨道 1：24 讲精品广播电台（8 情景广播剧 + 16 语法微课，真实 <audio> + MediaSession 锁屏/蓝牙可播）
// 轨道 2：私人词单磨耳朵引擎（5 大数据源 + 复读/留白/模板/口音/语速 + 严格取消令牌防串音）

import {
  RADIO_TRACKS,
  RADIO_CHANNELS,
  RADIO_BY_ID,
  RADIO_META,
} from './radio-manifest.js';
import { STORAGE_RADIO } from './cloud-sync.js';

export { STORAGE_RADIO };
const STORAGE_MISTAKES = 'lexiblade_mistakes_v1';
const STORAGE_SRS = 'lexiblade_srs_v1';
const STORAGE_CUSTOM_DECKS = 'lexiblade_custom_decks_v1';
const STORAGE_AI_ENRICHMENTS = 'lexiblade_ai_enrichments_v1';

const RADIO_SPEED_STEPS = [0.85, 1.0, 1.25, 1.5];
const DRILL_RATE_STEPS = [0.75, 0.9, 1.0, 1.15];
const DRILL_PAUSE_STEPS = [0.8, 1.5, 2.5];
const DRILL_REPEAT_STEPS = [1, 2, 3];
const SLEEP_STEPS = ['off', '15m', '30m', 'end_of_track'];
const SAVE_INTERVAL_MS = 3000;
const COMPLETE_RATIO = 0.85;

export const DEFAULT_DRILL_PREFS = Object.freeze({
  source: 'mistakes', // 'mistakes' | 'srs' | 'daily' | 'current' | 'custom'
  mode: 'standard', // 'standard' | 'immersion' | 'sprint'
  repeatCount: 2, // 1 | 2 | 3
  pauseSec: 1.5, // 0.8 | 1.5 | 2.5
  accent: 'en-US', // 'en-US' | 'en-GB'
  rate: 0.9, // 0.75 | 0.9 | 1.0 | 1.15
  shuffle: false,
});

const FALLBACK_CORE_WORDS = [
  {
    word: 'resilient',
    phonetic: '/rɪˈzɪliənt/',
    pos: 'adj.',
    zh: '有韧性的；能迅速恢复的',
    example: 'A resilient supply chain adapts quickly to sudden shocks.',
    exampleZh: '富有韧性的供应链能迅速适应突发冲击。',
    tip: 're(回)+sili(跳)+ent → 压下去还能弹回来 → 有韧性的',
  },
  {
    word: 'preserve',
    phonetic: '/prɪˈzɜːrv/',
    pos: 'v.',
    zh: '保护；保存；维护',
    example: 'Digital archives help preserve fragile historical manuscripts.',
    exampleZh: '数字档案馆有助于保存脆弱的历史手稿。',
    tip: 'pre(提前)+serve(保留) → 提前保留下来 → 保护、保存',
  },
  {
    word: 'catalyst',
    phonetic: '/ˈkætəlɪst/',
    pos: 'n.',
    zh: '催化剂；促成因素',
    example: 'Open dialogue became a catalyst for meaningful reform.',
    exampleZh: '坦诚对话成为推动实质性改革的催化剂。',
    tip: 'cata(向下)+lyst(分解) → 加速反应的物质 → 催化剂',
  },
  {
    word: 'clarify',
    phonetic: '/ˈklærəfaɪ/',
    pos: 'v.',
    zh: '澄清；阐明',
    example: 'Could you clarify the timeline before we finalize the plan?',
    exampleZh: '在我们敲定计划之前，你能澄清一下时间线吗？',
    tip: 'clar(清楚)+ify(使…) → 使之清晰 → 澄清',
  },
  {
    word: 'negotiate',
    phonetic: '/nɪˈɡoʊʃieɪt/',
    pos: 'v.',
    zh: '协商；谈判；顺利通过',
    example: 'We managed to negotiate a quieter room away from the street.',
    exampleZh: '我们设法协商换了一间远离街道的安静房间。',
    tip: 'neg(不)+oti(闲暇)+ate → 忙着谈正事 → 协商谈判',
  },
  {
    word: 'substantial',
    phonetic: '/səbˈstænʃl/',
    pos: 'adj.',
    zh: '大量的；实质性的；坚固的',
    example: 'The study provides substantial evidence supporting the new model.',
    exampleZh: '这项研究为新模型提供了充分的实质性证据。',
    tip: 'sub(在下面)+stant(站立)+ial → 根基扎实的 → 实质性的、大量的',
  },
];

const DRILL_SOURCE_META = {
  mistakes: { id: 'mistakes', label: '错词熔炉', short: '错词', desc: '顽固错词优先' },
  srs: { id: 'srs', label: 'SRS 到期词', short: 'SRS', desc: '今日到期 / 低留存优先' },
  daily: { id: 'daily', label: '每日同卷 6 词', short: '同卷', desc: '今日同卷考纲词' },
  current: { id: 'current', label: '当前关卡词表', short: '本关', desc: '当前教材关卡词汇' },
  custom: { id: 'custom', label: '自定义 / AI 词单', short: '自建', desc: '自建词单与 AI 精讲词' },
};

const DRILL_MODE_META = {
  standard: { id: 'standard', label: '标准伴读', formula: '英词 → 留白 → 中文 → 例句' },
  immersion: { id: 'immersion', label: '纯英盲听', formula: '英词 → 留白 → 英文例句' },
  sprint: { id: 'sprint', label: '高频刷词', formula: '英词 → 短停 → 中文释义' },
};

// ==================== UTILITY HELPERS ====================

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeParseJson(key, fallback) {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function formatDuration(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function formatApproxMinutes(sec) {
  const s = Math.max(0, Number(sec) || 0);
  if (s <= 0) return '约 2 分钟';
  const mins = Math.max(1, Math.round(s / 60));
  return `约 ${mins} 分钟`;
}

export function hasRadioTrack(id) {
  return Boolean(id && Object.prototype.hasOwnProperty.call(RADIO_BY_ID, id));
}

export function getRadioTrack(id) {
  return id && Object.prototype.hasOwnProperty.call(RADIO_BY_ID, id) ? RADIO_BY_ID[id] : null;
}

export function getChannelTracks(channelId = 'all') {
  if (channelId === 'scenarios') {
    return RADIO_TRACKS.filter((t) => t.channel === 'scenarios');
  }
  if (channelId === 'grammar') {
    return RADIO_TRACKS.filter((t) => t.channel === 'grammar');
  }
  return RADIO_TRACKS;
}

export function getChannelStats(channelId = 'all', completedSet = null) {
  const list = getChannelTracks(channelId);
  const totalSec = list.reduce((sum, t) => sum + (Number(t.durationSec) || 0), 0);
  const listenedCount = completedSet
    ? list.reduce((cnt, t) => cnt + (completedSet.has(t.id) ? 1 : 0), 0)
    : 0;
  return {
    count: list.length,
    totalDurationSec: totalSec,
    totalApproxMin: Math.max(0, Math.round(totalSec / 60)),
    listenedCount,
  };
}

function getChannelDisplayName(channel) {
  if (channel === 'scenarios') return '情景广播剧';
  if (channel === 'grammar') return '语法秒杀微课';
  return '词锋随身听';
}

function getChannelShortBadge(channel) {
  if (channel === 'scenarios') return '情景剧';
  if (channel === 'grammar') return '语法课';
  return '随身听';
}

function normalizeDrillPrefs(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    source: Object.prototype.hasOwnProperty.call(DRILL_SOURCE_META, src.source)
      ? src.source
      : DEFAULT_DRILL_PREFS.source,
    mode: Object.prototype.hasOwnProperty.call(DRILL_MODE_META, src.mode)
      ? src.mode
      : DEFAULT_DRILL_PREFS.mode,
    repeatCount: DRILL_REPEAT_STEPS.includes(Number(src.repeatCount))
      ? Number(src.repeatCount)
      : DEFAULT_DRILL_PREFS.repeatCount,
    pauseSec: DRILL_PAUSE_STEPS.includes(Number(src.pauseSec))
      ? Number(src.pauseSec)
      : DEFAULT_DRILL_PREFS.pauseSec,
    accent: src.accent === 'en-GB' ? 'en-GB' : 'en-US',
    rate: DRILL_RATE_STEPS.includes(Number(src.rate))
      ? Number(src.rate)
      : DEFAULT_DRILL_PREFS.rate,
    shuffle: Boolean(src.shuffle),
  };
}

function normalizeWordItem(raw, enrichments = null) {
  if (!raw) return null;
  const word = String(typeof raw === 'string' ? raw : raw.word || '').trim();
  if (!word) return null;
  const key = word.toLowerCase();
  const aiInfo = enrichments && typeof enrichments === 'object' ? enrichments[key] : null;
  return {
    key,
    word,
    phonetic: String(raw.phonetic || aiInfo?.phonetic || '').trim(),
    pos: String(raw.pos || aiInfo?.pos || '').trim(),
    zh: String(raw.zh || raw.meaning || aiInfo?.zh || '').trim(),
    example: String(raw.example || aiInfo?.example || '').trim(),
    exampleZh: String(raw.exampleZh || aiInfo?.exampleZh || '').trim(),
    tip: String(aiInfo?.mnemonic || aiInfo?.tip || raw.tip || '').trim(),
    wrongCount: Number(raw.wrongCount) || 0,
    sourceLabel: String(raw.sourceLabel || '').trim(),
  };
}

function highlightWordInSentence(sentence, word) {
  const safeSentence = escapeHtml(sentence || '');
  const cleanWord = String(word || '').trim();
  if (!safeSentence || !cleanWord) return safeSentence;
  const escaped = cleanWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  try {
    const re = new RegExp(`\\b(${escaped}[a-z]*)\\b`, 'gi');
    return safeSentence.replace(re, '<mark class="lb-drill-mark">$1</mark>');
  } catch {
    return safeSentence;
  }
}

function cleanSpeechChinese(zh) {
  return String(zh || '')
    .replace(/\b(?:n|v|vt|vi|adj|adv|prep|conj|pron|art|num|interj)\./gi, '')
    .replace(/[；;]/g, '，')
    .replace(/\s+/g, ' ')
    .trim();
}

// ==================== DYNAMIC 512x512 MEDIA SESSION ARTWORK ====================

const artworkCache = new Map();

function getMediaSessionArtworkUrl(channel) {
  const key = channel === 'scenarios' ? 'scenarios' : 'grammar';
  if (artworkCache.has(key)) return artworkCache.get(key);
  if (typeof document === 'undefined') return '';

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    const isScenarios = key === 'scenarios';

    // Deep obsidian editorial backdrop with channel-distinct tint
    const bg = ctx.createLinearGradient(0, 0, 512, 512);
    if (isScenarios) {
      bg.addColorStop(0, '#14131B');
      bg.addColorStop(1, '#231A12');
    } else {
      bg.addColorStop(0, '#0D101D');
      bg.addColorStop(1, '#121E2E');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 512);

    // Soft radial aura
    const accent = isScenarios ? '#F59E0B' : '#818CF8';
    const accentSub = isScenarios ? '#FBBF24' : '#2DD4BF';
    const glow = ctx.createRadialGradient(256, 204, 16, 256, 204, 210);
    glow.addColorStop(0, isScenarios ? 'rgba(245, 158, 11, 0.28)' : 'rgba(129, 140, 248, 0.30)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 512, 512);

    // Outer hairline frame
    ctx.strokeStyle = isScenarios ? 'rgba(245, 158, 11, 0.32)' : 'rgba(129, 140, 248, 0.32)';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, 464, 464);

    // Headphones arch + earcups
    ctx.save();
    ctx.translate(256, 206);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 8, 92, Math.PI, 0, false);
    ctx.stroke();

    // Left & right earcups
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect?.(-108, 4, 26, 58, 12);
    if (!ctx.roundRect) ctx.rect(-108, 4, 26, 58);
    ctx.fill();

    ctx.beginPath();
    ctx.roundRect?.(82, 4, 26, 58, 12);
    if (!ctx.roundRect) ctx.rect(82, 4, 26, 58);
    ctx.fill();

    // Crossed LexiBlade Twin Swords inside headphone halo
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-46, 46);
    ctx.lineTo(46, -46);
    ctx.stroke();

    ctx.strokeStyle = accentSub;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(46, 46);
    ctx.lineTo(-46, -46);
    ctx.stroke();

    // Sword hilts
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-44, 22);
    ctx.lineTo(-22, 44);
    ctx.stroke();

    ctx.strokeStyle = accentSub;
    ctx.beginPath();
    ctx.moveTo(44, 22);
    ctx.lineTo(22, 44);
    ctx.stroke();
    ctx.restore();

    // Typography
    ctx.fillStyle = accent;
    ctx.font = '700 21px ui-monospace, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LEXIBLADE RADIO', 256, 344);

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 38px sans-serif';
    ctx.fillText('词锋对决 · 双轨随身听', 256, 400);

    ctx.fillStyle = 'rgba(248, 250, 252, 0.76)';
    ctx.font = '500 23px sans-serif';
    ctx.fillText(isScenarios ? '情景广播剧频道 · 8 集双声优' : '语法秒杀微课频道 · 16 讲公式', 256, 444);

    const url = canvas.toDataURL('image/png');
    artworkCache.set(key, url);
    return url;
  } catch {
    return '';
  }
}

// ==================== SVG ICONS ====================

const ICONS = {
  play: `<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`,
  pause: `<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4.5" height="16" rx="1.2"></rect><rect x="13.5" y="4" width="4.5" height="16" rx="1.2"></rect></svg>`,
  back15: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path><path d="M3 3v5h5"></path><text x="12" y="15.2" text-anchor="middle" font-size="7.5" font-weight="700" fill="currentColor" stroke="none" font-family="ui-monospace,monospace">15</text></svg>`,
  next: `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="5 4 15 12 5 20 5 4"></polygon><rect x="17" y="4" width="2.5" height="16" rx="1"></rect></svg>`,
  prev: `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="19 4 9 12 19 20 19 4"></polygon><rect x="4.5" y="4" width="2.5" height="16" rx="1"></rect></svg>`,
  moon: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`,
  list: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><circle cx="4" cy="6" r="1"></circle><circle cx="4" cy="12" r="1"></circle><circle cx="4" cy="18" r="1"></circle></svg>`,
  close: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
  headphones: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"></path><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path></svg>`,
  check: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
  shuffle: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="20" x2="21" y2="3"></line><polyline points="21 16 21 21 16 21"></polyline><line x1="15" y1="15" x2="21" y2="21"></line><line x1="4" y1="4" x2="9" y2="9"></line></svg>`,
};

// ==================== PERSISTENCE ====================

function loadPersistedRadioState() {
  const parsed = safeParseJson(STORAGE_RADIO, {});
  return parsed && typeof parsed === 'object' ? parsed : {};
}

// ==================== DUAL-TRACK SINGLETON ENGINE ====================

class LexiRadioEngine {
  constructor() {
    this.audio = null;
    this.initialized = false;
    this.callbacks = {};

    this.listeners = new Set();
    this.barEl = null;
    this.isSeeking = false;
    this.seekPreviewSec = 0;
    this.lastSaveAt = 0;
    this.lastPosStateAt = 0;
    this.pendingSeekSec = null;
    this.sleepInterval = null;

    // Track 2 Drill runtime
    this.drillGen = 0;
    this.drillTimers = new Set();
    this.drillQueue = [];
    this.drillSourceFallbackNote = '';
    this.drillMasteredWords = new Set();
    this.drillMistakeWords = new Set();

    // Arena suspension memory
    this._wasBarVisibleBeforeArena = false;

    const saved = loadPersistedRadioState();
    const initialTrackId =
      saved.activeTrackId && hasRadioTrack(saved.activeTrackId)
        ? saved.activeTrackId
        : RADIO_TRACKS[0]?.id || '';

    const savedRate = Number(saved.playbackRate);
    const validRate = RADIO_SPEED_STEPS.includes(savedRate) ? savedRate : 1.0;

    const savedTab = ['scenarios', 'grammar', 'drill'].includes(saved.activeTab)
      ? saved.activeTab
      : 'scenarios';

    const savedCompleted = Array.isArray(saved.completedIds)
      ? saved.completedIds.filter((id) => hasRadioTrack(id))
      : [];

    this.positions =
      saved.positions && typeof saved.positions === 'object' ? { ...saved.positions } : {};

    this.state = {
      // Active engine: 'radio' (Track 1 <audio>) | 'drill' (Track 2 speechSynthesis queue)
      activeEngine: 'radio',
      activeTab: savedTab, // 'scenarios' | 'grammar' | 'drill'

      // Track 1 state
      activeTrackId: initialTrackId,
      queueChannel: getRadioTrack(initialTrackId)?.channel || 'scenarios',
      isPlaying: false,
      isLoading: false,
      currentTime: Number(this.positions[initialTrackId] || 0),
      duration: Number(getRadioTrack(initialTrackId)?.durationSec || 0),
      playbackRate: validRate,
      autoPlayNext: saved.autoPlayNext !== false,
      scriptExpanded: false,
      completedIds: new Set(savedCompleted),

      // Track 2 Drill state
      drillPrefs: normalizeDrillPrefs(saved.drillPrefs),
      drillPlaying: false,
      drillIndex: 0,
      drillStepLabel: '待播报',

      // Shared controls & visibility
      isBarVisible: false,
      arenaSuspended: false,
      sleepMode: 'off', // 'off' | '15m' | '30m' | 'end_of_track'
      sleepRemainingSec: 0,
      updatedAt: Number(saved.updatedAt) || 0,
    };
  }

  init(callbacks = {}) {
    this.callbacks = { ...this.callbacks, ...callbacks };
    if (this.initialized) return;
    this.initialized = true;

    if (typeof Audio !== 'undefined') {
      this.audio = new Audio();
      this.audio.preload = 'metadata';
      this.audio.playsInline = true;
      this.audio.playbackRate = this.state.playbackRate;
      this._bindAudioEvents();
    }

    this._bindMediaSession();
    this._mountMiniBar();
    this._bindDrawerDelegation();
    this._refreshDrillQueue({ preserveCurrent: false });

    if (typeof window !== 'undefined') {
      window.__lexiRadio = this;
      window.addEventListener('beforeunload', () => this._persistState({ scheduleSync: false }));
      window.addEventListener('lexiblade:open-radio-drawer', (e) => {
        const tab = e.detail?.tab || null;
        this.openDrawer(tab);
      });
      window.addEventListener('lexiblade:radio-drawer-opened', () => {
        if (this.state.activeTab === 'drill' && !this.state.drillPlaying) {
          this._refreshDrillQueue({ preserveCurrent: true });
        }
        this.renderDrawer();
      });
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          this._persistState({ scheduleSync: false });
        }
      });
    }

    this._syncTopbarIndicator();
    this._notify('init');
  }

  _toast(msg, type = 'info') {
    if (typeof this.callbacks.onToast === 'function') {
      this.callbacks.onToast(msg, type);
    }
  }

  _scheduleCloudSync(reason = 'radio') {
    try {
      this.callbacks.onScheduleSync?.(reason);
    } catch {
      // ignore sync callback error
    }
  }

  isAnythingPlaying() {
    return Boolean(
      (this.state.activeEngine === 'radio' && this.state.isPlaying) ||
      (this.state.activeEngine === 'drill' && this.state.drillPlaying)
    );
  }

  getState() {
    const activeTrack = getRadioTrack(this.state.activeTrackId);
    const activeDrillWord = this.drillQueue[this.state.drillIndex] || null;
    return {
      ...this.state,
      activeTrack,
      activeDrillWord,
      drillQueueLength: this.drillQueue.length,
      isAnythingPlaying: this.isAnythingPlaying(),
      hasTracks: RADIO_TRACKS.length > 0,
      completedIds: new Set(this.state.completedIds),
      drillPrefs: { ...this.state.drillPrefs },
      listenedCount: this.state.completedIds.size,
      totalTracks: RADIO_TRACKS.length,
    };
  }

  getSummaryStats() {
    const all = getChannelStats('all', this.state.completedIds);
    const sc = getChannelStats('scenarios', this.state.completedIds);
    const gr = getChannelStats('grammar', this.state.completedIds);
    return {
      totalTracks: all.count,
      listenedCount: all.listenedCount,
      totalApproxMin: all.totalApproxMin,
      scenarios: sc,
      grammar: gr,
      isPlaying: this.isAnythingPlaying(),
      activeEngine: this.state.activeEngine,
      activeTrack: getRadioTrack(this.state.activeTrackId),
    };
  }

  subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _notify(reason = 'state') {
    const snap = this.getState();
    this._syncMiniBar(reason);
    this._syncTopbarIndicator();
    if (reason === 'time') {
      this._syncDrawerTimeOnly();
    } else if (this._isDrawerOpen()) {
      this.renderDrawer();
    }
    for (const fn of this.listeners) {
      try {
        fn(snap, reason);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  _persistState({ scheduleSync = false } = {}) {
    try {
      const tid = this.state.activeTrackId;
      if (tid) {
        const t = Math.floor(this.state.currentTime || 0);
        if (t > 2) {
          this.positions[tid] = t;
        } else {
          delete this.positions[tid];
        }
      }
      const posEntries = Object.entries(this.positions).slice(-32);
      const compactPositions = Object.fromEntries(posEntries);
      this.positions = compactPositions;

      const now = Date.now();
      this.state.updatedAt = now;

      const payload = {
        activeTrackId: this.state.activeTrackId,
        activeTab: this.state.activeTab,
        completedIds: [...this.state.completedIds],
        positions: compactPositions,
        playbackRate: this.state.playbackRate,
        autoPlayNext: this.state.autoPlayNext,
        drillPrefs: { ...this.state.drillPrefs },
        updatedAt: now,
      };
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_RADIO, JSON.stringify(payload));
      }
      this.lastSaveAt = now;
      if (scheduleSync) {
        this._scheduleCloudSync('radio');
      }
    } catch {
      // ignore storage quota errors
    }
  }

  /**
   * Hot-reload from localStorage after Cloud Sync hydration (PROGRESS_HYDRATED_EVENT).
   * Never interrupts active playback; unions completedIds & merges positions/prefs cleanly.
   */
  reloadFromStorage() {
    const saved = loadPersistedRadioState();
    if (!saved || typeof saved !== 'object') return;

    // Union completed tracks
    if (Array.isArray(saved.completedIds)) {
      for (const id of saved.completedIds) {
        if (hasRadioTrack(id)) {
          this.state.completedIds.add(id);
        }
      }
    }

    // Merge positions (keep non-active track positions or larger progress)
    if (saved.positions && typeof saved.positions === 'object') {
      for (const [tid, sec] of Object.entries(saved.positions)) {
        if (!hasRadioTrack(tid)) continue;
        const n = Math.max(0, Math.floor(Number(sec) || 0));
        if (tid === this.state.activeTrackId && this.state.isPlaying) continue;
        if (n > (Number(this.positions[tid]) || 0)) {
          this.positions[tid] = n;
        }
      }
    }

    // Adopt prefs if remote updatedAt is newer
    const savedUpdatedAt = Number(saved.updatedAt) || 0;
    if (savedUpdatedAt >= this.state.updatedAt) {
      if (RADIO_SPEED_STEPS.includes(Number(saved.playbackRate))) {
        this.state.playbackRate = Number(saved.playbackRate);
        if (this.audio) this.audio.playbackRate = this.state.playbackRate;
      }
      if (typeof saved.autoPlayNext === 'boolean') {
        this.state.autoPlayNext = saved.autoPlayNext;
      }
      if (saved.drillPrefs && typeof saved.drillPrefs === 'object') {
        this.state.drillPrefs = normalizeDrillPrefs(saved.drillPrefs);
      }
      if (!this.isAnythingPlaying()) {
        if (saved.activeTrackId && hasRadioTrack(saved.activeTrackId)) {
          this.state.activeTrackId = saved.activeTrackId;
          this.state.currentTime = Number(this.positions[saved.activeTrackId] || 0);
          this.state.duration = Number(getRadioTrack(saved.activeTrackId)?.durationSec || 0);
        }
        if (['scenarios', 'grammar', 'drill'].includes(saved.activeTab)) {
          this.state.activeTab = saved.activeTab;
        }
      }
      this.state.updatedAt = savedUpdatedAt;
    }

    if (!this.state.drillPlaying) {
      this._refreshDrillQueue({ preserveCurrent: true });
    }
    this._notify('hydrated');
  }

  // ==================== ARENA ZERO-INTERFERENCE SUSPENSION ====================

  suspendForArena() {
    if (this.state.arenaSuspended) return;
    this._wasBarVisibleBeforeArena = Boolean(this.state.isBarVisible);
    this.state.arenaSuspended = true;

    // Silently pause both tracks without auto-toast
    if (this.audio && !this.audio.paused) {
      try {
        this.audio.pause();
      } catch {
        // ignore
      }
    }
    this.state.isPlaying = false;

    if (this.state.drillPlaying) {
      this._cancelDrillRuntime({ keepIndex: true });
    }

    this._setBarVisible(false, { forceHide: true });
    this._updateMediaSessionPlaybackState();
    this._notify('arena_suspend');
  }

  resumeFromArena() {
    if (!this.state.arenaSuspended) return;
    this.state.arenaSuspended = false;
    // Never auto-blast audio on exit; only restore paused mini bar if it was open before arena
    if (this._wasBarVisibleBeforeArena) {
      this._setBarVisible(true);
    }
    this._wasBarVisibleBeforeArena = false;
    this._notify('arena_resume');
  }

  // ==================== TRACK 1: BROADCAST <AUDIO> EVENTS ====================

  _bindAudioEvents() {
    const audio = this.audio;
    if (!audio) return;

    audio.addEventListener('loadstart', () => {
      this.state.isLoading = true;
      this._notify('loading');
    });

    audio.addEventListener('loadedmetadata', () => {
      const dur = Number(audio.duration);
      if (Number.isFinite(dur) && dur > 0) {
        this.state.duration = dur;
      }
      audio.playbackRate = this.state.playbackRate;
      if (this.pendingSeekSec !== null) {
        const target = Math.min(
          Math.max(0, this.pendingSeekSec),
          Math.max(0, (this.state.duration || 0) - 2)
        );
        this.pendingSeekSec = null;
        if (target > 1) {
          try {
            audio.currentTime = target;
            this.state.currentTime = target;
          } catch {
            // ignore
          }
        }
      }
      this._updateMediaSessionPosition();
      this._notify('metadata');
    });

    audio.addEventListener('canplay', () => {
      this.state.isLoading = false;
      this._notify('canplay');
    });

    audio.addEventListener('play', () => {
      // Enforce strict dual-track exclusion
      this._cancelDrillRuntime({ keepIndex: true });
      this.state.activeEngine = 'radio';
      this.state.isPlaying = true;
      this.state.isLoading = false;
      if (!this.state.arenaSuspended) {
        this._setBarVisible(true);
      }
      this._updateMediaSessionPlaybackState();
      this._updateMediaSessionMetadata();
      this._updateMediaSessionPosition();
      this._notify('play');
    });

    audio.addEventListener('pause', () => {
      this.state.isPlaying = false;
      this._updateMediaSessionPlaybackState();
      this._updateMediaSessionPosition();
      this._persistState({ scheduleSync: false });
      this._notify('pause');
    });

    audio.addEventListener('timeupdate', () => {
      if (this.isSeeking) return;
      const cur = Number(audio.currentTime) || 0;
      const dur = Number(audio.duration);
      this.state.currentTime = cur;
      if (Number.isFinite(dur) && dur > 0) {
        this.state.duration = dur;
      }

      const effDur = this.state.duration || getRadioTrack(this.state.activeTrackId)?.durationSec || 0;
      let justCompleted = false;
      if (
        this.state.activeTrackId &&
        effDur > 0 &&
        cur / effDur >= COMPLETE_RATIO &&
        !this.state.completedIds.has(this.state.activeTrackId)
      ) {
        this.state.completedIds.add(this.state.activeTrackId);
        justCompleted = true;
        this._persistState({ scheduleSync: true });
      }

      const now = Date.now();
      if (now - this.lastSaveAt >= SAVE_INTERVAL_MS) {
        this._persistState({ scheduleSync: false });
      }
      if (now - this.lastPosStateAt >= 4000) {
        this._updateMediaSessionPosition();
      }

      this._notify(justCompleted ? 'completed' : 'time');
    });

    audio.addEventListener('seeked', () => {
      this.state.currentTime = Number(audio.currentTime) || 0;
      this._updateMediaSessionPosition();
      this._persistState({ scheduleSync: false });
      this._notify('seek');
    });

    audio.addEventListener('ended', () => {
      const finishedId = this.state.activeTrackId;
      this.state.isPlaying = false;
      if (finishedId) {
        this.state.completedIds.add(finishedId);
        delete this.positions[finishedId];
      }
      this._persistState({ scheduleSync: true });

      if (this.state.sleepMode === 'end_of_track') {
        this.setSleepTimer('off', { silent: true });
        this._toast('本讲已播完，定时停播已自动暂停随身听。', 'info');
        this._updateMediaSessionPlaybackState();
        this._notify('ended');
        return;
      }

      if (this.state.autoPlayNext) {
        const next = this._getAdjacentTrack(1);
        if (next) {
          this.playTrack(next.id, { channel: this.state.queueChannel, restart: true });
          return;
        }
        this._toast('本频道 24 讲节目队列已全部听完！', 'success');
      }
      this._updateMediaSessionPlaybackState();
      this._notify('ended');
    });

    audio.addEventListener('error', () => {
      this.state.isPlaying = false;
      this.state.isLoading = false;
      this._updateMediaSessionPlaybackState();
      this._toast('音频暂不可用或网络加载中断，请稍后重试。', 'warn');
      this._notify('error');
    });
  }

  // ==================== MEDIA SESSION (LOCKSCREEN & BLUETOOTH) ====================

  _bindMediaSession() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const handlers = [
      ['play', () => this.resumeOrPlay()],
      ['pause', () => this.pause()],
      ['previoustrack', () => this.prevItem()],
      ['nexttrack', () => this.nextItem()],
      ['seekbackward', (details) => this.seekBy(-(Number(details?.seekOffset) || 15))],
      ['seekforward', (details) => this.seekBy(Number(details?.seekOffset) || 15)],
      [
        'seekto',
        (details) => {
          if (details && typeof details.seekTime === 'number' && this.state.activeEngine === 'radio') {
            this.seekTo(details.seekTime);
          }
        },
      ],
    ];
    for (const [action, handler] of handlers) {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // unsupported action in this browser
      }
    }
  }

  _updateMediaSessionMetadata() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (typeof MediaMetadata === 'undefined') return;
    const track = getRadioTrack(this.state.activeTrackId);
    if (!track) return;
    try {
      const cover = getMediaSessionArtworkUrl(track.channel);
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: `${getChannelDisplayName(track.channel)} · ${track.groupName}`,
        album: '词锋对决 · 双轨随身听',
        artwork: cover ? [{ src: cover, sizes: '512x512', type: 'image/png' }] : [],
      });
    } catch {
      // ignore MediaMetadata errors
    }
  }

  _updateMediaSessionPlaybackState() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = this.state.isPlaying
        ? 'playing'
        : this.state.activeTrackId
          ? 'paused'
          : 'none';
    } catch {
      // ignore
    }
  }

  _updateMediaSessionPosition() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (typeof navigator.mediaSession.setPositionState !== 'function') return;
    const dur = Number(this.audio?.duration);
    const pos = Number(this.audio?.currentTime);
    if (!Number.isFinite(dur) || dur <= 0 || !Number.isFinite(pos) || pos < 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: dur,
        playbackRate: this.state.playbackRate || 1,
        position: Math.min(pos, dur),
      });
      this.lastPosStateAt = Date.now();
    } catch {
      // ignore out-of-range errors
    }
  }

  // ==================== TRACK 1: PUBLIC BROADCAST CONTROLS ====================

  _getQueue() {
    return getChannelTracks(this.state.queueChannel);
  }

  _getAdjacentTrack(offset) {
    let queue = this._getQueue();
    if (!queue.length) queue = RADIO_TRACKS;
    if (!queue.length) return null;
    const idx = queue.findIndex((t) => t.id === this.state.activeTrackId);
    if (idx < 0) return queue[0];
    const nextIdx = idx + offset;
    if (nextIdx < 0 || nextIdx >= queue.length) return null;
    return queue[nextIdx];
  }

  async playTrack(trackId, { channel = null, restart = false, openBar = true, openDrawer = false } = {}) {
    if (!RADIO_TRACKS.length) {
      this._toast('电台节目清单正在就绪中，请稍候。', 'info');
      return;
    }
    const track = getRadioTrack(trackId) || RADIO_TRACKS[0];
    if (!track || !this.audio) return;

    // Mutual exclusion: stop Track 2 Drill immediately
    this._cancelDrillRuntime({ keepIndex: true });
    this.state.activeEngine = 'radio';

    if (channel && ['all', 'scenarios', 'grammar'].includes(channel)) {
      this.state.queueChannel = channel;
    } else {
      this.state.queueChannel = track.channel;
    }

    if (track.channel === 'scenarios' || track.channel === 'grammar') {
      this.state.activeTab = track.channel;
    }

    const isSameTrack = this.state.activeTrackId === track.id && Boolean(this.audio.src);
    this.state.activeTrackId = track.id;
    this.state.scriptExpanded = false;

    if (openBar && !this.state.arenaSuspended) {
      this._setBarVisible(true);
    }
    if (openDrawer) {
      this.openDrawer(track.channel);
    }

    if (!isSameTrack) {
      const savedPos = restart ? 0 : Number(this.positions[track.id] || 0);
      const trackDur = Number(track.durationSec) || 0;
      const resumePos =
        savedPos > 2 && (trackDur === 0 || savedPos < trackDur - 5) ? savedPos : 0;

      this.state.currentTime = resumePos;
      this.state.duration = trackDur;
      this.pendingSeekSec = resumePos > 0 ? resumePos : null;
      this.state.isLoading = true;
      this.audio.src = track.audioUrl;
      this.audio.load();
    } else if (restart) {
      try {
        this.audio.currentTime = 0;
        this.state.currentTime = 0;
      } catch {
        // ignore
      }
    }

    this.audio.playbackRate = this.state.playbackRate;
    this._updateMediaSessionMetadata();
    this._persistState({ scheduleSync: true });
    this._notify('track');

    try {
      await this.audio.play();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      this.state.isPlaying = false;
      this.state.isLoading = false;
      this._notify('pause');
      if (err && err.name === 'NotAllowedError') {
        this._toast('浏览器拦截了自动播放，请再次点击播放按钮。', 'warn');
      }
    }
  }

  toggleTrack(trackId, opts = {}) {
    if (
      this.state.activeEngine === 'radio' &&
      this.state.activeTrackId === trackId &&
      this.state.isPlaying
    ) {
      this.pause();
      return;
    }
    if (
      this.state.activeEngine === 'radio' &&
      this.state.activeTrackId === trackId &&
      this.audio?.src &&
      !this.state.isPlaying
    ) {
      this.resumeOrPlay();
      return;
    }
    this.playTrack(trackId, opts);
  }

  playChannel(channelId = 'all') {
    const ch = ['all', 'scenarios', 'grammar'].includes(channelId) ? channelId : 'all';
    const list = getChannelTracks(ch);
    if (!list.length) {
      this._toast('当前频道暂无可播放节目。', 'info');
      return;
    }
    if (ch === 'scenarios' || ch === 'grammar') {
      this.state.activeTab = ch;
    }
    this.state.queueChannel = ch;

    const active = getRadioTrack(this.state.activeTrackId);
    if (
      this.state.activeEngine === 'radio' &&
      active &&
      (ch === 'all' || active.channel === ch) &&
      this.state.isPlaying
    ) {
      this.pause();
      return;
    }
    if (
      this.state.activeEngine === 'radio' &&
      active &&
      (ch === 'all' || active.channel === ch) &&
      this.audio?.src
    ) {
      this.resumeOrPlay();
      return;
    }

    // Resume saved track in this channel if unfinished, else first unplayed
    if (active && (ch === 'all' || active.channel === ch) && !this.state.completedIds.has(active.id)) {
      this.playTrack(active.id, { channel: ch });
      return;
    }
    const nextUnplayed = list.find((t) => !this.state.completedIds.has(t.id)) || list[0];
    this.playTrack(nextUnplayed.id, { channel: ch });
  }

  resumeFromBreakpoint() {
    const active = getRadioTrack(this.state.activeTrackId);
    if (active && !this.state.completedIds.has(active.id)) {
      this.playTrack(active.id, { channel: active.channel });
      return;
    }
    const nextUnplayed = RADIO_TRACKS.find((t) => !this.state.completedIds.has(t.id)) || RADIO_TRACKS[0];
    if (nextUnplayed) {
      this.playTrack(nextUnplayed.id, { channel: 'all' });
    }
  }

  // ==================== TRACK 2: PERSONAL VOCAB DRILL ENGINE ====================

  _collectWordsForSource(sourceId) {
    const enrichments = safeParseJson(STORAGE_AI_ENRICHMENTS, {});
    this.drillSourceFallbackNote = '';

    const dedupe = (rawList) => {
      const out = [];
      const seen = new Set();
      for (const item of rawList || []) {
        const norm = normalizeWordItem(item, enrichments);
        if (!norm || seen.has(norm.key)) continue;
        seen.add(norm.key);
        out.push(norm);
      }
      return out;
    };

    if (sourceId === 'mistakes') {
      const map = safeParseJson(STORAGE_MISTAKES, {});
      const raw = Object.values(map && typeof map === 'object' ? map : {}).sort((a, b) => {
        const diff = (Number(b?.wrongCount) || 0) - (Number(a?.wrongCount) || 0);
        if (diff !== 0) return diff;
        return (Number(b?.updatedAt) || 0) - (Number(a?.updatedAt) || 0);
      });
      const list = dedupe(raw.map((w) => ({ ...w, sourceLabel: `错词 ×${w.wrongCount || 1}` })));
      if (list.length > 0) return list;
      this.drillSourceFallbackNote = '错词熔炉当前已清零，已自动回退到高频考纲精选词供磨耳朵试听。';
      return dedupe(FALLBACK_CORE_WORDS.map((w) => ({ ...w, sourceLabel: '高频精选回退' })));
    }

    if (sourceId === 'srs') {
      let raw = [];
      try {
        if (typeof this.callbacks.getSrsWords === 'function') {
          raw = this.callbacks.getSrsWords() || [];
        }
      } catch {
        raw = [];
      }
      if (!raw.length) {
        const srsData = safeParseJson(STORAGE_SRS, {});
        const wordsMap = srsData?.words && typeof srsData.words === 'object' ? srsData.words : {};
        const now = Date.now();
        raw = Object.values(wordsMap).sort((a, b) => {
          const aDue = (Number(a?.nextReviewAt) || 0) <= now ? 1 : 0;
          const bDue = (Number(b?.nextReviewAt) || 0) <= now ? 1 : 0;
          if (aDue !== bDue) return bDue - aDue;
          return (Number(a?.stage) || 0) - (Number(b?.stage) || 0);
        });
      }
      const list = dedupe(
        raw.map((w) => ({
          ...w,
          sourceLabel: w.isDue ? 'SRS 今日到期' : `SRS 第 ${Number(w.stage) || 0} 阶`,
        }))
      );
      if (list.length > 0) return list.slice(0, 40);
      this.drillSourceFallbackNote = '暂无 SRS 追踪词汇（完成任意一局对决即可建档），已回退高频考纲精选词。';
      return dedupe(FALLBACK_CORE_WORDS.map((w) => ({ ...w, sourceLabel: '高频精选回退' })));
    }

    if (sourceId === 'daily') {
      let raw = [];
      try {
        if (typeof this.callbacks.getDailyWords === 'function') {
          raw = this.callbacks.getDailyWords() || [];
        }
      } catch {
        raw = [];
      }
      const list = dedupe(raw.map((w) => ({ ...w, sourceLabel: '今日同卷' })));
      if (list.length > 0) return list;
      this.drillSourceFallbackNote = '今日同卷词表加载中，已临时使用高频精选词。';
      return dedupe(FALLBACK_CORE_WORDS.map((w) => ({ ...w, sourceLabel: '高频精选回退' })));
    }

    if (sourceId === 'current') {
      let raw = [];
      try {
        if (typeof this.callbacks.getCurrentUnitWords === 'function') {
          raw = this.callbacks.getCurrentUnitWords() || [];
        }
      } catch {
        raw = [];
      }
      const list = dedupe(raw.map((w) => ({ ...w, sourceLabel: '当前关卡' })));
      if (list.length > 0) return list;
      this.drillSourceFallbackNote = '当前关卡词表为空，已回退常用高频词。';
      return dedupe(FALLBACK_CORE_WORDS.map((w) => ({ ...w, sourceLabel: '高频精选回退' })));
    }

    if (sourceId === 'custom') {
      const decks = safeParseJson(STORAGE_CUSTOM_DECKS, []);
      const combined = [];
      if (Array.isArray(decks)) {
        for (const deck of decks) {
          if (!deck || !Array.isArray(deck.words)) continue;
          for (const w of deck.words) {
            combined.push({ ...w, sourceLabel: deck.title ? `自建 · ${deck.title}` : '自建词单' });
          }
        }
      }
      if (enrichments && typeof enrichments === 'object') {
        for (const [k, v] of Object.entries(enrichments)) {
          if (!v || typeof v !== 'object') continue;
          combined.push({
            word: v.word || k,
            phonetic: v.phonetic || '',
            pos: v.pos || '',
            zh: v.zh || '',
            example: v.example || '',
            exampleZh: v.exampleZh || '',
            tip: v.mnemonic || v.tip || '',
            sourceLabel: 'AI 精讲笔记',
          });
        }
      }
      const list = dedupe(combined);
      if (list.length > 0) return list.slice(0, 60);
      this.drillSourceFallbackNote = '暂无自建词单或 AI 精讲词汇，已回退高频考纲精选词。';
      return dedupe(FALLBACK_CORE_WORDS.map((w) => ({ ...w, sourceLabel: '高频精选回退' })));
    }

    return dedupe(FALLBACK_CORE_WORDS);
  }

  _getSourceCountBadge(sourceId) {
    if (sourceId === 'mistakes') {
      const map = safeParseJson(STORAGE_MISTAKES, {});
      return Object.keys(map && typeof map === 'object' ? map : {}).length;
    }
    if (sourceId === 'srs') {
      try {
        if (typeof this.callbacks.getSrsDueCount === 'function') {
          return Number(this.callbacks.getSrsDueCount()) || 0;
        }
      } catch {
        // ignore
      }
      const srsData = safeParseJson(STORAGE_SRS, {});
      const wordsMap = srsData?.words && typeof srsData.words === 'object' ? srsData.words : {};
      const now = Date.now();
      return Object.values(wordsMap).filter((w) => (Number(w?.nextReviewAt) || 0) <= now).length;
    }
    if (sourceId === 'daily') {
      try {
        const list = this.callbacks.getDailyWords?.();
        return Array.isArray(list) ? list.length : 6;
      } catch {
        return 6;
      }
    }
    if (sourceId === 'current') {
      try {
        const list = this.callbacks.getCurrentUnitWords?.();
        return Array.isArray(list) ? list.length : 0;
      } catch {
        return 0;
      }
    }
    if (sourceId === 'custom') {
      const decks = safeParseJson(STORAGE_CUSTOM_DECKS, []);
      const enrichments = safeParseJson(STORAGE_AI_ENRICHMENTS, {});
      const deckWords = Array.isArray(decks)
        ? decks.reduce((sum, d) => sum + (Array.isArray(d?.words) ? d.words.length : 0), 0)
        : 0;
      const aiCount = enrichments && typeof enrichments === 'object' ? Object.keys(enrichments).length : 0;
      return deckWords + aiCount;
    }
    return 0;
  }

  _refreshDrillQueue({ preserveCurrent = false } = {}) {
    const prevKey = preserveCurrent ? this.drillQueue[this.state.drillIndex]?.key : null;
    let list = this._collectWordsForSource(this.state.drillPrefs.source);

    if (this.state.drillPrefs.shuffle && list.length > 1) {
      const copy = [...list];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      list = copy;
    }

    this.drillQueue = list;
    if (prevKey) {
      const foundIdx = list.findIndex((w) => w.key === prevKey);
      this.state.drillIndex = foundIdx >= 0 ? foundIdx : 0;
    } else {
      this.state.drillIndex = Math.min(this.state.drillIndex, Math.max(0, list.length - 1));
    }
  }

  _clearDrillTimers() {
    for (const id of this.drillTimers) {
      clearTimeout(id);
    }
    this.drillTimers.clear();
  }

  _cancelDrillRuntime({ keepIndex = true } = {}) {
    this.drillGen += 1;
    this._clearDrillTimers();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    this.state.drillPlaying = false;
    this.state.drillStepLabel = '已暂停';
    if (!keepIndex) {
      this.state.drillIndex = 0;
    }
  }

  _sleepWithToken(ms, token) {
    return new Promise((resolve) => {
      if (this.drillGen !== token) {
        resolve(false);
        return;
      }
      const timerId = setTimeout(() => {
        this.drillTimers.delete(timerId);
        resolve(this.drillGen === token);
      }, Math.max(40, ms));
      this.drillTimers.add(timerId);
    });
  }

  _pickSpeechVoice(langPrefix) {
    if (typeof window === 'undefined' || !window.speechSynthesis) return null;
    try {
      const voices = window.speechSynthesis.getVoices() || [];
      if (!voices.length) return null;
      const lower = langPrefix.toLowerCase();
      const exact = voices.find((v) => String(v.lang || '').toLowerCase() === lower);
      if (exact) return exact;
      const base = lower.split('-')[0];
      return voices.find((v) => String(v.lang || '').toLowerCase().startsWith(base)) || null;
    } catch {
      return null;
    }
  }

  _speakWithToken(text, lang, rate, token) {
    return new Promise((resolve) => {
      if (this.drillGen !== token) {
        resolve(false);
        return;
      }
      const clean = String(text || '').trim();
      if (!clean) {
        resolve(true);
        return;
      }

      const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
      const Utter = typeof window !== 'undefined' ? window.SpeechSynthesisUtterance : null;

      // Fallback timer in environments without SpeechSynthesis (e.g. headless browsers)
      const estMs = Math.min(9000, Math.max(900, Math.round((clean.length * 95) / Math.max(0.6, rate))));

      if (!synth || !Utter) {
        this._sleepWithToken(Math.min(estMs, 1800), token).then(resolve);
        return;
      }

      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (safetyTimer) {
          clearTimeout(safetyTimer);
          this.drillTimers.delete(safetyTimer);
        }
        resolve(this.drillGen === token);
      };

      const safetyTimer = setTimeout(finish, estMs + 3200);
      this.drillTimers.add(safetyTimer);

      try {
        synth.cancel();
        const u = new Utter(clean);
        u.lang = lang;
        u.rate = rate;
        const voice = this._pickSpeechVoice(lang);
        if (voice) u.voice = voice;
        u.onend = finish;
        u.onerror = finish;
        synth.speak(u);
      } catch {
        finish();
      }
    });
  }

  async _runDrillLoop(token) {
    while (this.drillGen === token && this.state.drillPlaying) {
      if (!this.drillQueue.length) {
        this._refreshDrillQueue({ preserveCurrent: false });
      }
      if (!this.drillQueue.length) {
        this._cancelDrillRuntime({ keepIndex: true });
        this._notify('drill_empty');
        return;
      }

      if (this.state.drillIndex >= this.drillQueue.length) {
        this.state.drillIndex = 0;
      }

      const item = this.drillQueue[this.state.drillIndex];
      const prefs = this.state.drillPrefs;
      const accent = prefs.accent || 'en-US';
      const rate = Number(prefs.rate) || 0.9;
      const pauseMs = Math.round((Number(prefs.pauseSec) || 1.5) * 1000);
      const repeats = Math.max(1, Math.min(3, Number(prefs.repeatCount) || 2));

      // Step 1: Pronounce English word N times with short gap
      for (let r = 1; r <= repeats; r++) {
        if (this.drillGen !== token) return;
        this.state.drillStepLabel = repeats > 1 ? `朗读单词 (${r}/${repeats})` : '朗读单词';
        this._notify('drill_step');
        const ok = await this._speakWithToken(item.word, accent, rate, token);
        if (!ok) return;
        if (r < repeats) {
          const waited = await this._sleepWithToken(420, token);
          if (!waited) return;
        }
      }

      // Step 2: Shadowing pause
      if (prefs.mode === 'sprint') {
        this.state.drillStepLabel = '短停顿';
        this._notify('drill_step');
        const waited = await this._sleepWithToken(Math.min(700, Math.round(pauseMs * 0.5)), token);
        if (!waited) return;
      } else {
        this.state.drillStepLabel = `跟读留白 (${prefs.pauseSec}s)`;
        this._notify('drill_step');
        const waited = await this._sleepWithToken(pauseMs, token);
        if (!waited) return;
      }

      // Step 3: Chinese meaning (standard & sprint)
      if (prefs.mode !== 'immersion' && item.zh) {
        const cleanZh = cleanSpeechChinese(item.zh);
        if (cleanZh) {
          this.state.drillStepLabel = '中文释义';
          this._notify('drill_step');
          const ok = await this._speakWithToken(cleanZh, 'zh-CN', Math.min(1.18, rate + 0.12), token);
          if (!ok) return;
          const waited = await this._sleepWithToken(380, token);
          if (!waited) return;
        }
      }

      // Step 4: English example sentence (standard & immersion)
      if (prefs.mode !== 'sprint' && item.example) {
        this.state.drillStepLabel = '例句听读';
        this._notify('drill_step');
        const ok = await this._speakWithToken(item.example, accent, Math.max(0.75, rate - 0.04), token);
        if (!ok) return;
      }

      // Sleep timer: stop after finishing current word
      if (this.state.sleepMode === 'end_of_track') {
        this.setSleepTimer('off', { silent: true });
        this._cancelDrillRuntime({ keepIndex: true });
        this._toast('本词已播完，定时停播已自动暂停磨耳朵。', 'info');
        this._notify('drill_pause');
        return;
      }

      // Inter-word breath pause
      this.state.drillStepLabel = '准备下一词…';
      this._notify('drill_step');
      const gapOk = await this._sleepWithToken(prefs.mode === 'sprint' ? 520 : 880, token);
      if (!gapOk) return;

      // Advance index
      if (this.state.drillIndex + 1 < this.drillQueue.length) {
        this.state.drillIndex += 1;
      } else {
        this.state.drillIndex = 0;
        if (this.state.drillPrefs.shuffle && this.drillQueue.length > 1) {
          this._refreshDrillQueue({ preserveCurrent: false });
        }
      }
      this._notify('drill_next');
    }
  }

  startDrill({ source = null, openDrawer = false, restart = false } = {}) {
    // Mutual exclusion: pause Track 1 <audio> immediately
    if (this.audio && !this.audio.paused) {
      try {
        this.audio.pause();
      } catch {
        // ignore
      }
    }
    this.state.isPlaying = false;
    this.state.activeEngine = 'drill';
    this.state.activeTab = 'drill';

    if (source && Object.prototype.hasOwnProperty.call(DRILL_SOURCE_META, source)) {
      this.state.drillPrefs.source = source;
      restart = true;
    }

    this._cancelDrillRuntime({ keepIndex: !restart });
    this._refreshDrillQueue({ preserveCurrent: !restart });
    if (restart) {
      this.state.drillIndex = 0;
    }

    if (!this.state.arenaSuspended) {
      this._setBarVisible(true);
    }
    if (openDrawer) {
      this.openDrawer('drill');
    }

    this.state.drillPlaying = true;
    this.state.drillStepLabel = '准备朗读…';
    const token = ++this.drillGen;
    this._persistState({ scheduleSync: true });
    this._notify('drill_play');
    this._runDrillLoop(token);
  }

  pauseDrill() {
    this._cancelDrillRuntime({ keepIndex: true });
    this._notify('drill_pause');
  }

  setDrillSource(sourceId, { autoStart = false } = {}) {
    if (!Object.prototype.hasOwnProperty.call(DRILL_SOURCE_META, sourceId)) return;
    const wasPlaying = this.state.drillPlaying;
    this.state.drillPrefs.source = sourceId;
    this._cancelDrillRuntime({ keepIndex: false });
    this._refreshDrillQueue({ preserveCurrent: false });
    this._persistState({ scheduleSync: true });
    if (wasPlaying || autoStart) {
      this.startDrill({ source: sourceId, restart: true });
    } else {
      this._notify('drill_source');
    }
  }

  updateDrillPref(key, value) {
    const next = normalizeDrillPrefs({ ...this.state.drillPrefs, [key]: value });
    const prevShuffle = this.state.drillPrefs.shuffle;
    this.state.drillPrefs = next;

    if (key === 'shuffle' && next.shuffle !== prevShuffle) {
      this._refreshDrillQueue({ preserveCurrent: true });
    }

    this._persistState({ scheduleSync: true });

    // Restart current word smoothly if currently playing so new mode/rate/accent takes effect right away
    if (this.state.activeEngine === 'drill' && this.state.drillPlaying) {
      const token = ++this.drillGen;
      this._clearDrillTimers();
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // ignore
      }
      this._notify('drill_pref');
      this._runDrillLoop(token);
    } else {
      this._notify('drill_pref');
    }
  }

  jumpDrillIndex(idx) {
    if (!this.drillQueue.length) return;
    const target = Math.max(0, Math.min(this.drillQueue.length - 1, Number(idx) || 0));
    this.state.drillIndex = target;
    if (this.state.activeEngine === 'drill' && this.state.drillPlaying) {
      this.startDrill({ restart: false });
    } else {
      this.state.activeEngine = 'drill';
      this.startDrill({ restart: false });
    }
  }

  nextDrillWord() {
    if (!this.drillQueue.length) return;
    this.state.drillIndex = (this.state.drillIndex + 1) % this.drillQueue.length;
    if (this.state.drillPlaying) {
      this.startDrill({ restart: false });
    } else {
      this._notify('drill_next');
    }
  }

  prevDrillWord() {
    if (!this.drillQueue.length) return;
    this.state.drillIndex =
      (this.state.drillIndex - 1 + this.drillQueue.length) % this.drillQueue.length;
    if (this.state.drillPlaying) {
      this.startDrill({ restart: false });
    } else {
      this._notify('drill_prev');
    }
  }

  markCurrentDrillWordMastered() {
    const item = this.drillQueue[this.state.drillIndex];
    if (!item) return;
    this.drillMasteredWords.add(item.key);
    try {
      this.callbacks.onMarkWordMastered?.(item);
    } catch {
      // ignore
    }
    this._toast(`✓ 已将「${item.word}」标为已掌握`, 'success');
    this._notify('drill_action');
  }

  addCurrentDrillWordToMistakes() {
    const item = this.drillQueue[this.state.drillIndex];
    if (!item) return;
    this.drillMistakeWords.add(item.key);
    try {
      this.callbacks.onAddWordToMistakes?.(item);
    } catch {
      // ignore
    }
    this._toast(`+ 已将「${item.word}」收录进错词熔炉`, 'info');
    this._notify('drill_action');
  }

  // ==================== UNIFIED PLAYBACK & SHARED CONTROLS ====================

  async resumeOrPlay() {
    if (this.state.activeEngine === 'drill') {
      this.startDrill({ restart: false });
      return;
    }
    if (!RADIO_TRACKS.length) {
      this._toast('电台节目清单正在就绪中，请稍候。', 'info');
      return;
    }
    if (!this.state.activeTrackId || !this.audio?.src) {
      const fallback = this.state.activeTrackId || RADIO_TRACKS[0].id;
      await this.playTrack(fallback, { channel: this.state.queueChannel });
      return;
    }
    this._cancelDrillRuntime({ keepIndex: true });
    if (!this.state.arenaSuspended) {
      this._setBarVisible(true);
    }
    try {
      this.audio.playbackRate = this.state.playbackRate;
      await this.audio.play();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      this.state.isPlaying = false;
      this._notify('pause');
    }
  }

  pause() {
    if (this.state.activeEngine === 'drill') {
      this.pauseDrill();
      return;
    }
    if (this.audio && !this.audio.paused) {
      this.audio.pause();
    } else {
      this.state.isPlaying = false;
      this._notify('pause');
    }
  }

  togglePlayPause() {
    if (this.isAnythingPlaying()) {
      this.pause();
    } else {
      this.resumeOrPlay();
    }
  }

  stopAndHide() {
    if (this.audio && !this.audio.paused) {
      this.audio.pause();
    }
    this.state.isPlaying = false;
    this._cancelDrillRuntime({ keepIndex: true });
    this._clearSleepInterval();
    this.state.sleepMode = 'off';
    this.state.sleepRemainingSec = 0;
    this._setBarVisible(false);
    this._persistState({ scheduleSync: false });
    this._updateMediaSessionPlaybackState();
    this._notify('stop');
  }

  nextItem() {
    if (this.state.activeEngine === 'drill') {
      this.nextDrillWord();
      return;
    }
    this.nextTrack();
  }

  prevItem() {
    if (this.state.activeEngine === 'drill') {
      this.prevDrillWord();
      return;
    }
    this.prevTrack();
  }

  nextTrack() {
    const next = this._getAdjacentTrack(1);
    if (next) {
      this.playTrack(next.id, { channel: this.state.queueChannel, restart: true });
    } else {
      this._toast('已经是本频道最后一讲。', 'info');
    }
  }

  prevTrack() {
    if ((this.state.currentTime || 0) > 6 && this.audio?.src) {
      this.seekTo(0);
      return;
    }
    const prev = this._getAdjacentTrack(-1);
    if (prev) {
      this.playTrack(prev.id, { channel: this.state.queueChannel, restart: true });
    } else {
      this.seekTo(0);
    }
  }

  seekBy(deltaSec) {
    if (this.state.activeEngine === 'drill') {
      if (deltaSec < 0) this.prevDrillWord();
      else this.nextDrillWord();
      return;
    }
    if (!this.audio) return;
    const dur =
      Number(this.audio.duration) ||
      this.state.duration ||
      getRadioTrack(this.state.activeTrackId)?.durationSec ||
      0;
    const base = Number(this.audio.currentTime) || this.state.currentTime || 0;
    const target = Math.max(0, dur > 0 ? Math.min(dur, base + deltaSec) : base + deltaSec);
    this.seekTo(target);
  }

  seekTo(sec) {
    if (this.state.activeEngine !== 'radio') return;
    const dur =
      Number(this.audio?.duration) ||
      this.state.duration ||
      getRadioTrack(this.state.activeTrackId)?.durationSec ||
      0;
    const clamped = Math.max(
      0,
      dur > 0 ? Math.min(dur, Number(sec) || 0) : Math.max(0, Number(sec) || 0)
    );
    this.state.currentTime = clamped;
    if (this.audio && this.audio.src && this.audio.readyState >= 1) {
      try {
        this.audio.currentTime = clamped;
      } catch {
        this.pendingSeekSec = clamped;
      }
    } else {
      this.pendingSeekSec = clamped;
    }
    this._updateMediaSessionPosition();
    this._persistState({ scheduleSync: false });
    this._notify('seek');
  }

  cycleSpeed() {
    if (this.state.activeEngine === 'drill') {
      const idx = DRILL_RATE_STEPS.indexOf(this.state.drillPrefs.rate);
      const nextRate = DRILL_RATE_STEPS[(idx + 1) % DRILL_RATE_STEPS.length];
      this.updateDrillPref('rate', nextRate);
      this._toast(`磨耳朵语速已切换为 ${this._formatRateLabel(nextRate)}`, 'info');
      return;
    }
    const idx = RADIO_SPEED_STEPS.indexOf(this.state.playbackRate);
    const nextRate = RADIO_SPEED_STEPS[(idx + 1) % RADIO_SPEED_STEPS.length];
    this.setSpeed(nextRate);
  }

  setSpeed(rate) {
    const r = RADIO_SPEED_STEPS.includes(Number(rate)) ? Number(rate) : 1.0;
    this.state.playbackRate = r;
    if (this.audio) this.audio.playbackRate = r;
    this._updateMediaSessionPosition();
    this._persistState({ scheduleSync: true });
    this._toast(`电台倍速已切换为 ${this._formatRateLabel(r)}`, 'info');
    this._notify('speed');
  }

  _clearSleepInterval() {
    if (this.sleepInterval) {
      clearInterval(this.sleepInterval);
      this.sleepInterval = null;
    }
  }

  cycleSleepTimer() {
    const idx = SLEEP_STEPS.indexOf(this.state.sleepMode);
    const nextMode = SLEEP_STEPS[(idx + 1) % SLEEP_STEPS.length];
    this.setSleepTimer(nextMode);
  }

  setSleepTimer(mode, { silent = false } = {}) {
    this._clearSleepInterval();
    const valid = SLEEP_STEPS.includes(mode) ? mode : 'off';
    this.state.sleepMode = valid;

    if (valid === '15m' || valid === '30m') {
      this.state.sleepRemainingSec = valid === '15m' ? 900 : 1800;
      this.sleepInterval = setInterval(() => {
        if (this.state.sleepRemainingSec <= 1) {
          this._clearSleepInterval();
          this.state.sleepMode = 'off';
          this.state.sleepRemainingSec = 0;
          this.pause();
          this._toast('定时停播时间到，词锋随身听已自动暂停。', 'info');
          this._notify('sleep');
          return;
        }
        this.state.sleepRemainingSec -= 1;
        this._notify('sleep');
      }, 1000);
      if (!silent) {
        this._toast(`已开启定时停播：${valid === '15m' ? '15 分钟后' : '30 分钟后'}自动暂停`, 'info');
      }
    } else if (valid === 'end_of_track') {
      this.state.sleepRemainingSec = 0;
      if (!silent) {
        this._toast(
          this.state.activeEngine === 'drill'
            ? '已开启定时停播：播完当前单词后自动暂停'
            : '已开启定时停播：播完本讲后自动暂停',
          'info'
        );
      }
    } else {
      this.state.sleepRemainingSec = 0;
      if (!silent) this._toast('已关闭定时停播', 'info');
    }
    this._notify('sleep');
  }

  toggleAutoPlayNext() {
    this.state.autoPlayNext = !this.state.autoPlayNext;
    this._persistState({ scheduleSync: true });
    this._toast(
      this.state.autoPlayNext ? '已开启自动连播：本讲结束自动衔接下一讲' : '已关闭自动连播：播完本讲即停',
      'info'
    );
    this._notify('autonext');
  }

  setActiveTab(tabId) {
    const valid = ['scenarios', 'grammar', 'drill'].includes(tabId) ? tabId : 'scenarios';
    this.state.activeTab = valid;
    if (valid === 'drill' && !this.state.drillPlaying) {
      this._refreshDrillQueue({ preserveCurrent: true });
    }
    this._persistState({ scheduleSync: false });
    this._notify('tab');
  }

  toggleScriptExpanded() {
    this.state.scriptExpanded = !this.state.scriptExpanded;
    this._notify('script');
  }

  openDrawer(tab = null) {
    if (tab && ['scenarios', 'grammar', 'drill'].includes(tab)) {
      this.state.activeTab = tab;
    }
    if (this.state.activeTab === 'drill' && !this.state.drillPlaying) {
      this._refreshDrillQueue({ preserveCurrent: true });
    }
    if (typeof this.callbacks.onOpenDrawer === 'function') {
      this.callbacks.onOpenDrawer();
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('lexiblade:open-drawer', { detail: { name: 'radio' } }));
    }
    this.renderDrawer();
  }

  closeDrawer() {
    if (typeof this.callbacks.onCloseDrawer === 'function') {
      this.callbacks.onCloseDrawer();
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('lexiblade:close-drawers'));
    }
  }

  jumpToTrackSource(trackId) {
    const track = getRadioTrack(trackId || this.state.activeTrackId);
    if (!track) return;
    this.closeDrawer();
    if (typeof this.callbacks.onJumpToTarget === 'function') {
      this.callbacks.onJumpToTarget(track);
    }
  }

  // ==================== MINI PLAYER BAR DOM (#lb-radio-bar) ====================

  _setBarVisible(visible, { forceHide = false } = {}) {
    const next = !forceHide && !this.state.arenaSuspended && Boolean(visible);
    this.state.isBarVisible = next;
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('has-radio-bar', next);
    }
    if (this.barEl) {
      this.barEl.classList.toggle('is-visible', next);
      this.barEl.setAttribute('aria-hidden', String(!next));
    }
  }

  _syncTopbarIndicator() {
    if (typeof document === 'undefined') return;
    const btn = document.getElementById('btn-topbar-radio');
    if (btn) {
      btn.classList.toggle('is-playing', this.isAnythingPlaying());
    }
  }

  _mountMiniBar() {
    if (typeof document === 'undefined') return;
    let host = document.getElementById('lb-radio-bar-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'lb-radio-bar-host';
      document.body.appendChild(host);
    }

    host.innerHTML = `
      <div id="lb-radio-bar" class="lb-radio-bar" role="region" aria-label="词锋随身听迷你控制条" aria-hidden="true">
        <div class="lb-bar-seek-wrap" data-bar-seek role="slider" aria-label="播放进度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" tabindex="0">
          <div class="lb-bar-seek-track">
            <div class="lb-bar-seek-fill" data-bar-fill></div>
            <div class="lb-bar-seek-thumb" data-bar-thumb></div>
          </div>
        </div>

        <div class="lb-bar-inner">
          <button type="button" class="lb-bar-meta" data-bar-action="open-drawer" title="展开词锋随身听抽屉 (Alt+R)">
            <span class="lb-channel-pill is-scenarios" data-bar-channel>情景剧</span>
            <span class="lb-bar-titles">
              <span class="lb-bar-title" data-bar-title>词锋对决 · 双轨随身听</span>
              <span class="lb-bar-sub">
                <span data-bar-sub>24 讲精品电台 & 私人词单磨耳朵</span>
                <span class="lb-bar-sub-mobile-time" data-bar-time-mobile></span>
              </span>
            </span>
          </button>

          <div class="lb-bar-controls">
            <button type="button" class="lb-util-btn lb-bar-mobile-side" data-bar-action="speed" title="切换倍速" aria-label="切换倍速">
              <span data-bar-speed-mobile>1.0x</span>
            </button>

            <button type="button" class="lb-ctrl-btn" data-bar-action="back" title="后退 15 秒" aria-label="后退 15 秒">
              <span data-bar-back-icon style="display:inline-flex;">${ICONS.back15}</span>
            </button>

            <button type="button" class="lb-ctrl-btn lb-ctrl-btn-play" data-bar-action="toggle" title="播放 / 暂停" aria-label="播放或暂停">
              <span data-bar-play-icon style="display:inline-flex;">${ICONS.play}</span>
            </button>

            <button type="button" class="lb-ctrl-btn" data-bar-action="next" title="下一讲" aria-label="下一讲">
              ${ICONS.next}
            </button>

            <button type="button" class="lb-util-btn lb-bar-mobile-side" data-bar-action="sleep" title="定时停播" aria-label="定时停播">
              ${ICONS.moon}
              <span data-bar-sleep-mobile>定时</span>
            </button>
          </div>

          <div class="lb-bar-utils">
            <span class="lb-bar-time" data-bar-time>00:00 / 00:00</span>

            <button type="button" class="lb-util-btn lb-btn-speed-desktop" data-bar-action="speed" title="切换播放倍速">
              <span data-bar-speed>1.0x</span>
            </button>

            <button type="button" class="lb-util-btn lb-btn-sleep-desktop" data-bar-action="sleep" title="定时停播（关闭 / 15分 / 30分 / 播完本讲）">
              ${ICONS.moon}
              <span class="lb-util-label-desktop" data-bar-sleep-label>定时</span>
              <span class="lb-sleep-badge" data-bar-sleep-badge hidden></span>
            </button>

            <button type="button" class="lb-util-btn" data-bar-action="open-drawer" title="打开随身听抽屉" aria-label="打开随身听抽屉">
              ${ICONS.list}
              <span class="lb-util-label-desktop">节目单</span>
            </button>

            <button type="button" class="lb-util-btn lb-util-btn-icon" data-bar-action="close" title="停止并隐藏迷你条" aria-label="停止并隐藏迷你条">
              ${ICONS.close}
            </button>
          </div>
        </div>
      </div>
    `;

    this.barEl = host.querySelector('#lb-radio-bar');
    if (!this.barEl) return;

    this.barEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bar-action]');
      if (!btn) return;
      const act = btn.dataset.barAction;
      if (act === 'toggle') this.togglePlayPause();
      else if (act === 'back') this.seekBy(-15);
      else if (act === 'next') this.nextItem();
      else if (act === 'speed') this.cycleSpeed();
      else if (act === 'sleep') this.cycleSleepTimer();
      else if (act === 'open-drawer') this.openDrawer();
      else if (act === 'close') this.stopAndHide();
    });

    const seekEl = this.barEl.querySelector('[data-bar-seek]');
    if (seekEl) {
      const computeRatio = (clientX) => {
        const rect = seekEl.getBoundingClientRect();
        if (!rect.width) return 0;
        return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      };

      const applyPreview = (ratio) => {
        if (this.state.activeEngine !== 'radio') return;
        const dur = this._effectiveDuration();
        this.seekPreviewSec = ratio * dur;
        this._paintSeekBar(this.seekPreviewSec, dur);
      };

      seekEl.addEventListener('pointerdown', (e) => {
        if (this.state.activeEngine !== 'radio') return;
        this.isSeeking = true;
        seekEl.classList.add('is-dragging');
        try {
          seekEl.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        applyPreview(computeRatio(e.clientX));
      });

      seekEl.addEventListener('pointermove', (e) => {
        if (!this.isSeeking) return;
        applyPreview(computeRatio(e.clientX));
      });

      const endSeek = (e) => {
        if (!this.isSeeking) return;
        this.isSeeking = false;
        seekEl.classList.remove('is-dragging');
        try {
          seekEl.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        const ratio = computeRatio(e.clientX);
        const dur = this._effectiveDuration();
        this.seekTo(ratio * dur);
      };

      seekEl.addEventListener('pointerup', endSeek);
      seekEl.addEventListener('pointercancel', endSeek);

      seekEl.addEventListener('keydown', (e) => {
        if (this.state.activeEngine !== 'radio') return;
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          this.seekBy(-10);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          this.seekBy(10);
        }
      });
    }
  }

  _effectiveDuration() {
    const track = getRadioTrack(this.state.activeTrackId);
    return Number(this.state.duration) || Number(track?.durationSec) || 0;
  }

  _paintSeekBar(curSec, durSec) {
    if (!this.barEl) return;
    const pct = durSec > 0 ? Math.max(0, Math.min(100, (curSec / durSec) * 100)) : 0;
    const fill = this.barEl.querySelector('[data-bar-fill]');
    const thumb = this.barEl.querySelector('[data-bar-thumb]');
    const seekEl = this.barEl.querySelector('[data-bar-seek]');
    const timeStr = `${formatDuration(curSec)} / ${formatDuration(durSec)}`;

    if (fill) fill.style.width = `${pct.toFixed(2)}%`;
    if (thumb) thumb.style.left = `${pct.toFixed(2)}%`;
    if (seekEl) seekEl.setAttribute('aria-valuenow', String(Math.round(pct)));

    const timeEl = this.barEl.querySelector('[data-bar-time]');
    if (timeEl) timeEl.textContent = timeStr;
    const timeMob = this.barEl.querySelector('[data-bar-time-mobile]');
    if (timeMob) timeMob.textContent = ` · ${timeStr}`;
  }

  _getSleepShortTag() {
    if (this.state.sleepMode === '15m' || this.state.sleepMode === '30m') {
      return formatDuration(this.state.sleepRemainingSec);
    }
    if (this.state.sleepMode === 'end_of_track') {
      return this.state.activeEngine === 'drill' ? '本词' : '本讲';
    }
    return '';
  }

  _formatRateLabel(rate) {
    const r = Number(rate) || 1;
    if (r === 1) return '1.0x';
    return `${r}x`;
  }

  _syncMiniBar(reason) {
    if (!this.barEl) return;
    const isDrill = this.state.activeEngine === 'drill';
    this.barEl.classList.toggle('is-drill-mode', isDrill);

    if (!isDrill) {
      const dur = this._effectiveDuration();
      const cur = this.isSeeking ? this.seekPreviewSec : this.state.currentTime || 0;
      this._paintSeekBar(cur, dur);
      if (reason === 'time') return;
    }

    const chEl = this.barEl.querySelector('[data-bar-channel]');
    const titleEl = this.barEl.querySelector('[data-bar-title]');
    const subEl = this.barEl.querySelector('[data-bar-sub]');
    const timeEl = this.barEl.querySelector('[data-bar-time]');
    const timeMob = this.barEl.querySelector('[data-bar-time-mobile]');
    const playIcon = this.barEl.querySelector('[data-bar-play-icon]');
    const backIcon = this.barEl.querySelector('[data-bar-back-icon]');
    const backBtn = this.barEl.querySelector('[data-bar-action="back"]');
    const nextBtn = this.barEl.querySelector('[data-bar-action="next"]');
    const speedEl = this.barEl.querySelector('[data-bar-speed]');
    const speedMob = this.barEl.querySelector('[data-bar-speed-mobile]');
    const sleepBadge = this.barEl.querySelector('[data-bar-sleep-badge]');
    const sleepLabel = this.barEl.querySelector('[data-bar-sleep-label]');
    const sleepMob = this.barEl.querySelector('[data-bar-sleep-mobile]');
    const sleepBtns = this.barEl.querySelectorAll('[data-bar-action="sleep"]');
    const fill = this.barEl.querySelector('[data-bar-fill]');
    const thumb = this.barEl.querySelector('[data-bar-thumb]');

    if (isDrill) {
      const total = this.drillQueue.length;
      const curItem = this.drillQueue[this.state.drillIndex];
      const srcMeta = DRILL_SOURCE_META[this.state.drillPrefs.source] || DRILL_SOURCE_META.mistakes;
      const progressText = total > 0 ? `第 ${this.state.drillIndex + 1}/${total} 词` : '0 词';
      const pct = total > 0 ? ((this.state.drillIndex + 1) / total) * 100 : 0;

      if (fill) fill.style.width = `${pct.toFixed(2)}%`;
      if (thumb) thumb.style.left = `${pct.toFixed(2)}%`;

      if (chEl) {
        chEl.textContent = '磨耳朵';
        chEl.className = 'lb-channel-pill is-drill';
      }
      if (titleEl) {
        titleEl.textContent = curItem
          ? `${curItem.word}${curItem.zh ? ` · ${curItem.zh}` : ''}`
          : '私人词单磨耳朵';
      }
      if (subEl) {
        subEl.textContent = `${srcMeta.label} · ${this.state.drillStepLabel}`;
      }
      if (timeEl) timeEl.textContent = progressText;
      if (timeMob) timeMob.textContent = ` · ${progressText}`;
      if (backIcon) backIcon.innerHTML = ICONS.prev;
      if (backBtn) {
        backBtn.title = '上一词';
        backBtn.setAttribute('aria-label', '上一词');
      }
      if (nextBtn) {
        nextBtn.title = '下一词';
        nextBtn.setAttribute('aria-label', '下一词');
      }
    } else {
      const track = getRadioTrack(this.state.activeTrackId);
      if (track) {
        if (chEl) {
          chEl.textContent = getChannelShortBadge(track.channel);
          chEl.className = `lb-channel-pill ${track.channel === 'scenarios' ? 'is-scenarios' : 'is-grammar'}`;
        }
        if (titleEl) titleEl.textContent = track.title;
        if (subEl) subEl.textContent = `${track.groupName}${track.badge ? ` · ${track.badge}` : ''}`;
      }
      if (backIcon) backIcon.innerHTML = ICONS.back15;
      if (backBtn) {
        backBtn.title = '后退 15 秒';
        backBtn.setAttribute('aria-label', '后退 15 秒');
      }
      if (nextBtn) {
        nextBtn.title = '下一讲';
        nextBtn.setAttribute('aria-label', '下一讲');
      }
    }

    if (playIcon) {
      playIcon.innerHTML = this.isAnythingPlaying() ? ICONS.pause : ICONS.play;
    }

    const activeRate = isDrill ? this.state.drillPrefs.rate : this.state.playbackRate;
    const rateText = this._formatRateLabel(activeRate);
    if (speedEl) speedEl.textContent = rateText;
    if (speedMob) speedMob.textContent = rateText;

    const sleepTag = this._getSleepShortTag();
    const sleepOn = Boolean(sleepTag);
    sleepBtns.forEach((b) => b.classList.toggle('is-active', sleepOn));
    if (sleepBadge) {
      sleepBadge.textContent = sleepTag;
      sleepBadge.hidden = !sleepOn;
    }
    if (sleepLabel) {
      sleepLabel.hidden = sleepOn;
    }
    if (sleepMob) {
      sleepMob.textContent = sleepTag || '定时';
    }
  }

  // ==================== RADIO DRAWER DOM (#v10-drawer-radio) ====================

  _isDrawerOpen() {
    if (typeof document === 'undefined') return false;
    const el = document.getElementById('v10-drawer-radio');
    return Boolean(el && el.classList.contains('v10-drawer-open'));
  }

  _syncDrawerTimeOnly() {
    if (!this._isDrawerOpen() || this.state.activeTab === 'drill') return;
    const body = document.getElementById('v10-radio-drawer-root');
    if (!body) return;
    const dur = this._effectiveDuration();
    const cur = this.state.currentTime || 0;
    const slider = body.querySelector('[data-drawer-slider]');
    const curEl = body.querySelector('[data-drawer-cur-time]');
    const durEl = body.querySelector('[data-drawer-dur-time]');
    if (slider && !this.isSeeking) {
      slider.max = String(Math.max(1, Math.floor(dur)));
      slider.value = String(Math.floor(cur));
    }
    if (curEl) curEl.textContent = formatDuration(cur);
    if (durEl) durEl.textContent = formatDuration(dur);
  }

  _bindDrawerDelegation() {
    if (typeof document === 'undefined') return;
    const body = document.getElementById('v10-radio-drawer-root');
    if (!body) return;

    body.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-radio-tab]');
      if (tab) {
        this.setActiveTab(tab.dataset.radioTab);
        return;
      }

      const playChBtn = e.target.closest('[data-radio-play-channel]');
      if (playChBtn) {
        this.playChannel(playChBtn.dataset.radioPlayChannel);
        return;
      }

      const resumeBtn = e.target.closest('[data-radio-resume-breakpoint]');
      if (resumeBtn) {
        this.resumeFromBreakpoint();
        return;
      }

      const autoBtn = e.target.closest('[data-radio-autonext]');
      if (autoBtn) {
        this.toggleAutoPlayNext();
        return;
      }

      const trackRow = e.target.closest('[data-radio-track]');
      if (trackRow) {
        const tid = trackRow.dataset.radioTrack;
        const ch = this.state.activeTab === 'scenarios' || this.state.activeTab === 'grammar'
          ? this.state.activeTab
          : 'all';
        this.toggleTrack(tid, { channel: ch });
        return;
      }

      const focusAct = e.target.closest('[data-focus-action]');
      if (focusAct) {
        const act = focusAct.dataset.focusAction;
        if (act === 'toggle') {
          if (this.state.activeEngine !== 'radio') {
            this.playTrack(this.state.activeTrackId);
          } else {
            this.togglePlayPause();
          }
        } else if (act === 'back15') this.seekBy(-15);
        else if (act === 'next') this.nextTrack();
        else if (act === 'prev') this.prevTrack();
        else if (act === 'speed') {
          const idx = RADIO_SPEED_STEPS.indexOf(this.state.playbackRate);
          this.setSpeed(RADIO_SPEED_STEPS[(idx + 1) % RADIO_SPEED_STEPS.length]);
        } else if (act === 'sleep') this.cycleSleepTimer();
        else if (act === 'toggle-script') this.toggleScriptExpanded();
        else if (act === 'jump') this.jumpToTrackSource(focusAct.dataset.trackId);
        return;
      }

      // Track 2 Drill Actions
      const drillSourceBtn = e.target.closest('[data-drill-source]');
      if (drillSourceBtn) {
        this.setDrillSource(drillSourceBtn.dataset.drillSource);
        return;
      }

      const drillPrefBtn = e.target.closest('[data-drill-pref]');
      if (drillPrefBtn) {
        const prefKey = drillPrefBtn.dataset.drillPref;
        const rawVal = drillPrefBtn.dataset.drillVal;
        if (prefKey === 'shuffle') {
          this.updateDrillPref('shuffle', !this.state.drillPrefs.shuffle);
        } else if (prefKey === 'repeatCount' || prefKey === 'pauseSec' || prefKey === 'rate') {
          this.updateDrillPref(prefKey, Number(rawVal));
        } else {
          this.updateDrillPref(prefKey, rawVal);
        }
        return;
      }

      const drillAct = e.target.closest('[data-drill-action]');
      if (drillAct) {
        const act = drillAct.dataset.drillAction;
        if (act === 'toggle') {
          if (this.state.activeEngine === 'drill' && this.state.drillPlaying) {
            this.pauseDrill();
          } else {
            this.startDrill({ restart: false });
          }
        } else if (act === 'prev') this.prevDrillWord();
        else if (act === 'next') this.nextDrillWord();
        else if (act === 'sleep') this.cycleSleepTimer();
        else if (act === 'master') this.markCurrentDrillWordMastered();
        else if (act === 'mistake') this.addCurrentDrillWordToMistakes();
        return;
      }

      const drillRow = e.target.closest('[data-drill-idx]');
      if (drillRow) {
        this.jumpDrillIndex(Number(drillRow.dataset.drillIdx));
      }
    });

    body.addEventListener('input', (e) => {
      const slider = e.target.closest('[data-drawer-slider]');
      if (!slider) return;
      this.isSeeking = true;
      const val = Number(slider.value) || 0;
      const curEl = body.querySelector('[data-drawer-cur-time]');
      if (curEl) curEl.textContent = formatDuration(val);
    });

    body.addEventListener('change', (e) => {
      const slider = e.target.closest('[data-drawer-slider]');
      if (!slider) return;
      this.isSeeking = false;
      this.seekTo(Number(slider.value) || 0);
    });

    body.addEventListener(
      'blur',
      (e) => {
        if (e.target && e.target.matches && e.target.matches('[data-drawer-slider]')) {
          this.isSeeking = false;
        }
      },
      true
    );
  }

  _groupTracks(tracks) {
    const groups = [];
    const map = new Map();
    for (const t of tracks) {
      const key = `${t.channel}::${t.groupId}`;
      if (!map.has(key)) {
        const grp = {
          key,
          channel: t.channel,
          groupId: t.groupId,
          groupName: t.groupName,
          tracks: [],
        };
        map.set(key, grp);
        groups.push(grp);
      }
      map.get(key).tracks.push(t);
    }
    return groups;
  }

  _formatScriptHtml(scriptText) {
    const raw = String(scriptText || '').trim();
    if (!raw) return '<p>暂无双语伴读讲义。</p>';
    return raw
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join('');
  }

  _renderBroadcastTabHtml(channel) {
    const allStats = getChannelStats('all', this.state.completedIds);
    const curStats = getChannelStats(channel, this.state.completedIds);
    const pct = allStats.count > 0 ? Math.round((allStats.listenedCount / allStats.count) * 100) : 0;

    const visibleTracks = getChannelTracks(channel);
    const currentTrackObj = getRadioTrack(this.state.activeTrackId);
    const activeTrack =
      (currentTrackObj && currentTrackObj.channel === channel ? currentTrackObj : null) ||
      visibleTracks[0] ||
      RADIO_TRACKS[0];

    const isFocusedCurrent = Boolean(activeTrack && this.state.activeTrackId === activeTrack.id);
    const isPlayingThis =
      isFocusedCurrent && this.state.activeEngine === 'radio' && this.state.isPlaying;
    const isChannelPlaying =
      this.state.activeEngine === 'radio' &&
      this.state.isPlaying &&
      currentTrackObj?.channel === channel;

    const dur = isFocusedCurrent
      ? this._effectiveDuration()
      : Number(activeTrack?.durationSec || 0);
    const cur = isFocusedCurrent
      ? this.state.currentTime || 0
      : Number(this.positions[activeTrack?.id] || 0);

    const sleepTag = this._getSleepShortTag();
    const rateText = this._formatRateLabel(this.state.playbackRate);
    const groups = this._groupTracks(visibleTracks);

    const focusHtml = activeTrack
      ? `
        <section class="lb-focus-card" aria-label="当前播客焦点卡">
          <div class="lb-focus-head">
            <div class="lb-focus-badges">
              <span class="lb-channel-pill ${activeTrack.channel === 'scenarios' ? 'is-scenarios' : 'is-grammar'}">
                ${escapeHtml(getChannelDisplayName(activeTrack.channel))}
              </span>
              <span class="lb-meta-chip">${escapeHtml(activeTrack.groupName)}${activeTrack.badge ? ` · ${escapeHtml(activeTrack.badge)}` : ''}</span>
            </div>
            <span class="lb-state-chip ${isPlayingThis ? 'is-live' : this.state.completedIds.has(activeTrack.id) ? 'is-done' : ''}">
              ${isPlayingThis ? '● 播放中' : this.state.completedIds.has(activeTrack.id) ? '✓ 已听完' : '待收听'}
            </span>
          </div>

          <div>
            <h4 class="lb-focus-title">${escapeHtml(activeTrack.title)}</h4>
            ${activeTrack.subtitle ? `<p class="lb-focus-sub">${escapeHtml(activeTrack.subtitle)}</p>` : ''}
          </div>

          <div class="lb-focus-player">
            <div class="lb-focus-slider-row">
              <span class="lb-focus-time" data-drawer-cur-time>${formatDuration(cur)}</span>
              <input
                type="range"
                class="lb-focus-range"
                data-drawer-slider
                min="0"
                max="${Math.max(1, Math.floor(dur))}"
                value="${Math.floor(cur)}"
                aria-label="音频进度条"
              />
              <span class="lb-focus-time is-right" data-drawer-dur-time>${formatDuration(dur)}</span>
            </div>

            <div class="lb-focus-controls">
              <button type="button" class="lb-util-btn" data-focus-action="speed" title="切换播放倍速">
                ${rateText}
              </button>

              <div class="lb-focus-main-btns">
                <button type="button" class="lb-ctrl-btn" data-focus-action="prev" title="上一讲" aria-label="上一讲">
                  ${ICONS.prev}
                </button>
                <button type="button" class="lb-ctrl-btn" data-focus-action="back15" title="后退 15 秒" aria-label="后退 15 秒">
                  ${ICONS.back15}
                </button>
                <button type="button" class="lb-ctrl-btn lb-ctrl-btn-play" data-focus-action="toggle" title="播放 / 暂停" aria-label="播放或暂停">
                  ${isPlayingThis ? ICONS.pause : ICONS.play}
                </button>
                <button type="button" class="lb-ctrl-btn" data-focus-action="next" title="下一讲" aria-label="下一讲">
                  ${ICONS.next}
                </button>
              </div>

              <button type="button" class="lb-util-btn ${sleepTag ? 'is-active' : ''}" data-focus-action="sleep" title="定时停播">
                ${ICONS.moon}
                <span>${sleepTag || '定时'}</span>
              </button>
            </div>
          </div>

          <div class="lb-insight-stack">
            ${
              activeTrack.hook
                ? `
              <div class="lb-insight-box is-hook">
                <span class="lb-insight-label">开场钩子 · HOOK</span>
                <div>${escapeHtml(activeTrack.hook)}</div>
              </div>
            `
                : ''
            }
            ${
              activeTrack.takeaway
                ? `
              <div class="lb-insight-box is-takeaway">
                <span class="lb-insight-label">核心提炼 · TAKEAWAY</span>
                <div>${escapeHtml(activeTrack.takeaway)}</div>
              </div>
            `
                : ''
            }
            ${
              activeTrack.thoughtQuestion
                ? `
              <div class="lb-insight-box is-question">
                <span class="lb-insight-label">通勤思考 · REFLECT</span>
                <div>${escapeHtml(activeTrack.thoughtQuestion)}</div>
              </div>
            `
                : ''
            }
          </div>

          <div class="lb-focus-footer">
            <button type="button" class="lb-btn lb-btn-sec" data-focus-action="toggle-script">
              ${this.state.scriptExpanded ? '▲ 收起双语伴读讲义' : '📖 展开双语伴读讲义'}
            </button>
            <button type="button" class="lb-btn lb-btn-ghost" data-focus-action="jump" data-track-id="${escapeHtml(activeTrack.id)}">
              ${activeTrack.targetView === 'scenarios' ? '前往本场实战 →' : '前往本专题实战 →'}
            </button>
          </div>

          ${
            this.state.scriptExpanded
              ? `<div class="lb-script-panel" aria-label="双语伴读讲义">${this._formatScriptHtml(activeTrack.script)}</div>`
              : ''
          }
        </section>
      `
      : '';

    const playlistHtml = groups
      .map((grp) => {
        const grpDur = grp.tracks.reduce((s, t) => s + (Number(t.durationSec) || 0), 0);
        const rowsHtml = grp.tracks
          .map((t) => {
            const isActive = t.id === this.state.activeTrackId && this.state.activeEngine === 'radio';
            const isPlay = isActive && this.state.isPlaying;
            const isDone = this.state.completedIds.has(t.id);
            const idxBadge = isPlay
              ? `<span class="lb-eq" aria-hidden="true"><i></i><i></i><i></i></span>`
              : isDone && !isActive
                ? '✓'
                : String(t.order || '').padStart(2, '0');
            return `
              <button type="button" class="lb-track-row ${isActive ? 'is-active' : ''} ${isDone ? 'is-listened' : ''}" data-radio-track="${escapeHtml(t.id)}">
                <span class="lb-track-index">${idxBadge}</span>
                <span class="lb-track-info">
                  <span class="lb-track-name">${escapeHtml(t.title)}</span>
                  <span class="lb-track-sub">${escapeHtml(t.badge ? `${t.badge} · ${t.subtitle || ''}` : t.subtitle || t.groupName)}</span>
                </span>
                <span class="lb-track-dur">${formatDuration(t.durationSec)}</span>
              </button>
            `;
          })
          .join('');

        return `
          <section class="lb-group-section">
            <div class="lb-group-head">
              <span class="lb-group-title">
                <span class="lb-channel-pill is-mini ${grp.channel === 'scenarios' ? 'is-scenarios' : 'is-grammar'}">
                  ${getChannelShortBadge(grp.channel)}
                </span>
                <span>${escapeHtml(grp.groupName)}</span>
              </span>
              <span class="lb-group-meta">${grp.tracks.length} 讲 · ${formatApproxMinutes(grpDur)}</span>
            </div>
            <div class="lb-track-list">${rowsHtml}</div>
          </section>
        `;
      })
      .join('');

    return `
      <div class="lb-capability-banner is-broadcast">
        <span class="lb-cap-dot" aria-hidden="true"></span>
        <span><strong>锁屏 / 蓝牙后台可播</strong> · 真实人声 MP3 母带，支持断点续播与耳机线控</span>
      </div>

      <div class="lb-drawer-action-row">
        <div class="lb-drawer-action-left">
          <button type="button" class="lb-btn lb-btn-primary" data-radio-play-channel="${escapeHtml(channel)}">
            ${isChannelPlaying ? '⏸ 暂停连播' : `▶ 连播本频道 (${curStats.count} 讲)`}
          </button>
          <button type="button" class="lb-btn lb-btn-sec" data-radio-resume-breakpoint="1">
            从断点续播
          </button>
        </div>

        <button type="button" class="lb-autonext-toggle ${this.state.autoPlayNext ? 'is-on' : ''}" data-radio-autonext aria-pressed="${this.state.autoPlayNext}">
          <span class="lb-switch-pill" aria-hidden="true"></span>
          <span>自动连播</span>
        </button>
      </div>

      <div class="lb-progress-strip">
        <div class="lb-progress-meta">
          <span>电台总进度：已听 <strong>${allStats.listenedCount}/${allStats.count}</strong> 讲 · 共约 ${allStats.totalApproxMin} 分钟</span>
          <span>${pct}%</span>
        </div>
        <div class="lb-progress-track">
          <div class="lb-progress-fill" style="width:${pct}%;"></div>
        </div>
      </div>

      ${focusHtml}

      <div class="lb-playlist" aria-label="节目列表">
        ${playlistHtml}
      </div>
    `;
  }

  _renderDrillTabHtml() {
    const prefs = this.state.drillPrefs;
    const queue = this.drillQueue;
    const total = queue.length;
    const curIdx = total > 0 ? Math.min(this.state.drillIndex, total - 1) : 0;
    const curWord = queue[curIdx] || null;
    const isPlaying = this.state.activeEngine === 'drill' && this.state.drillPlaying;
    const sleepTag = this._getSleepShortTag();

    const sourcesHtml = Object.values(DRILL_SOURCE_META)
      .map((s) => {
        const cnt = this._getSourceCountBadge(s.id);
        const active = prefs.source === s.id;
        return `
          <button type="button" class="lb-drill-src-chip ${active ? 'is-active' : ''}" data-drill-source="${s.id}" title="${escapeHtml(s.desc)}">
            <span>${escapeHtml(s.label)}</span>
            <em class="lb-drill-src-cnt">${cnt}</em>
          </button>
        `;
      })
      .join('');

    const modesHtml = Object.values(DRILL_MODE_META)
      .map((m) => `
        <button type="button" class="lb-seg-chip ${prefs.mode === m.id ? 'is-active' : ''}" data-drill-pref="mode" data-drill-val="${m.id}" title="${escapeHtml(m.formula)}">
          <strong>${escapeHtml(m.label)}</strong>
          <small>${escapeHtml(m.formula)}</small>
        </button>
      `)
      .join('');

    const repeatHtml = DRILL_REPEAT_STEPS.map(
      (n) => `<button type="button" class="lb-mini-chip ${prefs.repeatCount === n ? 'is-active' : ''}" data-drill-pref="repeatCount" data-drill-val="${n}">${n} 遍</button>`
    ).join('');

    const pauseHtml = DRILL_PAUSE_STEPS.map(
      (sec) => `<button type="button" class="lb-mini-chip ${prefs.pauseSec === sec ? 'is-active' : ''}" data-drill-pref="pauseSec" data-drill-val="${sec}">${sec}s</button>`
    ).join('');

    const rateHtml = DRILL_RATE_STEPS.map(
      (r) => `<button type="button" class="lb-mini-chip ${prefs.rate === r ? 'is-active' : ''}" data-drill-pref="rate" data-drill-val="${r}">${this._formatRateLabel(r)}</button>`
    ).join('');

    const isMasteredNow = curWord && this.drillMasteredWords.has(curWord.key);
    const isMistakedNow = curWord && this.drillMistakeWords.has(curWord.key);

    const wordCardHtml = curWord
      ? `
        <section class="lb-drill-card" aria-label="当前磨耳朵词卡">
          <div class="lb-drill-card-top">
            <span class="lb-meta-chip">第 ${curIdx + 1} / ${total} 词${curWord.sourceLabel ? ` · ${escapeHtml(curWord.sourceLabel)}` : ''}</span>
            <span class="lb-state-chip ${isPlaying ? 'is-live' : ''}">
              ${isPlaying ? `● ${escapeHtml(this.state.drillStepLabel)}` : '待播放'}
            </span>
          </div>

          <div class="lb-drill-word-head">
            <h4 class="lb-drill-word">${escapeHtml(curWord.word)}</h4>
            <div class="lb-drill-word-meta">
              ${curWord.phonetic ? `<span class="lb-drill-phonetic">${escapeHtml(curWord.phonetic)}</span>` : ''}
              ${curWord.pos ? `<span class="lb-drill-pos">${escapeHtml(curWord.pos)}</span>` : ''}
            </div>
          </div>

          ${curWord.zh ? `<p class="lb-drill-zh">${escapeHtml(curWord.zh)}</p>` : ''}

          ${
            curWord.example
              ? `
            <div class="lb-drill-example-box">
              <p class="lb-drill-ex-en">${highlightWordInSentence(curWord.example, curWord.word)}</p>
              ${curWord.exampleZh ? `<p class="lb-drill-ex-zh">${escapeHtml(curWord.exampleZh)}</p>` : ''}
            </div>
          `
              : ''
          }

          ${
            curWord.tip
              ? `<div class="lb-drill-tip">💡 ${escapeHtml(curWord.tip)}</div>`
              : ''
          }

          <div class="lb-focus-controls">
            <button type="button" class="lb-util-btn ${prefs.shuffle ? 'is-active' : ''}" data-drill-pref="shuffle" data-drill-val="toggle" title="切换随机播放顺序">
              ${ICONS.shuffle}
              <span>${prefs.shuffle ? '随机开' : '顺序'}</span>
            </button>

            <div class="lb-focus-main-btns">
              <button type="button" class="lb-ctrl-btn" data-drill-action="prev" title="上一词" aria-label="上一词">
                ${ICONS.prev}
              </button>
              <button type="button" class="lb-ctrl-btn lb-ctrl-btn-play" data-drill-action="toggle" title="开始 / 暂停磨耳朵" aria-label="开始或暂停磨耳朵">
                ${isPlaying ? ICONS.pause : ICONS.play}
              </button>
              <button type="button" class="lb-ctrl-btn" data-drill-action="next" title="下一词" aria-label="下一词">
                ${ICONS.next}
              </button>
            </div>

            <button type="button" class="lb-util-btn ${sleepTag ? 'is-active' : ''}" data-drill-action="sleep" title="定时停播">
              ${ICONS.moon}
              <span>${sleepTag || '定时'}</span>
            </button>
          </div>

          <div class="lb-drill-card-actions">
            <button type="button" class="lb-btn lb-btn-emerald ${isMasteredNow ? 'is-done' : ''}" data-drill-action="master">
              ${ICONS.check} <span>${isMasteredNow ? '已标为掌握' : '✓ 标为已掌握'}</span>
            </button>
            <button type="button" class="lb-btn lb-btn-sec ${isMistakedNow ? 'is-done' : ''}" data-drill-action="mistake">
              <span>${isMistakedNow ? '已收录错词' : '+ 收录错词'}</span>
            </button>
          </div>
        </section>
      `
      : '';

    const queueRowsHtml = queue
      .slice(0, 40)
      .map((w, idx) => {
        const isActive = idx === curIdx;
        const isLive = isActive && isPlaying;
        return `
          <button type="button" class="lb-track-row ${isActive ? 'is-active' : ''}" data-drill-idx="${idx}">
            <span class="lb-track-index">${isLive ? `<span class="lb-eq" aria-hidden="true"><i></i><i></i><i></i></span>` : String(idx + 1).padStart(2, '0')}</span>
            <span class="lb-track-info">
              <span class="lb-track-name">${escapeHtml(w.word)} ${w.phonetic ? `<small class="lb-row-phonetic">${escapeHtml(w.phonetic)}</small>` : ''}</span>
              <span class="lb-track-sub">${escapeHtml(w.zh || w.sourceLabel || '点击从本词开始磨耳朵')}</span>
            </span>
          </button>
        `;
      })
      .join('');

    return `
      <div class="lb-capability-banner is-drill">
        <span class="lb-cap-dot" aria-hidden="true"></span>
        <span><strong>亮屏 / 前台磨耳朵 · 实时语音队列</strong>（基于浏览器实时语音合成，熄屏可能由系统挂起）</span>
      </div>

      <section class="lb-drill-sources" aria-label="选择磨耳朵词单数据源">
        <div class="lb-drill-section-label">1. 选择实时词单数据源（0 网络请求）</div>
        <div class="lb-drill-source-grid">${sourcesHtml}</div>
        ${
          this.drillSourceFallbackNote
            ? `<div class="lb-drill-fallback-note">${escapeHtml(this.drillSourceFallbackNote)}</div>`
            : ''
        }
      </section>

      ${wordCardHtml}

      <section class="lb-drill-settings" aria-label="磨耳朵播报参数设置">
        <div class="lb-drill-section-label">2. 播报模板与跟读节奏（自动保存）</div>
        <div class="lb-drill-mode-grid">${modesHtml}</div>

        <div class="lb-drill-param-grid">
          <div class="lb-drill-param-row">
            <span class="lb-drill-param-label">单词复读</span>
            <div class="lb-chip-group">${repeatHtml}</div>
          </div>
          <div class="lb-drill-param-row">
            <span class="lb-drill-param-label">跟读留白</span>
            <div class="lb-chip-group">${pauseHtml}</div>
          </div>
          <div class="lb-drill-param-row">
            <span class="lb-drill-param-label">发音口音</span>
            <div class="lb-chip-group">
              <button type="button" class="lb-mini-chip ${prefs.accent === 'en-US' ? 'is-active' : ''}" data-drill-pref="accent" data-drill-val="en-US">美音 US</button>
              <button type="button" class="lb-mini-chip ${prefs.accent === 'en-GB' ? 'is-active' : ''}" data-drill-pref="accent" data-drill-val="en-GB">英音 UK</button>
            </div>
          </div>
          <div class="lb-drill-param-row">
            <span class="lb-drill-param-label">播报语速</span>
            <div class="lb-chip-group">${rateHtml}</div>
          </div>
        </div>
      </section>

      <section class="lb-drill-queue-sec" aria-label="当前磨耳朵队列">
        <div class="lb-group-head">
          <span class="lb-group-title"><span>当前词单队列</span></span>
          <span class="lb-group-meta">共 ${total} 词 · 点击任意词直达播报</span>
        </div>
        <div class="lb-track-list">${queueRowsHtml}</div>
      </section>
    `;
  }

  renderDrawer() {
    if (typeof document === 'undefined') return;
    const host = document.getElementById('v10-radio-drawer-root');
    if (!host) return;

    const scrollParent = host.closest('.v10-drawer-body');
    const prevScrollTop = scrollParent ? scrollParent.scrollTop : 0;

    const scStats = getChannelStats('scenarios', this.state.completedIds);
    const grStats = getChannelStats('grammar', this.state.completedIds);
    const tab = this.state.activeTab;

    const tabContentHtml =
      tab === 'drill' ? this._renderDrillTabHtml() : this._renderBroadcastTabHtml(tab);

    host.innerHTML = `
      <div class="lb-radio-drawer-wrap">
        <div class="lb-channel-tabs" role="tablist" aria-label="双轨随身听频道切换">
          <button type="button" class="lb-channel-tab ${tab === 'scenarios' ? 'active' : ''}" data-radio-tab="scenarios" role="tab" aria-selected="${tab === 'scenarios'}">
            <span>情景广播剧</span>
            <span class="lb-channel-tab-count">(${scStats.count})</span>
          </button>
          <button type="button" class="lb-channel-tab ${tab === 'grammar' ? 'active' : ''}" data-radio-tab="grammar" role="tab" aria-selected="${tab === 'grammar'}">
            <span>语法微课</span>
            <span class="lb-channel-tab-count">(${grStats.count})</span>
          </button>
          <button type="button" class="lb-channel-tab ${tab === 'drill' ? 'active' : ''}" data-radio-tab="drill" role="tab" aria-selected="${tab === 'drill'}">
            <span>私人磨耳朵</span>
          </button>
        </div>

        <div class="lb-drawer-content">
          ${tabContentHtml}
        </div>
      </div>
    `;

    if (scrollParent && prevScrollTop > 0) {
      scrollParent.scrollTop = prevScrollTop;
    }
  }
}

export const radioPlayer = new LexiRadioEngine();

export function reloadRadioFromStorage() {
  radioPlayer.reloadFromStorage();
}

export function getRadioListenedCountFromStorage() {
  try {
    const parsed = safeParseJson(STORAGE_RADIO, null);
    if (parsed && Array.isArray(parsed.completedIds)) {
      return new Set(parsed.completedIds.filter((id) => hasRadioTrack(id))).size;
    }
  } catch {
    // ignore
  }
  return radioPlayer.state.completedIds.size;
}

export { RADIO_TRACKS, RADIO_CHANNELS, RADIO_BY_ID, RADIO_META };
