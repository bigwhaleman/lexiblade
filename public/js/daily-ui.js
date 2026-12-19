// LexiBlade V12 Phase 2B — Daily Same-Paper Challenge & Streak Shield UI
// Minimalist V10 Warm Paper / Linear Obsidian components, strict XSS escaping, zero high-frequency timers.

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatCountdownToReset(resetAtMs, nowMs = Date.now()) {
  const target = Number(resetAtMs);
  if (!Number.isFinite(target) || target <= 0) {
    return '每日 00:00 (UTC+8) 换卷';
  }
  const diff = Math.max(0, target - nowMs);
  if (diff < 60_000) {
    return '即将换卷';
  }
  const totalMinutes = Math.floor(diff / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) {
    return `${minutes} 分钟后换卷`;
  }
  return `${hours} 小时 ${String(minutes).padStart(2, '0')} 分后换卷`;
}

function formatDurationShort(sec) {
  const total = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m <= 0) return `${s}s`;
  return `${m}m${String(s).padStart(2, '0')}s`;
}

function resolveGrammarTopicLabel(topic) {
  if (!topic) return '综合核心句法';
  if (typeof topic === 'string') return topic;
  return String(topic.title || topic.name || topic.label || topic.topic || '综合核心句法');
}

function normalizeBestEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const score = Number(raw.score ?? 0);
  if (!Number.isFinite(score)) return null;
  return {
    score,
    grade: String(raw.grade || 'A'),
    avgMastery: Number(raw.avgMastery ?? raw.avg_mastery ?? raw.mastery_avg ?? 0),
    accuracy: Number(raw.accuracy ?? 0),
    maxCombo: Number(raw.maxCombo ?? raw.max_combo ?? 0),
    durationSec: Number(raw.durationSec ?? raw.duration_sec ?? 0),
    attempts: Math.max(1, Number(raw.attempts ?? 1)),
    dateKey: String(raw.dateKey ?? raw.date_key ?? ''),
    nickname: String(raw.nickname || ''),
    avatar: String(raw.avatar || '⚔️'),
    displayAccount: String(raw.displayAccount ?? raw.display_account ?? '')
  };
}

function normalizeDayItem(item, index) {
  if (!item || typeof item !== 'object') {
    return {
      dateKey: '',
      shortLabel: `D${index + 1}`,
      kind: 'missed',
      statusText: '未学习'
    };
  }
  const dateKey = String(item.dateKey || item.date || '');
  const shortLabel = item.shortLabel || item.label || (dateKey.length >= 10 ? dateKey.slice(8, 10) : `D${index + 1}`);
  const rawStatus = String(item.status || '').toLowerCase();
  const isToday = Boolean(item.isToday || rawStatus === 'today' || rawStatus === 'today_pending');
  const isStudied = Boolean(item.studied || rawStatus === 'studied' || rawStatus === 'done' || rawStatus === 'active');
  const isProtected = Boolean(item.protected || item.shielded || rawStatus === 'protected' || rawStatus === 'shielded');

  let kind = 'missed';
  let statusText = '未学习';
  if (isStudied) {
    kind = 'studied';
    statusText = isToday ? '今日已学' : '已学习';
  } else if (isProtected) {
    kind = 'protected';
    statusText = '护盾守护';
  } else if (isToday) {
    kind = 'today';
    statusText = '今日待学';
  }

  return {
    dateKey,
    shortLabel,
    kind,
    isToday,
    statusText
  };
}

function buildFallback7Days() {
  const arr = [];
  const now = Date.now();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now + 8 * 3600_000 - i * 86400_000);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    arr.push({
      dateKey: `${y}-${m}-${day}`,
      shortLabel: day,
      kind: i === 0 ? 'today' : 'missed',
      isToday: i === 0,
      statusText: i === 0 ? '今日待学' : '未学习'
    });
  }
  return arr;
}

/**
 * Render the Lobby Daily Same-Paper Challenge & Streak Shield primary card.
 */
export function renderLobbyDailyCard(containerEl, state = {}, callbacks = {}) {
  if (!containerEl) return;

  const textbooks = Array.isArray(state.textbooks) && state.textbooks.length > 0
    ? state.textbooks
    : [
        { id: 'pep-junior', name: '人教版初中英语', shortName: '人教初中', badge: '初中' },
        { id: 'pep-senior', name: '人教版高中英语', shortName: '人教高中', badge: '高中' },
        { id: 'cet4', name: '大学英语四级', shortName: '四级', badge: 'CET-4' },
        { id: 'cet6', name: '大学英语六级 / 考研', shortName: '六级考研', badge: 'CET-6' },
        { id: 'ielts', name: '雅思 / 托福学术', shortName: '雅托', badge: 'IELTS' },
        { id: 'nce', name: '新概念英语', shortName: '新概念', badge: 'NCE' }
      ];

  const textbookId = state.textbookId || textbooks[1]?.id || textbooks[0].id;
  const activeTb = textbooks.find((t) => t.id === textbookId) || textbooks[0];
  const deck = state.deck || null;
  const dateKey = String(state.dateKey || deck?.dateKey || state.todayData?.dateKey || '');
  const seed = String(deck?.seed || state.todayData?.seed || '');
  const words = Array.isArray(deck?.words) ? deck.words : [];
  const grammarTopicLabel = resolveGrammarTopicLabel(deck?.grammarTopic);
  const resetAtMs = state.resetAtMs || state.todayData?.resetAtMs || 0;
  const countdownText = formatCountdownToReset(resetAtMs);

  const todayData = state.todayData || null;
  const isOffline = Boolean(todayData?.offline);
  const best = normalizeBestEntry(todayData?.myBest || state.localBest);
  const myRank = Number(todayData?.myRank || 0);
  const beatPercent = todayData?.beatPercent;
  const participantCount = Math.max(
    Number(todayData?.participantCount ?? todayData?.totalEntries ?? 0),
    best ? 1 : 0
  );
  const previewExpanded = state.previewExpanded !== false;

  const streak = state.streakStatus || {};
  const streakDays = Math.max(0, Number(streak.streakDays ?? 0));
  const shieldCount = Math.max(0, Number(streak.shieldCount ?? 1));
  const shieldMax = Math.max(1, Number(streak.shieldMax ?? 3));
  const studiedToday = Boolean(streak.studiedToday);
  const atRiskToday = Boolean(streak.atRiskToday);
  const nextMilestoneDays = Number(streak.nextMilestoneDays ?? 0);
  const rawLast7 = Array.isArray(streak.last7Days) && streak.last7Days.length > 0
    ? streak.last7Days.map(normalizeDayItem)
    : buildFallback7Days();

  const consumedDates = Array.isArray(state.shieldAlert?.consumedDates) && state.shieldAlert.consumedDates.length > 0
    ? state.shieldAlert.consumedDates
    : (streak.lastConsumedDate ? [streak.lastConsumedDate] : []);
  const showShieldNotice = Boolean(state.shieldAlert?.applied);

  const tbTabsHtml = textbooks.map((tb) => {
    const active = tb.id === activeTb.id;
    return `
      <button
        type="button"
        class="v10-daily-tb-pill ${active ? 'active' : ''}"
        data-daily-tb-pick="${escapeHtml(tb.id)}"
        aria-pressed="${active ? 'true' : 'false'}"
        title="${escapeHtml(tb.name)}"
      >${escapeHtml(tb.shortName || tb.name)}</button>
    `;
  }).join('');

  const wordsGridHtml = words.length > 0
    ? words.map((w) => `
        <button
          type="button"
          class="v10-daily-word-chip"
          data-daily-speak="${escapeHtml(w.word)}"
          title="点击试听 ${escapeHtml(w.word)} 发音"
        >
          <span class="v10-daily-word-en">${escapeHtml(w.word)}</span>
          <span class="v10-daily-word-meta">
            ${w.pos ? `<span class="v10-daily-word-pos">${escapeHtml(w.pos)}</span>` : ''}
            <span class="v10-daily-word-zh">${escapeHtml(w.zh || '')}</span>
          </span>
        </button>
      `).join('')
    : `<div class="v10-daily-words-empty">正在装载今日同卷 6 词…</div>`;

  const rankBadgeHtml = best
    ? (myRank > 0 && !isOffline
        ? `<span class="v10-daily-rank-pill">全站第 #${myRank}${Number.isFinite(Number(beatPercent)) ? ` · 超越 ${Number(beatPercent)}%` : ''}</span>`
        : `<span class="v10-daily-rank-pill is-muted">${isOffline ? '本地最佳' : '已记录战绩'}</span>`)
    : '';

  const recordHtml = best
    ? `
      <div class="v10-daily-record-box is-played">
        <div class="v10-daily-record-top">
          <span class="v10-daily-record-label">今日个人最佳</span>
          ${rankBadgeHtml}
        </div>
        <div class="v10-daily-record-main">
          <strong class="v10-daily-score-num">${best.score}</strong>
          <span class="v10-daily-grade-tag">${escapeHtml(best.grade)} 级</span>
          <span class="v10-daily-record-sub">掌握 ${best.avgMastery}% · 挑战 ${best.attempts} 次</span>
        </div>
        <div class="v10-daily-record-foot">
          <span>${isOffline ? '离线模式 · 战绩已本地保存' : `今日同卷全站已有 ${participantCount} 人参战`}</span>
        </div>
      </div>
    `
    : `
      <div class="v10-daily-record-box is-idle">
        <div class="v10-daily-record-top">
          <span class="v10-daily-record-label">今日尚未出战</span>
          <span class="v10-daily-participant-pill">${state.loading ? '同步中…' : (isOffline ? '离线可战' : `全站 ${participantCount} 人参战`)}</span>
        </div>
        <p class="v10-daily-idle-copy">全站同词同难度 6 词公平对决，达成 <strong>A 级以上</strong>每周额外 <strong>+1 连胜护盾</strong>。</p>
      </div>
    `;

  const streakHintText = studiedToday
    ? (shieldCount >= shieldMax
        ? '今日已打卡 · 护盾已满'
        : (nextMilestoneDays > 0 ? `今日已打卡 · 再连学 ${nextMilestoneDays} 天 +1 盾` : '今日已打卡'))
    : (atRiskToday
        ? (shieldCount > 0 ? '今日待学 · 护盾守护待命' : '今日待学 · 完成后延续连胜')
        : (nextMilestoneDays > 0 ? `连学满 ${streak.nextMilestoneTarget || 3} 天自动 +1 盾` : '完成今日学习开启连胜'));

  const dotsHtml = rawLast7.map((d) => `
    <span
      class="v10-streak-dot-wrap"
      title="${escapeHtml(`${d.dateKey || ''} · ${d.statusText}`)}"
    >
      <span class="v10-streak-dot is-${escapeHtml(d.kind)}"></span>
      <span class="v10-streak-day-lbl">${escapeHtml(d.shortLabel)}</span>
    </span>
  `).join('');

  const shieldNoticeHtml = showShieldNotice
    ? `
      <div class="v10-daily-shield-notice" role="status">
        <span>🛡️ 连胜护盾已生效${consumedDates.length ? `（守护 ${escapeHtml(consumedDates.join('、'))}）` : ''}，已为你保住连胜纪录，今日完成一局即可继续累积！</span>
      </div>
    `
    : '';

  containerEl.innerHTML = `
    <section
      class="v10-daily-card"
      data-daily-date="${escapeHtml(dateKey)}"
      data-daily-tb="${escapeHtml(activeTb.id)}"
      data-daily-seed="${escapeHtml(seed)}"
      aria-label="每日全站同卷挑战赛"
    >
      <div class="v10-daily-head">
        <div class="v10-daily-head-meta">
          <span class="v10-daily-eyebrow">每日全站同卷挑战赛</span>
          <span class="v10-daily-meta-pill">${escapeHtml(dateKey || '今日')} · UTC+8</span>
          <span class="v10-daily-meta-pill is-quiet" data-daily-countdown>${escapeHtml(countdownText)}</span>
        </div>
        <div class="v10-daily-tb-tabs" role="tablist" aria-label="选择同卷教材">
          ${tbTabsHtml}
        </div>
      </div>

      ${shieldNoticeHtml}

      <div class="v10-daily-body">
        <div class="v10-daily-deck-col">
          <div class="v10-daily-deck-head">
            <div class="v10-daily-deck-specs">
              <span class="v10-daily-tb-title">${escapeHtml(activeTb.name)}</span>
              <span class="v10-daily-spec-sep" aria-hidden="true">·</span>
              <span class="v10-daily-spec-text">骑士难度 · 6 词 · 含句法破防</span>
            </div>
            <div class="v10-daily-deck-tags">
              <span class="v10-daily-topic-tag">语法专题：${escapeHtml(grammarTopicLabel)}</span>
              <button
                type="button"
                class="v10-daily-preview-toggle"
                data-daily-toggle-preview
                aria-expanded="${previewExpanded ? 'true' : 'false'}"
              >${previewExpanded ? '收起词表 ▴' : '预览今日 6 词 ▾'}</button>
            </div>
          </div>
          <div class="v10-daily-word-grid ${previewExpanded ? '' : 'hidden'}" data-daily-words-grid>
            ${wordsGridHtml}
          </div>
        </div>

        <div class="v10-daily-status-col">
          ${recordHtml}

          <div class="v10-streak-strip ${atRiskToday ? 'is-at-risk' : ''}">
            <div class="v10-streak-strip-head">
              <div class="v10-streak-nums">
                <strong>连胜 ${streakDays} 天</strong>
                <span class="v10-streak-sep" aria-hidden="true">·</span>
                <span class="v10-shield-count">🛡️ 护盾 ${shieldCount}/${shieldMax}</span>
              </div>
              <button type="button" class="v10-streak-review-link" data-daily-open-review>${escapeHtml(streakHintText)}</button>
            </div>
            <div class="v10-streak-dots-row">
              <div class="v10-streak-dots" aria-label="近 7 天学习与护盾记录">
                ${dotsHtml}
              </div>
              <div class="v10-streak-legend" aria-hidden="true">
                <span><i class="v10-dot-swatch is-studied"></i>已学</span>
                <span><i class="v10-dot-swatch is-protected"></i>护盾</span>
                <span><i class="v10-dot-swatch is-today"></i>待学</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="v10-daily-actions">
        <button type="button" class="v10-daily-btn v10-daily-btn-primary" data-daily-start>
          ${best ? '再刷一遍冲榜 →' : '开启今日同卷对决 →'}
        </button>
        <button type="button" class="v10-daily-btn v10-daily-btn-sec" data-daily-leaderboard>
          查看今日日榜
        </button>
        <button type="button" class="v10-daily-btn v10-daily-btn-ghost" data-daily-cycle-tb>
          切换教材预览
        </button>
      </div>
    </section>
  `;

  containerEl.querySelectorAll('[data-daily-tb-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextId = btn.getAttribute('data-daily-tb-pick');
      if (nextId && nextId !== activeTb.id) {
        callbacks.onSelectTextbook?.(nextId);
      }
    });
  });

  containerEl.querySelector('[data-daily-start]')?.addEventListener('click', () => {
    callbacks.onStartDaily?.(activeTb.id);
  });

  containerEl.querySelector('[data-daily-leaderboard]')?.addEventListener('click', () => {
    callbacks.onOpenDailyLeaderboard?.(activeTb.id, dateKey);
  });

  containerEl.querySelector('[data-daily-toggle-preview]')?.addEventListener('click', () => {
    callbacks.onTogglePreview?.(!previewExpanded);
  });

  containerEl.querySelector('[data-daily-cycle-tb]')?.addEventListener('click', () => {
    const idx = textbooks.findIndex((t) => t.id === activeTb.id);
    const nextTb = textbooks[(idx + 1) % textbooks.length];
    if (nextTb) {
      callbacks.onSelectTextbook?.(nextTb.id);
    }
  });

  containerEl.querySelector('[data-daily-open-review]')?.addEventListener('click', () => {
    callbacks.onOpenReview?.();
  });

  containerEl.querySelectorAll('[data-daily-speak]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const word = chip.getAttribute('data-daily-speak');
      if (word) callbacks.onSpeakWord?.(word);
    });
  });
}

/**
 * Render the Post-Battle Report Daily Challenge Official Result Card.
 */
export function renderReportDailyCard(containerEl, dailyResult, callbacks = {}) {
  if (!containerEl) return;
  if (!dailyResult || !dailyResult.meta) {
    containerEl.innerHTML = '';
    containerEl.classList.add('hidden');
    return;
  }

  containerEl.classList.remove('hidden');

  const meta = dailyResult.meta;
  const report = dailyResult.report || {};
  const sub = dailyResult.submission || null;
  const shieldReward = dailyResult.shieldReward || null;
  const submitting = Boolean(dailyResult.submitting);
  const offline = Boolean(sub?.offline);

  const dateKey = String(meta.dateKey || '');
  const textbookName = String(meta.textbookName || report.textbookName || '');
  const score = Number(report.score ?? sub?.entry?.score ?? 0);
  const grade = String(report.grade || sub?.entry?.grade || 'A');
  const isNewBest = Boolean(sub?.isNewBest);
  const rank = Number(sub?.rank || 0);
  const totalEntries = Number(sub?.totalEntries || 0);
  const beatPercent = sub?.beatPercent;

  let rankDisplay = '同步中…';
  let beatDisplay = '—';
  if (!submitting) {
    if (offline) {
      rankDisplay = '本地已存';
      beatDisplay = '离线模式';
    } else if (rank > 0) {
      rankDisplay = `#${rank} / ${Math.max(rank, totalEntries)} 人`;
      beatDisplay = Number.isFinite(Number(beatPercent)) ? `超越 ${Number(beatPercent)}%` : '已上榜';
    } else {
      rankDisplay = '已记录';
      beatDisplay = '—';
    }
  }

  let shieldBannerHtml = '';
  if (shieldReward?.awarded) {
    shieldBannerHtml = `
      <div class="v10-daily-report-shield is-awarded">
        <span>🛡️ 连胜护盾 +1！今日同卷达成 <strong>${escapeHtml(grade)}</strong> 级，当前护盾 <strong>${Number(shieldReward.shieldCount ?? 1)}/${Number(shieldReward.shieldMax ?? 3)}</strong></span>
      </div>
    `;
  } else if (shieldReward?.reason === 'already_claimed_this_week' || shieldReward?.reason === 'already_awarded_this_week') {
    shieldBannerHtml = `
      <div class="v10-daily-report-shield is-subtle">
        <span>🛡️ 本周每日同卷护盾奖励已领取（当前护盾 ${Number(shieldReward.shieldCount ?? 0)}/${Number(shieldReward.shieldMax ?? 3)}）</span>
      </div>
    `;
  } else if (shieldReward?.reason === 'shield_full') {
    shieldBannerHtml = `
      <div class="v10-daily-report-shield is-subtle">
        <span>🛡️ 连胜护盾已满格（${Number(shieldReward.shieldCount ?? 3)}/${Number(shieldReward.shieldMax ?? 3)}）</span>
      </div>
    `;
  }

  const offlineNoticeHtml = (!submitting && offline)
    ? `<div class="v10-daily-report-offline">已存本地 · 联网后可冲全站日榜</div>`
    : '';

  containerEl.innerHTML = `
    <section class="v10-daily-report" data-daily-report-date="${escapeHtml(dateKey)}" data-daily-report-tb="${escapeHtml(meta.textbookId || '')}">
      <div class="v10-daily-report-head">
        <div class="v10-daily-report-title-group">
          <span class="v10-daily-eyebrow">每日同卷挑战赛 · 官方成绩单</span>
          <span class="v10-daily-meta-pill">${escapeHtml(dateKey)} · UTC+8</span>
          <span class="v10-daily-meta-pill is-quiet">${escapeHtml(textbookName)}</span>
        </div>
        ${isNewBest ? '<span class="v10-daily-best-badge">刷新个人今日最佳</span>' : ''}
      </div>

      <div class="v10-daily-report-kpis">
        <div class="v10-daily-kpi">
          <span>本局战分</span>
          <strong>${score}</strong>
        </div>
        <div class="v10-daily-kpi">
          <span>官方评级</span>
          <strong>${escapeHtml(grade)}</strong>
        </div>
        <div class="v10-daily-kpi">
          <span>全站实时名次</span>
          <strong data-daily-report-rank>${escapeHtml(rankDisplay)}</strong>
        </div>
        <div class="v10-daily-kpi">
          <span>同卷排位</span>
          <strong>${escapeHtml(beatDisplay)}</strong>
        </div>
      </div>

      ${offlineNoticeHtml}
      ${shieldBannerHtml}

      <div class="v10-daily-report-actions">
        <button type="button" class="v10-daily-btn v10-daily-btn-primary" data-daily-report-replay>再刷一遍冲榜</button>
        <button type="button" class="v10-daily-btn v10-daily-btn-sec" data-daily-report-lb>查看今日完整日榜</button>
        <button type="button" class="v10-daily-btn v10-daily-btn-ghost" data-daily-report-share>复制战绩战书</button>
      </div>
    </section>
  `;

  containerEl.querySelector('[data-daily-report-replay]')?.addEventListener('click', () => {
    callbacks.onReplayDaily?.(meta.textbookId);
  });

  containerEl.querySelector('[data-daily-report-lb]')?.addEventListener('click', () => {
    callbacks.onOpenDailyLeaderboard?.(meta.textbookId, dateKey);
  });

  containerEl.querySelector('[data-daily-report-share]')?.addEventListener('click', () => {
    callbacks.onCopyShareText?.(dailyResult);
  });
}

/**
 * Render the Daily Leaderboard Summary Banner above the table in #view-leaderboard.
 */
export function renderDailyLeaderboardBanner(containerEl, data = {}, callbacks = {}) {
  if (!containerEl) return;
  if (!data || data.hidden) {
    containerEl.innerHTML = '';
    containerEl.classList.add('hidden');
    return;
  }

  containerEl.classList.remove('hidden');

  const dateKey = String(data.dateKey || '');
  const textbookId = String(data.textbookId || 'pep-senior');
  const textbookName = String(data.textbookName || textbookId);
  const totalEntries = Math.max(0, Number(data.totalEntries ?? data.items?.length ?? 0));
  const myBest = normalizeBestEntry(data.myBest);
  const myRank = Number(data.myRank || 0);
  const beatPercent = data.beatPercent;
  const offline = Boolean(data.offline);
  const isToday = data.isToday !== false;

  const myStatusHtml = myBest
    ? `我的最佳：<strong>${myBest.score}</strong> 分（${escapeHtml(myBest.grade)} 级）${myRank > 0 ? ` · 第 <strong>#${myRank}</strong> 名${Number.isFinite(Number(beatPercent)) ? ` · 超越 ${Number(beatPercent)}%` : ''}` : ''}`
    : (isToday ? '今日尚未挑战该教材同卷，立即出战抢占榜首' : '当日未参与该教材同卷');

  containerEl.innerHTML = `
    <div class="v10-daily-lb-banner" data-daily-lb-date="${escapeHtml(dateKey)}" data-daily-lb-tb="${escapeHtml(textbookId)}">
      <div class="v10-daily-lb-banner-info">
        <div class="v10-daily-lb-banner-top">
          <span class="v10-daily-eyebrow">每日全站同卷日榜</span>
          <span class="v10-daily-meta-pill">${escapeHtml(dateKey)} · UTC+8</span>
          <span class="v10-daily-meta-pill is-quiet">${escapeHtml(textbookName)}</span>
          <span class="v10-daily-meta-pill is-quiet">共 ${totalEntries} 人参战</span>
          ${offline ? '<span class="v10-daily-meta-pill is-warn">离线本地视图</span>' : ''}
        </div>
        <div class="v10-daily-lb-my-summary">${myStatusHtml}</div>
      </div>
      <div class="v10-daily-lb-banner-actions">
        <button type="button" class="v10-daily-btn v10-daily-btn-primary v10-daily-btn-sm" data-daily-lb-launch>
          立即挑战今日同卷 →
        </button>
      </div>
    </div>
  `;

  containerEl.querySelector('[data-daily-lb-launch]')?.addEventListener('click', () => {
    callbacks.onLaunchDaily?.(textbookId);
  });
}

/**
 * Render the 8-column Daily Leaderboard table rows into #lb-tbody.
 */
export function renderDailyLeaderboardRows(tbodyEl, data = {}) {
  if (!tbodyEl) return;

  if (data.loading) {
    tbodyEl.innerHTML = `<tr><td colspan="8" class="empty-hint">正在加载每日同卷全站日榜…</td></tr>`;
    return;
  }

  const items = Array.isArray(data.items) ? data.items : [];
  const fallbackDate = String(data.dateKey || '');

  if (items.length === 0) {
    const emptyText = data.offline
      ? '当前处于离线模式且本地暂无该卷成绩，立即挑战今日同卷即可记录！'
      : '该日期同卷榜虚位以待，点击上方「立即挑战今日同卷」成为榜首吧！';
    tbodyEl.innerHTML = `<tr><td colspan="8" class="empty-hint">${escapeHtml(emptyText)}</td></tr>`;
    return;
  }

  tbodyEl.innerHTML = items.slice(0, 50).map((raw, idx) => {
    const rank = Number(raw.rank || idx + 1);
    const rankLabel = rank === 1 ? '🥇' : (rank === 2 ? '🥈' : (rank === 3 ? '🥉' : `#${rank}`));
    const nickname = String(raw.nickname || '词匠勇者');
    const avatar = String(raw.avatar || '⚔️');
    const displayAccount = String(raw.displayAccount ?? raw.display_account ?? '');
    const isSelf = Boolean(raw.isMe || raw.isSelf || raw.is_self);
    const dateKey = String(raw.dateKey ?? raw.date_key ?? fallbackDate);
    const attempts = Math.max(1, Number(raw.attempts ?? 1));
    const grade = String(raw.grade || 'A');
    const score = Number(raw.score ?? 0);
    const avgMastery = Number(raw.avgMastery ?? raw.avg_mastery ?? raw.mastery_avg ?? 0);
    const accuracy = Number(raw.accuracy ?? 0);
    const durationSec = Number(raw.durationSec ?? raw.duration_sec ?? 0);
    const maxCombo = Number(raw.maxCombo ?? raw.max_combo ?? 0);

    const acctSubHtml = displayAccount
      ? `<div class="lb-acct-sub">${escapeHtml(displayAccount)}</div>`
      : '';

    return `
      <tr class="${isSelf ? 'lb-row-self' : ''}" data-daily-row-self="${isSelf ? '1' : '0'}">
        <td><strong>${rankLabel}</strong></td>
        <td>
          <span class="v10-daily-lb-avatar" aria-hidden="true">${escapeHtml(avatar)}</span>
          <strong>${escapeHtml(nickname)}</strong>
          ${isSelf ? ' <span class="mini-badge">我</span>' : ''}
          ${acctSubHtml}
        </td>
        <td>
          <span class="v10-daily-lb-date">${escapeHtml(dateKey)}</span>
          <span class="panel-hint"> · ${attempts}次</span>
        </td>
        <td><span class="status-tag locked">${escapeHtml(grade)}</span></td>
        <td><strong class="v10-daily-lb-score">${score}</strong></td>
        <td>${avgMastery}%</td>
        <td>${accuracy}% · <span class="panel-hint">${formatDurationShort(durationSec)}</span></td>
        <td>${maxCombo}</td>
      </tr>
    `;
  }).join('');
}
