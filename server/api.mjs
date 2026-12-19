// LexiBlade Phase 4 Lightweight Fullstack SQLite API (oc-site Worker)
// Pure Node ESM · Zero third-party dependencies (node:crypto + built-in ctx.db)

import crypto from 'node:crypto';

export const config = { timeoutMs: 30_000 };

const API_VERSION = 'v12-4';
const SESSION_COOKIE_NAME = 'lb_session';
const SESSION_TTL_SEC = 30 * 24 * 60 * 60; // 30 days
const SESSION_TTL_MS = SESSION_TTL_SEC * 1000;
const MAX_SNAPSHOT_BYTES = Math.floor(1.5 * 1024 * 1024); // 1.5 MiB
const MAX_DEFAULT_BODY_BYTES = 512 * 1024; // 512 KiB
const MAX_AUDIO_UPLOAD_BODY_BYTES = 3 * 1024 * 1024; // 3 MiB JSON body (for up to 2 MiB binary base64)
const MAX_AUDIO_BYTES = 2 * 1024 * 1024; // 2 MiB max per track
const MAX_AUDIO_CACHE_ITEMS = 10; // LRU cache limit to keep Worker RSS well under 256 MiB
const RAID_EVENT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// Daily Challenge (UTC+8 Shanghai) specification constants
const SHANGHAI_OFFSET_MS = 8 * 3600_000;
const DAY_MS = 24 * 3600_000;
const DAILY_GRACE_AFTER_MIDNIGHT_MS = 60 * 60 * 1000; // 60 minutes grace for yesterday
const DAILY_TEXTBOOK_IDS = ['pep-junior', 'pep-senior', 'cet4', 'cet6', 'ielts', 'nce'];
const DAILY_TEXTBOOK_SET = new Set(DAILY_TEXTBOOK_IDS);
const DAILY_GRADES = new Set(['S+', 'S', 'A', 'B', 'C', 'D']);
const DAILY_SPEC_VERSION = 'daily-v1';
const DAILY_MODE = 'focus';
const DAILY_WORD_COUNT = 6;
const DAILY_DIFFICULTY = 'knight';

const initializedDbs = new WeakSet();

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS lb_meta (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lb_profiles (
  account_id TEXT PRIMARY KEY,
  platform_account TEXT NOT NULL,
  display_account TEXT NOT NULL,
  nickname TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '⚔️',
  friend_code TEXT NOT NULL,
  target_textbook TEXT NOT NULL DEFAULT 'pep-senior',
  bio TEXT NOT NULL DEFAULT '',
  is_bot INTEGER NOT NULL DEFAULT 0,
  mastered_count INTEGER NOT NULL DEFAULT 0,
  battles_count INTEGER NOT NULL DEFAULT 0,
  streak_days INTEGER NOT NULL DEFAULT 1,
  last_active_at INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_lb_profiles_platform ON lb_profiles (platform_account);
CREATE INDEX IF NOT EXISTS idx_lb_profiles_friend_code ON lb_profiles (friend_code);
CREATE INDEX IF NOT EXISTS idx_lb_profiles_nickname ON lb_profiles (nickname);
CREATE INDEX IF NOT EXISTS idx_lb_profiles_last_active ON lb_profiles (last_active_at DESC);

CREATE TABLE IF NOT EXISTS lb_friend_requests (
  id TEXT PRIMARY KEY,
  from_account_id TEXT NOT NULL,
  from_profile_json TEXT NOT NULL,
  to_account_id TEXT NOT NULL,
  to_platform_account TEXT NOT NULL DEFAULT '',
  to_profile_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lb_friend_req_from ON lb_friend_requests (from_account_id, status);
CREATE INDEX IF NOT EXISTS idx_lb_friend_req_to ON lb_friend_requests (to_account_id, status);
CREATE INDEX IF NOT EXISTS idx_lb_friend_req_to_pa ON lb_friend_requests (to_platform_account, status);

CREATE TABLE IF NOT EXISTS lb_friendships (
  pair_key TEXT PRIMARY KEY,
  account_a TEXT NOT NULL,
  account_b TEXT NOT NULL,
  created_at INTEGER NOT NULL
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
  members_json TEXT NOT NULL DEFAULT '[]',
  messages_json TEXT NOT NULL DEFAULT '[]',
  weak_words_json TEXT NOT NULL DEFAULT '[]',
  raid_state_json TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lb_teams_code ON lb_teams (code);
CREATE INDEX IF NOT EXISTS idx_lb_teams_updated ON lb_teams (updated_at DESC);

CREATE TABLE IF NOT EXISTS lb_raid_events (
  id TEXT PRIMARY KEY,
  team_id TEXT NOT NULL,
  raid_id TEXT NOT NULL,
  account_id TEXT NOT NULL,
  action_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lb_raid_events_team_time ON lb_raid_events (team_id, created_at);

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
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lb_leaderboard_score ON lb_leaderboard (score DESC, mastery_avg DESC);
CREATE INDEX IF NOT EXISTS idx_lb_leaderboard_tb_score ON lb_leaderboard (textbook_id, score DESC);
CREATE INDEX IF NOT EXISTS idx_lb_leaderboard_account ON lb_leaderboard (account_id);

CREATE TABLE IF NOT EXISTS lb_decks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  author_account_id TEXT NOT NULL DEFAULT '',
  play_count INTEGER NOT NULL DEFAULT 1,
  words_json TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lb_decks_created ON lb_decks (created_at DESC);

CREATE TABLE IF NOT EXISTS lb_user_progress (
  user_sub TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1,
  payload_json TEXT NOT NULL,
  summary_json TEXT NOT NULL DEFAULT '{}',
  updated_by_device TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS lb_daily_entries (
  id TEXT PRIMARY KEY,
  date_key TEXT NOT NULL,
  textbook_id TEXT NOT NULL,
  participant_key TEXT NOT NULL,
  user_sub TEXT NOT NULL DEFAULT '',
  account_id TEXT NOT NULL DEFAULT '',
  display_account TEXT NOT NULL DEFAULT '',
  nickname TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '⚔️',
  seed TEXT NOT NULL DEFAULT '',
  words_sig TEXT NOT NULL DEFAULT '',
  grade TEXT NOT NULL DEFAULT 'A',
  score INTEGER NOT NULL DEFAULT 0,
  avg_mastery INTEGER NOT NULL DEFAULT 0,
  accuracy INTEGER NOT NULL DEFAULT 0,
  grammar_rate INTEGER,
  max_combo INTEGER NOT NULL DEFAULT 0,
  words_forged INTEGER NOT NULL DEFAULT 0,
  duration_sec INTEGER NOT NULL DEFAULT 60,
  attempts INTEGER NOT NULL DEFAULT 1,
  completed_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lb_daily_board ON lb_daily_entries (date_key, textbook_id, score DESC, avg_mastery DESC, accuracy DESC, duration_sec ASC);
CREATE INDEX IF NOT EXISTS idx_lb_daily_participant ON lb_daily_entries (participant_key, date_key DESC);
CREATE INDEX IF NOT EXISTS idx_lb_daily_date ON lb_daily_entries (date_key);

CREATE TABLE IF NOT EXISTS lb_radio_audio (
  track_id TEXT PRIMARY KEY,
  mime TEXT NOT NULL DEFAULT 'audio/mpeg',
  size_bytes INTEGER NOT NULL,
  sha256 TEXT NOT NULL DEFAULT '',
  data_b64 TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
`;

function ensureSchema(db) {
  if (!db) throw new Error('Database handle unavailable');
  if (initializedDbs.has(db)) return;
  db.exec(SCHEMA_SQL);
  initializedDbs.add(db);
}

function getHmacSecret(db) {
  const row = db.get('SELECT v FROM lb_meta WHERE k = ?', ['hmac_secret']);
  if (row && typeof row.v === 'string' && row.v.length >= 32) {
    return row.v;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  db.run('INSERT OR IGNORE INTO lb_meta (k, v) VALUES (?, ?)', ['hmac_secret', generated]);
  const stored = db.get('SELECT v FROM lb_meta WHERE k = ?', ['hmac_secret']);
  return stored?.v || generated;
}

// ==================== HTTP / CTX HELPERS ====================

class HttpError extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

function jsonRes(status, data, extraHeaders = {}) {
  return {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders
    },
    body: JSON.stringify(data)
  };
}

function getReq(ctx) {
  return (ctx && ctx.req && typeof ctx.req === 'object') ? ctx.req : (ctx || {});
}

function getMethod(ctx) {
  const req = getReq(ctx);
  return String(req.method || 'GET').toUpperCase();
}

function getHeader(ctx, name) {
  const req = getReq(ctx);
  const headers = req.headers;
  if (!headers) return '';
  if (typeof headers.get === 'function') {
    return String(headers.get(name) || '');
  }
  const lower = name.toLowerCase();
  if (headers[lower] !== undefined) {
    const val = headers[lower];
    return Array.isArray(val) ? String(val[0] || '') : String(val || '');
  }
  if (headers[name] !== undefined) {
    const val = headers[name];
    return Array.isArray(val) ? String(val[0] || '') : String(val || '');
  }
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === lower) {
      const val = headers[key];
      return Array.isArray(val) ? String(val[0] || '') : String(val || '');
    }
  }
  return '';
}

function isSecureRequest(ctx) {
  const xfProto = getHeader(ctx, 'x-forwarded-proto').split(',')[0].trim().toLowerCase();
  if (xfProto === 'https') return true;
  const req = getReq(ctx);
  const rawUrl = String(req.url || '');
  return rawUrl.startsWith('https://');
}

function getUrlParts(ctx) {
  const req = getReq(ctx);
  const rawUrl = String(req.url || req.pathname || req.path || '/');
  let parsed;
  try {
    parsed = new URL(rawUrl, 'http://localhost');
  } catch (_) {
    parsed = new URL('/', 'http://localhost');
  }
  let pathname = String(req.pathname || req.path || parsed.pathname || '/');
  const qIdx = pathname.indexOf('?');
  if (qIdx !== -1) pathname = pathname.slice(0, qIdx);
  if (pathname.length > 1 && pathname.endsWith('/')) {
    pathname = pathname.slice(0, -1);
  }
  const searchParams = new URLSearchParams(parsed.searchParams);
  if (req.query && typeof req.query === 'object') {
    if (typeof req.query.forEach === 'function') {
      req.query.forEach((v, k) => {
        if (!searchParams.has(k)) searchParams.set(k, String(v));
      });
    } else {
      for (const [k, v] of Object.entries(req.query)) {
        if (v !== undefined && v !== null && !searchParams.has(k)) {
          searchParams.set(k, Array.isArray(v) ? String(v[0] ?? '') : String(v));
        }
      }
    }
  }
  return { pathname, searchParams };
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  const parts = String(cookieHeader).split(';');
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (!key) continue;
    out[key] = val;
  }
  return out;
}

function getCookies(ctx) {
  const req = getReq(ctx);
  const fromHeader = parseCookies(getHeader(ctx, 'cookie'));
  if (req.cookies && typeof req.cookies === 'object') {
    return { ...req.cookies, ...fromHeader };
  }
  return fromHeader;
}

async function readJsonBody(ctx, maxBytes = MAX_DEFAULT_BODY_BYTES) {
  const req = getReq(ctx);
  const clHeader = getHeader(ctx, 'content-length');
  if (clHeader) {
    const cl = Number(clHeader);
    if (Number.isFinite(cl) && cl > maxBytes) {
      throw new HttpError(413, 'PAYLOAD_TOO_LARGE');
    }
  }

  let rawStr = null;
  let parsedObj = null;

  if (req.rawBody !== undefined && req.rawBody !== null) {
    if (Buffer.isBuffer(req.rawBody) || req.rawBody instanceof Uint8Array) {
      if (req.rawBody.byteLength > maxBytes) throw new HttpError(413, 'PAYLOAD_TOO_LARGE');
      rawStr = Buffer.from(req.rawBody).toString('utf8');
    } else if (typeof req.rawBody === 'string') {
      if (Buffer.byteLength(req.rawBody, 'utf8') > maxBytes) throw new HttpError(413, 'PAYLOAD_TOO_LARGE');
      rawStr = req.rawBody;
    }
  } else if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body) || req.body instanceof Uint8Array) {
      if (req.body.byteLength > maxBytes) throw new HttpError(413, 'PAYLOAD_TOO_LARGE');
      rawStr = Buffer.from(req.body).toString('utf8');
    } else if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > maxBytes) throw new HttpError(413, 'PAYLOAD_TOO_LARGE');
      rawStr = req.body;
    } else if (typeof req.body === 'object') {
      const serialized = JSON.stringify(req.body);
      if (Buffer.byteLength(serialized, 'utf8') > maxBytes) throw new HttpError(413, 'PAYLOAD_TOO_LARGE');
      parsedObj = req.body;
    }
  } else if (ctx?.req && typeof req.text === 'function') {
    const text = await req.text();
    if (typeof text === 'string') {
      if (Buffer.byteLength(text, 'utf8') > maxBytes) throw new HttpError(413, 'PAYLOAD_TOO_LARGE');
      rawStr = text;
    }
  } else if (ctx?.req && typeof req.json === 'function') {
    try {
      const obj = await req.json();
      const serialized = JSON.stringify(obj ?? {});
      if (Buffer.byteLength(serialized, 'utf8') > maxBytes) throw new HttpError(413, 'PAYLOAD_TOO_LARGE');
      parsedObj = obj;
    } catch (err) {
      if (err instanceof HttpError) throw err;
      throw new HttpError(400, 'INVALID_JSON');
    }
  }

  if (parsedObj !== null) {
    return parsedObj && typeof parsedObj === 'object' ? parsedObj : {};
  }
  if (!rawStr || !rawStr.trim()) {
    return {};
  }
  try {
    const parsed = JSON.parse(rawStr);
    if (parsed === null || typeof parsed !== 'object') {
      throw new HttpError(400, 'INVALID_JSON');
    }
    return parsed;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, 'INVALID_JSON');
  }
}

function safeJsonParse(str, fallback) {
  if (str === null || str === undefined || str === '') return fallback;
  try {
    return JSON.parse(str);
  } catch (_) {
    return fallback;
  }
}

function safeDecodeParam(raw) {
  try {
    return decodeURIComponent(raw);
  } catch (_) {
    return raw;
  }
}

function escapeLike(str) {
  return String(str || '').replace(/[\\%_]/g, '\\$&');
}

function makePairKey(a, b) {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

function maskPlatformAccount(raw) {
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

function clampInt(val, min, max, fallback = 0) {
  if (val === null || val === undefined || val === '') return fallback;
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

// ==================== AUTH & SESSION HELPERS ====================

function decodeBase64UrlJson(segment) {
  try {
    const raw = Buffer.from(String(segment || ''), 'base64url').toString('utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (_) {
    return null;
  }
}

function parseBearerToken(ctx) {
  const auth = getHeader(ctx, 'authorization').trim();
  const match = auth.match(/^Bearer\s+(.+)$/i);
  if (!match) return '';
  return match[1].trim();
}

function isValidSub(sub) {
  return typeof sub === 'string' && sub.length >= 2 && sub.length <= 128;
}

function inspectVisitorToken(token, requestedSub = '', requestedDisplayName = '') {
  if (!token || token.length < 16) {
    return { ok: false, status: 401, error: 'INVALID_TOKEN' };
  }

  let finalSub = String(requestedSub || '').trim();
  let finalDisplayName = String(requestedDisplayName || '').trim();

  const parts = token.split('.');
  if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
    const payload = decodeBase64UrlJson(parts[1]);
    if (payload) {
      if (payload.exp !== undefined && payload.exp !== null) {
        const expNum = Number(payload.exp);
        if (Number.isFinite(expNum)) {
          const expMs = expNum < 1e12 ? expNum * 1000 : expNum;
          if (expMs <= Date.now()) {
            return { ok: false, status: 401, error: 'TOKEN_EXPIRED' };
          }
        }
      }
      if (typeof payload.sub === 'string' && payload.sub.trim()) {
        // Authoritative sub from JWT payload prevents client spoofing
        finalSub = payload.sub.trim();
      }
      if (!finalDisplayName) {
        const candidate = payload.displayName || payload.name || payload.preferred_username || payload.nickname || '';
        if (typeof candidate === 'string') finalDisplayName = candidate.trim();
      }
    }
  }

  if (!isValidSub(finalSub)) {
    return { ok: false, status: 400, error: 'INVALID_SUB' };
  }

  return {
    ok: true,
    sub: finalSub,
    displayName: finalDisplayName.slice(0, 64)
  };
}

function signSessionToken(secret, { sub, displayName }) {
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  const cleanName = String(displayName || '').trim().slice(0, 64);
  const payloadObj = { sub, displayName: cleanName, iat: now, exp: expiresAt };
  const encoded = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return {
    token: `${encoded}.${sig}`,
    expiresAt,
    user: { sub, displayName: cleanName }
  };
}

function verifySessionToken(secret, token) {
  if (!token || typeof token !== 'string') return { valid: false };
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { valid: false };
  const [encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false };
  }
  const payload = decodeBase64UrlJson(encoded);
  if (!payload || !isValidSub(payload.sub)) return { valid: false };
  const exp = Number(payload.exp);
  if (!Number.isFinite(exp) || exp <= Date.now()) return { valid: false };
  return {
    valid: true,
    expiresAt: exp,
    user: {
      sub: payload.sub,
      displayName: String(payload.displayName || '').slice(0, 64)
    }
  };
}

function buildSessionCookieHeader(value, maxAgeSec, secure) {
  let cookie = `${SESSION_COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}`;
  if (secure) cookie += '; Secure';
  return cookie;
}

function resolveProgressAuth(ctx, db) {
  const cookies = getCookies(ctx);
  const rawSession = cookies[SESSION_COOKIE_NAME];
  if (rawSession) {
    const secret = getHmacSecret(db);
    const verified = verifySessionToken(secret, rawSession);
    if (verified.valid) {
      return { ok: true, sub: verified.user.sub, displayName: verified.user.displayName, via: 'cookie' };
    }
  }

  const token = parseBearerToken(ctx);
  if (token) {
    const headerSub = getHeader(ctx, 'x-clarvy-sub').trim();
    const inspected = inspectVisitorToken(token, headerSub, '');
    if (inspected.ok) {
      return { ok: true, sub: inspected.sub, displayName: inspected.displayName, via: 'bearer' };
    }
  }

  return { ok: false };
}

// ==================== ROW MAPPERS ====================

function rowToProfile(row) {
  if (!row) return null;
  return {
    accountId: row.account_id,
    platformAccount: row.platform_account,
    displayAccount: row.display_account || maskPlatformAccount(row.platform_account),
    nickname: row.nickname,
    avatar: row.avatar || '⚔️',
    friendCode: row.friend_code,
    targetTextbook: row.target_textbook || 'pep-senior',
    bio: row.bio || '',
    isBot: Boolean(row.is_bot),
    masteredCount: Number(row.mastered_count) || 0,
    battlesCount: Number(row.battles_count) || 0,
    streakDays: Math.max(1, Number(row.streak_days) || 1),
    lastActiveAt: Number(row.last_active_at) || 0,
    updatedAt: Number(row.updated_at) || 0
  };
}

function rowToFriendRequest(row) {
  if (!row) return null;
  return {
    id: row.id,
    fromAccountId: row.from_account_id,
    fromProfile: safeJsonParse(row.from_profile_json, {}),
    toAccountId: row.to_account_id,
    toPlatformAccount: row.to_platform_account || '',
    toProfile: safeJsonParse(row.to_profile_json, {}),
    status: row.status || 'pending',
    note: row.note || '',
    createdAt: Number(row.created_at) || 0,
    updatedAt: Number(row.updated_at) || 0
  };
}

function rowToTeam(row) {
  if (!row) return null;
  return {
    id: row.id,
    code: String(row.code || '').toUpperCase(),
    name: row.name,
    mode: row.mode || 'raid',
    textbookId: row.textbook_id || 'pep-senior',
    textbookName: row.textbook_name || '',
    unitId: row.unit_id || '',
    unitName: row.unit_name || '',
    dailyGoal: Math.max(4, Number(row.daily_goal) || 6),
    ownerAccountId: row.owner_account_id,
    members: safeJsonParse(row.members_json, []),
    messages: safeJsonParse(row.messages_json, []),
    weakWords: safeJsonParse(row.weak_words_json, []),
    raidState: row.raid_state_json ? safeJsonParse(row.raid_state_json, null) : null,
    createdAt: Number(row.created_at) || 0,
    updatedAt: Number(row.updated_at) || 0
  };
}

function rowToLeaderboardItem(row) {
  if (!row) return null;
  return {
    id: row.id,
    account_id: row.account_id || '',
    platform_account: row.platform_account || '',
    display_account: row.display_account || '',
    nickname: row.nickname,
    avatar: row.avatar || '⚔️',
    team_id: row.team_id || '',
    team_name: row.team_name || '',
    textbook_id: row.textbook_id,
    textbook_name: row.textbook_name,
    unit_name: row.unit_name,
    mode: row.mode || 'focus',
    grade: row.grade || 'A',
    score: Number(row.score) || 0,
    mastery_avg: Number(row.mastery_avg) || 0,
    accuracy: Number(row.accuracy) || 0,
    grammar_rate: row.grammar_rate === null || row.grammar_rate === undefined ? null : Number(row.grammar_rate),
    max_combo: Number(row.max_combo) || 0,
    words_forged: Number(row.words_forged) || 0,
    duration_sec: Number(row.duration_sec) || 60,
    created_at: Number(row.created_at) || 0
  };
}

function rowToDeck(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    authorAccountId: row.author_account_id || '',
    playCount: Math.max(1, Number(row.play_count) || 1),
    words: safeJsonParse(row.words_json, []),
    createdAt: Number(row.created_at) || 0
  };
}

function upsertProfileSoft(db, rawProfile) {
  if (!rawProfile || typeof rawProfile !== 'object') return;
  const accountId = String(rawProfile.accountId || rawProfile.account_id || '').trim();
  if (!accountId || rawProfile.isPlaceholder) return;
  const platformAccount = String(rawProfile.platformAccount || rawProfile.platform_account || '').trim().toLowerCase();
  const displayAccount = String(rawProfile.displayAccount || rawProfile.display_account || maskPlatformAccount(platformAccount)).trim();
  const nickname = String(rawProfile.nickname || '词锋学友').trim().slice(0, 32) || '词锋学友';
  const avatar = String(rawProfile.avatar || '⚔️').trim().slice(0, 16) || '⚔️';
  const friendCode = String(rawProfile.friendCode || rawProfile.friend_code || '').trim();
  const targetTextbook = String(rawProfile.targetTextbook || rawProfile.target_textbook || 'pep-senior').trim().slice(0, 48);
  const bio = String(rawProfile.bio || '').trim().slice(0, 160);
  const isBot = (rawProfile.isBot ?? rawProfile.is_bot) ? 1 : 0;
  const masteredCount = clampInt(rawProfile.masteredCount ?? rawProfile.mastered_count, 0, 1_000_000, 0);
  const battlesCount = clampInt(rawProfile.battlesCount ?? rawProfile.battles_count, 0, 1_000_000, 0);
  const streakDays = clampInt(rawProfile.streakDays ?? rawProfile.streak_days, 1, 100_000, 1);
  const now = Date.now();
  const lastActiveAt = Number(rawProfile.lastActiveAt ?? rawProfile.last_active_at) || now;

  db.run(
    `INSERT OR IGNORE INTO lb_profiles (
      account_id, platform_account, display_account, nickname, avatar,
      friend_code, target_textbook, bio, is_bot,
      mastered_count, battles_count, streak_days, last_active_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      accountId, platformAccount, displayAccount, nickname, avatar,
      friendCode, targetTextbook, bio, isBot,
      masteredCount, battlesCount, streakDays, lastActiveAt, now
    ]
  );
}

// ==================== ROUTE HANDLERS ====================

async function handleHealth(ctx, db) {
  const rt = await db.get('SELECT COUNT(*) AS cnt FROM lb_radio_audio', []);
  return jsonRes(200, {
    ok: true,
    engine: 'lexiblade-api',
    version: API_VERSION,
    revision: Number(ctx?.site?.revision) || 0,
    radioTracks: Number(rt?.cnt) || 0,
    serverTime: Date.now()
  });
}

async function handleAuthSessionCreate(ctx, db) {
  const token = parseBearerToken(ctx);
  if (!token || token.length < 16) {
    return jsonRes(401, { ok: false, error: 'UNAUTHORIZED' });
  }
  const body = await readJsonBody(ctx);
  const requestedSub = body.sub || getHeader(ctx, 'x-clarvy-sub');
  const requestedDisplayName = body.displayName || body.display_name || '';
  const inspected = inspectVisitorToken(token, requestedSub, requestedDisplayName);
  if (!inspected.ok) {
    return jsonRes(inspected.status, { ok: false, error: inspected.error });
  }

  const secret = getHmacSecret(db);
  const signed = signSessionToken(secret, {
    sub: inspected.sub,
    displayName: inspected.displayName
  });
  const cookie = buildSessionCookieHeader(signed.token, SESSION_TTL_SEC, isSecureRequest(ctx));

  return jsonRes(
    200,
    {
      ok: true,
      authenticated: true,
      user: signed.user,
      expiresAt: signed.expiresAt
    },
    { 'Set-Cookie': cookie }
  );
}

async function handleAuthSessionGet(ctx, db) {
  const cookies = getCookies(ctx);
  const raw = cookies[SESSION_COOKIE_NAME];
  if (!raw) {
    return jsonRes(200, { ok: true, authenticated: false, user: null });
  }
  const secret = getHmacSecret(db);
  const verified = verifySessionToken(secret, raw);
  if (!verified.valid) {
    return jsonRes(200, { ok: true, authenticated: false, user: null });
  }
  return jsonRes(200, {
    ok: true,
    authenticated: true,
    user: verified.user,
    expiresAt: verified.expiresAt
  });
}

async function handleAuthLogout(ctx) {
  const cookie = buildSessionCookieHeader('', 0, isSecureRequest(ctx));
  return jsonRes(200, { ok: true }, { 'Set-Cookie': cookie });
}

async function handleProgressGet(ctx, db) {
  const auth = resolveProgressAuth(ctx, db);
  if (!auth.ok) {
    return jsonRes(401, { ok: false, error: 'UNAUTHORIZED' });
  }
  const row = db.get('SELECT * FROM lb_user_progress WHERE user_sub = ?', [auth.sub]);
  if (!row) {
    return jsonRes(200, {
      ok: true,
      exists: false,
      version: 0,
      updatedAt: 0,
      payload: null,
      summary: null
    });
  }
  return jsonRes(200, {
    ok: true,
    exists: true,
    version: Number(row.version) || 1,
    updatedAt: Number(row.updated_at) || 0,
    updatedByDevice: row.updated_by_device || '',
    summary: safeJsonParse(row.summary_json, {}),
    payload: safeJsonParse(row.payload_json, null)
  });
}

async function handleProgressPost(ctx, db) {
  const auth = resolveProgressAuth(ctx, db);
  if (!auth.ok) {
    return jsonRes(401, { ok: false, error: 'UNAUTHORIZED' });
  }
  const body = await readJsonBody(ctx, MAX_SNAPSHOT_BYTES);
  if (!body.payload || typeof body.payload !== 'object' || Array.isArray(body.payload)) {
    return jsonRes(400, { ok: false, error: 'INVALID_PAYLOAD' });
  }

  const existing = db.get('SELECT * FROM lb_user_progress WHERE user_sub = ?', [auth.sub]);
  const hasBaseVersion = body.baseVersion !== undefined && body.baseVersion !== null && body.baseVersion !== '';
  if (existing && body.force !== true && hasBaseVersion) {
    const baseVer = Number(body.baseVersion);
    if (!Number.isFinite(baseVer) || Number(existing.version) !== baseVer) {
      return jsonRes(409, {
        ok: false,
        error: 'VERSION_CONFLICT',
        serverSnapshot: {
          version: Number(existing.version) || 1,
          updatedAt: Number(existing.updated_at) || 0,
          updatedByDevice: existing.updated_by_device || '',
          summary: safeJsonParse(existing.summary_json, {}),
          payload: safeJsonParse(existing.payload_json, null)
        }
      });
    }
  }

  const nextVersion = existing ? (Number(existing.version) || 0) + 1 : 1;
  const now = Date.now();
  const displayName = String(body.displayName || auth.displayName || existing?.display_name || '').trim().slice(0, 64);
  const updatedByDevice = String(body.updatedByDevice || body.deviceId || '').trim().slice(0, 128);
  const summaryObj = (body.summary && typeof body.summary === 'object' && !Array.isArray(body.summary))
    ? body.summary
    : (body.payload.summary && typeof body.payload.summary === 'object' && !Array.isArray(body.payload.summary)
      ? body.payload.summary
      : {});
  const payloadJson = JSON.stringify(body.payload);
  const summaryJson = JSON.stringify(summaryObj);

  if (Buffer.byteLength(payloadJson, 'utf8') > MAX_SNAPSHOT_BYTES) {
    return jsonRes(413, { ok: false, error: 'PAYLOAD_TOO_LARGE' });
  }

  db.run(
    `INSERT INTO lb_user_progress (
      user_sub, display_name, version, payload_json, summary_json, updated_by_device, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_sub) DO UPDATE SET
      display_name = excluded.display_name,
      version = excluded.version,
      payload_json = excluded.payload_json,
      summary_json = excluded.summary_json,
      updated_by_device = excluded.updated_by_device,
      updated_at = excluded.updated_at`,
    [auth.sub, displayName, nextVersion, payloadJson, summaryJson, updatedByDevice, now]
  );

  return jsonRes(200, { ok: true, version: nextVersion, updatedAt: now });
}

async function handleStatsOverview(_ctx, db) {
  const p = db.get('SELECT COUNT(*) AS c FROM lb_profiles', []);
  const lb = db.get('SELECT COUNT(*) AS c FROM lb_leaderboard', []);
  const dk = db.get('SELECT COUNT(*) AS c FROM lb_decks', []);
  const up = db.get('SELECT COUNT(*) AS c FROM lb_user_progress', []);
  const todayKey = getShanghaiDateKey(Date.now());
  const dp = db.get(
    'SELECT COUNT(DISTINCT participant_key) AS c FROM lb_daily_entries WHERE date_key = ?',
    [todayKey]
  );
  const de = db.get(
    'SELECT COUNT(*) AS c FROM lb_daily_entries WHERE date_key = ?',
    [todayKey]
  );
  const rt = await db.get('SELECT COUNT(*) AS cnt FROM lb_radio_audio', []);
  return jsonRes(200, {
    ok: true,
    profilesCount: Number(p?.c) || 0,
    leaderboardCount: Number(lb?.c) || 0,
    decksCount: Number(dk?.c) || 0,
    syncedUsersCount: Number(up?.c) || 0,
    dailyParticipantsToday: Number(dp?.c) || 0,
    dailyEntriesToday: Number(de?.c) || 0,
    radioTracks: Number(rt?.cnt) || 0
  });
}

// ==================== SOCIAL ROUTES ====================

async function handleAuthBind(ctx, db) {
  const body = await readJsonBody(ctx);
  const accountId = String(body.accountId || body.account_id || '').trim().slice(0, 128);
  if (!accountId) {
    return jsonRes(400, { ok: false, error: 'MISSING_ACCOUNT_ID' });
  }
  const platformAccount = String(body.platformAccount || body.platform_account || '').trim().toLowerCase().slice(0, 128);
  const displayAccount = String(body.displayAccount || body.display_account || maskPlatformAccount(platformAccount)).trim().slice(0, 128);
  const nickname = String(body.nickname || '词锋学友').trim().slice(0, 32) || '词锋学友';
  const avatar = String(body.avatar || '⚔️').trim().slice(0, 16) || '⚔️';
  const friendCode = String(body.friendCode || body.friend_code || '').trim().slice(0, 32);
  const targetTextbook = String(body.targetTextbook || body.target_textbook || 'pep-senior').trim().slice(0, 48);
  const bio = String(body.bio || '').trim().slice(0, 160);
  const isBot = (body.isBot ?? body.is_bot) ? 1 : 0;
  const masteredCount = clampInt(body.masteredCount ?? body.mastered_count, 0, 1_000_000, 0);
  const battlesCount = clampInt(body.battlesCount ?? body.battles_count, 0, 1_000_000, 0);
  const streakDays = clampInt(body.streakDays ?? body.streak_days, 1, 100_000, 1);
  const now = Date.now();
  const lastActiveAt = Number(body.lastActiveAt ?? body.last_active_at) || now;

  db.run(
    `INSERT INTO lb_profiles (
      account_id, platform_account, display_account, nickname, avatar,
      friend_code, target_textbook, bio, is_bot,
      mastered_count, battles_count, streak_days, last_active_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(account_id) DO UPDATE SET
      platform_account = CASE WHEN excluded.platform_account != '' THEN excluded.platform_account ELSE lb_profiles.platform_account END,
      display_account = CASE WHEN excluded.display_account != '' THEN excluded.display_account ELSE lb_profiles.display_account END,
      nickname = excluded.nickname,
      avatar = excluded.avatar,
      friend_code = CASE WHEN excluded.friend_code != '' THEN excluded.friend_code ELSE lb_profiles.friend_code END,
      target_textbook = excluded.target_textbook,
      bio = excluded.bio,
      is_bot = excluded.is_bot,
      mastered_count = excluded.mastered_count,
      battles_count = excluded.battles_count,
      streak_days = excluded.streak_days,
      last_active_at = MAX(lb_profiles.last_active_at, excluded.last_active_at),
      updated_at = excluded.updated_at`,
    [
      accountId, platformAccount, displayAccount, nickname, avatar,
      friendCode, targetTextbook, bio, isBot,
      masteredCount, battlesCount, streakDays, lastActiveAt, now
    ]
  );

  const saved = db.get('SELECT * FROM lb_profiles WHERE account_id = ?', [accountId]);
  const profile = rowToProfile(saved);

  // Reconcile pending friend requests addressed to this platformAccount
  if (platformAccount) {
    db.run(
      `UPDATE lb_friend_requests
       SET to_account_id = ?, to_profile_json = ?, updated_at = ?
       WHERE LOWER(to_platform_account) = LOWER(?) AND status = 'pending'`,
      [accountId, JSON.stringify(profile), now, platformAccount]
    );
  }

  return jsonRes(200, { ok: true, profile });
}

async function handleUsersSearch(ctx, db, searchParams) {
  const q = String(searchParams.get('q') || '').trim();
  const exclude = String(searchParams.get('exclude') || '').trim();

  let rows = [];
  if (!q) {
    if (exclude) {
      rows = db.all(
        'SELECT * FROM lb_profiles WHERE account_id != ? ORDER BY last_active_at DESC LIMIT 20',
        [exclude]
      );
    } else {
      rows = db.all('SELECT * FROM lb_profiles ORDER BY last_active_at DESC LIMIT 20', []);
    }
  } else {
    const pattern = `%${escapeLike(q.toLowerCase())}%`;
    if (exclude) {
      rows = db.all(
        `SELECT * FROM lb_profiles
         WHERE account_id != ?
           AND (
             LOWER(platform_account) LIKE ? ESCAPE '\\'
             OR LOWER(display_account) LIKE ? ESCAPE '\\'
             OR LOWER(friend_code) LIKE ? ESCAPE '\\'
             OR LOWER(nickname) LIKE ? ESCAPE '\\'
             OR account_id = ?
           )
         ORDER BY last_active_at DESC
         LIMIT 20`,
        [exclude, pattern, pattern, pattern, pattern, q]
      );
    } else {
      rows = db.all(
        `SELECT * FROM lb_profiles
         WHERE LOWER(platform_account) LIKE ? ESCAPE '\\'
            OR LOWER(display_account) LIKE ? ESCAPE '\\'
            OR LOWER(friend_code) LIKE ? ESCAPE '\\'
            OR LOWER(nickname) LIKE ? ESCAPE '\\'
            OR account_id = ?
         ORDER BY last_active_at DESC
         LIMIT 20`,
        [pattern, pattern, pattern, pattern, q]
      );
    }
  }

  return jsonRes(200, { ok: true, users: rows.map(rowToProfile) });
}

async function handleFriendsGet(_ctx, db, searchParams) {
  const accountId = String(searchParams.get('accountId') || '').trim();
  if (!accountId) {
    return jsonRes(400, { ok: false, error: 'MISSING_ACCOUNT_ID' });
  }

  const meRow = db.get('SELECT platform_account FROM lb_profiles WHERE account_id = ?', [accountId]);
  const myPlatformAccount = String(meRow?.platform_account || '').trim();

  const fsRows = db.all(
    'SELECT * FROM lb_friendships WHERE account_a = ? OR account_b = ? ORDER BY created_at DESC LIMIT 200',
    [accountId, accountId]
  );

  const partnerIds = [];
  const seen = new Set();
  for (const fs of fsRows) {
    const pid = fs.account_a === accountId ? fs.account_b : fs.account_a;
    if (pid && pid !== accountId && !seen.has(pid)) {
      seen.add(pid);
      partnerIds.push(pid);
    }
  }

  const friends = [];
  if (partnerIds.length > 0) {
    const placeholders = partnerIds.map(() => '?').join(', ');
    const profRows = db.all(
      `SELECT * FROM lb_profiles WHERE account_id IN (${placeholders})`,
      partnerIds
    );
    const profMap = new Map(profRows.map(r => [r.account_id, rowToProfile(r)]));
    for (const pid of partnerIds) {
      if (profMap.has(pid)) {
        friends.push(profMap.get(pid));
      } else {
        // Fallback: try recovering snapshot from friend requests
        const reqRow = db.get(
          `SELECT from_account_id, from_profile_json, to_account_id, to_profile_json
           FROM lb_friend_requests
           WHERE from_account_id = ? OR to_account_id = ?
           ORDER BY updated_at DESC LIMIT 1`,
          [pid, pid]
        );
        if (reqRow) {
          const snap = reqRow.from_account_id === pid
            ? safeJsonParse(reqRow.from_profile_json, null)
            : safeJsonParse(reqRow.to_profile_json, null);
          if (snap && (snap.accountId || snap.account_id)) {
            friends.push(snap);
            continue;
          }
        }
        friends.push({
          accountId: pid,
          platformAccount: '',
          displayAccount: '',
          nickname: '学习好友',
          avatar: '⚔️',
          friendCode: '',
          targetTextbook: 'pep-senior',
          bio: '',
          isBot: pid.startsWith('bot_'),
          masteredCount: 0,
          battlesCount: 0,
          streakDays: 1,
          lastActiveAt: 0,
          updatedAt: 0
        });
      }
    }
  }

  let incomingRows;
  if (myPlatformAccount) {
    incomingRows = db.all(
      `SELECT * FROM lb_friend_requests
       WHERE to_account_id = ? OR (to_platform_account != '' AND LOWER(to_platform_account) = LOWER(?))
       ORDER BY updated_at DESC LIMIT 50`,
      [accountId, myPlatformAccount]
    );
  } else {
    incomingRows = db.all(
      'SELECT * FROM lb_friend_requests WHERE to_account_id = ? ORDER BY updated_at DESC LIMIT 50',
      [accountId]
    );
  }

  const outgoingRows = db.all(
    'SELECT * FROM lb_friend_requests WHERE from_account_id = ? ORDER BY updated_at DESC LIMIT 50',
    [accountId]
  );

  return jsonRes(200, {
    ok: true,
    friends,
    requests: {
      incoming: incomingRows.map(rowToFriendRequest),
      outgoing: outgoingRows.map(rowToFriendRequest)
    }
  });
}

async function handleFriendRequest(ctx, db) {
  const body = await readJsonBody(ctx);
  const reqObj = (body.request && typeof body.request === 'object') ? body.request : body;
  const directAccept = Boolean(body.directAccept);

  const fromAccountId = String(reqObj.fromAccountId || reqObj.from_account_id || '').trim();
  const toAccountId = String(reqObj.toAccountId || reqObj.to_account_id || '').trim();
  if (!fromAccountId || !toAccountId) {
    return jsonRes(400, { ok: false, error: 'MISSING_ACCOUNTS' });
  }
  if (fromAccountId === toAccountId) {
    return jsonRes(400, { ok: false, error: 'SELF_REQUEST' });
  }

  const now = Date.now();
  const id = String(reqObj.id || uid('freq')).trim().slice(0, 128);
  const fromProfile = reqObj.fromProfile || reqObj.from_profile || {};
  const toProfile = reqObj.toProfile || reqObj.to_profile || {};
  const toPlatformAccount = String(reqObj.toPlatformAccount || reqObj.to_platform_account || toProfile.platformAccount || '').trim().toLowerCase();
  const note = String(reqObj.note || '').trim().slice(0, 200);
  const createdAt = Number(reqObj.createdAt || reqObj.created_at) || now;
  const updatedAt = Number(reqObj.updatedAt || reqObj.updated_at) || now;

  // Ensure profiles exist if provided (non-destructive)
  upsertProfileSoft(db, fromProfile);
  upsertProfileSoft(db, toProfile);

  // Check if mutual pending request already exists
  const mutual = db.get(
    `SELECT * FROM lb_friend_requests
     WHERE from_account_id = ? AND to_account_id = ? AND status = 'pending'
     ORDER BY updated_at DESC LIMIT 1`,
    [toAccountId, fromAccountId]
  );

  const shouldAccept = directAccept || reqObj.status === 'accepted' || Boolean(mutual);
  const finalStatus = shouldAccept ? 'accepted' : String(reqObj.status || 'pending');

  db.run(
    `INSERT INTO lb_friend_requests (
      id, from_account_id, from_profile_json, to_account_id, to_platform_account,
      to_profile_json, status, note, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      from_profile_json = excluded.from_profile_json,
      to_account_id = excluded.to_account_id,
      to_platform_account = excluded.to_platform_account,
      to_profile_json = excluded.to_profile_json,
      status = excluded.status,
      note = excluded.note,
      updated_at = excluded.updated_at`,
    [
      id,
      fromAccountId,
      JSON.stringify(fromProfile),
      toAccountId,
      toPlatformAccount,
      JSON.stringify(toProfile),
      finalStatus,
      note,
      createdAt,
      Math.max(updatedAt, now)
    ]
  );

  if (mutual) {
    db.run(
      'UPDATE lb_friend_requests SET status = ?, updated_at = ? WHERE id = ?',
      ['accepted', now, mutual.id]
    );
  }

  if (shouldAccept) {
    const pairKey = makePairKey(fromAccountId, toAccountId);
    const [accountA, accountB] = fromAccountId < toAccountId
      ? [fromAccountId, toAccountId]
      : [toAccountId, fromAccountId];
    db.run(
      'INSERT OR IGNORE INTO lb_friendships (pair_key, account_a, account_b, created_at) VALUES (?, ?, ?, ?)',
      [pairKey, accountA, accountB, now]
    );
  }

  const saved = db.get('SELECT * FROM lb_friend_requests WHERE id = ?', [id]);
  return jsonRes(200, {
    ok: true,
    accepted: shouldAccept,
    request: rowToFriendRequest(saved)
  });
}

async function handleFriendRespond(ctx, db) {
  const body = await readJsonBody(ctx);
  const requestId = String(body.requestId || body.id || '').trim();
  const accept = Boolean(body.accept);
  const responderAccountId = String(body.accountId || '').trim();
  if (!requestId) {
    return jsonRes(400, { ok: false, error: 'MISSING_REQUEST_ID' });
  }

  const reqRow = db.get('SELECT * FROM lb_friend_requests WHERE id = ?', [requestId]);
  if (!reqRow) {
    return jsonRes(404, { ok: false, error: 'REQUEST_NOT_FOUND' });
  }

  const now = Date.now();
  const nextStatus = accept ? 'accepted' : 'rejected';
  db.run(
    'UPDATE lb_friend_requests SET status = ?, updated_at = ? WHERE id = ?',
    [nextStatus, now, requestId]
  );

  if (accept) {
    const targetId = responderAccountId || reqRow.to_account_id;
    const fromId = reqRow.from_account_id;
    if (fromId && targetId && fromId !== targetId) {
      const pairKey = makePairKey(fromId, targetId);
      const [accountA, accountB] = fromId < targetId ? [fromId, targetId] : [targetId, fromId];
      db.run(
        'INSERT OR IGNORE INTO lb_friendships (pair_key, account_a, account_b, created_at) VALUES (?, ?, ?, ?)',
        [pairKey, accountA, accountB, now]
      );
    }
  }

  const updated = db.get('SELECT * FROM lb_friend_requests WHERE id = ?', [requestId]);
  return jsonRes(200, {
    ok: true,
    status: nextStatus,
    request: rowToFriendRequest(updated)
  });
}

async function handleFriendRemove(ctx, db) {
  const body = await readJsonBody(ctx);
  const accountId = String(body.accountId || '').trim();
  const friendAccountId = String(body.friendAccountId || '').trim();
  if (!accountId || !friendAccountId) {
    return jsonRes(400, { ok: false, error: 'MISSING_ACCOUNTS' });
  }
  const pairKey = makePairKey(accountId, friendAccountId);
  db.run('DELETE FROM lb_friendships WHERE pair_key = ?', [pairKey]);
  return jsonRes(200, { ok: true });
}

async function handleTeamsGet(_ctx, db, searchParams) {
  const accountId = String(searchParams.get('accountId') || '').trim();
  const rows = db.all('SELECT * FROM lb_teams ORDER BY updated_at DESC LIMIT 100', []);
  let teams = rows.map(rowToTeam);
  if (accountId) {
    teams = teams.filter(
      t => t.ownerAccountId === accountId || (Array.isArray(t.members) && t.members.some(m => m && m.accountId === accountId))
    );
  }
  return jsonRes(200, { ok: true, teams });
}

async function handleTeamUpsert(ctx, db) {
  const body = await readJsonBody(ctx);
  const now = Date.now();
  const id = String(body.id || uid('team')).trim().slice(0, 128);
  const code = String(body.code || `TEAM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`).trim().toUpperCase().slice(0, 32);
  const name = String(body.name || '英语学习小队').trim().slice(0, 64) || '英语学习小队';
  const mode = ['raid', 'sprint', 'daily'].includes(body.mode) ? body.mode : 'raid';
  const textbookId = String(body.textbookId || body.textbook_id || 'pep-senior').trim().slice(0, 48);
  const textbookName = String(body.textbookName || body.textbook_name || '').trim().slice(0, 64);
  const unitId = String(body.unitId || body.unit_id || '').trim().slice(0, 48);
  const unitName = String(body.unitName || body.unit_name || '').trim().slice(0, 64);
  const dailyGoal = clampInt(body.dailyGoal ?? body.daily_goal, 4, 100, 6);
  const members = Array.isArray(body.members) ? body.members.slice(0, 8) : [];
  const messages = Array.isArray(body.messages) ? body.messages.slice(-80) : [];
  const weakWords = Array.isArray(body.weakWords || body.weak_words) ? (body.weakWords || body.weak_words).slice(0, 40) : [];
  const raidState = body.raidState !== undefined ? body.raidState : (body.raid_state ?? null);
  const ownerAccountId = String(body.ownerAccountId || body.owner_account_id || members[0]?.accountId || '').trim().slice(0, 128);
  const createdAt = Number(body.createdAt ?? body.created_at) || now;
  const updatedAt = Number(body.updatedAt ?? body.updated_at) || now;

  db.run(
    `INSERT INTO lb_teams (
      id, code, name, mode, textbook_id, textbook_name, unit_id, unit_name,
      daily_goal, owner_account_id, members_json, messages_json, weak_words_json,
      raid_state_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      code = excluded.code,
      name = excluded.name,
      mode = excluded.mode,
      textbook_id = excluded.textbook_id,
      textbook_name = excluded.textbook_name,
      unit_id = excluded.unit_id,
      unit_name = excluded.unit_name,
      daily_goal = excluded.daily_goal,
      owner_account_id = excluded.owner_account_id,
      members_json = excluded.members_json,
      messages_json = excluded.messages_json,
      weak_words_json = excluded.weak_words_json,
      raid_state_json = COALESCE(excluded.raid_state_json, lb_teams.raid_state_json),
      updated_at = excluded.updated_at`,
    [
      id, code, name, mode, textbookId, textbookName, unitId, unitName,
      dailyGoal, ownerAccountId, JSON.stringify(members), JSON.stringify(messages),
      JSON.stringify(weakWords), raidState ? JSON.stringify(raidState) : null,
      createdAt, updatedAt
    ]
  );

  const saved = db.get('SELECT * FROM lb_teams WHERE id = ?', [id]);
  return jsonRes(200, { ok: true, team: rowToTeam(saved) });
}

async function handleTeamJoin(ctx, db) {
  const body = await readJsonBody(ctx);
  const code = String(body.code || '').trim().toUpperCase();
  if (!code) {
    return jsonRes(400, { ok: false, error: 'MISSING_CODE' });
  }
  const row = db.get('SELECT * FROM lb_teams WHERE UPPER(code) = ? LIMIT 1', [code]);
  if (!row) {
    return jsonRes(404, { ok: false, error: 'TEAM_NOT_FOUND' });
  }

  const team = rowToTeam(row);
  if (body.lookupOnly) {
    return jsonRes(200, { ok: true, team });
  }

  const incomingMember = body.member || body.profile || (body.accountId ? {
    accountId: body.accountId,
    nickname: body.nickname || '学友',
    avatar: body.avatar || '⚔️',
    role: 'member',
    isBot: false,
    ready: false
  } : null);

  if (incomingMember && incomingMember.accountId) {
    const alreadyIn = team.members.some(m => m && m.accountId === incomingMember.accountId);
    if (!alreadyIn) {
      if (team.members.length >= 4) {
        return jsonRes(409, { ok: false, error: 'TEAM_FULL', team });
      }
      team.members.push({
        accountId: String(incomingMember.accountId),
        platformAccount: String(incomingMember.platformAccount || ''),
        displayAccount: String(incomingMember.displayAccount || ''),
        nickname: String(incomingMember.nickname || '学友').slice(0, 32),
        avatar: String(incomingMember.avatar || '⚔️').slice(0, 16),
        role: 'member',
        isBot: Boolean(incomingMember.isBot),
        ready: Boolean(incomingMember.ready),
        joinedAt: Date.now()
      });
      team.updatedAt = Date.now();
      db.run(
        'UPDATE lb_teams SET members_json = ?, updated_at = ? WHERE id = ?',
        [JSON.stringify(team.members), team.updatedAt, team.id]
      );
    }
  }

  return jsonRes(200, { ok: true, team });
}

async function handleTeamLeave(ctx, db, teamId) {
  const body = await readJsonBody(ctx);
  const accountId = String(body.accountId || '').trim();
  const row = db.get('SELECT * FROM lb_teams WHERE id = ?', [teamId]);
  if (!row) {
    return jsonRes(200, { ok: true, deleted: false });
  }

  const team = rowToTeam(row);
  const remaining = accountId
    ? team.members.filter(m => m && m.accountId !== accountId)
    : team.members;
  const remainingHumans = remaining.filter(m => m && !m.isBot);

  if (remainingHumans.length === 0) {
    db.run('DELETE FROM lb_teams WHERE id = ?', [teamId]);
    db.run('DELETE FROM lb_raid_events WHERE team_id = ?', [teamId]);
    return jsonRes(200, { ok: true, deleted: true });
  }

  let nextOwner = team.ownerAccountId;
  if (nextOwner === accountId) {
    remainingHumans[0].role = 'leader';
    nextOwner = remainingHumans[0].accountId;
  }
  const now = Date.now();
  db.run(
    'UPDATE lb_teams SET owner_account_id = ?, members_json = ?, updated_at = ? WHERE id = ?',
    [nextOwner, JSON.stringify(remaining), now, teamId]
  );

  const updated = db.get('SELECT * FROM lb_teams WHERE id = ?', [teamId]);
  return jsonRes(200, { ok: true, deleted: false, team: rowToTeam(updated) });
}

async function handleTeamRaidGet(_ctx, db, teamId, searchParams) {
  const since = Math.max(0, Number(searchParams.get('since')) || 0);
  const evRows = db.all(
    `SELECT * FROM lb_raid_events
     WHERE team_id = ? AND created_at > ?
     ORDER BY created_at ASC
     LIMIT 60`,
    [teamId, since]
  );

  const events = evRows.map(r => {
    const parsed = safeJsonParse(r.action_json, {});
    return {
      ...parsed,
      id: r.id,
      teamId: r.team_id,
      raidId: r.raid_id,
      accountId: r.account_id,
      createdAt: Number(r.created_at) || 0
    };
  });

  const teamRow = db.get('SELECT raid_state_json FROM lb_teams WHERE id = ?', [teamId]);
  const raid = teamRow?.raid_state_json ? safeJsonParse(teamRow.raid_state_json, null) : null;

  return jsonRes(200, { ok: true, events, raid });
}

async function handleTeamRaidAction(ctx, db, teamId) {
  const body = await readJsonBody(ctx);
  const rawAction = (body.action && typeof body.action === 'object') ? body.action : body;
  const raid = (body.raid && typeof body.raid === 'object') ? body.raid : null;

  const now = Date.now();
  const id = String(rawAction.id || uid('raid')).trim().slice(0, 128);
  const raidId = String(rawAction.raidId || rawAction.raid_id || raid?.id || 'live').trim().slice(0, 128);
  const accountId = String(rawAction.accountId || rawAction.account_id || '').trim().slice(0, 128);
  const createdAt = Number(rawAction.createdAt || rawAction.created_at) || now;

  const action = {
    ...rawAction,
    id,
    teamId,
    raidId,
    accountId,
    createdAt
  };

  db.run(
    `INSERT OR IGNORE INTO lb_raid_events (id, team_id, raid_id, account_id, action_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, teamId, raidId, accountId, JSON.stringify(action), createdAt]
  );

  if (raid) {
    db.run(
      'UPDATE lb_teams SET raid_state_json = ?, updated_at = ? WHERE id = ?',
      [JSON.stringify(raid), now, teamId]
    );
  }

  // Lazy cleanup of raid events older than 24 hours
  db.run('DELETE FROM lb_raid_events WHERE created_at < ?', [now - RAID_EVENT_TTL_MS]);

  return jsonRes(200, { ok: true, action, raid });
}

async function handleLeaderboardGet(_ctx, db, searchParams) {
  const limit = clampInt(searchParams.get('limit'), 1, 200, 60);
  const textbookId = String(searchParams.get('textbookId') || '').trim();

  let rows;
  if (textbookId && textbookId !== 'all') {
    rows = db.all(
      `SELECT * FROM lb_leaderboard
       WHERE textbook_id = ?
       ORDER BY score DESC, mastery_avg DESC, created_at DESC
       LIMIT ?`,
      [textbookId, limit]
    );
  } else {
    rows = db.all(
      `SELECT * FROM lb_leaderboard
       ORDER BY score DESC, mastery_avg DESC, created_at DESC
       LIMIT ?`,
      [limit]
    );
  }

  return jsonRes(200, { ok: true, items: rows.map(rowToLeaderboardItem) });
}

async function handleLeaderboardPost(ctx, db) {
  const body = await readJsonBody(ctx);
  const now = Date.now();
  const id = String(body.id || uid('lb')).trim().slice(0, 128);
  const accountId = String(body.account_id ?? body.accountId ?? '').trim().slice(0, 128);
  const platformAccount = String(body.platform_account ?? body.platformAccount ?? '').trim().toLowerCase().slice(0, 128);
  const displayAccount = String(body.display_account ?? body.displayAccount ?? (platformAccount ? maskPlatformAccount(platformAccount) : '')).trim().slice(0, 128);
  const nickname = String(body.nickname || '匿名词匠').trim().slice(0, 32) || '匿名词匠';
  const avatar = String(body.avatar || '⚔️').trim().slice(0, 16) || '⚔️';
  const teamId = String(body.team_id ?? body.teamId ?? '').trim().slice(0, 128);
  const teamName = String(body.team_name ?? body.teamName ?? '').trim().slice(0, 64);
  const textbookId = String(body.textbook_id ?? body.textbookId ?? 'custom').trim().slice(0, 48) || 'custom';
  const textbookName = String(body.textbook_name ?? body.textbookName ?? '精选词单').trim().slice(0, 64) || '精选词单';
  const unitName = String(body.unit_name ?? body.unitName ?? '').trim().slice(0, 64);
  const mode = String(body.mode || 'focus').trim().slice(0, 32);
  const grade = String(body.grade || 'A').trim().slice(0, 16);
  const score = clampInt(body.score, 0, 10_000_000, 0);
  const masteryAvg = clampInt(body.mastery_avg ?? body.masteryAvg, 0, 100, 0);
  const accuracy = clampInt(body.accuracy, 0, 100, 0);
  const rawGr = body.grammar_rate ?? body.grammarRate;
  const grammarRate = (rawGr === null || rawGr === undefined || rawGr === '' || Number.isNaN(Number(rawGr)))
    ? null
    : clampInt(rawGr, 0, 100, 0);
  const maxCombo = clampInt(body.max_combo ?? body.maxCombo, 0, 100_000, 0);
  const wordsForged = clampInt(body.words_forged ?? body.wordsForged, 0, 100_000, 0);
  const durationSec = clampInt(body.duration_sec ?? body.durationSec, 1, 86_400, 60);
  const createdAt = Number(body.created_at ?? body.createdAt) || now;

  db.run(
    `INSERT OR REPLACE INTO lb_leaderboard (
      id, account_id, platform_account, display_account, nickname, avatar,
      team_id, team_name, textbook_id, textbook_name, unit_name,
      mode, grade, score, mastery_avg, accuracy, grammar_rate,
      max_combo, words_forged, duration_sec, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, accountId, platformAccount, displayAccount, nickname, avatar,
      teamId, teamName, textbookId, textbookName, unitName,
      mode, grade, score, masteryAvg, accuracy, grammarRate,
      maxCombo, wordsForged, durationSec, createdAt
    ]
  );

  const saved = db.get('SELECT * FROM lb_leaderboard WHERE id = ?', [id]);
  return jsonRes(200, { ok: true, item: rowToLeaderboardItem(saved) });
}

async function handleDecksGet(_ctx, db, searchParams) {
  const limit = clampInt(searchParams.get('limit'), 1, 100, 50);
  const rows = db.all('SELECT * FROM lb_decks ORDER BY created_at DESC LIMIT ?', [limit]);
  return jsonRes(200, { ok: true, decks: rows.map(rowToDeck) });
}

async function handleDecksPost(ctx, db) {
  const body = await readJsonBody(ctx);
  const now = Date.now();
  const id = String(body.id || uid('deck')).trim().slice(0, 128);
  const title = String(body.title || '自定义武器词单').trim().slice(0, 64) || '自定义武器词单';
  const author = String(body.author || '自定义词匠').trim().slice(0, 32) || '自定义词匠';
  const authorAccountId = String(body.authorAccountId ?? body.author_account_id ?? '').trim().slice(0, 128);
  const playCount = clampInt(body.playCount ?? body.play_count, 1, 10_000_000, 1);
  const rawWords = Array.isArray(body.words) ? body.words : [];
  const words = rawWords
    .slice(0, 500)
    .map(w => ({
      word: String(w?.word || '').trim().toLowerCase().slice(0, 64),
      zh: String(w?.zh || '').trim().slice(0, 120)
    }))
    .filter(w => w.word);
  const createdAt = Number(body.createdAt ?? body.created_at) || now;

  db.run(
    `INSERT OR REPLACE INTO lb_decks (
      id, title, author, author_account_id, play_count, words_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, title, author, authorAccountId, playCount, JSON.stringify(words), createdAt]
  );

  const saved = db.get('SELECT * FROM lb_decks WHERE id = ?', [id]);
  return jsonRes(200, { ok: true, deck: rowToDeck(saved) });
}

// ==================== DAILY CHALLENGE HELPERS & ROUTES ====================

function normalizeDailyTextbookId(raw) {
  const clean = String(raw || '').trim();
  return DAILY_TEXTBOOK_SET.has(clean) ? clean : 'pep-senior';
}

function getShanghaiDateKey(nowMs = Date.now()) {
  const ts = Number(nowMs);
  const safeTs = Number.isFinite(ts) ? ts : Date.now();
  const d = new Date(safeTs + SHANGHAI_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getNextShanghaiMidnightMs(nowMs = Date.now()) {
  const ts = Number(nowMs);
  const safeTs = Number.isFinite(ts) ? ts : Date.now();
  const d = new Date(safeTs + SHANGHAI_OFFSET_MS);
  const nextMidnightUtc = Date.UTC(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate() + 1,
    0, 0, 0, 0
  );
  return nextMidnightUtc - SHANGHAI_OFFSET_MS;
}

function getMsSinceShanghaiMidnight(nowMs = Date.now()) {
  const ts = Number(nowMs);
  const safeTs = Number.isFinite(ts) ? ts : Date.now();
  const d = new Date(safeTs + SHANGHAI_OFFSET_MS);
  return (
    ((d.getUTCHours() * 60 + d.getUTCMinutes()) * 60 + d.getUTCSeconds()) * 1000 +
    d.getUTCMilliseconds()
  );
}

function isValidDateKey(str) {
  const s = String(str || '').trim();
  const match = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const day = Number(match[3]);
  if (m < 1 || m > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, day));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === day
  );
}

function getRecentShanghaiDateKeys(days = 7, nowMs = Date.now()) {
  const count = clampInt(days, 1, 90, 7);
  const ts = Number(nowMs);
  const safeTs = Number.isFinite(ts) ? ts : Date.now();
  const out = [];
  for (let i = 0; i < count; i++) {
    out.push(getShanghaiDateKey(safeTs - i * DAY_MS));
  }
  return out;
}

function buildDailySeed(dateKey, textbookId) {
  return `lb-daily-v1:${dateKey}:${textbookId}`;
}

function resolveDailyParticipant(ctx, db, rawAccountId) {
  const cleanAccountId = String(rawAccountId || '').trim().slice(0, 128);
  const cookies = getCookies(ctx);
  const rawSession = cookies[SESSION_COOKIE_NAME];
  if (rawSession) {
    const secret = getHmacSecret(db);
    const verified = verifySessionToken(secret, rawSession);
    if (verified.valid && verified.user?.sub) {
      return {
        participantKey: `user:${verified.user.sub}`,
        userSub: verified.user.sub,
        accountId: cleanAccountId,
        displayName: verified.user.displayName || ''
      };
    }
  }
  if (cleanAccountId) {
    return {
      participantKey: `guest:${cleanAccountId}`,
      userSub: '',
      accountId: cleanAccountId,
      displayName: ''
    };
  }
  return {
    participantKey: '',
    userSub: '',
    accountId: '',
    displayName: ''
  };
}

function isBetterDailyEntry(next, prev) {
  if (!prev) return true;
  if (next.score !== prev.score) return next.score > prev.score;
  if (next.avgMastery !== prev.avgMastery) return next.avgMastery > prev.avgMastery;
  if (next.accuracy !== prev.accuracy) return next.accuracy > prev.accuracy;
  if (next.durationSec !== prev.durationSec) return next.durationSec < prev.durationSec;
  return false;
}

function rowToDailyEntry(row, { rank = null, myParticipantKey = '' } = {}) {
  if (!row) return null;
  const item = {
    id: row.id,
    dateKey: row.date_key,
    textbookId: row.textbook_id,
    participantKey: row.participant_key,
    isMe: Boolean(myParticipantKey && row.participant_key === myParticipantKey),
    nickname: row.nickname,
    avatar: row.avatar || '⚔️',
    displayAccount: row.display_account || '',
    seed: row.seed || buildDailySeed(row.date_key, row.textbook_id),
    wordsSig: row.words_sig || '',
    wordsSignature: row.words_sig || '',
    grade: row.grade || 'A',
    score: Number(row.score) || 0,
    avgMastery: Number(row.avg_mastery) || 0,
    accuracy: Number(row.accuracy) || 0,
    grammarRate: row.grammar_rate === null || row.grammar_rate === undefined ? null : Number(row.grammar_rate),
    maxCombo: Number(row.max_combo) || 0,
    wordsForged: Number(row.words_forged) || 0,
    durationSec: Number(row.duration_sec) || 60,
    attempts: Math.max(1, Number(row.attempts) || 1),
    completedAt: Number(row.completed_at) || 0,
    updatedAt: Number(row.updated_at) || 0
  };
  if (rank !== null) {
    item.rank = rank;
  }
  return item;
}

function computeDailyRankStats(db, dateKey, textbookId, entryRow) {
  const totalRow = db.get(
    'SELECT COUNT(*) AS c FROM lb_daily_entries WHERE date_key = ? AND textbook_id = ?',
    [dateKey, textbookId]
  );
  const totalEntries = Number(totalRow?.c) || 0;
  if (!entryRow || totalEntries === 0) {
    return { rank: null, totalEntries, beatPercent: null };
  }

  const score = Number(entryRow.score) || 0;
  const avgMastery = Number(entryRow.avg_mastery) || 0;
  const accuracy = Number(entryRow.accuracy) || 0;
  const durationSec = Number(entryRow.duration_sec) || 60;
  const completedAt = Number(entryRow.completed_at) || 0;
  const entryId = String(entryRow.id || '');

  const betterRow = db.get(
    `SELECT COUNT(*) AS c
     FROM lb_daily_entries
     WHERE date_key = ? AND textbook_id = ?
       AND (
         score > ?
         OR (score = ? AND avg_mastery > ?)
         OR (score = ? AND avg_mastery = ? AND accuracy > ?)
         OR (score = ? AND avg_mastery = ? AND accuracy = ? AND duration_sec < ?)
         OR (score = ? AND avg_mastery = ? AND accuracy = ? AND duration_sec = ? AND completed_at < ?)
         OR (score = ? AND avg_mastery = ? AND accuracy = ? AND duration_sec = ? AND completed_at = ? AND id < ?)
       )`,
    [
      dateKey, textbookId,
      score,
      score, avgMastery,
      score, avgMastery, accuracy,
      score, avgMastery, accuracy, durationSec,
      score, avgMastery, accuracy, durationSec, completedAt,
      score, avgMastery, accuracy, durationSec, completedAt, entryId
    ]
  );

  const rank = (Number(betterRow?.c) || 0) + 1;
  const beatPercent = totalEntries <= 1
    ? 100
    : Math.max(0, Math.min(100, Math.round(((totalEntries - rank) / (totalEntries - 1)) * 100)));

  return { rank, totalEntries, beatPercent };
}

function resolveDailyQueryDate(rawDate, nowMs) {
  const todayKey = getShanghaiDateKey(nowMs);
  const candidate = String(rawDate || '').trim();
  if (candidate && isValidDateKey(candidate)) {
    const recent7 = getRecentShanghaiDateKeys(7, nowMs);
    if (recent7.includes(candidate)) {
      return { dateKey: candidate, todayKey };
    }
  }
  return { dateKey: todayKey, todayKey };
}

async function handleDailyToday(ctx, db, searchParams) {
  const now = Date.now();
  const textbookId = normalizeDailyTextbookId(searchParams.get('textbookId'));
  const { dateKey, todayKey } = resolveDailyQueryDate(searchParams.get('date'), now);
  const seed = buildDailySeed(dateKey, textbookId);
  const participant = resolveDailyParticipant(ctx, db, searchParams.get('accountId'));

  const topRows = db.all(
    `SELECT * FROM lb_daily_entries
     WHERE date_key = ? AND textbook_id = ?
     ORDER BY score DESC, avg_mastery DESC, accuracy DESC, duration_sec ASC, completed_at ASC, id ASC
     LIMIT 5`,
    [dateKey, textbookId]
  );

  let myRow = null;
  if (participant.participantKey) {
    const myId = `${dateKey}:${textbookId}:${participant.participantKey}`;
    myRow = db.get('SELECT * FROM lb_daily_entries WHERE id = ?', [myId]);
  }

  const { rank: myRank, totalEntries, beatPercent } = computeDailyRankStats(db, dateKey, textbookId, myRow);
  const myBest = myRow
    ? rowToDailyEntry(myRow, { rank: myRank, myParticipantKey: participant.participantKey })
    : null;
  const topEntries = topRows.map((row, idx) =>
    rowToDailyEntry(row, { rank: idx + 1, myParticipantKey: participant.participantKey })
  );

  return jsonRes(200, {
    ok: true,
    dateKey,
    todayKey,
    isToday: dateKey === todayKey,
    textbookId,
    seed,
    specVersion: DAILY_SPEC_VERSION,
    mode: DAILY_MODE,
    wordCount: DAILY_WORD_COUNT,
    difficulty: DAILY_DIFFICULTY,
    resetAtMs: getNextShanghaiMidnightMs(now),
    participantCount: totalEntries,
    totalEntries,
    myBest,
    myRank,
    beatPercent,
    topEntries
  });
}

async function handleDailySubmit(ctx, db) {
  const body = await readJsonBody(ctx);
  const now = Date.now();
  const todayKey = getShanghaiDateKey(now);
  const yesterdayKey = getShanghaiDateKey(now - DAY_MS);

  const rawDateKey = String(body.dateKey ?? body.date_key ?? body.date ?? '').trim();
  let dateKey = todayKey;
  if (rawDateKey) {
    if (!isValidDateKey(rawDateKey)) {
      return jsonRes(400, { ok: false, error: 'DAILY_DATE_EXPIRED', todayKey });
    }
    if (rawDateKey === todayKey) {
      dateKey = todayKey;
    } else if (
      rawDateKey === yesterdayKey &&
      getMsSinceShanghaiMidnight(now) <= DAILY_GRACE_AFTER_MIDNIGHT_MS
    ) {
      dateKey = yesterdayKey;
    } else {
      return jsonRes(400, { ok: false, error: 'DAILY_DATE_EXPIRED', todayKey });
    }
  }

  const textbookId = normalizeDailyTextbookId(body.textbookId ?? body.textbook_id);
  const participant = resolveDailyParticipant(ctx, db, body.accountId ?? body.account_id);
  if (!participant.participantKey) {
    return jsonRes(400, { ok: false, error: 'MISSING_PARTICIPANT' });
  }

  const seed = buildDailySeed(dateKey, textbookId);
  const wordsSig = String(body.wordsSignature ?? body.wordsSig ?? body.words_sig ?? '').trim().slice(0, 64);
  const score = clampInt(body.score, 0, 200_000, 0);
  const avgMastery = clampInt(body.avgMastery ?? body.masteryAvg ?? body.avg_mastery, 0, 100, 0);
  const accuracy = clampInt(body.accuracy, 0, 100, 0);
  const rawGr = body.grammarRate ?? body.grammar_rate;
  const grammarRate = (rawGr === null || rawGr === undefined || rawGr === '' || Number.isNaN(Number(rawGr)))
    ? null
    : clampInt(rawGr, 0, 100, 0);
  const maxCombo = clampInt(body.maxCombo ?? body.max_combo, 0, 1000, 0);
  const wordsForged = clampInt(body.wordsForged ?? body.words_forged, 0, 20, 0);
  const durationSec = clampInt(body.durationSec ?? body.duration_sec, 3, 3600, 60);
  const rawGrade = String(body.grade || 'A').trim().toUpperCase();
  const grade = DAILY_GRADES.has(rawGrade) ? rawGrade : 'A';
  const nickname = String(body.nickname || participant.displayName || '词锋学友').trim().slice(0, 32) || '词锋学友';
  const avatar = String(body.avatar || '⚔️').trim().slice(0, 16) || '⚔️';
  const displayAccount = String(body.displayAccount ?? body.display_account ?? '').trim().slice(0, 128);

  const id = `${dateKey}:${textbookId}:${participant.participantKey}`;
  const prev = db.get('SELECT * FROM lb_daily_entries WHERE id = ?', [id]);

  let isNewBest = false;
  if (!prev) {
    isNewBest = true;
    db.run(
      `INSERT INTO lb_daily_entries (
        id, date_key, textbook_id, participant_key, user_sub, account_id,
        display_account, nickname, avatar, seed, words_sig, grade,
        score, avg_mastery, accuracy, grammar_rate, max_combo,
        words_forged, duration_sec, attempts, completed_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id, dateKey, textbookId, participant.participantKey, participant.userSub, participant.accountId,
        displayAccount, nickname, avatar, seed, wordsSig, grade,
        score, avgMastery, accuracy, grammarRate, maxCombo,
        wordsForged, durationSec, 1, now, now
      ]
    );
  } else {
    const nextAttempts = Math.max(1, Number(prev.attempts) || 1) + 1;
    const prevComparable = {
      score: Number(prev.score) || 0,
      avgMastery: Number(prev.avg_mastery) || 0,
      accuracy: Number(prev.accuracy) || 0,
      durationSec: Number(prev.duration_sec) || 60
    };
    const nextComparable = { score, avgMastery, accuracy, durationSec };

    if (isBetterDailyEntry(nextComparable, prevComparable)) {
      isNewBest = true;
      db.run(
        `UPDATE lb_daily_entries
         SET user_sub = CASE WHEN ? != '' THEN ? ELSE user_sub END,
             account_id = CASE WHEN ? != '' THEN ? ELSE account_id END,
             display_account = CASE WHEN ? != '' THEN ? ELSE display_account END,
             nickname = ?,
             avatar = ?,
             seed = ?,
             words_sig = CASE WHEN ? != '' THEN ? ELSE words_sig END,
             grade = ?,
             score = ?,
             avg_mastery = ?,
             accuracy = ?,
             grammar_rate = ?,
             max_combo = ?,
             words_forged = ?,
             duration_sec = ?,
             attempts = ?,
             completed_at = ?,
             updated_at = ?
         WHERE id = ?`,
        [
          participant.userSub, participant.userSub,
          participant.accountId, participant.accountId,
          displayAccount, displayAccount,
          nickname, avatar, seed,
          wordsSig, wordsSig,
          grade, score, avgMastery, accuracy, grammarRate, maxCombo,
          wordsForged, durationSec, nextAttempts, now, now,
          id
        ]
      );
    } else {
      isNewBest = false;
      db.run(
        'UPDATE lb_daily_entries SET attempts = ?, updated_at = ? WHERE id = ?',
        [nextAttempts, now, id]
      );
    }
  }

  const saved = db.get('SELECT * FROM lb_daily_entries WHERE id = ?', [id]);
  const { rank, totalEntries, beatPercent } = computeDailyRankStats(db, dateKey, textbookId, saved);

  return jsonRes(200, {
    ok: true,
    isNewBest,
    entry: rowToDailyEntry(saved, { rank, myParticipantKey: participant.participantKey }),
    rank,
    totalEntries,
    beatPercent
  });
}

async function handleDailyLeaderboard(ctx, db, searchParams) {
  const now = Date.now();
  const textbookId = normalizeDailyTextbookId(searchParams.get('textbookId'));
  const { dateKey, todayKey } = resolveDailyQueryDate(searchParams.get('date'), now);
  const limit = clampInt(searchParams.get('limit'), 1, 200, 50);
  const seed = buildDailySeed(dateKey, textbookId);
  const participant = resolveDailyParticipant(ctx, db, searchParams.get('accountId'));

  const rows = db.all(
    `SELECT * FROM lb_daily_entries
     WHERE date_key = ? AND textbook_id = ?
     ORDER BY score DESC, avg_mastery DESC, accuracy DESC, duration_sec ASC, completed_at ASC, id ASC
     LIMIT ?`,
    [dateKey, textbookId, limit]
  );

  let myRow = null;
  if (participant.participantKey) {
    const myId = `${dateKey}:${textbookId}:${participant.participantKey}`;
    myRow = db.get('SELECT * FROM lb_daily_entries WHERE id = ?', [myId]);
  }

  const { rank: myRank, totalEntries, beatPercent } = computeDailyRankStats(db, dateKey, textbookId, myRow);
  const myBest = myRow
    ? rowToDailyEntry(myRow, { rank: myRank, myParticipantKey: participant.participantKey })
    : null;
  const items = rows.map((row, idx) =>
    rowToDailyEntry(row, { rank: idx + 1, myParticipantKey: participant.participantKey })
  );

  return jsonRes(200, {
    ok: true,
    dateKey,
    todayKey,
    isToday: dateKey === todayKey,
    textbookId,
    seed,
    totalEntries,
    items,
    myBest,
    myRank,
    beatPercent
  });
}

async function handleDailyHistory(ctx, db, searchParams) {
  const now = Date.now();
  const todayKey = getShanghaiDateKey(now);
  const days = clampInt(searchParams.get('days'), 1, 90, 14);
  const participant = resolveDailyParticipant(ctx, db, searchParams.get('accountId'));

  if (!participant.participantKey) {
    return jsonRes(200, {
      ok: true,
      todayKey,
      days,
      items: []
    });
  }

  const recentKeys = getRecentShanghaiDateKeys(days, now);
  const minDateKey = recentKeys[recentKeys.length - 1] || todayKey;

  const rows = db.all(
    `SELECT * FROM lb_daily_entries
     WHERE participant_key = ? AND date_key >= ?
     ORDER BY date_key DESC, score DESC
     LIMIT 200`,
    [participant.participantKey, minDateKey]
  );

  return jsonRes(200, {
    ok: true,
    todayKey,
    days,
    items: rows.map(row => rowToDailyEntry(row, { myParticipantKey: participant.participantKey }))
  });
}

// ==================== RADIO AUDIO STORAGE & STREAMING ====================

const AUDIO_TRACK_ID_RE = /^[a-z0-9-]{2,80}$/;
const audioBufferCache = new Map();

function getCachedAudio(trackId) {
  if (!audioBufferCache.has(trackId)) return null;
  const entry = audioBufferCache.get(trackId);
  audioBufferCache.delete(trackId);
  audioBufferCache.set(trackId, entry);
  return entry;
}

function setCachedAudio(trackId, entry) {
  if (audioBufferCache.has(trackId)) audioBufferCache.delete(trackId);
  audioBufferCache.set(trackId, entry);
  while (audioBufferCache.size > MAX_AUDIO_CACHE_ITEMS) {
    const oldest = audioBufferCache.keys().next().value;
    audioBufferCache.delete(oldest);
  }
}

function parseByteRange(rangeHeader, total) {
  if (!rangeHeader || typeof rangeHeader !== 'string') return null;
  const m = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!m) return null;
  let start;
  let end;
  if (m[1] === '' && m[2] !== '') {
    const suffix = Number(m[2]);
    if (!Number.isFinite(suffix) || suffix <= 0) return { invalid: true };
    start = Math.max(0, total - suffix);
    end = total - 1;
  } else if (m[1] === '' && m[2] === '') {
    return { invalid: true };
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? total - 1 : Number(m[2]);
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total || end < start) {
    return { invalid: true };
  }
  return { start, end: Math.min(end, total - 1) };
}

function makeBinaryRes(status, headers, buf) {
  return { status, headers, body: buf };
}

function tokensEqual(a, b) {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function handleAudioRoutes(ctx, db, method, pathname) {
  // POST /api/audio/upload (strictly gated by AUDIO_UPLOAD_TOKEN; sealed when unset)
  if (method === 'POST' && pathname === '/api/audio/upload') {
    const expected = String(ctx?.env?.AUDIO_UPLOAD_TOKEN || '').trim();
    const provided = String(getHeader(ctx, 'x-audio-upload-token') || '').trim();
    if (!expected || !provided || !tokensEqual(provided, expected)) {
      return jsonRes(403, { ok: false, error: 'AUDIO_UPLOAD_FORBIDDEN' });
    }

    const body = await readJsonBody(ctx, MAX_AUDIO_UPLOAD_BODY_BYTES);
    const trackId = String(body?.trackId || '').trim();
    const dataB64 = String(body?.dataB64 || '').trim();
    const rawSha256 = String(body?.sha256 || '').trim().toLowerCase();
    const mime = String(body?.mime || 'audio/mpeg').trim().slice(0, 64) || 'audio/mpeg';

    if (!AUDIO_TRACK_ID_RE.test(trackId) || !dataB64) {
      return jsonRes(400, { ok: false, error: 'INVALID_AUDIO_PAYLOAD' });
    }

    const buf = Buffer.from(dataB64, 'base64');
    if (!buf.length || buf.length > MAX_AUDIO_BYTES) {
      return jsonRes(413, { ok: false, error: 'AUDIO_PAYLOAD_OUT_OF_BOUNDS' });
    }

    const actualSha256 = crypto.createHash('sha256').update(buf).digest('hex');
    if (rawSha256) {
      if (!/^[a-f0-9]{64}$/.test(rawSha256) || rawSha256 !== actualSha256) {
        return jsonRes(400, { ok: false, error: 'SHA256_MISMATCH' });
      }
    }

    const now = Date.now();
    await db.run(
      `INSERT INTO lb_radio_audio (track_id, mime, size_bytes, sha256, data_b64, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(track_id) DO UPDATE SET
         mime = excluded.mime,
         size_bytes = excluded.size_bytes,
         sha256 = excluded.sha256,
         data_b64 = excluded.data_b64,
         updated_at = excluded.updated_at`,
      [trackId, mime, buf.length, actualSha256, dataB64, now]
    );
    audioBufferCache.delete(trackId);
    return jsonRes(201, { ok: true, trackId, sizeBytes: buf.length });
  }

  // GET / HEAD /api/audio/:trackId(.mp3)
  if ((method === 'GET' || method === 'HEAD') && pathname.startsWith('/api/audio/')) {
    const rawId = pathname.slice('/api/audio/'.length).replace(/\.mp3$/i, '');
    if (!AUDIO_TRACK_ID_RE.test(rawId)) {
      return jsonRes(400, { ok: false, error: 'INVALID_AUDIO_TRACK_ID' });
    }

    let entry = getCachedAudio(rawId);
    if (!entry) {
      const row = await db.get(
        'SELECT mime, size_bytes, sha256, data_b64 FROM lb_radio_audio WHERE track_id = ?',
        [rawId]
      );
      if (!row || !row.data_b64) {
        return jsonRes(404, { ok: false, error: 'AUDIO_NOT_FOUND' });
      }
      const buf = Buffer.from(String(row.data_b64), 'base64');
      entry = {
        buf,
        mime: String(row.mime || 'audio/mpeg'),
        etag: row.sha256 ? `"${String(row.sha256).slice(0, 16)}"` : `"${rawId}-${buf.length}"`
      };
      setCachedAudio(rawId, entry);
    }

    const total = entry.buf.length;
    const baseHeaders = {
      'content-type': entry.mime,
      'accept-ranges': 'bytes',
      'cache-control': 'public, max-age=31536000, immutable',
      etag: entry.etag
    };

    const inm = getHeader(ctx, 'if-none-match');
    if (inm && inm.trim() === entry.etag) {
      return makeBinaryRes(304, baseHeaders, Buffer.alloc(0));
    }

    const rangeHeader = getHeader(ctx, 'range');
    if (rangeHeader) {
      const parsed = parseByteRange(rangeHeader, total);
      if (parsed && parsed.invalid) {
        return makeBinaryRes(
          416,
          { ...baseHeaders, 'content-range': `bytes */${total}` },
          Buffer.alloc(0)
        );
      }
      if (parsed) {
        const chunk = entry.buf.subarray(parsed.start, parsed.end + 1);
        return makeBinaryRes(
          206,
          {
            ...baseHeaders,
            'content-range': `bytes ${parsed.start}-${parsed.end}/${total}`,
            'content-length': String(chunk.length)
          },
          method === 'HEAD' ? Buffer.alloc(0) : chunk
        );
      }
    }

    return makeBinaryRes(
      200,
      { ...baseHeaders, 'content-length': String(total) },
      method === 'HEAD' ? Buffer.alloc(0) : entry.buf
    );
  }

  return null;
}

// ==================== MAIN DISPATCHER ====================

export default async function handler(ctx) {
  try {
    const db = ctx?.db;
    ensureSchema(db);

    const method = getMethod(ctx);
    const { pathname, searchParams } = getUrlParts(ctx);

    // 1. Health & Stats
    if (method === 'GET' && pathname === '/api/health') {
      return await handleHealth(ctx, db);
    }
    if (method === 'GET' && pathname === '/api/stats/overview') {
      return await handleStatsOverview(ctx, db);
    }

    // 2. Auth Session & Logout
    if (method === 'POST' && pathname === '/api/auth/session') {
      return await handleAuthSessionCreate(ctx, db);
    }
    if (method === 'GET' && pathname === '/api/auth/session') {
      return await handleAuthSessionGet(ctx, db);
    }
    if (method === 'POST' && pathname === '/api/auth/logout') {
      return await handleAuthLogout(ctx);
    }

    // 3. Private Progress Sync
    if (method === 'GET' && pathname === '/api/progress/snapshot') {
      return await handleProgressGet(ctx, db);
    }
    if (method === 'POST' && pathname === '/api/progress/snapshot') {
      return await handleProgressPost(ctx, db);
    }

    // 4. Social Routes
    if (method === 'POST' && pathname === '/api/auth/bind') {
      return await handleAuthBind(ctx, db);
    }
    if (method === 'GET' && pathname === '/api/users/search') {
      return await handleUsersSearch(ctx, db, searchParams);
    }
    if (method === 'GET' && pathname === '/api/friends') {
      return await handleFriendsGet(ctx, db, searchParams);
    }
    if (method === 'POST' && pathname === '/api/friends/request') {
      return await handleFriendRequest(ctx, db);
    }
    if (method === 'POST' && pathname === '/api/friends/respond') {
      return await handleFriendRespond(ctx, db);
    }
    if (method === 'POST' && pathname === '/api/friends/remove') {
      return await handleFriendRemove(ctx, db);
    }
    if (method === 'GET' && pathname === '/api/teams') {
      return await handleTeamsGet(ctx, db, searchParams);
    }
    if (method === 'POST' && pathname === '/api/teams') {
      return await handleTeamUpsert(ctx, db);
    }
    if (method === 'POST' && pathname === '/api/teams/join') {
      return await handleTeamJoin(ctx, db);
    }

    // Dynamic team routes: /api/teams/:id/leave, /api/teams/:id/raid, /api/teams/:id/raid/action
    const teamLeaveMatch = pathname.match(/^\/api\/teams\/([^/]+)\/leave$/);
    if (method === 'POST' && teamLeaveMatch) {
      return await handleTeamLeave(ctx, db, safeDecodeParam(teamLeaveMatch[1]));
    }
    const teamRaidMatch = pathname.match(/^\/api\/teams\/([^/]+)\/raid$/);
    if (method === 'GET' && teamRaidMatch) {
      return await handleTeamRaidGet(ctx, db, safeDecodeParam(teamRaidMatch[1]), searchParams);
    }
    const teamRaidActionMatch = pathname.match(/^\/api\/teams\/([^/]+)\/raid\/action$/);
    if (method === 'POST' && teamRaidActionMatch) {
      return await handleTeamRaidAction(ctx, db, safeDecodeParam(teamRaidActionMatch[1]));
    }

    // Leaderboard & Decks
    if (method === 'GET' && pathname === '/api/leaderboard') {
      return await handleLeaderboardGet(ctx, db, searchParams);
    }
    if (method === 'POST' && pathname === '/api/leaderboard') {
      return await handleLeaderboardPost(ctx, db);
    }
    if (method === 'GET' && pathname === '/api/decks') {
      return await handleDecksGet(ctx, db, searchParams);
    }
    if (method === 'POST' && pathname === '/api/decks') {
      return await handleDecksPost(ctx, db);
    }

    // 5. Daily Challenge Routes
    if (method === 'GET' && pathname === '/api/daily/today') {
      return await handleDailyToday(ctx, db, searchParams);
    }
    if (method === 'POST' && pathname === '/api/daily/submit') {
      return await handleDailySubmit(ctx, db);
    }
    if (method === 'GET' && pathname === '/api/daily/leaderboard') {
      return await handleDailyLeaderboard(ctx, db, searchParams);
    }
    if (method === 'GET' && pathname === '/api/daily/history') {
      return await handleDailyHistory(ctx, db, searchParams);
    }

    // 6. Radio Audio Storage & Streaming Routes
    if (pathname === '/api/audio/upload' || pathname.startsWith('/api/audio/')) {
      const audioRes = await handleAudioRoutes(ctx, db, method, pathname);
      if (audioRes) return audioRes;
    }

    return jsonRes(404, { ok: false, error: 'NOT_FOUND' });
  } catch (err) {
    if (err instanceof HttpError) {
      return jsonRes(err.status, { ok: false, error: err.code, ...err.extra });
    }
    console.error('[lexiblade-api] unhandled error:', err?.message || err);
    return jsonRes(500, { ok: false, error: 'INTERNAL_ERROR' });
  }
}
