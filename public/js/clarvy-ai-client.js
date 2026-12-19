/**
 * LexiBlade Phase 1A — 从简 Clarvy 站内 AI 核心底座（纯浏览器原生 ESM）
 * - 严格 visitor_only_quota & PKCE S256 轻授权（绝不包含任何站长 API Key 或兜底 Key）
 * - 模型档位管理与防思考模型 1024 截断的流式客户端（兼容 SSE 与非流式 JSON、空输出自动兜底）
 * - 会话 Token 账本、免后端埋点与归因链接
 * - P0-1 错词微故事/助记 与 P0-2 课文/主题造词单 Prompt 构造器 + 强健解析器
 */

export const SITE_SLUG = 'lexiblade';

const OAUTH_TOKEN_ENDPOINT = `https://claudeai.chat/api/sites/oauth/token?slug=${encodeURIComponent(SITE_SLUG)}`;
const AI_CHAT_ENDPOINT = '/__oc_site_ai/v1/chat/completions';
const EVENT_ENDPOINT = '/__oc_event';

const KEY_SSO_STATE = 'oc_sso_state';
const KEY_SSO_VERIFIER = 'oc_sso_verifier';
const KEY_VISITOR_TOKEN = 'oc_visitor_tok';
const KEY_VISITOR_USER = 'oc_visitor_user';
const KEY_OAUTH_RETURN = 'lexiblade_oauth_return_v1';
const KEY_SELECTED_MODEL = 'lexiblade_ai_model_v1';
const KEY_SESSION_USAGE = 'lexiblade_ai_usage_v1';

const AUTH_CHANGED_EVENT = 'lexiblade:clarvy-auth-changed';
const RETURN_SNAPSHOT_TTL_MS = 15 * 60 * 1000;
const MIN_MAX_TOKENS = 2500;
const MAX_MAX_TOKENS = 8192;
const DEFAULT_MAX_TOKENS = 3072;
const LENGTH_RETRY_MAX_TOKENS = 6144;
const VALID_WORD_RE = /^[a-zA-Z][a-zA-Z\s\-']{0,32}$/;

export const CLARVY_MODEL_PRESETS = Object.freeze([
  Object.freeze({
    key: 'auto',
    id: '',
    label: '平台自动调度（默认）',
    shortLabel: '自动调度',
    tier: 'auto',
    rate: '自适应',
    desc: '由从简网关自动选择当前最快可用模型'
  }),
  Object.freeze({
    key: 'gpt-6-luna',
    id: 'gpt-6-luna',
    label: 'GPT-6 Luna · 极速省费',
    shortLabel: 'Luna 0.2x',
    tier: 'fast',
    rate: '0.2x',
    desc: '超高性价比，适合错词助记与词单提取'
  }),
  Object.freeze({
    key: 'deepseek-v4-flash',
    id: 'deepseek-v4-flash',
    label: 'DeepSeek V4.1 Flash · 中文快讲',
    shortLabel: 'DS-V4 0.5x',
    tier: 'fast',
    rate: '0.5x',
    desc: '中文词根拆解与双语微故事自然流畅'
  }),
  Object.freeze({
    key: 'gpt-6.2-sol',
    id: 'gpt-6.2-sol',
    label: 'GPT-6.2 Sol · 均衡精讲',
    shortLabel: 'Sol 0.5x',
    tier: 'balanced',
    rate: '0.5x',
    desc: '英文地道例句与近义词辨析精准'
  }),
  Object.freeze({
    key: 'antigravity-gemini-4-hydrogen',
    id: 'antigravity-gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen · 深度解析',
    shortLabel: 'G4-H 1.4x',
    tier: 'deep',
    rate: '1.4x',
    desc: '深度错因归因与高质语境故事'
  }),
  Object.freeze({
    key: 'antigravity-gemini-4-carbon',
    id: 'antigravity-gemini-4-carbon',
    label: 'Gemini 4 Carbon · 旗舰精研',
    shortLabel: 'G4-C 1.8x',
    tier: 'deep',
    rate: '1.8x',
    desc: '高阶学术/雅思托福语境精研'
  })
]);

const PRESET_BY_KEY = new Map(CLARVY_MODEL_PRESETS.map((preset) => [preset.key, preset]));

/* ============================================================================
 * Storage / Environment Safe Helpers
 * ============================================================================ */

function getStorage(kind) {
  try {
    const store = globalThis?.[kind];
    if (store && typeof store.getItem === 'function' && typeof store.setItem === 'function') {
      return store;
    }
  } catch {
    // Ignore restricted storage environments
  }
  return null;
}

function safeGetItem(kind, key) {
  const store = getStorage(kind);
  if (!store) return null;
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(kind, key, value) {
  const store = getStorage(kind);
  if (!store) return false;
  try {
    store.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}

function safeRemoveItem(kind, key) {
  const store = getStorage(kind);
  if (!store) return false;
  try {
    store.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function getLocationObj() {
  return globalThis?.window?.location || globalThis?.location || null;
}

function getHistoryObj() {
  return globalThis?.window?.history || globalThis?.history || null;
}

function getCryptoObj() {
  const c = globalThis?.crypto || globalThis?.window?.crypto || null;
  if (!c || typeof c.getRandomValues !== 'function') {
    throw createClarvyError('CRYPTO_UNAVAILABLE', '当前浏览器不支持 Web Crypto 安全授权');
  }
  return c;
}

function dispatchAuthChanged(detail) {
  const win = globalThis?.window;
  if (!win || typeof win.dispatchEvent !== 'function') return;
  try {
    const EventCtor = win.CustomEvent || globalThis.CustomEvent;
    if (typeof EventCtor === 'function') {
      win.dispatchEvent(new EventCtor(AUTH_CHANGED_EVENT, { detail }));
    } else {
      win.dispatchEvent({ type: AUTH_CHANGED_EVENT, detail });
    }
  } catch {
    // Ignore event dispatch issues in non-DOM test harnesses
  }
}

function createClarvyError(code, message, extra = {}) {
  const err = new Error(message || code);
  err.name = 'ClarvyAiError';
  err.code = code;
  Object.assign(err, extra);
  return err;
}

/* ============================================================================
 * PKCE S256 & OAuth Light Auth (visitor_only_quota)
 * ============================================================================ */

function base64UrlEncode(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = globalThis.btoa(binary);
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function generateState(cryptoObj) {
  if (typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID();
  }
  const bytes = new Uint8Array(16);
  cryptoObj.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function generatePkcePair() {
  const cryptoObj = getCryptoObj();
  const verifierBytes = new Uint8Array(32);
  cryptoObj.getRandomValues(verifierBytes);
  const verifier = base64UrlEncode(verifierBytes);

  if (!cryptoObj.subtle || typeof cryptoObj.subtle.digest !== 'function') {
    throw createClarvyError('CRYPTO_UNAVAILABLE', '当前页面环境缺少 SubtleCrypto，无法完成 PKCE S256 授权');
  }
  const digest = await cryptoObj.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = base64UrlEncode(new Uint8Array(digest));
  const state = generateState(cryptoObj);
  return { verifier, challenge, state };
}

function buildCleanedUrl(href) {
  const url = new URL(href || 'https://lexiblade.congjianai.com/');
  url.searchParams.delete('code');
  url.searchParams.delete('state');
  return url;
}

function replaceUrlCleaningOAuthParams(loc) {
  const hist = getHistoryObj();
  if (!loc || !hist || typeof hist.replaceState !== 'function') return;
  try {
    const cleaned = buildCleanedUrl(loc.href);
    cleaned.searchParams.delete('error');
    cleaned.searchParams.delete('error_description');
    const relative = `${cleaned.pathname}${cleaned.search}${cleaned.hash}`;
    hist.replaceState(null, '', relative);
  } catch {
    // Ignore history errors
  }
}

function normalizeUserProfile(rawData) {
  const source =
    rawData && typeof rawData === 'object'
      ? rawData.user && typeof rawData.user === 'object'
        ? rawData.user
        : rawData.profile && typeof rawData.profile === 'object'
          ? rawData.profile
          : rawData
      : {};

  const sub = String(source.sub || source.id || source.userId || source.user_id || '').trim();
  const displayName = String(
    source.displayName ||
      source.display_name ||
      source.name ||
      source.nickname ||
      source.username ||
      sub ||
      'Clarvy 用户'
  ).trim();

  return {
    ...source,
    sub: sub || displayName,
    displayName
  };
}

function consumeReturnSnapshot() {
  const raw = safeGetItem('sessionStorage', KEY_OAUTH_RETURN);
  safeRemoveItem('sessionStorage', KEY_OAUTH_RETURN);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const savedAt = Number(parsed.savedAt);
    if (!Number.isFinite(savedAt)) return null;
    const ageMs = Date.now() - savedAt;
    if (ageMs > RETURN_SNAPSHOT_TTL_MS || ageMs < -60_000) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function loginWithClarvy(returnSnapshot = null) {
  const { verifier, challenge, state } = await generatePkcePair();

  safeSetItem('sessionStorage', KEY_SSO_STATE, state);
  safeSetItem('sessionStorage', KEY_SSO_VERIFIER, verifier);

  if (returnSnapshot !== null && returnSnapshot !== undefined) {
    const snapshotPayload =
      typeof returnSnapshot === 'object'
        ? { ...returnSnapshot, savedAt: Date.now() }
        : { value: returnSnapshot, savedAt: Date.now() };
    safeSetItem('sessionStorage', KEY_OAUTH_RETURN, JSON.stringify(snapshotPayload));
  } else {
    safeRemoveItem('sessionStorage', KEY_OAUTH_RETURN);
  }

  const loc = getLocationObj();
  const redirectUrl = buildCleanedUrl(loc?.href || 'https://lexiblade.congjianai.com/').toString();
  const loginUrl =
    `/__oc_site_auth/login?redirect=${encodeURIComponent(redirectUrl)}` +
    `&state=${encodeURIComponent(state)}` +
    `&code_challenge=${encodeURIComponent(challenge)}` +
    `&code_challenge_method=S256` +
    `&scope=${encodeURIComponent('profile ai')}`;

  const slot =
    (returnSnapshot && typeof returnSnapshot === 'object'
      ? returnSnapshot.pendingAiTask?.tab || returnSnapshot.view
      : '') || 'auth';
  trackClarvyEvent('ai_oauth_start', slot);

  if (loc) {
    if (typeof loc.assign === 'function') {
      loc.assign(loginUrl);
    } else {
      loc.href = loginUrl;
    }
  }
  return loginUrl;
}

export async function handleOAuthCallbackOnBoot(options = {}) {
  const loc = getLocationObj();
  if (!loc) {
    return { exchanged: false, user: null, returnSnapshot: null, error: null };
  }

  let params;
  try {
    params = new URLSearchParams(loc.search || new URL(loc.href).search);
  } catch {
    return { exchanged: false, user: null, returnSnapshot: null, error: null };
  }

  const code = params.get('code');
  if (!code) {
    const oauthError = params.get('error');
    if (oauthError) {
      replaceUrlCleaningOAuthParams(loc);
      return {
        exchanged: false,
        user: null,
        returnSnapshot: null,
        error: params.get('error_description') || oauthError
      };
    }
    return { exchanged: false, user: null, returnSnapshot: null, error: null };
  }

  const incomingState = params.get('state');
  const expectedState = safeGetItem('sessionStorage', KEY_SSO_STATE);
  const codeVerifier = safeGetItem('sessionStorage', KEY_SSO_VERIFIER);

  // Security: clear one-time PKCE state/verifier immediately before checking
  safeRemoveItem('sessionStorage', KEY_SSO_STATE);
  safeRemoveItem('sessionStorage', KEY_SSO_VERIFIER);

  if (!expectedState || !incomingState || incomingState !== expectedState || !codeVerifier) {
    replaceUrlCleaningOAuthParams(loc);
    return {
      exchanged: false,
      user: null,
      returnSnapshot: null,
      error: '授权状态校验失败，请重试'
    };
  }

  const fetcher = options.fetchImpl || globalThis.fetch;
  if (typeof fetcher !== 'function') {
    replaceUrlCleaningOAuthParams(loc);
    return {
      exchanged: false,
      user: null,
      returnSnapshot: null,
      error: '当前环境缺少网络请求能力，无法完成授权'
    };
  }

  try {
    const response = await fetcher(OAUTH_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, code_verifier: codeVerifier })
    });

    const data = await response.json().catch(() => ({}));
    replaceUrlCleaningOAuthParams(loc);

    const token = String(data?.access_token || data?.token || '').trim();
    if (!response.ok || !token) {
      return {
        exchanged: false,
        user: null,
        returnSnapshot: null,
        error: data?.error_description || data?.error || data?.message || '授权令牌交换失败，请重试'
      };
    }

    const user = normalizeUserProfile(data);
    const serializedUser = JSON.stringify(user);
    safeSetItem('sessionStorage', KEY_VISITOR_TOKEN, token);
    safeSetItem('sessionStorage', KEY_VISITOR_USER, serializedUser);
    safeSetItem('localStorage', KEY_VISITOR_TOKEN, token);
    safeSetItem('localStorage', KEY_VISITOR_USER, serializedUser);

    const returnSnapshot = consumeReturnSnapshot();
    dispatchAuthChanged({ connected: true, user });
    trackClarvyEvent(
      'ai_oauth_success',
      returnSnapshot?.pendingAiTask?.tab || returnSnapshot?.view || 'auth'
    );

    return {
      exchanged: true,
      user,
      returnSnapshot,
      error: null
    };
  } catch (err) {
    replaceUrlCleaningOAuthParams(loc);
    return {
      exchanged: false,
      user: null,
      returnSnapshot: null,
      error: err?.message || '授权网络请求异常，请重试'
    };
  }
}

export function getAuthState() {
  const sessionToken = String(safeGetItem('sessionStorage', KEY_VISITOR_TOKEN) || '').trim();
  const localToken = sessionToken ? '' : String(safeGetItem('localStorage', KEY_VISITOR_TOKEN) || '').trim();
  const token = sessionToken || localToken;
  if (!token) {
    return { connected: false, token: '', user: null };
  }
  if (!sessionToken && localToken) {
    safeSetItem('sessionStorage', KEY_VISITOR_TOKEN, localToken);
  }

  let user = null;
  const sessionRawUser = safeGetItem('sessionStorage', KEY_VISITOR_USER);
  const localRawUser = sessionRawUser ? null : safeGetItem('localStorage', KEY_VISITOR_USER);
  const rawUser = sessionRawUser || localRawUser;
  if (!sessionRawUser && localRawUser) {
    safeSetItem('sessionStorage', KEY_VISITOR_USER, localRawUser);
  }
  if (rawUser) {
    try {
      const parsed = JSON.parse(rawUser);
      if (parsed && typeof parsed === 'object') {
        user = normalizeUserProfile(parsed);
      }
    } catch {
      user = null;
    }
  }
  return {
    connected: true,
    token,
    user: user || { sub: 'clarvy_user', displayName: 'Clarvy 用户' }
  };
}

export function getAuthHeaders() {
  const auth = getAuthState();
  if (!auth.connected || !auth.token) {
    return {};
  }
  const headers = {
    Authorization: `Bearer ${auth.token}`
  };
  const sub = String(auth.user?.sub || '').trim();
  if (sub) {
    headers['X-Clarvy-Sub'] = sub;
  }
  return headers;
}

export function logoutClarvyAuth() {
  safeRemoveItem('sessionStorage', KEY_VISITOR_TOKEN);
  safeRemoveItem('sessionStorage', KEY_VISITOR_USER);
  safeRemoveItem('localStorage', KEY_VISITOR_TOKEN);
  safeRemoveItem('localStorage', KEY_VISITOR_USER);
  safeRemoveItem('sessionStorage', KEY_SSO_STATE);
  safeRemoveItem('sessionStorage', KEY_SSO_VERIFIER);
  safeRemoveItem('sessionStorage', KEY_OAUTH_RETURN);
  dispatchAuthChanged({ connected: false, user: null });
}

/* ============================================================================
 * Model Preset Selection
 * ============================================================================ */

export function getModelPreset(key) {
  if (typeof key === 'string' && PRESET_BY_KEY.has(key)) {
    return PRESET_BY_KEY.get(key);
  }
  return CLARVY_MODEL_PRESETS[0];
}

export function getSelectedModelKey() {
  const saved = safeGetItem('localStorage', KEY_SELECTED_MODEL);
  if (saved && PRESET_BY_KEY.has(saved)) {
    return saved;
  }
  return 'auto';
}

export function setSelectedModelKey(key) {
  const validKey = typeof key === 'string' && PRESET_BY_KEY.has(key) ? key : 'auto';
  safeSetItem('localStorage', KEY_SELECTED_MODEL, validKey);
  return validKey;
}

/* ============================================================================
 * Token Estimation & Session Usage Ledger
 * ============================================================================ */

export function estimateTokens(input) {
  if (input === null || input === undefined) return 0;
  if (Array.isArray(input)) {
    let total = 0;
    for (const msg of input) {
      if (typeof msg === 'string') {
        total += estimateTokens(msg);
      } else if (msg && typeof msg === 'object') {
        const body =
          typeof msg.content === 'string'
            ? msg.content
            : Array.isArray(msg.content)
              ? msg.content.map((p) => (typeof p === 'string' ? p : p?.text || '')).join('\n')
              : '';
        total += estimateTokens(body) + 4;
      }
    }
    return total;
  }
  const str = String(input);
  if (!str.trim()) return 0;
  const cjkMatches = str.match(/[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\uff00-\uffef]/g);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const nonCjkCount = Math.max(0, str.length - cjkCount);
  return Math.max(1, Math.ceil(cjkCount * 1.15 + nonCjkCount / 3.8));
}

function createEmptyUsage() {
  return {
    calls: 0,
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    estimated: false,
    updatedAt: 0
  };
}

export function getSessionUsage() {
  const raw = safeGetItem('sessionStorage', KEY_SESSION_USAGE);
  if (!raw) return createEmptyUsage();
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createEmptyUsage();
    return {
      calls: Math.max(0, Number(parsed.calls) || 0),
      promptTokens: Math.max(0, Number(parsed.promptTokens) || 0),
      completionTokens: Math.max(0, Number(parsed.completionTokens) || 0),
      totalTokens: Math.max(0, Number(parsed.totalTokens) || 0),
      estimated: Boolean(parsed.estimated),
      updatedAt: Number(parsed.updatedAt) || 0
    };
  } catch {
    return createEmptyUsage();
  }
}

export function resetSessionUsage() {
  safeRemoveItem('sessionStorage', KEY_SESSION_USAGE);
  return createEmptyUsage();
}

function recordSessionUsage({ promptTokens, completionTokens, totalTokens, estimated }) {
  const prev = getSessionUsage();
  const next = {
    calls: prev.calls + 1,
    promptTokens: prev.promptTokens + Math.max(0, Math.round(promptTokens)),
    completionTokens: prev.completionTokens + Math.max(0, Math.round(completionTokens)),
    totalTokens: prev.totalTokens + Math.max(0, Math.round(totalTokens)),
    estimated: Boolean(prev.estimated || estimated),
    updatedAt: Date.now()
  };
  safeSetItem('sessionStorage', KEY_SESSION_USAGE, JSON.stringify(next));
  return next;
}

/* ============================================================================
 * Streaming Chat Client (Anti-1024-Truncation + SSE / JSON Compatible)
 * ============================================================================ */

function normalizeFinishReason(reason) {
  if (!reason) return '';
  const lower = String(reason).trim().toLowerCase();
  if (lower === 'max_tokens' || lower === 'max_output_tokens') return 'length';
  return lower;
}

function isLengthTruncatedReason(reason) {
  const norm = normalizeFinishReason(reason);
  return norm === 'length' || norm === 'max_tokens';
}

function extractReasoningText(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object') {
          return item.text || item.summary || item.content || item.thinking || '';
        }
        return '';
      })
      .filter(Boolean)
      .join('');
  }
  if (typeof value === 'object') {
    return String(value.text || value.summary || value.content || value.thinking || '');
  }
  return '';
}

function extractDeltaParts(payload) {
  let contentDelta = '';
  let reasoningDelta = '';
  let finishReason = '';
  let usage = null;
  let model = '';

  if (!payload || typeof payload !== 'object') {
    return { contentDelta, reasoningDelta, finishReason, usage, model };
  }

  if (typeof payload.model === 'string') {
    model = payload.model;
  }

  if (payload.usage && typeof payload.usage === 'object') {
    usage = payload.usage;
  } else if (payload.usageMetadata && typeof payload.usageMetadata === 'object') {
    usage = payload.usageMetadata;
  }

  const choice = Array.isArray(payload.choices) ? payload.choices[0] : null;
  if (choice && typeof choice === 'object') {
    if (choice.finish_reason || choice.finishReason) {
      finishReason = normalizeFinishReason(choice.finish_reason || choice.finishReason);
    }
    const container = choice.delta || choice.message || {};

    if (typeof container.content === 'string') {
      contentDelta += container.content;
    } else if (Array.isArray(container.content)) {
      for (const part of container.content) {
        if (typeof part === 'string') {
          contentDelta += part;
        } else if (part && typeof part === 'object') {
          const isThought =
            part.thought === true ||
            part.type === 'thinking' ||
            part.type === 'reasoning' ||
            part.type === 'thought';
          if (isThought) {
            reasoningDelta += String(part.text || part.thinking || part.content || '');
          } else if (typeof part.text === 'string') {
            contentDelta += part.text;
          }
        }
      }
    } else if (typeof choice.text === 'string') {
      contentDelta += choice.text;
    }

    if (container.reasoning_content !== undefined) {
      reasoningDelta += extractReasoningText(container.reasoning_content);
    }
    if (container.reasoning !== undefined) {
      reasoningDelta += extractReasoningText(container.reasoning);
    }
    if (container.reasoning_details !== undefined) {
      reasoningDelta += extractReasoningText(container.reasoning_details);
    }
    if (container.thinking !== undefined) {
      reasoningDelta += extractReasoningText(container.thinking);
    }
  }

  // Gemini native candidates[].content.parts compatibility
  const candidate = Array.isArray(payload.candidates) ? payload.candidates[0] : null;
  if (candidate && typeof candidate === 'object') {
    if (candidate.finishReason || candidate.finish_reason) {
      finishReason = normalizeFinishReason(candidate.finishReason || candidate.finish_reason);
    }
    const parts = candidate.content?.parts || candidate.delta?.parts;
    if (Array.isArray(parts)) {
      for (const part of parts) {
        if (!part || typeof part !== 'object') continue;
        if (part.thought === true) {
          reasoningDelta += String(part.text || '');
        } else if (typeof part.text === 'string') {
          contentDelta += part.text;
        }
      }
    }
  }

  // Direct Gemini-style top-level parts fallback
  if (!choice && !candidate && Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      if (!part || typeof part !== 'object') continue;
      if (part.thought === true) {
        reasoningDelta += String(part.text || '');
      } else if (typeof part.text === 'string') {
        contentDelta += part.text;
      }
    }
  }

  return { contentDelta, reasoningDelta, finishReason, usage, model };
}

function classifyEmbeddedError(errObj, presetId) {
  const message =
    typeof errObj === 'string'
      ? errObj
      : String(errObj?.message || errObj?.error || errObj?.code || 'AI 服务返回错误');
  const status = Number(errObj?.status || errObj?.statusCode || 0);
  const errCode = String(errObj?.code || errObj?.type || '').toLowerCase();
  const lowerMsg = message.toLowerCase();

  if (status === 401 || errCode.includes('unauth') || lowerMsg.includes('unauthorized') || lowerMsg.includes('invalid token')) {
    logoutClarvyAuth();
    return createClarvyError('AUTH_EXPIRED', '从简授权已过期，请重新一键授权', { status: 401 });
  }
  if (
    presetId &&
    (status === 400 ||
      status === 404 ||
      status === 422 ||
      errCode.includes('model') ||
      lowerMsg.includes('model_not_found') ||
      lowerMsg.includes('model not found') ||
      lowerMsg.includes('unsupported model'))
  ) {
    return createClarvyError('MODEL_UNAVAILABLE', message || '当前所选模型暂不可用', {
      status: status || 400,
      model: presetId,
      canFallbackAuto: true
    });
  }
  return createClarvyError('API_ERROR', message, { status: status || 200 });
}

function normalizeUsageObject(rawUsage, messages, content, reasoning) {
  if (rawUsage && typeof rawUsage === 'object') {
    const prompt = Number(rawUsage.prompt_tokens ?? rawUsage.input_tokens ?? rawUsage.promptTokenCount);
    const completion = Number(
      rawUsage.completion_tokens ?? rawUsage.output_tokens ?? rawUsage.candidatesTokenCount
    );
    const total = Number(rawUsage.total_tokens ?? rawUsage.totalTokenCount);
    const hasPrompt = Number.isFinite(prompt) && prompt >= 0;
    const hasCompletion = Number.isFinite(completion) && completion >= 0;
    const hasTotal = Number.isFinite(total) && total > 0;

    if (hasTotal || (hasPrompt && hasCompletion)) {
      const promptTokens = hasPrompt ? Math.round(prompt) : Math.max(0, Math.round(total - (hasCompletion ? completion : 0)));
      const completionTokens = hasCompletion
        ? Math.round(completion)
        : Math.max(0, Math.round(total - promptTokens));
      const totalTokens = hasTotal ? Math.round(total) : promptTokens + completionTokens;
      return {
        promptTokens,
        completionTokens,
        totalTokens,
        estimated: false
      };
    }
  }

  const promptTokens = estimateTokens(messages);
  const completionTokens = estimateTokens(content) + estimateTokens(reasoning);
  return {
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
    estimated: true
  };
}

async function readErrorBodyMessage(response) {
  try {
    const text = await response.text();
    if (!text) return '';
    try {
      const parsed = JSON.parse(text);
      return String(
        parsed?.error?.message ||
          parsed?.error_description ||
          (typeof parsed?.error === 'string' ? parsed.error : '') ||
          parsed?.message ||
          ''
      ).trim();
    } catch {
      return text.slice(0, 200).trim();
    }
  } catch {
    return '';
  }
}

async function performChatRequest({
  payload,
  token,
  presetId,
  signal,
  onDelta,
  onReasoningDelta,
  fetcher,
  accContent,
  accReasoning
}) {
  if (signal?.aborted) {
    throw createClarvyError('ABORTED', '已取消生成');
  }

  let response;
  try {
    response = await fetcher(AI_CHAT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: payload.stream ? 'text/event-stream, application/json' : 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload),
      signal
    });
  } catch (err) {
    if (err?.name === 'AbortError' || signal?.aborted) {
      throw createClarvyError('ABORTED', '已取消生成');
    }
    throw createClarvyError('NETWORK_ERROR', err?.message || '网络连接异常，请检查网络后重试');
  }

  if (response.status === 401) {
    logoutClarvyAuth();
    throw createClarvyError('AUTH_EXPIRED', '从简授权已过期，请重新一键授权', { status: 401 });
  }

  if (!response.ok) {
    const detailMsg = await readErrorBodyMessage(response);
    if ((response.status === 400 || response.status === 404 || response.status === 422) && presetId) {
      throw createClarvyError(
        'MODEL_UNAVAILABLE',
        detailMsg || `所选模型 ${presetId} 暂不可用，请切换其他档位或平台自动调度`,
        {
          status: response.status,
          model: presetId,
          canFallbackAuto: true
        }
      );
    }
    if (response.status === 429) {
      throw createClarvyError('RATE_LIMITED', detailMsg || '请求过于频繁或额度暂满，请稍后重试', {
        status: 429
      });
    }
    if (response.status === 402 || response.status === 403) {
      throw createClarvyError('QUOTA_EXCEEDED', detailMsg || '从简账号额度不足或权限受限', {
        status: response.status
      });
    }
    throw createClarvyError('API_ERROR', detailMsg || `AI 接口请求失败 (HTTP ${response.status})`, {
      status: response.status
    });
  }

  let content = accContent || '';
  let reasoning = accReasoning || '';
  let finishReason = '';
  let usage = null;
  let actualModel = '';

  const contentType = String(
    typeof response.headers?.get === 'function'
      ? response.headers.get('content-type') || ''
      : response.headers?.['content-type'] || response.headers?.['Content-Type'] || ''
  ).toLowerCase();
  const isJsonResponse =
    contentType.includes('application/json') || !payload.stream || !response.body || typeof response.body.getReader !== 'function';

  const applyParsedPayload = (parsed) => {
    if (!parsed || typeof parsed !== 'object') return;
    if (parsed.error) {
      throw classifyEmbeddedError(parsed.error, presetId);
    }
    const parts = extractDeltaParts(parsed);
    if (parts.model) actualModel = parts.model;
    if (parts.usage) usage = parts.usage;
    if (parts.finishReason) finishReason = parts.finishReason;
    if (parts.reasoningDelta) {
      reasoning += parts.reasoningDelta;
      onReasoningDelta?.(parts.reasoningDelta, reasoning);
    }
    if (parts.contentDelta) {
      content += parts.contentDelta;
      onDelta?.(parts.contentDelta, content);
    }
  };

  if (isJsonResponse) {
    const rawText = await response.text();
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw createClarvyError('API_ERROR', 'AI 返回了无法解析的 JSON 响应');
    }
    applyParsedPayload(parsed);
    return { content, reasoning, finishReason, usage, model: actualModel };
  }

  // SSE streaming reader with cross-chunk line buffering
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let sawSseDataLine = false;
  let rawFallbackText = '';
  let doneSignal = false;

  const processLine = (rawLine) => {
    const line = rawLine.replace(/\r$/, '');
    if (!line || line.startsWith(':')) return;
    if (line.startsWith('data:')) {
      sawSseDataLine = true;
      const dataStr = line.slice(5).trim();
      if (!dataStr) return;
      if (dataStr === '[DONE]') {
        doneSignal = true;
        return;
      }
      let parsed;
      try {
        parsed = JSON.parse(dataStr);
      } catch {
        return;
      }
      applyParsedPayload(parsed);
    }
  };

  try {
    while (!doneSignal) {
      if (signal?.aborted) {
        try {
          await reader.cancel();
        } catch {
          // Ignore cancel errors
        }
        throw createClarvyError('ABORTED', '已取消生成');
      }
      const { value, done } = await reader.read();
      if (done) break;
      const chunkText = decoder.decode(value, { stream: true });
      if (!sawSseDataLine && rawFallbackText.length < 65536) {
        rawFallbackText += chunkText;
      }
      buffer += chunkText;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        processLine(line);
        if (doneSignal) break;
      }
    }

    const tail = decoder.decode();
    if (tail) {
      if (!sawSseDataLine && rawFallbackText.length < 65536) {
        rawFallbackText += tail;
      }
      buffer += tail;
    }
    if (buffer && !doneSignal) {
      for (const line of buffer.split('\n')) {
        processLine(line);
        if (doneSignal) break;
      }
    }
  } catch (err) {
    if (err?.name === 'AbortError' || signal?.aborted) {
      throw createClarvyError('ABORTED', '已取消生成');
    }
    throw err;
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Ignore release errors
    }
  }

  // Fallback: server sent JSON without application/json content-type
  if (!sawSseDataLine && rawFallbackText.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(rawFallbackText.trim());
      applyParsedPayload(parsed);
    } catch {
      // Ignore if not valid JSON
    }
  }

  return { content, reasoning, finishReason, usage, model: actualModel };
}

export async function streamClarvyChat({
  messages,
  modelKey,
  maxTokens = DEFAULT_MAX_TOKENS,
  lockMaxTokens = false,
  signal,
  onDelta,
  onReasoningDelta,
  fetchImpl
} = {}) {
  if (signal?.aborted) {
    throw createClarvyError('ABORTED', '已取消生成');
  }

  const { connected, token } = getAuthState();
  if (!connected || !token) {
    throw createClarvyError('AUTH_REQUIRED', '请先连接从简 Clarvy 账号后再使用站内 AI');
  }

  const fetcher = fetchImpl || globalThis.fetch;
  if (typeof fetcher !== 'function') {
    throw createClarvyError('NETWORK_ERROR', '当前运行环境缺少 fetch 接口');
  }

  const effectiveModelKey = modelKey !== undefined && modelKey !== null ? modelKey : getSelectedModelKey();
  const preset = getModelPreset(effectiveModelKey);
  const clampedMaxTokens = Math.max(
    MIN_MAX_TOKENS,
    Math.min(MAX_MAX_TOKENS, Number(maxTokens) || DEFAULT_MAX_TOKENS)
  );

  const normalizedMessages = Array.isArray(messages) ? messages : [];
  const basePayload = {
    messages: normalizedMessages,
    stream: true,
    max_tokens: clampedMaxTokens
  };
  if (preset.id) {
    basePayload.model = preset.id;
  }

  const firstResult = await performChatRequest({
    payload: basePayload,
    token,
    presetId: preset.id,
    signal,
    onDelta,
    onReasoningDelta,
    fetcher
  });

  let finalContent = firstResult.content;
  let finalReasoning = firstResult.reasoning;
  let finalFinishReason = firstResult.finishReason;
  let finalUsage = firstResult.usage;
  let finalModel = firstResult.model;
  let usedFallback = false;

  // Empty-output automatic seamless non-streaming fallback
  if (finalContent.trim() === '') {
    if (signal?.aborted) {
      throw createClarvyError('ABORTED', '已取消生成');
    }
    usedFallback = true;
    const bumpedMaxTokens =
      isLengthTruncatedReason(finalFinishReason) && !lockMaxTokens
        ? Math.max(clampedMaxTokens, LENGTH_RETRY_MAX_TOKENS)
        : clampedMaxTokens;

    const fallbackPayload = {
      ...basePayload,
      stream: false,
      max_tokens: Math.min(MAX_MAX_TOKENS, bumpedMaxTokens)
    };

    const secondResult = await performChatRequest({
      payload: fallbackPayload,
      token,
      presetId: preset.id,
      signal,
      onDelta,
      onReasoningDelta: finalReasoning ? undefined : onReasoningDelta,
      fetcher,
      accContent: '',
      accReasoning: ''
    });

    finalContent = secondResult.content;
    finalReasoning = secondResult.reasoning || finalReasoning;
    finalFinishReason = secondResult.finishReason || finalFinishReason;
    finalUsage = secondResult.usage || finalUsage;
    finalModel = secondResult.model || finalModel;

    if (finalContent.trim() === '') {
      if (
        isLengthTruncatedReason(finalFinishReason) ||
        isLengthTruncatedReason(firstResult.finishReason) ||
        finalReasoning.trim() !== ''
      ) {
        throw createClarvyError(
          'LENGTH_TRUNCATED',
          '模型思考耗尽输出预算导致正文截断，可放宽输出上限 (6144 tok) 重试',
          {
            finishReason: finalFinishReason || firstResult.finishReason || 'length',
            canRetryLargerTokens: true,
            reasoning: finalReasoning
          }
        );
      }
      throw createClarvyError('EMPTY_RESPONSE', 'AI 未返回有效内容，请稍后重试', {
        finishReason: finalFinishReason
      });
    }
  }

  const normalizedUsage = normalizeUsageObject(
    finalUsage,
    normalizedMessages,
    finalContent,
    finalReasoning
  );
  recordSessionUsage(normalizedUsage);

  return {
    content: finalContent,
    reasoning: finalReasoning,
    model: finalModel || preset.id || 'auto',
    presetKey: preset.key,
    finishReason: finalFinishReason || 'stop',
    usage: normalizedUsage,
    usedFallback
  };
}

/* ============================================================================
 * Zero-Backend Analytics & Attribution Links
 * ============================================================================ */

export function trackClarvyEvent(name, slot = '', target = '') {
  const fetcher = globalThis?.fetch;
  if (typeof fetcher !== 'function') {
    return Promise.resolve(false);
  }
  try {
    return Promise.resolve(
      fetcher(EVENT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({
          event: String(name || ''),
          name: String(name || ''),
          site: SITE_SLUG,
          slot: String(slot || ''),
          target: String(target || ''),
          ts: Date.now()
        })
      })
    )
      .then(() => true)
      .catch(() => false);
  } catch {
    return Promise.resolve(false);
  }
}

export function buildClarvyExternalUrl(slot = 'general') {
  const safeSlot = String(slot || 'general').trim() || 'general';
  return `https://claudeai.chat/?ref=${encodeURIComponent(SITE_SLUG)}&from=${encodeURIComponent(safeSlot)}`;
}

/* ============================================================================
 * JSON Extraction & Robust Repair Utilities
 * ============================================================================ */

function repairJsonText(str) {
  return String(str || '')
    .trim()
    .replace(/^\uFEFF/, '')
    .replace(/,\s*([}\]])/g, '$1');
}

function tryParseJson(str) {
  const cleaned = repairJsonText(str);
  if (!cleaned) return null;
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

function salvageObjectsFromFragment(fragment) {
  const results = [];
  const text = String(fragment || '');
  let depth = 0;
  let inString = false;
  let escaped = false;
  let start = -1;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{') {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === '}') {
      if (depth > 0) {
        depth -= 1;
        if (depth === 0 && start !== -1) {
          const parsed = tryParseJson(text.slice(start, i + 1));
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            results.push(parsed);
          }
          start = -1;
        }
      }
    }
  }
  return results;
}

function findTrailingBareJsonObject(text) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  let currentStart = -1;
  let lastComplete = null;
  let lastOpenStart = -1;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{') {
      if (depth === 0) {
        currentStart = i;
        lastOpenStart = i;
      }
      depth += 1;
    } else if (ch === '}') {
      if (depth > 0) {
        depth -= 1;
        if (depth === 0 && currentStart !== -1) {
          lastComplete = { start: currentStart, end: i + 1 };
          currentStart = -1;
        }
      }
    }
  }

  if (lastComplete && text.slice(lastComplete.end).trim() === '') {
    const candidate = text.slice(lastComplete.start, lastComplete.end).trim();
    if (/^\{\s*"[^"]+"\s*:/.test(candidate)) {
      return {
        jsonText: candidate,
        storyMd: text.slice(0, lastComplete.start).trim(),
        hadFence: false
      };
    }
  }

  if (depth > 0 && lastOpenStart !== -1) {
    const candidate = text.slice(lastOpenStart).trim();
    if (/^\{\s*"[^"]+"\s*:/.test(candidate)) {
      return {
        jsonText: candidate,
        storyMd: text.slice(0, lastOpenStart).trim(),
        hadFence: false
      };
    }
  }

  return null;
}

function extractTrailingJsonSection(rawText) {
  const text = String(rawText || '');

  // 1. Complete fenced code block (prefer the last json/generic block)
  const closedFenceRe = /```(?:json|JSON)?\s*\r?\n?([\s\S]*?)```/g;
  let lastMatch = null;
  let match;
  while ((match = closedFenceRe.exec(text)) !== null) {
    lastMatch = match;
  }
  if (lastMatch) {
    const before = text.slice(0, lastMatch.index).trim();
    const after = text.slice(lastMatch.index + lastMatch[0].length).trim();
    const storyMd = [before, after].filter(Boolean).join('\n\n').trim();
    return { jsonText: lastMatch[1].trim(), storyMd, hadFence: true };
  }

  // 2. Unclosed trailing fenced block (e.g. truncated right before closing ```)
  const openFenceMatch = text.match(/```(?:json|JSON)?\s*\r?\n?([\s\S]*)$/);
  if (openFenceMatch) {
    const storyMd = text.slice(0, openFenceMatch.index).trim();
    return { jsonText: openFenceMatch[1].trim(), storyMd, hadFence: true };
  }

  // 3. Bare JSON object (complete or truncated) at the end of output
  const bareObj = findTrailingBareJsonObject(text);
  if (bareObj) {
    return bareObj;
  }

  // 4. Bare JSON array at the end of output
  const bareArrMatch = text.match(/(\[\s*\{[\s\S]*\}\s*\])\s*$/);
  if (bareArrMatch) {
    const storyMd = text.slice(0, bareArrMatch.index).trim();
    return { jsonText: bareArrMatch[1].trim(), storyMd, hadFence: false };
  }

  return { jsonText: '', storyMd: text.trim(), hadFence: false };
}

function cleanCandidateWord(value) {
  return String(value || '')
    .replace(/[*_`~"'“”‘’]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/* ============================================================================
 * P0-1: Mistakes Coach Prompt Builder & Parser
 * ============================================================================ */

export function buildMistakesCoachMessages({
  words = [],
  textbookName = '',
  unitName = '',
  mode = ''
} = {}) {
  const normalizedWords = (Array.isArray(words) ? words : [])
    .map((item) => {
      if (typeof item === 'string') {
        return { word: item.trim(), zh: '', lastWrong: '', wrongCount: 1, pos: '' };
      }
      if (!item || typeof item !== 'object') return null;
      const word = cleanCandidateWord(item.word || item.en || '');
      if (!word) return null;
      return {
        word,
        zh: String(item.zh || item.meaning || item.cn || '').trim(),
        lastWrong: String(item.lastWrong || item.lastTyped || item.wrongInput || '').trim(),
        wrongCount: Math.max(0, Number(item.wrongCount ?? item.count ?? item.errors ?? 0) || 0),
        pos: String(item.pos || '').trim()
      };
    })
    .filter(Boolean)
    .slice(0, 14);

  const wordLines = normalizedWords.map((w, idx) => {
    const parts = [`${idx + 1}. ${w.word}`];
    if (w.pos) parts.push(`[${w.pos}]`);
    if (w.zh) parts.push(`中文：${w.zh}`);
    if (w.lastWrong) parts.push(`曾误拼：${w.lastWrong}`);
    if (w.wrongCount > 0) parts.push(`错误次数：${w.wrongCount}`);
    return parts.join(' | ');
  });

  const contextMeta = [
    textbookName ? `当前词书：${textbookName}` : '',
    unitName ? `当前单元：${unitName}` : '',
    mode ? `练习模式：${mode}` : ''
  ]
    .filter(Boolean)
    .join('；');

  const systemPrompt = [
    '你是 LexiBlade 词锋的资深双语词汇助教，擅长用趣味语境微故事和精准拼写错因归因帮助学习者彻底记住易错英语单词。',
    '请严格遵守以下输出结构：',
    '1. 先输出一段 80~140 词的趣味英文微故事，自然嵌入全部目标词并用 **word** 加粗，随后紧跟流畅自然的中文翻译。',
    '2. 严格在回答末尾附一个 ```json 代码块（不要在代码块后再补充任何文字），格式必须完全符合：',
    '```json',
    '{"items":[{"word":"目标英文词","rootCause":"为何易拼错的一句话归因","tip":"≤28字词根/谐音/避坑口诀","example":"地道英文例句（含目标词）","exampleZh":"自然中文翻译"}]}',
    '```',
    '3. 每个目标词都必须在 JSON 的 items 数组中出现一次；tip 简洁有力不超过 28 字；不要使用占位符。'
  ].join('\n');

  const userPrompt = [
    contextMeta ? `学习背景：${contextMeta}` : '学习背景：LexiBlade 错词复仇特训',
    `请为以下 ${normalizedWords.length} 个易错词创作中英对照趣味语境微故事，并在末尾输出标准 JSON 武器助记卡：`,
    wordLines.length > 0 ? wordLines.join('\n') : '（未提供具体错词，请示范 4 个常见易拼错高频词）'
  ].join('\n\n');

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt }
  ];
}

export function parseMistakesCoachOutput(rawText, fallbackWords = []) {
  const raw = String(rawText || '');
  if (!raw.trim()) {
    return { storyMd: '', items: [], parseOk: false };
  }

  const canonicalMap = new Map();
  if (Array.isArray(fallbackWords)) {
    for (const entry of fallbackWords) {
      const w = cleanCandidateWord(typeof entry === 'string' ? entry : entry?.word || entry?.en || '');
      if (w) canonicalMap.set(w.toLowerCase(), w);
    }
  }

  const { jsonText, storyMd } = extractTrailingJsonSection(raw);
  let rawItems = [];

  if (jsonText) {
    const parsed = tryParseJson(jsonText);
    if (Array.isArray(parsed)) {
      rawItems = parsed;
    } else if (parsed && typeof parsed === 'object') {
      if (Array.isArray(parsed.items)) {
        rawItems = parsed.items;
      } else if (Array.isArray(parsed.words)) {
        rawItems = parsed.words;
      } else if (parsed.word) {
        rawItems = [parsed];
      }
    } else {
      // Truncated/malformed JSON fallback: salvage complete item objects
      const itemsIdx = jsonText.indexOf('"items"');
      const slice = itemsIdx >= 0 ? jsonText.slice(itemsIdx) : jsonText;
      rawItems = salvageObjectsFromFragment(slice).filter((obj) => obj && typeof obj.word === 'string');
    }
  }

  const seen = new Set();
  const items = [];

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const cleanedWord = cleanCandidateWord(entry.word || entry.en || '');
    if (!cleanedWord) continue;
    const key = cleanedWord.toLowerCase();
    if (seen.has(key)) continue;

    const rootCause = String(entry.rootCause || entry.root_cause || entry.cause || entry.reason || '').trim();
    const tip = String(entry.tip || entry.mnemonic || entry.memoryTip || '').trim();
    const example = String(entry.example || entry.sentence || '').trim();
    const exampleZh = String(entry.exampleZh || entry.example_zh || entry.exampleCn || entry.translation || '').trim();

    if (!rootCause && !tip && !example) continue;

    seen.add(key);
    items.push({
      word: canonicalMap.get(key) || cleanedWord,
      rootCause,
      tip,
      example,
      exampleZh
    });
  }

  return {
    storyMd: storyMd.trim(),
    items,
    parseOk: items.length > 0
  };
}

/* ============================================================================
 * P0-2: Custom Deck Prompt Builder & Parser
 * ============================================================================ */

export function buildCustomDeckMessages({
  sourceText = '',
  topic = '',
  count = 8,
  textbookName = '',
  masteredWords = []
} = {}) {
  const safeCount = Math.max(4, Math.min(20, Number(count) || 8));
  const masteredList = [];
  const seenMastered = new Set();

  const iterable = masteredWords instanceof Set ? Array.from(masteredWords) : Array.isArray(masteredWords) ? masteredWords : [];
  for (const w of iterable) {
    const cleaned = cleanCandidateWord(typeof w === 'string' ? w : w?.word || '').toLowerCase();
    if (cleaned && !seenMastered.has(cleaned)) {
      seenMastered.add(cleaned);
      masteredList.push(cleaned);
      if (masteredList.length >= 80) break;
    }
  }

  const systemPrompt = [
    '你是 LexiBlade 词锋的英语词单策划师，擅长从英语课文/阅读材料中提炼高价值词汇，或围绕给定主题定制实战词单。',
    '请严格遵守以下输出结构：',
    '1. 先用 1~2 句简明导语介绍本词单的适用场景与记忆重点。',
    '2. 紧接着输出一个 ```json 代码块，格式必须完全符合：',
    '```json',
    '{"title":"≤18字词单名","summary":"一句话说明","words":[{"word":"英文单词或短语","zh":"简明中文释义","pos":"v./n./adj.","phonetic":"/…/","tip":"≤26字助记口诀","example":"地道英文例句","exampleZh":"中文翻译"}]}',
    '```',
    '3. 所有 word 必须为合法英文单词或短语（仅含英文字母、空格、连字符或撇号），不可重复；严格输出要求数量的词条。'
  ].join('\n');

  const sections = [];
  if (textbookName) sections.push(`参考当前词书水平：${textbookName}`);
  sections.push(`目标词条数量：${safeCount} 个`);

  const trimmedTopic = String(topic || '').trim();
  const trimmedSource = String(sourceText || '').trim();
  if (trimmedTopic) {
    sections.push(`主题要求：${trimmedTopic}`);
  }
  if (trimmedSource) {
    sections.push(`原始英文材料/课文（优先从中提取核心高频或高价值词汇）：\n"""\n${trimmedSource.slice(0, 6000)}\n"""`);
  }
  if (!trimmedTopic && !trimmedSource) {
    sections.push('主题要求：高频实用英语核心词汇精选');
  }

  if (masteredList.length > 0) {
    sections.push(`以下为学习者已掌握熟词（共 ${masteredList.length} 词，请优先避开，尽量不要重复收入）：\n${masteredList.join(', ')}`);
  }

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: sections.join('\n\n') }
  ];
}

function normalizeMasteredSet(masteredSet) {
  const result = new Set();
  if (!masteredSet) return result;
  const iterable =
    masteredSet instanceof Set
      ? masteredSet
      : Array.isArray(masteredSet)
        ? masteredSet
        : [];
  for (const item of iterable) {
    const w = cleanCandidateWord(typeof item === 'string' ? item : item?.word || '').toLowerCase();
    if (w) result.add(w);
  }
  return result;
}

function parseLineFallbackWords(rawText) {
  const lines = String(rawText || '').split(/\r?\n/);
  const words = [];
  let inferredTitle = '';

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (!inferredTitle) {
      const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
      if (headingMatch) {
        inferredTitle = headingMatch[1].trim().slice(0, 24);
        continue;
      }
      const titleMatch = line.match(/^(?:词单名|标题|title)\s*[:：]\s*(.+)$/i);
      if (titleMatch) {
        inferredTitle = titleMatch[1].trim().slice(0, 24);
        continue;
      }
    }

    // Strip leading bullets / numbering
    const stripped = line.replace(/^(?:[-*•+]|\d+[.)、])\s*/, '').trim();
    if (!stripped) continue;

    let leftPart = '';
    let rest = '';
    const sepMatch = stripped.match(/^(.+?)(?:\s+[-–—]\s+|\s*[:：|｜]\s*)(.+)$/);
    if (sepMatch) {
      leftPart = sepMatch[1].trim();
      rest = sepMatch[2].trim();
    } else {
      const cjkBoundaryMatch = stripped.match(/^(.+?)\s+([\u4e00-\u9fff].+)$/);
      if (cjkBoundaryMatch) {
        leftPart = cjkBoundaryMatch[1].trim();
        rest = cjkBoundaryMatch[2].trim();
      }
    }
    if (!leftPart || !rest) continue;

    let phonetic = '';
    const ipaMatch = leftPart.match(/\/[^/]+\//);
    if (ipaMatch) {
      phonetic = ipaMatch[0].trim();
      leftPart = leftPart.replace(ipaMatch[0], ' ').trim();
    }

    let pos = '';
    const parenPosMatch = leftPart.match(/\(([^)]+)\)\s*$/);
    if (parenPosMatch) {
      const candidatePos = parenPosMatch[1].trim();
      if (/^(?:n|v|vt|vi|adj|adv|prep|conj|pron|num|art|interj|phr)\.?$/i.test(candidatePos)) {
        pos = candidatePos;
      }
      leftPart = leftPart.slice(0, parenPosMatch.index).trim();
    }

    const word = cleanCandidateWord(leftPart).replace(/[-–—]+$/, '').trim();
    if (!word) continue;

    // Split pos prefix inside rest like "v. 实施；执行"
    let zh = rest;
    const posPrefix = rest.match(/^((?:n|v|vt|vi|adj|adv|prep|conj|pron|num|art|interj|phr)\.)\s*(.+)$/i);
    if (posPrefix) {
      if (!pos) pos = posPrefix[1];
      zh = posPrefix[2].trim();
    }

    words.push({
      word,
      zh,
      pos,
      phonetic,
      tip: '',
      example: '',
      exampleZh: ''
    });
  }

  return { title: inferredTitle, words };
}

export function parseCustomDeckOutput(rawText, masteredSet = null) {
  const raw = String(rawText || '');
  if (!raw.trim()) {
    return { title: '', summary: '', words: [], filteredMasteredCount: 0, parseOk: false };
  }

  const mastered = normalizeMasteredSet(masteredSet);
  const { jsonText } = extractTrailingJsonSection(raw);

  let title = '';
  let summary = '';
  let rawWords = [];

  if (jsonText) {
    const parsed = tryParseJson(jsonText);
    if (Array.isArray(parsed)) {
      rawWords = parsed;
    } else if (parsed && typeof parsed === 'object') {
      title = String(parsed.title || parsed.name || '').trim();
      summary = String(parsed.summary || parsed.description || parsed.desc || '').trim();
      if (Array.isArray(parsed.words)) {
        rawWords = parsed.words;
      } else if (Array.isArray(parsed.items)) {
        rawWords = parsed.items;
      }
    } else {
      // Salvage partial JSON
      const titleMatch = jsonText.match(/"title"\s*:\s*"([^"]+)"/);
      if (titleMatch) title = titleMatch[1].trim();
      const summaryMatch = jsonText.match(/"summary"\s*:\s*"([^"]+)"/);
      if (summaryMatch) summary = summaryMatch[1].trim();
      const wordsIdx = jsonText.indexOf('"words"');
      const slice = wordsIdx >= 0 ? jsonText.slice(wordsIdx) : jsonText;
      rawWords = salvageObjectsFromFragment(slice).filter((obj) => obj && typeof obj.word === 'string');
    }
  }

  if (rawWords.length === 0) {
    const fallback = parseLineFallbackWords(raw);
    if (!title && fallback.title) title = fallback.title;
    rawWords = fallback.words;
  }

  const seen = new Set();
  const words = [];
  let filteredMasteredCount = 0;

  for (const entry of rawWords) {
    if (!entry || typeof entry !== 'object') continue;
    const word = cleanCandidateWord(entry.word || entry.en || '');
    if (!word || !VALID_WORD_RE.test(word)) continue;

    const lowerKey = word.toLowerCase();
    if (seen.has(lowerKey)) continue;

    const zh = String(entry.zh || entry.meaning || entry.cn || entry.definition || '').trim();
    if (!zh) continue;

    seen.add(lowerKey);
    const alreadyMastered = mastered.has(lowerKey);
    if (alreadyMastered) {
      filteredMasteredCount += 1;
    }

    words.push({
      word,
      zh,
      pos: String(entry.pos || '').trim(),
      phonetic: String(entry.phonetic || entry.ipa || '').trim(),
      tip: String(entry.tip || entry.mnemonic || '').trim(),
      example: String(entry.example || entry.sentence || '').trim(),
      exampleZh: String(entry.exampleZh || entry.example_zh || entry.translation || '').trim(),
      alreadyMastered
    });
  }

  return {
    title: title || (words.length > 0 ? 'AI 定制词单' : ''),
    summary,
    words,
    filteredMasteredCount,
    parseOk: words.length > 0
  };
}

/* ============================================================================
 * Phase 1B Shared Sanitization, Salvage & Linguistic Matching Helpers
 * ============================================================================ */

const VALID_GRAMMAR_TIERS = new Set(['junior', 'senior', 'college', 'ielts']);
const TIER_LABELS = Object.freeze({
  junior: '初中筑基',
  senior: '高中 / 新概念进阶',
  college: '四六级 / 考研冲刺',
  ielts: '雅思 / 托福学术高阶'
});

const IRREGULAR_WORD_FAMILIES = [
  ['be', 'am', 'is', 'are', 'was', 'were', 'been', 'being'],
  ['begin', 'began', 'begun', 'beginning'],
  ['break', 'broke', 'broken', 'breaking'],
  ['bring', 'brought', 'bringing'],
  ['build', 'built', 'building'],
  ['buy', 'bought', 'buying'],
  ['catch', 'caught', 'catching'],
  ['choose', 'chose', 'chosen', 'choosing'],
  ['come', 'came', 'coming'],
  ['cost', 'costing'],
  ['cut', 'cutting'],
  ['do', 'does', 'did', 'done', 'doing'],
  ['draw', 'drew', 'drawn', 'drawing'],
  ['drink', 'drank', 'drunk', 'drinking'],
  ['drive', 'drove', 'driven', 'driving'],
  ['eat', 'ate', 'eaten', 'eating'],
  ['fall', 'fell', 'fallen', 'falling'],
  ['feel', 'felt', 'feeling'],
  ['find', 'found', 'finding'],
  ['fly', 'flew', 'flown', 'flying'],
  ['forget', 'forgot', 'forgotten', 'forgetting'],
  ['get', 'got', 'gotten', 'getting'],
  ['give', 'gave', 'given', 'giving'],
  ['go', 'goes', 'went', 'gone', 'going'],
  ['grow', 'grew', 'grown', 'growing'],
  ['have', 'has', 'had', 'having'],
  ['hear', 'heard', 'hearing'],
  ['hold', 'held', 'holding'],
  ['keep', 'kept', 'keeping'],
  ['know', 'knew', 'known', 'knowing'],
  ['lead', 'led', 'leading'],
  ['leave', 'left', 'leaving'],
  ['lend', 'lent', 'lending'],
  ['let', 'letting'],
  ['lose', 'lost', 'losing'],
  ['make', 'made', 'making'],
  ['mean', 'meant', 'meaning'],
  ['meet', 'met', 'meeting'],
  ['pay', 'paid', 'paying'],
  ['put', 'putting'],
  ['read', 'reading'],
  ['ride', 'rode', 'ridden', 'riding'],
  ['rise', 'rose', 'risen', 'rising'],
  ['run', 'ran', 'running'],
  ['say', 'said', 'saying'],
  ['see', 'saw', 'seen', 'seeing'],
  ['seek', 'sought', 'seeking'],
  ['sell', 'sold', 'selling'],
  ['send', 'sent', 'sending'],
  ['set', 'setting'],
  ['show', 'showed', 'shown', 'showing'],
  ['sit', 'sat', 'sitting'],
  ['sleep', 'slept', 'sleeping'],
  ['speak', 'spoke', 'spoken', 'speaking'],
  ['spend', 'spent', 'spending'],
  ['stand', 'stood', 'standing'],
  ['take', 'took', 'taken', 'taking'],
  ['teach', 'taught', 'teaching'],
  ['tell', 'told', 'telling'],
  ['think', 'thought', 'thinking'],
  ['throw', 'threw', 'thrown', 'throwing'],
  ['understand', 'understood', 'understanding'],
  ['wear', 'wore', 'worn', 'wearing'],
  ['win', 'won', 'winning'],
  ['write', 'wrote', 'written', 'writing']
];

const IRREGULAR_FAMILY_BY_WORD = new Map();
for (const family of IRREGULAR_WORD_FAMILIES) {
  for (const form of family) {
    IRREGULAR_FAMILY_BY_WORD.set(form, family);
  }
}

let aiVariantSeqCounter = 0;

function stripDangerousMarkup(str) {
  return String(str || '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

function toCleanString(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  if (Array.isArray(value)) {
    const joined = value
      .map((item) => {
        if (item === null || item === undefined) return '';
        if (typeof item === 'object') {
          return toCleanString(item.text || item.message || item.content || item.zh || item.en || '');
        }
        return stripDangerousMarkup(String(item)).trim();
      })
      .filter(Boolean)
      .join('；');
    return joined || fallback;
  }
  if (typeof value === 'object') {
    const nested = value.text || value.message || value.content || value.value || '';
    return stripDangerousMarkup(String(nested)).trim() || fallback;
  }
  const cleaned = stripDangerousMarkup(String(value)).trim();
  return cleaned || fallback;
}

const EMPTY_LIST_SENTINELS = new Set(['无', '暂无', '无错误', '无明显错误', 'none', 'n/a', 'null', 'nil']);

function toCleanStringArray(value, maxItems = 10) {
  const rawItems = [];
  if (Array.isArray(value)) {
    for (const entry of value) {
      if (entry === null || entry === undefined) continue;
      if (typeof entry === 'object') {
        const text = toCleanString(
          entry.text || entry.message || entry.issue || entry.fix || entry.detail || entry.tip || entry.word || ''
        );
        if (text) rawItems.push(text);
      } else {
        const text = stripDangerousMarkup(String(entry)).trim();
        if (text) rawItems.push(text);
      }
    }
  } else if (typeof value === 'string') {
    const lines = stripDangerousMarkup(value)
      .split(/\r?\n/)
      .map((line) => line.replace(/^(?:[-*•+]|\d+[.)、])\s*/, '').trim())
      .filter(Boolean);
    rawItems.push(...lines);
  }

  const seen = new Set();
  const result = [];
  for (const item of rawItems) {
    const cleaned = item.replace(/^(?:[-*•+]|\d+[.)、])\s*/, '').trim();
    if (!cleaned) continue;
    const lower = cleaned.toLowerCase();
    if (EMPTY_LIST_SENTINELS.has(lower)) continue;
    if (seen.has(lower)) continue;
    seen.add(lower);
    result.push(cleaned);
    if (result.length >= maxItems) break;
  }
  return result;
}

function parseNumericScore(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.min(100, Math.round(value)));
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const direct = Number(trimmed);
    if (Number.isFinite(direct)) {
      return Math.max(0, Math.min(100, Math.round(direct)));
    }
    const m = trimmed.match(/(-?\d+(?:\.\d+)?)/);
    if (m) {
      const num = Number(m[1]);
      if (Number.isFinite(num)) {
        return Math.max(0, Math.min(100, Math.round(num)));
      }
    }
  }
  return null;
}

function clampScore(value, fallback = 0) {
  const parsed = parseNumericScore(value);
  return parsed === null ? fallback : parsed;
}

function parseOptionalBoolean(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'true' || lower === 'yes' || lower === '1') return true;
    if (lower === 'false' || lower === 'no' || lower === '0') return false;
  }
  if (typeof value === 'number') {
    if (value === 1) return true;
    if (value === 0) return false;
  }
  return null;
}

function escapeRegExp(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function salvageJsonStringField(jsonText, fieldNames) {
  const text = String(jsonText || '');
  for (const name of fieldNames) {
    const re = new RegExp(`"${escapeRegExp(name)}"\\s*:\\s*("(?:\\\\.|[^"\\\\])*")`);
    const m = text.match(re);
    if (m) {
      try {
        return toCleanString(JSON.parse(m[1]));
      } catch {
        // Continue trying fallback names
      }
    }
  }
  return '';
}

function salvageJsonNumberField(jsonText, fieldNames) {
  const text = String(jsonText || '');
  for (const name of fieldNames) {
    const re = new RegExp(`"${escapeRegExp(name)}"\\s*:\\s*(-?\\d+(?:\\.\\d+)?)`);
    const m = text.match(re);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n)) return n;
    }
  }
  return null;
}

function salvageJsonBooleanField(jsonText, fieldNames) {
  const text = String(jsonText || '');
  for (const name of fieldNames) {
    const re = new RegExp(`"${escapeRegExp(name)}"\\s*:\\s*(true|false)`, 'i');
    const m = text.match(re);
    if (m) return m[1].toLowerCase() === 'true';
  }
  return null;
}

function salvageJsonStringArrayField(jsonText, fieldNames) {
  const text = String(jsonText || '');
  for (const name of fieldNames) {
    const re = new RegExp(`"${escapeRegExp(name)}"\\s*:\\s*(\\[[\\s\\S]*?\\])`);
    const m = text.match(re);
    if (m) {
      const arr = tryParseJson(m[1]);
      if (Array.isArray(arr)) return toCleanStringArray(arr);
    }
  }
  return [];
}

function normalizeWordListInput(list, maxItems = 12) {
  const iterable = list instanceof Set ? Array.from(list) : Array.isArray(list) ? list : [];
  const seen = new Set();
  const result = [];
  for (const item of iterable) {
    const rawWord = typeof item === 'string' ? item : item?.word || item?.en || '';
    const word = cleanCandidateWord(rawWord);
    if (!word) continue;
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      word,
      zh: typeof item === 'object' && item ? toCleanString(item.zh || item.meaning || item.cn || '') : ''
    });
    if (result.length >= maxItems) break;
  }
  return result;
}

function formatHistoryLines(history, maxEntries = 8) {
  if (!Array.isArray(history) || history.length === 0) return [];
  const recent = history.slice(-maxEntries);
  const lines = [];
  for (const entry of recent) {
    if (!entry) continue;
    if (typeof entry === 'string') {
      const cleaned = entry.trim();
      if (cleaned) lines.push(cleaned);
      continue;
    }
    if (typeof entry === 'object') {
      if (entry.npcLine || entry.userReply) {
        if (entry.npcLine) lines.push(`NPC: ${toCleanString(entry.npcLine)}`);
        if (entry.userReply) lines.push(`Learner: ${toCleanString(entry.userReply)}`);
        continue;
      }
      const rawRole = String(entry.role || entry.speaker || '').toLowerCase();
      const speaker =
        rawRole === 'user' || rawRole === 'learner' || rawRole === 'player'
          ? 'Learner'
          : rawRole === 'npc' || rawRole === 'assistant' || rawRole === 'ai'
            ? 'NPC'
            : entry.speaker || 'Speaker';
      const content = toCleanString(entry.text || entry.content || entry.en || entry.line || '');
      if (content) {
        lines.push(`${speaker}: ${content}`);
      }
    }
  }
  return lines;
}

function buildSingleWordForms(rawWord) {
  const w = String(rawWord || '').toLowerCase().trim();
  if (!w) return [];
  const forms = new Set([w]);

  const irregular = IRREGULAR_FAMILY_BY_WORD.get(w);
  if (irregular) {
    for (const form of irregular) forms.add(form);
  }

  // Standard plural & verb inflections + common derivatives
  forms.add(`${w}s`);
  forms.add(`${w}es`);
  forms.add(`${w}ed`);
  forms.add(`${w}d`);
  forms.add(`${w}ing`);
  forms.add(`${w}er`);
  forms.add(`${w}ers`);
  forms.add(`${w}est`);
  forms.add(`${w}ly`);

  if (w.endsWith('e') && w.length >= 4) {
    const stem = w.slice(0, -1);
    forms.add(`${stem}ing`);
    forms.add(`${stem}ed`);
    forms.add(`${stem}er`);
    forms.add(`${stem}ation`);
    forms.add(`${stem}ations`);
  }
  if (/[^aeiou]y$/.test(w) && w.length >= 3) {
    const stem = w.slice(0, -1);
    forms.add(`${stem}ies`);
    forms.add(`${stem}ied`);
    forms.add(`${stem}ier`);
    forms.add(`${stem}iest`);
    forms.add(`${stem}ily`);
  }
  // CVC final consonant doubling (e.g. transfer -> transferred, plan -> planned, submit -> submitted)
  if (/[aeiou][bcdfghklmnprstvz]$/.test(w) && w.length >= 3) {
    const last = w[w.length - 1];
    forms.add(`${w}${last}ed`);
    forms.add(`${w}${last}ing`);
    forms.add(`${w}${last}er`);
  }

  return Array.from(forms);
}

function matchesTargetWord(text, targetWord) {
  const haystack = String(text || '').toLowerCase();
  const needle = cleanCandidateWord(targetWord).toLowerCase();
  if (!haystack.trim() || !needle) return false;

  const normalizedHaystack = haystack.replace(/[-–—]/g, ' ');
  const parts = needle.replace(/[-–—]/g, ' ').split(/\s+/).filter(Boolean);
  if (parts.length === 0) return false;

  if (parts.length === 1) {
    const forms = buildSingleWordForms(parts[0]);
    const pattern = `(?:^|[^a-z0-9'])(?:${forms.map(escapeRegExp).join('|')})(?=$|[^a-z0-9'])`;
    return new RegExp(pattern, 'i').test(normalizedHaystack);
  }

  // Multi-word expression / phrasal verb: allow inflections on first or last word
  const firstForms = buildSingleWordForms(parts[0]);
  const lastForms = buildSingleWordForms(parts[parts.length - 1]);
  const middle = parts.slice(1, -1).map(escapeRegExp);

  const firstGroup = `(?:${firstForms.map(escapeRegExp).join('|')})`;
  const lastGroup = `(?:${lastForms.map(escapeRegExp).join('|')})`;
  const seq = [firstGroup, ...middle, lastGroup].join('\\s+');
  const phraseRe = new RegExp(`(?:^|[^a-z0-9'])${seq}(?=$|[^a-z0-9'])`, 'i');
  return phraseRe.test(normalizedHaystack);
}

function normalizeNpcInitials(rawInitials, npcName = '') {
  const cleaned = String(rawInitials || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
  if (cleaned.length >= 2) {
    return cleaned.slice(0, 2);
  }

  const honorifics = new Set(['dr', 'mr', 'mrs', 'ms', 'miss', 'prof', 'professor', 'sir']);
  const tokens = String(npcName || '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const meaningful = tokens.filter((t) => !honorifics.has(t.toLowerCase()));
  const source = meaningful.length > 0 ? meaningful : tokens;

  if (source.length >= 2) {
    return `${source[0][0]}${source[source.length - 1][0]}`.toUpperCase();
  }
  if (source.length === 1 && source[0].length >= 2) {
    return source[0].slice(0, 2).toUpperCase();
  }
  if (cleaned.length === 1) {
    return `${cleaned}I`;
  }
  return 'AI';
}

function stripOptionPrefix(opt) {
  const str = toCleanString(opt);
  if (!str) return '';
  return str
    .replace(/^(?:\([A-Da-d]\)|\[[A-Da-d]\]|[A-Da-d](?!\.[MDmd]\.)[.)、:：])\s*/, '')
    .trim();
}

function resolveAnswerIndex(rawAnswer, cleanedOptions, rawOptions) {
  if (typeof rawAnswer === 'number' && Number.isInteger(rawAnswer) && rawAnswer >= 0 && rawAnswer <= 3) {
    return rawAnswer;
  }
  if (typeof rawAnswer === 'string') {
    const trimmed = rawAnswer.trim();
    if (!trimmed) return -1;

    if (/^[0-3]$/.test(trimmed)) {
      return Number(trimmed);
    }

    const letterMatch = trimmed.match(/^(?:(?:option|choice|answer|选项|答案)\s*[:：]?\s*)?(?:\(([A-Da-d])\)|\[([A-Da-d])\]|([A-Da-d])(?:[.)、:：]?))$/i);
    if (letterMatch) {
      const letter = (letterMatch[1] || letterMatch[2] || letterMatch[3] || '').toUpperCase();
      return letter.charCodeAt(0) - 65;
    }

    // Match option text directly (exact, case-insensitive, or prefix-stripped)
    const strippedAns = stripOptionPrefix(trimmed);
    for (let i = 0; i < cleanedOptions.length; i += 1) {
      if (cleanedOptions[i] === trimmed || cleanedOptions[i] === strippedAns || rawOptions[i] === trimmed) {
        return i;
      }
    }
    const lowerTrimmed = trimmed.toLowerCase();
    const lowerStripped = strippedAns.toLowerCase();
    for (let i = 0; i < cleanedOptions.length; i += 1) {
      if (
        cleanedOptions[i].toLowerCase() === lowerTrimmed ||
        cleanedOptions[i].toLowerCase() === lowerStripped ||
        rawOptions[i].toLowerCase() === lowerTrimmed
      ) {
        return i;
      }
    }
  }
  return -1;
}

/* ============================================================================
 * Phase 1B-1: Grammar Dojo — Sentence Coach Prompt Builder & Parser
 * ============================================================================ */

export function buildGrammarSentenceCoachMessages({
  topic,
  sentence,
  targetWords = [],
  textbookName = ''
} = {}) {
  const topicObj = topic && typeof topic === 'object' ? topic : { title: toCleanString(topic) };
  const topicTitle = toCleanString(topicObj.title || topicObj.name || '核心英语语法专题');
  const topicFormula = toCleanString(topicObj.formula || '');
  const topicMnemonic = toCleanString(topicObj.mnemonic || topicObj.quickHint || '');
  const signalWords = Array.isArray(topicObj.signalWords)
    ? topicObj.signalWords.map((s) => toCleanString(s)).filter(Boolean).slice(0, 8)
    : [];
  const pitfalls = Array.isArray(topicObj.pitfalls) ? topicObj.pitfalls.slice(0, 2) : [];
  const words = normalizeWordListInput(targetWords, 8);
  const userSentence = toCleanString(sentence);

  const systemPrompt = [
    '你是 LexiBlade 词锋语法道场的资深英语语法与表达教练，擅长精准诊断中国学习者的语法错误、核验核心公式并给出考场/职场高分地道升格句。',
    '请严格遵守以下输出结构：',
    '1. 先用 1~2 句简明、有鼓励感且直击要害的中文给出整体总评。',
    '2. 严格在回答末尾附一个 ```json 代码块（代码块后不要再补充任何文字），格式必须完全符合：',
    '```json',
    '{"score":82,"verdict":"精准命中|轻微瑕疵|踩中中式雷区","grammarCheck":"是否准确运用核心公式的一句话结论","issues":["问题1","问题2"],"corrected":"纠错规范版英文句","upgraded":"高阶地道升格版英文句","whyBetter":"一句话点破升格原因","bonusTip":"结合本专题的考场避坑建议"}',
    '```',
    '3. 字段约束：score 为 0~100 整数；verdict 仅从 "精准命中"、"轻微瑕疵"、"踩中中式雷区" 中三选一；若原句语法无误，issues 返回空数组 []，corrected 保留规范原句，upgraded 给出更地道升格表达。'
  ].join('\n');

  const sections = [];
  const metaParts = [];
  if (textbookName) metaParts.push(`参考教材：${toCleanString(textbookName)}`);
  if (topicObj.tier && TIER_LABELS[topicObj.tier]) metaParts.push(`难度梯队：${TIER_LABELS[topicObj.tier]}`);
  if (metaParts.length > 0) sections.push(metaParts.join(' | '));

  const topicLines = [`当前语法专题：${topicTitle}`];
  if (topicFormula) topicLines.push(`核心公式：${topicFormula}`);
  if (topicMnemonic) topicLines.push(`判题口诀：${topicMnemonic}`);
  if (signalWords.length > 0) topicLines.push(`高频信号词：${signalWords.join(' / ')}`);
  if (pitfalls.length > 0) {
    const pitSummary = pitfalls
      .map((p) => (p?.wrong && p?.right ? `误：${p.wrong} → 正：${p.right}` : ''))
      .filter(Boolean)
      .join('；');
    if (pitSummary) topicLines.push(`典型中式雷区：${pitSummary}`);
  }
  sections.push(topicLines.join('\n'));

  if (words.length > 0) {
    const wordSummary = words.map((w) => (w.zh ? `${w.word}(${w.zh})` : w.word)).join(', ');
    sections.push(`本轮挑战词（请检查是否自然准确运用）：${wordSummary}`);
  }

  sections.push(`学员造句：\n${userSentence || '（学员暂未输入句子，请围绕本专题示范一句并说明要点）'}`);

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: sections.join('\n\n') }
  ];
}

function normalizeVerdict(rawVerdict, score) {
  const cleaned = toCleanString(rawVerdict);
  if (cleaned && !cleaned.includes('|')) {
    return cleaned;
  }
  if (score >= 85) return '精准命中';
  if (score >= 60) return '轻微瑕疵';
  return '踩中中式雷区';
}

export function parseGrammarSentenceCoachOutput(rawText) {
  const empty = {
    score: 0,
    verdict: '',
    grammarCheck: '',
    issues: [],
    corrected: '',
    upgraded: '',
    whyBetter: '',
    bonusTip: '',
    rawSummary: '',
    parseOk: false
  };
  const raw = String(rawText || '');
  if (!raw.trim()) return empty;

  const { jsonText, storyMd } = extractTrailingJsonSection(raw);
  const rawSummary = stripDangerousMarkup(storyMd).trim();
  if (!jsonText) {
    return { ...empty, rawSummary };
  }

  const parsed = tryParseJson(jsonText);
  const obj = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;

  let rawScore = null;
  let rawVerdict = '';
  let grammarCheck = '';
  let issues = [];
  let corrected = '';
  let upgraded = '';
  let whyBetter = '';
  let bonusTip = '';

  if (obj) {
    rawScore = parseNumericScore(obj.score ?? obj.rating ?? obj.points);
    rawVerdict = toCleanString(obj.verdict ?? obj.level ?? obj.label ?? '');
    grammarCheck = toCleanString(obj.grammarCheck ?? obj.grammar_check ?? obj.formulaCheck ?? '');
    issues = toCleanStringArray(obj.issues ?? obj.problems ?? obj.errors ?? obj.fixes ?? []);
    corrected = toCleanString(obj.corrected ?? obj.correctedSentence ?? obj.correction ?? '');
    upgraded = toCleanString(obj.upgraded ?? obj.upgradedSentence ?? obj.nativeUpgrade ?? '');
    whyBetter = toCleanString(obj.whyBetter ?? obj.why_better ?? obj.upgradeReason ?? '');
    bonusTip = toCleanString(obj.bonusTip ?? obj.bonus_tip ?? obj.examTip ?? obj.tip ?? '');
  } else {
    rawScore = parseNumericScore(salvageJsonNumberField(jsonText, ['score', 'rating']));
    rawVerdict = salvageJsonStringField(jsonText, ['verdict', 'level']);
    grammarCheck = salvageJsonStringField(jsonText, ['grammarCheck', 'grammar_check']);
    issues = salvageJsonStringArrayField(jsonText, ['issues', 'problems', 'errors']);
    corrected = salvageJsonStringField(jsonText, ['corrected', 'correctedSentence']);
    upgraded = salvageJsonStringField(jsonText, ['upgraded', 'upgradedSentence', 'nativeUpgrade']);
    whyBetter = salvageJsonStringField(jsonText, ['whyBetter', 'why_better']);
    bonusTip = salvageJsonStringField(jsonText, ['bonusTip', 'bonus_tip', 'tip']);
  }

  const hasPayload = Boolean(
    rawScore !== null || grammarCheck || corrected || upgraded || whyBetter || bonusTip || issues.length > 0
  );
  if (!hasPayload) {
    return { ...empty, rawSummary };
  }

  const score =
    rawScore !== null
      ? rawScore
      : rawVerdict.includes('精准')
        ? 90
        : rawVerdict.includes('瑕疵')
          ? 74
          : rawVerdict.includes('雷区')
            ? 48
            : 0;
  const verdict = normalizeVerdict(rawVerdict, score);

  return {
    score,
    verdict,
    grammarCheck,
    issues,
    corrected,
    upgraded,
    whyBetter,
    bonusTip,
    rawSummary,
    parseOk: true
  };
}

/* ============================================================================
 * Phase 1B-2: Grammar Dojo — AI Variant Drill Generator & Parser
 * ============================================================================ */

export function buildGrammarVariantDrillMessages({
  topic,
  mistakeQuestion = null,
  count = 3,
  weakWords = [],
  tier = 'college'
} = {}) {
  const safeCount = Math.max(1, Math.min(5, Math.round(Number(count) || 3)));
  const topicObj = topic && typeof topic === 'object' ? topic : { title: toCleanString(topic) };
  const effectiveTier = VALID_GRAMMAR_TIERS.has(tier)
    ? tier
    : VALID_GRAMMAR_TIERS.has(topicObj.tier)
      ? topicObj.tier
      : VALID_GRAMMAR_TIERS.has(mistakeQuestion?.tier)
        ? mistakeQuestion.tier
        : 'college';
  const words = normalizeWordListInput(weakWords, 10);

  const systemPrompt = [
    '你是 LexiBlade 词锋语法道场的命题专家，擅长围绕目标语法考点设计高质量、无歧义、唯一正确答案的英语变式演练题。',
    '请严格遵守以下命题与输出规范：',
    `1. 精准命制 ${safeCount} 道变式题，题型仅限 "fill"（语境填空，题干含 ____ 空格，4 个短词/短语选项）或 "fix"（句式排雷，题干请学员选出语法完全正确的一项，4 个完整句子选项）。`,
    '2. 每题 options 必须为 4 个互不相同、非空的字符串，不要在选项里写 "A."/"B." 前缀；answer 必须为 0~3 的整数（0-based 索引，对应唯一正确答案）。',
    '3. 若提供了学员薄弱词，请在不生硬的前提下优先将其自然融入题干或选项语境。',
    '4. 先输出 1 句简明特训导语，再严格在回答末尾附一个 ```json 代码块（代码块后不要再补充任何文字），格式必须完全符合：',
    '```json',
    '{"intro":"一句话特训导语","questions":[{"skillKind":"fill","point":"考点短名","prompt":"含 ____ 的英文句或选出正确句题干","options":["A","B","C","D"],"answer":0,"explanation":"中文解析","quickHint":"≤24字判题口诀"}]}',
    '```'
  ].join('\n');

  const sections = [
    `目标难度梯队：${TIER_LABELS[effectiveTier] || effectiveTier}（tier=${effectiveTier}）`,
    `命制题数：${safeCount} 道`
  ];

  const topicLines = [];
  if (topicObj.title) topicLines.push(`语法专题：${toCleanString(topicObj.title)}`);
  if (topicObj.formula) topicLines.push(`核心公式：${toCleanString(topicObj.formula)}`);
  if (topicObj.mnemonic || topicObj.quickHint) {
    topicLines.push(`判题口诀：${toCleanString(topicObj.mnemonic || topicObj.quickHint)}`);
  }
  if (Array.isArray(topicObj.signalWords) && topicObj.signalWords.length > 0) {
    topicLines.push(`高频信号词：${topicObj.signalWords.slice(0, 8).join(' / ')}`);
  }
  if (topicLines.length > 0) {
    sections.push(topicLines.join('\n'));
  }

  if (mistakeQuestion && typeof mistakeQuestion === 'object') {
    const mqLines = ['原错题参考（请换全新语境、保持同一核心语法考点命制变式，不要照抄原题）：'];
    if (mistakeQuestion.point) mqLines.push(`原考点：${toCleanString(mistakeQuestion.point)}`);
    if (mistakeQuestion.prompt) mqLines.push(`原题干：${toCleanString(mistakeQuestion.prompt)}`);
    if (Array.isArray(mistakeQuestion.options) && mistakeQuestion.options.length > 0) {
      mqLines.push(`原选项：${mistakeQuestion.options.join(' | ')}`);
      if (typeof mistakeQuestion.answer === 'number' && mistakeQuestion.options[mistakeQuestion.answer]) {
        mqLines.push(`原正确项：${mistakeQuestion.options[mistakeQuestion.answer]}`);
      }
    }
    if (mistakeQuestion.explanation) mqLines.push(`原解析：${toCleanString(mistakeQuestion.explanation)}`);
    sections.push(mqLines.join('\n'));
  }

  if (words.length > 0) {
    sections.push(
      `建议自然融入的学员薄弱词：${words.map((w) => (w.zh ? `${w.word}(${w.zh})` : w.word)).join(', ')}`
    );
  }

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: sections.join('\n\n') }
  ];
}

function inferVariantSkillKind(rawKind, prompt, options) {
  const k = String(rawKind || '').trim().toLowerCase();
  if (k === 'fill' || k === 'cloze' || k === 'blank') return 'fill';
  if (k === 'fix' || k === 'error' || k === 'correction' || k === 'polish') return 'fix';
  if (/_{2,}|（\s*）|\(\s*\)/.test(prompt)) return 'fill';
  if (/正确|无语病|错误|排雷/.test(prompt)) return 'fix';
  const sentenceLikeCount = options.filter((o) => o.split(/\s+/).length >= 5).length;
  return sentenceLikeCount >= 3 ? 'fix' : 'fill';
}

export function parseGrammarVariantDrillOutput(
  rawText,
  { topicId = null, tier = 'college', defaultPoint = '' } = {}
) {
  const raw = String(rawText || '');
  if (!raw.trim()) {
    return { intro: '', questions: [], parseOk: false };
  }

  const effectiveTier = VALID_GRAMMAR_TIERS.has(tier) ? tier : 'college';
  const safeTopicSlug = String(topicId || 'general').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'general';
  const { jsonText, storyMd } = extractTrailingJsonSection(raw);

  let intro = '';
  let rawQuestions = [];

  if (jsonText) {
    const parsed = tryParseJson(jsonText);
    if (Array.isArray(parsed)) {
      rawQuestions = parsed;
    } else if (parsed && typeof parsed === 'object') {
      intro = toCleanString(parsed.intro || parsed.summary || '');
      if (Array.isArray(parsed.questions)) {
        rawQuestions = parsed.questions;
      } else if (Array.isArray(parsed.items)) {
        rawQuestions = parsed.items;
      } else if (parsed.prompt && Array.isArray(parsed.options)) {
        rawQuestions = [parsed];
      }
    } else {
      intro = salvageJsonStringField(jsonText, ['intro', 'summary']);
      const qIdx = jsonText.indexOf('"questions"');
      const slice = qIdx >= 0 ? jsonText.slice(qIdx) : jsonText;
      rawQuestions = salvageObjectsFromFragment(slice).filter(
        (obj) => obj && typeof obj.prompt === 'string' && Array.isArray(obj.options)
      );
    }
  }

  if (!intro && storyMd) {
    intro = stripDangerousMarkup(storyMd).split(/\r?\n/)[0].trim().slice(0, 120);
  }

  const stamp = Date.now().toString(36);
  const questions = [];
  const seenPrompts = new Set();

  for (const entry of rawQuestions) {
    if (!entry || typeof entry !== 'object') continue;
    const prompt = toCleanString(entry.prompt || entry.question || entry.stem || '');
    if (!prompt) continue;

    if (!Array.isArray(entry.options) || entry.options.length < 4) continue;
    const rawOptions = entry.options.slice(0, 4).map((o) => toCleanString(o));
    const cleanedOptions = [];
    const optSeen = new Set();
    let optionsValid = true;
    for (const rawOpt of rawOptions) {
      const opt = stripOptionPrefix(rawOpt);
      if (!opt) {
        optionsValid = false;
        break;
      }
      const optKey = opt.toLowerCase();
      if (optSeen.has(optKey)) {
        optionsValid = false;
        break;
      }
      optSeen.add(optKey);
      cleanedOptions.push(opt);
    }
    if (!optionsValid || cleanedOptions.length !== 4) continue;

    const rawAnswer =
      entry.answer ??
      entry.answerIndex ??
      entry.correctIndex ??
      entry.correctAnswer ??
      entry.correct;
    const answer = resolveAnswerIndex(rawAnswer, cleanedOptions, rawOptions);
    if (answer < 0 || answer > 3) continue;

    const promptSig = `${prompt.toLowerCase()}::${cleanedOptions.join('|').toLowerCase()}`;
    if (seenPrompts.has(promptSig)) continue;
    seenPrompts.add(promptSig);

    const skillKind = inferVariantSkillKind(entry.skillKind || entry.kind || entry.type, prompt, cleanedOptions);
    const point = toCleanString(entry.point || entry.grammarPoint || defaultPoint || '同考点变式');
    const explanation = toCleanString(entry.explanation || entry.analysis || entry.reason || '');
    const quickHint = toCleanString(entry.quickHint || entry.quick_hint || entry.hint || entry.tip || '').slice(0, 48);

    aiVariantSeqCounter += 1;
    const id = `ai-var-${safeTopicSlug}-${stamp}-${aiVariantSeqCounter}`;

    questions.push({
      id,
      key: id,
      tier: effectiveTier,
      topicId: topicId || null,
      skillKind,
      point,
      prompt,
      options: cleanedOptions,
      answer,
      explanation,
      quickHint,
      isAiGenerated: true
    });

    if (questions.length >= 5) break;
  }

  return {
    intro,
    questions,
    parseOk: questions.length > 0
  };
}

/* ============================================================================
 * Phase 1B-3: Grammar Dojo — Deep Mistake Explain Builder & Parser
 * ============================================================================ */

export function buildGrammarMistakeExplainMessages({
  question,
  topic = null,
  tier = 'college'
} = {}) {
  const q = question && typeof question === 'object' ? question : { prompt: toCleanString(question) };
  const effectiveTier = VALID_GRAMMAR_TIERS.has(tier)
    ? tier
    : VALID_GRAMMAR_TIERS.has(q.tier)
      ? q.tier
      : 'college';
  const topicObj = topic && typeof topic === 'object' ? topic : null;

  const systemPrompt = [
    '你是 LexiBlade 词锋语法道场的错题诊断专家，擅长精准定位中国学习者的母语负迁移干扰源，并提炼考场 3 秒秒杀判题步骤。',
    '请严格遵守以下输出结构：',
    '1. 先用简明清晰的中文流式正文（约 80~160 字）拆解本题的中文母语干扰源、3 秒秒杀判题步骤，并给出一组“中式错句 vs 地道正句”类比。',
    '2. 严格在回答末尾附一个 ```json 代码块（代码块后不要再补充任何文字），格式必须完全符合：',
    '```json',
    '{"interference":"中文母语干扰源","fastRule":"3秒秒杀判题步","contrastWrong":"类比错句","contrastRight":"类比正句"}',
    '```'
  ].join('\n');

  const sections = [`难度梯队：${TIER_LABELS[effectiveTier] || effectiveTier}`];
  if (topicObj?.title) {
    const tParts = [`所属专题：${toCleanString(topicObj.title)}`];
    if (topicObj.formula) tParts.push(`核心公式：${toCleanString(topicObj.formula)}`);
    sections.push(tParts.join('\n'));
  }

  const qLines = [];
  if (q.skillKind) qLines.push(`题型：${q.skillKind}`);
  if (q.point) qLines.push(`考点：${toCleanString(q.point)}`);
  if (q.prompt) qLines.push(`题干：${toCleanString(q.prompt)}`);
  if (q.zh) qLines.push(`中文句意：${toCleanString(q.zh)}`);
  if (Array.isArray(q.options) && q.options.length > 0) {
    const optList = q.options.map((o, idx) => `${String.fromCharCode(65 + idx)}. ${toCleanString(o)}`).join(' | ');
    qLines.push(`选项：${optList}`);
    if (typeof q.answer === 'number' && q.options[q.answer]) {
      qLines.push(`正确答案：${String.fromCharCode(65 + q.answer)}. ${toCleanString(q.options[q.answer])}`);
    }
  } else if (Array.isArray(q.chunks) && q.chunks.length > 0) {
    qLines.push(`正确语序：${q.chunks.join(' ')}`);
  }
  if (q.explanation) qLines.push(`已有基础解析（请深化拆解而非复述）：${toCleanString(q.explanation)}`);
  sections.push(qLines.join('\n'));

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: sections.join('\n\n') }
  ];
}

export function parseGrammarMistakeExplainOutput(rawText) {
  const empty = {
    summaryMd: '',
    interference: '',
    fastRule: '',
    contrastWrong: '',
    contrastRight: '',
    parseOk: false
  };
  const raw = String(rawText || '');
  if (!raw.trim()) return empty;

  const { jsonText, storyMd } = extractTrailingJsonSection(raw);
  const summaryMd = stripDangerousMarkup(storyMd).trim();
  if (!jsonText) {
    return { ...empty, summaryMd };
  }

  const parsed = tryParseJson(jsonText);
  const obj = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;

  let interference = '';
  let fastRule = '';
  let contrastWrong = '';
  let contrastRight = '';

  if (obj) {
    interference = toCleanString(obj.interference ?? obj.motherTongueInterference ?? obj.l1Interference ?? obj.cause ?? '');
    fastRule = toCleanString(obj.fastRule ?? obj.fast_rule ?? obj.quickRule ?? obj.rule ?? '');
    contrastWrong = toCleanString(obj.contrastWrong ?? obj.contrast_wrong ?? obj.wrongExample ?? obj.wrong ?? '');
    contrastRight = toCleanString(obj.contrastRight ?? obj.contrast_right ?? obj.rightExample ?? obj.right ?? '');
  } else {
    interference = salvageJsonStringField(jsonText, ['interference', 'motherTongueInterference', 'cause']);
    fastRule = salvageJsonStringField(jsonText, ['fastRule', 'fast_rule', 'quickRule']);
    contrastWrong = salvageJsonStringField(jsonText, ['contrastWrong', 'contrast_wrong', 'wrongExample']);
    contrastRight = salvageJsonStringField(jsonText, ['contrastRight', 'contrast_right', 'rightExample']);
  }

  const parseOk = Boolean(interference || fastRule || (contrastWrong && contrastRight));
  return {
    summaryMd,
    interference,
    fastRule,
    contrastWrong,
    contrastRight,
    parseOk
  };
}

/* ============================================================================
 * Phase 1B-4: Scenario Studio — Classic 8 Scenarios Free Reply Coach
 * ============================================================================ */

export function buildScenarioFreeReplyMessages({
  scenario,
  turn,
  userReply,
  history = []
} = {}) {
  const sc = scenario && typeof scenario === 'object' ? scenario : {};
  const t = turn && typeof turn === 'object' ? turn : {};
  const npcName = toCleanString(sc.npcName || 'Coach');
  const npcRole = toCleanString(sc.npcRole || 'Conversation Partner');
  const replyText = toCleanString(userReply);
  const histLines = formatHistoryLines(history, 6);

  const systemPrompt = [
    `你是 LexiBlade 词锋场景实战剧场的沉浸式 NPC（${npcName}，${npcRole}），同时兼任幕后母语表达教练。`,
    '请严格遵守以下输出结构：',
    '1. 先用 1~2 句自然、贴合人设的英文直接作为 NPC 承接学习者的话（用于流式实时展示）。',
    '2. 严格在回答末尾附一个 ```json 代码块（代码块后不要再补充任何文字），格式必须完全符合：',
    '```json',
    '{"npcFollowUpEn":"NPC自然接话英文(1-2句)","npcFollowUpZh":"中文译文","communicativeScore":85,"naturalnessScore":80,"usedTargetWord":true,"feedback":"中文精准点评(≤60字)","fixes":["具体纠偏1"],"nativeUpgrade":"母语级更地道改写英文","nativeUpgradeZh":"中文译文"}',
    '```',
    '3. communicativeScore（沟通达意度）和 naturalnessScore（表达地道度）为 0~100 整数；usedTargetWord 为布尔值，准确判断学习者是否使用了本轮目标词（含合理词形变化）；若表达已很自然，fixes 可为空数组 []。'
  ].join('\n');

  const sections = [];
  const scLines = [];
  if (sc.title) scLines.push(`场景：${toCleanString(sc.title)}`);
  if (sc.setting) scLines.push(`地点：${toCleanString(sc.setting)}`);
  if (sc.goal) scLines.push(`本场沟通目标：${toCleanString(sc.goal)}`);
  scLines.push(`NPC 人设：${npcName}（${npcRole}）`);
  sections.push(scLines.join('\n'));

  if (histLines.length > 0) {
    sections.push(`最近对话上下文：\n${histLines.join('\n')}`);
  }

  const turnLines = [];
  if (t.npcLine) turnLines.push(`当前回合 NPC 台词：${toCleanString(t.npcLine)}`);
  if (t.promptHint) turnLines.push(`当前回合沟通任务：${toCleanString(t.promptHint)}`);
  if (t.targetWord) turnLines.push(`本轮目标词：${toCleanString(t.targetWord)}`);
  if (t.grammarPoint) turnLines.push(`推荐语法点：${toCleanString(t.grammarPoint)}`);
  if (turnLines.length > 0) {
    sections.push(turnLines.join('\n'));
  }

  sections.push(`学习者本轮自由开口回复：\n${replyText || '（未提供回复）'}`);

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: sections.join('\n\n') }
  ];
}

export function parseScenarioFreeReplyOutput(
  rawText,
  { targetWord = '', userReply = '' } = {}
) {
  const empty = {
    npcFollowUpEn: '',
    npcFollowUpZh: '',
    communicativeScore: 0,
    naturalnessScore: 0,
    usedTargetWord: false,
    feedback: '',
    fixes: [],
    nativeUpgrade: '',
    nativeUpgradeZh: '',
    parseOk: false
  };
  const raw = String(rawText || '');
  if (!raw.trim()) return empty;

  const { jsonText, storyMd } = extractTrailingJsonSection(raw);
  const cleanStory = stripDangerousMarkup(storyMd).trim();

  const parsed = jsonText ? tryParseJson(jsonText) : null;
  const obj = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;

  let npcFollowUpEn = '';
  let npcFollowUpZh = '';
  let commScoreRaw = null;
  let natScoreRaw = null;
  let modelUsedTarget = null;
  let feedback = '';
  let fixes = [];
  let nativeUpgrade = '';
  let nativeUpgradeZh = '';

  if (obj) {
    npcFollowUpEn = toCleanString(obj.npcFollowUpEn ?? obj.npc_follow_up_en ?? obj.npcReplyEn ?? obj.followUpEn ?? '');
    npcFollowUpZh = toCleanString(obj.npcFollowUpZh ?? obj.npc_follow_up_zh ?? obj.npcReplyZh ?? obj.followUpZh ?? '');
    commScoreRaw = parseNumericScore(obj.communicativeScore ?? obj.communicative_score ?? obj.commScore);
    natScoreRaw = parseNumericScore(obj.naturalnessScore ?? obj.naturalness_score ?? obj.natScore);
    modelUsedTarget = parseOptionalBoolean(obj.usedTargetWord ?? obj.used_target_word);
    feedback = toCleanString(obj.feedback ?? obj.comment ?? obj.review ?? '');
    fixes = toCleanStringArray(obj.fixes ?? obj.issues ?? obj.corrections ?? []);
    nativeUpgrade = toCleanString(obj.nativeUpgrade ?? obj.native_upgrade ?? obj.upgraded ?? '');
    nativeUpgradeZh = toCleanString(obj.nativeUpgradeZh ?? obj.native_upgrade_zh ?? obj.upgradedZh ?? '');
  } else if (jsonText) {
    npcFollowUpEn = salvageJsonStringField(jsonText, ['npcFollowUpEn', 'npc_follow_up_en', 'npcReplyEn']);
    npcFollowUpZh = salvageJsonStringField(jsonText, ['npcFollowUpZh', 'npc_follow_up_zh', 'npcReplyZh']);
    commScoreRaw = parseNumericScore(salvageJsonNumberField(jsonText, ['communicativeScore', 'communicative_score']));
    natScoreRaw = parseNumericScore(salvageJsonNumberField(jsonText, ['naturalnessScore', 'naturalness_score']));
    modelUsedTarget = salvageJsonBooleanField(jsonText, ['usedTargetWord', 'used_target_word']);
    feedback = salvageJsonStringField(jsonText, ['feedback', 'comment']);
    fixes = salvageJsonStringArrayField(jsonText, ['fixes', 'issues']);
    nativeUpgrade = salvageJsonStringField(jsonText, ['nativeUpgrade', 'native_upgrade']);
    nativeUpgradeZh = salvageJsonStringField(jsonText, ['nativeUpgradeZh', 'native_upgrade_zh']);
  }

  if (!npcFollowUpEn && cleanStory) {
    npcFollowUpEn = cleanStory;
  }

  // Cross-check usedTargetWord locally when targetWord & userReply are available
  const cleanTarget = cleanCandidateWord(targetWord);
  const cleanReply = String(userReply || '').trim();
  let usedTargetWord = false;
  if (cleanTarget && cleanReply) {
    usedTargetWord = matchesTargetWord(cleanReply, cleanTarget);
  } else {
    usedTargetWord = Boolean(modelUsedTarget);
  }

  const hasStructured = Boolean(
    obj ||
      commScoreRaw !== null ||
      natScoreRaw !== null ||
      feedback ||
      nativeUpgrade ||
      npcFollowUpZh
  );

  const parseOk = Boolean(npcFollowUpEn && hasStructured);

  return {
    npcFollowUpEn,
    npcFollowUpZh,
    communicativeScore: commScoreRaw !== null ? commScoreRaw : 0,
    naturalnessScore: natScoreRaw !== null ? natScoreRaw : 0,
    usedTargetWord,
    feedback,
    fixes,
    nativeUpgrade,
    nativeUpgradeZh,
    parseOk
  };
}

/* ============================================================================
 * Phase 1B-5: Scenario Studio — Custom AI Roleplay Scenario Starter
 * ============================================================================ */

export function buildCustomScenarioStartMessages({
  customTopic,
  levelTag = 'L2',
  weakWords = [],
  textbookName = ''
} = {}) {
  const topicText = toCleanString(customTopic) || '海外日常生活真实英语沟通';
  const safeLevel = toCleanString(levelTag, 'L2');
  const words = normalizeWordListInput(weakWords, 10);

  const systemPrompt = [
    '你是 LexiBlade 词锋的沉浸式英语情景剧场导演，擅长围绕用户指定的任意主题构建真实、有代入感的多轮角色扮演开局。',
    '请严格遵守以下输出结构：',
    '1. 先用 1 句简短中文介绍剧场设定（用于流式展示）。',
    '2. 严格在回答末尾附一个 ```json 代码块（代码块后不要再补充任何文字），格式必须完全符合：',
    '```json',
    '{"title":"≤16字中文场景名","enTitle":"English Title","setting":"场景地点","goal":"本场沟通目标","npcName":"英文人名","npcRole":"角色身份","npcInitials":"2字母缩写","openingEn":"NPC开场白英文(1-2句)","openingZh":"中文译文","hintZh":"提示用户第一轮如何回应","vocabWords":[{"word":"英文词","pos":"v./n./adj.","phonetic":"/…/","zh":"简明中文","collocation":"高频搭配"}]}',
    '```',
    '3. vocabWords 精选 5 个核心目标词（合法英文词或短语，不可重复）；若提供了学员薄弱词，请优先自然融入 2~3 个相关薄弱词。'
  ].join('\n');

  const sections = [
    `定制剧场主题：${topicText}`,
    `语言难度标签：${safeLevel}`
  ];
  if (textbookName) {
    sections.push(`参考词书水平：${toCleanString(textbookName)}`);
  }
  if (words.length > 0) {
    sections.push(
      `学员错词本优先融入候选词（请尽量将 2~3 个自然纳入 vocabWords）：${words
        .map((w) => (w.zh ? `${w.word}(${w.zh})` : w.word))
        .join(', ')}`
    );
  }

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: sections.join('\n\n') }
  ];
}

export function parseCustomScenarioStartOutput(rawText) {
  const empty = {
    title: '',
    enTitle: '',
    setting: '',
    goal: '',
    npcName: '',
    npcRole: '',
    npcInitials: 'AI',
    openingEn: '',
    openingZh: '',
    hintZh: '',
    vocabWords: [],
    parseOk: false
  };
  const raw = String(rawText || '');
  if (!raw.trim()) return empty;

  const { jsonText } = extractTrailingJsonSection(raw);
  if (!jsonText) return empty;

  const parsed = tryParseJson(jsonText);
  const obj = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;

  let title = '';
  let enTitle = '';
  let setting = '';
  let goal = '';
  let npcName = '';
  let npcRole = '';
  let rawInitials = '';
  let openingEn = '';
  let openingZh = '';
  let hintZh = '';
  let rawVocab = [];

  if (obj) {
    title = toCleanString(obj.title ?? obj.name ?? '');
    enTitle = toCleanString(obj.enTitle ?? obj.en_title ?? obj.englishTitle ?? '');
    setting = toCleanString(obj.setting ?? obj.location ?? obj.place ?? '');
    goal = toCleanString(obj.goal ?? obj.objective ?? obj.task ?? '');
    npcName = toCleanString(obj.npcName ?? obj.npc_name ?? '');
    npcRole = toCleanString(obj.npcRole ?? obj.npc_role ?? obj.role ?? '');
    rawInitials = toCleanString(obj.npcInitials ?? obj.npc_initials ?? '');
    openingEn = toCleanString(obj.openingEn ?? obj.opening_en ?? obj.npcLine ?? obj.opening ?? '');
    openingZh = toCleanString(obj.openingZh ?? obj.opening_zh ?? obj.npcZh ?? '');
    hintZh = toCleanString(obj.hintZh ?? obj.hint_zh ?? obj.promptHint ?? obj.hint ?? '');
    if (Array.isArray(obj.vocabWords)) {
      rawVocab = obj.vocabWords;
    } else if (Array.isArray(obj.vocab_words)) {
      rawVocab = obj.vocab_words;
    } else if (Array.isArray(obj.words)) {
      rawVocab = obj.words;
    }
  } else {
    title = salvageJsonStringField(jsonText, ['title', 'name']);
    enTitle = salvageJsonStringField(jsonText, ['enTitle', 'en_title']);
    setting = salvageJsonStringField(jsonText, ['setting', 'location']);
    goal = salvageJsonStringField(jsonText, ['goal', 'objective']);
    npcName = salvageJsonStringField(jsonText, ['npcName', 'npc_name']);
    npcRole = salvageJsonStringField(jsonText, ['npcRole', 'npc_role']);
    rawInitials = salvageJsonStringField(jsonText, ['npcInitials', 'npc_initials']);
    openingEn = salvageJsonStringField(jsonText, ['openingEn', 'opening_en', 'npcLine']);
    openingZh = salvageJsonStringField(jsonText, ['openingZh', 'opening_zh']);
    hintZh = salvageJsonStringField(jsonText, ['hintZh', 'hint_zh', 'promptHint']);
    const vocabIdx = jsonText.indexOf('"vocabWords"');
    const slice = vocabIdx >= 0 ? jsonText.slice(vocabIdx) : jsonText;
    rawVocab = salvageObjectsFromFragment(slice).filter((entry) => entry && typeof entry.word === 'string');
  }

  const seenWords = new Set();
  const vocabWords = [];
  for (const entry of rawVocab) {
    if (!entry || typeof entry !== 'object') continue;
    const word = cleanCandidateWord(entry.word || entry.en || '');
    if (!word || !VALID_WORD_RE.test(word)) continue;
    const lower = word.toLowerCase();
    if (seenWords.has(lower)) continue;
    seenWords.add(lower);

    vocabWords.push({
      word,
      pos: toCleanString(entry.pos || ''),
      phonetic: toCleanString(entry.phonetic || entry.ipa || ''),
      zh: toCleanString(entry.zh || entry.meaning || entry.cn || entry.definition || entry.translation || ''),
      collocation: toCleanString(entry.collocation || entry.phrase || entry.example || '')
    });
    if (vocabWords.length >= 6) break;
  }

  const npcInitials = normalizeNpcInitials(rawInitials, npcName);
  const parseOk = Boolean(openingEn);

  return {
    title: title || (parseOk ? 'AI 定制实战剧场' : ''),
    enTitle,
    setting,
    goal,
    npcName: npcName || (parseOk ? 'Alex Morgan' : ''),
    npcRole,
    npcInitials,
    openingEn,
    openingZh,
    hintZh,
    vocabWords,
    parseOk
  };
}

/* ============================================================================
 * Phase 1B-6: Scenario Studio — Custom AI Roleplay Multi-Turn Continuation
 * ============================================================================ */

export function buildCustomScenarioTurnMessages({
  customScenario,
  history = [],
  userReply,
  turnNumber = 1,
  maxTurns = 5
} = {}) {
  const sc = customScenario && typeof customScenario === 'object' ? customScenario : {};
  const safeMax = Math.max(1, Math.min(12, Math.round(Number(maxTurns) || 5)));
  const safeTurn = Math.max(1, Math.round(Number(turnNumber) || 1));
  const isFinalTurn = safeTurn >= safeMax;

  const npcName = toCleanString(sc.npcName || 'Alex');
  const npcRole = toCleanString(sc.npcRole || 'Roleplay Partner');
  const vocabList = normalizeWordListInput(sc.vocabWords || [], 8);
  const histLines = formatHistoryLines(history, 10);
  const replyText = toCleanString(userReply);

  const systemPrompt = [
    `你是 LexiBlade 词锋定制剧场的沉浸式 NPC（${npcName}，${npcRole}），同时兼任幕后英语口语教练。`,
    '请严格遵守以下输出结构：',
    '1. 先用 1~2 句自然连贯的英文输出 NPC 对学习者本轮回复的续演应答（用于流式实时展示）。',
    '2. 严格在回答末尾附一个 ```json 代码块（代码块后不要再补充任何文字），格式必须完全符合：',
    '```json',
    '{"npcReplyEn":"NPC续演回复英文","npcReplyZh":"中文译文","nextHintZh":"下一轮沟通提示(收尾轮可空)","communicativeScore":86,"naturalnessScore":82,"feedback":"本轮中文微评","fixes":["纠偏项"],"nativeUpgrade":"母语升格表达","nativeUpgradeZh":"中文译文","matchedWords":["命中的目标词"],"isClosing":false}',
    '```',
    isFinalTurn
      ? '3. 当前已是本场最后一轮，请让 NPC 自然、礼貌地完成对话收尾，并将 isClosing 设为 true，nextHintZh 置为空字符串 ""。'
      : '3. 请自然推进剧情，并在 nextHintZh 中用简明中文提示学习者下一轮的沟通方向；若对话尚未结束，isClosing 为 false。'
  ].join('\n');

  const sections = [];
  const scLines = [];
  if (sc.title) scLines.push(`定制场景：${toCleanString(sc.title)}`);
  if (sc.setting) scLines.push(`地点：${toCleanString(sc.setting)}`);
  if (sc.goal) scLines.push(`本场目标：${toCleanString(sc.goal)}`);
  scLines.push(`NPC 人设：${npcName}（${npcRole}）`);
  scLines.push(`当前进度：第 ${safeTurn} / ${safeMax} 轮${isFinalTurn ? '（收尾轮）' : ''}`);
  sections.push(scLines.join('\n'));

  if (vocabList.length > 0) {
    sections.push(
      `本场目标词清单（请检测学习者本轮命中了哪些）：${vocabList
        .map((w) => (w.zh ? `${w.word}(${w.zh})` : w.word))
        .join(', ')}`
    );
  }

  if (histLines.length > 0) {
    sections.push(`历史对话记录：\n${histLines.join('\n')}`);
  }

  sections.push(`学习者第 ${safeTurn} 轮回复：\n${replyText || '（未提供回复）'}`);

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: sections.join('\n\n') }
  ];
}

export function parseCustomScenarioTurnOutput(
  rawText,
  { vocabWords = [], userReply = '', turnNumber = 1, maxTurns = 5 } = {}
) {
  const safeMax = Math.max(1, Math.round(Number(maxTurns) || 5));
  const safeTurn = Math.max(1, Math.round(Number(turnNumber) || 1));
  const forcedClosing = safeTurn >= safeMax;

  const empty = {
    npcReplyEn: '',
    npcReplyZh: '',
    nextHintZh: '',
    communicativeScore: 0,
    naturalnessScore: 0,
    feedback: '',
    fixes: [],
    nativeUpgrade: '',
    nativeUpgradeZh: '',
    matchedWords: [],
    isClosing: forcedClosing,
    parseOk: false
  };
  const raw = String(rawText || '');
  if (!raw.trim()) return empty;

  const { jsonText, storyMd } = extractTrailingJsonSection(raw);
  const cleanStory = stripDangerousMarkup(storyMd).trim();

  const parsed = jsonText ? tryParseJson(jsonText) : null;
  const obj = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;

  let npcReplyEn = '';
  let npcReplyZh = '';
  let nextHintZh = '';
  let commScoreRaw = null;
  let natScoreRaw = null;
  let feedback = '';
  let fixes = [];
  let nativeUpgrade = '';
  let nativeUpgradeZh = '';
  let modelMatched = [];
  let modelClosing = null;

  if (obj) {
    npcReplyEn = toCleanString(obj.npcReplyEn ?? obj.npc_reply_en ?? obj.npcFollowUpEn ?? obj.replyEn ?? '');
    npcReplyZh = toCleanString(obj.npcReplyZh ?? obj.npc_reply_zh ?? obj.npcFollowUpZh ?? obj.replyZh ?? '');
    nextHintZh = toCleanString(obj.nextHintZh ?? obj.next_hint_zh ?? obj.hintZh ?? '');
    commScoreRaw = parseNumericScore(obj.communicativeScore ?? obj.communicative_score ?? obj.commScore);
    natScoreRaw = parseNumericScore(obj.naturalnessScore ?? obj.naturalness_score ?? obj.natScore);
    feedback = toCleanString(obj.feedback ?? obj.comment ?? obj.review ?? '');
    fixes = toCleanStringArray(obj.fixes ?? obj.issues ?? obj.corrections ?? []);
    nativeUpgrade = toCleanString(obj.nativeUpgrade ?? obj.native_upgrade ?? obj.upgraded ?? '');
    nativeUpgradeZh = toCleanString(obj.nativeUpgradeZh ?? obj.native_upgrade_zh ?? obj.upgradedZh ?? '');
    modelMatched = toCleanStringArray(obj.matchedWords ?? obj.matched_words ?? [], 12);
    modelClosing = parseOptionalBoolean(obj.isClosing ?? obj.is_closing ?? obj.closing);
  } else if (jsonText) {
    npcReplyEn = salvageJsonStringField(jsonText, ['npcReplyEn', 'npc_reply_en', 'npcFollowUpEn']);
    npcReplyZh = salvageJsonStringField(jsonText, ['npcReplyZh', 'npc_reply_zh', 'npcFollowUpZh']);
    nextHintZh = salvageJsonStringField(jsonText, ['nextHintZh', 'next_hint_zh', 'hintZh']);
    commScoreRaw = parseNumericScore(salvageJsonNumberField(jsonText, ['communicativeScore', 'communicative_score']));
    natScoreRaw = parseNumericScore(salvageJsonNumberField(jsonText, ['naturalnessScore', 'naturalness_score']));
    feedback = salvageJsonStringField(jsonText, ['feedback', 'comment']);
    fixes = salvageJsonStringArrayField(jsonText, ['fixes', 'issues']);
    nativeUpgrade = salvageJsonStringField(jsonText, ['nativeUpgrade', 'native_upgrade']);
    nativeUpgradeZh = salvageJsonStringField(jsonText, ['nativeUpgradeZh', 'native_upgrade_zh']);
    modelMatched = salvageJsonStringArrayField(jsonText, ['matchedWords', 'matched_words']);
    modelClosing = salvageJsonBooleanField(jsonText, ['isClosing', 'is_closing']);
  }

  if (!npcReplyEn && cleanStory) {
    npcReplyEn = cleanStory;
  }

  // Merge local case-insensitive/stem target word matches with model-reported matchedWords
  const normalizedVocab = normalizeWordListInput(vocabWords, 20);
  const canonicalByLower = new Map(normalizedVocab.map((v) => [v.word.toLowerCase(), v.word]));
  const mergedSeen = new Set();
  const matchedWords = [];

  const addMatched = (word) => {
    const cleaned = cleanCandidateWord(word);
    if (!cleaned) return;
    const lower = cleaned.toLowerCase();
    const canonical = canonicalByLower.get(lower) || cleaned;
    const key = canonical.toLowerCase();
    if (mergedSeen.has(key)) return;
    mergedSeen.add(key);
    matchedWords.push(canonical);
  };

  if (String(userReply || '').trim() && normalizedVocab.length > 0) {
    for (const v of normalizedVocab) {
      if (matchesTargetWord(userReply, v.word)) {
        addMatched(v.word);
      }
    }
  }
  for (const reported of modelMatched) {
    const cleaned = cleanCandidateWord(reported);
    if (!cleaned || !VALID_WORD_RE.test(cleaned)) continue;
    addMatched(cleaned);
  }

  const isClosing = forcedClosing || Boolean(modelClosing);
  const hasStructured = Boolean(
    obj ||
      commScoreRaw !== null ||
      natScoreRaw !== null ||
      feedback ||
      nativeUpgrade ||
      npcReplyZh ||
      nextHintZh
  );

  const parseOk = Boolean(npcReplyEn && hasStructured);

  return {
    npcReplyEn,
    npcReplyZh,
    nextHintZh: isClosing ? '' : nextHintZh,
    communicativeScore: commScoreRaw !== null ? commScoreRaw : 0,
    naturalnessScore: natScoreRaw !== null ? natScoreRaw : 0,
    feedback,
    fixes,
    nativeUpgrade,
    nativeUpgradeZh,
    matchedWords,
    isClosing,
    parseOk
  };
}

/* ============================================================================
 * Phase 3: Full-Scene AI Tutor Chat Builders & Helpers
 * ============================================================================ */

const TUTOR_VIEW_LABELS = Object.freeze({
  lobby: '备战大厅',
  arena: '竞技场',
  grammar: '语法道场',
  scenarios: '场景实战',
  campaign: '闯关地图',
  review: '复习曲线',
  mistakes: '错词熔炉',
  report: '战后复盘',
  custom: '自定义词单',
  daily: '每日同卷'
});

const TUTOR_MAX_CONTEXT_CHARS = 450;
const TUTOR_MAX_HISTORY_ITEMS = 12;
const TUTOR_MAX_MESSAGE_CHARS = 2000;
const TUTOR_MAX_SPEAKABLE_CHARS = 220;

function trimCompact(text, maxLen = 40) {
  const s = toCleanString(text).replace(/\s+/g, ' ');
  if (!s) return '';
  if (s.length <= maxLen) return s;
  return `${s.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

function resolveTutorViewLabel(context) {
  if (!context || typeof context !== 'object') return '';
  const explicit = toCleanString(context.viewLabel || '');
  if (explicit) return explicit;
  const view = String(context.view || '').trim().toLowerCase();
  return TUTOR_VIEW_LABELS[view] || '';
}

function resolveTutorActiveWord(context) {
  const raw = context?.activeWord;
  if (!raw) return null;
  if (typeof raw === 'string') {
    const word = cleanCandidateWord(raw);
    return word ? { word, zh: '', phonetic: '', pos: '', example: '', exampleZh: '', lastWrong: '', wrongCount: 0 } : null;
  }
  if (typeof raw !== 'object') return null;
  const word = cleanCandidateWord(raw.word || raw.en || raw.headword || '');
  if (!word) return null;
  return {
    word,
    zh: toCleanString(raw.zh || raw.meaning || raw.cn || raw.translation || ''),
    phonetic: toCleanString(raw.phonetic || raw.ipa || ''),
    pos: toCleanString(raw.pos || ''),
    example: toCleanString(raw.example || raw.sentence || ''),
    exampleZh: toCleanString(raw.exampleZh || raw.example_zh || raw.exampleCn || ''),
    lastWrong: toCleanString(raw.lastWrong || raw.lastTyped || raw.wrongInput || ''),
    wrongCount: Math.max(0, Math.floor(Number(raw.wrongCount ?? raw.mistakes ?? 0) || 0))
  };
}

function resolveTutorGrammarMeta(context) {
  if (!context || typeof context !== 'object') return { title: '', formula: '' };
  const g = context.grammar && typeof context.grammar === 'object' ? context.grammar : {};
  const title = toCleanString(
    context.grammarTopic || context.grammarTitle || context.grammarModule || g.title || g.topic || ''
  );
  const formula = toCleanString(context.grammarFormula || g.formula || '');
  return { title, formula };
}

function resolveTutorScenarioMeta(context) {
  if (!context || typeof context !== 'object') return { title: '', prompt: '' };
  const sc = context.scenario && typeof context.scenario === 'object' ? context.scenario : {};
  const title = toCleanString(context.scenarioTitle || sc.title || '');
  const prompt = toCleanString(
    context.scenarioPrompt || context.scenarioHint || context.scenarioLine || sc.prompt || sc.hint || ''
  );
  return { title, prompt };
}

function resolveTutorMistakeList(context, limit = 4) {
  if (!context || typeof context !== 'object') return [];
  const rawList = Array.isArray(context.topMistakes) && context.topMistakes.length
    ? context.topMistakes
    : Array.isArray(context.weakWords) && context.weakWords.length
      ? context.weakWords
      : [];
  const seen = new Set();
  const out = [];
  for (const item of rawList) {
    const word = cleanCandidateWord(typeof item === 'string' ? item : item?.word || item?.en || '');
    if (!word) continue;
    const low = word.toLowerCase();
    if (seen.has(low)) continue;
    seen.add(low);
    const zh = typeof item === 'object' ? trimCompact(item?.zh || item?.meaning || '', 12) : '';
    const lastWrong = typeof item === 'object' ? trimCompact(item?.lastWrong || '', 20) : '';
    out.push({ word, zh, lastWrong });
    if (out.length >= limit) break;
  }
  return out;
}

function buildCompactTutorContextSummary(context) {
  if (!context || typeof context !== 'object') return '';

  const lines = [];
  const viewLabel = resolveTutorViewLabel(context);
  const textbookName = trimCompact(context.textbookName || '', 24);
  const unitName = trimCompact(context.unitName || '', 24);
  const activeWord = resolveTutorActiveWord(context);
  const grammar = resolveTutorGrammarMeta(context);
  const scenario = resolveTutorScenarioMeta(context);
  const mistakes = resolveTutorMistakeList(context, 4);

  const locParts = [];
  if (viewLabel) locParts.push(`场景:${viewLabel}`);
  if (textbookName) locParts.push(`教材:${textbookName}${unitName ? `/${unitName}` : ''}`);
  else if (unitName) locParts.push(`单元:${unitName}`);
  if (locParts.length) lines.push(locParts.join(' | '));

  if (activeWord) {
    const wp = [`聚焦词:${activeWord.word}`];
    if (activeWord.pos) wp.push(trimCompact(activeWord.pos, 10));
    if (activeWord.phonetic) wp.push(trimCompact(activeWord.phonetic, 26));
    if (activeWord.zh) wp.push(`义:${trimCompact(activeWord.zh, 26)}`);
    if (activeWord.lastWrong) wp.push(`曾误拼:${trimCompact(activeWord.lastWrong, 24)}`);
    lines.push(wp.join(' '));
    if (activeWord.example) {
      lines.push(`词例:${trimCompact(activeWord.example, 95)}`);
    }
  }

  if (grammar.title || grammar.formula) {
    const gp = [];
    if (grammar.title) gp.push(`语法:${trimCompact(grammar.title, 36)}`);
    if (grammar.formula) gp.push(`公式:${trimCompact(grammar.formula, 70)}`);
    lines.push(gp.join(' | '));
  }

  if (scenario.title || scenario.prompt) {
    const sp = [];
    if (scenario.title) sp.push(`情景:${trimCompact(scenario.title, 36)}`);
    if (scenario.prompt) sp.push(`提示:${trimCompact(scenario.prompt, 70)}`);
    lines.push(sp.join(' | '));
  }

  if (mistakes.length) {
    const mStr = mistakes
      .map((m) => (m.zh ? `${m.word}(${m.zh})` : m.word))
      .join(', ');
    lines.push(`高危错词:${mStr}`);
  } else if (Array.isArray(context.sessionWords) && context.sessionWords.length) {
    const sw = context.sessionWords
      .slice(0, 6)
      .map((item) => cleanCandidateWord(typeof item === 'string' ? item : item?.word || ''))
      .filter(Boolean);
    if (sw.length) {
      lines.push(`本局词:${sw.join(', ')}`);
    }
  }

  if (!lines.length) return '';

  // Strictly enforce <= 450 characters total to save user tokens
  let summary = lines.join('\n').trim();
  if (summary.length > TUTOR_MAX_CONTEXT_CHARS) {
    summary = `${summary.slice(0, TUTOR_MAX_CONTEXT_CHARS - 1).trimEnd()}…`;
  }
  return summary;
}

export function buildTutorChatMessages({
  history = [],
  userText = '',
  context = null,
  includeContext = true
} = {}) {
  const baseSystemLines = [
    '你是「词锋对决 LexiBlade」专属英语 AI 助教，擅长词根词缀拆解、近义词辨析、语法公式剖析、中式英语改写与地道例句。',
    '输出规范：',
    '1. 回答简洁直给、结构清晰，使用标准 Markdown（标题、列表、加粗、表格、引用块），杜绝废话和寒暄。',
    '2. 英文例句务必独立成行或使用 `> ` 引用块写出，便于学习者跟读和一键提取朗读；中文释义另起一行或用括号标注。',
    '3. 涉及拼写/语法纠错时，直指核心差异并给出简短好记的规律或口诀。'
  ];

  let systemContent = baseSystemLines.join('\n');
  if (includeContext && context && typeof context === 'object') {
    const ctxSummary = buildCompactTutorContextSummary(context);
    if (ctxSummary) {
      systemContent += `\n\n【当前学习语境】\n${ctxSummary}`;
    }
  }

  const validHistory = [];
  if (Array.isArray(history)) {
    for (const item of history) {
      if (!item || typeof item !== 'object') continue;
      const role = item.role === 'assistant' ? 'assistant' : item.role === 'user' ? 'user' : '';
      if (!role) continue;
      const rawContent = typeof item.content === 'string' ? item.content.trim() : '';
      if (!rawContent) continue;
      const clipped =
        rawContent.length > TUTOR_MAX_MESSAGE_CHARS
          ? `${rawContent.slice(0, TUTOR_MAX_MESSAGE_CHARS - 1).trimEnd()}…`
          : rawContent;
      validHistory.push({ role, content: clipped });
    }
  }

  const windowed = validHistory.slice(-TUTOR_MAX_HISTORY_ITEMS);

  const cleanUser = typeof userText === 'string' ? userText.trim() : '';
  if (cleanUser) {
    const clippedUser =
      cleanUser.length > TUTOR_MAX_MESSAGE_CHARS
        ? `${cleanUser.slice(0, TUTOR_MAX_MESSAGE_CHARS - 1).trimEnd()}…`
        : cleanUser;
    const last = windowed[windowed.length - 1];
    if (!last || last.role !== 'user' || last.content !== clippedUser) {
      windowed.push({ role: 'user', content: clippedUser });
    }
  }

  return [{ role: 'system', content: systemContent }, ...windowed];
}

export function buildTutorQuickPrompts(context = null) {
  const ctx = context && typeof context === 'object' ? context : null;
  const activeWord = resolveTutorActiveWord(ctx);

  if (activeWord?.word) {
    const w = activeWord.word;
    const zhNote = activeWord.zh ? `（${trimCompact(activeWord.zh, 16)}）` : '';
    const wrongNote = activeWord.lastWrong ? `（我曾误拼成 ${activeWord.lastWrong}，请点出拼写避坑点）` : '';
    return [
      {
        label: '词根拆解与速记',
        prompt: `请拆解 **${w}**${zhNote} 的词根词缀与音节记忆法，并给一句超好记的速记口诀${wrongNote}。`
      },
      {
        label: '近义词精准辨析',
        prompt: `请将 **${w}** 与它最容易混淆的 2~3 个近义词或形近词做精准辨析，用表格对比语义、语气和典型搭配。`
      },
      {
        label: '地道高分例句与搭配',
        prompt: `请围绕 **${w}** 给出 3 个高频固定搭配和 2 句地道英文例句（英文例句用引用块单独成行，附自然中文译文）。`
      },
      {
        label: '2 题即时小测',
        prompt: `请围绕 **${w}** 出 2 道精悍的语境填空或选择题检验我的掌握度，先出题，最后再统一给答案与一句话解析。`
      }
    ];
  }

  const view = String(ctx?.view || '').trim().toLowerCase();

  if (view === 'grammar') {
    const { title } = resolveTutorGrammarMeta(ctx);
    const topicLabel = title ? `「${trimCompact(title, 22)}」` : '当前语法专题';
    return [
      {
        label: '母语语法陷阱',
        prompt: `请拆解${topicLabel}最容易踩的 3 个中式英语陷阱，每个用“错句 vs 地道正句”对比讲清原因。`
      },
      {
        label: '易混结构速辨',
        prompt: `请用精简表格对比${topicLabel}与最易混淆的相近语法结构，并总结考场 3 秒判题口诀。`
      },
      {
        label: '进阶造句示范',
        prompt: `请用${topicLabel}示范 3 句从基础到高分的地道英文例句（英文用引用块单独写出），并标出核心结构。`
      },
      {
        label: '2 题语法快测',
        prompt: `请围绕${topicLabel}出 2 道高频语法诊断题，最后统一公布正确答案与秒杀思路。`
      }
    ];
  }

  if (view === 'scenarios') {
    const { title } = resolveTutorScenarioMeta(ctx);
    const scLabel = title ? `「${trimCompact(title, 22)}」` : '真实英语对话场景';
    return [
      {
        label: '中式英语地道改写',
        prompt: `在${scLabel}中，有哪些容易说出口的中式直译？请给 3 组“中式表达 → 母语地道改写”（英文用引用块列出）。`
      },
      {
        label: '正式 vs 口语切换',
        prompt: `针对${scLabel}，请对比同一沟通诉求在“礼貌正式”与“自然口语”两种场合下的地道英文说法。`
      },
      {
        label: '自然追问与缓冲话术',
        prompt: `在${scLabel}对话中，如何礼貌追问、确认细节或委婉回应？请给 3 句可直接开口的英文实用话术。`
      },
      {
        label: '场景高频短语包',
        prompt: `请提炼${scLabel}最常用的 5 个地道短语或万能句型，每个附 1 句简短实战例句。`
      }
    ];
  }

  if (view === 'mistakes' || view === 'report') {
    const mistakes = resolveTutorMistakeList(ctx, 4);
    const hint = mistakes.length ? `（优先结合：${mistakes.map((m) => m.word).join(', ')}）` : '';
    return [
      {
        label: '易混词精准辨析',
        prompt: `请帮我把近期易错词${hint}及它们的形近/近义干扰词做一组清晰辨析，直指核心区别。`
      },
      {
        label: '拼写避坑口诀',
        prompt: `针对我容易拼错的高频词${hint}，请按双写字母、易混元音或词根规律给出 3 条实用拼写口诀。`
      },
      {
        label: '串词地道例句',
        prompt: `请把这些重点易错词${hint}自然串成 2~3 句真实语境英文例句（英文用引用块写出），帮我加深语境印象。`
      },
      {
        label: '薄弱词 2 题复测',
        prompt: `请根据我的近期易错词${hint}出 2 道语境选词或拼写纠错小测，最后统一给出答案与解析。`
      }
    ];
  }

  const tb = trimCompact(ctx?.textbookName || '', 18);
  const unit = trimCompact(ctx?.unitName || '', 16);
  const scopeHint = tb ? `（参考当前学习范围：${tb}${unit ? ` · ${unit}` : ''}）` : '';

  return [
    {
      label: '高频词根速记法',
      prompt: `请精选 3 个最实用的英语核心词根${scopeHint}，每个词根串讲 2 个高频词和底层构词逻辑。`
    },
    {
      label: '中式英语地道升级',
      prompt: '请给出 3 组中国学习者最常见的“中式英语 → 母语地道表达”升级对照，每组附 1 句引用块英文例句便于跟读。'
    },
    {
      label: '长难句 3 步拆解',
      prompt: '阅读遇到英语长难句总抓不住重点怎么办？请给我一套 3 步快速找主干的实战套路，并配 1 句真题例句演示。'
    },
    {
      label: '高频易混词速辨',
      prompt: '请用简洁表格对比 affect vs effect、adapt vs adopt、ensure vs insure 的核心差异，并各配 1 句地道短例句。'
    }
  ];
}

function cleanEnglishCandidateLine(rawLine) {
  let s = String(rawLine || '').trim();
  if (!s) return '';

  // Strip blockquote, heading, list/number markers
  s = s.replace(/^(?:>\s*)+/, '');
  s = s.replace(/^#{1,6}\s+/, '');
  s = s.replace(/^(?:[-*•+]|\d+[.)、])\s+/, '');

  // Strip markdown links [text](url) -> text, and formatting markers
  s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
  s = s.replace(/[*_~`]+/g, '');
  s = s.replace(/<[^>]+>/g, '');

  // Strip leading labels like "Example:", "例句：", "地道表达:"
  s = s.replace(/^(?:example(?:\s*\d+)?|e\.g\.|sentence(?:\s*\d+)?|en|english|例句\s*\d*|英文|地道表达|正句|改写)\s*[:：\-—]\s*/i, '');

  // Remove parenthetical segments containing Chinese characters
  s = s.replace(/[（(][^()（）]*[\u3400-\u9fff][^()（）]*[）)]/g, ' ');

  // If followed by separator + Chinese translation, keep only the English left side
  const sepZhIdx = s.search(/\s*(?:——|—|–|\||｜|\/|：)\s*[\u3400-\u9fff]/);
  if (sepZhIdx > 0) {
    s = s.slice(0, sepZhIdx);
  }

  // If still contains Chinese characters, remove CJK runs and Chinese punctuation
  if (/[\u3400-\u9fff]/.test(s)) {
    const firstZh = s.search(/[\u3400-\u9fff]/);
    const beforeZh = firstZh > 0 ? s.slice(0, firstZh).trim() : '';
    const beforeWords = beforeZh.match(/[A-Za-z]+(?:'[A-Za-z]+)*/g) || [];
    if (beforeWords.length >= 3) {
      s = beforeZh;
    } else {
      s = s.replace(/[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]+/g, ' ');
    }
  }

  // Clean stray surrounding quotes/punctuation and normalize whitespace
  s = s.replace(/^[\s"'“”‘’•·:：\-—]+/, '').replace(/[\s"'“”‘’•·:：\-—]+$/, '');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

function clampSpeakableLength(text, maxLen = TUTOR_MAX_SPEAKABLE_CHARS) {
  if (text.length <= maxLen) return text;
  const slice = text.slice(0, maxLen);
  const punctIdx = Math.max(slice.lastIndexOf('.'), slice.lastIndexOf('!'), slice.lastIndexOf('?'));
  if (punctIdx >= 40) {
    return slice.slice(0, punctIdx + 1).trim();
  }
  const spaceIdx = slice.lastIndexOf(' ');
  if (spaceIdx >= 30) {
    return slice.slice(0, spaceIdx).trim();
  }
  return slice.trim();
}

function scoreEnglishCandidate(cleaned, rawLine, isQuote) {
  if (!cleaned) return -1;
  const words = cleaned.match(/[A-Za-z]+(?:'[A-Za-z]+)*/g) || [];
  if (words.length < 3) return -1;

  // Reject code-like or table-separator lines
  if (/^[\s|:-]+$/.test(cleaned) || /[{}[\];=]{2,}/.test(cleaned)) return -1;

  const alphaChars = (cleaned.match(/[A-Za-z]/g) || []).length;
  if (alphaChars < 10 || alphaChars / cleaned.length < 0.55) return -1;

  const rawZhCount = (String(rawLine || '').match(/[\u3400-\u9fff]/g) || []).length;
  let score = words.length * 2;
  if (isQuote) score += 40;
  if (rawZhCount === 0) score += 20;
  else if (rawZhCount <= 12) score += 5;
  if (/[.!?]$/.test(cleaned)) score += 10;
  if (words.length >= 5 && words.length <= 28) score += 12;
  return score;
}

export function extractSpeakableEnglish(markdownText = '') {
  const raw = String(markdownText || '').replace(/\r\n/g, '\n').trim();
  if (!raw) return '';

  // Remove fenced code blocks first so code snippets aren't spoken
  const withoutCode = raw.replace(/```[\s\S]*?```/g, '\n');
  const lines = withoutCode.split('\n');

  let bestQuote = { score: -1, text: '' };
  let bestLine = { score: -1, text: '' };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    // Skip table divider rows
    if (/^\|?[\s:-]+\|[\s|:-]*$/.test(trimmed)) continue;

    const isQuote = trimmed.startsWith('>');
    const cleaned = cleanEnglishCandidateLine(trimmed);
    const score = scoreEnglishCandidate(cleaned, trimmed, isQuote);
    if (score < 0) continue;

    if (isQuote) {
      if (score > bestQuote.score) {
        bestQuote = { score, text: cleaned };
      }
    } else if (score > bestLine.score) {
      bestLine = { score, text: cleaned };
    }
  }

  if (bestQuote.score >= 0) {
    return clampSpeakableLength(bestQuote.text);
  }
  if (bestLine.score >= 0) {
    return clampSpeakableLength(bestLine.text);
  }

  // Fallback: quoted English phrases inside mixed Chinese prose
  const quoteMatches = withoutCode.matchAll(/["“]([A-Za-z][^"”\n]{8,240})["”]/g);
  for (const m of quoteMatches) {
    const cleaned = cleanEnglishCandidateLine(m[1]);
    const score = scoreEnglishCandidate(cleaned, m[1], false);
    if (score >= 0) {
      return clampSpeakableLength(cleaned);
    }
  }

  return '';
}

export function formatTutorContextBadge(context = null) {
  if (!context || typeof context !== 'object') {
    return '自由英语问答';
  }

  const view = String(context.view || '').trim().toLowerCase();
  const rawViewLabel = resolveTutorViewLabel(context);
  const shortViewLabel = view === 'arena' && rawViewLabel === '竞技场对决' ? '竞技场' : rawViewLabel;

  const activeWord = resolveTutorActiveWord(context);
  if (activeWord?.word) {
    const firstSense = activeWord.zh ? activeWord.zh.split(/[；;，,]/)[0].trim() : '';
    const zhPart = firstSense ? `（${trimCompact(firstSense, 10)}）` : '';
    const wordPart = `${activeWord.word}${zhPart}`;
    if (shortViewLabel && view !== 'lobby') {
      return trimCompact(`${shortViewLabel} · ${wordPart}`, 48);
    }
    return trimCompact(wordPart, 48);
  }

  const grammar = resolveTutorGrammarMeta(context);
  if (view === 'grammar' && grammar.title) {
    return trimCompact(`${shortViewLabel || '语法道场'} · ${trimCompact(grammar.title, 20)}`, 48);
  }

  const scenario = resolveTutorScenarioMeta(context);
  if (view === 'scenarios' && scenario.title) {
    return trimCompact(`${shortViewLabel || '场景实战'} · ${trimCompact(scenario.title, 20)}`, 48);
  }

  const textbookName = trimCompact(context.textbookName || '', 18);
  const unitName = trimCompact(context.unitName || '', 16);
  if (textbookName && unitName) {
    return trimCompact(`${textbookName} · ${unitName}`, 48);
  }
  if (textbookName) {
    if (shortViewLabel && view !== 'lobby') {
      return trimCompact(`${shortViewLabel} · ${textbookName}`, 48);
    }
    return trimCompact(textbookName, 48);
  }
  if (shortViewLabel && view !== 'lobby') {
    return trimCompact(shortViewLabel, 48);
  }
  return '自由英语问答';
}
