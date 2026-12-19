/**
 * LexiBlade Phase 2A — Cloud Sync Engine & Local JSON Backup/Restore
 * Pure browser-native ES Module · Zero external dependencies · Node test friendly
 *
 * Manages 9 learning assets + prefs + mistake tombstones:
 *  1. mastered        (lexiblade_mastered_v1)
 *  2. mistakes        (lexiblade_mistakes_v1) + clearedMistakes (lexiblade_cleared_mistakes_v1)
 *  3. srs             (lexiblade_srs_v1)
 *  4. campaign        (lexiblade_campaign_v1)
 *  5. grammar         (lexiblade_grammar_progress_v1)
 *  6. scenarios       (lexiblade_scenarios_v1)
 *  7. aiEnrichments   (lexiblade_ai_enrichments_v1)
 *  8. grammarAiNotes  (lexiblade_grammar_ai_notes_v1)
 *  9. customDecks     (lexiblade_custom_decks_v1) + prefs (lexiblade_prefs_v2)
 */

import { getAuthState, getAuthHeaders } from './clarvy-ai-client.js';

export const SYNC_SCHEMA_VERSION = 'lexiblade-bundle-v1';
export const PROGRESS_HYDRATED_EVENT = 'lexiblade:progress-hydrated';
export const SYNC_STATUS_EVENT = 'lexiblade:cloud-sync-status';
export const STORAGE_CLEARED_MISTAKES = 'lexiblade_cleared_mistakes_v1';
export const STORAGE_DAILY_LOCAL = 'lexiblade_daily_local_v1';
export const STORAGE_AI_TUTOR_SESSIONS = 'lexiblade_ai_tutor_sessions_v1';
export const STORAGE_RADIO = 'lexiblade_radio_v1';

const STORAGE_KEYS = Object.freeze({
  mastered: 'lexiblade_mastered_v1',
  mistakes: 'lexiblade_mistakes_v1',
  clearedMistakes: STORAGE_CLEARED_MISTAKES,
  srs: 'lexiblade_srs_v1',
  campaign: 'lexiblade_campaign_v1',
  grammar: 'lexiblade_grammar_progress_v1',
  scenarios: 'lexiblade_scenarios_v1',
  aiEnrichments: 'lexiblade_ai_enrichments_v1',
  grammarAiNotes: 'lexiblade_grammar_ai_notes_v1',
  customDecks: 'lexiblade_custom_decks_v1',
  dailyLocal: STORAGE_DAILY_LOCAL,
  aiTutorSessions: STORAGE_AI_TUTOR_SESSIONS,
  radio: STORAGE_RADIO,
  prefs: 'lexiblade_prefs_v2',
  deviceId: 'lexiblade_device_id_v1'
});

const API_ENDPOINTS = Object.freeze({
  session: '/api/auth/session',
  logout: '/api/auth/logout',
  snapshot: '/api/progress/snapshot'
});

const PUSH_DEBOUNCE_MS = 4000;
const ARENA_DEFER_MS = 10000;
const MAX_GRAMMAR_AI_NOTES = 100;
const MAX_CUSTOM_DECKS = 60;
const MAX_CLEARED_TOMBSTONES = 2000;
const MAX_SCENARIO_RECENTS = 8;
const MAX_PROTECTED_DATES = 60;
const MAX_SHIELD_COUNT = 3;
const MAX_DAILY_LOCAL_ENTRIES = 180;
const MAX_TUTOR_SESSIONS = 6;
const MAX_TUTOR_MESSAGES_PER_SESSION = 30;
const MAX_TUTOR_MESSAGE_CHARS = 8000;
const MAX_TUTOR_REASONING_CHARS = 1500;
const MAX_TUTOR_CLEARED_TOMBSTONES = 30;
const MAX_TUTOR_TOTAL_BYTES = 220 * 1024;
const MAX_RADIO_COMPLETED_IDS = 100;
const MAX_RADIO_POSITIONS = 200;
const MAX_RADIO_POSITION_SEC = 3600;
const RADIO_VALID_TABS = new Set(['scenarios', 'grammar', 'drill']);
const DEFAULT_RADIO_DRILL_PREFS = Object.freeze({
  source: 'mistakes',
  mode: 'standard',
  repeatCount: 2,
  pauseSec: 1.5,
  accent: 'en-US',
  rate: 1,
  shuffle: false
});

const GRADE_RANK = Object.freeze({
  'S+': 6,
  S: 5,
  A: 4,
  B: 3,
  C: 2,
  D: 1,
  '': 0
});

/* ============================================================================
 * Safe Environment / Storage / Event Helpers
 * ============================================================================ */

function getLocalStorageSafe() {
  try {
    const store = globalThis?.localStorage;
    if (store && typeof store.getItem === 'function' && typeof store.setItem === 'function') {
      return store;
    }
  } catch {
    // Ignore restricted environments
  }
  return null;
}

function readLocalJson(key, fallback) {
  const store = getLocalStorageSafe();
  if (!store) return fallback;
  try {
    const raw = store.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeLocalJson(key, value) {
  const store = getLocalStorageSafe();
  if (!store) return false;
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function normalizeWordKey(word) {
  return String(word || '').trim().toLowerCase();
}

function toSafeTimestamp(val) {
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
}

function toNonNegInt(val, fallback = 0) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return Math.round(num);
}

function deepCloneJson(val) {
  if (val === null || val === undefined) return val;
  try {
    return JSON.parse(JSON.stringify(val));
  } catch {
    return val;
  }
}

function canonicalStringify(value) {
  if (value === null || value === undefined) return 'null';
  if (typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  }
  const keys = Object.keys(value)
    .filter((k) => value[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(value[k])}`).join(',')}}`;
}

function dispatchWindowEvent(eventName, detail) {
  const win = globalThis?.window;
  if (!win || typeof win.dispatchEvent !== 'function') return;
  try {
    const EventCtor = win.CustomEvent || globalThis.CustomEvent;
    if (typeof EventCtor === 'function') {
      win.dispatchEvent(new EventCtor(eventName, { detail }));
    } else {
      win.dispatchEvent({ type: eventName, detail });
    }
  } catch {
    // Ignore event dispatch errors in headless/non-DOM environments
  }
}

function getOrCreateDeviceId() {
  const store = getLocalStorageSafe();
  if (store) {
    try {
      const existing = String(store.getItem(STORAGE_KEYS.deviceId) || '').trim();
      if (existing) return existing;
    } catch {
      // Ignore
    }
  }
  let id = '';
  try {
    const cryptoObj = globalThis?.crypto;
    if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
      id = `dev_${cryptoObj.randomUUID().slice(0, 12)}`;
    }
  } catch {
    // Fallback below
  }
  if (!id) {
    id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }
  if (store) {
    try {
      store.setItem(STORAGE_KEYS.deviceId, id);
    } catch {
      // Ignore
    }
  }
  return id;
}

function isSiteApiDisabled() {
  try {
    if (globalThis?.window?.__LEXIBLADE_DISABLE_SITE_API__ === true) {
      return true;
    }
    const protocol = globalThis?.window?.location?.protocol || globalThis?.location?.protocol || '';
    if (protocol === 'file:') {
      return true;
    }
  } catch {
    // Ignore
  }
  return false;
}

function isArenaActive() {
  try {
    const doc = globalThis?.document;
    if (!doc || typeof doc.getElementById !== 'function') return false;
    return Boolean(doc.getElementById('view-arena')?.classList?.contains('active'));
  } catch {
    return false;
  }
}

/* ============================================================================
 * Asset Normalizers & Per-Asset Deterministic Mergers
 * ============================================================================ */

function normalizeMastered(raw) {
  const set = new Set();
  if (raw instanceof Set) {
    raw.forEach((item) => {
      const w = normalizeWordKey(typeof item === 'object' ? item?.word : item);
      if (w) set.add(w);
    });
  } else if (Array.isArray(raw)) {
    raw.forEach((item) => {
      const w = normalizeWordKey(typeof item === 'object' ? item?.word : item);
      if (w) set.add(w);
    });
  } else if (isPlainObject(raw)) {
    Object.entries(raw).forEach(([k, v]) => {
      if (!v) return;
      const w = normalizeWordKey(isPlainObject(v) && v.word ? v.word : k);
      if (w) set.add(w);
    });
  }
  return Array.from(set).sort();
}

function normalizeClearedMistakes(raw) {
  const out = {};
  if (!isPlainObject(raw)) return out;
  Object.entries(raw).forEach(([k, v]) => {
    const key = normalizeWordKey(k);
    const ts = toSafeTimestamp(v);
    if (key && ts > 0) {
      out[key] = Math.max(out[key] || 0, ts);
    }
  });
  return capClearedTombstones(out);
}

function capClearedTombstones(map) {
  const entries = Object.entries(map);
  if (entries.length <= MAX_CLEARED_TOMBSTONES) return map;
  entries.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const capped = {};
  for (let i = 0; i < MAX_CLEARED_TOMBSTONES; i += 1) {
    capped[entries[i][0]] = entries[i][1];
  }
  return capped;
}

function getMistakeTimestamp(entry) {
  if (!isPlainObject(entry)) return 0;
  return Math.max(toSafeTimestamp(entry.lastWrongAt), toSafeTimestamp(entry.updatedAt));
}

function normalizeMistakeEntry(raw, fallbackKey) {
  if (!isPlainObject(raw)) return null;
  const wordKey = normalizeWordKey(raw.word || fallbackKey);
  if (!wordKey) return null;
  const cloned = deepCloneJson(raw);
  const ts = getMistakeTimestamp(cloned);
  const wrongCount = Math.max(1, toNonNegInt(cloned.wrongCount, 1));
  cloned.word = String(cloned.word || wordKey).trim();
  cloned.wrongCount = wrongCount;
  if (ts > 0) {
    cloned.updatedAt = Math.max(toSafeTimestamp(cloned.updatedAt), ts);
    if (cloned.lastWrongAt !== undefined) {
      cloned.lastWrongAt = Math.max(toSafeTimestamp(cloned.lastWrongAt), ts);
    }
  }
  return { key: wordKey, entry: cloned };
}

function normalizeMistakesMap(raw) {
  const out = {};
  if (Array.isArray(raw)) {
    raw.forEach((item) => {
      const norm = normalizeMistakeEntry(item, '');
      if (norm) out[norm.key] = norm.entry;
    });
  } else if (isPlainObject(raw)) {
    Object.entries(raw).forEach(([k, v]) => {
      const norm = normalizeMistakeEntry(v, k);
      if (norm) {
        out[norm.key] = out[norm.key]
          ? mergeTwoMistakeEntries(out[norm.key], norm.entry)
          : norm.entry;
      }
    });
  }
  return out;
}

function pickNonEmptyString(primaryVal, secondaryVal) {
  const p = typeof primaryVal === 'string' ? primaryVal.trim() : '';
  if (p) return primaryVal;
  const s = typeof secondaryVal === 'string' ? secondaryVal.trim() : '';
  if (s) return secondaryVal;
  return primaryVal !== undefined ? primaryVal : secondaryVal;
}

function mergeTwoMistakeEntries(a, b) {
  const tsA = getMistakeTimestamp(a);
  const tsB = getMistakeTimestamp(b);
  const wcA = Math.max(1, toNonNegInt(a.wrongCount, 1));
  const wcB = Math.max(1, toNonNegInt(b.wrongCount, 1));

  const aWins = tsA > tsB || (tsA === tsB && wcA >= wcB);
  const primary = aWins ? a : b;
  const secondary = aWins ? b : a;

  const merged = {
    ...deepCloneJson(secondary),
    ...deepCloneJson(primary)
  };

  const preserveStringFields = [
    'word',
    'zh',
    'pos',
    'phonetic',
    'syllables',
    'tip',
    'example',
    'exampleZh',
    'rootCause',
    'lastWrong',
    'weaponType',
    'weaponName',
    'element',
    'aiMnemonic',
    'aiStory',
    'mnemonic'
  ];
  for (const field of preserveStringFields) {
    if (primary[field] !== undefined || secondary[field] !== undefined) {
      const chosen = pickNonEmptyString(primary[field], secondary[field]);
      if (chosen !== undefined) {
        merged[field] = chosen;
      }
    }
  }

  merged.wrongCount = Math.max(wcA, wcB);
  const latestTs = Math.max(tsA, tsB);
  if (latestTs > 0) {
    merged.updatedAt = latestTs;
  }
  if (a.lastWrongAt !== undefined || b.lastWrongAt !== undefined) {
    merged.lastWrongAt = Math.max(
      toSafeTimestamp(a.lastWrongAt),
      toSafeTimestamp(b.lastWrongAt),
      latestTs
    );
  }
  if (a.aiEnriched || b.aiEnriched) {
    merged.aiEnriched = true;
  }
  return merged;
}

function mergeMistakesWithTombstones(localMistakes, remoteMistakes, localCleared, remoteCleared) {
  const mergedCleared = { ...localCleared };
  Object.entries(remoteCleared).forEach(([k, ts]) => {
    mergedCleared[k] = Math.max(mergedCleared[k] || 0, ts);
  });
  const finalCleared = capClearedTombstones(mergedCleared);

  const allKeys = new Set([...Object.keys(localMistakes), ...Object.keys(remoteMistakes)]);
  const mergedMistakes = {};

  for (const key of Array.from(allKeys).sort()) {
    const clearedAt = finalCleared[key] || 0;
    const localEntry = localMistakes[key] || null;
    const remoteEntry = remoteMistakes[key] || null;

    const localAlive = localEntry && !(clearedAt > 0 && getMistakeTimestamp(localEntry) < clearedAt);
    const remoteAlive = remoteEntry && !(clearedAt > 0 && getMistakeTimestamp(remoteEntry) < clearedAt);

    if (localAlive && remoteAlive) {
      mergedMistakes[key] = mergeTwoMistakeEntries(localEntry, remoteEntry);
    } else if (localAlive) {
      mergedMistakes[key] = deepCloneJson(localEntry);
    } else if (remoteAlive) {
      mergedMistakes[key] = deepCloneJson(remoteEntry);
    }
  }

  return {
    mistakes: mergedMistakes,
    clearedMistakes: finalCleared
  };
}

function parseDateKeyToUtcDay(dateKey) {
  if (typeof dateKey !== 'string') return null;
  const m = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const utc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isFinite(utc) ? Math.floor(utc / 86400000) : null;
}

function toLocalDateKey(ts) {
  const num = toSafeTimestamp(ts);
  if (!num) return '';
  const d = new Date(num);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isDailyEntryActive(val) {
  if (typeof val === 'number') return Number.isFinite(val) && val > 0;
  if (isPlainObject(val)) {
    return Object.values(val).some((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);
  }
  return false;
}

function isValidDateKey(val) {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

function normalizeSrsShield(raw) {
  if (!isPlainObject(raw)) {
    return {
      count: 1,
      maxCount: MAX_SHIELD_COUNT,
      protectedDates: [],
      earnedMilestones: [],
      lastDailyRewardWeek: '',
      lastConsumedDate: '',
      updatedAt: 0
    };
  }
  const maxCount = Math.min(MAX_SHIELD_COUNT, Math.max(1, toNonNegInt(raw.maxCount, MAX_SHIELD_COUNT)));
  const hasExplicitCount = raw.count !== undefined && raw.count !== null && Number.isFinite(Number(raw.count));
  const count = hasExplicitCount
    ? Math.min(maxCount, Math.max(0, Math.round(Number(raw.count))))
    : Math.min(1, maxCount);

  const protectedSet = new Set();
  if (Array.isArray(raw.protectedDates)) {
    raw.protectedDates.forEach((dk) => {
      if (isValidDateKey(dk)) protectedSet.add(dk);
    });
  }
  const protectedDates = Array.from(protectedSet).sort().slice(-MAX_PROTECTED_DATES);

  const milestoneSet = new Set();
  if (Array.isArray(raw.earnedMilestones)) {
    raw.earnedMilestones.forEach((m) => {
      const n = Math.round(Number(m));
      if (Number.isFinite(n) && n > 0) milestoneSet.add(n);
    });
  }
  const earnedMilestones = Array.from(milestoneSet).sort((a, b) => a - b);

  const lastDailyRewardWeek =
    typeof raw.lastDailyRewardWeek === 'string' && /^\d{4}-W\d{2}$/.test(raw.lastDailyRewardWeek)
      ? raw.lastDailyRewardWeek
      : '';

  let lastConsumedDate = isValidDateKey(raw.lastConsumedDate) ? raw.lastConsumedDate : '';
  if (!lastConsumedDate && protectedDates.length > 0) {
    lastConsumedDate = protectedDates[protectedDates.length - 1];
  }

  return {
    count,
    maxCount,
    protectedDates,
    earnedMilestones,
    lastDailyRewardWeek,
    lastConsumedDate,
    updatedAt: toSafeTimestamp(raw.updatedAt)
  };
}

function mergeSrsShield(localRaw, remoteRaw) {
  const a = normalizeSrsShield(localRaw);
  const b = normalizeSrsShield(remoteRaw);
  const maxCount = Math.min(MAX_SHIELD_COUNT, Math.max(a.maxCount, b.maxCount, MAX_SHIELD_COUNT));

  const protectedDates = Array.from(new Set([...a.protectedDates, ...b.protectedDates]))
    .sort()
    .slice(-MAX_PROTECTED_DATES);

  const earnedMilestones = Array.from(new Set([...a.earnedMilestones, ...b.earnedMilestones]))
    .sort((x, y) => x - y);

  const lastDailyRewardWeek =
    a.lastDailyRewardWeek >= b.lastDailyRewardWeek ? a.lastDailyRewardWeek : b.lastDailyRewardWeek;

  const consumedCandidates = [
    a.lastConsumedDate,
    b.lastConsumedDate,
    protectedDates.length > 0 ? protectedDates[protectedDates.length - 1] : ''
  ].filter(isValidDateKey).sort();
  const lastConsumedDate = consumedCandidates.length > 0 ? consumedCandidates[consumedCandidates.length - 1] : '';

  const tsA = toSafeTimestamp(a.updatedAt);
  const tsB = toSafeTimestamp(b.updatedAt);
  let count;
  if (tsA > tsB) {
    count = Math.min(maxCount, Math.max(0, a.count));
  } else if (tsB > tsA) {
    count = Math.min(maxCount, Math.max(0, b.count));
  } else {
    count = Math.min(maxCount, Math.max(a.count, b.count));
  }

  return {
    count,
    maxCount,
    protectedDates,
    earnedMilestones,
    lastDailyRewardWeek,
    lastConsumedDate,
    updatedAt: Math.max(tsA, tsB)
  };
}

function computeDeterministicStreak(dailyHistory, recordsMap, protectedDates = []) {
  const realDayNums = new Set();
  if (isPlainObject(dailyHistory)) {
    Object.entries(dailyHistory).forEach(([dateKey, val]) => {
      if (!isDailyEntryActive(val)) return;
      const dayNum = parseDateKeyToUtcDay(dateKey);
      if (dayNum !== null) realDayNums.add(dayNum);
    });
  }
  if (isPlainObject(recordsMap)) {
    Object.values(recordsMap).forEach((rec) => {
      if (!isPlainObject(rec)) return;
      const reviewed =
        (Number(rec.reviewCount) || 0) > 0 ||
        (Number(rec.reps) || 0) > 0 ||
        (Number(rec.lapses) || 0) > 0;
      const ts = toSafeTimestamp(rec.lastReviewedAt);
      if (reviewed && ts > 0) {
        const dayNum = parseDateKeyToUtcDay(toLocalDateKey(ts));
        if (dayNum !== null) realDayNums.add(dayNum);
      }
    });
  }
  if (realDayNums.size === 0) return 0;

  const effectiveDayNums = new Set(realDayNums);
  if (Array.isArray(protectedDates)) {
    protectedDates.forEach((dk) => {
      const dayNum = parseDateKeyToUtcDay(dk);
      if (dayNum !== null) effectiveDayNums.add(dayNum);
    });
  }

  const countFrom = (startDay) => {
    let streak = 0;
    let cursor = startDay;
    let hasReal = false;
    while (effectiveDayNums.has(cursor) && streak < 3650) {
      if (realDayNums.has(cursor)) hasReal = true;
      streak += 1;
      cursor -= 1;
    }
    return hasReal ? streak : 0;
  };

  let latestEffective = -Infinity;
  for (const d of effectiveDayNums) {
    if (d > latestEffective) latestEffective = d;
  }
  const fromEffective = countFrom(latestEffective);
  if (fromEffective > 0) return fromEffective;

  let latestReal = -Infinity;
  for (const d of realDayNums) {
    if (d > latestReal) latestReal = d;
  }
  return countFrom(latestReal);
}

function getSrsCardReviewCount(card) {
  if (!isPlainObject(card)) return 0;
  if (Number.isFinite(Number(card.reviewCount))) {
    return Math.max(0, Number(card.reviewCount));
  }
  return Math.max(0, Number(card.reps) || 0) + Math.max(0, Number(card.lapses) || 0);
}

function normalizeSrs(raw) {
  const safe = isPlainObject(raw) ? raw : {};
  const hasCardsKey = isPlainObject(safe.cards);
  const rawRecords = isPlainObject(safe.records) ? safe.records : {};
  const rawCards = hasCardsKey ? safe.cards : {};
  const combined = {};

  const ingest = (source) => {
    Object.entries(source).forEach(([k, rec]) => {
      if (!isPlainObject(rec)) return;
      const key = normalizeWordKey(rec.word || k);
      if (!key) return;
      const cloned = deepCloneJson(rec);
      cloned.word = cloned.word ? normalizeWordKey(cloned.word) : key;
      combined[key] = combined[key] ? mergeTwoSrsCards(combined[key], cloned) : cloned;
    });
  };
  ingest(rawCards);
  ingest(rawRecords);

  const rawMeta = isPlainObject(safe.meta) ? safe.meta : {};
  const dailyHistory = {};
  if (isPlainObject(rawMeta.dailyHistory)) {
    Object.entries(rawMeta.dailyHistory).forEach(([dateKey, val]) => {
      if (!dateKey) return;
      if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        dailyHistory[dateKey] = val;
      } else if (isPlainObject(val)) {
        dailyHistory[dateKey] = deepCloneJson(val);
      }
    });
  }

  const meta = {
    dailyHistory,
    lastActiveDate: typeof rawMeta.lastActiveDate === 'string' && rawMeta.lastActiveDate ? rawMeta.lastActiveDate : null,
    streakDays: toNonNegInt(rawMeta.streakDays, 0),
    migratedAt: toSafeTimestamp(rawMeta.migratedAt) || null,
    shield: normalizeSrsShield(rawMeta.shield)
  };

  const out = {
    version: Number.isFinite(Number(safe.version)) && Number(safe.version) > 0 ? Number(safe.version) : 1,
    records: combined,
    meta
  };
  if (hasCardsKey) {
    out.cards = combined;
  }
  return out;
}

function mergeTwoSrsCards(a, b) {
  const tsA = Math.max(toSafeTimestamp(a.lastReviewedAt), toSafeTimestamp(a.updatedAt));
  const tsB = Math.max(toSafeTimestamp(b.lastReviewedAt), toSafeTimestamp(b.updatedAt));
  const rcA = getSrsCardReviewCount(a);
  const rcB = getSrsCardReviewCount(b);
  const stageA = toNonNegInt(a.stage, 0);
  const stageB = toNonNegInt(b.stage, 0);

  let aWins = true;
  if (tsA !== tsB) {
    aWins = tsA > tsB;
  } else if (rcA !== rcB) {
    aWins = rcA > rcB;
  } else if (stageA !== stageB) {
    aWins = stageA >= stageB;
  }

  const primary = aWins ? a : b;
  const secondary = aWins ? b : a;
  const merged = {
    ...deepCloneJson(secondary),
    ...deepCloneJson(primary)
  };

  const createdA = toSafeTimestamp(a.createdAt);
  const createdB = toSafeTimestamp(b.createdAt);
  if (createdA && createdB) {
    merged.createdAt = Math.min(createdA, createdB);
  } else if (createdA || createdB) {
    merged.createdAt = createdA || createdB;
  }

  return merged;
}

function mergeDailyHistoryEntry(a, b) {
  if (typeof a === 'number' && typeof b === 'number') {
    return Math.max(a, b);
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    const out = {};
    for (const k of keys) {
      const va = a[k];
      const vb = b[k];
      if (typeof va === 'number' && typeof vb === 'number') {
        out[k] = Math.max(va, vb);
      } else if (va !== undefined && vb === undefined) {
        out[k] = deepCloneJson(va);
      } else if (vb !== undefined && va === undefined) {
        out[k] = deepCloneJson(vb);
      } else {
        out[k] = deepCloneJson(va);
      }
    }
    return out;
  }
  if (isPlainObject(a)) return deepCloneJson(a);
  if (isPlainObject(b)) return deepCloneJson(b);
  return Math.max(Number(a) || 0, Number(b) || 0);
}

function mergeSrs(localSrs, remoteSrs, preserveCardsAlias) {
  const allKeys = new Set([
    ...Object.keys(localSrs.records || {}),
    ...Object.keys(remoteSrs.records || {})
  ]);
  const mergedRecords = {};
  for (const key of Array.from(allKeys).sort()) {
    const a = localSrs.records[key];
    const b = remoteSrs.records[key];
    if (a && b) {
      mergedRecords[key] = mergeTwoSrsCards(a, b);
    } else {
      mergedRecords[key] = deepCloneJson(a || b);
    }
  }

  const historyKeys = new Set([
    ...Object.keys(localSrs.meta?.dailyHistory || {}),
    ...Object.keys(remoteSrs.meta?.dailyHistory || {})
  ]);
  const mergedDailyHistory = {};
  for (const dk of Array.from(historyKeys).sort()) {
    const va = localSrs.meta?.dailyHistory?.[dk];
    const vb = remoteSrs.meta?.dailyHistory?.[dk];
    if (va !== undefined && vb !== undefined) {
      mergedDailyHistory[dk] = mergeDailyHistoryEntry(va, vb);
    } else {
      mergedDailyHistory[dk] = deepCloneJson(va !== undefined ? va : vb);
    }
  }

  const candidateDates = [
    localSrs.meta?.lastActiveDate,
    remoteSrs.meta?.lastActiveDate,
    ...Object.keys(mergedDailyHistory).filter((dk) => isDailyEntryActive(mergedDailyHistory[dk]))
  ].filter((d) => typeof d === 'string' && d.length >= 8);
  candidateDates.sort();
  const lastActiveDate = candidateDates.length > 0 ? candidateDates[candidateDates.length - 1] : null;

  const mergedShield = mergeSrsShield(localSrs.meta?.shield, remoteSrs.meta?.shield);

  const computedStreak = computeDeterministicStreak(
    mergedDailyHistory,
    mergedRecords,
    mergedShield.protectedDates
  );
  const streakDays = Math.max(
    computedStreak,
    toNonNegInt(localSrs.meta?.streakDays, 0),
    toNonNegInt(remoteSrs.meta?.streakDays, 0)
  );

  const migA = toSafeTimestamp(localSrs.meta?.migratedAt);
  const migB = toSafeTimestamp(remoteSrs.meta?.migratedAt);
  const migratedAt = migA && migB ? Math.min(migA, migB) : (migA || migB || null);

  const out = {
    version: Math.max(Number(localSrs.version) || 1, Number(remoteSrs.version) || 1),
    records: mergedRecords,
    meta: {
      dailyHistory: mergedDailyHistory,
      lastActiveDate,
      streakDays,
      migratedAt,
      shield: mergedShield
    }
  };
  if (preserveCardsAlias) {
    out.cards = mergedRecords;
  }
  return out;
}

function normalizeCampaignStage(raw, fallbackKey) {
  if (!isPlainObject(raw)) return null;
  const [tbFromKey, unitFromKey] = String(fallbackKey || '').split('::');
  const textbookId = String(raw.textbookId || tbFromKey || '').trim();
  const unitId = String(raw.unitId || unitFromKey || '').trim();
  const key = textbookId && unitId ? `${textbookId}::${unitId}` : String(fallbackKey || '').trim();
  if (!key) return null;

  return {
    key,
    record: {
      textbookId,
      unitId,
      stars: Math.min(3, Math.max(0, toNonNegInt(raw.stars, 0))),
      bestScore: toNonNegInt(raw.bestScore, 0),
      bestGrade: typeof raw.bestGrade === 'string' ? raw.bestGrade : '',
      bestMastery: Math.min(100, toNonNegInt(raw.bestMastery, 0)),
      bestAccuracy: Math.min(100, toNonNegInt(raw.bestAccuracy, 0)),
      attempts: toNonNegInt(raw.attempts, 0),
      dictationCleared: Boolean(raw.dictationCleared),
      clearedAt: toSafeTimestamp(raw.clearedAt) || null,
      migrated: Boolean(raw.migrated)
    }
  };
}

function normalizeCampaign(raw) {
  const safe = isPlainObject(raw) ? raw : {};
  const stages = {};
  if (isPlainObject(safe.stages)) {
    Object.entries(safe.stages).forEach(([k, v]) => {
      const norm = normalizeCampaignStage(v, k);
      if (norm) {
        stages[norm.key] = stages[norm.key]
          ? mergeTwoCampaignStages(stages[norm.key], norm.record)
          : norm.record;
      }
    });
  }

  const claimedMilestones = {};
  if (isPlainObject(safe.claimedMilestones)) {
    Object.entries(safe.claimedMilestones).forEach(([k, v]) => {
      if (isPlainObject(v)) {
        claimedMilestones[k] = deepCloneJson(v);
      }
    });
  }

  const out = {
    version: Number.isFinite(Number(safe.version)) && Number(safe.version) > 0 ? Number(safe.version) : 1,
    stages,
    claimedMilestones,
    freeExplore: Boolean(safe.freeExplore),
    updatedAt: toSafeTimestamp(safe.updatedAt) || null
  };

  if (Array.isArray(safe.clearedStages)) {
    out.clearedStages = Array.from(
      new Set(safe.clearedStages.map((s) => String(s || '').trim()).filter(Boolean))
    ).sort();
  }
  return out;
}

function mergeTwoCampaignStages(a, b) {
  const rankA = GRADE_RANK[a.bestGrade] || 0;
  const rankB = GRADE_RANK[b.bestGrade] || 0;
  const clearedA = toSafeTimestamp(a.clearedAt);
  const clearedB = toSafeTimestamp(b.clearedAt);
  const latestCleared = Math.max(clearedA, clearedB) || null;

  return {
    textbookId: a.textbookId || b.textbookId || '',
    unitId: a.unitId || b.unitId || '',
    stars: Math.max(toNonNegInt(a.stars, 0), toNonNegInt(b.stars, 0)),
    bestScore: Math.max(toNonNegInt(a.bestScore, 0), toNonNegInt(b.bestScore, 0)),
    bestGrade: rankA >= rankB ? (a.bestGrade || '') : (b.bestGrade || ''),
    bestMastery: Math.max(toNonNegInt(a.bestMastery, 0), toNonNegInt(b.bestMastery, 0)),
    bestAccuracy: Math.max(toNonNegInt(a.bestAccuracy, 0), toNonNegInt(b.bestAccuracy, 0)),
    attempts: Math.max(toNonNegInt(a.attempts, 0), toNonNegInt(b.attempts, 0)),
    dictationCleared: Boolean(a.dictationCleared || b.dictationCleared),
    clearedAt: latestCleared,
    migrated: Boolean(a.migrated && b.migrated)
  };
}

function mergeCampaign(localCamp, remoteCamp) {
  const stageKeys = new Set([
    ...Object.keys(localCamp.stages || {}),
    ...Object.keys(remoteCamp.stages || {})
  ]);
  const stages = {};
  for (const k of Array.from(stageKeys).sort()) {
    const a = localCamp.stages[k];
    const b = remoteCamp.stages[k];
    stages[k] = a && b ? mergeTwoCampaignStages(a, b) : deepCloneJson(a || b);
  }

  const milestoneKeys = new Set([
    ...Object.keys(localCamp.claimedMilestones || {}),
    ...Object.keys(remoteCamp.claimedMilestones || {})
  ]);
  const claimedMilestones = {};
  for (const k of Array.from(milestoneKeys).sort()) {
    const a = localCamp.claimedMilestones[k];
    const b = remoteCamp.claimedMilestones[k];
    if (a && b) {
      const tsA = toSafeTimestamp(a.claimedAt);
      const tsB = toSafeTimestamp(b.claimedAt);
      const primary = tsA && (!tsB || tsA <= tsB) ? a : b;
      const secondary = primary === a ? b : a;
      claimedMilestones[k] = { ...deepCloneJson(secondary), ...deepCloneJson(primary) };
    } else {
      claimedMilestones[k] = deepCloneJson(a || b);
    }
  }

  const out = {
    version: Math.max(Number(localCamp.version) || 1, Number(remoteCamp.version) || 1),
    stages,
    claimedMilestones,
    freeExplore: Boolean(localCamp.freeExplore || remoteCamp.freeExplore),
    updatedAt: Math.max(toSafeTimestamp(localCamp.updatedAt), toSafeTimestamp(remoteCamp.updatedAt)) || null
  };

  if (Array.isArray(localCamp.clearedStages) || Array.isArray(remoteCamp.clearedStages)) {
    out.clearedStages = Array.from(
      new Set([...(localCamp.clearedStages || []), ...(remoteCamp.clearedStages || [])])
    ).sort();
  }
  return out;
}

function buildGrammarMistakeKey(m) {
  if (!isPlainObject(m)) return '';
  if (typeof m.key === 'string' && m.key.trim()) return m.key.trim();
  if (typeof m.id === 'string' && m.id.trim()) return m.id.trim();
  const p = String(m.point || '').trim().toLowerCase();
  const q = String(m.prompt || m.zh || '').trim().toLowerCase();
  return p || q ? `${p}::${q}` : '';
}

function normalizeGrammar(raw) {
  const safe = isPlainObject(raw) ? raw : {};
  const topics = {};
  if (isPlainObject(safe.topics)) {
    Object.entries(safe.topics).forEach(([topicId, entry]) => {
      if (!topicId || !isPlainObject(entry)) return;
      const attempts = toNonNegInt(entry.attempts, 0);
      const correct = Math.min(attempts || toNonNegInt(entry.correct, 0), toNonNegInt(entry.correct, 0));
      const norm = {
        studied: Boolean(entry.studied),
        attempts,
        correct,
        updatedAt: toSafeTimestamp(entry.updatedAt)
      };
      if (entry.mastered === true) {
        norm.mastered = true;
      }
      topics[topicId] = norm;
    });
  }

  const mistakes = [];
  if (Array.isArray(safe.mistakes)) {
    const seen = new Map();
    safe.mistakes.forEach((m) => {
      if (!isPlainObject(m)) return;
      const mKey = buildGrammarMistakeKey(m);
      if (!mKey) return;
      const cloned = deepCloneJson(m);
      cloned.id = String(cloned.id || cloned.key || mKey);
      cloned.wrongCount = Math.max(1, toNonNegInt(cloned.wrongCount, 1));
      cloned.updatedAt = toSafeTimestamp(cloned.updatedAt);
      if (seen.has(mKey)) {
        seen.set(mKey, mergeTwoGrammarMistakes(seen.get(mKey), cloned));
      } else {
        seen.set(mKey, cloned);
      }
    });
    for (const item of seen.values()) {
      mistakes.push(item);
    }
    mistakes.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0) || String(a.id).localeCompare(String(b.id)));
  }

  const rawPolicy = isPlainObject(safe.battlePolicy) ? safe.battlePolicy : {};
  const validModes = new Set(['all', 'studied', 'topic']);
  const battlePolicy = {
    mode: validModes.has(rawPolicy.mode) ? rawPolicy.mode : 'all',
    focusTopicId: typeof rawPolicy.focusTopicId === 'string' && rawPolicy.focusTopicId ? rawPolicy.focusTopicId : null
  };

  const out = {
    version: Number.isFinite(Number(safe.version)) && Number(safe.version) > 0 ? Number(safe.version) : 1,
    topics,
    mistakes,
    battlePolicy
  };

  if (isPlainObject(safe.clearedMistakes)) {
    const cm = {};
    Object.entries(safe.clearedMistakes).forEach(([k, v]) => {
      const ts = toSafeTimestamp(v);
      if (k && ts > 0) cm[k] = ts;
    });
    if (Object.keys(cm).length > 0) {
      out.clearedMistakes = cm;
    }
  }

  return out;
}

function mergeTwoGrammarMistakes(a, b) {
  const tsA = toSafeTimestamp(a.updatedAt);
  const tsB = toSafeTimestamp(b.updatedAt);
  const primary = tsA >= tsB ? a : b;
  const secondary = primary === a ? b : a;
  const merged = {
    ...deepCloneJson(secondary),
    ...deepCloneJson(primary),
    wrongCount: Math.max(toNonNegInt(a.wrongCount, 1), toNonNegInt(b.wrongCount, 1)),
    updatedAt: Math.max(tsA, tsB)
  };
  if (!merged.options && secondary.options) merged.options = deepCloneJson(secondary.options);
  if (merged.answer === null || merged.answer === undefined) {
    if (secondary.answer !== undefined) merged.answer = secondary.answer;
  }
  if (!merged.chunks && secondary.chunks) merged.chunks = deepCloneJson(secondary.chunks);
  return merged;
}

function getGrammarLatestActivity(g) {
  let maxTs = 0;
  Object.values(g.topics || {}).forEach((t) => {
    const ts = toSafeTimestamp(t?.updatedAt);
    if (ts > maxTs) maxTs = ts;
  });
  (g.mistakes || []).forEach((m) => {
    const ts = toSafeTimestamp(m?.updatedAt);
    if (ts > maxTs) maxTs = ts;
  });
  return maxTs;
}

function mergeGrammar(localGr, remoteGr) {
  const topicIds = new Set([
    ...Object.keys(localGr.topics || {}),
    ...Object.keys(remoteGr.topics || {})
  ]);
  const topics = {};
  for (const tid of Array.from(topicIds).sort()) {
    const a = localGr.topics[tid];
    const b = remoteGr.topics[tid];
    if (a && b) {
      const attempts = Math.max(toNonNegInt(a.attempts, 0), toNonNegInt(b.attempts, 0));
      const correct = Math.min(attempts, Math.max(toNonNegInt(a.correct, 0), toNonNegInt(b.correct, 0)));
      const mergedTopic = {
        studied: Boolean(a.studied || b.studied),
        attempts,
        correct,
        updatedAt: Math.max(toSafeTimestamp(a.updatedAt), toSafeTimestamp(b.updatedAt))
      };
      if (a.mastered || b.mastered) {
        mergedTopic.mastered = true;
      }
      topics[tid] = mergedTopic;
    } else {
      topics[tid] = deepCloneJson(a || b);
    }
  }

  const mergedCleared = {};
  const ingestCleared = (src) => {
    if (!isPlainObject(src)) return;
    Object.entries(src).forEach(([k, v]) => {
      const ts = toSafeTimestamp(v);
      if (k && ts > 0) mergedCleared[k] = Math.max(mergedCleared[k] || 0, ts);
    });
  };
  ingestCleared(localGr.clearedMistakes);
  ingestCleared(remoteGr.clearedMistakes);

  const mistakeMap = new Map();
  const ingestMistakes = (list) => {
    (list || []).forEach((m) => {
      const k = buildGrammarMistakeKey(m);
      if (!k) return;
      const clearedAt = Math.max(
        mergedCleared[k] || 0,
        m.id ? (mergedCleared[m.id] || 0) : 0,
        m.key ? (mergedCleared[m.key] || 0) : 0
      );
      if (clearedAt > 0 && toSafeTimestamp(m.updatedAt) < clearedAt) {
        return;
      }
      if (mistakeMap.has(k)) {
        mistakeMap.set(k, mergeTwoGrammarMistakes(mistakeMap.get(k), m));
      } else {
        mistakeMap.set(k, deepCloneJson(m));
      }
    });
  };
  ingestMistakes(localGr.mistakes);
  ingestMistakes(remoteGr.mistakes);

  const mistakes = Array.from(mistakeMap.values()).sort(
    (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0) || String(a.id || '').localeCompare(String(b.id || ''))
  );

  const localTs = getGrammarLatestActivity(localGr);
  const remoteTs = getGrammarLatestActivity(remoteGr);
  const battlePolicy = deepCloneJson(
    localTs >= remoteTs ? localGr.battlePolicy : remoteGr.battlePolicy
  );

  const out = {
    version: Math.max(Number(localGr.version) || 1, Number(remoteGr.version) || 1),
    topics,
    mistakes,
    battlePolicy
  };
  if (Object.keys(mergedCleared).length > 0) {
    out.clearedMistakes = mergedCleared;
  }
  return out;
}

function normalizeScenarios(raw) {
  const safe = isPlainObject(raw) ? raw : {};
  const completed = {};
  if (isPlainObject(safe.completed)) {
    Object.entries(safe.completed).forEach(([id, rec]) => {
      if (!id || !isPlainObject(rec)) return;
      const stars = Math.min(3, Math.max(0, toNonNegInt(rec.stars, 0)));
      const bestScore = Math.min(100, toNonNegInt(rec.bestScore, 0));
      completed[id] = {
        stars,
        bestScore,
        lastScore: Math.min(100, toNonNegInt(rec.lastScore, bestScore)),
        completedAt: toSafeTimestamp(rec.completedAt),
        attempts: toNonNegInt(rec.attempts, stars > 0 ? 1 : 0),
        spellingChallengesCleared: toNonNegInt(rec.spellingChallengesCleared, 0)
      };
    });
  }
  const recentIds = Array.isArray(safe.recentIds)
    ? Array.from(new Set(safe.recentIds.filter((id) => typeof id === 'string' && id.trim()))).slice(0, MAX_SCENARIO_RECENTS)
    : [];
  return { completed, recentIds };
}

function mergeScenarios(localSc, remoteSc) {
  const ids = new Set([
    ...Object.keys(localSc.completed || {}),
    ...Object.keys(remoteSc.completed || {})
  ]);
  const completed = {};
  for (const id of Array.from(ids).sort()) {
    const a = localSc.completed[id];
    const b = remoteSc.completed[id];
    if (a && b) {
      const tsA = toSafeTimestamp(a.completedAt);
      const tsB = toSafeTimestamp(b.completedAt);
      const bestScore = Math.max(toNonNegInt(a.bestScore, 0), toNonNegInt(b.bestScore, 0));
      completed[id] = {
        stars: Math.max(toNonNegInt(a.stars, 0), toNonNegInt(b.stars, 0)),
        bestScore,
        lastScore: tsA >= tsB ? toNonNegInt(a.lastScore, bestScore) : toNonNegInt(b.lastScore, bestScore),
        completedAt: Math.max(tsA, tsB),
        attempts: Math.max(toNonNegInt(a.attempts, 0), toNonNegInt(b.attempts, 0)),
        spellingChallengesCleared: Math.max(
          toNonNegInt(a.spellingChallengesCleared, 0),
          toNonNegInt(b.spellingChallengesCleared, 0)
        )
      };
    } else {
      completed[id] = deepCloneJson(a || b);
    }
  }

  const orderedByCompleted = Object.entries(completed)
    .filter(([, rec]) => toSafeTimestamp(rec.completedAt) > 0)
    .sort((a, b) => (b[1].completedAt || 0) - (a[1].completedAt || 0) || a[0].localeCompare(b[0]))
    .map(([id]) => id);

  const recentSet = new Set(orderedByCompleted);
  for (const id of [...(localSc.recentIds || []), ...(remoteSc.recentIds || [])]) {
    if (id && !recentSet.has(id)) recentSet.add(id);
  }
  const recentIds = Array.from(recentSet).slice(0, MAX_SCENARIO_RECENTS);

  return { completed, recentIds };
}

function normalizeAiEnrichments(raw) {
  const out = {};
  if (!isPlainObject(raw)) return out;
  Object.entries(raw).forEach(([k, v]) => {
    if (!isPlainObject(v)) return;
    const key = normalizeWordKey(v.word || k);
    if (!key) return;
    const cloned = deepCloneJson(v);
    cloned.updatedAt = toSafeTimestamp(cloned.updatedAt);
    out[key] = out[key] ? mergeTwoAiEnrichments(out[key], cloned) : cloned;
  });
  return out;
}

function mergeTwoAiEnrichments(a, b) {
  const tsA = toSafeTimestamp(a.updatedAt);
  const tsB = toSafeTimestamp(b.updatedAt);
  const primary = tsA >= tsB ? a : b;
  const secondary = primary === a ? b : a;
  const merged = {
    ...deepCloneJson(secondary),
    ...deepCloneJson(primary),
    updatedAt: Math.max(tsA, tsB)
  };

  const fields = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const f of fields) {
    if (f === 'updatedAt') continue;
    const pv = primary[f];
    const sv = secondary[f];
    if (typeof pv === 'string' || typeof sv === 'string') {
      merged[f] = pickNonEmptyString(pv, sv);
    } else if ((pv === undefined || pv === null) && sv !== undefined) {
      merged[f] = deepCloneJson(sv);
    }
  }
  if (a.aiEnriched || b.aiEnriched) {
    merged.aiEnriched = true;
  }
  return merged;
}

function mergeAiEnrichments(localMap, remoteMap) {
  const keys = new Set([...Object.keys(localMap || {}), ...Object.keys(remoteMap || {})]);
  const out = {};
  for (const k of Array.from(keys).sort()) {
    const a = localMap[k];
    const b = remoteMap[k];
    out[k] = a && b ? mergeTwoAiEnrichments(a, b) : deepCloneJson(a || b);
  }
  return out;
}

function flattenGrammarAiNotes(raw) {
  const list = [];
  if (Array.isArray(raw)) {
    raw.forEach((n) => {
      if (!isPlainObject(n)) return;
      list.push(deepCloneJson(n));
    });
  } else if (isPlainObject(raw) && isPlainObject(raw.byTopic)) {
    Object.entries(raw.byTopic).forEach(([topicId, arr]) => {
      if (!Array.isArray(arr)) return;
      arr.forEach((n) => {
        if (!isPlainObject(n)) return;
        const cloned = deepCloneJson(n);
        if (!cloned.topicId) cloned.topicId = topicId;
        list.push(cloned);
      });
    });
  }
  return list;
}

function notesToByTopicStore(notesList) {
  const byTopic = {};
  notesList.forEach((n) => {
    const topicId = String(n.topicId || 'general').trim() || 'general';
    if (!byTopic[topicId]) byTopic[topicId] = [];
    byTopic[topicId].push(deepCloneJson(n));
  });
  return { version: 1, byTopic };
}

function dedupeAndCapGrammarAiNotes(notesList) {
  const byId = new Map();
  const byTopicTs = new Map();
  const ordered = [];

  const mergeNoteFields = (existing, incoming) => {
    const tsE = toSafeTimestamp(existing.createdAt);
    const tsI = toSafeTimestamp(incoming.createdAt);
    const primary = tsI > tsE ? incoming : existing;
    const secondary = primary === incoming ? existing : incoming;
    const merged = {
      ...deepCloneJson(secondary),
      ...deepCloneJson(primary),
      createdAt: Math.max(tsE, tsI)
    };
    for (const k of Object.keys(secondary)) {
      if (typeof merged[k] === 'string' && !merged[k].trim() && typeof secondary[k] === 'string' && secondary[k].trim()) {
        merged[k] = secondary[k];
      }
    }
    return merged;
  };

  for (const rawNote of notesList) {
    if (!isPlainObject(rawNote)) continue;
    const note = deepCloneJson(rawNote);
    note.createdAt = toSafeTimestamp(note.createdAt);
    const id = typeof note.id === 'string' ? note.id.trim() : '';
    const topicId = String(note.topicId || '').trim();
    const topicTsKey = topicId && note.createdAt > 0 ? `${topicId}::${note.createdAt}` : '';

    let existingIdx = -1;
    if (id && byId.has(id)) {
      existingIdx = byId.get(id);
    } else if (topicTsKey && byTopicTs.has(topicTsKey)) {
      existingIdx = byTopicTs.get(topicTsKey);
    }

    if (existingIdx >= 0) {
      const merged = mergeNoteFields(ordered[existingIdx], note);
      ordered[existingIdx] = merged;
      if (merged.id) byId.set(String(merged.id).trim(), existingIdx);
      if (merged.topicId && merged.createdAt > 0) {
        byTopicTs.set(`${String(merged.topicId).trim()}::${merged.createdAt}`, existingIdx);
      }
    } else {
      const idx = ordered.length;
      ordered.push(note);
      if (id) byId.set(id, idx);
      if (topicTsKey) byTopicTs.set(topicTsKey, idx);
    }
  }

  ordered.sort((a, b) => {
    const diff = toSafeTimestamp(b.createdAt) - toSafeTimestamp(a.createdAt);
    if (diff !== 0) return diff;
    return String(a.id || '').localeCompare(String(b.id || ''));
  });

  return ordered.slice(0, MAX_GRAMMAR_AI_NOTES);
}

function normalizeGrammarAiNotes(raw) {
  const flat = dedupeAndCapGrammarAiNotes(flattenGrammarAiNotes(raw));
  if (Array.isArray(raw)) {
    return flat;
  }
  return notesToByTopicStore(flat);
}

function mergeGrammarAiNotes(localRaw, remoteRaw, returnFlatArray) {
  const mergedList = dedupeAndCapGrammarAiNotes([
    ...flattenGrammarAiNotes(localRaw),
    ...flattenGrammarAiNotes(remoteRaw)
  ]);
  return returnFlatArray ? mergedList : notesToByTopicStore(mergedList);
}

function normalizeCustomDeck(raw) {
  if (!isPlainObject(raw)) return null;
  const id = String(raw.id || '').trim();
  const title = String(raw.title || '').trim();
  if (!id && !title) return null;
  const cloned = deepCloneJson(raw);
  cloned.id = id || `deck-${title.toLowerCase().replace(/\s+/g, '-').slice(0, 32)}`;
  cloned.title = title || '未命名词单';
  cloned.playCount = Math.max(0, toNonNegInt(cloned.playCount, 1));
  cloned.createdAt = toSafeTimestamp(cloned.createdAt);
  if (cloned.updatedAt !== undefined) {
    cloned.updatedAt = toSafeTimestamp(cloned.updatedAt);
  }
  cloned.words = Array.isArray(cloned.words) ? cloned.words.filter((w) => w && (typeof w === 'string' || w.word)) : [];
  return cloned;
}

function normalizeCustomDecks(raw) {
  if (!Array.isArray(raw)) return [];
  const map = new Map();
  raw.forEach((item) => {
    const deck = normalizeCustomDeck(item);
    if (!deck) return;
    if (map.has(deck.id)) {
      map.set(deck.id, mergeTwoCustomDecks(map.get(deck.id), deck));
    } else {
      map.set(deck.id, deck);
    }
  });
  return Array.from(map.values())
    .sort((a, b) => {
      const tsA = Math.max(toSafeTimestamp(a.updatedAt), toSafeTimestamp(a.createdAt));
      const tsB = Math.max(toSafeTimestamp(b.updatedAt), toSafeTimestamp(b.createdAt));
      if (tsB !== tsA) return tsB - tsA;
      return String(a.id).localeCompare(String(b.id));
    })
    .slice(0, MAX_CUSTOM_DECKS);
}

function mergeTwoCustomDecks(a, b) {
  const tsA = Math.max(toSafeTimestamp(a.updatedAt), toSafeTimestamp(a.createdAt));
  const tsB = Math.max(toSafeTimestamp(b.updatedAt), toSafeTimestamp(b.createdAt));
  const primary = tsA >= tsB ? a : b;
  const secondary = primary === a ? b : a;
  const merged = {
    ...deepCloneJson(secondary),
    ...deepCloneJson(primary),
    playCount: Math.max(toNonNegInt(a.playCount, 0), toNonNegInt(b.playCount, 0)),
    createdAt: Math.max(toSafeTimestamp(a.createdAt), toSafeTimestamp(b.createdAt))
  };
  if (Array.isArray(primary.words) && primary.words.length > 0) {
    merged.words = deepCloneJson(primary.words);
  } else if (Array.isArray(secondary.words)) {
    merged.words = deepCloneJson(secondary.words);
  }
  return merged;
}

function mergeCustomDecks(localDecks, remoteDecks) {
  return normalizeCustomDecks([...(localDecks || []), ...(remoteDecks || [])]);
}

function normalizeDailyLocalEntry(raw, fallbackKey = '') {
  if (!isPlainObject(raw)) return null;
  const keyParts = String(fallbackKey || '').split(':');
  const dateKey = isValidDateKey(raw.dateKey)
    ? raw.dateKey
    : (isValidDateKey(keyParts[0]) ? keyParts[0] : '');
  const textbookId = String(raw.textbookId || keyParts.slice(1).join(':') || '').trim();
  if (!dateKey || !textbookId) return null;
  const key = `${dateKey}:${textbookId}`;

  const rawGrade = String(raw.grade || '').trim().toUpperCase();
  const grade = Object.prototype.hasOwnProperty.call(GRADE_RANK, rawGrade) ? rawGrade : '';
  const grammarRateVal =
    raw.grammarRate === null || raw.grammarRate === undefined || raw.grammarRate === ''
      ? null
      : Math.min(100, toNonNegInt(raw.grammarRate, 0));

  return {
    key,
    entry: {
      dateKey,
      textbookId,
      seed: typeof raw.seed === 'string' ? raw.seed : '',
      wordsSig:
        typeof raw.wordsSig === 'string'
          ? raw.wordsSig
          : (typeof raw.wordsSignature === 'string' ? raw.wordsSignature : ''),
      grade,
      score: Math.min(200000, toNonNegInt(raw.score, 0)),
      avgMastery: Math.min(100, toNonNegInt(raw.avgMastery, 0)),
      accuracy: Math.min(100, toNonNegInt(raw.accuracy, 0)),
      grammarRate: grammarRateVal,
      maxCombo: Math.min(1000, toNonNegInt(raw.maxCombo, 0)),
      wordsForged: Math.min(20, toNonNegInt(raw.wordsForged, 0)),
      durationSec: Math.min(3600, toNonNegInt(raw.durationSec, 0)),
      attempts: Math.max(1, toNonNegInt(raw.attempts, 1)),
      completedAt: toSafeTimestamp(raw.completedAt),
      synced: Boolean(raw.synced)
    }
  };
}

function isBetterDailyLocalEntry(a, b) {
  if (a.score !== b.score) return a.score > b.score;
  if (a.avgMastery !== b.avgMastery) return a.avgMastery > b.avgMastery;
  if (a.accuracy !== b.accuracy) return a.accuracy > b.accuracy;
  const durA = a.durationSec > 0 ? a.durationSec : Number.MAX_SAFE_INTEGER;
  const durB = b.durationSec > 0 ? b.durationSec : Number.MAX_SAFE_INTEGER;
  if (durA !== durB) return durA < durB;
  const grA = GRADE_RANK[a.grade] || 0;
  const grB = GRADE_RANK[b.grade] || 0;
  if (grA !== grB) return grA > grB;
  return a.completedAt >= b.completedAt;
}

function mergeTwoDailyLocalEntries(a, b) {
  const aWins = isBetterDailyLocalEntry(a, b);
  const primary = aWins ? a : b;
  const secondary = aWins ? b : a;
  const samePerf =
    a.score === b.score &&
    a.avgMastery === b.avgMastery &&
    a.accuracy === b.accuracy &&
    a.durationSec === b.durationSec;

  return {
    dateKey: primary.dateKey || secondary.dateKey,
    textbookId: primary.textbookId || secondary.textbookId,
    seed: pickNonEmptyString(primary.seed, secondary.seed) || '',
    wordsSig: pickNonEmptyString(primary.wordsSig, secondary.wordsSig) || '',
    grade: pickNonEmptyString(primary.grade, secondary.grade) || '',
    score: primary.score,
    avgMastery: primary.avgMastery,
    accuracy: primary.accuracy,
    grammarRate: primary.grammarRate !== null ? primary.grammarRate : secondary.grammarRate,
    maxCombo: Math.max(toNonNegInt(a.maxCombo, 0), toNonNegInt(b.maxCombo, 0)),
    wordsForged: Math.max(toNonNegInt(a.wordsForged, 0), toNonNegInt(b.wordsForged, 0)),
    durationSec: primary.durationSec || secondary.durationSec || 0,
    attempts: Math.max(toNonNegInt(a.attempts, 1), toNonNegInt(b.attempts, 1)),
    completedAt: primary.completedAt || secondary.completedAt || 0,
    synced: samePerf ? Boolean(a.synced || b.synced) : Boolean(primary.synced)
  };
}

export function normalizeDailyLocal(raw) {
  const safe = isPlainObject(raw) ? raw : {};
  const sourceMap = isPlainObject(safe.bestByKey)
    ? safe.bestByKey
    : (isPlainObject(safe.entries) ? safe.entries : safe);
  const map = {};

  Object.entries(sourceMap).forEach(([k, v]) => {
    if (k === 'version' || k === 'bestByKey' || k === 'entries') return;
    const norm = normalizeDailyLocalEntry(v, k);
    if (!norm) return;
    map[norm.key] = map[norm.key]
      ? mergeTwoDailyLocalEntries(map[norm.key], norm.entry)
      : norm.entry;
  });

  const sortedKeys = Object.keys(map).sort((a, b) => b.localeCompare(a));
  const capped = {};
  const limit = Math.min(sortedKeys.length, MAX_DAILY_LOCAL_ENTRIES);
  for (let i = 0; i < limit; i += 1) {
    const k = sortedKeys[i];
    capped[k] = map[k];
  }

  return {
    version: Number.isFinite(Number(safe.version)) && Number(safe.version) > 0 ? Number(safe.version) : 1,
    bestByKey: capped
  };
}

export function mergeDailyLocal(localRaw, remoteRaw) {
  const localNorm = normalizeDailyLocal(localRaw);
  const remoteNorm = normalizeDailyLocal(remoteRaw);
  const allKeys = new Set([
    ...Object.keys(localNorm.bestByKey || {}),
    ...Object.keys(remoteNorm.bestByKey || {})
  ]);
  const mergedMap = {};
  for (const key of Array.from(allKeys).sort((a, b) => b.localeCompare(a))) {
    const a = localNorm.bestByKey[key];
    const b = remoteNorm.bestByKey[key];
    mergedMap[key] = a && b ? mergeTwoDailyLocalEntries(a, b) : deepCloneJson(a || b);
  }

  const sortedKeys = Object.keys(mergedMap).sort((a, b) => b.localeCompare(a));
  const capped = {};
  const limit = Math.min(sortedKeys.length, MAX_DAILY_LOCAL_ENTRIES);
  for (let i = 0; i < limit; i += 1) {
    const k = sortedKeys[i];
    capped[k] = mergedMap[k];
  }

  return {
    version: Math.max(localNorm.version || 1, remoteNorm.version || 1),
    bestByKey: capped
  };
}

const utf8Encoder = typeof TextEncoder === 'function' ? new TextEncoder() : null;

function compareAscii(a, b) {
  const sa = String(a || '');
  const sb = String(b || '');
  if (sa < sb) return -1;
  if (sa > sb) return 1;
  return 0;
}

function getUtf8ByteLength(str) {
  if (typeof str !== 'string') return 0;
  if (utf8Encoder) {
    return utf8Encoder.encode(str).length;
  }
  if (typeof Buffer !== 'undefined' && typeof Buffer.byteLength === 'function') {
    return Buffer.byteLength(str, 'utf8');
  }
  let bytes = 0;
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

function truncateText(val, maxChars) {
  if (typeof val !== 'string') return '';
  return val.length <= maxChars ? val : val.slice(0, maxChars);
}

function deriveTutorSessionTitle(text = '') {
  const clean = String(text || '')
    .replace(/[*_`>#\-\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean) {
    return clean.length > 18 ? `${clean.slice(0, 17).trimEnd()}…` : clean;
  }
  return '新对话';
}

function capClearedTutorSessions(map) {
  const entries = Object.entries(map || {});
  entries.sort((a, b) => b[1] - a[1] || compareAscii(a[0], b[0]));
  const limit = Math.min(entries.length, MAX_TUTOR_CLEARED_TOMBSTONES);
  const out = {};
  for (let i = 0; i < limit; i += 1) {
    out[entries[i][0]] = entries[i][1];
  }
  return out;
}

function normalizeClearedTutorSessions(raw) {
  const map = {};
  if (!isPlainObject(raw)) return map;
  Object.entries(raw).forEach(([k, v]) => {
    const sid = String(k || '').trim().slice(0, 128);
    const ts = toSafeTimestamp(v);
    if (sid && ts > 0) {
      map[sid] = Math.max(map[sid] || 0, ts);
    }
  });
  return capClearedTutorSessions(map);
}

function normalizeTutorMessage(raw) {
  if (!isPlainObject(raw)) return null;
  const role = raw.role === 'user' ? 'user' : raw.role === 'assistant' ? 'assistant' : '';
  if (!role) return null;
  const rawContent = typeof raw.content === 'string' ? raw.content : '';
  if (!rawContent.trim()) return null;

  const content = truncateText(rawContent, MAX_TUTOR_MESSAGE_CHARS);
  const createdAt = toSafeTimestamp(raw.createdAt);
  const rawId = typeof raw.id === 'string' ? raw.id.trim().slice(0, 128) : '';
  const id = rawId || `${role}|${createdAt}|${content.slice(0, 64)}`;
  const reasoning =
    role === 'assistant' && typeof raw.reasoning === 'string'
      ? truncateText(raw.reasoning, MAX_TUTOR_REASONING_CHARS)
      : '';
  const model =
    role === 'assistant' && typeof raw.model === 'string'
      ? raw.model.trim().slice(0, 80)
      : '';

  return {
    id,
    role,
    content,
    reasoning,
    model,
    createdAt
  };
}

function mergeTwoTutorMessages(a, b) {
  const role =
    a.role === b.role
      ? a.role
      : (a.role === 'assistant' || b.role === 'assistant' ? 'assistant' : 'user');

  const contentA = a.content || '';
  const contentB = b.content || '';
  let content;
  if (contentA.length !== contentB.length) {
    content = contentA.length > contentB.length ? contentA : contentB;
  } else {
    content = compareAscii(contentA, contentB) >= 0 ? contentA : contentB;
  }

  let reasoning = '';
  if (role === 'assistant') {
    const rA = typeof a.reasoning === 'string' && a.reasoning.trim() ? a.reasoning : '';
    const rB = typeof b.reasoning === 'string' && b.reasoning.trim() ? b.reasoning : '';
    if (rA && rB) {
      if (rA.length !== rB.length) {
        reasoning = rA.length > rB.length ? rA : rB;
      } else {
        reasoning = compareAscii(rA, rB) >= 0 ? rA : rB;
      }
    } else {
      reasoning = rA || rB;
    }
  }

  let model = '';
  if (role === 'assistant') {
    const mA = typeof a.model === 'string' ? a.model.trim() : '';
    const mB = typeof b.model === 'string' ? b.model.trim() : '';
    if (mA && mB) {
      model = compareAscii(mA, mB) <= 0 ? mA : mB;
    } else {
      model = mA || mB;
    }
  }

  const tsA = toSafeTimestamp(a.createdAt);
  const tsB = toSafeTimestamp(b.createdAt);
  const createdAt = tsA > 0 && tsB > 0 ? Math.min(tsA, tsB) : (tsA || tsB || 0);

  return {
    id: a.id || b.id,
    role,
    content: truncateText(content, MAX_TUTOR_MESSAGE_CHARS),
    reasoning: truncateText(reasoning, MAX_TUTOR_REASONING_CHARS),
    model: model.slice(0, 80),
    createdAt
  };
}

function normalizeTutorMessageList(rawMessages, clearedAt = 0) {
  if (!Array.isArray(rawMessages)) return [];
  const byKey = new Map();
  for (const item of rawMessages) {
    const msg = normalizeTutorMessage(item);
    if (!msg) continue;
    if (clearedAt > 0 && msg.createdAt < clearedAt) continue;
    const key = msg.id;
    if (byKey.has(key)) {
      byKey.set(key, mergeTwoTutorMessages(byKey.get(key), msg));
    } else {
      byKey.set(key, msg);
    }
  }
  const sorted = Array.from(byKey.values()).sort(
    (a, b) => (a.createdAt || 0) - (b.createdAt || 0) || compareAscii(a.id, b.id)
  );
  return sorted.length > MAX_TUTOR_MESSAGES_PER_SESSION
    ? sorted.slice(-MAX_TUTOR_MESSAGES_PER_SESSION)
    : sorted;
}

function getTutorMessagesBounds(messages) {
  let minPos = 0;
  let maxTs = 0;
  for (const m of messages) {
    const ts = toSafeTimestamp(m.createdAt);
    if (ts > 0) {
      if (minPos === 0 || ts < minPos) minPos = ts;
      if (ts > maxTs) maxTs = ts;
    }
  }
  return { minPos, maxTs };
}

function normalizeTutorSession(raw, clearedAt = 0) {
  if (!isPlainObject(raw)) return null;
  const messages = normalizeTutorMessageList(raw.messages, clearedAt);
  const rawId = typeof raw.id === 'string' ? raw.id.trim().slice(0, 128) : '';
  const { minPos, maxTs } = getTutorMessagesBounds(messages);

  const rawCreated = toSafeTimestamp(raw.createdAt);
  const rawUpdated = toSafeTimestamp(raw.updatedAt);

  let createdAt = 0;
  if (rawCreated > 0 && minPos > 0) {
    createdAt = Math.min(rawCreated, minPos);
  } else {
    createdAt = rawCreated || minPos || rawUpdated;
  }
  const updatedAt = Math.max(rawUpdated, maxTs, createdAt);

  let id = rawId;
  if (!id) {
    if (messages.length === 0) return null;
    id = `ts_auto_${createdAt}_${messages[0].id.slice(0, 24)}`;
  }

  let title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 28) : '';
  if (messages.length === 0 && clearedAt > 0) {
    title = '新对话';
  } else if (!title) {
    if (messages.length > 0) {
      const firstUser = messages.find((m) => m.role === 'user') || messages[0];
      title = deriveTutorSessionTitle(firstUser.content);
    } else {
      title = '新对话';
    }
  }

  return {
    id,
    title,
    createdAt,
    updatedAt,
    messages
  };
}

function mergeTwoTutorSessions(a, b, clearedAt = 0) {
  const mergedMessages = normalizeTutorMessageList(
    [...(a.messages || []), ...(b.messages || [])],
    clearedAt
  );
  const { minPos, maxTs } = getTutorMessagesBounds(mergedMessages);

  const createdCandidates = [
    toSafeTimestamp(a.createdAt),
    toSafeTimestamp(b.createdAt),
    minPos
  ].filter((t) => t > 0);
  const createdAt = createdCandidates.length > 0 ? Math.min(...createdCandidates) : 0;

  const updatedAt = Math.max(
    toSafeTimestamp(a.updatedAt),
    toSafeTimestamp(b.updatedAt),
    maxTs,
    createdAt
  );

  let title = '新对话';
  if (mergedMessages.length === 0 && clearedAt > 0) {
    title = '新对话';
  } else {
    const titleA = typeof a.title === 'string' ? a.title.trim().slice(0, 28) : '';
    const titleB = typeof b.title === 'string' ? b.title.trim().slice(0, 28) : '';
    const meaningfulA = Boolean(titleA && titleA !== '新对话');
    const meaningfulB = Boolean(titleB && titleB !== '新对话');
    if (meaningfulA && meaningfulB) {
      const updA = toSafeTimestamp(a.updatedAt);
      const updB = toSafeTimestamp(b.updatedAt);
      if (updA !== updB) {
        title = updA > updB ? titleA : titleB;
      } else {
        title = compareAscii(titleA, titleB) <= 0 ? titleA : titleB;
      }
    } else if (meaningfulA) {
      title = titleA;
    } else if (meaningfulB) {
      title = titleB;
    } else if (mergedMessages.length > 0) {
      const firstUser = mergedMessages.find((m) => m.role === 'user') || mergedMessages[0];
      title = deriveTutorSessionTitle(firstUser.content);
    }
  }

  return {
    id: a.id || b.id,
    title,
    createdAt,
    updatedAt,
    messages: mergedMessages
  };
}

function sortAndCapTutorSessions(sessionsList) {
  const nonEmpty = [];
  const empty = [];
  for (const s of sessionsList) {
    if (s.messages.length > 0) {
      nonEmpty.push(s);
    } else {
      empty.push(s);
    }
  }
  const cmp = (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0) || compareAscii(a.id, b.id);
  nonEmpty.sort(cmp);
  empty.sort(cmp);

  if (nonEmpty.length === 0) {
    return empty.slice(0, 1);
  }
  return [...nonEmpty, ...empty.slice(0, 1)].slice(0, MAX_TUTOR_SESSIONS);
}

function enforceTutorSessionsByteBudget(store) {
  const measure = () => getUtf8ByteLength(JSON.stringify(store));
  if (measure() <= MAX_TUTOR_TOTAL_BYTES) {
    return store;
  }

  const getTrimPriorityOrder = () => {
    const activeIdx = store.sessions.findIndex((s) => s.id === store.activeSessionId);
    const order = [];
    for (let i = store.sessions.length - 1; i >= 0; i -= 1) {
      if (i !== activeIdx) order.push(store.sessions[i]);
    }
    if (activeIdx >= 0) {
      order.push(store.sessions[activeIdx]);
    }
    return order;
  };

  // Stage 1: Strip reasoning from oldest messages in least-priority sessions first
  for (const session of getTrimPriorityOrder()) {
    for (const msg of session.messages) {
      if (msg.reasoning) {
        msg.reasoning = '';
        if (measure() <= MAX_TUTOR_TOTAL_BYTES) {
          return store;
        }
      }
    }
  }

  // Stage 2: Drop oldest messages from oldest non-active sessions first
  while (measure() > MAX_TUTOR_TOTAL_BYTES) {
    let targetIdx = -1;
    for (let i = store.sessions.length - 1; i >= 0; i -= 1) {
      if (store.sessions[i].id === store.activeSessionId) continue;
      if (store.sessions[i].messages.length > 0) {
        targetIdx = i;
        break;
      }
    }
    if (targetIdx < 0) break;
    store.sessions[targetIdx].messages.shift();
    if (store.sessions[targetIdx].messages.length === 0 && store.sessions.length > 1) {
      store.sessions.splice(targetIdx, 1);
    }
  }

  // Stage 3: Drop oldest messages from active session if still over budget
  while (measure() > MAX_TUTOR_TOTAL_BYTES) {
    const active = store.sessions.find((s) => s.id === store.activeSessionId) || store.sessions[0];
    if (!active || active.messages.length <= 1) break;
    active.messages.shift();
  }

  // Stage 4: Safety net — truncate longest remaining message content if still over budget
  let guard = 0;
  while (measure() > MAX_TUTOR_TOTAL_BYTES && guard < 40) {
    guard += 1;
    let longestMsg = null;
    for (const session of store.sessions) {
      for (const msg of session.messages) {
        if (!longestMsg || msg.content.length > longestMsg.content.length) {
          longestMsg = msg;
        }
      }
    }
    if (!longestMsg || longestMsg.content.length <= 256) break;
    longestMsg.content = longestMsg.content.slice(
      0,
      Math.max(256, Math.floor(longestMsg.content.length / 2))
    );
  }

  if (store.activeSessionId && !store.sessions.some((s) => s.id === store.activeSessionId)) {
    store.activeSessionId = store.sessions[0]?.id || '';
  }

  return store;
}

export function normalizeAiTutorSessions(raw) {
  const isArr = Array.isArray(raw);
  const safe = isPlainObject(raw) ? raw : {};
  const clearedSessions = normalizeClearedTutorSessions(safe.clearedSessions);
  const rawSessions = isArr ? raw : (Array.isArray(safe.sessions) ? safe.sessions : []);

  const byId = new Map();
  for (const item of rawSessions) {
    const rawId = isPlainObject(item) && typeof item.id === 'string' ? item.id.trim().slice(0, 128) : '';
    const clearedAt = rawId ? (clearedSessions[rawId] || 0) : 0;
    const norm = normalizeTutorSession(item, clearedAt);
    if (!norm) continue;
    const effectiveClearedAt = clearedSessions[norm.id] || clearedAt;
    if (byId.has(norm.id)) {
      byId.set(norm.id, mergeTwoTutorSessions(byId.get(norm.id), norm, effectiveClearedAt));
    } else {
      byId.set(norm.id, norm);
    }
  }

  const sessions = sortAndCapTutorSessions(Array.from(byId.values()));
  const rawActiveId =
    typeof safe.activeSessionId === 'string' ? safe.activeSessionId.trim().slice(0, 128) : '';
  const activeSessionId =
    rawActiveId && sessions.some((s) => s.id === rawActiveId)
      ? rawActiveId
      : (sessions[0]?.id || '');

  const version =
    Number.isFinite(Number(safe.version)) && Number(safe.version) > 0
      ? Math.round(Number(safe.version))
      : 1;

  return enforceTutorSessionsByteBudget({
    version,
    activeSessionId,
    sessions,
    clearedSessions
  });
}

export function mergeAiTutorSessions(localRaw, remoteRaw) {
  const localNorm = normalizeAiTutorSessions(localRaw);
  const remoteNorm = normalizeAiTutorSessions(remoteRaw);

  const mergedClearedRaw = { ...localNorm.clearedSessions };
  Object.entries(remoteNorm.clearedSessions).forEach(([sid, ts]) => {
    mergedClearedRaw[sid] = Math.max(mergedClearedRaw[sid] || 0, ts);
  });
  const mergedCleared = capClearedTutorSessions(mergedClearedRaw);

  const localById = new Map(localNorm.sessions.map((s) => [s.id, s]));
  const remoteById = new Map(remoteNorm.sessions.map((s) => [s.id, s]));
  const allIds = Array.from(new Set([...localById.keys(), ...remoteById.keys()])).sort(compareAscii);

  const mergedList = [];
  for (const sid of allIds) {
    const clearedAt = mergedCleared[sid] || 0;
    const a = localById.get(sid) || null;
    const b = remoteById.get(sid) || null;
    if (a && b) {
      mergedList.push(mergeTwoTutorSessions(a, b, clearedAt));
    } else {
      const single = normalizeTutorSession(a || b, clearedAt);
      if (single) mergedList.push(single);
    }
  }

  const selected = sortAndCapTutorSessions(mergedList);
  const selectedById = new Map(selected.map((s) => [s.id, s]));
  const candA = localNorm.activeSessionId ? selectedById.get(localNorm.activeSessionId) : null;
  const candB = remoteNorm.activeSessionId ? selectedById.get(remoteNorm.activeSessionId) : null;

  let activeSessionId = '';
  if (candA && candB) {
    const aHas = candA.messages.length > 0 ? 1 : 0;
    const bHas = candB.messages.length > 0 ? 1 : 0;
    if (aHas !== bHas) {
      activeSessionId = aHas > bHas ? candA.id : candB.id;
    } else if (candA.updatedAt !== candB.updatedAt) {
      activeSessionId = candA.updatedAt > candB.updatedAt ? candA.id : candB.id;
    } else {
      activeSessionId = compareAscii(candA.id, candB.id) <= 0 ? candA.id : candB.id;
    }
  } else if (candA || candB) {
    const only = candA || candB;
    if (only.messages.length > 0 || (selected[0]?.messages.length || 0) === 0) {
      activeSessionId = only.id;
    } else {
      activeSessionId = selected[0]?.id || '';
    }
  } else {
    activeSessionId = selected[0]?.id || '';
  }

  return enforceTutorSessionsByteBudget({
    version: Math.max(localNorm.version || 1, remoteNorm.version || 1),
    activeSessionId,
    sessions: selected,
    clearedSessions: mergedCleared
  });
}

function clampRadioNum(val, min, max, fallback, decimals = 2) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.max(min, Math.min(max, n));
  if (decimals <= 0) return Math.round(clamped);
  const factor = 10 ** decimals;
  return Math.round(clamped * factor) / factor;
}

function normalizeRadioDrillPrefs(raw) {
  const safe = isPlainObject(raw) ? raw : {};
  const source =
    typeof safe.source === 'string' && safe.source.trim()
      ? safe.source.trim().slice(0, 32)
      : DEFAULT_RADIO_DRILL_PREFS.source;
  const mode =
    typeof safe.mode === 'string' && safe.mode.trim()
      ? safe.mode.trim().slice(0, 32)
      : DEFAULT_RADIO_DRILL_PREFS.mode;
  const repeatCount = clampRadioNum(safe.repeatCount, 1, 5, DEFAULT_RADIO_DRILL_PREFS.repeatCount, 0);
  const pauseSec = clampRadioNum(safe.pauseSec, 0, 10, DEFAULT_RADIO_DRILL_PREFS.pauseSec, 1);
  const accent =
    typeof safe.accent === 'string' && safe.accent.trim()
      ? safe.accent.trim().slice(0, 16)
      : DEFAULT_RADIO_DRILL_PREFS.accent;
  const rate = clampRadioNum(safe.rate, 0.5, 2.0, DEFAULT_RADIO_DRILL_PREFS.rate, 2);
  const shuffle = typeof safe.shuffle === 'boolean' ? safe.shuffle : DEFAULT_RADIO_DRILL_PREFS.shuffle;
  return {
    source,
    mode,
    repeatCount,
    pauseSec,
    accent,
    rate,
    shuffle
  };
}

export function normalizeRadioState(raw) {
  const safe = isPlainObject(raw) ? raw : {};

  const activeTrackId =
    typeof safe.activeTrackId === 'string' ? safe.activeTrackId.trim().slice(0, 80) : '';

  const rawTab = typeof safe.activeTab === 'string' ? safe.activeTab.trim().toLowerCase() : '';
  const activeTab = RADIO_VALID_TABS.has(rawTab) ? rawTab : 'scenarios';

  const completedSet = new Set();
  if (Array.isArray(safe.completedIds)) {
    for (const item of safe.completedIds) {
      const id = typeof item === 'string' ? item.trim().slice(0, 80) : '';
      if (id) completedSet.add(id);
    }
  }
  const completedIds = Array.from(completedSet).sort().slice(0, MAX_RADIO_COMPLETED_IDS);

  const positions = {};
  if (isPlainObject(safe.positions)) {
    const posEntries = Object.entries(safe.positions)
      .map(([k, v]) => [String(k || '').trim().slice(0, 80), Number(v)])
      .filter(([k, v]) => Boolean(k) && Number.isFinite(v))
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(0, MAX_RADIO_POSITIONS);
    for (const [k, v] of posEntries) {
      positions[k] = clampRadioNum(v, 0, MAX_RADIO_POSITION_SEC, 0, 2);
    }
  }

  const playbackRate = clampRadioNum(safe.playbackRate, 0.5, 2.0, 1, 2);
  const autoPlayNext = typeof safe.autoPlayNext === 'boolean' ? safe.autoPlayNext : true;
  const drillPrefs = normalizeRadioDrillPrefs(safe.drillPrefs);
  const updatedAt = toSafeTimestamp(safe.updatedAt);

  return {
    activeTrackId,
    activeTab,
    completedIds,
    positions,
    playbackRate,
    autoPlayNext,
    drillPrefs,
    updatedAt
  };
}

export function mergeRadioState(localRaw, remoteRaw) {
  const local = normalizeRadioState(localRaw);
  const remote = normalizeRadioState(remoteRaw);

  const completedIds = Array.from(new Set([...local.completedIds, ...remote.completedIds]))
    .sort()
    .slice(0, MAX_RADIO_COMPLETED_IDS);

  const tsLocal = toSafeTimestamp(local.updatedAt);
  const tsRemote = toSafeTimestamp(remote.updatedAt);
  const localWins =
    tsLocal > tsRemote ||
    (tsLocal === tsRemote && (Boolean(local.activeTrackId) || !remote.activeTrackId));

  const primary = localWins ? local : remote;
  const secondary = localWins ? remote : local;

  const allPosKeys = Array.from(
    new Set([...Object.keys(local.positions), ...Object.keys(remote.positions)])
  )
    .sort()
    .slice(0, MAX_RADIO_POSITIONS);

  const positions = {};
  for (const key of allPosKeys) {
    const hasPrimary = Object.prototype.hasOwnProperty.call(primary.positions, key);
    const hasSecondary = Object.prototype.hasOwnProperty.call(secondary.positions, key);
    if (tsLocal === tsRemote && hasPrimary && hasSecondary) {
      positions[key] = clampRadioNum(
        Math.max(local.positions[key], remote.positions[key]),
        0,
        MAX_RADIO_POSITION_SEC,
        0,
        2
      );
    } else if (hasPrimary) {
      positions[key] = clampRadioNum(primary.positions[key], 0, MAX_RADIO_POSITION_SEC, 0, 2);
    } else if (hasSecondary) {
      positions[key] = clampRadioNum(secondary.positions[key], 0, MAX_RADIO_POSITION_SEC, 0, 2);
    }
  }

  return {
    activeTrackId: primary.activeTrackId,
    activeTab: primary.activeTab,
    completedIds,
    positions,
    playbackRate: primary.playbackRate,
    autoPlayNext: primary.autoPlayNext,
    drillPrefs: { ...primary.drillPrefs },
    updatedAt: Math.max(tsLocal, tsRemote)
  };
}

function normalizePrefs(raw) {
  if (!isPlainObject(raw)) return {};
  return deepCloneJson(raw);
}

function normalizeBundleData(rawData) {
  const safe = isPlainObject(rawData) ? rawData : {};
  return {
    mastered: normalizeMastered(safe.mastered),
    mistakes: normalizeMistakesMap(safe.mistakes),
    clearedMistakes: normalizeClearedMistakes(safe.clearedMistakes),
    srs: normalizeSrs(safe.srs),
    campaign: normalizeCampaign(safe.campaign),
    grammar: normalizeGrammar(safe.grammar),
    scenarios: normalizeScenarios(safe.scenarios),
    aiEnrichments: normalizeAiEnrichments(safe.aiEnrichments),
    grammarAiNotes: normalizeGrammarAiNotes(safe.grammarAiNotes),
    customDecks: normalizeCustomDecks(safe.customDecks),
    dailyLocal: normalizeDailyLocal(safe.dailyLocal),
    aiTutorSessions: normalizeAiTutorSessions(safe.aiTutorSessions),
    radio: normalizeRadioState(safe.radio),
    prefs: normalizePrefs(safe.prefs)
  };
}

export function computeBundleSummary(data) {
  const safe = isPlainObject(data) ? data : normalizeBundleData({});

  const masteredCount = Array.isArray(safe.mastered) ? safe.mastered.length : 0;
  const mistakesCount = isPlainObject(safe.mistakes) ? Object.keys(safe.mistakes).length : 0;

  const srsRecords = isPlainObject(safe.srs?.records)
    ? safe.srs.records
    : (isPlainObject(safe.srs?.cards) ? safe.srs.cards : {});
  const srsCardsCount = Object.keys(srsRecords).length;

  let campaignClearedCount = 0;
  if (isPlainObject(safe.campaign?.stages)) {
    Object.values(safe.campaign.stages).forEach((st) => {
      if (isPlainObject(st) && toNonNegInt(st.stars, 0) > 0) {
        campaignClearedCount += 1;
      }
    });
  } else if (Array.isArray(safe.campaign?.clearedStages)) {
    campaignClearedCount = safe.campaign.clearedStages.length;
  }

  let grammarMasteredCount = 0;
  const grammarMistakes = Array.isArray(safe.grammar?.mistakes) ? safe.grammar.mistakes : [];
  if (isPlainObject(safe.grammar?.topics)) {
    Object.entries(safe.grammar.topics).forEach(([topicId, entry]) => {
      if (!isPlainObject(entry)) return;
      if (entry.mastered === true) {
        grammarMasteredCount += 1;
        return;
      }
      const attempts = toNonNegInt(entry.attempts, 0);
      const correct = toNonNegInt(entry.correct, 0);
      const masteryPct = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;
      const pendingTopicMistakes = grammarMistakes.filter((m) => m && m.topicId === topicId).length;
      if (attempts >= 2 && masteryPct >= 80 && pendingTopicMistakes === 0) {
        grammarMasteredCount += 1;
      }
    });
  }

  let scenariosCompletedCount = 0;
  if (isPlainObject(safe.scenarios?.completed)) {
    Object.values(safe.scenarios.completed).forEach((rec) => {
      if (isPlainObject(rec) && (toNonNegInt(rec.stars, 0) > 0 || toNonNegInt(rec.bestScore, 0) > 0)) {
        scenariosCompletedCount += 1;
      }
    });
  }

  const grammarNotesCount = flattenGrammarAiNotes(safe.grammarAiNotes).length;
  const enrichmentsCount = isPlainObject(safe.aiEnrichments) ? Object.keys(safe.aiEnrichments).length : 0;
  const aiNotesCount = grammarNotesCount + enrichmentsCount;

  const customDecksCount = Array.isArray(safe.customDecks) ? safe.customDecks.length : 0;
  const dailyCompletedCount = isPlainObject(safe.dailyLocal?.bestByKey)
    ? Object.keys(safe.dailyLocal.bestByKey).length
    : 0;
  const streakShieldCount = isPlainObject(safe.srs?.meta?.shield)
    ? Math.min(MAX_SHIELD_COUNT, toNonNegInt(safe.srs.meta.shield.count, 1))
    : 1;

  const tutorSessions = Array.isArray(safe.aiTutorSessions?.sessions)
    ? safe.aiTutorSessions.sessions
    : [];
  let tutorSessionsCount = 0;
  let tutorMessagesCount = 0;
  tutorSessions.forEach((s) => {
    const msgCount = Array.isArray(s?.messages) ? s.messages.length : 0;
    if (msgCount > 0) {
      tutorSessionsCount += 1;
      tutorMessagesCount += msgCount;
    }
  });

  const radioListenedCount = Array.isArray(safe.radio?.completedIds)
    ? safe.radio.completedIds.length
    : 0;

  return {
    masteredCount,
    mistakesCount,
    srsCardsCount,
    campaignClearedCount,
    grammarMasteredCount,
    scenariosCompletedCount,
    aiNotesCount,
    customDecksCount,
    dailyCompletedCount,
    streakShieldCount,
    tutorSessionsCount,
    tutorMessagesCount,
    radioListenedCount
  };
}

/* ============================================================================
 * Public Bundle Export / Validation / Pure Merge / Hydration / Backup APIs
 * ============================================================================ */

export function exportLocalBundle() {
  const now = Date.now();
  const data = normalizeBundleData({
    mastered: readLocalJson(STORAGE_KEYS.mastered, []),
    mistakes: readLocalJson(STORAGE_KEYS.mistakes, {}),
    clearedMistakes: readLocalJson(STORAGE_KEYS.clearedMistakes, {}),
    srs: readLocalJson(STORAGE_KEYS.srs, {}),
    campaign: readLocalJson(STORAGE_KEYS.campaign, {}),
    grammar: readLocalJson(STORAGE_KEYS.grammar, {}),
    scenarios: readLocalJson(STORAGE_KEYS.scenarios, {}),
    aiEnrichments: readLocalJson(STORAGE_KEYS.aiEnrichments, {}),
    grammarAiNotes: readLocalJson(STORAGE_KEYS.grammarAiNotes, { version: 1, byTopic: {} }),
    customDecks: readLocalJson(STORAGE_KEYS.customDecks, []),
    dailyLocal: readLocalJson(STORAGE_KEYS.dailyLocal, { version: 1, bestByKey: {} }),
    aiTutorSessions: readLocalJson(STORAGE_KEYS.aiTutorSessions, {
      version: 1,
      activeSessionId: '',
      sessions: [],
      clearedSessions: {}
    }),
    radio: readLocalJson(STORAGE_KEYS.radio, {}),
    prefs: readLocalJson(STORAGE_KEYS.prefs, {})
  });

  return {
    schemaVersion: SYNC_SCHEMA_VERSION,
    exportedAt: now,
    updatedAt: now,
    deviceId: getOrCreateDeviceId(),
    summary: computeBundleSummary(data),
    data
  };
}

export function validateBundle(raw) {
  let obj = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) {
      return { ok: false, valid: false, bundle: null, error: 'EMPTY_INPUT', message: '备份内容为空' };
    }
    try {
      obj = JSON.parse(trimmed);
    } catch {
      return { ok: false, valid: false, bundle: null, error: 'INVALID_JSON', message: 'JSON 格式错误，无法解析备份文件' };
    }
  }

  if (!isPlainObject(obj)) {
    return { ok: false, valid: false, bundle: null, error: 'INVALID_BUNDLE', message: '备份文件结构必须是 JSON 对象' };
  }

  if (obj.schemaVersion !== SYNC_SCHEMA_VERSION) {
    return {
      ok: false,
      valid: false,
      bundle: null,
      error: 'UNSUPPORTED_SCHEMA',
      message: `不支持的存档格式版本：${String(obj.schemaVersion || '缺失')}`
    };
  }

  if (!isPlainObject(obj.data)) {
    return { ok: false, valid: false, bundle: null, error: 'MISSING_DATA', message: '备份文件缺少有效的 data 字段' };
  }

  const data = normalizeBundleData(obj.data);
  const bundle = {
    schemaVersion: SYNC_SCHEMA_VERSION,
    exportedAt: toSafeTimestamp(obj.exportedAt),
    updatedAt: toSafeTimestamp(obj.updatedAt) || toSafeTimestamp(obj.exportedAt),
    deviceId: typeof obj.deviceId === 'string' ? obj.deviceId : '',
    summary: computeBundleSummary(data),
    data
  };

  return {
    ok: true,
    valid: true,
    bundle,
    error: null,
    message: ''
  };
}

/**
 * Pure, deterministic, side-effect-free merge of local and remote progress bundles.
 * Never mutates inputs; tolerates null/partial bundles gracefully.
 */
export function mergeProgressBundles(localBundle, remoteBundle) {
  const localRawData = isPlainObject(localBundle?.data) ? localBundle.data : {};
  const remoteRawData = isPlainObject(remoteBundle?.data) ? remoteBundle.data : {};

  const localData = normalizeBundleData(localRawData);
  const remoteData = normalizeBundleData(remoteRawData);

  const localTs = toSafeTimestamp(localBundle?.updatedAt) || toSafeTimestamp(localBundle?.exportedAt);
  const remoteTs = toSafeTimestamp(remoteBundle?.updatedAt) || toSafeTimestamp(remoteBundle?.exportedAt);

  const mergedMastered = normalizeMastered([...localData.mastered, ...remoteData.mastered]);

  const { mistakes: mergedMistakes, clearedMistakes: mergedCleared } = mergeMistakesWithTombstones(
    localData.mistakes,
    remoteData.mistakes,
    localData.clearedMistakes,
    remoteData.clearedMistakes
  );

  const preserveCardsAlias =
    isPlainObject(localRawData.srs?.cards) || isPlainObject(remoteRawData.srs?.cards);
  const mergedSrs = mergeSrs(localData.srs, remoteData.srs, preserveCardsAlias);

  const mergedCampaign = mergeCampaign(localData.campaign, remoteData.campaign);
  const mergedGrammar = mergeGrammar(localData.grammar, remoteData.grammar);
  const mergedScenarios = mergeScenarios(localData.scenarios, remoteData.scenarios);
  const mergedAiEnrichments = mergeAiEnrichments(localData.aiEnrichments, remoteData.aiEnrichments);

  const bothNotesFlatArrays =
    Array.isArray(localRawData.grammarAiNotes) && Array.isArray(remoteRawData.grammarAiNotes);
  const mergedGrammarAiNotes = mergeGrammarAiNotes(
    localData.grammarAiNotes,
    remoteData.grammarAiNotes,
    bothNotesFlatArrays
  );

  const mergedCustomDecks = mergeCustomDecks(localData.customDecks, remoteData.customDecks);
  const mergedDailyLocal = mergeDailyLocal(localData.dailyLocal, remoteData.dailyLocal);
  const mergedAiTutorSessions = mergeAiTutorSessions(
    localData.aiTutorSessions,
    remoteData.aiTutorSessions
  );
  const mergedRadio = mergeRadioState(localData.radio, remoteData.radio);

  const primaryPrefs = localTs >= remoteTs ? localData.prefs : remoteData.prefs;
  const secondaryPrefs = localTs >= remoteTs ? remoteData.prefs : localData.prefs;
  const mergedPrefs = {
    ...deepCloneJson(secondaryPrefs),
    ...deepCloneJson(primaryPrefs)
  };

  const mergedData = {
    mastered: mergedMastered,
    mistakes: mergedMistakes,
    clearedMistakes: mergedCleared,
    srs: mergedSrs,
    campaign: mergedCampaign,
    grammar: mergedGrammar,
    scenarios: mergedScenarios,
    aiEnrichments: mergedAiEnrichments,
    grammarAiNotes: mergedGrammarAiNotes,
    customDecks: mergedCustomDecks,
    dailyLocal: mergedDailyLocal,
    aiTutorSessions: mergedAiTutorSessions,
    radio: mergedRadio,
    prefs: mergedPrefs
  };

  const localCanon = canonicalStringify(localData);
  const remoteCanon = canonicalStringify(remoteData);
  const mergedCanon = canonicalStringify(mergedData);

  const localChanged = localCanon !== mergedCanon;
  const remoteChanged = remoteCanon !== mergedCanon;

  const merged = {
    schemaVersion: SYNC_SCHEMA_VERSION,
    exportedAt: Math.max(toSafeTimestamp(localBundle?.exportedAt), toSafeTimestamp(remoteBundle?.exportedAt)),
    updatedAt: Math.max(localTs, remoteTs),
    deviceId: String(localBundle?.deviceId || remoteBundle?.deviceId || ''),
    summary: computeBundleSummary(mergedData),
    data: mergedData
  };

  return {
    merged,
    localChanged,
    remoteChanged
  };
}

export function applyBundleToLocalStorage(bundle, options = {}) {
  const rawData = isPlainObject(bundle?.data) ? bundle.data : (isPlainObject(bundle) ? bundle : {});
  const data = normalizeBundleData(rawData);

  writeLocalJson(STORAGE_KEYS.mastered, data.mastered);
  writeLocalJson(STORAGE_KEYS.mistakes, data.mistakes);
  writeLocalJson(STORAGE_KEYS.clearedMistakes, data.clearedMistakes);

  // Always write canonical SRSEngine shape ({ version, records, meta })
  writeLocalJson(STORAGE_KEYS.srs, {
    version: data.srs.version || 1,
    records: data.srs.records || data.srs.cards || {},
    meta: data.srs.meta
  });

  writeLocalJson(STORAGE_KEYS.campaign, data.campaign);
  writeLocalJson(STORAGE_KEYS.grammar, data.grammar);
  writeLocalJson(STORAGE_KEYS.scenarios, data.scenarios);
  writeLocalJson(STORAGE_KEYS.aiEnrichments, data.aiEnrichments);

  // Always write canonical grammar-ai-panel shape ({ version: 1, byTopic })
  const notesStore = Array.isArray(data.grammarAiNotes)
    ? notesToByTopicStore(data.grammarAiNotes)
    : data.grammarAiNotes;
  writeLocalJson(STORAGE_KEYS.grammarAiNotes, notesStore);

  writeLocalJson(STORAGE_KEYS.customDecks, data.customDecks);
  writeLocalJson(STORAGE_KEYS.dailyLocal, data.dailyLocal);
  writeLocalJson(STORAGE_KEYS.aiTutorSessions, data.aiTutorSessions);
  writeLocalJson(STORAGE_KEYS.radio, data.radio);

  if (isPlainObject(data.prefs) && Object.keys(data.prefs).length > 0) {
    writeLocalJson(STORAGE_KEYS.prefs, data.prefs);
  }

  const summary = computeBundleSummary(data);
  if (!options?.silent) {
    dispatchWindowEvent(PROGRESS_HYDRATED_EVENT, {
      source: options?.source || 'cloud',
      summary,
      updatedAt: Date.now()
    });
  }

  return { ok: true, summary };
}

function formatBackupFilename(ts = Date.now()) {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `lexiblade-backup-${y}${m}${day}-${hh}${mm}.json`;
}

export function downloadProgressBackupJson() {
  const bundle = exportLocalBundle();
  const filename = formatBackupFilename(bundle.exportedAt);
  const jsonText = JSON.stringify(bundle, null, 2);

  try {
    const doc = globalThis?.document;
    const BlobCtor = globalThis?.Blob;
    const UrlApi = globalThis?.URL;
    if (doc && typeof doc.createElement === 'function' && BlobCtor && UrlApi && typeof UrlApi.createObjectURL === 'function') {
      const blob = new BlobCtor([jsonText], { type: 'application/json;charset=utf-8' });
      const url = UrlApi.createObjectURL(blob);
      const a = doc.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      if (doc.body && typeof doc.body.appendChild === 'function') {
        doc.body.appendChild(a);
        a.click();
        doc.body.removeChild(a);
      } else {
        a.click();
      }
      setTimeout(() => {
        try {
          UrlApi.revokeObjectURL(url);
        } catch {
          // Ignore
        }
      }, 1000);
    }
  } catch {
    // Non-browser environment still gets bundle payload back cleanly
  }

  return {
    ok: true,
    filename,
    bundle,
    summary: bundle.summary,
    bytes: jsonText.length
  };
}

export function importProgressBackupJson(rawTextOrObj) {
  const validated = validateBundle(rawTextOrObj);
  if (!validated.ok) {
    return {
      ok: false,
      error: validated.error,
      message: validated.message
    };
  }

  const localBundle = exportLocalBundle();
  const { merged, localChanged, remoteChanged } = mergeProgressBundles(localBundle, validated.bundle);
  applyBundleToLocalStorage(merged, { source: 'import' });

  cloudSyncManager._refreshSummary(merged.summary);
  const st = cloudSyncManager.getState();
  if (st.connected && st.apiAvailable) {
    cloudSyncManager.schedulePush('import');
  }

  return {
    ok: true,
    merged,
    localChanged,
    remoteChanged,
    summary: merged.summary
  };
}

/* ============================================================================
 * Cloud Sync Manager Singleton
 * ============================================================================ */

function createCloudSyncManager() {
  const listeners = new Set();

  let state = {
    initialized: false,
    status: 'idle', // 'idle' | 'syncing' | 'synced' | 'offline' | 'error' | 'unauthenticated'
    apiAvailable: !isSiteApiDisabled(),
    serverSessionActive: false,
    serverUser: null,
    lastSyncedAt: 0,
    lastSyncReason: '',
    version: 0,
    pendingPush: false,
    lastError: null,
    summary: computeBundleSummary(normalizeBundleData({}))
  };

  let inFlightSync = null;
  let pushTimerId = null;
  let pendingReason = 'change';
  let visibilityBound = false;

  function buildSnapshotState() {
    const auth = getAuthState();
    return {
      ...state,
      connected: Boolean(auth.connected || state.serverSessionActive),
      user: auth.user || state.serverUser || null,
      summary: { ...state.summary }
    };
  }

  function emitState() {
    const snap = buildSnapshotState();
    for (const fn of listeners) {
      try {
        fn(snap);
      } catch {
        // Isolate listener failures
      }
    }
    dispatchWindowEvent(SYNC_STATUS_EVENT, snap);
  }

  function patchState(partial) {
    state = { ...state, ...partial };
    emitState();
  }

  function clearPendingTimer() {
    if (pushTimerId !== null) {
      clearTimeout(pushTimerId);
      pushTimerId = null;
    }
  }

  function getFetcher() {
    return typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null;
  }

  async function safeFetchJson(url, init = {}) {
    const fetcher = getFetcher();
    if (!fetcher) {
      return { ok: false, status: 0, networkError: true, data: null };
    }
    try {
      const response = await fetcher(url, {
        credentials: 'same-origin',
        ...init
      });
      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }
      return {
        ok: response.ok,
        status: response.status,
        networkError: false,
        data
      };
    } catch (err) {
      return {
        ok: false,
        status: 0,
        networkError: true,
        error: err?.message || 'NETWORK_ERROR',
        data: null
      };
    }
  }

  function refreshLocalSummary(overrideSummary = null) {
    const nextSummary = overrideSummary || exportLocalBundle().summary;
    state = { ...state, summary: nextSummary };
  }

  function init() {
    getOrCreateDeviceId();
    refreshLocalSummary();

    if (isSiteApiDisabled()) {
      state.apiAvailable = false;
      state.status = 'offline';
    } else if (!getAuthState().connected && !state.serverSessionActive && state.status === 'idle') {
      state.status = 'unauthenticated';
    }

    if (!visibilityBound && globalThis?.document && typeof globalThis.document.addEventListener === 'function') {
      visibilityBound = true;
      globalThis.document.addEventListener('visibilitychange', () => {
        if (globalThis.document.visibilityState === 'visible' && state.pendingPush && !isArenaActive()) {
          schedulePush(pendingReason || 'resume');
        }
      });
    }

    state.initialized = true;
    emitState();
    return buildSnapshotState();
  }

  function getState() {
    refreshLocalSummary();
    return buildSnapshotState();
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }

  async function establishServerSession() {
    refreshLocalSummary();
    if (isSiteApiDisabled()) {
      patchState({
        apiAvailable: false,
        serverSessionActive: false,
        status: 'offline',
        lastError: null
      });
      return { ok: false, authenticated: false, apiAvailable: false };
    }

    const auth = getAuthState();
    if (auth.connected && auth.token) {
      const res = await safeFetchJson(API_ENDPOINTS.session, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders()
        },
        body: JSON.stringify({
          sub: auth.user?.sub || '',
          displayName: auth.user?.displayName || ''
        })
      });

      if (res.status === 404) {
        patchState({ apiAvailable: false, serverSessionActive: false, status: 'offline', lastError: null });
        return { ok: false, authenticated: false, apiAvailable: false };
      }
      if (res.networkError) {
        patchState({ apiAvailable: false, status: 'offline', lastError: null });
        return { ok: false, authenticated: false, offline: true };
      }
      if (res.ok && res.data?.authenticated) {
        patchState({
          apiAvailable: true,
          serverSessionActive: true,
          serverUser: res.data.user || auth.user,
          lastError: null,
          status: state.lastSyncedAt ? 'synced' : 'idle'
        });
        return { ok: true, authenticated: true, user: res.data.user || auth.user };
      }
      if (res.status === 401) {
        patchState({
          apiAvailable: true,
          serverSessionActive: false,
          serverUser: null,
          lastError: '授权凭证未被服务端接受'
        });
        return { ok: false, authenticated: false, status: 401 };
      }
      patchState({
        apiAvailable: true,
        serverSessionActive: false,
        lastError: res.data?.error || `HTTP_${res.status}`
      });
      return { ok: false, authenticated: false, status: res.status };
    }

    // No local visitor token — probe whether a persistent 30-day HttpOnly cookie session already exists
    const probe = await safeFetchJson(API_ENDPOINTS.session, { method: 'GET' });
    if (probe.status === 404) {
      patchState({ apiAvailable: false, serverSessionActive: false, status: 'offline', lastError: null });
      return { ok: false, authenticated: false, apiAvailable: false };
    }
    if (probe.networkError) {
      patchState({ apiAvailable: false, status: 'offline', lastError: null });
      return { ok: false, authenticated: false, offline: true };
    }
    if (probe.ok) {
      const authed = Boolean(probe.data?.authenticated);
      patchState({
        apiAvailable: true,
        serverSessionActive: authed,
        serverUser: authed ? (probe.data.user || null) : null,
        status: authed ? (state.lastSyncedAt ? 'synced' : 'idle') : 'unauthenticated',
        lastError: null
      });
      return { ok: true, authenticated: authed, user: authed ? (probe.data.user || null) : null };
    }
    return { ok: false, authenticated: false, status: probe.status };
  }

  async function postSnapshotPayload({ bundle, baseVersion, force }) {
    const auth = getAuthState();
    const deviceId = getOrCreateDeviceId();
    const payload = {
      ...bundle,
      updatedAt: Date.now(),
      deviceId
    };
    return safeFetchJson(API_ENDPOINTS.snapshot, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify({
        baseVersion: Number(baseVersion) || 0,
        force: Boolean(force),
        deviceId,
        displayName: auth.user?.displayName || state.serverUser?.displayName || '',
        summary: payload.summary,
        payload
      })
    });
  }

  async function executeSync({ reason = 'manual', force = false } = {}) {
    clearPendingTimer();
    refreshLocalSummary();

    if (isSiteApiDisabled()) {
      patchState({ apiAvailable: false, status: 'offline', pendingPush: false, lastError: null });
      return { ok: false, apiAvailable: false };
    }

    if (!state.apiAvailable && reason !== 'manual' && !force) {
      return { ok: false, skipped: true, apiAvailable: false };
    }

    let auth = getAuthState();
    if (!auth.connected && !state.serverSessionActive) {
      if (reason === 'manual' || reason === 'boot') {
        await establishServerSession();
        auth = getAuthState();
      }
      if (!auth.connected && !state.serverSessionActive) {
        patchState({ status: 'unauthenticated', pendingPush: false });
        return { ok: false, skipped: true, reason: 'unauthenticated' };
      }
    }

    patchState({ status: 'syncing', lastSyncReason: reason, lastError: null });

    const getRes = await safeFetchJson(API_ENDPOINTS.snapshot, {
      method: 'GET',
      headers: { ...getAuthHeaders() }
    });

    if (getRes.status === 404) {
      patchState({ apiAvailable: false, status: 'offline', pendingPush: false, lastError: null });
      return { ok: false, apiAvailable: false };
    }
    if (getRes.networkError) {
      patchState({ status: 'offline', lastError: null });
      return { ok: false, offline: true };
    }
    if (getRes.status === 401) {
      patchState({
        apiAvailable: true,
        serverSessionActive: false,
        status: 'unauthenticated',
        pendingPush: false,
        lastError: '云同步授权已失效，请重新登录'
      });
      return { ok: false, unauthorized: true };
    }
    if (!getRes.ok || !getRes.data) {
      const errMsg = getRes.data?.error || `同步拉取失败 (HTTP ${getRes.status})`;
      patchState({ apiAvailable: true, status: 'error', lastError: errMsg });
      return { ok: false, error: errMsg };
    }

    const exists = Boolean(getRes.data.exists && isPlainObject(getRes.data.payload));
    let remoteVersion = toNonNegInt(getRes.data.version, 0);
    const localBundle = exportLocalBundle();

    let bundleToPush = localBundle;
    let localChanged = false;
    let remoteChanged = !exists;

    if (exists) {
      const mergeRes = mergeProgressBundles(localBundle, getRes.data.payload);
      bundleToPush = mergeRes.merged;
      localChanged = mergeRes.localChanged;
      remoteChanged = mergeRes.remoteChanged;
      if (localChanged) {
        applyBundleToLocalStorage(bundleToPush, { source: 'cloud-sync' });
      }
    }

    const shouldPush = !exists || remoteChanged || Boolean(force);
    let pushed = false;

    if (shouldPush) {
      let postRes = await postSnapshotPayload({
        bundle: bundleToPush,
        baseVersion: exists ? remoteVersion : 0,
        force: Boolean(force)
      });

      // Automatic single retry on optimistic lock conflict (409 VERSION_CONFLICT)
      if (postRes.status === 409 && isPlainObject(postRes.data?.serverSnapshot)) {
        const serverSnap = postRes.data.serverSnapshot;
        const latestLocal = exportLocalBundle();
        const retriedMerge = isPlainObject(serverSnap.payload)
          ? mergeProgressBundles(latestLocal, serverSnap.payload)
          : { merged: latestLocal, localChanged: false };

        if (retriedMerge.localChanged) {
          applyBundleToLocalStorage(retriedMerge.merged, { source: 'cloud-sync-conflict' });
          localChanged = true;
        }
        bundleToPush = retriedMerge.merged;
        const retryBaseVersion = toNonNegInt(serverSnap.version, remoteVersion);

        postRes = await postSnapshotPayload({
          bundle: bundleToPush,
          baseVersion: retryBaseVersion,
          force: false
        });
      }

      if (postRes.status === 404) {
        patchState({ apiAvailable: false, status: 'offline', pendingPush: false, lastError: null });
        return { ok: false, apiAvailable: false };
      }
      if (postRes.networkError) {
        patchState({ status: 'offline', pendingPush: true, lastError: null });
        return { ok: false, offline: true };
      }
      if (postRes.status === 401) {
        patchState({
          apiAvailable: true,
          serverSessionActive: false,
          status: 'unauthenticated',
          pendingPush: false,
          lastError: '云同步授权已失效，请重新登录'
        });
        return { ok: false, unauthorized: true };
      }
      if (!postRes.ok) {
        const errMsg = postRes.data?.error || `同步上传失败 (HTTP ${postRes.status})`;
        patchState({ apiAvailable: true, status: 'error', lastError: errMsg });
        return { ok: false, error: errMsg };
      }

      remoteVersion = toNonNegInt(postRes.data?.version, remoteVersion + 1);
      pushed = true;
    }

    const finalSummary = exportLocalBundle().summary;
    patchState({
      apiAvailable: true,
      status: 'synced',
      version: remoteVersion,
      lastSyncedAt: Date.now(),
      lastSyncReason: reason,
      pendingPush: false,
      lastError: null,
      summary: finalSummary
    });

    return {
      ok: true,
      version: remoteVersion,
      localChanged,
      remoteChanged,
      pushed,
      summary: finalSummary
    };
  }

  function syncNow(opts = {}) {
    if (inFlightSync) {
      return inFlightSync;
    }
    inFlightSync = executeSync(opts).finally(() => {
      inFlightSync = null;
    });
    return inFlightSync;
  }

  function schedulePush(reason = 'change') {
    refreshLocalSummary();
    pendingReason = String(reason || 'change');
    clearPendingTimer();

    if (isSiteApiDisabled() || !state.apiAvailable) {
      patchState({ pendingPush: false });
      return;
    }

    const auth = getAuthState();
    if (!auth.connected && !state.serverSessionActive) {
      patchState({ pendingPush: false });
      return;
    }

    patchState({ pendingPush: true });

    const scheduleTimer = (delayMs) => {
      clearPendingTimer();
      pushTimerId = setTimeout(() => {
        pushTimerId = null;
        if (isArenaActive()) {
          // Zero network requests during active battle — defer again by 10s
          scheduleTimer(ARENA_DEFER_MS);
          return;
        }
        const curAuth = getAuthState();
        if (!curAuth.connected && !state.serverSessionActive) {
          patchState({ pendingPush: false });
          return;
        }
        syncNow({ reason: pendingReason });
      }, delayMs);
    };

    scheduleTimer(isArenaActive() ? ARENA_DEFER_MS : PUSH_DEBOUNCE_MS);
  }

  function recordMistakeCleared(word) {
    const key = normalizeWordKey(word);
    if (!key) return false;
    const cleared = normalizeClearedMistakes(readLocalJson(STORAGE_KEYS.clearedMistakes, {}));
    cleared[key] = Date.now();
    const ok = writeLocalJson(STORAGE_KEYS.clearedMistakes, capClearedTombstones(cleared));
    schedulePush('mistake_cleared');
    return ok;
  }

  async function clearServerSession() {
    clearPendingTimer();
    patchState({
      serverSessionActive: false,
      serverUser: null,
      pendingPush: false,
      status: state.apiAvailable ? 'unauthenticated' : 'offline',
      lastError: null
    });

    if (isSiteApiDisabled() || !state.apiAvailable) {
      return { ok: true, skipped: true };
    }

    const res = await safeFetchJson(API_ENDPOINTS.logout, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    if (res.status === 404) {
      patchState({ apiAvailable: false, status: 'offline' });
    }
    return { ok: true };
  }

  return {
    init,
    getState,
    subscribe,
    establishServerSession,
    syncNow,
    schedulePush,
    recordMistakeCleared,
    clearServerSession,
    _refreshSummary: refreshLocalSummary
  };
}

export const cloudSyncManager = createCloudSyncManager();
export { mergeProgressBundles as mergeBundles, exportLocalBundle as collectLocalBundle };
