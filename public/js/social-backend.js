// LexiBlade Adaptive 3-Layer Social & Co-op Sync Engine
// Supports: (1) site-api (/api/* SQLite), (2) Supabase / MemFire PostgREST, (3) local-p2p (localStorage + BroadcastChannel + Cross-Device Invite Links)
// Pure native ES Module · Zero external dependencies

export const SUPABASE_SCHEMA_SQL = `-- LexiBlade (词锋对决) · Clarvy 平台账号好友、学习小队与组队共斗云同步建表脚本
-- 兼容 Supabase / MemFire Cloud (PostgreSQL 15+ & PostgREST)
-- 可重复执行（幂等）。前端仅需填写 Project URL 与公开的 Publishable Anon Key，严禁填写 service_role。

CREATE TABLE IF NOT EXISTS lb_profiles (
  account_id TEXT PRIMARY KEY,
  platform_account TEXT NOT NULL UNIQUE,
  display_account TEXT NOT NULL,
  nickname TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '⚔️',
  friend_code TEXT NOT NULL UNIQUE,
  target_textbook TEXT NOT NULL DEFAULT 'pep-senior',
  bio TEXT NOT NULL DEFAULT '',
  is_bot BOOLEAN NOT NULL DEFAULT FALSE,
  mastered_count INTEGER NOT NULL DEFAULT 0,
  battles_count INTEGER NOT NULL DEFAULT 0,
  streak_days INTEGER NOT NULL DEFAULT 1,
  last_active_at BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lb_profiles_platform_account ON lb_profiles (platform_account);
CREATE INDEX IF NOT EXISTS idx_lb_profiles_friend_code ON lb_profiles (friend_code);
CREATE INDEX IF NOT EXISTS idx_lb_profiles_last_active ON lb_profiles (last_active_at DESC);

CREATE TABLE IF NOT EXISTS lb_friend_requests (
  id TEXT PRIMARY KEY,
  from_account_id TEXT NOT NULL,
  from_profile JSONB NOT NULL DEFAULT '{}'::jsonb,
  to_account_id TEXT NOT NULL,
  to_platform_account TEXT NOT NULL DEFAULT '',
  to_profile JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending',
  note TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL DEFAULT 0,
  updated_at BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_lb_friend_req_from ON lb_friend_requests (from_account_id, status);
CREATE INDEX IF NOT EXISTS idx_lb_friend_req_to ON lb_friend_requests (to_account_id, status);
CREATE INDEX IF NOT EXISTS idx_lb_friend_req_to_pa ON lb_friend_requests (to_platform_account, status);

CREATE TABLE IF NOT EXISTS lb_friendships (
  pair_key TEXT PRIMARY KEY,
  account_a TEXT NOT NULL,
  account_b TEXT NOT NULL,
  created_at BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_lb_friendships_a ON lb_friendships (account_a);
CREATE INDEX IF NOT EXISTS idx_lb_friendships_b ON lb_friendships (account_b);

CREATE TABLE IF NOT EXISTS lb_teams (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'raid',
  textbook_id TEXT NOT NULL DEFAULT 'pep-senior',
  textbook_name TEXT NOT NULL DEFAULT '',
  unit_id TEXT NOT NULL DEFAULT '',
  unit_name TEXT NOT NULL DEFAULT '',
  daily_goal INTEGER NOT NULL DEFAULT 6,
  owner_account_id TEXT NOT NULL,
  members JSONB NOT NULL DEFAULT '[]'::jsonb,
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  weak_words JSONB NOT NULL DEFAULT '[]'::jsonb,
  raid_state JSONB,
  created_at BIGINT NOT NULL DEFAULT 0,
  updated_at BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_lb_teams_code ON lb_teams (code);
CREATE INDEX IF NOT EXISTS idx_lb_teams_updated ON lb_teams (updated_at DESC);

CREATE TABLE IF NOT EXISTS lb_raid_events (
  id TEXT PRIMARY KEY,
  team_id TEXT NOT NULL,
  raid_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  action JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_lb_raid_events_team_time ON lb_raid_events (team_id, created_at DESC);

CREATE TABLE IF NOT EXISTS lb_leaderboard (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL DEFAULT '',
  platform_account TEXT NOT NULL DEFAULT '',
  display_account TEXT NOT NULL DEFAULT '',
  nickname TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '⚔️',
  team_id TEXT NOT NULL DEFAULT '',
  team_name TEXT NOT NULL DEFAULT '',
  textbook_id TEXT NOT NULL,
  textbook_name TEXT NOT NULL,
  unit_name TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'focus',
  grade TEXT NOT NULL DEFAULT 'A',
  score INTEGER NOT NULL DEFAULT 0,
  mastery_avg INTEGER NOT NULL DEFAULT 0,
  accuracy INTEGER NOT NULL DEFAULT 0,
  grammar_rate INTEGER,
  max_combo INTEGER NOT NULL DEFAULT 0,
  words_forged INTEGER NOT NULL DEFAULT 0,
  duration_sec INTEGER NOT NULL DEFAULT 60,
  created_at BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_lb_leaderboard_tb_score ON lb_leaderboard (textbook_id, score DESC);
CREATE INDEX IF NOT EXISTS idx_lb_leaderboard_account ON lb_leaderboard (account_id);

CREATE TABLE IF NOT EXISTS lb_decks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  author_account_id TEXT NOT NULL DEFAULT '',
  play_count INTEGER NOT NULL DEFAULT 1,
  words JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_lb_decks_created ON lb_decks (created_at DESC);

-- ==================== Row Level Security (RLS) ====================
-- 轻量级英语学习社交库（仅存放公开学习名片、学习小队与战绩，不含任何密码或敏感凭据）
ALTER TABLE lb_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE lb_friend_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE lb_friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE lb_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE lb_raid_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE lb_leaderboard ENABLE ROW LEVEL SECURITY;
ALTER TABLE lb_decks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lb_profiles_public_rw ON lb_profiles;
CREATE POLICY lb_profiles_public_rw ON lb_profiles
  FOR ALL TO anon, authenticated
  USING (true)
  WITH CHECK (length(account_id) >= 4 AND length(nickname) >= 1);

DROP POLICY IF EXISTS lb_friend_requests_public_rw ON lb_friend_requests;
CREATE POLICY lb_friend_requests_public_rw ON lb_friend_requests
  FOR ALL TO anon, authenticated
  USING (true)
  WITH CHECK (length(from_account_id) >= 4 AND length(to_account_id) >= 4);

DROP POLICY IF EXISTS lb_friendships_public_rw ON lb_friendships;
CREATE POLICY lb_friendships_public_rw ON lb_friendships
  FOR ALL TO anon, authenticated
  USING (true)
  WITH CHECK (length(account_a) >= 4 AND length(account_b) >= 4);

DROP POLICY IF EXISTS lb_teams_public_rw ON lb_teams;
CREATE POLICY lb_teams_public_rw ON lb_teams
  FOR ALL TO anon, authenticated
  USING (true)
  WITH CHECK (length(code) >= 4 AND length(name) >= 1);

DROP POLICY IF EXISTS lb_raid_events_public_rw ON lb_raid_events;
CREATE POLICY lb_raid_events_public_rw ON lb_raid_events
  FOR ALL TO anon, authenticated
  USING (true)
  WITH CHECK (length(team_id) >= 4 AND length(account_id) >= 4);

DROP POLICY IF EXISTS lb_leaderboard_public_rw ON lb_leaderboard;
CREATE POLICY lb_leaderboard_public_rw ON lb_leaderboard
  FOR ALL TO anon, authenticated
  USING (true)
  WITH CHECK (length(nickname) >= 1 AND score >= 0);

DROP POLICY IF EXISTS lb_decks_public_rw ON lb_decks;
CREATE POLICY lb_decks_public_rw ON lb_decks
  FOR ALL TO anon, authenticated
  USING (true)
  WITH CHECK (length(title) >= 1);
`;

export const AI_STUDY_COMPANIONS = Object.freeze([
  Object.freeze({
    accountId: 'bot_nova_mentor',
    platformAccount: 'ai-nova@clarvy.bot',
    displayAccount: 'AI 陪练 · @nova-bot',
    nickname: '星灵助教 Nova',
    avatar: '🤖',
    friendCode: 'CLV-BOT1-NOVA',
    isBot: true,
    targetTextbook: 'pep-senior',
    masteredCount: 420,
    battlesCount: 68,
    streakDays: 30,
    bio: 'AI 陪练学友（明确非真人）· 专注高中与四级高频拼写节奏伴练，共斗时定期提供语法圣盾支援'
  }),
  Object.freeze({
    accountId: 'bot_aria_scholar',
    platformAccount: 'ai-aria@clarvy.bot',
    displayAccount: 'AI 陪练 · @aria-bot',
    nickname: '语韵学者 Aria',
    avatar: '🦉',
    friendCode: 'CLV-BOT2-ARIA',
    isBot: true,
    targetTextbook: 'ielts',
    masteredCount: 680,
    battlesCount: 95,
    streakDays: 45,
    bio: 'AI 陪练学友（明确非真人）· 擅长六级/考研/雅思高阶词根共斗与薄弱词复盘陪练'
  })
]);

const STORAGE_DB = 'lexiblade_social_db_v2';
const STORAGE_CLOUD_CFG = 'lexiblade_social_cloud_cfg_v2';
const STORAGE_LOCAL_ACCOUNTS = 'lexiblade_social_local_accounts_v2';
const STORAGE_LAST_ACCOUNT = 'lexiblade_social_last_account_v2';
const SESSION_CURRENT_ACCOUNT = 'lexiblade_social_session_account_v2';
const SESSION_ACTIVE_TEAM = 'lexiblade_social_active_team_v2';
const LEGACY_LEADERBOARD_KEY = 'lexiblade_leaderboard_v1';
const LEGACY_DECKS_KEY = 'lexiblade_custom_decks_v1';
const LEGACY_MASTERED_KEY = 'lexiblade_mastered_v1';
const LEGACY_NICK_KEY = 'lexiblade_nickname_v1';
const CHANNEL_NAME = 'lexiblade_social_sync_v1';

const FRIEND_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TAB_ID = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

// In-memory storage fallback for non-browser / restricted environments
const memLocal = new Map();
const memSession = new Map();

function readStorage(key, useSession = false) {
  try {
    const store = useSession
      ? (typeof sessionStorage !== 'undefined' ? sessionStorage : null)
      : (typeof localStorage !== 'undefined' ? localStorage : null);
    if (store) return store.getItem(key);
  } catch (_) {}
  return (useSession ? memSession : memLocal).get(key) ?? null;
}

function writeStorage(key, value, useSession = false) {
  try {
    const store = useSession
      ? (typeof sessionStorage !== 'undefined' ? sessionStorage : null)
      : (typeof localStorage !== 'undefined' ? localStorage : null);
    if (store) {
      if (value === null || value === undefined) store.removeItem(key);
      else store.setItem(key, value);
      return;
    }
  } catch (_) {}
  const map = useSession ? memSession : memLocal;
  if (value === null || value === undefined) map.delete(key);
  else map.set(key, value);
}

function loadJSON(key, fallback, useSession = false) {
  try {
    const raw = readStorage(key, useSession);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

function saveJSON(key, val, useSession = false) {
  try {
    writeStorage(key, JSON.stringify(val), useSession);
  } catch (_) {}
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// Dual independent 32-bit deterministic hashes (FNV-1a + DJB2-XOR)
function hashStringPair(input) {
  const str = String(input || '');
  let h1 = 0x811c9dc5;
  let h2 = 5381;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = ((Math.imul(h2, 33) ^ c) >>> 0);
  }
  return [h1 >>> 0, h2 >>> 0];
}

export function maskPlatformAccount(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const atIdx = s.indexOf('@');
  if (atIdx > 0 && atIdx < s.length - 1) {
    const local = s.slice(0, atIdx);
    const domain = s.slice(atIdx + 1);
    const keep = local.length <= 2 ? 1 : (local.length <= 4 ? 2 : 3);
    return `${local.slice(0, keep)}***@${domain}`;
  }
  const clean = s.replace(/^@+/, '');
  return clean ? `@${clean}` : '';
}

function normalizeAndValidatePlatformAccount(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return { ok: false, error: '请输入您的从简 Clarvy 平台账号（邮箱或用户名）' };
  }
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (trimmed.includes('@') && !trimmed.startsWith('@')) {
    if (!emailRe.test(trimmed) || trimmed.length > 120) {
      return { ok: false, error: '邮箱格式不正确，请输入有效的从简平台登录邮箱' };
    }
    return { ok: true, normalized: trimmed.toLowerCase(), isEmail: true };
  }
  const handleBody = trimmed.replace(/^@+/, '');
  const handleRe = /^[A-Za-z0-9\u4e00-\u9fa5][A-Za-z0-9._\-\u4e00-\u9fa5]{2,29}$/;
  if (!handleRe.test(handleBody)) {
    return {
      ok: false,
      error: '用户名需为 3–30 位字母、数字、中文或 . _ - 字符，或直接填写平台邮箱'
    };
  }
  return { ok: true, normalized: `@${handleBody.toLowerCase()}`, isEmail: false };
}

function makeAccountId(normalizedPlatformAccount) {
  const [h1, h2] = hashStringPair(`clarvy:acc:${normalizedPlatformAccount}`);
  return `clv_${h1.toString(36).padStart(7, '0')}${h2.toString(36).padStart(7, '0')}`;
}

function makeFriendCode(normalizedPlatformAccount) {
  const [h1, h2] = hashStringPair(`clarvy:fc:${normalizedPlatformAccount}`);
  let n1 = h1;
  let n2 = h2;
  let p1 = '';
  let p2 = '';
  for (let i = 0; i < 4; i++) {
    p1 += FRIEND_CODE_ALPHABET[n1 % FRIEND_CODE_ALPHABET.length];
    n1 = Math.floor(n1 / FRIEND_CODE_ALPHABET.length);
    p2 += FRIEND_CODE_ALPHABET[n2 % FRIEND_CODE_ALPHABET.length];
    n2 = Math.floor(n2 / FRIEND_CODE_ALPHABET.length);
  }
  return `CLV-${p1}-${p2}`;
}

function makeTeamCode() {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += FRIEND_CODE_ALPHABET[Math.floor(Math.random() * FRIEND_CODE_ALPHABET.length)];
  }
  return `TEAM-${code}`;
}

function makePairKey(a, b) {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

function deriveDefaultNickname(normalized) {
  if (!normalized) return '词锋学友';
  if (normalized.startsWith('@')) return normalized.slice(1).slice(0, 16);
  const local = normalized.split('@')[0] || '词锋学友';
  return local.slice(0, 16);
}

function encodeBase64Url(obj) {
  const json = JSON.stringify(obj);
  if (typeof TextEncoder !== 'undefined' && typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(json, 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }
  return '';
}

function decodeBase64Url(token) {
  try {
    const clean = String(token || '').trim().replace(/-/g, '+').replace(/_/g, '/');
    if (!clean) return null;
    const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
    let json = '';
    if (typeof atob === 'function' && typeof TextDecoder !== 'undefined') {
      const bin = atob(padded);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      json = new TextDecoder().decode(bytes);
    } else if (typeof Buffer !== 'undefined') {
      json = Buffer.from(padded, 'base64').toString('utf8');
    } else {
      return null;
    }
    return JSON.parse(json);
  } catch (_) {
    return null;
  }
}

function maskAnonKey(key) {
  const s = String(key || '').trim();
  if (!s) return '';
  if (s.length <= 14) return `${s.slice(0, 4)}***`;
  return `${s.slice(0, 10)}...${s.slice(-6)}`;
}

function isServiceRoleKey(key) {
  const s = String(key || '').trim();
  if (!s) return false;
  if (/service[_-]?role/i.test(s) || s.startsWith('sb_secret_')) return true;
  const parts = s.split('.');
  if (parts.length === 3) {
    const payload = decodeBase64Url(parts[1]);
    if (payload && String(payload.role || '').toLowerCase() === 'service_role') {
      return true;
    }
  }
  return false;
}

function getBasePageUrl() {
  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    const origin = window.location.origin === 'null' ? '' : window.location.origin;
    return `${origin}${window.location.pathname || ''}`;
  }
  return '';
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 4500) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetch(url, {
      ...options,
      signal: controller ? controller.signal : undefined
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function createEmptyDb() {
  const profiles = {};
  AI_STUDY_COMPANIONS.forEach(bot => {
    profiles[bot.accountId] = { ...bot, lastActiveAt: Date.now() };
  });
  return {
    profiles,
    friendRequests: [],
    friendships: [],
    teams: {},
    raids: {},
    leaderboard: [],
    decks: [],
    seenTeamsByAccount: {},
    updatedAt: Date.now()
  };
}

function normalizeProfileFromRow(row) {
  if (!row) return null;
  const platformAccount = row.platformAccount || row.platform_account || '';
  const accountId = row.accountId || row.account_id || (platformAccount ? makeAccountId(platformAccount) : '');
  if (!accountId) return null;
  return {
    accountId,
    platformAccount,
    displayAccount: row.displayAccount || row.display_account || maskPlatformAccount(platformAccount),
    nickname: row.nickname || deriveDefaultNickname(platformAccount),
    avatar: row.avatar || '⚔️',
    friendCode: row.friendCode || row.friend_code || (platformAccount ? makeFriendCode(platformAccount) : ''),
    targetTextbook: row.targetTextbook || row.target_textbook || 'pep-senior',
    bio: row.bio || '',
    isBot: Boolean(row.isBot ?? row.is_bot),
    masteredCount: Number(row.masteredCount ?? row.mastered_count) || 0,
    battlesCount: Number(row.battlesCount ?? row.battles_count) || 0,
    streakDays: Math.max(1, Number(row.streakDays ?? row.streak_days) || 1),
    lastActiveAt: Number(row.lastActiveAt ?? row.last_active_at) || Date.now(),
    createdAt: row.createdAt || row.created_at || Date.now(),
    updatedAt: row.updatedAt || row.updated_at || Date.now(),
    isPlaceholder: Boolean(row.isPlaceholder)
  };
}

function profileToSupabaseRow(p) {
  return {
    account_id: p.accountId,
    platform_account: p.platformAccount,
    display_account: p.displayAccount || maskPlatformAccount(p.platformAccount),
    nickname: p.nickname,
    avatar: p.avatar || '⚔️',
    friend_code: p.friendCode,
    target_textbook: p.targetTextbook || 'pep-senior',
    bio: p.bio || '',
    is_bot: Boolean(p.isBot),
    mastered_count: Number(p.masteredCount) || 0,
    battles_count: Number(p.battlesCount) || 0,
    streak_days: Math.max(1, Number(p.streakDays) || 1),
    last_active_at: Number(p.lastActiveAt) || Date.now()
  };
}

function normalizeTeamFromRow(row) {
  if (!row || !row.id) return null;
  const members = Array.isArray(row.members) ? row.members : [];
  const messages = Array.isArray(row.messages) ? row.messages : [];
  const weakWords = Array.isArray(row.weakWords || row.weak_words) ? (row.weakWords || row.weak_words) : [];
  const raidState = row.raidState !== undefined ? row.raidState : (row.raid_state || null);
  return {
    id: row.id,
    code: String(row.code || '').toUpperCase(),
    name: row.name || '英语学习小队',
    mode: ['raid', 'sprint', 'daily'].includes(row.mode) ? row.mode : 'raid',
    textbookId: row.textbookId || row.textbook_id || 'pep-senior',
    textbookName: row.textbookName || row.textbook_name || '人教版高中英语',
    unitId: row.unitId || row.unit_id || '',
    unitName: row.unitName || row.unit_name || '',
    dailyGoal: Math.max(4, Number(row.dailyGoal ?? row.daily_goal) || 6),
    ownerAccountId: row.ownerAccountId || row.owner_account_id || (members[0]?.accountId || ''),
    members,
    messages,
    weakWords,
    raidState,
    createdAt: Number(row.createdAt ?? row.created_at) || Date.now(),
    updatedAt: Number(row.updatedAt ?? row.updated_at) || Date.now()
  };
}

function teamToSupabaseRow(t) {
  return {
    id: t.id,
    code: t.code,
    name: t.name,
    mode: t.mode,
    textbook_id: t.textbookId,
    textbook_name: t.textbookName,
    unit_id: t.unitId,
    unit_name: t.unitName,
    daily_goal: t.dailyGoal,
    owner_account_id: t.ownerAccountId,
    members: t.members,
    messages: t.messages.slice(-80),
    weak_words: t.weakWords.slice(0, 40),
    raid_state: t.raidState || null,
    created_at: t.createdAt,
    updated_at: t.updatedAt
  };
}

function normalizeRequestFromRow(row) {
  if (!row || !row.id) return null;
  return {
    id: row.id,
    fromAccountId: row.fromAccountId || row.from_account_id,
    fromProfile: row.fromProfile || row.from_profile || {},
    toAccountId: row.toAccountId || row.to_account_id,
    toPlatformAccount: row.toPlatformAccount || row.to_platform_account || '',
    toProfile: row.toProfile || row.to_profile || {},
    status: row.status || 'pending',
    note: row.note || '',
    createdAt: Number(row.createdAt ?? row.created_at) || Date.now(),
    updatedAt: Number(row.updatedAt ?? row.updated_at) || Date.now()
  };
}

class SocialStore {
  constructor() {
    this._initialized = false;
    this._siteApiAvailable = false;
    this._cloudConfig = { url: '', anonKey: '' };
    this._db = createEmptyDb();
    this._currentAccountId = null;
    this._activeTeamId = null;
    this._listeners = new Set();
    this._raidListeners = new Set();
    this._seenRaidEventIds = new Set();
    this._lastRaidPollTs = {};
    this._channel = null;
    this._pollTimer = null;
    this._syncing = false;
  }

  // ==================== INITIALIZATION & SYNC LAYER ====================
  async init() {
    if (!this._initialized) {
      this._initialized = true;
      this._loadFromStorage();
      this._mountCrossTabSync();
      await this._probeSiteApi();
      this._startPolling();
    }

    if (this.getMode() !== 'local-p2p') {
      this.syncNow().catch(() => {});
    }

    return {
      mode: this.getMode(),
      account: this.getAccount()
    };
  }

  _loadFromStorage() {
    const saved = loadJSON(STORAGE_DB, null);
    if (saved && typeof saved === 'object') {
      const base = createEmptyDb();
      this._db = {
        profiles: { ...base.profiles, ...(saved.profiles || {}) },
        friendRequests: Array.isArray(saved.friendRequests) ? saved.friendRequests : [],
        friendships: Array.isArray(saved.friendships) ? saved.friendships : [],
        teams: saved.teams && typeof saved.teams === 'object' ? saved.teams : {},
        raids: saved.raids && typeof saved.raids === 'object' ? saved.raids : {},
        leaderboard: Array.isArray(saved.leaderboard) ? saved.leaderboard : [],
        decks: Array.isArray(saved.decks) ? saved.decks : [],
        seenTeamsByAccount: saved.seenTeamsByAccount && typeof saved.seenTeamsByAccount === 'object' ? saved.seenTeamsByAccount : {},
        updatedAt: Number(saved.updatedAt) || Date.now()
      };
    } else {
      this._db = createEmptyDb();
    }

    // Ensure AI companions are always freshly present in profiles lookup
    AI_STUDY_COMPANIONS.forEach(bot => {
      this._db.profiles[bot.accountId] = { ...bot, lastActiveAt: Date.now() };
    });

    const cfg = loadJSON(STORAGE_CLOUD_CFG, null);
    if (cfg && cfg.url && cfg.anonKey) {
      this._cloudConfig = {
        url: String(cfg.url).replace(/\/+$/, ''),
        anonKey: String(cfg.anonKey).trim()
      };
    } else {
      this._cloudConfig = { url: '', anonKey: '' };
    }

    // Prefer per-tab session account so multi-tab two-account testing works smoothly;
    // fall back to last-used device account for new tabs.
    const sessionAccId = readStorage(SESSION_CURRENT_ACCOUNT, true);
    const lastAccId = readStorage(STORAGE_LAST_ACCOUNT, false);
    const chosenId = sessionAccId || lastAccId || null;
    if (chosenId && this._db.profiles[chosenId] && !this._db.profiles[chosenId].isBot) {
      this._currentAccountId = chosenId;
      writeStorage(SESSION_CURRENT_ACCOUNT, chosenId, true);
    } else {
      this._currentAccountId = null;
    }

    this._activeTeamId = readStorage(SESSION_ACTIVE_TEAM, true) || null;
  }

  _persistDb(broadcastKind = 'db_updated', extra = null) {
    this._db.updatedAt = Date.now();
    saveJSON(STORAGE_DB, this._db, false);
    if (broadcastKind) {
      this._postBroadcast({
        kind: broadcastKind,
        sourceTabId: TAB_ID,
        ts: this._db.updatedAt,
        ...(extra || {})
      });
    }
  }

  _mountCrossTabSync() {
    if (typeof BroadcastChannel !== 'undefined' && !this._channel) {
      try {
        this._channel = new BroadcastChannel(CHANNEL_NAME);
        this._channel.onmessage = (ev) => this._handleBroadcastMessage(ev.data);
      } catch (_) {
        this._channel = null;
      }
    }

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('storage', (ev) => {
        if (ev.key === STORAGE_DB || ev.key === STORAGE_CLOUD_CFG) {
          this._reloadDbOnly();
          this._notify();
        }
      });
    }
  }

  _reloadDbOnly() {
    const saved = loadJSON(STORAGE_DB, null);
    if (saved && typeof saved === 'object') {
      const base = createEmptyDb();
      this._db = {
        profiles: { ...base.profiles, ...(saved.profiles || {}) },
        friendRequests: Array.isArray(saved.friendRequests) ? saved.friendRequests : [],
        friendships: Array.isArray(saved.friendships) ? saved.friendships : [],
        teams: saved.teams && typeof saved.teams === 'object' ? saved.teams : {},
        raids: saved.raids && typeof saved.raids === 'object' ? saved.raids : {},
        leaderboard: Array.isArray(saved.leaderboard) ? saved.leaderboard : [],
        decks: Array.isArray(saved.decks) ? saved.decks : [],
        seenTeamsByAccount: saved.seenTeamsByAccount && typeof saved.seenTeamsByAccount === 'object' ? saved.seenTeamsByAccount : {},
        updatedAt: Number(saved.updatedAt) || Date.now()
      };
      AI_STUDY_COMPANIONS.forEach(bot => {
        this._db.profiles[bot.accountId] = { ...bot, lastActiveAt: Date.now() };
      });
    }
    const cfg = loadJSON(STORAGE_CLOUD_CFG, null);
    if (cfg && cfg.url && cfg.anonKey) {
      this._cloudConfig = {
        url: String(cfg.url).replace(/\/+$/, ''),
        anonKey: String(cfg.anonKey).trim()
      };
    } else {
      this._cloudConfig = { url: '', anonKey: '' };
    }
  }

  _postBroadcast(msg) {
    if (!this._channel) return;
    try {
      this._channel.postMessage(msg);
    } catch (_) {}
  }

  _handleBroadcastMessage(msg) {
    if (!msg || msg.sourceTabId === TAB_ID) return;
    this._reloadDbOnly();

    if (msg.kind === 'raid_action' && msg.action) {
      const act = msg.action;
      if (act.id && !this._seenRaidEventIds.has(act.id)) {
        this._rememberRaidEventId(act.id);
        this._applyRaidActionLocally(msg.teamId || act.teamId, act);
        this._emitRaidAction(act);
      }
    }

    this._notify();
  }

  _rememberRaidEventId(id) {
    if (!id) return;
    this._seenRaidEventIds.add(id);
    if (this._seenRaidEventIds.size > 500) {
      const first = this._seenRaidEventIds.values().next().value;
      this._seenRaidEventIds.delete(first);
    }
  }

  async _probeSiteApi() {
    if (typeof fetch !== 'function') {
      this._siteApiAvailable = false;
      return false;
    }
    // Default-probe /api/health under http:/https:; skip on file:// or explicit opt-out.
    try {
      if (typeof window !== 'undefined') {
        if (window.__LEXIBLADE_DISABLE_SITE_API__ === true) {
          this._siteApiAvailable = false;
          return false;
        }
        const proto = window.location && window.location.protocol;
        if (proto !== 'http:' && proto !== 'https:') {
          this._siteApiAvailable = false;
          return false;
        }
      }
    } catch (_) {}
    try {
      const res = await fetchWithTimeout('/api/health', {
        method: 'GET',
        headers: { Accept: 'application/json' }
      }, 2000);
      if (!res.ok) {
        this._siteApiAvailable = false;
        return false;
      }
      const ct = String(res.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('application/json')) {
        this._siteApiAvailable = false;
        return false;
      }
      const data = await res.json();
      this._siteApiAvailable = Boolean(data && data.ok === true && data.engine === 'lexiblade-api');
      return this._siteApiAvailable;
    } catch (_) {
      this._siteApiAvailable = false;
      return false;
    }
  }

  _startPolling() {
    if (this._pollTimer) return;
    this._lastPollAt = 0;
    this._pollTimer = setInterval(() => {
      const mode = this.getMode();
      if (mode === 'local-p2p') return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

      const hasDom = typeof document !== 'undefined' && typeof document.querySelector === 'function';
      const inSocial = hasDom ? Boolean(document.querySelector('#view-social.active')) : false;
      const inArenaWithTeam = hasDom
        ? Boolean(document.querySelector('#view-arena.active') && this.getActiveTeam())
        : false;
      if (hasDom && !inSocial && !inArenaWithTeam) return;

      const intervalMs = mode === 'site-api'
        ? (inArenaWithTeam ? 6000 : 15000)
        : 3500;
      const now = Date.now();
      if (this._lastPollAt && (now - this._lastPollAt) < intervalMs) return;
      this._lastPollAt = now;
      this.syncNow().catch(() => {});
    }, 3000);
    if (typeof this._pollTimer === 'object' && typeof this._pollTimer.unref === 'function') {
      this._pollTimer.unref();
    }
  }

  getMode() {
    if (this._cloudConfig.url && this._cloudConfig.anonKey) return 'supabase';
    if (this._siteApiAvailable) return 'site-api';
    return 'local-p2p';
  }

  getSyncStatus() {
    const mode = this.getMode();
    const configured = Boolean(this._cloudConfig.url && this._cloudConfig.anonKey);
    const meta = {
      'site-api': {
        label: '⚡ 站点全栈 SQLite',
        detail: '已自动连接本站内置 /api/* SQLite 后端，跨设备实时同步好友、小队与共斗战报。'
      },
      supabase: {
        label: '☁️ Supabase·MemFire 云联机',
        detail: '已通过前端 Publishable Anon Key 直连 PostgREST 云库，每 3.5s 活跃轮询同步。'
      },
      'local-p2p': {
        label: '📡 本地+多标签实时',
        detail: '开箱即用：本地持久化 + 同浏览器多标签页 BroadcastChannel 实时共斗 + 跨设备好友/小队邀请链接互通。'
      }
    }[mode];

    return {
      mode,
      label: meta.label,
      detail: meta.detail,
      cloudConfig: {
        url: this._cloudConfig.url || '',
        anonKeyMasked: maskAnonKey(this._cloudConfig.anonKey || ''),
        configured
      },
      siteApiAvailable: Boolean(this._siteApiAvailable)
    };
  }

  subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    this._listeners.add(fn);
    return () => {
      this._listeners.delete(fn);
    };
  }

  onRaidAction(fn) {
    if (typeof fn !== 'function') return () => {};
    this._raidListeners.add(fn);
    return () => {
      this._raidListeners.delete(fn);
    };
  }

  _notify() {
    const payload = {
      mode: this.getMode(),
      account: this.getAccount(),
      notifications: this.getNotificationCount()
    };
    this._listeners.forEach(fn => {
      try { fn(payload); } catch (_) {}
    });
  }

  _emitRaidAction(action) {
    this._raidListeners.forEach(fn => {
      try { fn(action); } catch (_) {}
    });
  }

  // ==================== CLOUD CONFIG (SUPABASE / MEMFIRE) ====================
  _sbHeaders(extra = {}) {
    return {
      apikey: this._cloudConfig.anonKey,
      Authorization: `Bearer ${this._cloudConfig.anonKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...extra
    };
  }

  async _sbFetch(path, options = {}, timeoutMs = 5000) {
    const url = `${this._cloudConfig.url}/rest/v1/${path.replace(/^\/+/, '')}`;
    return fetchWithTimeout(url, {
      ...options,
      headers: this._sbHeaders(options.headers || {})
    }, timeoutMs);
  }

  async _apiFetch(path, options = {}, timeoutMs = 4500) {
    return fetchWithTimeout(path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(options.headers || {})
      }
    }, timeoutMs);
  }

  async testAndSaveCloudConfig({ url, anonKey }) {
    const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
    const cleanKey = String(anonKey || '').trim();

    if (!cleanUrl || !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(cleanUrl)) {
      return { ok: false, error: '请输入有效的 Supabase / MemFire Project URL（如 https://xxx.supabase.co）' };
    }
    if (!cleanKey || cleanKey.length < 16) {
      return { ok: false, error: '请输入有效的 Publishable Anon Key' };
    }
    if (isServiceRoleKey(cleanKey)) {
      return {
        ok: false,
        error: '检测到 service_role / secret 密钥！出于安全原则，前端严禁填入 service_role，请改用公开的 anon / publishable key。'
      };
    }

    try {
      const testUrl = `${cleanUrl}/rest/v1/lb_profiles?select=account_id&limit=1`;
      const res = await fetchWithTimeout(testUrl, {
        method: 'GET',
        headers: {
          apikey: cleanKey,
          Authorization: `Bearer ${cleanKey}`,
          Accept: 'application/json'
        }
      }, 6000);

      if (!res.ok) {
        let msg = `云端返回状态 ${res.status}`;
        try {
          const errJson = await res.json();
          const rawMsg = errJson.message || errJson.error || errJson.hint || '';
          if (res.status === 404 || /relation|lb_profiles|does not exist/i.test(rawMsg)) {
            msg = '已连通项目，但未找到 lb_profiles 表。请先点击「复制建表 SQL」并在 SQL Editor 中执行！';
          } else if (res.status === 401 || res.status === 403) {
            msg = '鉴权或 RLS 策略拒绝，请检查 Publishable Anon Key 并确认已执行完整 schema.sql（含 RLS 策略）。';
          } else if (rawMsg) {
            msg = `连接失败：${rawMsg}`;
          }
        } catch (_) {}
        return { ok: false, error: msg };
      }

      this._cloudConfig = { url: cleanUrl, anonKey: cleanKey };
      saveJSON(STORAGE_CLOUD_CFG, this._cloudConfig, false);
      this._postBroadcast({ kind: 'cloud_config_changed', sourceTabId: TAB_ID });

      // Push local account & teams up immediately if logged in
      const me = this.getAccount();
      if (me) {
        await this._pushProfileRemote(me).catch(() => {});
        for (const team of this.getTeams()) {
          await this._pushTeamRemote(team).catch(() => {});
        }
      }
      await this.syncNow().catch(() => {});
      this._notify();
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err && err.name === 'AbortError'
          ? '连接超时（6秒），请检查 Project URL 与网络可达性'
          : `网络请求失败：${err?.message || '请检查 CORS 或网络配置'}`
      };
    }
  }

  clearCloudConfig() {
    this._cloudConfig = { url: '', anonKey: '' };
    writeStorage(STORAGE_CLOUD_CFG, null, false);
    this._postBroadcast({ kind: 'cloud_config_changed', sourceTabId: TAB_ID });
    this._notify();
    return { ok: true, mode: this.getMode() };
  }

  // ==================== REMOTE SYNC ENGINE ====================
  async syncNow() {
    if (this._syncing) return;
    const mode = this.getMode();
    if (mode === 'local-p2p') return;
    this._syncing = true;
    try {
      if (mode === 'site-api') {
        await this._syncFromSiteApi();
      } else if (mode === 'supabase') {
        await this._syncFromSupabase();
      }
    } catch (_) {
      // Silent resilience: keep working with local cache
    } finally {
      this._syncing = false;
    }
  }

  async _pushProfileRemote(profile) {
    const mode = this.getMode();
    if (mode === 'site-api') {
      await this._apiFetch('/api/auth/bind', {
        method: 'POST',
        body: JSON.stringify(profile)
      });
    } else if (mode === 'supabase') {
      await this._sbFetch('lb_profiles?on_conflict=account_id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(profileToSupabaseRow(profile))
      });
    }
  }

  async _pushTeamRemote(team) {
    const mode = this.getMode();
    if (mode === 'site-api') {
      await this._apiFetch('/api/teams', {
        method: 'POST',
        body: JSON.stringify(team)
      });
    } else if (mode === 'supabase') {
      await this._sbFetch('lb_teams?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(teamToSupabaseRow(team))
      });
    }
  }

  async _syncFromSiteApi() {
    const me = this.getAccount();
    let changed = false;

    if (me) {
      // Pull friends & requests
      const fRes = await this._apiFetch(`/api/friends?accountId=${encodeURIComponent(me.accountId)}`);
      if (fRes.ok) {
        const data = await fRes.json();
        if (data.ok) {
          changed = this._mergeFriendsPayload(data.friends || [], data.requests || { incoming: [], outgoing: [] }) || changed;
        }
      }

      // Pull teams
      const tRes = await this._apiFetch(`/api/teams?accountId=${encodeURIComponent(me.accountId)}`);
      if (tRes.ok) {
        const data = await tRes.json();
        if (data.ok && Array.isArray(data.teams)) {
          changed = this._mergeTeamsArray(data.teams) || changed;
        }
      }

      // Pull active raid events for active team
      const activeTeam = this.getActiveTeam();
      if (activeTeam) {
        const since = this._lastRaidPollTs[activeTeam.id] || 0;
        const rRes = await this._apiFetch(`/api/teams/${encodeURIComponent(activeTeam.id)}/raid?since=${since}`);
        if (rRes.ok) {
          const data = await rRes.json();
          if (data.ok) {
            changed = this._processRemoteRaidEvents(activeTeam.id, data.events || [], data.raid) || changed;
          }
        }
      }
    }

    // Pull leaderboard & decks
    const [lbRes, dkRes] = await Promise.all([
      this._apiFetch('/api/leaderboard?limit=60').catch(() => null),
      this._apiFetch('/api/decks').catch(() => null)
    ]);
    if (lbRes && lbRes.ok) {
      const d = await lbRes.json();
      if (d.ok && Array.isArray(d.items)) {
        changed = this._mergeLeaderboardRows(d.items) || changed;
      }
    }
    if (dkRes && dkRes.ok) {
      const d = await dkRes.json();
      if (d.ok && Array.isArray(d.decks)) {
        changed = this._mergeDecks(d.decks) || changed;
      }
    }

    if (changed) {
      this._persistDb(null);
      this._notify();
    }
  }

  async _syncFromSupabase() {
    const me = this.getAccount();
    let changed = false;

    if (me) {
      const aid = encodeURIComponent(me.accountId);
      const pa = encodeURIComponent(me.platformAccount);

      const [reqRes, fsRes, teamRes] = await Promise.all([
        this._sbFetch(`lb_friend_requests?or=(from_account_id.eq.${aid},to_account_id.eq.${aid},to_platform_account.eq.${pa})&order=updated_at.desc&limit=50`).catch(() => null),
        this._sbFetch(`lb_friendships?or=(account_a.eq.${aid},account_b.eq.${aid})&limit=100`).catch(() => null),
        this._sbFetch(`lb_teams?order=updated_at.desc&limit=30`).catch(() => null)
      ]);

      const relatedIds = new Set();

      if (reqRes && reqRes.ok) {
        const rows = await reqRes.json();
        if (Array.isArray(rows)) {
          for (const r of rows) {
            const norm = normalizeRequestFromRow(r);
            if (!norm) continue;
            relatedIds.add(norm.fromAccountId);
            relatedIds.add(norm.toAccountId);
            const idx = this._db.friendRequests.findIndex(x => x.id === norm.id);
            if (idx === -1) {
              this._db.friendRequests.push(norm);
              changed = true;
            } else if ((norm.updatedAt || 0) > (this._db.friendRequests[idx].updatedAt || 0)) {
              this._db.friendRequests[idx] = norm;
              changed = true;
            }
          }
        }
      }

      if (fsRes && fsRes.ok) {
        const rows = await fsRes.json();
        if (Array.isArray(rows)) {
          for (const r of rows) {
            const pairKey = r.pair_key || makePairKey(r.account_a, r.account_b);
            relatedIds.add(r.account_a);
            relatedIds.add(r.account_b);
            if (!this._db.friendships.some(x => x.pairKey === pairKey)) {
              this._db.friendships.push({
                pairKey,
                accountA: r.account_a,
                accountB: r.account_b,
                createdAt: Number(r.created_at) || Date.now()
              });
              changed = true;
            }
          }
        }
      }

      // Fetch profiles for friends/requesters
      relatedIds.delete(me.accountId);
      const idList = Array.from(relatedIds).filter(id => id && !id.startsWith('bot_')).slice(0, 50);
      if (idList.length > 0) {
        const inClause = idList.map(id => encodeURIComponent(String(id).replace(/[",()]/g, ''))).join(',');
        const pRes = await this._sbFetch(`lb_profiles?account_id=in.(${inClause})`).catch(() => null);
        if (pRes && pRes.ok) {
          const pRows = await pRes.json();
          if (Array.isArray(pRows)) {
            for (const pr of pRows) {
              const np = normalizeProfileFromRow(pr);
              if (np) {
                this._db.profiles[np.accountId] = { ...(this._db.profiles[np.accountId] || {}), ...np, isPlaceholder: false };
                changed = true;
              }
            }
          }
        }
      }

      if (teamRes && teamRes.ok) {
        const tRows = await teamRes.json();
        if (Array.isArray(tRows)) {
          const myTeams = tRows
            .map(normalizeTeamFromRow)
            .filter(t => t && t.members.some(m => m.accountId === me.accountId));
          changed = this._mergeTeamsArray(myTeams) || changed;
        }
      }

      // Poll raid events for active team
      const activeTeam = this.getActiveTeam();
      if (activeTeam) {
        const since = this._lastRaidPollTs[activeTeam.id] || (Date.now() - 300000);
        const rRes = await this._sbFetch(
          `lb_raid_events?team_id=eq.${encodeURIComponent(activeTeam.id)}&created_at=gt.${since}&order=created_at.asc&limit=40`
        ).catch(() => null);
        if (rRes && rRes.ok) {
          const evRows = await rRes.json();
          if (Array.isArray(evRows) && evRows.length > 0) {
            const actions = evRows.map(r => ({
              ...(r.action || {}),
              id: r.id,
              teamId: r.team_id,
              raidId: r.raid_id,
              accountId: r.account_id,
              createdAt: Number(r.created_at) || Date.now()
            }));
            changed = this._processRemoteRaidEvents(activeTeam.id, actions, null) || changed;
          }
        }
      }
    }

    // Pull leaderboard & decks
    const [lbRes, dkRes] = await Promise.all([
      this._sbFetch('lb_leaderboard?order=score.desc&limit=60').catch(() => null),
      this._sbFetch('lb_decks?order=created_at.desc&limit=30').catch(() => null)
    ]);
    if (lbRes && lbRes.ok) {
      const rows = await lbRes.json();
      if (Array.isArray(rows)) changed = this._mergeLeaderboardRows(rows) || changed;
    }
    if (dkRes && dkRes.ok) {
      const rows = await dkRes.json();
      if (Array.isArray(rows)) {
        const decks = rows.map(r => ({
          id: r.id,
          title: r.title,
          author: r.author,
          authorAccountId: r.author_account_id || '',
          playCount: Number(r.play_count) || 1,
          words: Array.isArray(r.words) ? r.words : [],
          createdAt: Number(r.created_at) || Date.now()
        }));
        changed = this._mergeDecks(decks) || changed;
      }
    }

    if (changed) {
      this._persistDb(null);
      this._notify();
    }
  }

  _mergeFriendsPayload(friends, requests) {
    let changed = false;
    const me = this.getAccount();
    if (!me) return false;

    for (const f of friends) {
      const np = normalizeProfileFromRow(f);
      if (!np) continue;
      this._db.profiles[np.accountId] = { ...(this._db.profiles[np.accountId] || {}), ...np, isPlaceholder: false };
      const pk = makePairKey(me.accountId, np.accountId);
      if (!this._db.friendships.some(x => x.pairKey === pk)) {
        this._db.friendships.push({
          pairKey: pk,
          accountA: me.accountId < np.accountId ? me.accountId : np.accountId,
          accountB: me.accountId < np.accountId ? np.accountId : me.accountId,
          createdAt: Date.now()
        });
        changed = true;
      }
    }

    const allReqs = [...(requests.incoming || []), ...(requests.outgoing || [])];
    for (const raw of allReqs) {
      const norm = normalizeRequestFromRow(raw);
      if (!norm) continue;
      if (norm.fromProfile?.accountId) {
        this._db.profiles[norm.fromProfile.accountId] = {
          ...(this._db.profiles[norm.fromProfile.accountId] || {}),
          ...normalizeProfileFromRow(norm.fromProfile)
        };
      }
      const idx = this._db.friendRequests.findIndex(x => x.id === norm.id);
      if (idx === -1) {
        this._db.friendRequests.push(norm);
        changed = true;
      } else if ((norm.updatedAt || 0) > (this._db.friendRequests[idx].updatedAt || 0)) {
        this._db.friendRequests[idx] = norm;
        changed = true;
      }
    }
    return changed;
  }

  _mergeTeamsArray(teams) {
    let changed = false;
    for (const raw of teams) {
      const norm = normalizeTeamFromRow(raw);
      if (!norm) continue;
      const existing = this._db.teams[norm.id];
      if (!existing || (norm.updatedAt || 0) >= (existing.updatedAt || 0)) {
        this._db.teams[norm.id] = norm;
        if (norm.raidState) {
          const curRaid = this._db.raids[norm.id];
          if (!curRaid || (norm.raidState.updatedAt || 0) > (curRaid.updatedAt || 0)) {
            this._db.raids[norm.id] = norm.raidState;
          }
        }
        changed = true;
      }
    }
    return changed;
  }

  _processRemoteRaidEvents(teamId, events, remoteRaid) {
    let changed = false;
    const me = this.getAccount();
    if (remoteRaid) {
      const cur = this._db.raids[teamId];
      if (!cur || (remoteRaid.updatedAt || 0) > (cur.updatedAt || 0)) {
        this._db.raids[teamId] = remoteRaid;
        changed = true;
      }
    }

    for (const ev of events) {
      if (!ev || !ev.id) continue;
      if ((ev.createdAt || 0) > (this._lastRaidPollTs[teamId] || 0)) {
        this._lastRaidPollTs[teamId] = ev.createdAt;
      }
      if (this._seenRaidEventIds.has(ev.id)) continue;
      this._rememberRaidEventId(ev.id);
      this._applyRaidActionLocally(teamId, ev);
      changed = true;

      // Only notify local game engine for actions from OTHER teammates
      if (!me || ev.accountId !== me.accountId) {
        this._emitRaidAction(ev);
      }
    }
    return changed;
  }

  _mergeLeaderboardRows(rows) {
    let changed = false;
    const map = new Map(this._db.leaderboard.map(r => [r.id, r]));
    for (const r of rows) {
      if (!r || !r.id) continue;
      if (!map.has(r.id)) {
        map.set(r.id, r);
        changed = true;
      }
    }
    if (changed) {
      this._db.leaderboard = Array.from(map.values())
        .sort((a, b) => (b.score - a.score) || ((b.mastery_avg || 0) - (a.mastery_avg || 0)))
        .slice(0, 120);
    }
    return changed;
  }

  _mergeDecks(decks) {
    let changed = false;
    const map = new Map(this._db.decks.map(d => [d.id, d]));
    for (const d of decks) {
      if (!d || !d.id) continue;
      if (!map.has(d.id)) {
        map.set(d.id, d);
        changed = true;
      }
    }
    if (changed) {
      this._db.decks = Array.from(map.values())
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
        .slice(0, 60);
    }
    return changed;
  }

  // ==================== ACCOUNT METHODS ====================
  getAccount() {
    if (!this._currentAccountId) return null;
    const p = this._db.profiles[this._currentAccountId];
    return p && !p.isBot ? { ...p } : null;
  }

  listLocalAccounts() {
    const ids = loadJSON(STORAGE_LOCAL_ACCOUNTS, [], false);
    const list = [];
    for (const id of ids) {
      const p = this._db.profiles[id];
      if (p && !p.isBot) list.push({ ...p });
    }
    return list.sort((a, b) => (b.lastActiveAt || 0) - (a.lastActiveAt || 0));
  }

  switchAccount(accountId) {
    const p = this._db.profiles[accountId];
    if (!p || p.isBot) {
      return { ok: false, account: null, error: '未找到该本地账号' };
    }
    this._currentAccountId = accountId;
    p.lastActiveAt = Date.now();
    writeStorage(SESSION_CURRENT_ACCOUNT, accountId, true);
    writeStorage(STORAGE_LAST_ACCOUNT, accountId, false);
    writeStorage(LEGACY_NICK_KEY, p.nickname, false);

    // Ensure active team belongs to switched account
    const myTeams = this.getTeams();
    this._activeTeamId = myTeams[0]?.id || null;
    writeStorage(SESSION_ACTIVE_TEAM, this._activeTeamId, true);

    this._persistDb('account_switched');
    if (this.getMode() !== 'local-p2p') {
      this.syncNow().catch(() => {});
    }
    this._notify();
    return { ok: true, account: { ...p } };
  }

  logoutAccount() {
    this._currentAccountId = null;
    this._activeTeamId = null;
    writeStorage(SESSION_CURRENT_ACCOUNT, null, true);
    writeStorage(STORAGE_LAST_ACCOUNT, null, false);
    writeStorage(SESSION_ACTIVE_TEAM, null, true);
    this._notify();
    return { ok: true };
  }

  async bindPlatformAccount({ platformAccount, nickname, avatar, targetTextbook, bio } = {}) {
    const check = normalizeAndValidatePlatformAccount(platformAccount);
    if (!check.ok) {
      return { ok: false, account: null, error: check.error };
    }
    const normalized = check.normalized;
    const accountId = makeAccountId(normalized);
    const friendCode = makeFriendCode(normalized);
    const existing = this._db.profiles[accountId];
    const cleanNick = String(nickname || '').trim().slice(0, 24) || existing?.nickname || deriveDefaultNickname(normalized);

    const legacyMastered = loadJSON(LEGACY_MASTERED_KEY, [], false);
    const inheritedMastered = Array.isArray(legacyMastered) ? legacyMastered.length : 0;
    const now = Date.now();

    const account = {
      accountId,
      platformAccount: normalized,
      displayAccount: maskPlatformAccount(normalized),
      nickname: cleanNick,
      avatar: String(avatar || existing?.avatar || '⚔️').trim() || '⚔️',
      friendCode,
      targetTextbook: targetTextbook || existing?.targetTextbook || 'pep-senior',
      bio: String(bio !== undefined ? bio : (existing?.bio || '')).trim().slice(0, 120),
      isBot: false,
      masteredCount: Math.max(existing?.masteredCount || 0, inheritedMastered),
      battlesCount: existing?.battlesCount || 0,
      streakDays: Math.max(1, existing?.streakDays || 1),
      lastActiveAt: now,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      isPlaceholder: false
    };

    this._db.profiles[accountId] = account;
    this._currentAccountId = accountId;

    // Remember in local account switcher list
    const localIds = loadJSON(STORAGE_LOCAL_ACCOUNTS, [], false);
    if (!localIds.includes(accountId)) {
      localIds.unshift(accountId);
      saveJSON(STORAGE_LOCAL_ACCOUNTS, localIds.slice(0, 12), false);
    }

    writeStorage(SESSION_CURRENT_ACCOUNT, accountId, true);
    writeStorage(STORAGE_LAST_ACCOUNT, accountId, false);
    writeStorage(LEGACY_NICK_KEY, account.nickname, false);

    // Reconcile any pending friend requests addressed to this platformAccount
    for (const req of this._db.friendRequests) {
      if (req.toPlatformAccount === normalized && req.toAccountId !== accountId) {
        req.toAccountId = accountId;
      }
      if (req.toAccountId === accountId) {
        req.toProfile = { ...account };
      }
    }

    this._persistDb('profile_updated');

    try {
      await this._pushProfileRemote(account);
      if (this.getMode() !== 'local-p2p') {
        await this.syncNow();
      }
    } catch (_) {}

    this._notify();
    return { ok: true, account: { ...this._db.profiles[accountId] } };
  }

  async updateProfile(patch = {}) {
    const me = this.getAccount();
    if (!me) {
      return { ok: false, account: null, error: '请先绑定从简平台账号' };
    }
    const target = this._db.profiles[me.accountId];
    if (patch.nickname !== undefined) {
      const n = String(patch.nickname).trim().slice(0, 24);
      if (n) {
        target.nickname = n;
        writeStorage(LEGACY_NICK_KEY, n, false);
      }
    }
    if (patch.avatar !== undefined && String(patch.avatar).trim()) {
      target.avatar = String(patch.avatar).trim();
    }
    if (patch.targetTextbook !== undefined && patch.targetTextbook) {
      target.targetTextbook = String(patch.targetTextbook);
    }
    if (patch.bio !== undefined) {
      target.bio = String(patch.bio).trim().slice(0, 120);
    }
    if (typeof patch.masteredCount === 'number' && !Number.isNaN(patch.masteredCount)) {
      target.masteredCount = Math.max(0, Math.round(patch.masteredCount));
    }
    if (typeof patch.battlesCount === 'number' && !Number.isNaN(patch.battlesCount)) {
      target.battlesCount = Math.max(0, Math.round(patch.battlesCount));
    }
    if (typeof patch.streakDays === 'number' && !Number.isNaN(patch.streakDays)) {
      target.streakDays = Math.max(1, Math.round(patch.streakDays));
    }
    target.updatedAt = Date.now();
    target.lastActiveAt = Date.now();

    // Refresh member display inside teams
    for (const team of Object.values(this._db.teams)) {
      const m = team.members?.find(x => x.accountId === target.accountId);
      if (m) {
        m.nickname = target.nickname;
        m.avatar = target.avatar;
      }
    }

    this._persistDb('profile_updated');
    this._pushProfileRemote(target).catch(() => {});
    this._notify();
    return { ok: true, account: { ...target } };
  }

  updateLocalStats({ masteredCount, battlesDelta = 0, streakDays } = {}) {
    const me = this.getAccount();
    if (!me) return null;
    const target = this._db.profiles[me.accountId];
    if (typeof masteredCount === 'number' && !Number.isNaN(masteredCount)) {
      target.masteredCount = Math.max(target.masteredCount || 0, Math.round(masteredCount));
    }
    if (typeof battlesDelta === 'number' && battlesDelta > 0) {
      target.battlesCount = (target.battlesCount || 0) + Math.round(battlesDelta);
    }
    if (typeof streakDays === 'number' && streakDays > 0) {
      target.streakDays = Math.max(target.streakDays || 1, Math.round(streakDays));
    }
    target.lastActiveAt = Date.now();
    target.updatedAt = Date.now();

    this._persistDb('profile_updated');
    this._pushProfileRemote(target).catch(() => {});
    this._notify();
    return { ...target };
  }

  // ==================== FRIEND INVITE CARDS & FRIENDS ====================
  _buildFriendPayload(acc) {
    return {
      v: 1,
      aid: acc.accountId,
      pa: acc.platformAccount,
      da: acc.displayAccount || maskPlatformAccount(acc.platformAccount),
      n: acc.nickname,
      av: acc.avatar || '⚔️',
      fc: acc.friendCode,
      tb: acc.targetTextbook || 'pep-senior',
      mc: acc.masteredCount || 0,
      sd: acc.streakDays || 1,
      bio: String(acc.bio || '').slice(0, 80)
    };
  }

  buildFriendInviteUrl(account) {
    const acc = account || this.getAccount();
    if (!acc) return '';
    const token = encodeBase64Url(this._buildFriendPayload(acc));
    const base = getBasePageUrl();
    return `${base}?addFriend=${encodeURIComponent(token)}`;
  }

  encodeFriendCard(account) {
    const acc = account || this.getAccount();
    if (!acc) return '';
    return `LBCARD:${encodeBase64Url(this._buildFriendPayload(acc))}`;
  }

  parseFriendInvite(tokenOrUrl) {
    const raw = String(tokenOrUrl || '').trim();
    if (!raw) return { ok: false, error: '请输入好友名片链接或 LBCARD 口令' };

    let token = '';
    const cardMatch = raw.match(/LBCARD:([A-Za-z0-9\-_=]+)/i);
    if (cardMatch) {
      token = cardMatch[1].trim();
    } else if (raw.includes('addFriend=')) {
      try {
        const urlMatch = raw.match(/https?:\/\/[^\s]+/);
        const candidate = urlMatch ? urlMatch[0] : raw;
        const u = candidate.startsWith('http') ? new URL(candidate) : new URL(`https://local.test/?${candidate.replace(/^\?/, '')}`);
        token = u.searchParams.get('addFriend') || '';
      } catch (_) {
        const m = raw.match(/[?&]?addFriend=([^&#\s]+)/);
        token = m ? decodeURIComponent(m[1]) : '';
      }
    } else if (/^[A-Za-z0-9\-_=]{20,}$/.test(raw)) {
      token = raw;
    }

    if (!token) {
      return { ok: false, error: '未识别到有效的好友名片口令或链接' };
    }
    const payload = decodeBase64Url(token);
    if (!payload || (!payload.pa && !payload.aid) || !payload.n) {
      return { ok: false, error: '好友名片数据已损坏或格式无效' };
    }

    const pa = String(payload.pa || '').trim().toLowerCase();
    const accountId = String(payload.aid || (pa ? makeAccountId(pa) : ''));
    const profile = {
      accountId,
      platformAccount: pa,
      displayAccount: payload.da || maskPlatformAccount(pa),
      nickname: String(payload.n).slice(0, 24),
      avatar: String(payload.av || '⚔️'),
      friendCode: payload.fc || (pa ? makeFriendCode(pa) : ''),
      targetTextbook: payload.tb || 'pep-senior',
      masteredCount: Number(payload.mc) || 0,
      battlesCount: Number(payload.bc) || 0,
      streakDays: Math.max(1, Number(payload.sd) || 1),
      bio: String(payload.bio || '').slice(0, 120),
      isBot: false,
      lastActiveAt: Date.now(),
      _fromInviteCard: true
    };
    return { ok: true, profile };
  }

  _isFriendWith(myId, otherId) {
    if (!myId || !otherId) return false;
    const pk = makePairKey(myId, otherId);
    return this._db.friendships.some(x => x.pairKey === pk);
  }

  _pendingStatusBetween(myId, otherId) {
    if (!myId || !otherId) return null;
    for (const r of this._db.friendRequests) {
      if (r.status !== 'pending') continue;
      if (r.fromAccountId === otherId && r.toAccountId === myId) return 'incoming';
      if (r.fromAccountId === myId && r.toAccountId === otherId) return 'outgoing';
    }
    return null;
  }

  async searchUsers(query) {
    const q = String(query || '').trim();
    const qLower = q.toLowerCase();
    const me = this.getAccount();
    const myId = me?.accountId || '';

    const pool = new Map();

    // 1. Local profiles + AI companions
    for (const p of Object.values(this._db.profiles)) {
      if (!p || !p.accountId || p.accountId === myId) continue;
      if (p.isPlaceholder) continue;
      if (!qLower || this._profileMatchesQuery(p, qLower)) {
        pool.set(p.accountId, { ...p });
      }
    }

    // 2. Remote search if site-api or supabase
    if (qLower && this.getMode() === 'site-api') {
      try {
        const res = await this._apiFetch(`/api/users/search?q=${encodeURIComponent(q)}&exclude=${encodeURIComponent(myId)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.ok && Array.isArray(data.users)) {
            for (const u of data.users) {
              const np = normalizeProfileFromRow(u);
              if (np && np.accountId !== myId) {
                this._db.profiles[np.accountId] = { ...(this._db.profiles[np.accountId] || {}), ...np, isPlaceholder: false };
                pool.set(np.accountId, np);
              }
            }
          }
        }
      } catch (_) {}
    } else if (qLower && this.getMode() === 'supabase') {
      try {
        const safeQ = q.replace(/[%*,()]/g, '');
        if (safeQ) {
          const encQ = encodeURIComponent(safeQ);
          const filter = `or=(platform_account.ilike.*${encQ}*,friend_code.ilike.*${encQ}*,nickname.ilike.*${encQ}*)`;
          const res = await this._sbFetch(`lb_profiles?${filter}&limit=20`);
          if (res.ok) {
            const rows = await res.json();
            if (Array.isArray(rows)) {
              for (const r of rows) {
                const np = normalizeProfileFromRow(r);
                if (np && np.accountId !== myId) {
                  this._db.profiles[np.accountId] = { ...(this._db.profiles[np.accountId] || {}), ...np, isPlaceholder: false };
                  pool.set(np.accountId, np);
                }
              }
            }
          }
        }
      } catch (_) {}
    }

    const users = Array.from(pool.values()).map(u => ({
      ...u,
      isFriend: this._isFriendWith(myId, u.accountId),
      pendingStatus: this._pendingStatusBetween(myId, u.accountId)
    }));

    return { ok: true, users };
  }

  _profileMatchesQuery(p, qLower) {
    return (
      String(p.platformAccount || '').toLowerCase().includes(qLower) ||
      String(p.displayAccount || '').toLowerCase().includes(qLower) ||
      String(p.friendCode || '').toLowerCase().includes(qLower) ||
      String(p.nickname || '').toLowerCase().includes(qLower) ||
      String(p.accountId || '').toLowerCase() === qLower
    );
  }

  _addFriendshipLocal(idA, idB) {
    const pairKey = makePairKey(idA, idB);
    if (!this._db.friendships.some(x => x.pairKey === pairKey)) {
      const [accountA, accountB] = idA < idB ? [idA, idB] : [idB, idA];
      this._db.friendships.push({
        pairKey,
        accountA,
        accountB,
        createdAt: Date.now()
      });
    }
    return {
      pairKey,
      accountA: idA < idB ? idA : idB,
      accountB: idA < idB ? idB : idA,
      createdAt: Date.now()
    };
  }

  async _pushFriendshipRemote(fs) {
    const mode = this.getMode();
    if (mode === 'supabase') {
      await this._sbFetch('lb_friendships?on_conflict=pair_key', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          pair_key: fs.pairKey,
          account_a: fs.accountA,
          account_b: fs.accountB,
          created_at: fs.createdAt
        })
      });
    }
  }

  async _pushFriendRequestRemote(req, directAccept = false) {
    const mode = this.getMode();
    if (mode === 'site-api') {
      await this._apiFetch('/api/friends/request', {
        method: 'POST',
        body: JSON.stringify({ request: req, directAccept })
      });
    } else if (mode === 'supabase') {
      await this._sbFetch('lb_friend_requests?on_conflict=id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          id: req.id,
          from_account_id: req.fromAccountId,
          from_profile: req.fromProfile,
          to_account_id: req.toAccountId,
          to_platform_account: req.toPlatformAccount,
          to_profile: req.toProfile,
          status: req.status,
          note: req.note || '',
          created_at: req.createdAt,
          updated_at: req.updatedAt
        })
      });
    }
  }

  async sendFriendRequest(target) {
    const me = this.getAccount();
    if (!me) {
      return {
        ok: false,
        status: 'unauthenticated',
        message: '请先绑定您的从简 Clarvy 平台账号后再添加好友',
        error: '请先绑定从简平台账号'
      };
    }

    let resolvedProfile = null;
    let isFromCard = false;

    if (typeof target === 'string') {
      const raw = target.trim();
      if (!raw) {
        return { ok: false, status: 'invalid', message: '请输入对方平台账号、好友码或好友名片链接', error: '输入为空' };
      }

      // 1. Check if it's a friend card / invite URL
      if (/LBCARD:/i.test(raw) || raw.includes('addFriend=')) {
        const parsed = this.parseFriendInvite(raw);
        if (!parsed.ok) {
          return { ok: false, status: 'invalid_card', message: parsed.error, error: parsed.error };
        }
        resolvedProfile = parsed.profile;
        isFromCard = true;
      } else {
        // 2. Check AI companions
        const botMatch = AI_STUDY_COMPANIONS.find(b =>
          b.accountId === raw ||
          b.friendCode.toLowerCase() === raw.toLowerCase() ||
          b.platformAccount.toLowerCase() === raw.toLowerCase() ||
          b.nickname.toLowerCase() === raw.toLowerCase()
        );
        if (botMatch) {
          return this.addAiCompanion(botMatch.accountId);
        }

        // 3. Exact lookup in local + remote
        const searchRes = await this.searchUsers(raw);
        const rawLower = raw.toLowerCase();
        const normalizedCandidate = normalizeAndValidatePlatformAccount(raw);
        resolvedProfile = searchRes.users.find(u =>
          u.accountId === raw ||
          u.friendCode.toLowerCase() === rawLower ||
          u.platformAccount.toLowerCase() === rawLower ||
          (normalizedCandidate.ok && u.platformAccount.toLowerCase() === normalizedCandidate.normalized)
        ) || null;

        // 4. Not yet registered locally or in cloud -> if valid platform account, register pending request!
        if (!resolvedProfile) {
          if (normalizedCandidate.ok) {
            const normPa = normalizedCandidate.normalized;
            const targetId = makeAccountId(normPa);
            if (targetId === me.accountId) {
              return { ok: false, status: 'self', message: '不能添加自己的平台账号为好友哦', error: '不能添加自己为好友' };
            }
            if (this._isFriendWith(me.accountId, targetId)) {
              return { ok: true, status: 'already_friends', message: '对方已经在你的好友列表中了' };
            }

            const placeholder = {
              accountId: targetId,
              platformAccount: normPa,
              displayAccount: maskPlatformAccount(normPa),
              nickname: deriveDefaultNickname(normPa),
              avatar: '👤',
              friendCode: makeFriendCode(normPa),
              targetTextbook: me.targetTextbook || 'pep-senior',
              bio: '等待对方绑定同平台账号或通过好友名片确认',
              isBot: false,
              masteredCount: 0,
              battlesCount: 0,
              streakDays: 1,
              lastActiveAt: 0,
              isPlaceholder: true
            };
            if (!this._db.profiles[targetId]) {
              this._db.profiles[targetId] = placeholder;
            }

            const existingOut = this._db.friendRequests.find(
              r => r.status === 'pending' && r.fromAccountId === me.accountId && r.toAccountId === targetId
            );
            if (existingOut) {
              return {
                ok: true,
                status: 'pending_invite',
                message: `已存在对「${placeholder.displayAccount}」的待确认申请，复制你的「好友名片链接」发给对方即可跨设备秒加！`,
                needInviteLink: true
              };
            }

            const req = {
              id: uid('freq'),
              fromAccountId: me.accountId,
              fromProfile: { ...me },
              toAccountId: targetId,
              toPlatformAccount: normPa,
              toProfile: placeholder,
              status: 'pending',
              note: '通过从简平台账号申请加为英语学习好友',
              createdAt: Date.now(),
              updatedAt: Date.now()
            };
            this._db.friendRequests.push(req);
            this._persistDb('friend_request_sent');
            this._pushFriendRequestRemote(req, false).catch(() => {});
            this._notify();
            return {
              ok: true,
              status: 'pending_invite',
              message: `📨 已登记对「${placeholder.displayAccount}」的好友申请！若对方不在同设备或未启用云同步，点击「复制好友名片链接」发给对方即可直接互加。`,
              needInviteLink: true
            };
          }

          return {
            ok: false,
            status: 'not_found',
            message: '未找到该学友。请输入有效的从简平台账号（邮箱/用户名）、好友码，或直接粘贴对方的好友名片链接 / LBCARD 口令。',
            error: '未找到该用户'
          };
        }
      }
    } else if (target && typeof target === 'object') {
      resolvedProfile = normalizeProfileFromRow(target);
      isFromCard = Boolean(target._fromInviteCard);
      if (resolvedProfile?.isBot) {
        return this.addAiCompanion(resolvedProfile.accountId);
      }
    }

    if (!resolvedProfile || !resolvedProfile.accountId) {
      return { ok: false, status: 'invalid', message: '无法识别好友目标信息', error: '无效的好友对象' };
    }

    if (resolvedProfile.accountId === me.accountId) {
      return { ok: false, status: 'self', message: '这是你自己的平台账号名片哦！把它分享给好友吧', error: '不能添加自己为好友' };
    }

    // Store/refresh partner profile locally
    this._db.profiles[resolvedProfile.accountId] = {
      ...(this._db.profiles[resolvedProfile.accountId] || {}),
      ...resolvedProfile,
      isPlaceholder: false
    };

    if (this._isFriendWith(me.accountId, resolvedProfile.accountId)) {
      return {
        ok: true,
        status: 'already_friends',
        message: `「${resolvedProfile.nickname}」已经是你的学习好友了！`,
        profile: resolvedProfile
      };
    }

    // Check mutual incoming pending request
    const mutualIncoming = this._db.friendRequests.find(
      r => r.status === 'pending' && r.fromAccountId === resolvedProfile.accountId && r.toAccountId === me.accountId
    );

    if (isFromCard || mutualIncoming) {
      if (mutualIncoming) {
        mutualIncoming.status = 'accepted';
        mutualIncoming.updatedAt = Date.now();
        this._pushFriendRequestRemote(mutualIncoming, true).catch(() => {});
      }
      const fs = this._addFriendshipLocal(me.accountId, resolvedProfile.accountId);
      this._persistDb('friendship_created');
      this._pushFriendshipRemote(fs).catch(() => {});
      if (this.getMode() === 'site-api' && !mutualIncoming) {
        const directReq = {
          id: uid('freq'),
          fromAccountId: me.accountId,
          fromProfile: { ...me },
          toAccountId: resolvedProfile.accountId,
          toPlatformAccount: resolvedProfile.platformAccount || '',
          toProfile: { ...resolvedProfile },
          status: 'accepted',
          note: '通过好友名片互加',
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        this._pushFriendRequestRemote(directReq, true).catch(() => {});
      }
      this._notify();
      return {
        ok: true,
        status: 'accepted',
        message: isFromCard
          ? `🎉 已通过名片与「${resolvedProfile.nickname}」互加为学习好友！`
          : `🎉 双向奔赴！已自动与「${resolvedProfile.nickname}」成为学习好友！`,
        profile: resolvedProfile
      };
    }

    // Check duplicate outgoing request
    const existingOut = this._db.friendRequests.find(
      r => r.status === 'pending' && r.fromAccountId === me.accountId && r.toAccountId === resolvedProfile.accountId
    );
    if (existingOut) {
      return {
        ok: true,
        status: 'pending',
        message: `已向「${resolvedProfile.nickname}」发送过好友申请，请等待对方确认`
      };
    }

    const req = {
      id: uid('freq'),
      fromAccountId: me.accountId,
      fromProfile: { ...me },
      toAccountId: resolvedProfile.accountId,
      toPlatformAccount: resolvedProfile.platformAccount || '',
      toProfile: { ...resolvedProfile },
      status: 'pending',
      note: '邀请一起组队背单词！',
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    this._db.friendRequests.push(req);
    this._persistDb('friend_request_sent');
    this._pushFriendRequestRemote(req, false).catch(() => {});
    this._notify();
    return {
      ok: true,
      status: 'pending',
      message: `✉️ 已向「${resolvedProfile.nickname}」发送好友申请！`
    };
  }

  async respondFriendRequest(requestId, accept) {
    const me = this.getAccount();
    if (!me) return { ok: false, message: '请先绑定从简平台账号' };

    const req = this._db.friendRequests.find(r => r.id === requestId);
    if (!req) return { ok: false, message: '未找到该好友申请或已处理' };

    req.status = accept ? 'accepted' : 'rejected';
    req.updatedAt = Date.now();

    if (req.fromProfile?.accountId) {
      const fp = normalizeProfileFromRow(req.fromProfile);
      if (fp) this._db.profiles[fp.accountId] = { ...(this._db.profiles[fp.accountId] || {}), ...fp, isPlaceholder: false };
    }

    let fs = null;
    if (accept) {
      fs = this._addFriendshipLocal(req.fromAccountId, me.accountId);
    }

    this._persistDb('friend_request_responded');

    const mode = this.getMode();
    if (mode === 'site-api') {
      this._apiFetch('/api/friends/respond', {
        method: 'POST',
        body: JSON.stringify({ requestId, accept: Boolean(accept), accountId: me.accountId })
      }).catch(() => {});
    } else if (mode === 'supabase') {
      this._sbFetch(`lb_friend_requests?id=eq.${encodeURIComponent(requestId)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ status: req.status, updated_at: req.updatedAt })
      }).catch(() => {});
      if (fs) this._pushFriendshipRemote(fs).catch(() => {});
    }

    this._notify();
    const fromName = req.fromProfile?.nickname || this._db.profiles[req.fromAccountId]?.nickname || '学友';
    return {
      ok: true,
      message: accept ? `🎉 已同意「${fromName}」的好友申请，快邀 TA 组队共学吧！` : `已忽略「${fromName}」的好友申请`
    };
  }

  async removeFriend(friendAccountId) {
    const me = this.getAccount();
    if (!me) return { ok: false };
    const pk = makePairKey(me.accountId, friendAccountId);
    this._db.friendships = this._db.friendships.filter(x => x.pairKey !== pk);
    this._persistDb('friendship_removed');

    const mode = this.getMode();
    if (mode === 'site-api') {
      this._apiFetch('/api/friends/remove', {
        method: 'POST',
        body: JSON.stringify({ accountId: me.accountId, friendAccountId })
      }).catch(() => {});
    } else if (mode === 'supabase') {
      this._sbFetch(`lb_friendships?pair_key=eq.${encodeURIComponent(pk)}`, {
        method: 'DELETE',
        headers: { Prefer: 'return=minimal' }
      }).catch(() => {});
    }

    this._notify();
    return { ok: true };
  }

  async addAiCompanion(botId) {
    const me = this.getAccount();
    if (!me) {
      return { ok: false, message: '请先绑定从简 Clarvy 平台账号后再添加 AI 陪练学友' };
    }
    const bot = AI_STUDY_COMPANIONS.find(b => b.accountId === botId || b.friendCode === botId);
    if (!bot) {
      return { ok: false, message: '未找到指定的 AI 陪练学友' };
    }
    this._db.profiles[bot.accountId] = { ...bot, lastActiveAt: Date.now() };
    if (this._isFriendWith(me.accountId, bot.accountId)) {
      return { ok: true, message: `🤖 AI 陪练「${bot.nickname}」已在你的好友列表中` };
    }

    const fs = this._addFriendshipLocal(me.accountId, bot.accountId);
    this._persistDb('friendship_created');
    if (this.getMode() === 'supabase') {
      this._pushProfileRemote(bot).catch(() => {});
      this._pushFriendshipRemote(fs).catch(() => {});
    } else if (this.getMode() === 'site-api') {
      this._pushProfileRemote(bot).catch(() => {});
      this._apiFetch('/api/friends/request', {
        method: 'POST',
        body: JSON.stringify({
          request: {
            id: uid('freq'),
            fromAccountId: me.accountId,
            fromProfile: { ...me },
            toAccountId: bot.accountId,
            toPlatformAccount: bot.platformAccount,
            toProfile: { ...bot },
            status: 'accepted',
            createdAt: Date.now(),
            updatedAt: Date.now()
          },
          directAccept: true
        })
      }).catch(() => {});
    }
    this._notify();
    return { ok: true, message: `🤖 已添加 AI 陪练「${bot.nickname}」（非真人）为好友，可在学习小队一键拉入共斗！` };
  }

  getFriends() {
    const me = this.getAccount();
    if (!me) return [];
    const now = Date.now();
    const list = [];
    const seen = new Set();

    for (const fs of this._db.friendships) {
      let partnerId = null;
      if (fs.accountA === me.accountId) partnerId = fs.accountB;
      else if (fs.accountB === me.accountId) partnerId = fs.accountA;
      if (!partnerId || seen.has(partnerId)) continue;
      seen.add(partnerId);
      const prof = this._db.profiles[partnerId];
      if (!prof) continue;
      list.push({
        ...prof,
        online: Boolean(prof.isBot || (now - (prof.lastActiveAt || 0) < 5 * 60 * 1000))
      });
    }

    return list.sort((a, b) => {
      if (a.isBot !== b.isBot) return a.isBot ? 1 : -1;
      return (b.lastActiveAt || 0) - (a.lastActiveAt || 0);
    });
  }

  getFriendRequests() {
    const me = this.getAccount();
    if (!me) return { incoming: [], outgoing: [] };
    const incoming = [];
    const outgoing = [];

    for (const r of this._db.friendRequests) {
      if (r.status !== 'pending') continue;
      if (r.toAccountId === me.accountId || (me.platformAccount && r.toPlatformAccount === me.platformAccount)) {
        if (r.fromAccountId === me.accountId) continue;
        const freshFrom = this._db.profiles[r.fromAccountId] || r.fromProfile || {};
        incoming.push({ ...r, fromProfile: { ...r.fromProfile, ...freshFrom } });
      } else if (r.fromAccountId === me.accountId) {
        const freshTo = this._db.profiles[r.toAccountId] || r.toProfile || {};
        outgoing.push({ ...r, toProfile: { ...r.toProfile, ...freshTo } });
      }
    }

    incoming.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    outgoing.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return { incoming, outgoing };
  }

  _markTeamSeen(accountId, teamId) {
    if (!accountId || !teamId) return;
    if (!this._db.seenTeamsByAccount) this._db.seenTeamsByAccount = {};
    const list = this._db.seenTeamsByAccount[accountId] || [];
    if (!list.includes(teamId)) {
      list.push(teamId);
      this._db.seenTeamsByAccount[accountId] = list.slice(-100);
    }
  }

  getNotificationCount() {
    const me = this.getAccount();
    if (!me) return 0;
    const { incoming } = this.getFriendRequests();
    const seenList = this._db.seenTeamsByAccount?.[me.accountId] || [];
    const unreadTeams = this.getTeams().filter(
      t => t.ownerAccountId !== me.accountId && !seenList.includes(t.id)
    ).length;
    return incoming.length + unreadTeams;
  }

  // ==================== LEARNING TEAMS (学习小队) ====================
  getTeams() {
    const me = this.getAccount();
    if (!me) return [];
    return Object.values(this._db.teams)
      .filter(t => t && Array.isArray(t.members) && t.members.some(m => m.accountId === me.accountId))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .map(t => this._decorateTeamForToday(t));
  }

  _decorateTeamForToday(team) {
    const today = todayKey();
    return {
      ...team,
      members: (team.members || []).map(m => ({
        ...m,
        checkedInToday: m.lastCheckInDate === today || Boolean(m.checkedInToday && m.lastCheckInDate === today)
      }))
    };
  }

  getActiveTeam() {
    const teams = this.getTeams();
    if (teams.length === 0) return null;
    if (this._activeTeamId) {
      const found = teams.find(t => t.id === this._activeTeamId);
      if (found) return found;
    }
    this._activeTeamId = teams[0].id;
    writeStorage(SESSION_ACTIVE_TEAM, this._activeTeamId, true);
    return teams[0];
  }

  setActiveTeam(teamId) {
    const teams = this.getTeams();
    const found = teams.find(t => t.id === teamId) || null;
    this._activeTeamId = found ? found.id : null;
    writeStorage(SESSION_ACTIVE_TEAM, this._activeTeamId, true);
    const me = this.getAccount();
    if (me && found) {
      this._markTeamSeen(me.accountId, found.id);
      this._persistDb(null);
    }
    this._notify();
    return found;
  }

  _makeTeamMember(profile, role = 'member', ready = false) {
    return {
      accountId: profile.accountId,
      platformAccount: profile.platformAccount || '',
      displayAccount: profile.displayAccount || maskPlatformAccount(profile.platformAccount || ''),
      nickname: profile.nickname || '学友',
      avatar: profile.avatar || '⚔️',
      isBot: Boolean(profile.isBot),
      role,
      ready: Boolean(ready || profile.isBot),
      checkedInToday: false,
      lastCheckInDate: '',
      bestScore: 0,
      lastScore: 0,
      lastMastery: 0,
      lastAccuracy: 0,
      lastGrammarRate: 0,
      battlesCompleted: 0,
      joinedAt: Date.now()
    };
  }

  async createTeam({ name, mode = 'raid', textbookId = 'pep-senior', textbookName = '人教版高中英语', unitId = '', unitName = '', dailyGoal = 6 } = {}) {
    const me = this.getAccount();
    if (!me) {
      return { ok: false, team: null, error: '请先绑定从简 Clarvy 平台账号后再创建学习小队' };
    }
    const cleanName = String(name || '').trim().slice(0, 32) || `${me.nickname}的共学小队`;
    const validMode = ['raid', 'sprint', 'daily'].includes(mode) ? mode : 'raid';
    const now = Date.now();
    const code = makeTeamCode();

    const team = {
      id: uid('team'),
      code,
      name: cleanName,
      mode: validMode,
      textbookId: String(textbookId || 'pep-senior'),
      textbookName: String(textbookName || '人教版高中英语'),
      unitId: String(unitId || ''),
      unitName: String(unitName || ''),
      dailyGoal: Math.max(4, Math.min(50, Number(dailyGoal) || 6)),
      ownerAccountId: me.accountId,
      members: [this._makeTeamMember(me, 'leader', true)],
      messages: [
        {
          id: uid('msg'),
          accountId: 'system',
          nickname: '小队战报官',
          avatar: '🛡️',
          kind: 'system',
          text: `✨ ${me.nickname} 创立了学习小队「${cleanName}」（集结码 ${code}），目标：${textbookName}${unitName ? ' · ' + unitName : ''}！`,
          createdAt: now
        }
      ],
      weakWords: [],
      raidState: null,
      createdAt: now,
      updatedAt: now
    };

    this._db.teams[team.id] = team;
    this._activeTeamId = team.id;
    this._markTeamSeen(me.accountId, team.id);
    writeStorage(SESSION_ACTIVE_TEAM, team.id, true);
    this._persistDb('team_updated', { teamId: team.id });
    this._pushTeamRemote(team).catch(() => {});
    this._notify();
    return { ok: true, team: this._decorateTeamForToday(team) };
  }

  buildTeamInviteUrl(teamId) {
    const team = teamId ? this._db.teams[teamId] : this.getActiveTeam();
    if (!team) return '';
    const payload = {
      v: 1,
      id: team.id,
      code: team.code,
      name: team.name,
      mode: team.mode,
      tbId: team.textbookId,
      tbName: team.textbookName,
      uId: team.unitId,
      uName: team.unitName,
      goal: team.dailyGoal,
      owner: team.ownerAccountId,
      members: (team.members || []).slice(0, 4).map(m => ({
        aid: m.accountId,
        pa: m.platformAccount,
        da: m.displayAccount,
        n: m.nickname,
        av: m.avatar,
        bot: Boolean(m.isBot),
        role: m.role
      }))
    };
    const token = encodeBase64Url(payload);
    const base = getBasePageUrl();
    return `${base}?joinTeam=${encodeURIComponent(token)}`;
  }

  parseTeamInvite(tokenOrUrl) {
    const raw = String(tokenOrUrl || '').trim();
    if (!raw) return { ok: false, error: '请输入小队邀请链接或集结码' };

    let token = '';
    const teamMatch = raw.match(/LBTEAM:([A-Za-z0-9\-_=]+)/i);
    if (teamMatch) {
      token = teamMatch[1].trim();
    } else if (raw.includes('joinTeam=')) {
      try {
        const urlMatch = raw.match(/https?:\/\/[^\s]+/);
        const candidate = urlMatch ? urlMatch[0] : raw;
        const u = candidate.startsWith('http') ? new URL(candidate) : new URL(`https://local.test/?${candidate.replace(/^\?/, '')}`);
        token = u.searchParams.get('joinTeam') || '';
      } catch (_) {
        const m = raw.match(/[?&]?joinTeam=([^&#\s]+)/);
        token = m ? decodeURIComponent(m[1]) : '';
      }
    } else if (/^[A-Za-z0-9\-_=]{20,}$/.test(raw)) {
      token = raw;
    }

    if (!token) return { ok: false, error: '未识别到有效的小队邀请链接' };
    const payload = decodeBase64Url(token);
    if (!payload || !payload.code || !payload.name) {
      return { ok: false, error: '小队邀请数据无效或已损坏' };
    }

    const members = Array.isArray(payload.members)
      ? payload.members.map(m => this._makeTeamMember({
          accountId: m.aid,
          platformAccount: m.pa || '',
          displayAccount: m.da || maskPlatformAccount(m.pa || ''),
          nickname: m.n || '队员',
          avatar: m.av || '⚔️',
          isBot: Boolean(m.bot)
        }, m.role || 'member', true))
      : [];

    return {
      ok: true,
      invite: {
        id: payload.id || uid('team'),
        code: String(payload.code).toUpperCase(),
        name: String(payload.name).slice(0, 32),
        mode: ['raid', 'sprint', 'daily'].includes(payload.mode) ? payload.mode : 'raid',
        textbookId: payload.tbId || 'pep-senior',
        textbookName: payload.tbName || '人教版高中英语',
        unitId: payload.uId || '',
        unitName: payload.uName || '',
        dailyGoal: Math.max(4, Number(payload.goal) || 6),
        ownerAccountId: payload.owner || (members[0]?.accountId || ''),
        members
      }
    };
  }

  async joinTeamByCode(codeOrUrl) {
    const me = this.getAccount();
    if (!me) {
      return { ok: false, team: null, error: '请先绑定从简 Clarvy 平台账号后再加入学习小队' };
    }
    const raw = String(codeOrUrl || '').trim();
    if (!raw) {
      return { ok: false, team: null, error: '请输入小队集结码（如 TEAM-8K3M2P）或粘贴小队邀请链接' };
    }

    // 1. Check if it is an invite URL / token
    const parsedInvite = (raw.includes('joinTeam=') || /^LBTEAM:/i.test(raw) || raw.length > 24)
      ? this.parseTeamInvite(raw)
      : { ok: false };

    let team = null;

    if (parsedInvite.ok) {
      const inv = parsedInvite.invite;
      team = this._db.teams[inv.id] || Object.values(this._db.teams).find(t => t.code === inv.code) || null;

      // Try fetching fresher state from cloud/API if available
      if (!team && this.getMode() !== 'local-p2p') {
        team = await this._findRemoteTeamByCode(inv.code);
      }

      if (!team) {
        // Cross-device P2P reconstruction directly from invite link!
        const now = Date.now();
        team = {
          id: inv.id,
          code: inv.code,
          name: inv.name,
          mode: inv.mode,
          textbookId: inv.textbookId,
          textbookName: inv.textbookName,
          unitId: inv.unitId,
          unitName: inv.unitName,
          dailyGoal: inv.dailyGoal,
          ownerAccountId: inv.ownerAccountId || me.accountId,
          members: inv.members.length > 0 ? [...inv.members] : [],
          messages: [
            {
              id: uid('msg'),
              accountId: 'system',
              nickname: '小队战报官',
              avatar: '🛡️',
              kind: 'system',
              text: `🔗 已通过跨设备邀请链接同步小队「${inv.name}」（${inv.code}）！`,
              createdAt: now
            }
          ],
          weakWords: [],
          raidState: null,
          createdAt: now,
          updatedAt: now
        };
        this._db.teams[team.id] = team;
      }
    } else {
      let normCode = raw.toUpperCase().replace(/\s+/g, '');
      if (/^[A-Z0-9]{6}$/.test(normCode)) normCode = `TEAM-${normCode}`;
      team = Object.values(this._db.teams).find(t => t.code === normCode) || null;
      if (!team && this.getMode() !== 'local-p2p') {
        team = await this._findRemoteTeamByCode(normCode);
        if (team) this._db.teams[team.id] = team;
      }
    }

    if (!team) {
      return {
        ok: false,
        team: null,
        error: '未找到该集结码对应的小队。若与队长在不同设备且未开启云同步，请让队长发送「小队邀请链接」一键入队！'
      };
    }

    const alreadyIn = team.members.some(m => m.accountId === me.accountId);
    if (!alreadyIn) {
      if (team.members.length >= 4) {
        return { ok: false, team: null, error: '该学习小队已满员（最多 4 人）' };
      }
      team.members.push(this._makeTeamMember(me, 'member', true));
      team.messages.push({
        id: uid('msg'),
        accountId: 'system',
        nickname: '小队战报官',
        avatar: '🎉',
        kind: 'system',
        text: `👋 ${me.nickname}（${me.displayAccount}）加入了学习小队，全队集结进度 ${team.members.length}/4！`,
        createdAt: Date.now()
      });
      team.updatedAt = Date.now();
    }

    this._activeTeamId = team.id;
    this._markTeamSeen(me.accountId, team.id);
    writeStorage(SESSION_ACTIVE_TEAM, team.id, true);
    this._persistDb('team_updated', { teamId: team.id });
    this._pushTeamRemote(team).catch(() => {});
    this._notify();
    return { ok: true, team: this._decorateTeamForToday(team) };
  }

  async _findRemoteTeamByCode(code) {
    const mode = this.getMode();
    try {
      if (mode === 'site-api') {
        const res = await this._apiFetch('/api/teams/join', {
          method: 'POST',
          body: JSON.stringify({ code, lookupOnly: true })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.ok && data.team) return normalizeTeamFromRow(data.team);
        }
      } else if (mode === 'supabase') {
        const res = await this._sbFetch(`lb_teams?code=eq.${encodeURIComponent(code)}&limit=1`);
        if (res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows) && rows[0]) return normalizeTeamFromRow(rows[0]);
        }
      }
    } catch (_) {}
    return null;
  }

  async inviteFriendToTeam(teamId, friendAccountId) {
    const me = this.getAccount();
    if (!me) return { ok: false, message: '请先绑定从简平台账号' };
    const team = this._db.teams[teamId];
    if (!team) return { ok: false, message: '未找到该学习小队' };
    if (team.members.some(m => m.accountId === friendAccountId)) {
      return { ok: true, message: '该好友已在当前学习小队中', team: this._decorateTeamForToday(team) };
    }
    if (team.members.length >= 4) {
      return { ok: false, message: '小队最多容纳 4 名队员，已满员' };
    }

    const friend = this._db.profiles[friendAccountId]
      || AI_STUDY_COMPANIONS.find(b => b.accountId === friendAccountId);
    if (!friend) return { ok: false, message: '未找到该好友资料' };

    team.members.push(this._makeTeamMember(friend, 'member', Boolean(friend.isBot)));
    team.messages.push({
      id: uid('msg'),
      accountId: 'system',
      nickname: '小队战报官',
      avatar: friend.isBot ? '🤖' : '🛡️',
      kind: 'system',
      text: friend.isBot
        ? `🤖 ${me.nickname} 召唤了 AI 陪练「${friend.nickname}」（非真人）入队伴练，已自动就绪！`
        : `🛡️ ${me.nickname} 邀请了好友「${friend.nickname}」加入学习小队！`,
      createdAt: Date.now()
    });
    team.updatedAt = Date.now();

    this._persistDb('team_updated', { teamId: team.id });
    this._pushTeamRemote(team).catch(() => {});
    this._notify();
    return {
      ok: true,
      message: friend.isBot
        ? `🤖 AI 陪练「${friend.nickname}」已入队并准备就绪！`
        : `✅ 已将好友「${friend.nickname}」拉入小队！跨设备好友也可通过小队邀请链接同步。`,
      team: this._decorateTeamForToday(team)
    };
  }

  async toggleMemberReady(teamId) {
    const me = this.getAccount();
    if (!me) return { ok: false, team: null };
    const team = this._db.teams[teamId];
    if (!team) return { ok: false, team: null };
    const member = team.members.find(m => m.accountId === me.accountId);
    if (!member) return { ok: false, team: null };

    member.ready = !member.ready;
    team.updatedAt = Date.now();
    this._persistDb('team_updated', { teamId: team.id });
    this._pushTeamRemote(team).catch(() => {});
    this._notify();
    return { ok: true, team: this._decorateTeamForToday(team) };
  }

  async leaveTeam(teamId) {
    const me = this.getAccount();
    if (!me) return { ok: false };
    const team = this._db.teams[teamId];
    if (!team) return { ok: false };

    team.members = team.members.filter(m => m.accountId !== me.accountId);
    const remainingHumans = team.members.filter(m => !m.isBot);

    if (remainingHumans.length === 0) {
      delete this._db.teams[teamId];
      delete this._db.raids[teamId];
      if (this.getMode() === 'supabase') {
        this._sbFetch(`lb_teams?id=eq.${encodeURIComponent(teamId)}`, {
          method: 'DELETE',
          headers: { Prefer: 'return=minimal' }
        }).catch(() => {});
      } else if (this.getMode() === 'site-api') {
        this._apiFetch(`/api/teams/${encodeURIComponent(teamId)}/leave`, {
          method: 'POST',
          body: JSON.stringify({ accountId: me.accountId })
        }).catch(() => {});
      }
    } else {
      if (team.ownerAccountId === me.accountId) {
        remainingHumans[0].role = 'leader';
        team.ownerAccountId = remainingHumans[0].accountId;
      }
      team.messages.push({
        id: uid('msg'),
        accountId: 'system',
        nickname: '小队战报官',
        avatar: '📤',
        kind: 'system',
        text: `${me.nickname} 退出了学习小队。`,
        createdAt: Date.now()
      });
      team.updatedAt = Date.now();
      this._pushTeamRemote(team).catch(() => {});
    }

    if (this._activeTeamId === teamId) {
      const nextTeams = this.getTeams();
      this._activeTeamId = nextTeams[0]?.id || null;
      writeStorage(SESSION_ACTIVE_TEAM, this._activeTeamId, true);
    }

    this._persistDb('team_updated', { teamId });
    this._notify();
    return { ok: true };
  }

  async postTeamMessage(teamId, text, kind = 'chat') {
    const me = this.getAccount();
    if (!me) return { ok: false, error: '请先绑定从简平台账号' };
    const team = this._db.teams[teamId];
    if (!team) return { ok: false, error: '未找到学习小队' };
    const clean = String(text || '').trim().slice(0, 240);
    if (!clean) return { ok: false, error: '留言内容不能为空' };

    const msg = {
      id: uid('msg'),
      accountId: me.accountId,
      nickname: me.nickname,
      avatar: me.avatar || '⚔️',
      kind,
      text: clean,
      createdAt: Date.now()
    };

    team.messages.push(msg);
    if (team.messages.length > 80) team.messages = team.messages.slice(-80);
    team.updatedAt = Date.now();

    this._persistDb('team_updated', { teamId: team.id });
    this._pushTeamRemote(team).catch(() => {});
    this._notify();
    return { ok: true, message: msg };
  }

  async recordTeamBattleResult(teamId, report) {
    const me = this.getAccount();
    const team = this._db.teams[teamId];
    if (!team || !report) return { ok: false, team: null };

    const today = todayKey();
    const now = Date.now();

    if (me) {
      const member = team.members.find(m => m.accountId === me.accountId);
      if (member) {
        member.checkedInToday = true;
        member.lastCheckInDate = today;
        member.lastScore = Number(report.score) || 0;
        member.bestScore = Math.max(member.bestScore || 0, member.lastScore);
        member.lastMastery = Number(report.avgMastery) || 0;
        member.lastAccuracy = Number(report.accuracy) || 0;
        member.lastGrammarRate = report.grammarRate == null ? null : Number(report.grammarRate);
        member.battlesCompleted = (member.battlesCompleted || 0) + 1;
      }

      // Update AI bot companion check-in if it actually fought in this raid
      if (report.memberContributions && typeof report.memberContributions === 'object') {
        for (const m of team.members) {
          if (m.isBot && report.memberContributions[m.accountId]) {
            m.checkedInToday = true;
            m.lastCheckInDate = today;
            m.battlesCompleted = (m.battlesCompleted || 0) + 1;
          }
        }
      }

      // Aggregate weak words from battle
      const weapons = Array.isArray(report.weapons) ? report.weapons : [];
      for (const w of weapons) {
        if ((w.mistakeCount || 0) > 0 || (w.masteryScore || 0) < 78) {
          const existing = team.weakWords.find(x => x.word === w.word);
          if (existing) {
            existing.count = (existing.count || 1) + Math.max(1, w.mistakeCount || 1);
            if (!existing.reporters.includes(me.nickname)) {
              existing.reporters.push(me.nickname);
            }
            existing.updatedAt = now;
          } else {
            team.weakWords.push({
              word: w.word,
              zh: w.zh || '',
              phonetic: w.phonetic || '',
              pos: w.pos || '',
              example: w.example || '',
              exampleZh: w.exampleZh || '',
              tip: w.tip || '',
              weaponType: w.weaponType || 'blade',
              element: w.element || 'fire',
              weaponName: w.weaponName || w.word,
              count: Math.max(1, w.mistakeCount || 1),
              reporters: [me.nickname],
              updatedAt: now
            });
          }
        }
      }
      team.weakWords.sort((a, b) => (b.count - a.count) || (b.updatedAt - a.updatedAt));
      team.weakWords = team.weakWords.slice(0, 40);

      // Post battle check-in broadcast to team feed
      const teamDmgInfo = report.teamDamageDealt ? ` · 全队共斗输出 ${report.teamDamageDealt}` : '';
      const grammarInfo = report.grammarRate != null ? ` · 语法命中 ${report.grammarRate}%` : ' · 语法未触发';
      team.messages.push({
        id: uid('msg'),
        accountId: me.accountId,
        nickname: me.nickname,
        avatar: me.avatar || '⚔️',
        kind: 'battle',
        text: `⚔️ 完成【${report.unitName || team.unitName || '共学词单'}】对决！评级 ${report.grade} · 战分 ${report.score} · 掌握度 ${report.avgMastery}%${grammarInfo}${teamDmgInfo}（今日打卡 ✓）`,
        createdAt: now
      });
      if (team.messages.length > 80) team.messages = team.messages.slice(-80);

      this.updateLocalStats({ battlesDelta: 1 });
    }

    team.updatedAt = now;
    this._persistDb('team_updated', { teamId: team.id });
    this._pushTeamRemote(team).catch(() => {});
    this._notify();
    return { ok: true, team: this._decorateTeamForToday(team) };
  }

  getTeamSharedWeakWords(teamId) {
    const team = this._db.teams[teamId];
    if (!team || !Array.isArray(team.weakWords)) return [];
    return [...team.weakWords].sort((a, b) => (b.count - a.count) || (b.updatedAt - a.updatedAt));
  }

  // ==================== REAL-TIME CO-OP RAID SYNC ====================
  startTeamRaid(teamId, { bossMaxHp = 1000, textbookName = '', unitName = '' } = {}) {
    const team = this._db.teams[teamId];
    const me = this.getAccount();
    const now = Date.now();

    const participants = {};
    const seedMembers = team?.members?.length ? team.members : (me ? [this._makeTeamMember(me, 'leader', true)] : []);
    for (const m of seedMembers) {
      participants[m.accountId] = {
        accountId: m.accountId,
        nickname: m.nickname,
        avatar: m.avatar || '⚔️',
        isBot: Boolean(m.isBot),
        damage: 0,
        forged: 0,
        mastery: 0,
        combo: 0,
        lastAction: '已进入战场',
        updatedAt: now
      };
    }

    const raid = {
      raidId: uid('raid'),
      teamId,
      teamName: team?.name || '学习小队',
      mode: team?.mode || 'raid',
      textbookName: textbookName || team?.textbookName || '',
      unitName: unitName || team?.unitName || '',
      bossMaxHp: Math.max(100, Number(bossMaxHp) || 1000),
      bossHp: Math.max(100, Number(bossMaxHp) || 1000),
      totalTeamDamage: 0,
      status: 'active',
      startedAt: now,
      updatedAt: now,
      participants,
      events: []
    };

    this._db.raids[teamId] = raid;
    this._lastRaidPollTs[teamId] = now;
    if (team) {
      team.raidState = raid;
      team.updatedAt = now;
      this._pushTeamRemote(team).catch(() => {});
    }

    this._persistDb('raid_started', { teamId, raidId: raid.raidId });
    this._notify();
    return { ok: true, raid };
  }

  getActiveRaid(teamId) {
    const raid = this._db.raids[teamId] || this._db.teams[teamId]?.raidState || null;
    return raid ? { ...raid, participants: { ...(raid.participants || {}) }, events: [...(raid.events || [])] } : null;
  }

  _applyRaidActionLocally(teamId, action) {
    if (!teamId || !action) return null;
    let raid = this._db.raids[teamId];
    if (!raid) {
      const res = this.startTeamRaid(teamId, {});
      raid = res.raid;
    }

    const aid = action.accountId || 'anon';
    if (!raid.participants) raid.participants = {};
    const prev = raid.participants[aid] || {
      accountId: aid,
      nickname: action.nickname || '队友',
      avatar: action.avatar || '⚔️',
      isBot: Boolean(action.isBot),
      damage: 0,
      forged: 0,
      mastery: 0,
      combo: 0,
      lastAction: '',
      updatedAt: Date.now()
    };

    const dmg = Math.max(0, Number(action.damage) || 0);
    prev.nickname = action.nickname || prev.nickname;
    prev.avatar = action.avatar || prev.avatar;
    prev.damage = (prev.damage || 0) + dmg;
    if (typeof action.forged === 'number') prev.forged = Math.max(prev.forged || 0, action.forged);
    if (typeof action.mastery === 'number') prev.mastery = action.mastery;
    if (typeof action.combo === 'number') prev.combo = action.combo;
    prev.lastAction = action.label || action.word || action.type || '协同作战';
    prev.updatedAt = action.createdAt || Date.now();
    raid.participants[aid] = prev;

    if (dmg > 0) {
      raid.totalTeamDamage = (raid.totalTeamDamage || 0) + dmg;
      raid.bossHp = Math.max(0, (raid.bossHp || raid.bossMaxHp) - dmg);
    }
    if (action.type === 'finish') {
      raid.status = 'finished';
    }
    raid.updatedAt = Date.now();

    if (!Array.isArray(raid.events)) raid.events = [];
    if (!raid.events.some(e => e.id === action.id)) {
      raid.events.push(action);
      if (raid.events.length > 40) raid.events = raid.events.slice(-40);
    }

    this._db.raids[teamId] = raid;
    if (this._db.teams[teamId]) {
      this._db.teams[teamId].raidState = raid;
    }
    return raid;
  }

  broadcastRaidAction(teamId, action = {}) {
    const me = this.getAccount();
    const raid = this._db.raids[teamId] || null;
    const enriched = {
      id: action.id || uid('rev'),
      teamId,
      raidId: action.raidId || raid?.raidId || '',
      accountId: action.accountId || me?.accountId || 'anon',
      nickname: action.nickname || me?.nickname || '词匠队友',
      avatar: action.avatar || me?.avatar || '⚔️',
      isBot: Boolean(action.isBot),
      type: action.type || 'attack',
      word: action.word || '',
      damage: Math.max(0, Number(action.damage) || 0),
      shieldGrant: Math.max(0, Number(action.shieldGrant) || 0),
      healGrant: Math.max(0, Number(action.healGrant) || 0),
      forged: action.forged,
      mastery: action.mastery,
      combo: action.combo,
      label: action.label || '',
      element: action.element || 'cyan',
      createdAt: Date.now()
    };

    this._rememberRaidEventId(enriched.id);
    const updatedRaid = this._applyRaidActionLocally(teamId, enriched);

    // Save & notify other browser tabs via BroadcastChannel
    this._persistDb('raid_action', { teamId, action: enriched });

    // Push to site-api or Supabase asynchronously
    const mode = this.getMode();
    if (mode === 'site-api') {
      this._apiFetch(`/api/teams/${encodeURIComponent(teamId)}/raid/action`, {
        method: 'POST',
        body: JSON.stringify({ action: enriched, raid: updatedRaid })
      }).catch(() => {});
    } else if (mode === 'supabase') {
      this._sbFetch('lb_raid_events', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          id: enriched.id,
          team_id: teamId,
          raid_id: enriched.raidId || 'live',
          account_id: enriched.accountId,
          action: enriched,
          created_at: enriched.createdAt
        })
      }).catch(() => {});
    }

    this._notify();
    return { ok: true, action: enriched, raid: updatedRaid };
  }

  // ==================== LEADERBOARD & CUSTOM DECKS ====================
  getLeaderboard(filterTextbookId = 'all', scope = 'all', seedRows = []) {
    const me = this.getAccount();
    const myId = me?.accountId || '';
    const friendIds = new Set(this.getFriends().map(f => f.accountId));
    const myTeams = this.getTeams();
    const myTeamIds = new Set(myTeams.map(t => t.id));
    const myTeamMemberIds = new Set();
    myTeams.forEach(t => (t.members || []).forEach(m => myTeamMemberIds.add(m.accountId)));

    const legacyRows = loadJSON(LEGACY_LEADERBOARD_KEY, [], false);
    const combined = [];
    const seen = new Set();

    const pushRow = (r, isSeed = false) => {
      if (!r) return;
      const key = r.id || `${r.nickname}:${r.textbook_id}:${r.score}:${r.mastery_avg}`;
      if (seen.has(key)) return;
      seen.add(key);
      const accId = r.account_id || r.accountId || '';
      const rawGr = r.grammar_rate;
      const normalizedGr = (rawGr === null || rawGr === undefined || rawGr === '' || Number.isNaN(Number(rawGr)))
        ? null
        : Math.max(0, Math.min(100, Math.round(Number(rawGr))));
      const rawWf = r.words_forged;
      const normalizedWf = (rawWf === null || rawWf === undefined || rawWf === '' || Number.isNaN(Number(rawWf)))
        ? 0
        : Math.max(0, Math.round(Number(rawWf)));
      combined.push({
        ...r,
        grammar_rate: normalizedGr,
        words_forged: normalizedWf,
        account_id: accId,
        display_account: r.display_account || (r.platform_account ? maskPlatformAccount(r.platform_account) : ''),
        isSelf: Boolean(r.isSelf || (myId && accId === myId)),
        isFriend: Boolean(accId && friendIds.has(accId)),
        isSeed
      });
    };

    for (const r of this._db.leaderboard) pushRow(r, false);
    if (Array.isArray(legacyRows)) {
      for (const r of legacyRows) pushRow(r, false);
    }
    if (scope === 'all' && Array.isArray(seedRows)) {
      for (const r of seedRows) pushRow(r, true);
    }

    let items = combined;
    if (filterTextbookId && filterTextbookId !== 'all') {
      items = items.filter(r => r.textbook_id === filterTextbookId);
    }

    if (scope === 'friends') {
      items = items.filter(r => r.isSelf || r.isFriend);
    } else if (scope === 'teams') {
      items = items.filter(r =>
        r.isSelf ||
        (r.team_id && myTeamIds.has(r.team_id)) ||
        (r.account_id && myTeamMemberIds.has(r.account_id))
      );
    }

    items.sort((a, b) => (Number(b.score || 0) - Number(a.score || 0)) || (Number(b.mastery_avg || 0) - Number(a.mastery_avg || 0)));

    const totalMatches = items.length;
    const totalWords = items.reduce((s, r) => {
      const wf = Number(r.words_forged);
      return s + (Number.isFinite(wf) && wf >= 0 ? wf : 0);
    }, 0);
    const avgMastery = totalMatches
      ? Math.round(items.reduce((s, r) => s + (Number(r.mastery_avg) || 0), 0) / totalMatches)
      : 0;
    const grammarRows = items.filter(r => r.grammar_rate !== null && r.grammar_rate !== undefined && !Number.isNaN(Number(r.grammar_rate)));
    const avgGrammarRate = grammarRows.length
      ? Math.round(grammarRows.reduce((s, r) => s + Number(r.grammar_rate), 0) / grammarRows.length)
      : null;

    return {
      items,
      stats: { totalMatches, totalWords, avgMastery, avgGrammarRate }
    };
  }

  async submitLeaderboardEntry(entry = {}) {
    const me = this.getAccount();
    const hasGrammarRate = entry.grammar_rate !== null && entry.grammar_rate !== undefined && entry.grammar_rate !== '' && !Number.isNaN(Number(entry.grammar_rate));
    const normalizedGrammarRate = hasGrammarRate
      ? Math.max(0, Math.min(100, Math.round(Number(entry.grammar_rate))))
      : null;
    const hasWordsForged = entry.words_forged !== null && entry.words_forged !== undefined && entry.words_forged !== '' && !Number.isNaN(Number(entry.words_forged));
    const normalizedWordsForged = hasWordsForged
      ? Math.max(0, Math.round(Number(entry.words_forged)))
      : 0;
    const row = {
      id: entry.id || uid('lb'),
      account_id: entry.account_id || me?.accountId || '',
      platform_account: entry.platform_account || me?.platformAccount || '',
      display_account: entry.display_account || me?.displayAccount || '',
      nickname: String(entry.nickname || me?.nickname || '匿名词匠').trim().slice(0, 24),
      avatar: entry.avatar || me?.avatar || '⚔️',
      team_id: entry.team_id || '',
      team_name: entry.team_name || '',
      textbook_id: entry.textbook_id || 'custom',
      textbook_name: entry.textbook_name || '精选词单',
      unit_name: entry.unit_name || '',
      mode: entry.mode || 'focus',
      grade: entry.grade || 'A',
      score: Math.max(0, Math.round(Number(entry.score) || 0)),
      mastery_avg: Math.max(0, Math.min(100, Math.round(Number(entry.mastery_avg) || 0))),
      accuracy: Math.max(0, Math.min(100, Math.round(Number(entry.accuracy) || 0))),
      grammar_rate: normalizedGrammarRate,
      max_combo: Math.max(0, Math.round(Number(entry.max_combo) || 0)),
      words_forged: normalizedWordsForged,
      duration_sec: Math.max(1, Math.round(Number(entry.duration_sec) || 60)),
      created_at: Number(entry.created_at) || Date.now(),
      isSelf: true
    };

    this._db.leaderboard.unshift(row);
    this._db.leaderboard = this._db.leaderboard.slice(0, 120);

    // Mirror to legacy key for full backward compatibility
    const legacy = loadJSON(LEGACY_LEADERBOARD_KEY, [], false);
    if (Array.isArray(legacy)) {
      legacy.unshift(row);
      saveJSON(LEGACY_LEADERBOARD_KEY, legacy.slice(0, 60), false);
    }

    this._persistDb('leaderboard_updated');

    const mode = this.getMode();
    if (mode === 'site-api') {
      await this._apiFetch('/api/leaderboard', {
        method: 'POST',
        body: JSON.stringify(row)
      }).catch(() => {});
    } else if (mode === 'supabase') {
      const sbRow = { ...row };
      delete sbRow.isSelf;
      await this._sbFetch('lb_leaderboard', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify(sbRow)
      }).catch(() => {});
    }

    this._notify();
    return { ok: true, entry: row };
  }

  getCustomDecks(seedDecks = []) {
    const legacyDecks = loadJSON(LEGACY_DECKS_KEY, [], false);
    const result = [];
    const seen = new Set();

    const addDeck = (d) => {
      if (!d || !d.id || seen.has(d.id)) return;
      seen.add(d.id);
      result.push(d);
    };

    for (const d of this._db.decks) addDeck(d);
    if (Array.isArray(legacyDecks)) {
      for (const d of legacyDecks) addDeck(d);
    }
    if (Array.isArray(seedDecks)) {
      for (const d of seedDecks) addDeck(d);
    }

    return result;
  }

  async saveCustomDeck(deck = {}) {
    const me = this.getAccount();
    const savedDeck = {
      id: deck.id || uid('deck'),
      title: String(deck.title || '自定义武器词单').trim().slice(0, 48),
      author: String(deck.author || me?.nickname || '自定义词匠').trim().slice(0, 24),
      authorAccountId: deck.authorAccountId || me?.accountId || '',
      playCount: Math.max(1, Number(deck.playCount) || 1),
      words: Array.isArray(deck.words)
        ? deck.words.map(w => ({ word: String(w.word || '').trim().toLowerCase(), zh: String(w.zh || '').trim() })).filter(w => w.word)
        : [],
      createdAt: Number(deck.createdAt) || Date.now()
    };

    this._db.decks.unshift(savedDeck);
    this._db.decks = this._db.decks.slice(0, 60);

    const legacy = loadJSON(LEGACY_DECKS_KEY, [], false);
    if (Array.isArray(legacy)) {
      legacy.unshift(savedDeck);
      saveJSON(LEGACY_DECKS_KEY, legacy.slice(0, 30), false);
    }

    this._persistDb('decks_updated');

    const mode = this.getMode();
    if (mode === 'site-api') {
      await this._apiFetch('/api/decks', {
        method: 'POST',
        body: JSON.stringify(savedDeck)
      }).catch(() => {});
    } else if (mode === 'supabase') {
      await this._sbFetch('lb_decks', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          id: savedDeck.id,
          title: savedDeck.title,
          author: savedDeck.author,
          author_account_id: savedDeck.authorAccountId,
          play_count: savedDeck.playCount,
          words: savedDeck.words,
          created_at: savedDeck.createdAt
        })
      }).catch(() => {});
    }

    this._notify();
    return { ok: true, deck: savedDeck };
  }
}

export const socialStore = new SocialStore();

export function onRaidAction(fn) {
  return socialStore.onRaidAction(fn);
}
