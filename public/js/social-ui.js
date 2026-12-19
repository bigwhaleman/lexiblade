// LexiBlade — Social, Clarvy Platform Account Binding & Study Squad UI Controller

import {
  socialStore,
  AI_STUDY_COMPANIONS,
  SUPABASE_SCHEMA_SQL,
  maskPlatformAccount
} from './social-backend.js';
import { TEXTBOOKS, autoForgeWeapon } from './textbooks.js';
import { renderWeaponSVG } from './weapons-svg.js';
import { audio } from './audio.js';
import {
  getAuthState,
  loginWithClarvy,
  logoutClarvyAuth,
  trackClarvyEvent
} from './clarvy-ai-client.js';
import {
  SYNC_STATUS_EVENT,
  exportLocalBundle,
  downloadProgressBackupJson,
  importProgressBackupJson,
  cloudSyncManager
} from './cloud-sync.js';

const AVATAR_OPTIONS = ['⚔️', '🧙', '🦊', '🦉', '🐉', '⚡', '🌟', '🛡️', '🎯', '🔥', '❄️', '📚'];

const TEAM_MODE_META = {
  raid: {
    id: 'raid',
    label: '⚔️ 组队共斗 Boss',
    shortLabel: '⚔️ 共斗Boss',
    desc: '多人协同输出伤害，共享 Boss 血条与护盾支援'
  },
  sprint: {
    id: 'sprint',
    label: '🏁 同词单竞速',
    shortLabel: '🏁 同词竞速',
    desc: '挑战同一套科学词单（4/6/10词），比拼准确率、连击与掌握度'
  },
  daily: {
    id: 'daily',
    label: '📅 每日科学打卡',
    shortLabel: '📅 每日打卡',
    desc: '坚持每日 6 词/10 词科学共学目标，互相监督稳步积累'
  }
};

const SQUAD_DURATION_META = {
  focus: {
    id: 'focus',
    btnLabel: '6分钟·6词 (推荐)',
    launchLabel: '6分钟·6词 黄金甜点',
    wordCount: 6,
    batchDesc: '3+3分批'
  },
  standard: {
    id: 'standard',
    btnLabel: '10分钟·10词 (分批)',
    launchLabel: '10分钟·10词 标准进阶',
    wordCount: 10,
    batchDesc: '3+3+4滚雪球'
  },
  quick: {
    id: 'quick',
    btnLabel: '3分钟·4词 (速战)',
    launchLabel: '3分钟·4词 碎片速战',
    wordCount: 4,
    batchDesc: '4词速攻'
  }
};

const DAILY_GOAL_OPTIONS = [
  { value: 6, label: '每日 6 词（推荐·每日黄金 6 词）' },
  { value: 10, label: '每日 10 词（标准进阶·分批滚雪球）' },
  { value: 12, label: '每日 12 词（双轮甜点深度巩固）' },
  { value: 20, label: '每日 20 词（高强冲刺双单元）' }
];

const QUICK_CHEERS = [
  '🔥 冲刺今天共学词单！',
  '⚔️ 来一局 6 分钟 Boss 共斗！',
  '👏 打卡辛苦了，稳住连击！',
  '💡 这单元难词我刚拿下！'
];

const uiState = {
  initialized: false,
  activeSubtab: 'friends', // 'friends' | 'teams' | 'cloud'
  createTeamOpen: false,
  squadDurationMode: 'focus', // 'focus' | 'standard' | 'quick'
  createTeamDraft: {
    name: '',
    mode: 'raid',
    textbookId: TEXTBOOKS[1]?.id || TEXTBOOKS[0]?.id || 'pep-senior',
    unitId: TEXTBOOKS[1]?.units?.[0]?.id || TEXTBOOKS[0]?.units?.[0]?.id || '',
    dailyGoal: 6
  },
  bindDraft: {
    platformAccount: '',
    nickname: '',
    avatar: '⚔️',
    targetTextbook: TEXTBOOKS[1]?.id || TEXTBOOKS[0]?.id || 'pep-senior',
    bio: '每天 6 分钟，科学攻克核心词！'
  },
  friendQuery: '',
  searchResults: null,
  addFriendFeedback: null,
  cloudFeedback: null,
  accountModalAddingNew: false,
  pendingInvite: null,
  lastRenderSig: '',
  cheerCooldownUntil: 0,
  callbacks: {
    onLaunchTeamBattle: null,
    onSwitchView: null,
    onToast: null
  }
};

// ==================== UTILITIES ====================
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getTodayDateKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatTimeShort(ts) {
  if (!ts) return '';
  try {
    const d = typeof ts === 'number' ? new Date(ts) : new Date(String(ts));
    if (Number.isNaN(d.getTime())) return '';
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const now = new Date();
    const sameDay =
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate();
    if (sameDay) return `${hh}:${mm}`;
    return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
  } catch (_) {
    return '';
  }
}

function getTextbookById(tbId) {
  return TEXTBOOKS.find(t => t.id === tbId) || TEXTBOOKS[1] || TEXTBOOKS[0];
}

function getTextbookName(tbId) {
  const found = TEXTBOOKS.find(t => t.id === tbId);
  return found ? found.name : (tbId || '人教版高中英语');
}

function getUnitForTeam(team) {
  const tb = getTextbookById(team?.textbookId);
  const unit =
    tb.units.find(u => u.id === team?.unitId) ||
    tb.units.find(u => u.name === team?.unitName) ||
    tb.units[0];
  return { textbook: tb, unit };
}

function findWordInCatalog(wordStr) {
  const key = String(wordStr || '').trim().toLowerCase();
  if (!key) return null;
  for (const tb of TEXTBOOKS) {
    for (const u of tb.units) {
      const hit = u.words.find(w => w.word.toLowerCase() === key);
      if (hit) return hit;
    }
  }
  return null;
}

function getDisplayAccount(profile) {
  if (!profile) return '';
  if (profile.displayAccount) return profile.displayAccount;
  if (profile.platformAccount) return maskPlatformAccount(profile.platformAccount);
  return '';
}

function getTeamCode(team) {
  return team?.inviteCode || team?.rallyCode || team?.joinCode || team?.code || '';
}

function getTeamMode(team) {
  const raw = team?.mode || team?.teamMode || 'raid';
  return TEAM_MODE_META[raw] ? raw : 'raid';
}

function getTeamMessages(team) {
  return Array.isArray(team?.messages)
    ? team.messages
    : (Array.isArray(team?.feed) ? team.feed : []);
}

function isMemberCheckedInToday(member) {
  if (!member) return false;
  if (member.checkedInToday) return true;
  const today = getTodayDateKey();
  if (member.lastCheckInDate === today || member.lastCheckinDate === today || member.lastBattleDate === today) return true;
  if (member.dailyCheckins && member.dailyCheckins[today]) return true;
  if (member.lastCheckinAt) {
    const d = new Date(member.lastCheckinAt);
    if (!Number.isNaN(d.getTime())) {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (key === today) return true;
    }
  }
  return false;
}

function normalizeRequestProfile(req, direction) {
  if (!req) return { id: '', nickname: '未知词匠', avatar: '👤', displayAccount: '', friendCode: '' };
  if (direction === 'incoming') {
    const p = req.fromProfile || req.from || req.sender || {};
    const rawAcct = p.platformAccount || req.fromPlatformAccount || req.fromAccount || '';
    return {
      id: req.id || req.requestId || '',
      accountId: p.accountId || req.fromAccountId || req.fromId || '',
      nickname: p.nickname || req.fromNickname || rawAcct || '从简同学',
      avatar: p.avatar || req.fromAvatar || '⚔️',
      displayAccount: p.displayAccount || req.fromDisplayAccount || (rawAcct ? maskPlatformAccount(rawAcct) : ''),
      friendCode: p.friendCode || req.fromFriendCode || '',
      targetTextbook: p.targetTextbook || req.fromTargetTextbook || '',
      createdAt: req.createdAt || req.timestamp || null
    };
  }
  const p = req.toProfile || req.to || req.target || {};
  const rawAcct = p.platformAccount || req.toPlatformAccount || req.targetAccount || req.toAccount || '';
  return {
    id: req.id || req.requestId || '',
    accountId: p.accountId || req.toAccountId || req.toId || '',
    nickname: p.nickname || req.toNickname || (rawAcct ? maskPlatformAccount(rawAcct) : '待确认好友'),
    avatar: p.avatar || req.toAvatar || '📨',
    displayAccount: p.displayAccount || req.toDisplayAccount || (rawAcct ? maskPlatformAccount(rawAcct) : ''),
    friendCode: p.friendCode || req.toFriendCode || '',
    status: req.status || 'pending',
    externalPending: Boolean(req.externalPending || req.isExternal || !req.toAccountId),
    createdAt: req.createdAt || req.timestamp || null
  };
}

async function copyToClipboard(text) {
  const val = String(text || '');
  if (!val) return false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(val);
      return true;
    }
  } catch (_) {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = val;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return !!ok;
  } catch (_) {
    return false;
  }
}

function clearInviteUrlParams() {
  try {
    const url = new URL(window.location.href);
    let changed = false;
    if (url.searchParams.has('addFriend')) {
      url.searchParams.delete('addFriend');
      changed = true;
    }
    if (url.searchParams.has('joinTeam')) {
      url.searchParams.delete('joinTeam');
      changed = true;
    }
    if (changed) {
      const qs = url.searchParams.toString();
      const nextUrl = url.pathname + (qs ? `?${qs}` : '') + url.hash;
      window.history.replaceState({}, '', nextUrl);
    }
  } catch (_) {
    // Ignore history API restrictions
  }
}

// ==================== TOAST ====================
export function showToast(message, type = 'info') {
  const text = String(message || '').trim();
  if (!text) return;

  if (typeof uiState.callbacks.onToast === 'function') {
    const handled = uiState.callbacks.onToast(text, type);
    if (handled === true) return;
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
  toast.className = `social-toast ${escapeHtml(type)}`;
  toast.innerHTML = `<span>${icons[type] || '✨'}</span><span>${escapeHtml(text)}</span>`;
  host.appendChild(toast);

  // Keep stack compact
  while (host.children.length > 4) {
    host.removeChild(host.firstChild);
  }

  setTimeout(() => {
    toast.classList.add('leaving');
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 220);
  }, 3200);
}

// ==================== TOPBAR PILL & NAV BADGE ====================
function refreshTopbarAndBadge() {
  const account = socialStore.getAccount();
  const oauth = getAuthState();
  const oauthConnected = Boolean(oauth && oauth.connected);
  const oauthName = oauth?.user?.displayName || oauth?.user?.name || oauth?.user?.sub || '从简账号';

  const aiTopBtn = document.getElementById('btn-topbar-ai');
  if (aiTopBtn) {
    aiTopBtn.classList.toggle('is-connected', oauthConnected);
  }

  const pill = document.getElementById('account-pill');
  if (pill) {
    if (oauthConnected && !account) {
      pill.className = 'account-pill bound is-oauth';
      pill.innerHTML = `
        <span class="account-pill-avatar">✦</span>
        <span class="account-pill-info">
          <span class="account-pill-name">${escapeHtml(oauthName)}</span>
          <span class="account-pill-acct">✓ AI 已连</span>
        </span>
        <span class="online-dot" title="已通过从简 PKCE 授权"></span>
      `;
      pill.title = `${oauthName} · 已通过从简 Clarvy PKCE 授权（站内 AI 额度已连）`;
    } else if (!account) {
      pill.className = 'account-pill unbound';
      pill.innerHTML = `<span class="account-pill-avatar">👤</span><span>绑定从简账号</span>`;
      pill.title = '绑定从简 Clarvy 平台账号，与同学互加好友和组队共学';
    } else if (oauthConnected) {
      const masked = getDisplayAccount(account);
      pill.className = 'account-pill bound is-oauth';
      pill.innerHTML = `
        <span class="account-pill-avatar">${escapeHtml(account.avatar || '⚔️')}</span>
        <span class="account-pill-info">
          <span class="account-pill-name">${escapeHtml(account.nickname || '词匠')}</span>
          <span class="account-pill-acct">✓ AI 已连 · ${escapeHtml(masked)}</span>
        </span>
        <span class="online-dot" title="在线 · 从简 PKCE 已授权"></span>
      `;
      pill.title = `${account.nickname} (${masked}) · 已通过从简 Clarvy PKCE 授权（${oauthName}）`;
    } else {
      const masked = getDisplayAccount(account);
      pill.className = 'account-pill bound';
      pill.innerHTML = `
        <span class="account-pill-avatar">${escapeHtml(account.avatar || '⚔️')}</span>
        <span class="account-pill-info">
          <span class="account-pill-name">${escapeHtml(account.nickname || '词匠')}</span>
          <span class="account-pill-acct">${escapeHtml(masked)}</span>
        </span>
        <span class="online-dot" title="在线"></span>
      `;
      pill.title = `${account.nickname} (${masked}) · 点击管理从简账号`;
    }
  }

  const badge = document.getElementById('nav-social-badge');
  if (badge) {
    const count = Number(socialStore.getNotificationCount?.() || 0);
    badge.textContent = String(count);
    badge.classList.toggle('is-zero', count <= 0);
    badge.classList.toggle('has-alert', count > 0);
  }
}

function computeSocialSignature() {
  try {
    const acct = socialStore.getAccount();
    const status = socialStore.getSyncStatus();
    const friends = socialStore.getFriends() || [];
    const reqs = socialStore.getFriendRequests() || { incoming: [], outgoing: [] };
    const teams = socialStore.getTeams() || [];
    const activeTeam = socialStore.getActiveTeam();
    return JSON.stringify({
      subtab: uiState.activeSubtab,
      squadDur: uiState.squadDurationMode,
      mode: status?.mode,
      siteApi: status?.siteApiAvailable,
      cloudCfg: status?.cloudConfig?.configured,
      acct: acct ? [acct.accountId, acct.nickname, acct.avatar, acct.masteredCount, acct.streakDays, acct.targetTextbook, acct.bio] : null,
      friends: friends.map(f => [f.accountId, f.nickname, f.masteredCount, f.streakDays]),
      inReqs: (reqs.incoming || []).length,
      outReqs: (reqs.outgoing || []).length,
      teams: teams.map(t => [t.id, (t.members || []).length, getTeamMessages(t).length]),
      activeTeam: activeTeam
        ? [
            activeTeam.id,
            (activeTeam.members || []).map(m => [m.accountId, m.ready, isMemberCheckedInToday(m), m.bestScore]),
            getTeamMessages(activeTeam).length,
            (socialStore.getTeamSharedWeakWords?.(activeTeam.id) || []).length
          ]
        : null
    });
  } catch (_) {
    return String(Date.now());
  }
}

// ==================== SHARED HTML FRAGMENTS ====================
function renderAvatarPickerHtml(selectedAvatar, fieldName = 'avatar') {
  return `
    <div class="avatar-picker" data-avatar-picker="${escapeHtml(fieldName)}">
      ${AVATAR_OPTIONS.map(em => `
        <button type="button" class="avatar-opt ${em === selectedAvatar ? 'active' : ''}" data-avatar-val="${escapeHtml(em)}" aria-label="选择头像 ${escapeHtml(em)}">${escapeHtml(em)}</button>
      `).join('')}
    </div>
  `;
}

function renderTextbookOptionsHtml(selectedId) {
  return TEXTBOOKS.map(tb => `
    <option value="${escapeHtml(tb.id)}" ${tb.id === selectedId ? 'selected' : ''}>
      ${escapeHtml(tb.name)} (${escapeHtml(tb.levelLabel)})
    </option>
  `).join('');
}

function renderUnitOptionsHtml(textbookId, selectedUnitId) {
  const tb = getTextbookById(textbookId);
  return tb.units.map((u, idx) => `
    <option value="${escapeHtml(u.id)}" ${(selectedUnitId ? u.id === selectedUnitId : idx === 0) ? 'selected' : ''}>
      ${escapeHtml(u.name)} (${u.words.length}词)
    </option>
  `).join('');
}

// ==================== TAB 1: PLATFORM ACCOUNT & FRIENDS ====================
function renderTabFriendsHtml() {
  const account = socialStore.getAccount();
  const localAccounts = socialStore.listLocalAccounts?.() || [];
  const friends = socialStore.getFriends?.() || [];
  const reqs = socialStore.getFriendRequests?.() || { incoming: [], outgoing: [] };
  const incoming = Array.isArray(reqs.incoming) ? reqs.incoming : [];
  const outgoing = Array.isArray(reqs.outgoing) ? reqs.outgoing : [];
  const friendIds = new Set(friends.map(f => f.accountId));
  const teams = socialStore.getTeams?.() || [];
  const activeTeam = socialStore.getActiveTeam?.() || teams[0] || null;

  // Identity Card HTML
  let identityHtml = '';
  if (!account) {
    identityHtml = `
      <section class="identity-card unbound">
        <div class="panel-head">
          <h3>🪪 绑定我的从简 Clarvy 平台账号</h3>
          <span class="clarvy-tag">congjianai.com / claudeai.chat</span>
        </div>
        <div class="security-notice">
          <span>🔒</span>
          <span><strong>安全承诺：</strong>仅使用平台账号标识建立好友名片与组队标识，绝不索取平台登录密码。</span>
        </div>
        <form id="social-bind-form" autocomplete="off">
          <div class="social-form-grid">
            <div class="social-field">
              <label for="bind-platform-account">从简平台账号（邮箱或用户名）*</label>
              <input id="bind-platform-account" class="social-input" type="text" maxlength="64" required
                placeholder="如：alice@gmail.com 或 @alice_study"
                value="${escapeHtml(uiState.bindDraft.platformAccount)}" />
            </div>
            <div class="social-field">
              <label for="bind-nickname">词匠昵称 *</label>
              <input id="bind-nickname" class="social-input" type="text" maxlength="20" required
                placeholder="如：星辰剑客"
                value="${escapeHtml(uiState.bindDraft.nickname)}" />
            </div>
          </div>

          <div class="social-field">
            <label>选择头像徽章</label>
            ${renderAvatarPickerHtml(uiState.bindDraft.avatar, 'bind')}
          </div>

          <div class="social-form-grid">
            <div class="social-field">
              <label for="bind-textbook">目标英语教材</label>
              <select id="bind-textbook" class="social-select">
                ${renderTextbookOptionsHtml(uiState.bindDraft.targetTextbook)}
              </select>
            </div>
            <div class="social-field">
              <label for="bind-bio">学习宣言（选填）</label>
              <input id="bind-bio" class="social-input" type="text" maxlength="60"
                placeholder="如：每天 6 分钟，科学攻克核心词！"
                value="${escapeHtml(uiState.bindDraft.bio)}" />
            </div>
          </div>

          <button type="submit" class="btn-primary" style="width:100%;margin-top:4px;">
            🪪 绑定从简账号 · 生成专属好友码与名片
          </button>
        </form>

        ${localAccounts.length > 0 ? `
          <div class="mt-sm" style="padding-top:10px;border-top:1px solid var(--border);">
            <div class="panel-hint mb-sm">⚡ 本机已有历史从简账号，可一键恢复：</div>
            <div class="local-accounts-list">
              ${localAccounts.map(la => `
                <div class="local-acct-row">
                  <div class="search-user-info">
                    <span style="font-size:19px;">${escapeHtml(la.avatar || '⚔️')}</span>
                    <div>
                      <strong>${escapeHtml(la.nickname)}</strong>
                      <span>${escapeHtml(getDisplayAccount(la))} · ${escapeHtml(la.friendCode || '')}</span>
                    </div>
                  </div>
                  <button type="button" class="btn-ghost btn-sm" data-switch-account="${escapeHtml(la.accountId)}">恢复登录</button>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </section>
    `;
  } else {
    const masked = getDisplayAccount(account);
    identityHtml = `
      <section class="identity-card bound">
        <div class="identity-card-head">
          <div class="identity-avatar">
            ${escapeHtml(account.avatar || '⚔️')}
            <span class="online-dot" title="在线"></span>
          </div>
          <div class="identity-meta">
            <div class="identity-name-row">
              <h3>${escapeHtml(account.nickname || '词匠')}</h3>
              <span class="clarvy-tag">从简 Clarvy 已绑定</span>
            </div>
            <div class="identity-account-line">${escapeHtml(masked)}</div>
            <div class="identity-code-pill">🎫 好友码：${escapeHtml(account.friendCode || 'CLV-READY')}</div>
          </div>
        </div>

        ${account.bio ? `<div class="identity-bio">💬 ${escapeHtml(account.bio)}</div>` : ''}

        <div class="identity-stats">
          <div class="identity-stat">
            <span>累计掌握</span>
            <strong>${Number(account.masteredCount || 0)} 词</strong>
          </div>
          <div class="identity-stat">
            <span>连续打卡</span>
            <strong>${Number(account.streakDays || 0)} 天</strong>
          </div>
          <div class="identity-stat">
            <span>目标教材</span>
            <strong style="font-size:12.5px;color:var(--cyan);">${escapeHtml(getTextbookName(account.targetTextbook))}</strong>
          </div>
        </div>

        <div class="identity-actions">
          <button type="button" class="btn-ghost btn-sm" id="btn-copy-friend-code">📋 复制好友码</button>
          <button type="button" class="btn-primary btn-sm" id="btn-copy-friend-url">🔗 复制好友名片链接</button>
          <button type="button" class="btn-ghost btn-sm" id="btn-copy-friend-token">🎫 复制名片口令</button>
          <button type="button" class="btn-ghost btn-sm" id="btn-open-account-mgr">⚙️ 管理/切换账号</button>
        </div>
      </section>
    `;
  }

  // Search results HTML
  let searchResultsHtml = '';
  if (Array.isArray(uiState.searchResults)) {
    if (uiState.searchResults.length === 0) {
      searchResultsHtml = `
        <div class="search-results-box">
          <div class="panel-hint" style="padding:8px 10px;background:rgba(9,14,26,0.55);border-radius:8px;">
            未在当前节点找到匹配词匠。若对方在其他设备，请直接点击右侧「➕ 添加好友」或发送你的好友名片链接给对方！
          </div>
        </div>
      `;
    } else {
      searchResultsHtml = `
        <div class="search-results-box">
          ${uiState.searchResults.map(u => {
            const already = friendIds.has(u.accountId);
            return `
              <div class="search-user-row">
                <div class="search-user-info">
                  <span style="font-size:21px;">${escapeHtml(u.avatar || '⚔️')}</span>
                  <div>
                    <strong>
                      ${escapeHtml(u.nickname)}
                      ${u.isBot ? `<span class="ai-badge" style="margin-left:5px;">AI 陪练 · 非真人</span>` : ''}
                    </strong>
                    <span>${escapeHtml(getDisplayAccount(u))} · ${escapeHtml(u.friendCode || '')} · ${escapeHtml(getTextbookName(u.targetTextbook))}</span>
                  </div>
                </div>
                ${already
                  ? `<span class="seat-pill ready">✅ 已是好友</span>`
                  : `<button type="button" class="btn-primary btn-sm" data-add-search-user="${escapeHtml(u.accountId)}" data-is-bot="${u.isBot ? '1' : '0'}">➕ 加好友</button>`
                }
              </div>
            `;
          }).join('')}
        </div>
      `;
    }
  }

  // Add Friend Panel HTML
  const addFriendHtml = `
    <section class="panel">
      <div class="panel-head">
        <h3>🤝 基于平台账号添加好友</h3>
        <span class="panel-hint">支持平台账号 / 好友码 / 名片链接 / LBCARD 口令</span>
      </div>
      <form id="social-add-friend-form" class="add-friend-row" autocomplete="off">
        <input id="friend-search-input" class="social-input" type="text"
          placeholder="输入对方从简邮箱/用户名、CLV-好友码，或粘贴名片链接/LBCARD口令..."
          value="${escapeHtml(uiState.friendQuery)}" />
        <button type="button" id="btn-search-users" class="btn-ghost btn-sm">🔍 搜索</button>
        <button type="submit" class="btn-primary btn-sm">➕ 添加好友</button>
      </form>

      ${uiState.addFriendFeedback ? `
        <div class="mt-xs" style="padding:8px 11px;border-radius:9px;font-size:12px;background:${uiState.addFriendFeedback.type === 'error' ? 'rgba(244,63,94,0.12)' : 'rgba(16,185,129,0.12)'};border:1px solid ${uiState.addFriendFeedback.type === 'error' ? 'rgba(244,63,94,0.35)' : 'rgba(16,185,129,0.35)'};display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <span>${escapeHtml(uiState.addFriendFeedback.text)}</span>
          ${uiState.addFriendFeedback.suggestCopyLink && account ? `<button type="button" class="btn-ghost btn-sm" id="btn-feedback-copy-card">🔗 复制我的名片链接发给 TA</button>` : ''}
        </div>
      ` : ''}

      <div id="friend-search-results-slot">${searchResultsHtml}</div>

      <div class="cross-device-guide">
        <strong>📱 跨设备加好友 2 步指南（免后端也能 1 秒互通）</strong>
        <div class="cross-device-steps">
          <div class="cross-step"><strong>第 1 步：</strong>点击名片上的「🔗 复制好友名片链接」或「🎫 复制名片口令」，发给同学。</div>
          <div class="cross-step"><strong>第 2 步：</strong>同学直接打开链接，或在上方输入框粘贴 <code>LBCARD:...</code> 口令，即刻互加好友并组队！</div>
        </div>
      </div>

      <div class="ai-companions-block">
        <div class="ai-companions-head">
          <h4>🤖 添加 AI 陪练学友（单人也能立即体验组队共斗）</h4>
          <span class="ai-badge">AI 陪练 · 非真人</span>
        </div>
        <div class="ai-companions-grid">
          ${(AI_STUDY_COMPANIONS || []).map(bot => {
            const added = friendIds.has(bot.accountId);
            return `
              <div class="ai-companion-card">
                <div class="ai-companion-top">
                  <span class="mini-avatar">${escapeHtml(bot.avatar || '🤖')}</span>
                  <div style="min-width:0;">
                    <strong style="font-size:13px;display:block;">${escapeHtml(bot.nickname)}</strong>
                    <span class="ai-badge">AI 陪练 · 非真人</span>
                  </div>
                </div>
                <p class="ai-companion-bio">${escapeHtml(bot.bio || '')}</p>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <span style="font-size:11px;color:var(--text-sub);">${escapeHtml(getTextbookName(bot.targetTextbook))}</span>
                  ${added
                    ? `<span class="seat-pill ready">✅ 已添加</span>`
                    : `<button type="button" class="btn-ghost btn-sm" data-add-ai-bot="${escapeHtml(bot.accountId)}">➕ 添加陪练</button>`
                  }
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </section>
  `;

  // Friend Requests Inbox HTML
  const requestsHtml = `
    <section class="panel">
      <div class="panel-head">
        <h3>📬 好友申请收件箱</h3>
        <span class="panel-hint">收到 ${incoming.length} 条 · 已发出 ${outgoing.length} 条</span>
      </div>
      ${incoming.length === 0 && outgoing.length === 0 ? `
        <p class="empty-hint" style="padding:16px 10px;">暂无待处理的好友申请。复制你的好友名片链接发给同学，或通过平台账号搜索添加吧！</p>
      ` : `
        <div class="requests-list">
          ${incoming.map(rawReq => {
            const r = normalizeRequestProfile(rawReq, 'incoming');
            return `
              <div class="request-row incoming">
                <div class="request-user">
                  <div class="request-avatar">${escapeHtml(r.avatar)}</div>
                  <div>
                    <strong style="font-size:13.5px;">${escapeHtml(r.nickname)}</strong>
                    <div class="friend-acct">${escapeHtml(r.displayAccount || r.friendCode || '从简同学')} ${r.createdAt ? `· ${escapeHtml(formatTimeShort(r.createdAt))}` : ''}</div>
                  </div>
                </div>
                <div class="request-actions">
                  <button type="button" class="btn-primary btn-sm" data-req-accept="${escapeHtml(r.id)}">✅ 同意</button>
                  <button type="button" class="btn-ghost btn-sm" data-req-reject="${escapeHtml(r.id)}">拒绝</button>
                </div>
              </div>
            `;
          }).join('')}

          ${outgoing.map(rawReq => {
            const r = normalizeRequestProfile(rawReq, 'outgoing');
            return `
              <div class="request-row outgoing">
                <div class="request-user">
                  <div class="request-avatar">${escapeHtml(r.avatar)}</div>
                  <div>
                    <strong style="font-size:13px;">发给：${escapeHtml(r.nickname)}</strong>
                    <div class="friend-acct">${escapeHtml(r.displayAccount || r.friendCode || '')} · ⏳ 等待对方确认</div>
                  </div>
                </div>
                <div class="request-actions">
                  ${account ? `<button type="button" class="btn-ghost btn-sm" data-copy-my-card-remind="1">🔗 发名片链接加速确认</button>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    </section>
  `;

  // My Friends List HTML
  const friendsListHtml = `
    <section class="panel">
      <div class="panel-head">
        <h3>👥 我的英语学习好友（${friends.length}）</h3>
        <span class="panel-hint">${activeTeam ? `点击「邀入小队」可快速拉入「${escapeHtml(activeTeam.name)}」` : '先建学习小队，随时拉好友一起 6 分钟科学共斗'}</span>
      </div>
      ${friends.length === 0 ? `
        <p class="empty-hint" style="padding:20px 10px;">
          还没有好友哦！可以通过左侧添加同学的从简平台账号，或一键添加 🤖 AI 陪练学友立即开启组队共斗！
        </p>
      ` : `
        <div class="friends-grid">
          ${friends.map(f => {
            const isBot = !!f.isBot;
            const statusText = isBot ? 'AI 陪练随时待命' : (f.statusText || '在线 · 可组队学习');
            return `
              <div class="friend-card">
                <div class="friend-card-top">
                  <div class="friend-avatar">
                    ${escapeHtml(f.avatar || (isBot ? '🤖' : '⚔️'))}
                    <span class="online-dot ${isBot ? 'ai' : ''}"></span>
                  </div>
                  <div class="friend-card-meta">
                    <div class="friend-name-line">
                      <strong>${escapeHtml(f.nickname || '词匠好友')}</strong>
                      ${isBot ? `<span class="ai-badge">AI 陪练 · 非真人</span>` : ''}
                    </div>
                    <div class="friend-acct">${escapeHtml(getDisplayAccount(f) || f.friendCode || '')}</div>
                  </div>
                </div>

                <div class="friend-tags">
                  <span class="friend-tag">📚 ${escapeHtml(getTextbookName(f.targetTextbook))}</span>
                  <span class="friend-tag">✨ 掌握 ${Number(f.masteredCount || 0)} 词</span>
                  <span class="friend-tag status">● ${escapeHtml(statusText)}</span>
                </div>

                <div class="friend-card-actions">
                  <button type="button" class="btn-primary btn-sm btn-invite-team" data-invite-friend-team="${escapeHtml(f.accountId)}">
                    🛡️ 邀入学习小队
                  </button>
                  <button type="button" class="btn-ghost btn-sm" data-remove-friend="${escapeHtml(f.accountId)}" title="移除好友">
                    🗑️ 移除
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    </section>
  `;

  return `
    <div class="social-friends-grid">
      <div class="social-col">
        ${identityHtml}
        ${addFriendHtml}
      </div>
      <div class="social-col">
        ${requestsHtml}
        ${friendsListHtml}
      </div>
    </div>
  `;
}

// ==================== TAB 2: ENGLISH STUDY SQUADS ====================
function renderTabTeamsHtml() {
  const account = socialStore.getAccount();
  const teams = socialStore.getTeams?.() || [];
  const activeTeam = socialStore.getActiveTeam?.() || teams[0] || null;
  const friends = socialStore.getFriends?.() || [];
  const showCreateForm = uiState.createTeamOpen || teams.length === 0;

  // Left Sidebar
  const sidebarHtml = `
    <aside class="squad-sidebar">
      <section class="panel">
        <div class="panel-head">
          <h3>🛡️ 我的学习小队（${teams.length}）</h3>
          <button type="button" id="btn-toggle-create-team" class="btn-primary btn-sm">
            ${showCreateForm && teams.length > 0 ? '收起创建' : '✨ 新建小队'}
          </button>
        </div>

        ${teams.length === 0 ? `
          <p class="panel-hint" style="padding:6px 0;">暂未加入学习小队，快创建一个或输入集结码加入同学的小队吧！</p>
        ` : `
          <div class="squad-list">
            ${teams.map(t => {
              const mode = TEAM_MODE_META[getTeamMode(t)];
              const isAct = activeTeam && t.id === activeTeam.id;
              const membersCount = (t.members || []).length;
              return `
                <button type="button" class="squad-list-item ${isAct ? 'active' : ''}" data-select-team="${escapeHtml(t.id)}">
                  <div class="squad-item-top">
                    <strong>${escapeHtml(t.name)}</strong>
                    <span class="mode-pill ${escapeHtml(mode.id)}">${escapeHtml(mode.shortLabel)}</span>
                  </div>
                  <div class="squad-item-sub">
                    <span>${escapeHtml(t.textbookName || getTextbookName(t.textbookId))}</span>
                    <span>👥 ${membersCount}/4</span>
                  </div>
                </button>
              `;
            }).join('')}
          </div>
        `}
      </section>

      <section class="panel">
        <div class="panel-head">
          <h3>🚪 通过集结码 / 邀请链接加入</h3>
        </div>
        <form id="social-join-team-form" class="add-friend-row" autocomplete="off">
          <input id="join-team-input" class="social-input mono" type="text"
            placeholder="TEAM-XXXXXX 或粘贴 ?joinTeam= 链接" />
          <button type="submit" class="btn-ghost btn-sm">加入</button>
        </form>
      </section>

      ${showCreateForm ? `
        <section class="panel">
          <div class="panel-head">
            <h3>✨ 创建新学习小队</h3>
          </div>
          <form id="social-create-team-form" autocomplete="off">
            <div class="social-field">
              <label for="team-create-name">小队名称 *</label>
              <input id="team-create-name" class="social-input" type="text" maxlength="26" required
                placeholder="如：晨读黄金6词突击队"
                value="${escapeHtml(uiState.createTeamDraft.name)}" />
            </div>

            <div class="social-field">
              <label>共学模式</label>
              <div class="mode-radio-grid">
                ${Object.values(TEAM_MODE_META).map(m => `
                  <label class="mode-radio-opt ${uiState.createTeamDraft.mode === m.id ? 'selected' : ''}">
                    <input type="radio" name="team-mode" value="${escapeHtml(m.id)}" ${uiState.createTeamDraft.mode === m.id ? 'checked' : ''} />
                    <div>
                      <strong>${escapeHtml(m.label)}</strong>
                      <small>${escapeHtml(m.desc)}</small>
                    </div>
                  </label>
                `).join('')}
              </div>
            </div>

            <div class="social-field">
              <label for="team-create-tb">共学教材</label>
              <select id="team-create-tb" class="social-select">
                ${renderTextbookOptionsHtml(uiState.createTeamDraft.textbookId)}
              </select>
            </div>

            <div class="social-field">
              <label for="team-create-unit">目标单元</label>
              <select id="team-create-unit" class="social-select">
                ${renderUnitOptionsHtml(uiState.createTeamDraft.textbookId, uiState.createTeamDraft.unitId)}
              </select>
            </div>

            <div class="social-field">
              <label for="team-create-goal">每日打卡目标</label>
              <select id="team-create-goal" class="social-select">
                ${DAILY_GOAL_OPTIONS.map(opt => `
                  <option value="${opt.value}" ${Number(uiState.createTeamDraft.dailyGoal) === opt.value ? 'selected' : ''}>${escapeHtml(opt.label)}</option>
                `).join('')}
              </select>
            </div>

            <button type="submit" class="btn-primary" style="width:100%;">
              🛡️ 创建小队并生成集结码
            </button>
          </form>
        </section>
      ` : ''}
    </aside>
  `;

  // Right War Room
  let warRoomHtml = '';
  if (!activeTeam) {
    warRoomHtml = `
      <section class="panel" style="text-align:center;padding:38px 24px;">
        <div style="font-size:44px;margin-bottom:8px;">🛡️⚔️</div>
        <h3 style="font-size:19px;font-weight:900;margin-bottom:6px;">创建或加入英语学习小队，开启组队共斗！</h3>
        <p class="panel-hint" style="max-width:500px;margin:0 auto 18px;line-height:1.6;">
          邀请你的从简 Clarvy 好友（或 🤖 AI 陪练学友）组成 2–4 人学习小队：支持 <strong>6分钟·6词黄金甜点</strong>、<strong>10分钟·10词分批滚雪球</strong>与<strong>3分钟·4词速战</strong>三档科学容量，协同击败 Boss、共享错词雷达并打卡互相鼓励！
        </p>
        ${!account ? `
          <button type="button" class="btn-primary" id="btn-empty-bind-first">🪪 先绑定从简平台账号</button>
        ` : `
          <button type="button" class="btn-primary" id="btn-quick-demo-squad">⚡ 一键创建「词锋共斗体验队」+ 拉入 AI 陪练</button>
        `}
      </section>
    `;
  } else {
    const mode = TEAM_MODE_META[getTeamMode(activeTeam)];
    const rallyCode = getTeamCode(activeTeam);
    const members = Array.isArray(activeTeam.members) ? activeTeam.members : [];
    const memberIds = new Set(members.map(m => m.accountId));
    const availableFriends = friends.filter(f => !memberIds.has(f.accountId));
    const myMember = account ? members.find(m => m.accountId === account.accountId) : null;
    const isMyReady = Boolean(myMember?.ready);
    const { textbook, unit } = getUnitForTeam(activeTeam);
    const weakWords = socialStore.getTeamSharedWeakWords?.(activeTeam.id) || [];
    const messages = getTeamMessages(activeTeam);

    // 4 seats (occupied + empty slots up to 4)
    const seatsHtml = Array.from({ length: 4 }, (_, idx) => {
      const m = members[idx];
      if (m) {
        const isLeader = m.role === 'leader' || m.isLeader || m.accountId === activeTeam.ownerAccountId || m.accountId === activeTeam.leaderAccountId || idx === 0;
        const isMe = account && m.accountId === account.accountId;
        const checkedToday = isMemberCheckedInToday(m);
        const bestScore = Number(m.bestScore ?? m.highScore ?? m.lastScore ?? 0);
        return `
          <div class="squad-seat ${m.ready ? 'is-ready' : ''} ${isMe ? 'is-me' : ''}">
            <div class="seat-avatar">${escapeHtml(m.avatar || (m.isBot ? '🤖' : '⚔️'))}</div>
            <div class="seat-body">
              <div class="seat-name-row">
                <strong>${escapeHtml(m.nickname || '队员')}</strong>
                ${isMe ? `<span class="seat-pill" style="color:var(--cyan);">我</span>` : ''}
                ${isLeader ? `<span class="seat-pill leader">👑 队长</span>` : ''}
                ${m.isBot ? `<span class="ai-badge">AI 陪练</span>` : ''}
              </div>
              <div class="seat-acct">${escapeHtml(getDisplayAccount(m) || m.friendCode || '')}</div>
              <div class="seat-badges">
                <span class="seat-pill ${m.ready ? 'ready' : ''}">${m.ready ? '✅ 已准备' : '⏳ 备战中'}</span>
                <span class="seat-pill ${checkedToday ? 'checkin' : ''}">${checkedToday ? '📅 今日已打卡' : '📅 待打卡'}</span>
                ${bestScore > 0 ? `<span class="seat-pill score">🏆 最高 ${bestScore}</span>` : ''}
              </div>
            </div>
          </div>
        `;
      }

      // Empty seat
      return `
        <div class="squad-seat empty">
          <div class="empty-seat-row">
            <span style="font-size:12px;color:var(--text-sub);font-weight:700;">➕ 空席位 #${idx + 1}（可容纳 2–4 人）</span>
            <button type="button" class="btn-ghost btn-sm" data-copy-team-url="${escapeHtml(activeTeam.id)}" style="padding:3px 8px;font-size:11px;">🔗 发链接邀请</button>
          </div>
          ${availableFriends.length > 0 ? `
            <div class="empty-seat-picker">
              <select class="social-select" data-seat-friend-select="${idx}">
                ${availableFriends.map(f => `
                  <option value="${escapeHtml(f.accountId)}">${escapeHtml(f.avatar || '⚔️')} ${escapeHtml(f.nickname)}${f.isBot ? ' (AI陪练)' : ''}</option>
                `).join('')}
              </select>
              <button type="button" class="btn-primary btn-sm" data-seat-invite-btn="${idx}">拉入</button>
            </div>
          ` : `
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn-ghost btn-sm" data-go-add-friends="1" style="font-size:11.5px;">👥 去好友页添加同学</button>
              ${(AI_STUDY_COMPANIONS || []).some(b => !memberIds.has(b.accountId)) ? `
                <button type="button" class="btn-ghost btn-sm" data-quick-add-ai-to-team="${escapeHtml(activeTeam.id)}" style="font-size:11.5px;">🤖 拉入 AI 陪练</button>
              ` : ''}
            </div>
          `}
        </div>
      `;
    }).join('');

    const durMeta = SQUAD_DURATION_META[uiState.squadDurationMode] || SQUAD_DURATION_META.focus;
    const previewWords = unit.words.slice(0, durMeta.wordCount);
    const previewCount = previewWords.length;

    warRoomHtml = `
      <div class="squad-warroom">
        <section class="panel">
          <div class="squad-header">
            <div class="squad-title-group">
              <h3>
                <span>🛡️ ${escapeHtml(activeTeam.name)}</span>
                <span class="mode-pill ${escapeHtml(mode.id)}">${escapeHtml(mode.label)}</span>
              </h3>
              <div class="squad-meta-line">
                <span>📚 ${escapeHtml(activeTeam.textbookName || textbook.name)} · ${escapeHtml(activeTeam.unitName || unit.name)}</span>
                <span>🎯 每日目标：${Number(activeTeam.dailyGoal || 6)} 词</span>
                <span>👥 队员：${members.length}/4</span>
              </div>
            </div>
            <div class="squad-header-actions">
              ${rallyCode ? `<button type="button" class="rally-code-chip" id="btn-copy-rally-code" title="点击复制集结码">📋 ${escapeHtml(rallyCode)}</button>` : ''}
              <button type="button" class="btn-ghost btn-sm" data-copy-team-url="${escapeHtml(activeTeam.id)}">🔗 复制邀请链接</button>
              <button type="button" class="btn-ghost btn-sm" id="btn-leave-team" style="color:#fda4af;">🚪 退出小队</button>
            </div>
          </div>

          <div class="panel-head mt-sm">
            <h3>👥 队员作战席位（2–4 人协同）</h3>
            <span class="panel-hint">${mode.id === 'raid' ? '共斗模式：真人跨标签/云端实时同步伤害，AI 陪练自动援护！' : '同单元科学分批并肩学习，战绩与打卡实时同步至小队墙'}</span>
          </div>
          <div class="squad-seats-grid">${seatsHtml}</div>

          <div class="squad-launch-bar mt-md">
            <button type="button" id="btn-launch-team-battle" class="btn-primary btn-squad-launch">
              ⚔️ 开启小队 ${escapeHtml(durMeta.launchLabel)}共学对决
            </button>
            <div class="squad-duration-toggle" role="group" aria-label="对局容量与时长">
              ${['focus', 'standard', 'quick'].map(durId => {
                const item = SQUAD_DURATION_META[durId];
                return `<button type="button" class="squad-dur-btn ${durMeta.id === durId ? 'active' : ''}" data-squad-dur="${durId}">${escapeHtml(item.btnLabel)}</button>`;
              }).join('')}
            </div>
            <button type="button" id="btn-toggle-ready" class="btn-ghost">
              ${isMyReady ? '✅ 已准备（点击取消）' : '⚡ 切换准备状态'}
            </button>
          </div>

          <!-- Dynamic target words preview -->
          <div class="panel-head mt-md">
            <h3>🗡️ 本队 ${previewCount} 词共学目标预览 <span class="squad-preview-mode-tag">${escapeHtml(durMeta.batchDesc)}</span></h3>
            <span class="panel-hint">点击任意单词芯片试听发音</span>
          </div>
          <div class="squad-words-chips count-${previewCount}">
            ${previewWords.map((w, idx) => `
              <button type="button" class="squad-word-chip" data-speak-word="${escapeHtml(w.word)}" title="${escapeHtml(w.syllables || w.word)} - ${escapeHtml(w.zh)}">
                ${renderWeaponSVG(w.weaponType, w.element, { size: 28, uid: `sq-${idx}-${w.word}` })}
                <div class="squad-word-chip-text">
                  <strong>${escapeHtml(w.word)}</strong>
                  <span>${escapeHtml(w.zh)}</span>
                </div>
              </button>
            `).join('')}
          </div>

          <!-- Shared Weak Words Radar -->
          <div class="squad-weak-box mt-md">
            <div class="squad-weak-head">
              <h4>🎯 小队共错薄弱词雷达（${weakWords.length} 词）</h4>
              <button type="button" id="btn-launch-team-weak" class="btn-accent btn-sm" ${weakWords.length === 0 ? 'disabled style="opacity:0.5;cursor:not-allowed;"' : ''}>
                🔥 开启小队薄弱词团灭局
              </button>
            </div>
            ${weakWords.length === 0 ? `
              <p class="panel-hint">小队目前全员表现稳健！完成小队共学对决后，队友们共同拼错或低掌握度的词汇将自动汇集于此雷达。</p>
            ` : `
              <div class="weak-chips-wrap">
                ${weakWords.slice(0, 12).map(item => {
                  const wordText = typeof item === 'string' ? item : item.word;
                  const zhText = typeof item === 'string' ? (findWordInCatalog(item)?.zh || '') : (item.zh || findWordInCatalog(item.word)?.zh || '');
                  const cnt = typeof item === 'string' ? 1 : (item.count || item.wrongCount || item.mistakes || 1);
                  return `
                    <span class="weak-word-chip" data-speak-word="${escapeHtml(wordText)}" style="cursor:pointer;" title="点击试听发音">
                      <strong>${escapeHtml(wordText)}</strong>
                      ${zhText ? `<span style="color:var(--text-sub);font-size:11px;">${escapeHtml(zhText)}</span>` : ''}
                      <em>×${Number(cnt)}</em>
                    </span>
                  `;
                }).join('')}
              </div>
            `}
          </div>

          <!-- Squad Check-in & Encouragement Wall -->
          <div class="squad-feed mt-md">
            <div class="panel-head" style="margin-bottom:6px;">
              <h3>💬 小队打卡与激励留言墙</h3>
              <span class="panel-hint">战报打卡自动播报 · 实时同步给队友</span>
            </div>
            <div id="squad-feed-list" class="squad-feed-list">
              ${messages.length === 0 ? `
                <p class="panel-hint" style="text-align:center;padding:12px;">还没有动态，发一句鼓励开启今天的共学打卡吧！</p>
              ` : messages.slice(-25).map(msg => {
                const kind = msg.kind || msg.type || 'chat';
                const senderName = msg.senderName || msg.nickname || msg.author || (kind === 'system' ? '小队播报' : '队友');
                const senderAvatar = msg.senderAvatar || msg.avatar || (kind === 'battle' || kind === 'checkin' ? '🏆' : (kind === 'system' ? '🛡️' : '💬'));
                const timeStr = formatTimeShort(msg.createdAt || msg.timestamp);
                return `
                  <div class="squad-feed-item kind-${escapeHtml(kind)}">
                    <div class="squad-feed-meta">
                      <strong>${escapeHtml(senderAvatar)} ${escapeHtml(senderName)}</strong>
                      <span>${escapeHtml(timeStr)}</span>
                    </div>
                    <div>${escapeHtml(msg.text || msg.content || '')}</div>
                  </div>
                `;
              }).join('')}
            </div>
            <div class="squad-quick-cheers">
              ${QUICK_CHEERS.map(c => `
                <button type="button" class="quick-cheer-btn" data-quick-cheer="${escapeHtml(c)}">${escapeHtml(c)}</button>
              `).join('')}
            </div>
            <form id="squad-chat-form" class="squad-feed-form" autocomplete="off">
              <input id="squad-chat-input" class="social-input" type="text" maxlength="160"
                placeholder="给队友发一句鼓励或打卡心得..." />
              <button type="submit" class="btn-primary btn-sm">发送</button>
            </form>
          </div>
        </section>
      </div>
    `;
  }

  return `
    <div class="squad-room-grid">
      ${sidebarHtml}
      ${warRoomHtml}
    </div>
  `;
}

// ==================== TAB 3: CLOUD SYNC & SELF-HOSTING ====================
function renderTabCloudHtml() {
  const status = socialStore.getSyncStatus?.() || {
    mode: 'local-p2p',
    label: '本地+多标签实时',
    detail: '',
    cloudConfig: { url: '', anonKeyMasked: '', configured: false },
    siteApiAvailable: false
  };
  const cfg = status.cloudConfig || {};

  return `
    <div class="cloud-tiers-grid">
      <!-- Mode 1: Local P2P -->
      <section class="sync-tier-card ${status.mode === 'local-p2p' ? 'active' : ''}">
        <div class="sync-tier-head">
          <h4>1️⃣ 开箱即用 · 本地 + 多标签实时</h4>
          <span class="tier-status-pill ${status.mode === 'local-p2p' ? 'on' : ''}">
            ${status.mode === 'local-p2p' ? '● 当前启用' : '随时兜底'}
          </span>
        </div>
        <p class="sync-tier-desc">
          无需任何服务器配置，打开网页即可使用完整好友名片、学习小队与组队共斗体验。
        </p>
        <ul class="sync-feature-list">
          <li>✅ <strong>localStorage 本地持久化</strong>：账号、好友、小队与打卡战绩自动保存</li>
          <li>✅ <strong>BroadcastChannel 多标签实时联机</strong>：同浏览器开两个标签页切换账号即可体验真人实时共斗与互加好友</li>
          <li>✅ <strong>跨设备零后端互通</strong>：通过 <code>?addFriend=</code> 名片链接与 <code>?joinTeam=</code> 小队链接跨手机/电脑秒连</li>
        </ul>
      </section>

      <!-- Mode 2: Supabase / MemFire Cloud -->
      <section class="sync-tier-card ${status.mode === 'supabase' ? 'active' : ''}">
        <div class="sync-tier-head">
          <h4>2️⃣ Supabase / MemFire Cloud 云联机</h4>
          <span class="tier-status-pill ${status.mode === 'supabase' ? 'on' : ''}">
            ${status.mode === 'supabase' ? '☁️ 已连接云端' : (cfg.configured ? '已配置' : '可选启用')}
          </span>
        </div>
        <p class="sync-tier-desc">
          接入你自己的免费 Supabase 或 MemFire Cloud 实例，实现跨设备实时好友申请、在线小队作战室与共斗 Boss 血量同步。
        </p>

        <div class="security-warn">
          <span>⚠️</span>
          <span><strong>安全提示：</strong>仅填写前端公开的 <code>Publishable Anon Key</code>，<strong>严禁</strong>填写 <code>service_role</code> 私钥！</span>
        </div>

        <form id="social-cloud-config-form" autocomplete="off">
          <div class="social-field">
            <label for="cloud-url">Project URL</label>
            <input id="cloud-url" class="social-input mono" type="url" required
              placeholder="https://your-project.supabase.co"
              value="${escapeHtml(cfg.url || '')}" />
          </div>
          <div class="social-field">
            <label for="cloud-anon-key">Publishable Anon Key ${cfg.anonKeyMasked ? `(当前: ${escapeHtml(cfg.anonKeyMasked)})` : ''}</label>
            <input id="cloud-anon-key" class="social-input mono" type="password"
              placeholder="eyJhbGciOi... 或 sb_publishable_..." />
          </div>

          <div style="display:flex;gap:7px;flex-wrap:wrap;">
            <button type="submit" class="btn-primary btn-sm" style="flex:1;">☁️ 测试并启用</button>
            ${cfg.configured ? `<button type="button" id="btn-clear-cloud" class="btn-ghost btn-sm" style="color:#fda4af;">🔌 断开云同步</button>` : ''}
          </div>
        </form>

        ${uiState.cloudFeedback ? `
          <div style="font-size:12px;padding:7px 10px;border-radius:8px;background:${uiState.cloudFeedback.type === 'error' ? 'rgba(244,63,94,0.12)' : 'rgba(16,185,129,0.12)'};border:1px solid ${uiState.cloudFeedback.type === 'error' ? 'rgba(244,63,94,0.38)' : 'rgba(16,185,129,0.38)'};">
            ${escapeHtml(uiState.cloudFeedback.text)}
          </div>
        ` : ''}

        <div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:4px;">
          <button type="button" id="btn-copy-schema-sql" class="btn-ghost btn-sm" style="width:100%;">
            📋 一键复制建表 SQL (schema.sql)
          </button>
        </div>

        <details class="sql-preview">
          <summary>查看完整建表与 RLS 安全策略 SQL</summary>
          <pre class="sql-code-box">${escapeHtml(SUPABASE_SCHEMA_SQL || '-- 建表 SQL 未加载')}</pre>
        </details>
      </section>

      <!-- Mode 3: Built-in Site /api SQLite -->
      <section class="sync-tier-card ${status.mode === 'site-api' ? 'active' : ''}">
        <div class="sync-tier-head">
          <h4>3️⃣ 站点内置 /api/* SQLite 全栈模式</h4>
          <span class="tier-status-pill ${status.siteApiAvailable ? 'on' : ''}">
            ${status.siteApiAvailable ? '⚡ 已在线探测' : '⚪ 未挂载'}
          </span>
        </div>
        <p class="sync-tier-desc">
          系统初始化时已静默探测 <code>GET /api/health</code>：
          <strong style="color:${status.siteApiAvailable ? 'var(--emerald)' : 'var(--text-main)'};">
            ${status.siteApiAvailable ? '已发现全栈 API 服务，所有好友与小队数据直存 SQLite！' : '当前站点为纯静态托管，未检测到 /api 后端，已自动平滑切换至本地/云模式。'}
          </strong>
        </p>
        <div style="font-size:12px;color:var(--text-sub);line-height:1.55;">
          如需本地一键启动自托管全栈版（同时提供静态页面与 <code>/api/*</code> 联机服务）：
        </div>
        <code class="code-cmd">cd lexiblade-backend &amp;&amp; node dev-server.mjs</code>
        <p class="panel-hint">启动后刷新页面，前端将自动探测并切换到「⚡ 站点全栈 SQLite」模式。</p>
      </section>
    </div>
  `;
}

// ==================== MAIN SOCIAL VIEW RENDER ====================
export function renderSocialView() {
  const root = document.getElementById('social-root');
  if (!root) return;

  const account = socialStore.getAccount();
  const status = socialStore.getSyncStatus?.() || { mode: 'local-p2p', label: '本地+多标签实时', detail: '' };
  const friends = socialStore.getFriends?.() || [];
  const reqs = socialStore.getFriendRequests?.() || { incoming: [], outgoing: [] };
  const incomingCount = (reqs.incoming || []).length;
  const teams = socialStore.getTeams?.() || [];

  const modeClass =
    status.mode === 'supabase'
      ? 'mode-supabase'
      : status.mode === 'site-api'
      ? 'mode-site-api'
      : 'mode-local';

  const modeBadgeText =
    status.mode === 'supabase'
      ? '☁️ Supabase·MemFire 云联机'
      : status.mode === 'site-api'
      ? '⚡ 站点全栈 SQLite'
      : '🟢 本地+多标签实时';

  let tabBody = '';
  if (uiState.activeSubtab === 'teams') tabBody = renderTabTeamsHtml();
  else if (uiState.activeSubtab === 'cloud') tabBody = renderTabCloudHtml();
  else tabBody = renderTabFriendsHtml();

  root.innerHTML = `
    <div class="social-shell">
      <!-- Top Sync Status Bar -->
      <section class="social-sync-bar">
        <div class="sync-bar-left">
          <span class="sync-mode-badge ${modeClass}">${escapeHtml(modeBadgeText)}</span>
          <span class="sync-bar-detail">${escapeHtml(status.detail || '支持从简平台账号名片、好友邀请链接与英语学习小队实时共斗')}</span>
        </div>
        <div class="sync-bar-actions">
          <button type="button" id="btn-syncbar-invite" class="btn-ghost btn-sm">📥 粘贴邀请链接/口令</button>
          <button type="button" id="btn-syncbar-account" class="btn-ghost btn-sm">
            ${account ? `👤 ${escapeHtml(account.nickname)} · 切换账号` : '🪪 绑定从简账号'}
          </button>
          <button type="button" id="btn-syncbar-new-team" class="btn-primary btn-sm">✨ 新建学习小队</button>
        </div>
      </section>

      <!-- 3 Subtabs -->
      <nav class="social-subtabs" aria-label="社交与小队标签">
        <button type="button" class="social-subtab ${uiState.activeSubtab === 'friends' ? 'active' : ''}" data-social-tab="friends">
          <span>🪪 平台账号与好友</span>
          <span class="subtab-count ${incomingCount > 0 ? 'alert' : ''}">${incomingCount > 0 ? `${incomingCount} 新申请` : friends.length}</span>
        </button>
        <button type="button" class="social-subtab ${uiState.activeSubtab === 'teams' ? 'active' : ''}" data-social-tab="teams">
          <span>🛡️ 英语学习小队（组队共学）</span>
          <span class="subtab-count">${teams.length}</span>
        </button>
        <button type="button" class="social-subtab ${uiState.activeSubtab === 'cloud' ? 'active' : ''}" data-social-tab="cloud">
          <span>☁️ 云端联机与自托管设置</span>
        </button>
      </nav>

      <!-- Active Tab Body -->
      <div class="social-tab-content">
        ${tabBody}
      </div>
    </div>
  `;

  uiState.lastRenderSig = computeSocialSignature();
  bindSocialViewEvents(root);

  // Scroll squad feed to bottom when viewing teams
  const feedEl = document.getElementById('squad-feed-list');
  if (feedEl) feedEl.scrollTop = feedEl.scrollHeight;
}

// ==================== SOCIAL VIEW EVENT BINDING ====================
function bindSocialViewEvents(root) {
  // Sync bar actions
  root.querySelector('#btn-syncbar-account')?.addEventListener('click', () => openAccountModal());
  root.querySelector('#btn-syncbar-invite')?.addEventListener('click', () => openInviteModal());
  root.querySelector('#btn-syncbar-new-team')?.addEventListener('click', () => {
    uiState.activeSubtab = 'teams';
    uiState.createTeamOpen = true;
    renderSocialView();
    setTimeout(() => document.getElementById('team-create-name')?.focus(), 40);
  });

  // Subtabs
  root.querySelectorAll('[data-social-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      uiState.activeSubtab = btn.dataset.socialTab;
      renderSocialView();
    });
  });

  // Avatar pickers
  root.querySelectorAll('[data-avatar-picker]').forEach(picker => {
    const field = picker.dataset.avatarPicker;
    picker.querySelectorAll('[data-avatar-val]').forEach(opt => {
      opt.addEventListener('click', () => {
        const val = opt.dataset.avatarVal;
        if (field === 'bind') uiState.bindDraft.avatar = val;
        picker.querySelectorAll('.avatar-opt').forEach(b => b.classList.toggle('active', b === opt));
      });
    });
  });

  // Bind Clarvy Account form (inline Tab 1)
  const bindForm = root.querySelector('#social-bind-form');
  if (bindForm) {
    const acctInput = root.querySelector('#bind-platform-account');
    const nickInput = root.querySelector('#bind-nickname');
    const tbSelect = root.querySelector('#bind-textbook');
    const bioInput = root.querySelector('#bind-bio');

    acctInput?.addEventListener('input', () => { uiState.bindDraft.platformAccount = acctInput.value; });
    nickInput?.addEventListener('input', () => { uiState.bindDraft.nickname = nickInput.value; });
    tbSelect?.addEventListener('change', () => { uiState.bindDraft.targetTextbook = tbSelect.value; });
    bioInput?.addEventListener('input', () => { uiState.bindDraft.bio = bioInput.value; });

    bindForm.addEventListener('submit', async e => {
      e.preventDefault();
      const res = await socialStore.bindPlatformAccount({
        platformAccount: (acctInput?.value || '').trim(),
        nickname: (nickInput?.value || '').trim(),
        avatar: uiState.bindDraft.avatar,
        targetTextbook: tbSelect?.value || uiState.bindDraft.targetTextbook,
        bio: (bioInput?.value || '').trim()
      });
      if (!res?.ok) {
        showToast(res?.error || '绑定失败，请检查从简平台账号格式', 'error');
        return;
      }
      showToast(`🎉 已绑定从简账号！专属好友码：${res.account?.friendCode || ''}`, 'success');
      refreshTopbarAndBadge();
      renderSocialView();
    });
  }

  // Quick restore local account
  root.querySelectorAll('[data-switch-account]').forEach(btn => {
    btn.addEventListener('click', () => {
      const res = socialStore.switchAccount(btn.dataset.switchAccount);
      if (res?.ok) {
        showToast(`已切换登录为 ${res.account?.nickname || '词匠'}`, 'success');
        refreshTopbarAndBadge();
        renderSocialView();
      }
    });
  });

  // Bound Identity card buttons
  root.querySelector('#btn-copy-friend-code')?.addEventListener('click', async () => {
    const acct = socialStore.getAccount();
    if (!acct?.friendCode) return;
    const ok = await copyToClipboard(acct.friendCode);
    showToast(ok ? `已复制好友码：${acct.friendCode}` : `好友码：${acct.friendCode}`, ok ? 'success' : 'info');
  });

  root.querySelector('#btn-copy-friend-url')?.addEventListener('click', async () => {
    const url = socialStore.buildFriendInviteUrl();
    const ok = await copyToClipboard(url);
    showToast(ok ? '已复制好友名片链接！发送给同学打开即可跨设备互加好友' : '复制失败，请手动复制', ok ? 'success' : 'warn');
  });

  root.querySelector('#btn-copy-friend-token')?.addEventListener('click', async () => {
    const token = socialStore.encodeFriendCard();
    const ok = await copyToClipboard(token);
    showToast(ok ? '已复制名片口令 (LBCARD:...)，发给同学粘贴即可互加！' : '复制失败', ok ? 'success' : 'warn');
  });

  root.querySelector('#btn-open-account-mgr')?.addEventListener('click', () => openAccountModal());

  root.querySelector('#btn-feedback-copy-card')?.addEventListener('click', async () => {
    const url = socialStore.buildFriendInviteUrl();
    const ok = await copyToClipboard(url);
    showToast(ok ? '已复制你的名片链接，快发给 TA 吧！' : '复制失败', ok ? 'success' : 'warn');
  });

  root.querySelectorAll('[data-copy-my-card-remind]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const url = socialStore.buildFriendInviteUrl();
      const ok = await copyToClipboard(url);
      showToast(ok ? '已复制好友名片链接！对方点击即可跨设备确认互加' : '复制失败', ok ? 'success' : 'warn');
    });
  });

  // Search & Add Friend (live debounced search in-place without losing input focus)
  const searchInput = root.querySelector('#friend-search-input');
  const resultsSlot = root.querySelector('#friend-search-results-slot');
  let searchDebounceTimer = null;

  const renderSearchResultsInPlace = () => {
    if (!resultsSlot) return;
    const friendIdsNow = new Set((socialStore.getFriends?.() || []).map(f => f.accountId));
    if (!Array.isArray(uiState.searchResults)) {
      resultsSlot.innerHTML = '';
      return;
    }
    if (uiState.searchResults.length === 0) {
      resultsSlot.innerHTML = `
        <div class="search-results-box">
          <div class="panel-hint" style="padding:8px 10px;background:rgba(9,14,26,0.55);border-radius:8px;">
            未在当前节点找到匹配词匠。若对方在其他设备，请直接点击「➕ 添加好友」或发送你的好友名片链接给对方！
          </div>
        </div>
      `;
      return;
    }
    resultsSlot.innerHTML = `
      <div class="search-results-box">
        ${uiState.searchResults.map(u => {
          const already = friendIdsNow.has(u.accountId);
          return `
            <div class="search-user-row">
              <div class="search-user-info">
                <span style="font-size:21px;">${escapeHtml(u.avatar || '⚔️')}</span>
                <div>
                  <strong>
                    ${escapeHtml(u.nickname)}
                    ${u.isBot ? `<span class="ai-badge" style="margin-left:5px;">AI 陪练 · 非真人</span>` : ''}
                  </strong>
                  <span>${escapeHtml(getDisplayAccount(u))} · ${escapeHtml(u.friendCode || '')} · ${escapeHtml(getTextbookName(u.targetTextbook))}</span>
                </div>
              </div>
              ${already
                ? `<span class="seat-pill ready">✅ 已是好友</span>`
                : `<button type="button" class="btn-primary btn-sm" data-add-search-user="${escapeHtml(u.accountId)}" data-is-bot="${u.isBot ? '1' : '0'}">➕ 加好友</button>`
              }
            </div>
          `;
        }).join('')}
      </div>
    `;
    resultsSlot.querySelectorAll('[data-add-search-user]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const targetId = btn.dataset.addSearchUser;
        const isBot = btn.dataset.isBot === '1';
        if (!socialStore.getAccount()) {
          showToast('请先绑定从简平台账号', 'warn');
          openAccountModal();
          return;
        }
        const userObj = (uiState.searchResults || []).find(u => u.accountId === targetId);
        const res = isBot
          ? await socialStore.addAiCompanion(targetId)
          : await socialStore.sendFriendRequest(userObj || targetId);
        if (res?.ok) {
          showToast(res.message || '操作成功', 'success');
        } else {
          showToast(res?.error || '添加失败', 'error');
        }
        refreshTopbarAndBadge();
        renderSocialView();
      });
    });
  };

  const doSearch = async (openInviteOnToken = true) => {
    const q = (searchInput?.value || '').trim();
    uiState.friendQuery = q;
    if (!q) {
      uiState.searchResults = null;
      renderSearchResultsInPlace();
      return;
    }
    if (openInviteOnToken && (q.startsWith('LBCARD:') || q.includes('addFriend='))) {
      const parsed = socialStore.parseFriendInvite(q);
      if (parsed?.ok && parsed.profile) {
        openInviteModal({ type: 'friend', profile: parsed.profile, raw: q });
        return;
      }
    }
    if (!openInviteOnToken && (q.startsWith('LBCARD:') || q.includes('addFriend=') || q.length < 2)) {
      return;
    }
    const res = await socialStore.searchUsers(q);
    if ((searchInput?.value || '').trim() !== q) return;
    uiState.searchResults = res?.users || [];
    renderSearchResultsInPlace();
  };

  searchInput?.addEventListener('input', () => {
    uiState.friendQuery = searchInput.value;
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    if (!searchInput.value.trim()) {
      uiState.searchResults = null;
      renderSearchResultsInPlace();
      return;
    }
    searchDebounceTimer = setTimeout(() => doSearch(false), 220);
  });

  root.querySelector('#btn-search-users')?.addEventListener('click', () => doSearch(true));

  root.querySelector('#social-add-friend-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const q = (searchInput?.value || '').trim();
    uiState.friendQuery = q;
    if (!q) {
      showToast('请输入对方从简平台账号、好友码或名片口令', 'warn');
      return;
    }
    if (!socialStore.getAccount()) {
      const parsed = socialStore.parseFriendInvite(q);
      if (parsed?.ok && parsed.profile) {
        openInviteModal({ type: 'friend', profile: parsed.profile, raw: q });
        return;
      }
      showToast('请先绑定你的从简平台账号后再添加好友', 'warn');
      openAccountModal();
      return;
    }

    const res = await socialStore.sendFriendRequest(q);
    if (!res?.ok) {
      uiState.addFriendFeedback = { text: res?.error || '添加失败，请检查账号或口令', type: 'error', suggestCopyLink: false };
      showToast(res?.error || '添加好友失败', 'error');
    } else {
      const msg = res.message || '好友请求已发送';
      const suggestCopy = Boolean(res.needInviteLink) || res.status === 'pending_invite' || res.status === 'pending_external' || res.status === 'pending' || msg.includes('链接');
      uiState.addFriendFeedback = { text: msg, type: 'success', suggestCopyLink: suggestCopy };
      uiState.friendQuery = '';
      uiState.searchResults = null;
      showToast(msg, 'success');
    }
    refreshTopbarAndBadge();
    renderSocialView();
  });

  // Add from search results
  root.querySelectorAll('[data-add-search-user]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const targetId = btn.dataset.addSearchUser;
      const isBot = btn.dataset.isBot === '1';
      if (!socialStore.getAccount()) {
        showToast('请先绑定从简平台账号', 'warn');
        openAccountModal();
        return;
      }
      const userObj = (uiState.searchResults || []).find(u => u.accountId === targetId);
      const res = isBot
        ? await socialStore.addAiCompanion(targetId)
        : await socialStore.sendFriendRequest(userObj || targetId);
      if (res?.ok) {
        showToast(res.message || '操作成功', 'success');
      } else {
        showToast(res?.error || '添加失败', 'error');
      }
      refreshTopbarAndBadge();
      renderSocialView();
    });
  });

  // Add AI Companion buttons
  root.querySelectorAll('[data-add-ai-bot]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!socialStore.getAccount()) {
        showToast('请先绑定从简平台账号后再添加 AI 陪练学友', 'warn');
        openAccountModal();
        return;
      }
      const res = await socialStore.addAiCompanion(btn.dataset.addAiBot);
      if (res?.ok) {
        showToast(res.message || '🤖 已添加 AI 陪练学友！', 'success');
      } else {
        showToast(res?.error || '添加 AI 陪练失败', 'error');
      }
      renderSocialView();
    });
  });

  // Accept / Reject Friend Requests
  root.querySelectorAll('[data-req-accept]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const res = await socialStore.respondFriendRequest(btn.dataset.reqAccept, true);
      showToast(res?.message || (res?.ok ? '已同意好友申请！' : '处理失败'), res?.ok ? 'success' : 'error');
      refreshTopbarAndBadge();
      renderSocialView();
    });
  });

  root.querySelectorAll('[data-req-reject]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const res = await socialStore.respondFriendRequest(btn.dataset.reqReject, false);
      showToast(res?.message || '已忽略该好友申请', 'info');
      refreshTopbarAndBadge();
      renderSocialView();
    });
  });

  // Friend Card actions: Invite to team / Remove
  root.querySelectorAll('[data-invite-friend-team]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const friendId = btn.dataset.inviteFriendTeam;
      const teams = socialStore.getTeams?.() || [];
      const activeTeam = socialStore.getActiveTeam?.() || teams[0];
      if (!activeTeam) {
        uiState.activeSubtab = 'teams';
        uiState.createTeamOpen = true;
        showToast('请先创建一个英语学习小队，再邀请好友入席！', 'info');
        renderSocialView();
        return;
      }
      const res = await socialStore.inviteFriendToTeam(activeTeam.id, friendId);
      if (res?.ok) {
        showToast(res.message || `已邀请好友加入「${activeTeam.name}」`, 'success');
        uiState.activeSubtab = 'teams';
        renderSocialView();
      } else {
        showToast(res?.error || res?.message || '邀请失败', 'warn');
      }
    });
  });

  root.querySelectorAll('[data-remove-friend]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const res = await socialStore.removeFriend(btn.dataset.removeFriend);
      if (res?.ok) {
        showToast('已移除该好友', 'info');
        renderSocialView();
      }
    });
  });

  // ==================== TAB 2 EVENTS ====================
  root.querySelector('#btn-toggle-create-team')?.addEventListener('click', () => {
    uiState.createTeamOpen = !uiState.createTeamOpen;
    renderSocialView();
  });

  root.querySelectorAll('[data-select-team]').forEach(btn => {
    btn.addEventListener('click', () => {
      socialStore.setActiveTeam(btn.dataset.selectTeam);
      renderSocialView();
    });
  });

  // Join team by code or URL
  root.querySelector('#social-join-team-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const val = (root.querySelector('#join-team-input')?.value || '').trim();
    if (!val) {
      showToast('请输入集结码 (TEAM-...) 或粘贴邀请链接', 'warn');
      return;
    }
    if (!socialStore.getAccount()) {
      const parsed = socialStore.parseTeamInvite(val);
      if (parsed?.ok && parsed.invite) {
        openInviteModal({ type: 'team', invite: parsed.invite, raw: val });
        return;
      }
      showToast('请先绑定从简平台账号后再加入学习小队', 'warn');
      openAccountModal();
      return;
    }
    const res = await socialStore.joinTeamByCode(val);
    if (res?.ok) {
      showToast(`🛡️ 已成功加入学习小队「${res.team?.name || ''}」！`, 'success');
      renderSocialView();
    } else {
      showToast(res?.error || '未找到该集结码对应的小队', 'error');
    }
  });

  // Create team form
  const createForm = root.querySelector('#social-create-team-form');
  if (createForm) {
    const nameIn = root.querySelector('#team-create-name');
    const tbSel = root.querySelector('#team-create-tb');
    const unitSel = root.querySelector('#team-create-unit');
    const goalSel = root.querySelector('#team-create-goal');

    nameIn?.addEventListener('input', () => { uiState.createTeamDraft.name = nameIn.value; });
    goalSel?.addEventListener('change', () => { uiState.createTeamDraft.dailyGoal = Number(goalSel.value) || 6; });

    createForm.querySelectorAll('input[name="team-mode"]').forEach(radio => {
      radio.addEventListener('change', () => {
        uiState.createTeamDraft.mode = radio.value;
        createForm.querySelectorAll('.mode-radio-opt').forEach(lbl => {
          lbl.classList.toggle('selected', lbl.querySelector('input')?.checked);
        });
      });
    });

    tbSel?.addEventListener('change', () => {
      uiState.createTeamDraft.textbookId = tbSel.value;
      const tb = getTextbookById(tbSel.value);
      uiState.createTeamDraft.unitId = tb.units[0]?.id || '';
      if (unitSel) unitSel.innerHTML = renderUnitOptionsHtml(tb.id, uiState.createTeamDraft.unitId);
    });

    unitSel?.addEventListener('change', () => {
      uiState.createTeamDraft.unitId = unitSel.value;
    });

    createForm.addEventListener('submit', async e => {
      e.preventDefault();
      if (!socialStore.getAccount()) {
        showToast('请先绑定你的从简平台账号再创建小队', 'warn');
        openAccountModal();
        return;
      }
      const tb = getTextbookById(tbSel?.value || uiState.createTeamDraft.textbookId);
      const unit = tb.units.find(u => u.id === unitSel?.value) || tb.units[0];
      const name = (nameIn?.value || '').trim();
      if (!name) {
        showToast('请填写小队名称', 'warn');
        return;
      }
      const res = await socialStore.createTeam({
        name,
        mode: uiState.createTeamDraft.mode,
        textbookId: tb.id,
        textbookName: tb.name,
        unitId: unit.id,
        unitName: unit.name,
        dailyGoal: Number(goalSel?.value) || 6
      });
      if (!res?.ok) {
        showToast(res?.error || '创建小队失败', 'error');
        return;
      }
      uiState.createTeamDraft.name = '';
      uiState.createTeamOpen = false;
      showToast(`🛡️ 小队「${res.team?.name}」已成立！集结码：${getTeamCode(res.team)}`, 'success');
      renderSocialView();
    });
  }

  // Empty state quick actions
  root.querySelector('#btn-empty-bind-first')?.addEventListener('click', () => openAccountModal());
  root.querySelector('#btn-quick-demo-squad')?.addEventListener('click', async () => {
    const acct = socialStore.getAccount();
    if (!acct) {
      openAccountModal();
      return;
    }
    const tb = getTextbookById(acct.targetTextbook);
    const unit = tb.units[0];
    const created = await socialStore.createTeam({
      name: `${acct.nickname}的词锋突击队`,
      mode: 'raid',
      textbookId: tb.id,
      textbookName: tb.name,
      unitId: unit.id,
      unitName: unit.name,
      dailyGoal: 6
    });
    if (created?.ok && created.team) {
      const bot = AI_STUDY_COMPANIONS?.[0];
      if (bot) {
        await socialStore.addAiCompanion(bot.accountId);
        await socialStore.inviteFriendToTeam(created.team.id, bot.accountId);
      }
      uiState.createTeamOpen = false;
      showToast('⚡ 已创建共斗小队并拉入 AI 陪练，随时可以开战！', 'success');
      renderSocialView();
    }
  });

  // Active team actions
  const activeTeam = socialStore.getActiveTeam?.() || (socialStore.getTeams?.() || [])[0] || null;
  if (activeTeam) {
    root.querySelector('#btn-copy-rally-code')?.addEventListener('click', async () => {
      const code = getTeamCode(activeTeam);
      const ok = await copyToClipboard(code);
      showToast(ok ? `已复制小队集结码：${code}` : `集结码：${code}`, ok ? 'success' : 'info');
    });

    root.querySelectorAll('[data-copy-team-url]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const url = socialStore.buildTeamInviteUrl(btn.dataset.copyTeamUrl);
        const ok = await copyToClipboard(url);
        showToast(ok ? '已复制小队邀请链接！发给同学打开即可直接加入本队' : '复制失败', ok ? 'success' : 'warn');
      });
    });

    root.querySelector('#btn-leave-team')?.addEventListener('click', async () => {
      const res = await socialStore.leaveTeam(activeTeam.id);
      if (res?.ok) {
        showToast(`已退出学习小队「${activeTeam.name}」`, 'info');
        renderSocialView();
      }
    });

    // Empty seat invite friend picker
    root.querySelectorAll('[data-seat-invite-btn]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const idx = btn.dataset.seatInviteBtn;
        const sel = root.querySelector(`[data-seat-friend-select="${idx}"]`);
        const friendId = sel?.value;
        if (!friendId) return;
        const res = await socialStore.inviteFriendToTeam(activeTeam.id, friendId);
        showToast(res?.message || (res?.ok ? '已拉入好友入席！' : (res?.error || '邀请失败')), res?.ok ? 'success' : 'warn');
        renderSocialView();
      });
    });

    root.querySelectorAll('[data-go-add-friends]').forEach(btn => {
      btn.addEventListener('click', () => {
        uiState.activeSubtab = 'friends';
        renderSocialView();
      });
    });

    root.querySelectorAll('[data-quick-add-ai-to-team]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const teamId = btn.dataset.quickAddAiToTeam;
        const memberIds = new Set((activeTeam.members || []).map(m => m.accountId));
        const bot = (AI_STUDY_COMPANIONS || []).find(b => !memberIds.has(b.accountId));
        if (!bot) {
          showToast('两位 AI 陪练均已在本小队中', 'info');
          return;
        }
        await socialStore.addAiCompanion(bot.accountId);
        const res = await socialStore.inviteFriendToTeam(teamId, bot.accountId);
        showToast(res?.message || `🤖 ${bot.nickname} 已加入小队！`, res?.ok ? 'success' : 'warn');
        renderSocialView();
      });
    });

    // Duration toggle (3 scientific modes: focus / standard / quick)
    root.querySelectorAll('[data-squad-dur]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextDur = btn.dataset.squadDur;
        uiState.squadDurationMode = SQUAD_DURATION_META[nextDur] ? nextDur : 'focus';
        renderSocialView();
      });
    });

    // Toggle ready
    root.querySelector('#btn-toggle-ready')?.addEventListener('click', async () => {
      const res = await socialStore.toggleMemberReady(activeTeam.id);
      if (res?.ok) {
        audio.playKeyOk(5);
        renderSocialView();
      }
    });

    // Launch team battle!
    root.querySelector('#btn-launch-team-battle')?.addEventListener('click', () => {
      const { textbook, unit } = getUnitForTeam(activeTeam);
      const durMeta = SQUAD_DURATION_META[uiState.squadDurationMode] || SQUAD_DURATION_META.focus;
      if (typeof uiState.callbacks.onLaunchTeamBattle === 'function') {
        uiState.callbacks.onLaunchTeamBattle({
          team: activeTeam,
          words: unit.words.slice(0, durMeta.wordCount),
          textbookId: textbook.id,
          textbookName: textbook.name,
          unitName: unit.name,
          modeOverride: durMeta.id
        });
      } else {
        showToast('战斗引擎尚未挂载 onLaunchTeamBattle 回调', 'warn');
      }
    });

    // Launch team weak words battle!
    root.querySelector('#btn-launch-team-weak')?.addEventListener('click', () => {
      const weakRaw = socialStore.getTeamSharedWeakWords?.(activeTeam.id) || [];
      if (weakRaw.length === 0) return;
      const { textbook, unit } = getUnitForTeam(activeTeam);
      const seen = new Set();
      const weakDeck = [];

      for (const item of weakRaw) {
        const wordStr = (typeof item === 'string' ? item : item.word || '').trim().toLowerCase();
        if (!wordStr || seen.has(wordStr)) continue;
        seen.add(wordStr);
        const catalogHit = findWordInCatalog(wordStr);
        weakDeck.push(
          catalogHit
            ? { ...catalogHit }
            : autoForgeWeapon({ word: wordStr, zh: (typeof item === 'object' && item.zh) || '小队薄弱词' }, weakDeck.length)
        );
        if (weakDeck.length >= 10) break;
      }

      // Ensure at least 4 words by padding from the squad's current unit
      for (const w of unit.words) {
        if (weakDeck.length >= 4) break;
        if (!seen.has(w.word.toLowerCase())) {
          seen.add(w.word.toLowerCase());
          weakDeck.push({ ...w });
        }
      }

      const weakMode = weakDeck.length <= 4 ? 'quick' : (weakDeck.length <= 6 ? 'focus' : 'standard');
      if (typeof uiState.callbacks.onLaunchTeamBattle === 'function') {
        uiState.callbacks.onLaunchTeamBattle({
          team: activeTeam,
          words: weakDeck,
          textbookId: textbook.id,
          textbookName: textbook.name,
          unitName: `${activeTeam.name} · 薄弱词团灭局`,
          modeOverride: weakMode
        });
      }
    });

    // Speak word chips
    root.querySelectorAll('[data-speak-word]').forEach(el => {
      el.addEventListener('click', () => {
        const w = el.dataset.speakWord;
        if (w) audio.speak(w);
      });
    });

    // Quick cheer buttons
    root.querySelectorAll('[data-quick-cheer]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const text = btn.dataset.quickCheer;
        if (!text) return;
        const res = await socialStore.postTeamMessage(activeTeam.id, text, 'chat');
        if (res?.ok) renderSocialView();
      });
    });

    // Squad chat form
    root.querySelector('#squad-chat-form')?.addEventListener('submit', async e => {
      e.preventDefault();
      const input = root.querySelector('#squad-chat-input');
      const text = (input?.value || '').trim();
      if (!text) return;
      const res = await socialStore.postTeamMessage(activeTeam.id, text, 'chat');
      if (res?.ok) {
        if (input) input.value = '';
        renderSocialView();
      } else {
        showToast(res?.error || '发送失败', 'error');
      }
    });
  }

  // ==================== TAB 3 EVENTS ====================
  root.querySelector('#social-cloud-config-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const url = (root.querySelector('#cloud-url')?.value || '').trim();
    const anonKey = (root.querySelector('#cloud-anon-key')?.value || '').trim();
    if (!url || !anonKey) {
      uiState.cloudFeedback = { text: '请同时填写 Project URL 与 Publishable Anon Key', type: 'error' };
      renderSocialView();
      return;
    }
    if (anonKey.toLowerCase().includes('service_role')) {
      uiState.cloudFeedback = { text: '检测到疑似 service_role 密钥！请仅使用公开的 anon/publishable key。', type: 'error' };
      renderSocialView();
      return;
    }
    uiState.cloudFeedback = { text: '⏳ 正在测试连接云端 lb_profiles 表...', type: 'info' };
    renderSocialView();

    const res = await socialStore.testAndSaveCloudConfig({ url, anonKey });
    if (res?.ok) {
      uiState.cloudFeedback = { text: '☁️ 连接成功！已启用 Supabase / MemFire Cloud 实时云同步。', type: 'success' };
      showToast('☁️ 云端联机同步已启用！', 'success');
    } else {
      uiState.cloudFeedback = { text: `连接失败：${res?.error || '请确认已执行 schema.sql 且 URL/Anon Key 正确'}`, type: 'error' };
      showToast('云端连接测试失败，请检查配置与建表 SQL', 'error');
    }
    renderSocialView();
  });

  root.querySelector('#btn-clear-cloud')?.addEventListener('click', () => {
    socialStore.clearCloudConfig();
    uiState.cloudFeedback = { text: '已断开云同步，当前已回退到本地+多标签实时模式。', type: 'info' };
    showToast('已断开云端同步配置', 'info');
    renderSocialView();
  });

  root.querySelector('#btn-copy-schema-sql')?.addEventListener('click', async () => {
    const ok = await copyToClipboard(SUPABASE_SCHEMA_SQL || '');
    showToast(ok ? '📋 已复制完整 schema.sql！粘贴到 Supabase / MemFire SQL Editor 运行即可' : '复制失败', ok ? 'success' : 'warn');
  });
}

// ==================== MODAL: ACCOUNT MANAGEMENT (#account-modal) ====================
function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.add('hidden');
}

export function openAccountModal(opts = {}) {
  const modal = document.getElementById('account-modal');
  const body = document.getElementById('account-modal-body');
  if (!modal || !body) {
    // Fallback: navigate to social view tab 1
    uiState.activeSubtab = 'friends';
    uiState.callbacks.onSwitchView?.('social');
    renderSocialView();
    return;
  }

  uiState.accountModalAddingNew = Boolean(opts.addNew);
  renderAccountModalBody();
  modal.classList.remove('hidden');
}

function formatSyncClock(ts) {
  const n = Number(ts);
  if (!Number.isFinite(n) || n <= 0) return '';
  try {
    const d = new Date(n);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  } catch (_) {
    return '';
  }
}

function getCloudSyncSummaryStats() {
  try {
    const bundle = exportLocalBundle();
    const s = bundle?.summary || {};
    return {
      mastered: Number(s.masteredCount) || 0,
      mistakes: Number(s.mistakesCount) || 0,
      campaign: Number(s.campaignClearedCount) || 0,
      grammar: Number(s.grammarMasteredCount) || 0,
      aiNotes: Number(s.aiNotesCount) || 0,
      tutorMessages: Number(s.tutorMessagesCount) || 0,
      tutorSessions: Number(s.tutorSessionsCount) || 0,
      radio: Number(s.radioListenedCount) || 0
    };
  } catch (_) {
    return { mastered: 0, mistakes: 0, campaign: 0, grammar: 0, aiNotes: 0, tutorMessages: 0, tutorSessions: 0, radio: 0 };
  }
}

function renderCloudSyncCardHtml(oauthConnected) {
  const syncState = cloudSyncManager.getState?.() || {};
  const canCloudSync = Boolean(oauthConnected || syncState.serverSessionActive);
  const isSyncing = syncState.status === 'syncing';
  const isOffline = syncState.status === 'offline' || syncState.apiAvailable === false;
  const clock = formatSyncClock(syncState.lastSyncedAt);

  let statusLabel = '等待登录从简账号';
  let statusTone = 'idle';
  if (isSyncing) {
    statusLabel = '同步中…';
    statusTone = 'syncing';
  } else if (isOffline && !canCloudSync) {
    statusLabel = '本地离线模式';
    statusTone = 'offline';
  } else if (canCloudSync && clock) {
    statusLabel = `已云同步 · ${clock}`;
    statusTone = 'synced';
  } else if (isOffline) {
    statusLabel = '本地离线模式';
    statusTone = 'offline';
  } else if (canCloudSync) {
    statusLabel = syncState.lastError ? '云同步待重试' : '云同步已就绪';
    statusTone = syncState.lastError ? 'warn' : 'ready';
  }

  const stats = getCloudSyncSummaryStats();
  const errorLine = syncState.lastError
    ? `<div class="cloud-sync-err">${escapeHtml(String(syncState.lastError))}</div>`
    : '';

  return `
    <div class="cloud-sync-card" id="cloud-sync-card">
      <div class="cloud-sync-head">
        <div class="cloud-sync-title">☁️ 跨设备云同步与本地存档</div>
        <span class="cloud-sync-pill is-${statusTone}" data-cloud-sync-status>${escapeHtml(statusLabel)}</span>
      </div>
      <div class="cloud-sync-stats" aria-label="已托管学习资产摘要">
        <span>熟词 <strong>${stats.mastered}</strong></span>
        <span>错词 <strong>${stats.mistakes}</strong></span>
        <span>闯关 <strong>${stats.campaign}</strong></span>
        <span>语法 <strong>${stats.grammar}</strong></span>
        <span>AI 笔记 <strong>${stats.aiNotes}</strong></span>
        <span>AI 问答 <strong>${stats.tutorMessages}</strong></span>
        <span>随身听 <strong>${stats.radio}/24</strong></span>
      </div>
      ${!canCloudSync ? `
        <div class="cloud-sync-hint">登录从简账号后，手机/电脑自动无损合并全部 11 项学习资产、AI 问答与随身听进度（0 Token）</div>
      ` : ''}
      ${errorLine}
      <div class="cloud-sync-actions">
        ${canCloudSync ? `
          <button type="button" class="btn-primary btn-sm" data-cloud-sync-now ${isSyncing ? 'disabled' : ''}>${isSyncing ? '同步中…' : '☁️ 立即云同步'}</button>
        ` : ''}
        <button type="button" class="btn-ghost btn-sm" data-cloud-export>⬇️ 导出 JSON 存档</button>
        <button type="button" class="btn-ghost btn-sm" data-cloud-import>⬆️ 导入合并 JSON</button>
        <input type="file" accept="application/json,.json" class="hidden" id="cloud-import-file-input" />
      </div>
    </div>
  `;
}

function bindCloudSyncCardEvents(host) {
  if (!host) return;
  const syncBtn = host.querySelector('[data-cloud-sync-now]');
  const exportBtn = host.querySelector('[data-cloud-export]');
  const importBtn = host.querySelector('[data-cloud-import]');
  const fileInput = host.querySelector('#cloud-import-file-input');

  syncBtn?.addEventListener('click', async () => {
    syncBtn.disabled = true;
    syncBtn.textContent = '同步中…';
    try {
      const state = cloudSyncManager.getState?.() || {};
      if (!state.serverSessionActive) {
        await cloudSyncManager.establishServerSession?.();
      }
      const res = await cloudSyncManager.syncNow({ reason: 'manual', force: true });
      if (res && res.ok === false) {
        showToast(res.error || '云同步失败，请稍后重试', 'error');
      } else {
        showToast('☁️ 全部学习资产已与云端无损合并同步！', 'success');
      }
    } catch (err) {
      showToast(`云同步失败：${err?.message || '网络异常'}`, 'error');
    } finally {
      refreshAccountCloudSyncCard();
    }
  });

  exportBtn?.addEventListener('click', () => {
    try {
      downloadProgressBackupJson();
      showToast('⬇️ 已导出学习进度 JSON 存档（含 10 项核心资产）', 'success');
    } catch (err) {
      showToast(`导出存档失败：${err?.message || '未知错误'}`, 'error');
    }
  });

  importBtn?.addEventListener('click', () => {
    if (fileInput) {
      fileInput.value = '';
      fileInput.click();
    }
  });

  fileInput?.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importProgressBackupJson(text);
      if (res && res.ok === false) {
        showToast(res.message || res.error || '导入失败：无效的 JSON 存档文件', 'error');
        return;
      }
      const stats = getCloudSyncSummaryStats();
      showToast(`✅ 存档已无损合并！当前熟词 ${stats.mastered} · 错词 ${stats.mistakes} · AI 笔记 ${stats.aiNotes} · AI 问答 ${stats.tutorMessages}`, 'success');
      refreshAccountCloudSyncCard();
    } catch (err) {
      showToast(`导入失败：${err?.message || '文件解析错误'}`, 'error');
    }
  });
}

function refreshAccountCloudSyncCard() {
  const modal = document.getElementById('account-modal');
  if (!modal || modal.classList.contains('hidden')) return;
  const host = modal.querySelector('#cloud-sync-card-host');
  if (!host) return;
  const oauth = getAuthState();
  const oauthConnected = Boolean(oauth && oauth.connected);
  host.innerHTML = renderCloudSyncCardHtml(oauthConnected);
  bindCloudSyncCardEvents(host);
}

function renderAccountModalBody() {
  const body = document.getElementById('account-modal-body');
  if (!body) return;

  const account = socialStore.getAccount();
  const oauth = getAuthState();
  const oauthConnected = Boolean(oauth && oauth.connected);
  const oauthDisplayName = oauth?.user?.displayName || oauth?.user?.name || '从简用户';
  const oauthSub = oauth?.user?.sub || '';
  const localAccounts = socialStore.listLocalAccounts?.() || [];
  const showBindForm = !account || uiState.accountModalAddingNew;
  let selectedAvatar = showBindForm ? uiState.bindDraft.avatar : (account.avatar || '⚔️');

  const oauthSectionHtml = oauthConnected
    ? `
      <div class="clarvy-oauth-box is-connected" style="margin-bottom:12px;padding:10px 12px;border-radius:10px;border:1px solid rgba(16,185,129,0.35);background:rgba(16,185,129,0.08);">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <div style="min-width:0;">
            <div style="font-size:12px;font-weight:700;color:#10b981;">✦ 从简 Clarvy 真实授权（PKCE · 站内 AI 额度）</div>
            <div style="font-size:13px;margin-top:2px;">
              <strong>${escapeHtml(oauthDisplayName)}</strong>
              ${oauthSub ? `<span class="panel-hint" style="margin-left:6px;">(${escapeHtml(oauthSub)})</span>` : ''}
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn-primary btn-sm" id="btn-modal-open-ai">✦ 打开 AI 助教</button>
            <button type="button" class="btn-ghost btn-sm" id="btn-modal-oauth-logout">断开从简授权</button>
          </div>
        </div>
      </div>
    `
    : `
      <div class="clarvy-oauth-box" style="margin-bottom:12px;padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:rgba(99,102,241,0.07);">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <div style="min-width:0;flex:1 1 220px;">
            <div style="font-size:12px;font-weight:700;">✦ 从简 Clarvy 真实授权（PKCE · 站内 AI 额度）</div>
            <div class="panel-hint" style="margin-top:2px;font-size:12px;">一键连接你的从简平台账号即可站内直调 AI，绝不索要密码</div>
          </div>
          <button type="button" class="btn-primary btn-sm" id="btn-modal-oauth-login">⚡ 一键从简 PKCE 授权</button>
        </div>
      </div>
    `;

  body.innerHTML = `
    <div class="modal-head">
      <div>
        <span class="clarvy-tag">从简 Clarvy 平台身份</span>
        <h3>${showBindForm ? (account ? '➕ 绑定新本机测试账号' : '🪪 绑定从简平台账号') : '⚙️ 管理我的从简账号名片'}</h3>
      </div>
      <button type="button" class="modal-close-btn" id="btn-close-account-modal" aria-label="关闭">✕</button>
    </div>

    ${oauthSectionHtml}

    <div id="cloud-sync-card-host">
      ${renderCloudSyncCardHtml(oauthConnected)}
    </div>

    ${showBindForm ? `
      <div class="security-notice">
        <span>🔒</span>
        <span>仅使用平台账号标识建立好友名片与组队标识，绝不索取平台登录密码。</span>
      </div>
      <form id="modal-bind-form" autocomplete="off">
        <div class="social-form-grid">
          <div class="social-field">
            <label for="m-bind-acct">从简平台账号（邮箱/用户名）*</label>
            <input id="m-bind-acct" class="social-input" type="text" maxlength="64" required placeholder="name@gmail.com 或 @handle" />
          </div>
          <div class="social-field">
            <label for="m-bind-nick">词匠昵称 *</label>
            <input id="m-bind-nick" class="social-input" type="text" maxlength="20" required placeholder="如：星辰剑客" />
          </div>
        </div>
        <div class="social-field">
          <label>头像徽章</label>
          ${renderAvatarPickerHtml(selectedAvatar, 'modal-bind')}
        </div>
        <div class="social-form-grid">
          <div class="social-field">
            <label for="m-bind-tb">目标教材</label>
            <select id="m-bind-tb" class="social-select">${renderTextbookOptionsHtml(uiState.bindDraft.targetTextbook)}</select>
          </div>
          <div class="social-field">
            <label for="m-bind-bio">学习宣言</label>
            <input id="m-bind-bio" class="social-input" type="text" maxlength="60" value="每天 6 分钟，科学攻克核心词！" />
          </div>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px;">
          ${account ? `<button type="button" class="btn-ghost btn-sm" id="btn-cancel-add-new">返回当前账号</button>` : ''}
          <button type="submit" class="btn-primary">🪪 确认绑定并启用</button>
        </div>
      </form>
    ` : `
      <div class="invite-preview-box">
        <div style="display:flex;align-items:center;gap:12px;">
          <div class="identity-avatar" style="width:50px;height:50px;font-size:25px;">${escapeHtml(account.avatar || '⚔️')}</div>
          <div>
            <strong style="font-size:16px;display:block;">${escapeHtml(account.nickname)}</strong>
            <div class="identity-account-line">${escapeHtml(getDisplayAccount(account))} · ${escapeHtml(account.friendCode || '')}</div>
          </div>
        </div>
        <div class="identity-actions mt-sm">
          <button type="button" class="btn-ghost btn-sm" id="m-copy-code">📋 复制好友码</button>
          <button type="button" class="btn-primary btn-sm" id="m-copy-url">🔗 复制好友名片链接</button>
          <button type="button" class="btn-ghost btn-sm" id="m-copy-token">🎫 复制口令</button>
        </div>
      </div>

      <form id="modal-edit-profile-form" autocomplete="off">
        <div class="social-form-grid">
          <div class="social-field">
            <label for="m-edit-nick">修改词匠昵称</label>
            <input id="m-edit-nick" class="social-input" type="text" maxlength="20" required value="${escapeHtml(account.nickname || '')}" />
          </div>
          <div class="social-field">
            <label for="m-edit-tb">目标教材</label>
            <select id="m-edit-tb" class="social-select">${renderTextbookOptionsHtml(account.targetTextbook)}</select>
          </div>
        </div>
        <div class="social-field">
          <label>更换头像徽章</label>
          ${renderAvatarPickerHtml(selectedAvatar, 'modal-edit')}
        </div>
        <div class="social-field">
          <label for="m-edit-bio">学习宣言</label>
          <input id="m-edit-bio" class="social-input" type="text" maxlength="60" value="${escapeHtml(account.bio || '')}" />
        </div>
        <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;margin-top:10px;">
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn-ghost btn-sm" id="btn-modal-add-another">➕ 绑定新账号(双开自测)</button>
            <button type="button" class="btn-ghost btn-sm" id="btn-modal-logout" style="color:#fda4af;">🚪 退出登录</button>
          </div>
          <button type="submit" class="btn-primary btn-sm">💾 保存名片</button>
        </div>
      </form>
    `}

    ${localAccounts.length > 0 ? `
      <div class="mt-md" style="padding-top:12px;border-top:1px solid var(--border);">
        <div class="panel-head" style="margin-bottom:6px;">
          <h4 style="font-size:13px;font-weight:800;">🔄 本机多账号快速切换（双标签页联机自测利器）</h4>
        </div>
        <div class="local-accounts-list">
          ${localAccounts.map(la => {
            const isCur = account && la.accountId === account.accountId;
            return `
              <div class="local-acct-row ${isCur ? 'current' : ''}">
                <div class="search-user-info">
                  <span style="font-size:18px;">${escapeHtml(la.avatar || '⚔️')}</span>
                  <div>
                    <strong>${escapeHtml(la.nickname)}</strong>
                    <span>${escapeHtml(getDisplayAccount(la))} · ${escapeHtml(la.friendCode || '')}</span>
                  </div>
                </div>
                ${isCur
                  ? `<span class="seat-pill ready">当前使用中</span>`
                  : `<button type="button" class="btn-ghost btn-sm" data-modal-switch="${escapeHtml(la.accountId)}">切换账号</button>`
                }
              </div>
            `;
          }).join('')}
        </div>
      </div>
    ` : ''}
  `;

  body.querySelector('#btn-close-account-modal')?.addEventListener('click', () => closeModal('account-modal'));

  bindCloudSyncCardEvents(body.querySelector('#cloud-sync-card-host'));

  body.querySelector('#btn-modal-oauth-login')?.addEventListener('click', () => {
    trackClarvyEvent('ai_oauth_start', 'account_modal');
    loginWithClarvy();
  });

  body.querySelector('#btn-modal-open-ai')?.addEventListener('click', () => {
    closeModal('account-modal');
    window.dispatchEvent(new CustomEvent('lexiblade:open-ai-studio', { detail: { source: 'account_modal' } }));
  });

  body.querySelector('#btn-modal-oauth-logout')?.addEventListener('click', () => {
    logoutClarvyAuth();
    trackClarvyEvent('ai_oauth_logout', 'account_modal');
    showToast('已断开从简 Clarvy PKCE 授权', 'info');
    refreshTopbarAndBadge();
    renderAccountModalBody();
  });

  // Avatar selection in modal
  body.querySelectorAll('[data-avatar-picker] [data-avatar-val]').forEach(opt => {
    opt.addEventListener('click', () => {
      selectedAvatar = opt.dataset.avatarVal;
      opt.parentElement?.querySelectorAll('.avatar-opt').forEach(b => b.classList.toggle('active', b === opt));
    });
  });

  // Bind new account
  body.querySelector('#modal-bind-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const res = await socialStore.bindPlatformAccount({
      platformAccount: (body.querySelector('#m-bind-acct')?.value || '').trim(),
      nickname: (body.querySelector('#m-bind-nick')?.value || '').trim(),
      avatar: selectedAvatar,
      targetTextbook: body.querySelector('#m-bind-tb')?.value || TEXTBOOKS[1]?.id,
      bio: (body.querySelector('#m-bind-bio')?.value || '').trim()
    });
    if (!res?.ok) {
      showToast(res?.error || '绑定失败，请检查账号格式', 'error');
      return;
    }
    uiState.accountModalAddingNew = false;
    showToast(`🎉 欢迎，${res.account?.nickname}！好友码：${res.account?.friendCode || ''}`, 'success');
    refreshTopbarAndBadge();
    renderAccountModalBody();
    if (document.getElementById('view-social')?.classList.contains('active')) renderSocialView();
  });

  body.querySelector('#btn-cancel-add-new')?.addEventListener('click', () => {
    uiState.accountModalAddingNew = false;
    renderAccountModalBody();
  });

  // Edit profile
  body.querySelector('#modal-edit-profile-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const res = await socialStore.updateProfile({
      nickname: (body.querySelector('#m-edit-nick')?.value || '').trim(),
      avatar: selectedAvatar,
      targetTextbook: body.querySelector('#m-edit-tb')?.value,
      bio: (body.querySelector('#m-edit-bio')?.value || '').trim()
    });
    if (res?.ok) {
      showToast('已更新从简账号名片！', 'success');
      refreshTopbarAndBadge();
      closeModal('account-modal');
      if (document.getElementById('view-social')?.classList.contains('active')) renderSocialView();
    } else {
      showToast(res?.error || '更新失败', 'error');
    }
  });

  body.querySelector('#m-copy-code')?.addEventListener('click', async () => {
    const a = socialStore.getAccount();
    if (a?.friendCode) {
      const ok = await copyToClipboard(a.friendCode);
      showToast(ok ? `已复制好友码：${a.friendCode}` : a.friendCode, ok ? 'success' : 'info');
    }
  });

  body.querySelector('#m-copy-url')?.addEventListener('click', async () => {
    const ok = await copyToClipboard(socialStore.buildFriendInviteUrl());
    showToast(ok ? '已复制好友名片链接！' : '复制失败', ok ? 'success' : 'warn');
  });

  body.querySelector('#m-copy-token')?.addEventListener('click', async () => {
    const ok = await copyToClipboard(socialStore.encodeFriendCard());
    showToast(ok ? '已复制 LBCARD 名片口令！' : '复制失败', ok ? 'success' : 'warn');
  });

  body.querySelector('#btn-modal-add-another')?.addEventListener('click', () => {
    uiState.accountModalAddingNew = true;
    renderAccountModalBody();
  });

  body.querySelector('#btn-modal-logout')?.addEventListener('click', () => {
    socialStore.logoutAccount();
    uiState.accountModalAddingNew = false;
    showToast('已退出当前从简账号', 'info');
    refreshTopbarAndBadge();
    renderAccountModalBody();
    if (document.getElementById('view-social')?.classList.contains('active')) renderSocialView();
  });

  body.querySelectorAll('[data-modal-switch]').forEach(btn => {
    btn.addEventListener('click', () => {
      const res = socialStore.switchAccount(btn.dataset.modalSwitch);
      if (res?.ok) {
        uiState.accountModalAddingNew = false;
        showToast(`已切换为 ${res.account?.nickname}`, 'success');
        refreshTopbarAndBadge();
        renderAccountModalBody();
        if (document.getElementById('view-social')?.classList.contains('active')) renderSocialView();
      }
    });
  });
}

// ==================== MODAL: FRIEND / TEAM INVITE (#invite-modal) ====================
export function openInviteModal(payload = null) {
  const modal = document.getElementById('invite-modal');
  const body = document.getElementById('invite-modal-body');
  if (!modal || !body) return;

  if (typeof payload === 'string' && payload.trim()) {
    const trimmed = payload.trim();
    const fParsed = socialStore.parseFriendInvite(trimmed);
    if (fParsed?.ok && fParsed.profile) {
      uiState.pendingInvite = { type: 'friend', profile: fParsed.profile, raw: trimmed };
    } else {
      const tParsed = socialStore.parseTeamInvite(trimmed);
      if (tParsed?.ok && tParsed.invite) {
        uiState.pendingInvite = { type: 'team', invite: tParsed.invite, raw: trimmed };
      } else {
        uiState.pendingInvite = { type: 'paste', raw: trimmed };
      }
    }
  } else if (payload && (payload.type === 'friend' || payload.type === 'team')) {
    uiState.pendingInvite = payload;
  } else {
    uiState.pendingInvite = { type: 'paste', raw: '' };
  }

  renderInviteModalBody();
  modal.classList.remove('hidden');
}

function renderInviteModalBody() {
  const body = document.getElementById('invite-modal-body');
  if (!body) return;

  const inv = uiState.pendingInvite || { type: 'paste', raw: '' };
  const account = socialStore.getAccount();
  let quickAvatar = uiState.bindDraft.avatar || '⚔️';

  const quickBindSection = !account ? `
    <div class="invite-quick-bind">
      <div style="font-size:13px;font-weight:800;margin-bottom:6px;color:#bae6fd;">
        🪪 一步绑定你的从简平台账号并完成接受
      </div>
      <div class="security-notice" style="margin-bottom:8px;padding:7px 10px;">
        <span>🔒</span>
        <span>仅使用平台账号标识建立好友名片与组队标识，绝不索取平台登录密码。</span>
      </div>
      <div class="social-form-grid">
        <div class="social-field" style="margin-bottom:6px;">
          <label for="inv-quick-acct">我的从简平台账号 *</label>
          <input id="inv-quick-acct" class="social-input" type="text" maxlength="64" required placeholder="邮箱或 @用户名" />
        </div>
        <div class="social-field" style="margin-bottom:6px;">
          <label for="inv-quick-nick">我的词匠昵称 *</label>
          <input id="inv-quick-nick" class="social-input" type="text" maxlength="20" required placeholder="如：疾风学者" />
        </div>
      </div>
      <div class="social-field" style="margin-bottom:0;">
        <label>选择头像</label>
        ${renderAvatarPickerHtml(quickAvatar, 'invite-quick')}
      </div>
    </div>
  ` : '';

  if (inv.type === 'paste') {
    body.innerHTML = `
      <div class="modal-head">
        <div>
          <span class="clarvy-tag">跨设备邀请解析</span>
          <h3>📥 粘贴好友名片链接 / 小队邀请链接</h3>
        </div>
        <button type="button" class="modal-close-btn" id="btn-close-invite-modal" aria-label="关闭">✕</button>
      </div>
      <form id="invite-paste-form" autocomplete="off">
        <div class="social-field">
          <label for="invite-paste-input">支持粘贴 <code>?addFriend=...</code>、<code>LBCARD:...</code>、<code>?joinTeam=...</code> 或集结码 <code>TEAM-...</code></label>
          <textarea id="invite-paste-input" class="social-textarea" rows="3" placeholder="在此粘贴好友发给你的邀请链接或口令...">${escapeHtml(inv.raw || '')}</textarea>
        </div>
        <div class="invite-modal-actions">
          <button type="button" class="btn-ghost btn-sm" id="btn-cancel-invite">取消</button>
          <button type="submit" class="btn-primary">🔍 解析并打开确认卡</button>
        </div>
      </form>
    `;

    body.querySelector('#btn-close-invite-modal')?.addEventListener('click', () => closeModal('invite-modal'));
    body.querySelector('#btn-cancel-invite')?.addEventListener('click', () => closeModal('invite-modal'));
    body.querySelector('#invite-paste-form')?.addEventListener('submit', async e => {
      e.preventDefault();
      const raw = (body.querySelector('#invite-paste-input')?.value || '').trim();
      if (!raw) return;
      const fp = socialStore.parseFriendInvite(raw);
      if (fp?.ok && fp.profile) {
        uiState.pendingInvite = { type: 'friend', profile: fp.profile, raw };
        renderInviteModalBody();
        return;
      }
      const tp = socialStore.parseTeamInvite(raw);
      if (tp?.ok && tp.invite) {
        uiState.pendingInvite = { type: 'team', invite: tp.invite, raw };
        renderInviteModalBody();
        return;
      }
      // Might be raw TEAM-XXXXXX code
      if (/^TEAM-/i.test(raw)) {
        if (!socialStore.getAccount()) {
          showToast('请先绑定从简账号后再通过集结码加入', 'warn');
          closeModal('invite-modal');
          openAccountModal();
          return;
        }
        const jr = await socialStore.joinTeamByCode(raw);
        if (jr?.ok) {
          showToast(`🛡️ 已加入学习小队「${jr.team?.name}」！`, 'success');
          closeModal('invite-modal');
          uiState.activeSubtab = 'teams';
          uiState.callbacks.onSwitchView?.('social');
          renderSocialView();
        } else {
          showToast(jr?.error || '未能识别该集结码', 'error');
        }
        return;
      }
      showToast('无法解析该链接或口令，请确认复制完整', 'error');
    });
    return;
  }

  if (inv.type === 'friend') {
    const p = inv.profile || {};
    body.innerHTML = `
      <div class="modal-head">
        <div>
          <span class="clarvy-tag">好友名片邀请</span>
          <h3>🤝 收到来自从简同学的好友名片</h3>
        </div>
        <button type="button" class="modal-close-btn" id="btn-close-invite-modal" aria-label="关闭">✕</button>
      </div>

      <div class="invite-preview-box">
        <div style="display:flex;align-items:center;gap:14px;">
          <div class="identity-avatar">${escapeHtml(p.avatar || '⚔️')}</div>
          <div>
            <strong style="font-size:17px;display:block;color:#fff;">${escapeHtml(p.nickname || '从简同学')}</strong>
            <div class="identity-account-line">${escapeHtml(getDisplayAccount(p) || '')}</div>
            ${p.friendCode ? `<div class="identity-code-pill" style="margin-top:4px;">🎫 ${escapeHtml(p.friendCode)}</div>` : ''}
          </div>
        </div>
        <div class="friend-tags mt-sm">
          ${p.targetTextbook ? `<span class="friend-tag">📚 ${escapeHtml(getTextbookName(p.targetTextbook))}</span>` : ''}
          ${p.masteredCount ? `<span class="friend-tag">✨ 已掌握 ${Number(p.masteredCount)} 词</span>` : ''}
          ${p.bio ? `<span class="friend-tag">💬 ${escapeHtml(p.bio)}</span>` : ''}
        </div>
      </div>

      <form id="invite-confirm-form" autocomplete="off">
        ${quickBindSection}
        <div class="invite-modal-actions">
          <button type="button" class="btn-ghost btn-sm" id="btn-cancel-invite">暂不添加</button>
          <button type="submit" class="btn-primary">
            ${account ? '✅ 确认互加为英语学习好友' : '✅ 一步绑定并互加好友'}
          </button>
        </div>
      </form>
    `;
  } else if (inv.type === 'team') {
    const t = inv.invite || {};
    const mode = TEAM_MODE_META[getTeamMode(t)];
    const invMembers = Array.isArray(t.members) ? t.members : [];
    const leaderName = t.leaderNickname || invMembers.find(m => m.role === 'leader' || m.accountId === t.ownerAccountId)?.nickname || invMembers[0]?.nickname || '';
    body.innerHTML = `
      <div class="modal-head">
        <div>
          <span class="clarvy-tag">英语学习小队集结令</span>
          <h3>🛡️ 邀请你加入学习小队共斗背词</h3>
        </div>
        <button type="button" class="modal-close-btn" id="btn-close-invite-modal" aria-label="关闭">✕</button>
      </div>

      <div class="invite-preview-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <strong style="font-size:18px;color:#fff;">🛡️ ${escapeHtml(t.name || '英语学习小队')}</strong>
          <span class="mode-pill ${escapeHtml(mode.id)}">${escapeHtml(mode.label)}</span>
        </div>
        <div class="friend-tags">
          <span class="friend-tag">📚 ${escapeHtml(t.textbookName || getTextbookName(t.textbookId))}</span>
          ${t.unitName ? `<span class="friend-tag">📖 ${escapeHtml(t.unitName)}</span>` : ''}
          ${getTeamCode(t) ? `<span class="friend-tag">🎫 ${escapeHtml(getTeamCode(t))}</span>` : ''}
          ${leaderName ? `<span class="friend-tag">👑 队长：${escapeHtml(leaderName)}</span>` : ''}
          ${invMembers.length > 0 ? `<span class="friend-tag">👥 当前 ${invMembers.length}/4 人</span>` : ''}
        </div>
      </div>

      <form id="invite-confirm-form" autocomplete="off">
        ${quickBindSection}
        <div class="invite-modal-actions">
          <button type="button" class="btn-ghost btn-sm" id="btn-cancel-invite">稍后再说</button>
          <button type="submit" class="btn-primary">
            ${account ? '🛡️ 立即加入该学习小队' : '✅ 一步绑定并加入小队'}
          </button>
        </div>
      </form>
    `;
  }

  const finishClose = () => {
    if (inv.fromUrl) clearInviteUrlParams();
    uiState.pendingInvite = null;
    closeModal('invite-modal');
  };

  body.querySelector('#btn-close-invite-modal')?.addEventListener('click', finishClose);
  body.querySelector('#btn-cancel-invite')?.addEventListener('click', finishClose);

  body.querySelectorAll('[data-avatar-picker="invite-quick"] [data-avatar-val]').forEach(opt => {
    opt.addEventListener('click', () => {
      quickAvatar = opt.dataset.avatarVal;
      opt.parentElement?.querySelectorAll('.avatar-opt').forEach(b => b.classList.toggle('active', b === opt));
    });
  });

  body.querySelector('#invite-confirm-form')?.addEventListener('submit', async e => {
    e.preventDefault();

    // If unbound, bind first in 1 step!
    if (!socialStore.getAccount()) {
      const acctVal = (body.querySelector('#inv-quick-acct')?.value || '').trim();
      const nickVal = (body.querySelector('#inv-quick-nick')?.value || '').trim();
      const bindRes = await socialStore.bindPlatformAccount({
        platformAccount: acctVal,
        nickname: nickVal,
        avatar: quickAvatar,
        targetTextbook: inv.profile?.targetTextbook || inv.invite?.textbookId || TEXTBOOKS[1]?.id,
        bio: '一起 6 分钟科学共斗背词！'
      });
      if (!bindRes?.ok) {
        showToast(bindRes?.error || '请填写有效的从简平台账号和昵称', 'error');
        return;
      }
      refreshTopbarAndBadge();
    }

    if (inv.type === 'friend') {
      const target = inv.raw || inv.profile;
      const res = await socialStore.sendFriendRequest(target);
      if (res?.ok) {
        showToast(res.message || `🤝 已成功添加 ${inv.profile?.nickname || '好友'}！`, 'success');
        finishClose();
        uiState.activeSubtab = 'friends';
        uiState.callbacks.onSwitchView?.('social');
        renderSocialView();
      } else {
        showToast(res?.error || '添加好友失败', 'error');
      }
    } else if (inv.type === 'team') {
      const target = inv.raw || getTeamCode(inv.invite);
      const res = await socialStore.joinTeamByCode(target);
      if (res?.ok) {
        showToast(`🛡️ 已加入学习小队「${res.team?.name || inv.invite?.name || ''}」！`, 'success');
        finishClose();
        uiState.activeSubtab = 'teams';
        uiState.callbacks.onSwitchView?.('social');
        renderSocialView();
      } else {
        showToast(res?.error || '加入小队失败', 'error');
      }
    }
    refreshTopbarAndBadge();
  });
}

// ==================== QUICK ADD FRIEND HELPER ====================
async function handleQuickAddFriend(profileOrAccount) {
  if (!profileOrAccount) return { ok: false, error: '无效的好友目标' };

  if (!socialStore.getAccount()) {
    if (typeof profileOrAccount === 'object') {
      openInviteModal({ type: 'friend', profile: profileOrAccount });
    } else {
      const parsed = socialStore.parseFriendInvite(profileOrAccount);
      if (parsed?.ok && parsed.profile) {
        openInviteModal({ type: 'friend', profile: parsed.profile, raw: profileOrAccount });
      } else {
        showToast('请先绑定你的从简平台账号后再加好友', 'warn');
        openAccountModal();
      }
    }
    return { ok: false, needBind: true };
  }

  const res = await socialStore.sendFriendRequest(profileOrAccount);
  if (res?.ok) {
    showToast(res.message || '已发送好友请求！', 'success');
  } else {
    showToast(res?.error || '添加好友失败', 'error');
  }
  refreshTopbarAndBadge();
  if (document.getElementById('view-social')?.classList.contains('active')) renderSocialView();
  return res;
}

// ==================== IN-BATTLE TEAM SYNERGY BAR ====================
function normalizeParticipantsMap(raidState, report) {
  const map = new Map();
  const sources = [raidState?.participants, raidState?.memberContributions, report?.memberContributions];
  for (const src of sources) {
    if (!src) continue;
    if (Array.isArray(src)) {
      src.forEach(item => {
        if (item?.accountId) map.set(item.accountId, { ...(map.get(item.accountId) || {}), ...item });
      });
    } else if (typeof src === 'object') {
      Object.entries(src).forEach(([k, v]) => {
        const id = v?.accountId || k;
        map.set(id, { ...(map.get(id) || {}), ...v, accountId: id });
      });
    }
  }
  return map;
}

export function renderTeamBattleBar(containerEl, { team, raidState, currentAccountId, onCheer } = {}) {
  if (!containerEl) return;
  if (!team) {
    containerEl.innerHTML = '';
    containerEl.classList.add('hidden');
    return;
  }

  containerEl.classList.remove('hidden');
  const mode = TEAM_MODE_META[getTeamMode(team)];
  const pMap = normalizeParticipantsMap(raidState, null);
  const members = Array.isArray(team.members) ? team.members : [];
  const totalWords = Number(raidState?.totalWords || 6);

  // Merge team members + any live raid participants not in initial list
  const merged = [];
  const seen = new Set();
  for (const m of members) {
    seen.add(m.accountId);
    const live = pMap.get(m.accountId) || {};
    merged.push({ ...m, ...live });
  }
  for (const [id, live] of pMap.entries()) {
    if (!seen.has(id)) merged.push(live);
  }

  containerEl.innerHTML = `
    <div class="team-battle-bar">
      <div class="tbb-brand">
        <span>🛡️</span>
        <strong>${escapeHtml(team.name)}</strong>
        <span class="mode-pill ${escapeHtml(mode.id)}">${escapeHtml(mode.shortLabel)}</span>
      </div>

      <div class="tbb-members">
        ${merged.map(m => {
          const isMe = currentAccountId && m.accountId === currentAccountId;
          const forged = Number(m.forged ?? m.forgedCount ?? 0);
          const damage = Math.round(Number(m.damage ?? m.damageDealt ?? 0));
          const combo = Number(m.combo ?? 0);
          return `
            <div class="tbb-member-chip ${isMe ? 'is-me' : ''} ${m.isBot ? 'is-bot' : ''}">
              <span class="tbb-member-avatar">${escapeHtml(m.avatar || (m.isBot ? '🤖' : '⚔️'))}</span>
              <span class="tbb-member-name">${escapeHtml(m.nickname || '队友')}${isMe ? '(我)' : ''}</span>
              <span class="tbb-stat" title="已锻造进度">${forged}/${totalWords}</span>
              ${damage > 0 ? `<span class="tbb-stat dmg" title="累计协同伤害">⚡${damage}</span>` : ''}
              ${combo > 1 ? `<span class="tbb-stat combo" title="当前连击">🔥${combo}</span>` : ''}
            </div>
          `;
        }).join('')}
      </div>

      <button type="button" class="btn-cheer" data-action="team-cheer">📣 鼓舞队友</button>
    </div>
  `;

  const cheerBtn = containerEl.querySelector('[data-action="team-cheer"]');
  cheerBtn?.addEventListener('click', () => {
    const now = Date.now();
    if (now < uiState.cheerCooldownUntil) {
      showToast('鼓舞技能冷却中，稍后再试！', 'info');
      return;
    }
    uiState.cheerCooldownUntil = now + 5000;
    audio.playShieldBlock();
    onCheer?.();
  });
}

// ==================== POST-BATTLE TEAM REPORT CARD ====================
export function renderTeamReportCard(containerEl, { report, team, raidState, onRematchTeamWeak, onCopySquadShare } = {}) {
  if (!containerEl) return;
  if (!team) {
    containerEl.innerHTML = '';
    containerEl.classList.add('hidden');
    return;
  }

  containerEl.classList.remove('hidden');
  const mode = TEAM_MODE_META[getTeamMode(team)];
  const pMap = normalizeParticipantsMap(raidState, report);
  const currentAcct = socialStore.getAccount();
  const members = Array.isArray(team.members) ? team.members : [];
  const totalWords = Number(report?.totalWords || report?.weapons?.length || 6);

  const rows = [];
  const seen = new Set();
  for (const m of members) {
    seen.add(m.accountId);
    const live = pMap.get(m.accountId) || {};
    const isMe = currentAcct && m.accountId === currentAcct.accountId;
    rows.push({
      accountId: m.accountId,
      nickname: live.nickname || m.nickname || '队友',
      avatar: live.avatar || m.avatar || (m.isBot ? '🤖' : '⚔️'),
      isBot: Boolean(m.isBot || live.isBot),
      isMe,
      forged: isMe ? Number(report?.wordsForged ?? live.forged ?? 0) : Number(live.forged ?? 0),
      mastery: isMe ? Number(report?.avgMastery ?? live.mastery ?? 0) : Number(live.mastery ?? (live.damage > 0 ? Math.min(96, 68 + Math.round(live.damage / 40)) : 0)),
      accuracy: isMe ? Number(report?.accuracy ?? 0) : (live.accuracy != null ? Number(live.accuracy) : (m.isBot ? 92 : null)),
      combo: isMe ? Number(report?.maxCombo ?? live.combo ?? 0) : Number(live.combo ?? 0),
      damage: Math.round(Number(live.damage ?? (isMe ? report?.playerDamageDealt : 0) ?? 0)),
      checkedIn: isMe || isMemberCheckedInToday(m) || Number(live.damage || 0) > 0
    });
  }
  for (const [id, live] of pMap.entries()) {
    if (!seen.has(id)) {
      rows.push({
        accountId: id,
        nickname: live.nickname || '队友',
        avatar: live.avatar || '⚔️',
        isBot: Boolean(live.isBot),
        isMe: currentAcct && id === currentAcct.accountId,
        forged: Number(live.forged ?? 0),
        mastery: Number(live.mastery ?? 0),
        accuracy: live.accuracy != null ? Number(live.accuracy) : null,
        combo: Number(live.combo ?? 0),
        damage: Math.round(Number(live.damage ?? 0)),
        checkedIn: true
      });
    }
  }

  rows.sort((a, b) => (b.damage - a.damage) || (b.mastery - a.mastery));
  const totalDamage = Number(report?.teamDamageDealt) || rows.reduce((acc, r) => acc + r.damage, 0);
  const maxDamage = Math.max(1, ...rows.map(r => r.damage));
  const mvpId = rows[0]?.damage > 0 || rows[0]?.mastery > 0 ? rows[0].accountId : null;
  const sharedWeak = socialStore.getTeamSharedWeakWords?.(team.id) || [];

  containerEl.innerHTML = `
    <section class="team-report-card">
      <div class="team-report-head">
        <div>
          <h3>
            <span>🛡️ 本局学习小队协同战报</span>
            <span class="mode-pill ${escapeHtml(mode.id)}">${escapeHtml(mode.shortLabel)}</span>
            <span class="tr-checkin-tag">✅ 今日小队打卡已同步</span>
          </h3>
          <p class="panel-hint mt-xs">小队：${escapeHtml(team.name)} · 集结码 ${escapeHtml(getTeamCode(team) || '-')}</p>
        </div>
        <div class="team-report-kpis">
          <div class="tr-kpi">全队总输出 <strong>${totalDamage}</strong></div>
          <div class="tr-kpi">参战人数 <strong>${rows.length} 人</strong></div>
        </div>
      </div>

      <div class="table-wrap">
        <table class="team-report-table">
          <thead>
            <tr>
              <th>队员</th>
              <th>锻造 / 掌握度</th>
              <th>准确率 / 连击</th>
              <th>贡献伤害</th>
              <th>今日打卡</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(r => {
              const isMvp = mvpId && r.accountId === mvpId;
              const pct = Math.min(100, Math.round((r.damage / maxDamage) * 100));
              return `
                <tr class="${isMvp ? 'is-mvp' : ''}">
                  <td>
                    <span style="margin-right:5px;">${escapeHtml(r.avatar)}</span>
                    <strong>${escapeHtml(r.nickname)}</strong>
                    ${r.isMe ? `<span class="seat-pill" style="margin-left:4px;color:var(--cyan);">我</span>` : ''}
                    ${r.isBot ? `<span class="ai-badge" style="margin-left:4px;">AI 陪练</span>` : ''}
                    ${isMvp ? `<span class="mvp-crown">👑 MVP</span>` : ''}
                  </td>
                  <td>${r.forged}/${totalWords} 词 · <strong style="color:var(--gold);">${r.mastery}%</strong></td>
                  <td>${r.accuracy != null ? `${r.accuracy}%` : '协同中'} · 🔥${r.combo}</td>
                  <td>
                    <div class="dmg-bar-wrap">
                      <div class="dmg-bar-track"><div class="dmg-bar-fill" style="width:${pct}%"></div></div>
                      <strong>${r.damage}</strong>
                    </div>
                  </td>
                  <td>${r.checkedIn ? `<span class="seat-pill checkin">✅ 已打卡</span>` : `<span class="seat-pill">待打卡</span>`}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>

      <div class="team-report-actions">
        <button type="button" class="btn-accent btn-sm" data-action="rematch-team-weak">
          🔥 小队薄弱词复仇局 ${sharedWeak.length > 0 ? `(${sharedWeak.length}词)` : ''}
        </button>
        <button type="button" class="btn-ghost btn-sm" data-action="copy-squad-share">
          🔗 复制小队邀请链接
        </button>
      </div>
    </section>
  `;

  containerEl.querySelector('[data-action="rematch-team-weak"]')?.addEventListener('click', () => {
    if (typeof onRematchTeamWeak === 'function') {
      onRematchTeamWeak(sharedWeak);
    } else {
      showToast('请前往小队作战室开启薄弱词团灭局', 'info');
    }
  });

  containerEl.querySelector('[data-action="copy-squad-share"]')?.addEventListener('click', async () => {
    const url = socialStore.buildTeamInviteUrl(team.id);
    if (typeof onCopySquadShare === 'function') {
      onCopySquadShare(url);
    } else {
      const ok = await copyToClipboard(url);
      showToast(ok ? '已复制小队邀请链接，快喊更多同学入队！' : '复制失败', ok ? 'success' : 'warn');
    }
  });
}

// ==================== URL INVITE AUTO-DETECTION ====================
function checkUrlInvites() {
  try {
    const params = new URLSearchParams(window.location.search);
    const addFriendParam = params.get('addFriend');
    const joinTeamParam = params.get('joinTeam');

    if (addFriendParam) {
      const parsed = socialStore.parseFriendInvite(addFriendParam);
      if (parsed?.ok && parsed.profile) {
        openInviteModal({ type: 'friend', profile: parsed.profile, raw: addFriendParam, fromUrl: true });
        return;
      }
      showToast('好友名片链接格式无效或已损坏', 'warn');
      clearInviteUrlParams();
      return;
    }

    if (joinTeamParam) {
      const parsed = socialStore.parseTeamInvite(joinTeamParam);
      if (parsed?.ok && parsed.invite) {
        openInviteModal({ type: 'team', invite: parsed.invite, raw: joinTeamParam, fromUrl: true });
        return;
      }
      showToast('小队邀请链接格式无效或已损坏', 'warn');
      clearInviteUrlParams();
    }
  } catch (_) {
    // Ignore URL parsing issues
  }
}

// ==================== INITIALIZATION ====================
export function initSocialUI({ onLaunchTeamBattle, onSwitchView, onToast } = {}) {
  uiState.callbacks.onLaunchTeamBattle = onLaunchTeamBattle || null;
  uiState.callbacks.onSwitchView = onSwitchView || null;
  uiState.callbacks.onToast = onToast || null;

  if (!uiState.initialized) {
    uiState.initialized = true;

    // Bind topbar account pill click
    document.getElementById('account-pill')?.addEventListener('click', () => {
      openAccountModal();
    });

    // Modal backdrop click & Escape close
    ['account-modal', 'invite-modal'].forEach(modalId => {
      const modal = document.getElementById(modalId);
      modal?.addEventListener('click', e => {
        if (e.target === modal) {
          if (modalId === 'invite-modal' && uiState.pendingInvite?.fromUrl) {
            clearInviteUrlParams();
            uiState.pendingInvite = null;
          }
          closeModal(modalId);
        }
      });
    });

    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (!document.getElementById('account-modal')?.classList.contains('hidden')) {
          closeModal('account-modal');
        }
        if (!document.getElementById('invite-modal')?.classList.contains('hidden')) {
          if (uiState.pendingInvite?.fromUrl) {
            clearInviteUrlParams();
            uiState.pendingInvite = null;
          }
          closeModal('invite-modal');
        }
      }
    });

    // Sync real Clarvy PKCE OAuth state across topbar pill and account modal
    window.addEventListener('lexiblade:clarvy-auth-changed', () => {
      refreshTopbarAndBadge();
      if (!document.getElementById('account-modal')?.classList.contains('hidden')) {
        renderAccountModalBody();
      }
    });

    // Subscribe to cloud progress sync status updates
    window.addEventListener(SYNC_STATUS_EVENT, () => {
      refreshAccountCloudSyncCard();
    });
    cloudSyncManager.subscribe?.(() => {
      refreshAccountCloudSyncCard();
    });

    // Subscribe to socialStore updates
    socialStore.subscribe(() => {
      refreshTopbarAndBadge();
      const activeEl = document.activeElement;

      const inviteModal = document.getElementById('invite-modal');
      if (inviteModal && !inviteModal.classList.contains('hidden') && uiState.pendingInvite) {
        const typingInInvite = Boolean(activeEl && inviteModal.contains(activeEl) && activeEl.matches('input, textarea, select'));
        if (!typingInInvite) renderInviteModalBody();
      }

      const socialView = document.getElementById('view-social');
      if (socialView?.classList.contains('active')) {
        const root = document.getElementById('social-root');
        const sig = computeSocialSignature();
        const userTypingInSocial = Boolean(
          root && activeEl && root.contains(activeEl) && activeEl.matches('input, textarea, select')
        );
        if (sig !== uiState.lastRenderSig && !userTypingInSocial) {
          renderSocialView();
        }
      }
    });
  }

  refreshTopbarAndBadge();
  if (document.getElementById('view-social')?.classList.contains('active')) {
    renderSocialView();
  }

  // Defer slightly so DOM modals & store init are settled before checking URL invites
  setTimeout(() => checkUrlInvites(), 60);

  return {
    renderSocialView,
    openAccountModal,
    openInviteModal,
    handleQuickAddFriend,
    showToast
  };
}
