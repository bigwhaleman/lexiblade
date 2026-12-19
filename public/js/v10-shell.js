/**
 * LexiBlade V10 Shell Controller
 * - Progressive Disclosure Drawers (Textbook & Battle Config)
 * - Real-time Config Dock & Inline Pulse Bidirectional Sync
 * - 3-Second Interactive Hero Demo Stage (Forge / Syntax Barrier / Scenario Dialogue)
 * - Arena Zen Focus Mode Controller
 *
 * Strictly zero-invasive: preserves all existing app.js DOM IDs, events, and keyboard shortcuts.
 */

const DEMO_WORDS = [
  {
    word: 'preserve',
    phonetic: '/prɪˈzɜːrv/',
    meaning: 'v. 保护；保存',
    tag: '高考 · 四级高频',
    before: 'Digital scanning helps ',
    after: ' fragile murals.',
    cn: '数字化扫描有助于保护脆弱的壁画。',
    dmg: 260
  },
  {
    word: 'resilient',
    phonetic: '/rɪˈzɪliənt/',
    meaning: 'adj. 有韧性的；能迅速恢复的',
    tag: '六级 · 雅思高频',
    before: 'A ',
    after: ' supply chain adapts quickly to shocks.',
    cn: '富有韧性的供应链能迅速适应冲击。',
    dmg: 290
  },
  {
    word: 'catalyst',
    phonetic: '/ˈkætəlɪst/',
    meaning: 'n. 催化剂；促成因素',
    tag: '托福 · 考研高频',
    before: 'Open dialogue became a ',
    after: ' for reform.',
    cn: '坦诚对话成为推动改革的催化剂。',
    dmg: 280
  }
];

const DEMO_BARRIERS = [
  {
    point: '非谓语动词 · 过去分词作状语',
    tag: '高考 / 四级真题',
    prompt: '______ from the top of the tower, the whole city looks like a glowing circuit.',
    options: ['Seeing', 'Seen', 'To see', 'Having seen'],
    answer: 1,
    explanation: '主语 the whole city 与 see 为被动关系，需用过去分词 Seen 表被动，击碎结界触发 12s 易伤！'
  },
  {
    point: '定语从句 · 介词 + 关系代词',
    tag: '六级 / 考研真题',
    prompt: 'The lab built an archive in ______ over 20,000 exam words are indexed.',
    options: ['that', 'what', 'which', 'where'],
    answer: 2,
    explanation: '介词 in 后指代先行词 archive（物），只能使用关系代词 which，不可用 that 或 where。'
  }
];

const DEMO_SCENARIO = {
  title: '旧金山科技峰会 · Coffee Chat',
  badge: '地道口语避坑',
  speaker: 'Maya · Product Lead',
  npcEn: '“Hey! Are you shipping the v2 search index this week, or still ironing out latency?”',
  npcCn: '“嗨！你们这周上线 v2 搜索索引，还是还在压测延迟？”',
  options: [
    {
      id: 'chinglish',
      label: '直译表达',
      en: 'We are very busy to fix the slow problem, maybe next week can finish.',
      score: 58,
      isNative: false,
      verdict: '中式英语避坑提醒 · 地道度 58/100',
      note: '英语不说 busy to do（应为 busy doing），slow problem 偏直译，且主语缺失（maybe next week can finish）。'
    },
    {
      id: 'native',
      label: '地道表达',
      en: "We're still profiling a few latency spikes, so we're targeting a rollout early next week.",
      score: 96,
      isNative: true,
      verdict: '地道职场表达 · 地道度 96/100',
      note: '用 profiling latency spikes 精准表达“排查延迟毛刺”，targeting a rollout early next week 自然专业。'
    }
  ]
};

const MODE_SHORT_LABEL = {
  focus: '6词',
  standard: '10词',
  quick: '4词'
};

const TEXTBOOK_SHORT_MAP = {
  '人教版高中英语': '人教高中',
  '人教版初中英语': '人教初中',
  '大学英语四级': '四级高频',
  '六级 / 考研核心': '六级考研',
  '雅思 / 托福学术': '雅托学术',
  '新概念英语': '新概念'
};

const HERO_CLASS_SHORT_MAP = {
  '疾风剑圣': '剑圣',
  '星咏魔导': '魔导',
  '圣辉守卫': '守卫'
};

function shortenTextbookName(rawName) {
  const s = (rawName || '').trim();
  if (!s) return '考纲词库';
  if (TEXTBOOK_SHORT_MAP[s]) return TEXTBOOK_SHORT_MAP[s];
  for (const [full, short] of Object.entries(TEXTBOOK_SHORT_MAP)) {
    if (s.includes(full)) return short;
  }
  return s.length > 5 ? s.slice(0, 5) : s;
}

function shortenUnitName(rawUnit) {
  const s = (rawUnit || '').trim();
  if (!s) {
    const activePills = Array.from(document.querySelectorAll('#unit-pills .unit-pill, #unit-pills button'));
    const activeIdx = activePills.findIndex((el) => el.classList.contains('active'));
    return activeIdx >= 0 ? `第${activeIdx + 1}关` : '第1关';
  }
  const unitMatch = s.match(/Unit\s*\d+/i);
  if (unitMatch) return unitMatch[0].replace(/\s+/, ' ');
  const stageMatch = s.match(/第\s*\d+\s*[关课节组]/);
  if (stageMatch) return stageMatch[0].replace(/\s+/g, '');
  const lessonMatch = s.match(/(?:Lesson|L)\s*\d+/i);
  if (lessonMatch) return lessonMatch[0].replace(/\s+/, ' ');

  // E.g. "必修 · 文化遗产与科学精神" -> derive concise stage index
  const activePills = Array.from(document.querySelectorAll('#unit-pills .unit-pill, #unit-pills button'));
  const activeIdx = activePills.findIndex((el) => el.classList.contains('active'));
  if (activeIdx >= 0) return `第${activeIdx + 1}关`;

  const head = s.split(/[·：:（(]/)[0].trim();
  return head.length > 5 ? head.slice(0, 5) : head || '第1关';
}

function formatShortTextbookPill(rawFull) {
  const cleaned = (rawFull || '').trim();
  if (!cleaned || cleaned === '-') return '人教高中 · 第1关';
  const sepIdx = cleaned.indexOf('·');
  if (sepIdx === -1) {
    return `${shortenTextbookName(cleaned)} · ${shortenUnitName('')}`;
  }
  const tbPart = cleaned.slice(0, sepIdx).trim();
  const unitPart = cleaned.slice(sepIdx + 1).trim();
  return `${shortenTextbookName(tbPart)} · ${shortenUnitName(unitPart)}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function deterministicShuffle(letters, seed) {
  const arr = [...letters];
  let s = seed + 17;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function initV10Shell() {
  const lobbyView = document.getElementById('view-lobby');
  const arenaView = document.getElementById('view-arena');
  if (!lobbyView) return;

  /* =========================================================================
   * 1. PROGRESSIVE DISCLOSURE DRAWER MANAGER
   * ========================================================================= */
  const drawers = {
    textbook: document.getElementById('v10-drawer-textbook'),
    config: document.getElementById('v10-drawer-config'),
    ai: document.getElementById('v10-drawer-ai'),
    radio: document.getElementById('v10-drawer-radio')
  };

  let activeDrawer = null;

  function closeAllDrawers() {
    const wasAiOpen = activeDrawer === 'ai';
    Object.values(drawers).forEach((el) => {
      if (!el) return;
      el.classList.remove('v10-drawer-open');
      el.setAttribute('aria-hidden', 'true');
    });
    document.body.classList.remove('v10-drawer-lock');
    activeDrawer = null;
    if (wasAiOpen) {
      window.dispatchEvent(new CustomEvent('lexiblade:ai-drawer-closed'));
    }
  }

  function closeTopbarPopovers() {
    document.getElementById('nav-more-menu')?.classList.remove('open');
    document.getElementById('btn-nav-more')?.setAttribute('aria-expanded', 'false');
    document.getElementById('audio-popover')?.classList.remove('open');
    document.getElementById('btn-audio-menu')?.setAttribute('aria-expanded', 'false');
  }

  function openDrawer(name, opts = {}) {
    const target = drawers[name];
    if (!target) return;
    closeTopbarPopovers();
    if (activeDrawer && activeDrawer !== name) {
      closeAllDrawers();
    }
    target.classList.add('v10-drawer-open');
    target.setAttribute('aria-hidden', 'false');
    document.body.classList.add('v10-drawer-lock');
    activeDrawer = name;
    if (name === 'config') {
      window.dispatchEvent(new CustomEvent('lexiblade:config-drawer-open'));
    }

    const drawerBody = target.querySelector('.v10-drawer-body');
    if (drawerBody) {
      if (opts.scrollToWeapons && name === 'textbook') {
        requestAnimationFrame(() => {
          const anchor = document.getElementById('preview-weapons-title');
          if (anchor) {
            const bodyRect = drawerBody.getBoundingClientRect();
            const anchorRect = anchor.getBoundingClientRect();
            const targetTop = Math.max(0, drawerBody.scrollTop + (anchorRect.top - bodyRect.top) - 12);
            drawerBody.scrollTo({ top: targetTop, behavior: 'smooth' });
          }
        });
      } else {
        drawerBody.scrollTop = 0;
      }
    }
  }

  document.getElementById('btn-open-textbook-drawer')?.addEventListener('click', () => {
    openDrawer('textbook');
  });

  document.getElementById('btn-open-config-drawer')?.addEventListener('click', () => {
    openDrawer('config');
  });

  document.getElementById('btn-open-words-preview')?.addEventListener('click', () => {
    openDrawer('textbook', { scrollToWeapons: true });
  });

  document.getElementById('btn-topbar-radio')?.addEventListener('click', () => {
    if (activeDrawer === 'radio') {
      closeAllDrawers();
      return;
    }
    openDrawer('radio');
    window.dispatchEvent(new CustomEvent('lexiblade:radio-drawer-opened', { detail: { source: 'topbar' } }));
  });

  document.getElementById('btn-topbar-ai')?.addEventListener('click', () => {
    const ev = new CustomEvent('lexiblade:open-ai-studio', {
      detail: { source: 'topbar' },
      cancelable: true
    });
    window.dispatchEvent(ev);
    if (!ev.defaultPrevented && activeDrawer !== 'ai') {
      openDrawer('ai');
    }
  });

  document.getElementById('v10-floating-tutor-fab')?.addEventListener('click', () => {
    const ev = new CustomEvent('lexiblade:open-ai-studio', {
      detail: { tab: 'chat', source: 'fab' },
      cancelable: true
    });
    window.dispatchEvent(ev);
    if (!ev.defaultPrevented && activeDrawer !== 'ai') {
      openDrawer('ai');
    }
  });

  document.querySelectorAll('[data-v10-close-drawer]').forEach((btn) => {
    btn.addEventListener('click', () => closeAllDrawers());
  });

  Object.values(drawers).forEach((backdrop) => {
    backdrop?.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        closeAllDrawers();
      }
    });
  });

  // Auto-close drawers when starting battle or navigating away from lobby
  const startBattleBtn = document.getElementById('btn-start-battle');
  startBattleBtn?.addEventListener('click', () => closeAllDrawers(), true);

  document.getElementById('btn-go-squad')?.addEventListener('click', () => closeAllDrawers(), true);

  document.getElementById('btn-v10-quick-start')?.addEventListener('click', () => {
    closeAllDrawers();
    startBattleBtn?.click();
  });

  function triggerV10Action(action) {
    if (action === 'open-textbook') {
      openDrawer('textbook');
    } else if (action === 'open-config') {
      openDrawer('config');
    } else if (action === 'open-ai') {
      openDrawer('ai');
    } else if (action === 'open-radio') {
      openDrawer('radio');
      window.dispatchEvent(new CustomEvent('lexiblade:radio-drawer-opened', { detail: { source: 'action' } }));
    } else if (action === 'open-scenarios') {
      closeAllDrawers();
      document.querySelector('.nav-btn[data-view="scenarios"]')?.click();
    } else if (action === 'open-grammar') {
      closeAllDrawers();
      document.querySelector('.nav-btn[data-view="grammar"]')?.click();
    } else if (action === 'open-review') {
      closeAllDrawers();
      document.querySelector('.nav-btn[data-view="review"]')?.click();
    } else if (action === 'start-battle') {
      closeAllDrawers();
      startBattleBtn?.click();
    }
  }

  document.querySelectorAll('[data-v10-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      triggerV10Action(btn.getAttribute('data-v10-action'));
    });
  });

  document.querySelectorAll('[data-v10-card-action]').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('button, a, input, select, textarea')) return;
      triggerV10Action(card.getAttribute('data-v10-card-action'));
    });
  });

  document.querySelectorAll('[data-v10-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetView = btn.getAttribute('data-v10-nav');
      if (!targetView) return;
      closeAllDrawers();
      document.querySelector(`.nav-btn[data-view="${targetView}"]`)?.click();
    });
  });

  // Keyboard support for #brand-home (role="button" tabindex="0")
  document.getElementById('brand-home')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.currentTarget.click();
    }
  });

  // Allow app.js or embedded widgets inside drawers to open or close drawers reliably
  window.addEventListener('lexiblade:open-drawer', (e) => {
    const name = e.detail?.name;
    if (name) openDrawer(name, e.detail?.opts || {});
  });

  window.addEventListener('lexiblade:close-drawers', () => {
    if (activeDrawer) closeAllDrawers();
  });

  // Escape closes open V10 drawer across all views; Alt+/ toggles AI Tutor, Alt+R toggles Radio drawer globally
  window.addEventListener('keydown', (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'r' || e.key === 'R' || e.code === 'KeyR')) {
      e.preventDefault();
      if (activeDrawer === 'radio') {
        closeAllDrawers();
      } else {
        openDrawer('radio');
        window.dispatchEvent(new CustomEvent('lexiblade:radio-drawer-opened', { detail: { source: 'hotkey' } }));
      }
      return;
    }
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === '/' || e.code === 'Slash')) {
      e.preventDefault();
      if (activeDrawer === 'ai') {
        closeAllDrawers();
      } else {
        const ev = new CustomEvent('lexiblade:open-ai-studio', {
          detail: { tab: 'chat', source: 'hotkey' },
          cancelable: true
        });
        window.dispatchEvent(ev);
        if (!ev.defaultPrevented && activeDrawer !== 'ai') {
          openDrawer('ai');
        }
      }
      return;
    }
    if (e.key === 'Escape' && activeDrawer) {
      closeAllDrawers();
      e.preventDefault();
    }
  });

  const lobbyViewObserver = new MutationObserver(() => {
    if (!lobbyView.classList.contains('active') && (activeDrawer === 'textbook' || activeDrawer === 'config')) {
      closeAllDrawers();
    }
  });
  lobbyViewObserver.observe(lobbyView, { attributes: true, attributeFilter: ['class'] });

  if (arenaView) {
    const arenaViewObserver = new MutationObserver(() => {
      if (arenaView.classList.contains('active') && activeDrawer) {
        closeAllDrawers();
      }
    });
    arenaViewObserver.observe(arenaView, { attributes: true, attributeFilter: ['class'] });
  }

  /* =========================================================================
   * 2. CONFIG DOCK & INLINE PULSE BIDIRECTIONAL SYNC
   * ========================================================================= */
  const pillTextbook = document.getElementById('v10-pill-textbook');
  const pillConfig = document.getElementById('v10-pill-config');
  const drawerTbSummary = document.getElementById('v10-drawer-textbook-summary');
  const openTbBtn = document.getElementById('btn-open-textbook-drawer');
  const openCfgBtn = document.getElementById('btn-open-config-drawer');
  const pulseSrsNum = document.getElementById('v10-pulse-srs-num');
  const pulseCampaignText = document.getElementById('v10-pulse-campaign-text');
  const pulseInline = document.getElementById('v10-pulse-inline');

  let syncScheduled = false;

  function syncConfigDockNow() {
    syncScheduled = false;

    // 1) Textbook & unit pill (short non-truncating label in dock, full info in tooltip & drawer header)
    const tbNameRaw = (document.getElementById('launch-tb-name')?.textContent || '').trim();
    const unitTopicRaw = (document.getElementById('selected-unit-topic')?.textContent || '').trim();
    let tbFullLabel = tbNameRaw && tbNameRaw !== '-' ? tbNameRaw : '';
    if (!tbFullLabel) {
      const activeCard = document.querySelector('#textbook-cards .tb-card.active, #textbook-cards .textbook-card.active');
      const cardTitle = activeCard?.querySelector('h4, strong, .tb-name')?.textContent?.trim();
      tbFullLabel = cardTitle || '官方考纲词库';
    }
    const tbShortLabel = formatShortTextbookPill(tbFullLabel);
    if (pillTextbook) {
      pillTextbook.textContent = tbShortLabel;
    }
    if (openTbBtn) {
      openTbBtn.title = unitTopicRaw ? `${tbFullLabel} (${unitTopicRaw})` : tbFullLabel;
    }
    if (drawerTbSummary) {
      drawerTbSummary.textContent = unitTopicRaw ? `${tbFullLabel} · ${unitTopicRaw}` : tbFullLabel;
    }

    // 2) Battle config pill (compact zero-ellipsis format <= 15 chars for desktop single-row dock)
    const heroTitle =
      document.querySelector('#hero-class-selector .hero-class-card.active .hc-title')?.textContent?.trim() ||
      '疾风剑圣';
    const modeKey = document.querySelector('#mode-selector .seg-btn.active')?.dataset?.mode || 'focus';
    const modeShort = MODE_SHORT_LABEL[modeKey] || '6词';
    const diffTitle =
      document.querySelector('#diff-selector .seg-btn.active strong')?.textContent?.trim() || '骑士';
    const barrierOn = !!document.getElementById('toggle-syntax-barrier')?.checked;
    const dictationOn = !!document.getElementById('toggle-dictation-mode')?.checked;

    const fullParts = [heroTitle, modeShort, diffTitle, barrierOn ? '破壁开' : '破壁关'];
    if (dictationOn) fullParts.push('听音盲拼');
    const cfgFullLabel = fullParts.join(' · ');

    const cfgShortLabel = dictationOn
      ? [HERO_CLASS_SHORT_MAP[heroTitle] || heroTitle, modeShort, diffTitle, barrierOn ? '破壁·盲拼' : '盲拼'].join('·')
      : [heroTitle, modeShort, diffTitle, barrierOn ? '破壁开' : '破壁关'].join('·');

    if (pillConfig) {
      pillConfig.textContent = cfgShortLabel;
    }
    if (openCfgBtn) {
      openCfgBtn.title = `对战配置：${cfgFullLabel}`;
    }

    // 3) Inline pulse sync (SRS due + Campaign progress)
    const srsRaw = (document.getElementById('launch-srs-due')?.textContent || '0').trim();
    const srsMatch = srsRaw.match(/\d+/);
    const srsDue = srsMatch ? Number(srsMatch[0]) : 0;
    if (pulseSrsNum) {
      pulseSrsNum.textContent = String(srsDue);
    }
    if (pulseInline) {
      pulseInline.classList.toggle('has-due', srsDue > 0);
    }

    const campStrip = document.getElementById('lobby-campaign-strip');
    if (pulseCampaignText && campStrip) {
      const stripText = (campStrip.textContent || '').replace(/\s+/g, ' ').trim();
      const stageMatch = stripText.match(/(\d+\s*\/\s*\d+\s*关|\d+\s*星|第\s*\d+\s*关)/);
      if (stageMatch) {
        pulseCampaignText.textContent = `闯关进度 ${stageMatch[0]}`;
      } else if (stripText.length > 0) {
        pulseCampaignText.textContent = '世界闯关地图已就绪';
      } else {
        pulseCampaignText.textContent = '闯关地图待开启';
      }
    }
  }

  function scheduleSync() {
    if (syncScheduled) return;
    syncScheduled = true;
    requestAnimationFrame(syncConfigDockNow);
  }

  // Observe key DOM targets mutated by app.js
  const syncObserver = new MutationObserver(scheduleSync);
  const observedIds = [
    'launch-tb-name',
    'selected-unit-topic',
    'launch-srs-due',
    'lobby-campaign-strip',
    'hero-class-selector',
    'mode-selector',
    'diff-selector',
    'textbook-cards',
    'unit-pills'
  ];
  observedIds.forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      syncObserver.observe(el, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['class']
      });
    }
  });

  // Also react directly to user changes inside both drawers
  [drawers.textbook, drawers.config].forEach((drawer) => {
    drawer?.addEventListener('click', () => setTimeout(scheduleSync, 0));
    drawer?.addEventListener('change', () => setTimeout(scheduleSync, 0));
  });

  // Initial sync ticks to catch async init from app.js
  scheduleSync();
  setTimeout(scheduleSync, 120);
  setTimeout(scheduleSync, 450);
  setTimeout(scheduleSync, 1000);

  /* =========================================================================
   * 3. 3-SECOND INTERACTIVE HERO DEMO STAGE (#v10-hero-demo)
   * ========================================================================= */
  const demoRoot = document.getElementById('v10-hero-demo');
  if (demoRoot) {
    const demoState = {
      tab: 'forge', // 'forge' | 'barrier' | 'scenario'
      wordIdx: 0,
      typedCount: 0,
      bossMaxHp: 920,
      bossHp: 920,
      struck: false,
      wrongFlash: '',
      autoTimer: null,
      barrierIdx: 0,
      barrierChoice: null,
      scenarioChoice: null
    };

    function clearAutoTimer() {
      if (demoState.autoTimer) {
        clearInterval(demoState.autoTimer);
        demoState.autoTimer = null;
      }
    }

    function getDemoWord() {
      return DEMO_WORDS[demoState.wordIdx % DEMO_WORDS.length];
    }

    function getKeyBank(wordObj) {
      const unique = Array.from(new Set(wordObj.word.toLowerCase().split('')));
      return deterministicShuffle(unique, demoState.wordIdx * 13 + wordObj.word.length);
    }

    function triggerWordStrike() {
      const w = getDemoWord();
      demoState.struck = true;
      demoState.bossHp = Math.max(120, demoState.bossHp - w.dmg);
      if (demoState.bossHp <= 120) {
        demoState.bossHp = 120;
      }
      renderDemo();
    }

    function handleDemoLetter(ch) {
      if (demoState.tab !== 'forge') return;
      const w = getDemoWord();
      if (demoState.struck) return;
      const expected = w.word[demoState.typedCount]?.toLowerCase();
      if (!expected) return;

      if (ch.toLowerCase() === expected) {
        demoState.wrongFlash = '';
        demoState.typedCount += 1;
        if (demoState.typedCount >= w.word.length) {
          clearAutoTimer();
          triggerWordStrike();
        } else {
          renderDemo();
        }
      } else {
        demoState.wrongFlash = ch.toLowerCase();
        renderDemo();
        setTimeout(() => {
          if (demoState.wrongFlash === ch.toLowerCase()) {
            demoState.wrongFlash = '';
            renderDemo();
          }
        }, 360);
      }
    }

    function startAutoSlash() {
      clearAutoTimer();
      const w = getDemoWord();
      if (demoState.struck) {
        demoState.typedCount = 0;
        demoState.struck = false;
        if (demoState.bossHp <= 160) demoState.bossHp = demoState.bossMaxHp;
        renderDemo();
      }
      demoState.autoTimer = setInterval(() => {
        if (demoState.tab !== 'forge') {
          clearAutoTimer();
          return;
        }
        const curr = getDemoWord();
        if (demoState.typedCount < curr.word.length) {
          handleDemoLetter(curr.word[demoState.typedCount]);
        } else {
          clearAutoTimer();
        }
      }, 125);
    }

    function nextDemoWord() {
      clearAutoTimer();
      demoState.wordIdx = (demoState.wordIdx + 1) % DEMO_WORDS.length;
      demoState.typedCount = 0;
      demoState.struck = false;
      demoState.wrongFlash = '';
      if (demoState.bossHp <= 220) {
        demoState.bossHp = demoState.bossMaxHp;
      }
      renderDemo();
    }

    function selectBarrierOption(idx) {
      if (demoState.tab !== 'barrier') return;
      const q = DEMO_BARRIERS[demoState.barrierIdx % DEMO_BARRIERS.length];
      if (idx < 0 || idx >= q.options.length) return;
      demoState.barrierChoice = idx;
      renderDemo();
    }

    function renderForgeTab() {
      const w = getDemoWord();
      const total = w.word.length;
      const pct = Math.round((demoState.typedCount / total) * 100);
      const radius = 34;
      const circumference = 2 * Math.PI * radius;
      const dashOffset = circumference * (1 - demoState.typedCount / total);
      const hpPct = Math.max(8, Math.round((demoState.bossHp / demoState.bossMaxHp) * 100));
      const nextChar = !demoState.struck ? w.word[demoState.typedCount]?.toLowerCase() : '';

      const inlineFilled = w.word.slice(0, demoState.typedCount);
      const inlineRest = '_'.repeat(Math.max(0, total - demoState.typedCount));
      const inlineBlankHtml = `<span class="v10-demo-blank ${demoState.struck ? 'is-struck' : ''}">${escapeHtml(inlineFilled)}${inlineRest ? `<span class="v10-demo-blank-rest">${inlineRest}</span>` : ''}</span>`;

      const slotsHtml = w.word
        .split('')
        .map((letter, idx) => {
          const isFilled = idx < demoState.typedCount;
          const isCurrent = !demoState.struck && idx === demoState.typedCount;
          const cls = [
            'v10-demo-slot',
            isFilled ? 'filled' : '',
            isCurrent ? 'current' : '',
            demoState.struck ? 'struck' : ''
          ]
            .filter(Boolean)
            .join(' ');
          return `<span class="${cls}">${isFilled ? escapeHtml(letter) : '·'}</span>`;
        })
        .join('');

      const keyBank = getKeyBank(w);
      const keysHtml = keyBank
        .map((ch) => {
          const isNext = ch === nextChar;
          const isWrong = demoState.wrongFlash === ch;
          const cls = ['v10-demo-key', isNext ? 'is-next' : '', isWrong ? 'is-wrong' : '']
            .filter(Boolean)
            .join(' ');
          return `<button type="button" class="${cls}" data-demo-key="${escapeHtml(ch)}" ${demoState.struck ? 'disabled' : ''}>${escapeHtml(ch)}</button>`;
        })
        .join('');

      return `
        <div class="v10-demo-forge ${demoState.struck ? 'is-struck' : ''}">
          <div class="v10-demo-stage-row">
            <div class="v10-rune-ring ${demoState.struck ? 'is-struck' : ''}" aria-label="词阵蓄能进度 ${pct}%">
              <svg viewBox="0 0 88 88" width="76" height="76" aria-hidden="true">
                <circle class="v10-rune-track" cx="44" cy="44" r="${radius}" />
                <circle
                  class="v10-rune-progress"
                  cx="44"
                  cy="44"
                  r="${radius}"
                  stroke-dasharray="${circumference.toFixed(1)}"
                  stroke-dashoffset="${dashOffset.toFixed(1)}"
                />
              </svg>
              <div class="v10-rune-center">
                <span class="v10-rune-pct">${demoState.struck ? 'CRIT' : `${pct}%`}</span>
                <span class="v10-rune-sub">${demoState.struck ? `-${w.dmg}` : '词阵'}</span>
              </div>
            </div>

            <div class="v10-demo-boss">
              <div class="v10-demo-boss-head">
                <span class="v10-demo-boss-name">遗忘迷雾守卫</span>
                <span class="v10-demo-boss-hp-num">${demoState.bossHp} / ${demoState.bossMaxHp}</span>
              </div>
              <div class="v10-demo-hp-track">
                <div class="v10-demo-hp-fill" style="width:${hpPct}%"></div>
              </div>
              <div class="v10-demo-boss-meta">
                <span class="v10-demo-tag">${escapeHtml(w.tag)}</span>
                <span class="v10-demo-feedback-pill ${demoState.struck ? 'is-crit' : ''}">
                  ${demoState.struck ? `剑光暴击 -${w.dmg} HP · 词阵完成` : '点击高亮字母或在此直接键入试斩'}
                </span>
              </div>
            </div>
          </div>

          <div class="v10-demo-cloze-card">
            <p class="v10-demo-cloze-en">${escapeHtml(w.before)}${inlineBlankHtml}${escapeHtml(w.after)}</p>
            <div class="v10-demo-word-meta">
              <strong>${escapeHtml(w.meaning)}</strong>
              <span class="v10-demo-phonetic">${escapeHtml(w.phonetic)}</span>
            </div>
            <p class="v10-demo-cloze-cn">${escapeHtml(w.cn)}</p>
          </div>

          <div class="v10-demo-slots" aria-label="拼写进度">${slotsHtml}</div>

          <div class="v10-demo-keys" aria-label="试斩字母键">${keysHtml}</div>

          <div class="v10-demo-footer">
            <div class="v10-demo-footer-left">
              <button type="button" class="v10-demo-btn-accent" data-demo-action="auto-slash">
                ${demoState.struck ? '再次演示' : '一键试斩演示'}
              </button>
              <button type="button" class="v10-demo-btn-ghost" data-demo-action="next-word">换一词</button>
            </div>
            ${
              demoState.struck
                ? '<button type="button" class="v10-demo-btn-next" data-demo-action="goto-barrier">触发句法破防 →</button>'
                : '<span class="v10-demo-kbd-hint">支持点击字母或键盘直拼</span>'
            }
          </div>
        </div>
      `;
    }

    function renderBarrierTab() {
      const q = DEMO_BARRIERS[demoState.barrierIdx % DEMO_BARRIERS.length];
      const answered = demoState.barrierChoice !== null;
      const isCorrect = answered && demoState.barrierChoice === q.answer;

      const optionsHtml = q.options
        .map((opt, idx) => {
          let stateCls = '';
          if (answered) {
            if (idx === q.answer) stateCls = 'is-correct';
            else if (idx === demoState.barrierChoice) stateCls = 'is-wrong';
          }
          return `
            <button type="button" class="v10-barrier-opt ${stateCls}" data-demo-barrier-opt="${idx}">
              <kbd>${idx + 1}</kbd>
              <span>${escapeHtml(opt)}</span>
            </button>
          `;
        })
        .join('');

      return `
        <div class="v10-demo-barrier ${isCorrect ? 'is-shattered' : ''}">
          <div class="v10-barrier-header">
            <span class="v10-barrier-badge ${isCorrect ? 'is-shattered' : ''}">
              ${isCorrect ? '结界击碎 · +1.35× 易伤激活' : 'BOSS 句法破防结界'}
            </span>
            <span class="v10-barrier-point">${escapeHtml(q.point)}</span>
          </div>

          <div class="v10-barrier-prompt-box">
            <span class="v10-demo-tag">${escapeHtml(q.tag)}</span>
            <p class="v10-barrier-prompt">${escapeHtml(q.prompt)}</p>
          </div>

          <div class="v10-barrier-options" role="group" aria-label="句法选项">
            ${optionsHtml}
          </div>

          <div class="v10-barrier-feedback ${answered ? (isCorrect ? 'is-correct' : 'is-wrong') : 'is-idle'}">
            ${
              answered
                ? `<strong>${isCorrect ? '+1.35× 易伤 · 考点精解' : '护盾未破 · 再试一次'}</strong><p>${escapeHtml(q.explanation)}</p>`
                : '<p>Boss 蓄力期弹出真题结界：点击选项或按 <kbd>1</kbd>–<kbd>4</kbd> 速答破防。</p>'
            }
          </div>

          <div class="v10-demo-footer">
            <div class="v10-demo-footer-left">
              <button type="button" class="v10-demo-btn-ghost" data-demo-action="next-barrier">
                换一道真题 (${(demoState.barrierIdx % DEMO_BARRIERS.length) + 1}/${DEMO_BARRIERS.length})
              </button>
            </div>
            <button type="button" class="v10-demo-btn-next" data-demo-action="goto-scenario">体验情景对话 →</button>
          </div>
        </div>
      `;
    }

    function renderScenarioTab() {
      const selected = DEMO_SCENARIO.options.find((o) => o.id === demoState.scenarioChoice) || null;

      const optionsHtml = DEMO_SCENARIO.options
        .map((opt) => {
          const isPicked = demoState.scenarioChoice === opt.id;
          const cls = [
            'v10-scene-opt',
            isPicked ? 'is-selected' : '',
            isPicked ? (opt.isNative ? 'is-native' : 'is-chinglish') : ''
          ]
            .filter(Boolean)
            .join(' ');
          return `
            <button type="button" class="${cls}" data-demo-scene-opt="${escapeHtml(opt.id)}">
              <span class="v10-scene-opt-tag">${escapeHtml(opt.label)}</span>
              <span class="v10-scene-opt-text">${escapeHtml(opt.en)}</span>
            </button>
          `;
        })
        .join('');

      return `
        <div class="v10-demo-scenario">
          <div class="v10-scene-head">
            <span class="v10-scene-title">${escapeHtml(DEMO_SCENARIO.title)}</span>
            <span class="v10-demo-tag">${escapeHtml(DEMO_SCENARIO.badge)}</span>
          </div>

          <div class="v10-chat-bubble npc">
            <div class="v10-chat-speaker">${escapeHtml(DEMO_SCENARIO.speaker)}</div>
            <p class="v10-chat-en">${escapeHtml(DEMO_SCENARIO.npcEn)}</p>
            <p class="v10-chat-cn">${escapeHtml(DEMO_SCENARIO.npcCn)}</p>
          </div>

          <div class="v10-scene-options" role="group" aria-label="选择情景回复">
            ${optionsHtml}
          </div>

          <div class="v10-scene-feedback ${selected ? (selected.isNative ? 'is-native' : 'is-chinglish') : 'is-idle'}">
            ${
              selected
                ? `<div class="v10-scene-fb-head"><strong>${escapeHtml(selected.verdict)}</strong></div><p>${escapeHtml(selected.note)}</p>`
                : '<p>点选上方任一回复，即时查看中式英语避坑点评与地道度评分。</p>'
            }
          </div>

          <div class="v10-demo-footer">
            <div class="v10-demo-footer-left">
              ${
                selected
                  ? '<button type="button" class="v10-demo-btn-ghost" data-demo-action="reset-scenario">对比另一句</button>'
                  : '<span class="v10-demo-kbd-hint">8 大真实留学 / 职场 / 学术场景</span>'
              }
            </div>
            <button type="button" class="v10-demo-btn-accent" data-demo-action="open-scenarios">进入完整 8 场景剧场 →</button>
          </div>
        </div>
      `;
    }

    function renderDemo() {
      const tabs = [
        { id: 'forge', num: '01', label: '词阵试斩' },
        { id: 'barrier', num: '02', label: '句法破防' },
        { id: 'scenario', num: '03', label: '情景对话' }
      ];

      const tabsHtml = tabs
        .map(
          (t) => `
          <button
            type="button"
            class="v10-demo-tab ${demoState.tab === t.id ? 'active' : ''}"
            data-demo-tab="${t.id}"
            role="tab"
            aria-selected="${demoState.tab === t.id ? 'true' : 'false'}"
          >
            <span class="v10-tab-num">${t.num}</span>
            <span>${t.label}</span>
          </button>
        `
        )
        .join('');

      let bodyHtml = '';
      if (demoState.tab === 'forge') bodyHtml = renderForgeTab();
      else if (demoState.tab === 'barrier') bodyHtml = renderBarrierTab();
      else bodyHtml = renderScenarioTab();

      const wasFocusedInside = demoRoot.contains(document.activeElement);
      demoRoot.innerHTML = `
        <div class="v10-demo-topbar">
          <div class="v10-demo-tabs" role="tablist" aria-label="功能实时体验切换">${tabsHtml}</div>
          <span class="v10-demo-live-tag"><i aria-hidden="true"></i>LIVE</span>
        </div>
        <div class="v10-demo-body">${bodyHtml}</div>
      `;
      if (wasFocusedInside && !demoRoot.contains(document.activeElement)) {
        demoRoot.focus({ preventScroll: true });
      }
    }

    demoRoot.addEventListener('click', (e) => {
      const actionBtnCheck = e.target.closest('[data-demo-action="open-scenarios"]');
      if (!actionBtnCheck) {
        demoRoot.focus({ preventScroll: true });
      }

      const tabBtn = e.target.closest('[data-demo-tab]');
      if (tabBtn) {
        const nextTab = tabBtn.getAttribute('data-demo-tab');
        if (nextTab && nextTab !== demoState.tab) {
          clearAutoTimer();
          demoState.tab = nextTab;
          renderDemo();
        }
        return;
      }

      const keyBtn = e.target.closest('[data-demo-key]');
      if (keyBtn && !keyBtn.disabled) {
        handleDemoLetter(keyBtn.getAttribute('data-demo-key') || '');
        return;
      }

      const barrierOpt = e.target.closest('[data-demo-barrier-opt]');
      if (barrierOpt) {
        selectBarrierOption(Number(barrierOpt.getAttribute('data-demo-barrier-opt')));
        return;
      }

      const sceneOpt = e.target.closest('[data-demo-scene-opt]');
      if (sceneOpt) {
        demoState.scenarioChoice = sceneOpt.getAttribute('data-demo-scene-opt');
        renderDemo();
        return;
      }

      const actionBtn = e.target.closest('[data-demo-action]');
      if (actionBtn) {
        const action = actionBtn.getAttribute('data-demo-action');
        if (action === 'auto-slash') {
          startAutoSlash();
        } else if (action === 'next-word') {
          nextDemoWord();
        } else if (action === 'goto-barrier') {
          clearAutoTimer();
          demoState.tab = 'barrier';
          demoState.barrierChoice = null;
          renderDemo();
        } else if (action === 'next-barrier') {
          demoState.barrierIdx = (demoState.barrierIdx + 1) % DEMO_BARRIERS.length;
          demoState.barrierChoice = null;
          renderDemo();
        } else if (action === 'goto-scenario') {
          clearAutoTimer();
          demoState.tab = 'scenario';
          renderDemo();
        } else if (action === 'reset-scenario') {
          demoState.scenarioChoice =
            demoState.scenarioChoice === 'native' ? 'chinglish' : 'native';
          renderDemo();
        } else if (action === 'open-scenarios') {
          clearAutoTimer();
          document.querySelector('.nav-btn[data-view="scenarios"]')?.click();
        }
      }
    });

    // Strictly scoped keyboard interaction: ONLY active in Lobby when focus is inside #v10-hero-demo
    demoRoot.addEventListener('keydown', (e) => {
      if (!lobbyView.classList.contains('active')) return;
      if (activeDrawer) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!demoRoot.contains(document.activeElement)) return;

      if (demoState.tab === 'forge') {
        if (/^[a-zA-Z]$/.test(e.key)) {
          e.preventDefault();
          handleDemoLetter(e.key);
        } else if (e.key === 'Backspace' && demoState.typedCount > 0 && !demoState.struck) {
          e.preventDefault();
          demoState.typedCount -= 1;
          renderDemo();
        }
      } else if (demoState.tab === 'barrier') {
        if (['1', '2', '3', '4'].includes(e.key)) {
          e.preventDefault();
          selectBarrierOption(Number(e.key) - 1);
        }
      }
    });

    renderDemo();
  }

  /* =========================================================================
   * 4. ARENA ZEN FOCUS CONTROLLER
   * ========================================================================= */
  const zenBtn = document.getElementById('btn-arena-zen');
  const exitArenaBtn = document.getElementById('btn-arena-exit');

  function syncArenaFocus() {
    if (!arenaView) return;
    const isArenaActive = arenaView.classList.contains('active');
    document.body.classList.toggle('v10-arena-focus', isArenaActive);
    if (!isArenaActive) {
      document.body.classList.remove('v10-arena-zen-ultra');
      if (zenBtn) {
        zenBtn.classList.remove('active');
        zenBtn.setAttribute('aria-pressed', 'false');
      }
    }
  }

  if (arenaView) {
    const arenaObserver = new MutationObserver(syncArenaFocus);
    arenaObserver.observe(arenaView, { attributes: true, attributeFilter: ['class'] });
    syncArenaFocus();
  }

  exitArenaBtn?.addEventListener('click', () => {
    const quitBtn = document.getElementById('btn-pause-quit');
    if (quitBtn) {
      quitBtn.click();
    } else {
      document.querySelector('.nav-btn[data-view="lobby"]')?.click();
    }
  });

  zenBtn?.addEventListener('click', () => {
    const isUltra = document.body.classList.toggle('v10-arena-zen-ultra');
    zenBtn.classList.toggle('active', isUltra);
    zenBtn.setAttribute('aria-pressed', isUltra ? 'true' : 'false');
    const spellInput = document.getElementById('spell-input');
    if (spellInput && window.innerWidth > 900) {
      spellInput.focus();
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initV10Shell, { once: true });
} else {
  initV10Shell();
}
