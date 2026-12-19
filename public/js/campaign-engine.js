/**
 * LexiBlade V7 — Campaign World Map & Multi-Volume Stage Progression State Engine
 * 6 Major Textbooks × 34 Volume Sectors (6 Curated + 28 Official) × 2,201 Stages (21,995 Words)
 * Pure native ES Module · Zero external dependencies · Graceful memory fallback in Node
 */

export const CAMPAIGN_STORAGE_KEY = 'lexiblade_campaign_v1';

const STAGES_PER_CHAPTER = 8;

const CURATED_VOLUME_ID = 'curated';
const CURATED_VOLUME_NAME = '精编核心星域';
const CURATED_VOLUME_BADGE = '⭐ 精编核心';
const CURATED_VOLUME_TOPIC = '精选核心词汇与经典 Boss 试炼';
const CURATED_VOLUME_EMBLEM = '⭐';

const GRADE_RANK = {
  'S+': 6,
  S: 5,
  A: 4,
  B: 3,
  C: 2,
  D: 1,
  '': 0
};

// In-memory storage fallback for non-browser / restricted environments (e.g. Node tests)
const memoryFallbackStore = new Map();

function readStorage(key) {
  try {
    if (typeof globalThis.localStorage !== 'undefined' && globalThis.localStorage) {
      const raw = globalThis.localStorage.getItem(key);
      if (!raw) return null;
      return JSON.parse(raw);
    }
  } catch (_) {
    // Fallback to memory store below
  }
  if (memoryFallbackStore.has(key)) {
    try {
      return JSON.parse(memoryFallbackStore.get(key));
    } catch (_) {
      return null;
    }
  }
  return null;
}

function writeStorage(key, value) {
  const serialized = JSON.stringify(value);
  try {
    if (typeof globalThis.localStorage !== 'undefined' && globalThis.localStorage) {
      globalThis.localStorage.setItem(key, serialized);
      return true;
    }
  } catch (_) {
    // Fallback to memory store below
  }
  memoryFallbackStore.set(key, serialized);
  return true;
}

function makeStageKey(textbookId, unitId) {
  return `${String(textbookId || '')}::${String(unitId || '')}`;
}

function makeMilestoneKey(textbookId, milestoneId) {
  return `${String(textbookId || '')}::${String(milestoneId || '')}`;
}

function normalizeWord(word) {
  return String(word || '').trim().toLowerCase();
}

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function toMasteredWordSet(masteredWords) {
  const set = new Set();
  if (!masteredWords) return set;

  if (masteredWords instanceof Set) {
    masteredWords.forEach(item => {
      const w = normalizeWord(typeof item === 'object' ? item?.word : item);
      if (w) set.add(w);
    });
    return set;
  }

  if (Array.isArray(masteredWords)) {
    masteredWords.forEach(item => {
      const w = normalizeWord(typeof item === 'object' ? item?.word : item);
      if (w) set.add(w);
    });
    return set;
  }

  if (typeof masteredWords === 'object') {
    Object.entries(masteredWords).forEach(([k, v]) => {
      if (!v) return;
      const w = normalizeWord(typeof v === 'object' && v.word ? v.word : k);
      if (w) set.add(w);
    });
  }
  return set;
}

function hashStringDeterministic(str) {
  const s = String(str || '');
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function parseOfficialUnitNumber(unitId, volumeId) {
  const prefix = `${volumeId}-u`;
  if (!unitId || !unitId.startsWith(prefix)) return null;
  const tail = unitId.slice(prefix.length);
  if (!/^\d+$/.test(tail)) return null;
  const num = Number(tail);
  return Number.isFinite(num) && num >= 1 ? num : null;
}

/**
 * 6 Major Textbook Campaign World Configurations
 * Curated core milestone star targets scale automatically by ratio:
 * - 8 stages (24★): 0.25 -> 6★, 0.60 -> 14★, 0.92 -> 22★
 * - 2 stages (6★):  0.25 -> 2★, 0.60 -> 4★,  0.92 -> 6★
 */
export const CAMPAIGN_WORLDS = {
  'pep-junior': {
    id: 'pep-junior',
    worldTitle: '青岚学园域 · 人教初中征途',
    subtitle: '从晨星初遇林一路破雾登峰，纵横人教初中全册与中考星域试炼',
    accent: '#10b981',
    accentSoft: 'rgba(16, 185, 129, 0.22)',
    emblem: '🌿',
    milestones: [
      {
        id: 'pep-junior-m1',
        title: '青岚启程徽章',
        badgeIcon: '🌱',
        desc: '初入青岚学园域，点亮初中核心词轨',
        ratio: 0.25
      },
      {
        id: 'pep-junior-m2',
        title: '绿茵破雾勋章',
        badgeIcon: '🛡️',
        desc: '跨越卷中试炼，词汇锋芒稳步成型',
        ratio: 0.6
      },
      {
        id: 'pep-junior-m3',
        title: '中考星耀剑尊',
        badgeIcon: '👑',
        desc: '制霸青岚学园域，加冕初中词魂大师',
        ratio: 0.92
      }
    ]
  },
  'pep-senior': {
    id: 'pep-senior',
    worldTitle: '星穹学院域 · 人教高中征途',
    subtitle: '纵横新课标必修与选择性必修星域，问鼎高考 3500 金榜圣殿',
    accent: '#38bdf8',
    accentSoft: 'rgba(56, 189, 248, 0.22)',
    emblem: '🌌',
    milestones: [
      {
        id: 'pep-senior-m1',
        title: '必修启明徽章',
        badgeIcon: '✨',
        desc: '筑牢高中必修词汇根基，开启星穹征途',
        ratio: 0.25
      },
      {
        id: 'pep-senior-m2',
        title: '破壁星轨勋章',
        badgeIcon: '🚀',
        desc: '穿越选必高阶星域，驾驭高考读写高频词',
        ratio: 0.6
      },
      {
        id: 'pep-senior-m3',
        title: '星穹金榜剑皇',
        badgeIcon: '🐉',
        desc: '登顶星穹金榜圣殿，成就高中词魂王者',
        ratio: 0.92
      }
    ]
  },
  cet4: {
    id: 'cet4',
    worldTitle: '鎏金试炼域 · 四级通关征途',
    subtitle: '逐关击破四级阅读、听力与大纲全量阵线，铸就高分底气',
    accent: '#f59e0b',
    accentSoft: 'rgba(245, 158, 11, 0.22)',
    emblem: '⚜️',
    milestones: [
      {
        id: 'cet4-m1',
        title: '鎏金先遣徽章',
        badgeIcon: '⚔️',
        desc: '攻克四级认知底座，初展高频词锋',
        ratio: 0.25
      },
      {
        id: 'cet4-m2',
        title: '高频破阵勋章',
        badgeIcon: '🏅',
        desc: '洞悉历年真题脉络，稳步冲刺四级高分',
        ratio: 0.6
      },
      {
        id: 'cet4-m3',
        title: '四级鎏金战神',
        badgeIcon: '🏆',
        desc: '全境制霸鎏金试炼域，问鼎四级凯旋殿',
        ratio: 0.92
      }
    ]
  },
  cet6: {
    id: 'cet6',
    worldTitle: '赤焰思辨域 · 六级考研征途',
    subtitle: '直面六级与考研真题高阶逻辑词锋，以思辨之刃斩开忘川渊薮',
    accent: '#f97316',
    accentSoft: 'rgba(249, 115, 22, 0.22)',
    emblem: '🔥',
    milestones: [
      {
        id: 'cet6-m1',
        title: '思辨星火徽章',
        badgeIcon: '🔥',
        desc: '踏入高阶逻辑殿堂，点燃词根联想星火',
        ratio: 0.25
      },
      {
        id: 'cet6-m2',
        title: '赤焰破界勋章',
        badgeIcon: '🧠',
        desc: '击碎长难学术壁垒，洞悉真题精准语义',
        ratio: 0.6
      },
      {
        id: 'cet6-m3',
        title: '赤焰真理词皇',
        badgeIcon: '👑',
        desc: '登临赤焰真理王座，加冕六级考研词皇',
        ratio: 0.92
      }
    ]
  },
  nce: {
    id: 'nce',
    worldTitle: '典藏星轨域 · 新概念进阶',
    subtitle: '淬炼新概念一至四册经典叙事与思辨名篇，打通地道语感星桥',
    accent: '#a855f7',
    accentSoft: 'rgba(168, 85, 247, 0.22)',
    emblem: '📖',
    milestones: [
      {
        id: 'nce-m1',
        title: '叙事星羽徽章',
        badgeIcon: '🪶',
        desc: '初探经典叙事名篇，唤醒地道英语语感',
        ratio: 0.25
      },
      {
        id: 'nce-m2',
        title: '文韵流光勋章',
        badgeIcon: '🔮',
        desc: '精研人物描写与转折表达，笔锋初绽',
        ratio: 0.6
      },
      {
        id: 'nce-m3',
        title: '典藏星轨宗师',
        badgeIcon: '🌟',
        desc: '圆满制霸典藏星轨域，语感浑然天成',
        ratio: 0.92
      }
    ]
  },
  ielts: {
    id: 'ielts',
    worldTitle: '学术圣殿域 · 雅托高分征途',
    subtitle: '严选雅思 7.5+ 与托福学术全量词库，直击实证论证与高分写作替换',
    accent: '#ec4899',
    accentSoft: 'rgba(236, 72, 153, 0.22)',
    emblem: '🏛️',
    milestones: [
      {
        id: 'ielts-m1',
        title: '学术探微徽章',
        badgeIcon: '🧭',
        desc: '迈入国际学术圣殿，锤炼实证精准用词',
        ratio: 0.25
      },
      {
        id: 'ielts-m2',
        title: '七点五锋芒勋章',
        badgeIcon: '💎',
        desc: '攻克读写高分替换，学术表达游刃有余',
        ratio: 0.6
      },
      {
        id: 'ielts-m3',
        title: '圣殿桂冠学者',
        badgeIcon: '🎓',
        desc: '加冕雅托圣殿桂冠，纵横国际学术殿堂',
        ratio: 0.92
      }
    ]
  }
};

/**
 * Tailored emblems for all 28 official volume sectors.
 */
const VOLUME_EMBLEM_MAP = {
  // PEP Junior (6 volumes)
  'pep-j-vol1': '🌱',
  'pep-j-vol2': '🍃',
  'pep-j-vol3': '🏕️',
  'pep-j-vol4': '🧭',
  'pep-j-vol5': '⚡',
  'pep-j-vol6': '🏆',
  // PEP Senior (6 volumes)
  'pep-s-vol1': '🌠',
  'pep-s-vol2': '🪐',
  'pep-s-vol3': '🔭',
  'pep-s-vol4': '💎',
  'pep-s-vol5': '🧬',
  'pep-s-vol6': '🐉',
  // NCE (4 volumes)
  'nce-vol1': '🪶',
  'nce-vol2': '📜',
  'nce-vol3': '🔮',
  'nce-vol4': '🌟',
  // CET-4 (4 volumes)
  'cet4-vol1': '⚔️',
  'cet4-vol2': '🛡️',
  'cet4-vol3': '🧭',
  'cet4-vol4': '👑',
  // CET-6 & Kaoyan (4 volumes)
  'cet6-vol1': '🔥',
  'cet6-vol2': '🧠',
  'cet6-vol3': '⚖️',
  'cet6-vol4': '🌋',
  // IELTS & TOEFL (4 volumes)
  'ielts-vol1': '🏛️',
  'ielts-vol2': '🔬',
  'ielts-vol3': '💎',
  'ielts-vol4': '🎓'
};

const FALLBACK_VOLUME_EMBLEMS = ['🌌', '☄️', '🧭', '⚔️', '🔮', '🏆', '🌠', '👑'];

function getVolumeEmblem(textbookId, volumeId, index = 0) {
  if (volumeId === CURATED_VOLUME_ID) return CURATED_VOLUME_EMBLEM;
  if (VOLUME_EMBLEM_MAP[volumeId]) return VOLUME_EMBLEM_MAP[volumeId];
  const world = CAMPAIGN_WORLDS[textbookId];
  if (index === 0 && world?.emblem) return world.emblem;
  return FALLBACK_VOLUME_EMBLEMS[index % FALLBACK_VOLUME_EMBLEMS.length];
}

/**
 * Epic deterministic region & boss generator pools per textbook world.
 * Coprime pool lengths (19 × 15 = 285 regions, 17 × 13 = 221 bosses) ensure
 * rich, atmospheric, non-repetitive names across up to 130 stages per volume.
 */
const WORLD_EPIC_POOLS = {
  'pep-junior': {
    regionPrefixes: [
      '青岚', '晨星', '梧桐', '翠风', '曦光', '白鹭', '银杏', '星萤', '春溪', '晴空',
      '绿野', '青瓷', '月桂', '流云', '听雨', '望舒', '碧水', '初晓', '远帆'
    ],
    regionLandmarks: [
      '林苑', '书廊', '风车谷', '灯塔港', '观星台', '石桥畔', '回声洞', '云梯坡',
      '秘境岛', '钟楼阁', '绿茵场', '栖霞坪', '知行馆', '星语亭', '翠微峰'
    ],
    bossAdj: [
      '青雾', '惰影', '浊尘', '喧嚣', '顽石', '浮光', '暗影', '寒霜', '荆棘',
      '逆风', '回声', '星尘', '青苔', '失序', '幽蓝', '铁锈', '幻镜'
    ],
    bossKinds: [
      '史莱姆', '构装哨兵', '巡林机兵', '迷音傀儡', '幻蝶领主', '书灵守卫', '齿轮卫士',
      '风语游侠', '石像守卫', '影狼骑士', '符文魔偶', '霜羽猎手', '星萤卫士'
    ],
    midBossSuffix: ['巡航统领', '先锋骑士', '破雾领主', '翠谷裁决官'],
    chapterBossSuffix: ['苍翠巨像', '学园古龙', '青岚霸主', '星耀守护王'],
    volumeBossRealm: '青岚星耀圣殿',
    normalEmojis: ['🧪', '⚙️', '🎭', '🦊', '🌿', '🦉', '🛡️', '🌪️', '🔮', '🗿', '⚡'],
    midEmojis: ['⚔️', '🦅', '🦁', '🔱', '⚡', '🛡️'],
    chapterEmojis: ['🐉', '🔥', '🌋', '🦅', '⚔️', '🗿']
  },
  'pep-senior': {
    regionPrefixes: [
      '星穹', '极光', '天枢', '敦煌', '光年', '沧溟', '银汉', '凌霄', '紫微', '玄镜',
      '启明', '瑶光', '开阳', '玉衡', '苍穹', '流霜', '辰星', '赤霞', '云端'
    ],
    regionLandmarks: [
      '星壁廊', '发射台', '智慧谷', '航海港', '观测穹顶', '引力塔', '星轨桥', '量子院',
      '折光殿', '云海栈', '穹宇台', '律动港', '明理阁', '星澜岸', '折桂峰'
    ],
    bossAdj: [
      '失衡', '重力', '磁暴', '折光', '星蚀', '虚空', '逆熵', '寒星', '雷弧',
      '幻象', '棱镜', '超导', '暗星', '霜裂', '脉冲', '极夜', '苍穹'
    ],
    bossKinds: [
      '风暴元素', '星轨骑士', '脉冲机甲', '引力守卫', '天幕哨兵', '棱镜魔导', '极光游龙',
      '星环构装', '折光影卫', '虚空行者', '雷穹巨像', '星辰仲裁', '磁暴猎手'
    ],
    midBossSuffix: ['星轨统帅', '跃迁指挥官', '天枢先锋', '极光裁决者'],
    chapterBossSuffix: ['星穹巨龙', '引力主宰', '银河霸主', '天穹仲裁王'],
    volumeBossRealm: '星穹金榜圣殿',
    normalEmojis: ['🛰️', '⚡', '🌌', '🔭', '☄️', '🛡️', '🤖', '💠', '🌀', '🛸', '⚔️'],
    midEmojis: ['🚀', '⚡', '🔱', '⚔️', '🌠', '🦅'],
    chapterEmojis: ['🐉', '🌌', '☄️', '⚡', '🔥', '👑']
  },
  nce: {
    regionPrefixes: [
      '星羽', '琥珀', '鹅卵', '维多', '流光', '银铃', '暮钟', '雾都', '诗韵', '书页',
      '墨香', '琉璃', '弦月', '风笛', '红砖', '橡木', '金羽', '云笺', '晨钟'
    ],
    regionLandmarks: [
      '叙事廊', '星轨塔', '钟表街', '石拱桥', '藏书阁', '雾港湾', '古剧院', '回廊院',
      '长明塔', '邮驿站', '灯影巷', '画廊殿', '手稿室', '吟游台', '典藏峰'
    ],
    bossAdj: [
      '悬念', '墨影', '雾钟', '转折', '诡辩', '隐喻', '遗忘', '旧纸', '钟摆',
      '回响', '霜墨', '古韵', '谜语', '幻灯', '沉吟', '星羽', '幽灯'
    ],
    bossKinds: [
      '说书幻影', '钟楼守卫', '墨羽骑士', '谜语人偶', '书魂哨兵', '雾街幽灵', '剧院傀儡',
      '星羽游侠', '文韵魔偶', '手稿守护', '长笛幻使', '典籍卫士', '诗篇守望'
    ],
    midBossSuffix: ['叙事领主', '钟楼执政官', '文韵统领', '迷雾剧作家'],
    chapterBossSuffix: ['典藏大公', '星轨典狱长', '墨魂巨兽', '雾都织梦王'],
    volumeBossRealm: '典藏星轨终殿',
    normalEmojis: ['🪶', '📜', '🕰️', '🔮', '🎭', '🕯️', '📖', '🦉', '🌙', '🗝️', '🎻'],
    midEmojis: ['🔮', '⚔️', '🦉', '📜', '✨', '🔱'],
    chapterEmojis: ['🌟', '🐉', '🔮', '👑', '🔥', '🦅']
  },
  cet4: {
    regionPrefixes: [
      '鎏金', '硅晶', '博雅', '商潮', '凯旋', '耀日', '翠穹', '生息', '金帆', '迅捷',
      '锐锋', '明珠', '星河', '赤铜', '碧玺', '云帆', '晨曦', '辉光', '磐石'
    ],
    regionLandmarks: [
      '试炼台', '金帆港', '脉冲塔', '云梯院', '议事厅', '商贸殿', '生态园', '白塔院',
      '钟鼎阁', '锐锋堡', '星港湾', '回廊殿', '演武场', '天平阁', '凯旋门'
    ],
    bossAdj: [
      '波动', '分心', '高频', '潮汐', '雷霆', '赤金', '迅影', '重甲', '迷频',
      '幻声', '歧义', '疾风', '熔炉', '锐齿', '星链', '铁壁', '流金'
    ],
    bossKinds: [
      '潮汐铁卫', '高频幽灵', '金甲骑士', '硅晶巨像', '商潮构装', '疾风哨兵', '雷霆卫士',
      '衡值仲裁', '星轨猎手', '熔炉守卫', '战矛傀儡', '试炼游侠', '破阵骑士'
    ],
    midBossSuffix: ['鎏金百夫长', '高频先锋官', '金帆舰长', '破阵统领'],
    chapterBossSuffix: ['鎏金战将', '硅晶魔神', '凯旋巨像', '耀日大元帅'],
    volumeBossRealm: '鎏金凯旋圣殿',
    normalEmojis: ['⚜️', '⛵', '⚔️', '🛡️', '⚡', '🧭', '🏛️', '⚙️', '🔥', '💎', '🦁'],
    midEmojis: ['⚔️', '🦁', '🛡️', '⚡', '🔱', '🏅'],
    chapterEmojis: ['🏆', '🐉', '🔥', '⚡', '👑', '🦁']
  },
  cet6: {
    regionPrefixes: [
      '赤焰', '悖论', '实证', '黑箱', '星衡', '纪元', '熔岩', '玄思', '思辨', '真知',
      '烈阳', '灼风', '寒铁', '暗火', '穹顶', '天秤', '渊薮', '灵智', '炽穹'
    ],
    regionLandmarks: [
      '星仪阁', '寒星塔', '逻辑堡', '法典庭', '迷宫苑', '星象馆', '交易殿', '熔火崖',
      '真理廊', '推演台', '思辨院', '观测堡', '渊薮桥', '玄律殿', '燃魂峰'
    ],
    bossAdj: [
      '歧义', '谬误', '悖论', '黑箱', '赤焰', '熵增', '深渊', '炽钢', '迷思',
      '隐蔽', '严苛', '玄冰', '灼魂', '逆理', '混沌', '裂隙', '炙热'
    ],
    bossKinds: [
      '思辨辩手', '推演构装', '逻辑巨像', '赤焰骑士', '法典哨兵', '悖论魔导', '熔岩卫士',
      '深渊仲裁', '星仪傀儡', '炽魂游侠', '寒铁守卫', '谬误猎手', '真理守望'
    ],
    midBossSuffix: ['思辨审判官', '悖论执事', '赤焰统领', '黑箱指挥官'],
    chapterBossSuffix: ['赤焰魔龙', '真理巨像', '深渊大辩手', '炽穹霸主'],
    volumeBossRealm: '赤焰真理王座',
    normalEmojis: ['🔥', '⚖️', '🔬', '🧠', '🌋', '⚔️', '🗿', '🔮', '⚡', '🛡️', '🦅'],
    midEmojis: ['🔥', '⚖️', '🧠', '⚔️', '🔱', '🦁'],
    chapterEmojis: ['🌋', '🐉', '🔥', '👑', '⚡', '👹']
  },
  ielts: {
    regionPrefixes: [
      '圣殿', '实证', '桂冠', '雅典', '博学', '星辉', '穹顶', '琉璃', '白玉', '翡翠',
      '紫罗', '天穹', '极地', '海洋', '人文', '伦理', '苍穹', '澄明', '曜石'
    ],
    regionLandmarks: [
      '穹顶院', '论文殿', '议会厅', '天文台', '典籍廊', '修道院', '研究院', '辩论场',
      '档案馆', '学者塔', '长廊庭', '星盘阁', '实验殿', '柱廊院', '桂冠堂'
    ],
    bossAdj: [
      '同义', '实证', '典范', '学术', '严谨', '修辞', '批判', '高阶', '深邃',
      '星盘', '冷峻', '曜金', '博辩', '精密', '宏大', '审慎', '冰晶'
    ],
    bossKinds: [
      '替身学者', '学术考官', '圣殿骑士', '辩论构装', '典籍仲裁', '实证魔导', '星盘守卫',
      '修辞傀儡', '柱廊哨兵', '桂冠守望', '论文巨像', '高分判官', '学术卫士'
    ],
    midBossSuffix: ['首席考官', '实证导师', '圣殿裁决官', '桂冠领主'],
    chapterBossSuffix: ['圣殿大祭司', '桂冠巨龙', '学术大宗师', '星盘主宰'],
    volumeBossRealm: '雅托桂冠圣殿',
    normalEmojis: ['🏛️', '🧭', '💎', '🔬', '📜', '⚖️', '🔮', '🦉', '✨', '🛡️', '🌐'],
    midEmojis: ['💎', '🧭', '⚔️', '🏛️', '🔱', '🦉'],
    chapterEmojis: ['🎓', '👑', '🐉', '💎', '🏛️', '🌟']
  }
};

const FALLBACK_EPIC_POOL = WORLD_EPIC_POOLS['pep-senior'];

/**
 * Curated default stage metadata for built-in U1/U2 units that may not carry
 * explicit campaign properties directly in textbooks.js.
 */
const DEFAULT_UNIT_META = {
  'pep-j-u1': {
    chapter: '第一卷 · 成长筑基',
    stageTag: '第 1 关',
    region: '晨星初遇林',
    bossName: '惰性迷雾史莱姆',
    bossTitle: '考验学习初心与专注力的入门守卫',
    bossEmoji: '🧪',
    isBossStage: false
  },
  'pep-j-u2': {
    chapter: '第一卷 · 成长筑基',
    stageTag: '第 2 关',
    region: '风车生态谷',
    bossName: '浊雾铁锈机兵',
    bossTitle: '破坏自然与发明平衡的机械哨兵',
    bossEmoji: '⚙️',
    isBossStage: false
  },
  'pep-s-u1': {
    chapter: '第一卷 · 必修奠基',
    stageTag: '第 1 关',
    region: '敦煌星壁廊',
    bossName: '遗忘迷雾守卫',
    bossTitle: '盘踞文化遗产长廊的雾影骑士',
    bossEmoji: '🏛️',
    isBossStage: false
  },
  'pep-s-u2': {
    chapter: '第一卷 · 必修奠基',
    stageTag: '第 2 关',
    region: '极光生态穹顶',
    bossName: '失衡风暴元素',
    bossTitle: '撼动自然和谐与创新阵列的风暴体',
    bossEmoji: '⚡',
    isBossStage: false
  },
  'cet4-u1': {
    chapter: '第一卷 · 认知与产业',
    stageTag: '第 1 关',
    region: '认知启明台',
    bossName: '分心迷雾幽灵',
    bossTitle: '干扰记忆提取与习惯养成的四级先锋',
    bossEmoji: '🧠',
    isBossStage: false
  },
  'cet4-u2': {
    chapter: '第一卷 · 认知与产业',
    stageTag: '第 2 关',
    region: '商潮金帆港',
    bossName: '波动潮汐铁卫',
    bossTitle: '驾驭产业浪潮与市场波动的守卫',
    bossEmoji: '⛵',
    isBossStage: false
  },
  'cet6-u1': {
    chapter: '第一卷 · 逻辑与经济',
    stageTag: '第 1 关',
    region: '悖论星仪阁',
    bossName: '歧义迷雾辩手',
    bossTitle: '以模棱两可之辞设伏的思辨守卫',
    bossEmoji: '⚖️',
    isBossStage: false
  },
  'cet6-u2': {
    chapter: '第一卷 · 逻辑与经济',
    stageTag: '第 2 关',
    region: '实证寒星塔',
    bossName: '谬误推演构装体',
    bossTitle: '检验科研严谨性与因果推理的机关体',
    bossEmoji: '🔬',
    isBossStage: false
  },
  'nce-u1': {
    chapter: '典藏卷 · 经典叙事',
    stageTag: '第 1 关',
    region: '星羽叙事廊',
    bossName: '悬念迷雾说书人',
    bossTitle: '编织古典悬念与锋芒描写的幻影',
    bossEmoji: '🪶',
    isBossStage: false
  },
  'nce-u2': {
    chapter: '典藏卷 · 经典叙事',
    stageTag: '第 2 关 · 终极Boss',
    region: '典藏星轨塔',
    bossName: '文韵星轨典狱官',
    bossTitle: '新概念典藏星域终极关底Boss',
    bossEmoji: '🌟',
    isBossStage: true
  },
  'ielts-u1': {
    chapter: '学术卷 · 实证高分',
    stageTag: '第 1 关',
    region: '实证穹顶院',
    bossName: '同义替身学者',
    bossTitle: '以学术替换与严谨实证设防的高阶考官',
    bossEmoji: '🧭',
    isBossStage: false
  },
  'ielts-u2': {
    chapter: '学术卷 · 实证高分',
    stageTag: '第 2 关 · 终极Boss',
    region: '雅托桂冠圣殿',
    bossName: '学术圣殿大考官',
    bossTitle: '雅思托福高分征途终极关底Boss',
    bossEmoji: '🎓',
    isBossStage: true
  }
};

const GENERIC_BOSS_EMOJIS = ['🛡️', '⚔️', '🔮', '🗿', '🚀', '⚡', '⚓', '👑'];

function createFallbackWorld(textbook) {
  const id = String(textbook?.id || 'custom-world');
  const name = String(textbook?.name || '词魂征途');
  return {
    id,
    worldTitle: `${name} · 词魂征途`,
    subtitle: textbook?.desc || '逐关斩破遗忘迷雾，收集全境星级勋章',
    accent: textbook?.color || '#fbbf24',
    accentSoft: 'rgba(251, 191, 36, 0.22)',
    emblem: '⚔️',
    milestones: [
      {
        id: `${id}-m1`,
        title: '初征启明徽章',
        badgeIcon: '✨',
        desc: `在${name}中迈出稳健第一步`,
        ratio: 0.25
      },
      {
        id: `${id}-m2`,
        title: '星轨破阵勋章',
        badgeIcon: '🏅',
        desc: `在${name}中斩获过半星耀战绩`,
        ratio: 0.6
      },
      {
        id: `${id}-m3`,
        title: '全境制霸词皇',
        badgeIcon: '👑',
        desc: `制霸${name}全部关卡，加冕巅峰荣耀`,
        ratio: 0.92
      }
    ]
  };
}

function resolveCuratedStageMetadata(textbook, unit, stageIndex, totalInVolume) {
  const preset = DEFAULT_UNIT_META[unit?.id] || null;
  const fallbackMidBoss = totalInVolume >= 4 && stageIndex === Math.ceil(totalInVolume / 2);
  const fallbackFinalBoss = totalInVolume >= 2 && stageIndex === totalInVolume;
  const fallbackIsBoss = fallbackMidBoss || fallbackFinalBoss;

  const isBossStage = typeof unit?.isBossStage === 'boolean'
    ? unit.isBossStage
    : (typeof preset?.isBossStage === 'boolean' ? preset.isBossStage : fallbackIsBoss);

  let bossTier = 'normal';
  if (isBossStage) {
    if (stageIndex === totalInVolume && totalInVolume >= 2) {
      bossTier = 'volume';
    } else if (stageIndex % STAGES_PER_CHAPTER === 0) {
      bossTier = 'chapter';
    } else {
      bossTier = 'mid';
    }
  }

  const chapter = (unit?.chapter && String(unit.chapter).trim())
    || preset?.chapter
    || (totalInVolume <= 2
      ? '核心卷 · 精粹试炼'
      : (stageIndex <= Math.ceil(totalInVolume / 2) ? '第一卷 · 筑基征途' : '第二卷 · 进阶决胜'));

  const stageTag = (unit?.stageTag && String(unit.stageTag).trim())
    || preset?.stageTag
    || (isBossStage
      ? (bossTier === 'volume'
        ? `第 ${stageIndex} 关 · 终极Boss`
        : (bossTier === 'chapter' ? `第 ${stageIndex} 关 · 章底Boss` : `第 ${stageIndex} 关 · 卷中Boss`))
      : `第 ${stageIndex} 关`);

  const shortUnitTitle = String(unit?.name || '')
    .replace(/^Unit\s*\d+\s*[·:：\-]?\s*/i, '')
    .replace(/^必修[一二三四]?\s*[·:：\-]?\s*/, '')
    .replace(/^选修[一二三四]?\s*[·:：\-]?\s*/, '')
    .replace(/^选必[一二三四]?\s*[·:：\-]?\s*/, '')
    .trim();

  const region = (unit?.region && String(unit.region).trim())
    || preset?.region
    || (shortUnitTitle ? `${shortUnitTitle.slice(0, 6)}要塞` : `第 ${stageIndex} 星域`);

  const bossName = (unit?.bossName && String(unit.bossName).trim())
    || preset?.bossName
    || (isBossStage
      ? (stageIndex === totalInVolume ? `${textbook?.name || '词域'}终极词皇` : `第 ${stageIndex} 关守关巨像`)
      : `星域守卫 #${stageIndex}`);

  const bossTitle = (unit?.bossTitle && String(unit.bossTitle).trim())
    || preset?.bossTitle
    || (isBossStage
      ? (stageIndex === totalInVolume ? '终极关底大Boss · 检验全书词汇锋芒' : '卷中守关Boss · 阶梯突破试炼')
      : '盘踞本单元的遗忘迷雾守卫');

  const bossEmoji = (unit?.bossEmoji && String(unit.bossEmoji).trim())
    || preset?.bossEmoji
    || (stageIndex === totalInVolume ? '👑' : GENERIC_BOSS_EMOJIS[(stageIndex - 1) % GENERIC_BOSS_EMOJIS.length]);

  return {
    chapter,
    stageTag,
    region,
    bossName,
    bossTitle,
    bossEmoji,
    isBossStage,
    bossTier
  };
}

function resolveOfficialStageMetadata(textbook, volume, unit, stageIndex, totalInVolume) {
  const chapterIndex = Math.floor((stageIndex - 1) / STAGES_PER_CHAPTER);
  const chapterNum = chapterIndex + 1;
  const volId = String(volume?.id || volume?.volumeId || 'vol');
  const volName = String(volume?.name || '官方星域');
  const volBadge = String(volume?.badge || volName);

  // Determine Boss tier gradient
  let bossTier = 'normal';
  if (stageIndex === totalInVolume && totalInVolume >= 2) {
    bossTier = 'volume';
  } else if (stageIndex % STAGES_PER_CHAPTER === 0) {
    bossTier = 'chapter';
  } else if (stageIndex % STAGES_PER_CHAPTER === 4) {
    bossTier = 'mid';
  }
  const isBossStage = bossTier !== 'normal';

  const chapter = `${volBadge} · 第 ${chapterNum} 航段`;

  let stageTag = `第 ${stageIndex} 关`;
  if (bossTier === 'volume') {
    stageTag = `第 ${stageIndex} 关 · 卷终Boss`;
  } else if (bossTier === 'chapter') {
    stageTag = `第 ${stageIndex} 关 · 章底Boss`;
  } else if (bossTier === 'mid') {
    stageTag = `第 ${stageIndex} 关 · 卷中Boss`;
  }

  const pool = WORLD_EPIC_POOLS[textbook?.id] || FALLBACK_EPIC_POOL;
  const volSeed = hashStringDeterministic(`${textbook?.id || ''}::${volId}`);
  const idx0 = stageIndex - 1;

  // Coprime stepping guarantees unique prefix + landmark pairs without consecutive repeats
  const pIdx = (volSeed + idx0 * 3 + Math.floor(idx0 / pool.regionLandmarks.length)) % pool.regionPrefixes.length;
  const lIdx = (volSeed * 5 + idx0 * 7) % pool.regionLandmarks.length;
  const aIdx = (volSeed * 3 + idx0 * 5 + chapterIndex) % pool.bossAdj.length;
  const kIdx = (volSeed * 7 + idx0 * 4) % pool.bossKinds.length;

  const prefix = pool.regionPrefixes[pIdx];
  const landmark = pool.regionLandmarks[lIdx];
  const adj = pool.bossAdj[aIdx];
  const kind = pool.bossKinds[kIdx];

  let region = `${prefix}${landmark}`;
  let bossName = `${adj}${kind}`;
  let bossTitle = `驻守「${region}」的${volBadge}词域守卫 · 第 ${stageIndex} 关`;
  let bossEmoji = pool.normalEmojis[(volSeed + idx0) % pool.normalEmojis.length];

  if (bossTier === 'mid') {
    const midSuffix = pool.midBossSuffix[(volSeed + chapterIndex) % pool.midBossSuffix.length];
    region = `${prefix}${landmark}·要塞`;
    bossName = `${adj}${midSuffix}`;
    bossTitle = `${volName} 第 ${chapterNum} 航段卷中Boss · 检验航段前半程核心词锋`;
    bossEmoji = pool.midEmojis[(volSeed + chapterIndex) % pool.midEmojis.length];
  } else if (bossTier === 'chapter') {
    const chSuffix = pool.chapterBossSuffix[(volSeed + chapterIndex) % pool.chapterBossSuffix.length];
    region = `${prefix}${landmark}·星门`;
    bossName = `${adj}${chSuffix}`;
    bossTitle = `${volName} 第 ${chapterNum} 航段章底Boss · 击破此关即跃迁至下一星航段`;
    bossEmoji = pool.chapterEmojis[(volSeed + chapterIndex) % pool.chapterEmojis.length];
  } else if (bossTier === 'volume') {
    region = `${volBadge}·${pool.volumeBossRealm}`;
    bossName = `${volBadge}终极词皇·${adj}霸主`;
    bossTitle = `${volName} 卷终大Boss · 制霸本分册全 ${totalInVolume} 关的巅峰试炼`;
    bossEmoji = '👑';
  }

  return {
    chapter,
    stageTag,
    region: (unit?.region && String(unit.region).trim()) || region,
    bossName: (unit?.bossName && String(unit.bossName).trim()) || bossName,
    bossTitle: (unit?.bossTitle && String(unit.bossTitle).trim()) || bossTitle,
    bossEmoji: (unit?.bossEmoji && String(unit.bossEmoji).trim()) || bossEmoji,
    isBossStage,
    bossTier
  };
}

function computeOfficialVolumeMilestoneTargets(volMaxStars) {
  if (volMaxStars >= 21) {
    const m1 = clamp(Math.round(volMaxStars * 0.10), 3, 12);
    const m2 = clamp(Math.round(volMaxStars * 0.38), m1 + 6, 90);
    const m3 = Math.min(volMaxStars, Math.max(m2 + 6, Math.round(volMaxStars * 0.85)));
    return [m1, m2, m3];
  }
  if (volMaxStars > 0) {
    const m1 = clamp(Math.round(volMaxStars * 0.25), 1, volMaxStars);
    const m2 = clamp(Math.round(volMaxStars * 0.60), m1, volMaxStars);
    const m3 = clamp(Math.round(volMaxStars * 0.92), m2, volMaxStars);
    return [m1, m2, m3];
  }
  return [3, 6, 9];
}

function countUnitWords(unit) {
  return Array.isArray(unit?.words) ? unit.words.length : 0;
}

/**
 * Evaluate earned stars (0..3) and pass criteria from a battle report.
 */
export function evaluateStageStars(report) {
  const safeReport = report && typeof report === 'object' ? report : {};
  const weaponsArr = Array.isArray(safeReport.weapons) ? safeReport.weapons : [];
  const rawTotal = Number.isFinite(Number(safeReport.totalWords))
    ? Math.max(0, Math.round(Number(safeReport.totalWords)))
    : weaponsArr.length;
  const totalWords = rawTotal;
  const wordsForged = Number.isFinite(Number(safeReport.wordsForged))
    ? Math.max(0, Math.round(Number(safeReport.wordsForged)))
    : weaponsArr.filter(w => (Number(w?.forgedCount) || 0) > 0).length;
  const avgMastery = Number.isFinite(Number(safeReport.avgMastery))
    ? Number(safeReport.avgMastery)
    : 0;
  const accuracy = Number.isFinite(Number(safeReport.accuracy))
    ? Number(safeReport.accuracy)
    : 0;
  const reason = String(safeReport.reason || '');
  const dictationMode = !!safeReport.dictationMode;

  const minForged1 = totalWords > 0 ? Math.min(4, totalWords) : 4;
  const minForged2 = totalWords > 0 ? Math.ceil(totalWords * 0.8) : 5;
  const minForged3 = totalWords > 0 ? totalWords : 6;

  const passed = totalWords > 0
    && wordsForged >= minForged1
    && (avgMastery >= 50 || reason === 'boss_defeated');

  const star2 = passed
    && avgMastery >= 72
    && accuracy >= 75
    && wordsForged >= minForged2;

  const star3 = passed
    && avgMastery >= 85
    && accuracy >= 86
    && wordsForged >= minForged3;

  const stars = star3 ? 3 : (star2 ? 2 : (passed ? 1 : 0));
  const dictationCleared = passed && dictationMode;

  return {
    stars,
    passed,
    dictationCleared,
    criteria: {
      star1: {
        met: passed,
        label: `锻造 ≥ ${minForged1} 词，且掌握度 ≥ 50% 或击败 Boss`,
        minWords: minForged1,
        minMastery: 50
      },
      star2: {
        met: star2,
        label: `锻造 ≥ ${minForged2} 词 · 掌握度 ≥ 72% · 准确率 ≥ 75%`,
        minWords: minForged2,
        minMastery: 72,
        minAccuracy: 75
      },
      star3: {
        met: star3,
        label: `全词锻造 (${minForged3} 词) · 掌握度 ≥ 85% · 准确率 ≥ 86%`,
        minWords: minForged3,
        minMastery: 85,
        minAccuracy: 86
      }
    }
  };
}

export class CampaignEngine {
  constructor(storageKey = CAMPAIGN_STORAGE_KEY) {
    this.storageKey = storageKey;
    this.textbooks = [];
    this.textbookMap = new Map();
    this.manifestMap = new Map();
    this.officialPacks = new Map();
    this._masteredWordSet = new Set();
    this.state = {
      version: 1,
      stages: {},
      claimedMilestones: {},
      freeExplore: false,
      updatedAt: null
    };
    this._loaded = false;
  }

  _normalizeStageRecord(raw, textbookId, unitId) {
    const stars = Math.min(3, Math.max(0, Math.round(Number(raw?.stars) || 0)));
    return {
      textbookId: String(raw?.textbookId || textbookId || ''),
      unitId: String(raw?.unitId || unitId || ''),
      stars,
      bestScore: Math.max(0, Math.round(Number(raw?.bestScore) || 0)),
      bestGrade: typeof raw?.bestGrade === 'string' ? raw.bestGrade : '',
      bestMastery: Math.min(100, Math.max(0, Math.round(Number(raw?.bestMastery) || 0))),
      bestAccuracy: Math.min(100, Math.max(0, Math.round(Number(raw?.bestAccuracy) || 0))),
      attempts: Math.max(0, Math.round(Number(raw?.attempts) || 0)),
      dictationCleared: !!raw?.dictationCleared,
      clearedAt: Number.isFinite(Number(raw?.clearedAt)) ? Number(raw.clearedAt) : null,
      migrated: !!raw?.migrated
    };
  }

  load() {
    const saved = readStorage(this.storageKey);
    const nextState = {
      version: 1,
      stages: {},
      claimedMilestones: {},
      freeExplore: false,
      updatedAt: null
    };

    if (saved && typeof saved === 'object') {
      if (saved.stages && typeof saved.stages === 'object') {
        Object.entries(saved.stages).forEach(([key, rec]) => {
          if (!rec || typeof rec !== 'object') return;
          const [tbFromKey, uFromKey] = key.split('::');
          const tbId = rec.textbookId || tbFromKey || '';
          const uId = rec.unitId || uFromKey || '';
          if (!tbId || !uId) return;
          nextState.stages[makeStageKey(tbId, uId)] = this._normalizeStageRecord(rec, tbId, uId);
        });
      }

      if (saved.claimedMilestones && typeof saved.claimedMilestones === 'object') {
        Object.entries(saved.claimedMilestones).forEach(([key, item]) => {
          if (!item || typeof item !== 'object') return;
          nextState.claimedMilestones[key] = { ...item };
        });
      }

      nextState.freeExplore = !!saved.freeExplore;
      nextState.updatedAt = Number.isFinite(Number(saved.updatedAt)) ? Number(saved.updatedAt) : null;
    }

    this.state = nextState;
    this._loaded = true;
    return this.state;
  }

  save() {
    this.state.updatedAt = Date.now();
    return writeStorage(this.storageKey, this.state);
  }

  reloadFromStorage() {
    try {
      return this.load();
    } catch {
      return this.state;
    }
  }

  /**
   * Migrate mastered words into unrecorded stages (never overwriting played records or higher stars).
   */
  _migrateUnitsForTextbook(textbookId, units) {
    if (!this._masteredWordSet || this._masteredWordSet.size === 0) return 0;
    if (!Array.isArray(units) || units.length === 0) return 0;

    const now = Date.now();
    let migratedCount = 0;

    for (let u = 0; u < units.length; u++) {
      const unit = units[u];
      if (!unit || !unit.id) continue;
      const words = Array.isArray(unit.words) ? unit.words : [];
      if (words.length === 0) continue;

      let matched = 0;
      for (let i = 0; i < words.length; i++) {
        const item = words[i];
        const w = normalizeWord(typeof item === 'object' ? item?.word : item);
        if (w && this._masteredWordSet.has(w)) matched += 1;
      }

      if (matched < 5) continue;

      const migratedStars = matched >= 8 ? 3 : (matched >= 6 ? 2 : 1);
      const key = makeStageKey(textbookId, unit.id);
      const existing = this.state.stages[key];

      if (!existing) {
        this.state.stages[key] = {
          textbookId,
          unitId: unit.id,
          stars: migratedStars,
          bestScore: 0,
          bestGrade: migratedStars === 3 ? 'S' : (migratedStars === 2 ? 'A' : 'B'),
          bestMastery: migratedStars === 3 ? 90 : (migratedStars === 2 ? 78 : 62),
          bestAccuracy: migratedStars === 3 ? 90 : (migratedStars === 2 ? 80 : 72),
          attempts: 0,
          dictationCleared: false,
          clearedAt: now,
          migrated: true
        };
        migratedCount += 1;
      } else if (existing.migrated && migratedStars > existing.stars) {
        existing.stars = migratedStars;
        existing.bestGrade = migratedStars === 3 ? 'S' : 'A';
        existing.bestMastery = Math.max(existing.bestMastery, migratedStars === 3 ? 90 : 78);
        existing.bestAccuracy = Math.max(existing.bestAccuracy, migratedStars === 3 ? 90 : 80);
        migratedCount += 1;
      }
    }

    return migratedCount;
  }

  /**
   * Initialize the campaign engine with registered textbooks and optional legacy masteredWords.
   * Preserves any already-registered manifest or official packs for idempotent startup.
   */
  init({ textbooks = [], masteredWords = null } = {}) {
    this.load();

    this.textbooks = Array.isArray(textbooks) ? textbooks.filter(tb => tb && tb.id) : [];
    this.textbookMap = new Map();
    this.textbooks.forEach(tb => {
      this.textbookMap.set(tb.id, tb);
    });

    this._masteredWordSet = toMasteredWordSet(masteredWords);
    let migratedCount = 0;

    if (this._masteredWordSet.size > 0) {
      this.textbooks.forEach(tb => {
        const units = Array.isArray(tb.units) ? tb.units : [];
        migratedCount += this._migrateUnitsForTextbook(tb.id, units);

        const existingPack = this.officialPacks.get(tb.id);
        if (existingPack && Array.isArray(existingPack.units)) {
          migratedCount += this._migrateUnitsForTextbook(tb.id, existingPack.units);
        }
      });

      if (migratedCount > 0) {
        this.save();
      }
    }

    return {
      textbooksCount: this.textbooks.length,
      migratedCount,
      global: this.getGlobalProgress()
    };
  }

  /**
   * Register the lightweight official vocabulary manifest (`data/vocab/manifest.json`).
   * Zero-blocking & idempotent: enables instant display of all 34 volume sectors & 2,201 stages.
   */
  registerManifest(manifest) {
    if (!manifest || !Array.isArray(manifest.textbooks)) {
      return { textbooksCount: this.manifestMap.size, totalExtraUnits: 0, totalExtraWords: 0 };
    }

    let totalExtraUnits = 0;
    let totalExtraWords = 0;

    manifest.textbooks.forEach(entry => {
      if (!entry || !entry.id) return;
      const tbId = String(entry.id).trim();
      if (!tbId) return;

      const rawVolumes = Array.isArray(entry.volumes) ? entry.volumes : [];
      const volumes = rawVolumes
        .filter(v => v && v.id)
        .map((v, idx) => ({
          id: String(v.id),
          name: String(v.name || `第 ${idx + 1} 卷`),
          badge: String(v.badge || v.name || `第 ${idx + 1} 卷`),
          topic: String(v.topic || '官方大纲核心词汇'),
          wordCount: Math.max(0, Math.round(Number(v.wordCount) || 0)),
          unitCount: Math.max(0, Math.round(Number(v.unitCount) || 0))
        }));

      const sumUnits = volumes.reduce((acc, v) => acc + v.unitCount, 0);
      const sumWords = volumes.reduce((acc, v) => acc + v.wordCount, 0);
      const extraUnits = Number.isFinite(Number(entry.extraUnits))
        ? Math.max(0, Math.round(Number(entry.extraUnits)))
        : sumUnits;
      const extraWords = Number.isFinite(Number(entry.extraWords))
        ? Math.max(0, Math.round(Number(entry.extraWords)))
        : sumWords;

      this.manifestMap.set(tbId, {
        id: tbId,
        officialTarget: String(entry.officialTarget || '').trim(),
        extraWords,
        extraUnits,
        volumes
      });

      totalExtraUnits += extraUnits;
      totalExtraWords += extraWords;
    });

    return {
      textbooksCount: this.manifestMap.size,
      totalExtraUnits,
      totalExtraWords
    };
  }

  /**
   * Register a lazily-loaded official vocabulary pack for a textbook.
   * Idempotent: safely re-indexes volumes/units and runs lightweight mastered-word migration.
   */
  registerOfficialPack(textbookId, pack) {
    const tbId = String(textbookId || pack?.id || '').trim();
    if (!tbId || !pack || typeof pack !== 'object') {
      return { textbookId: tbId, addedUnits: 0, volumesCount: 0 };
    }

    if (!this._loaded) {
      this.load();
    }

    const rawVolumes = Array.isArray(pack.volumes) ? pack.volumes : [];
    const flatUnitsInput = Array.isArray(pack.units) ? pack.units : [];

    // Group flat units by volumeId in case volumes don't embed `units` directly
    const flatByVol = new Map();
    flatUnitsInput.forEach(u => {
      if (!u || !u.id) return;
      const vId = String(u.volumeId || '');
      if (!vId) return;
      if (!flatByVol.has(vId)) flatByVol.set(vId, []);
      flatByVol.get(vId).push(u);
    });

    const normalizedVolumes = [];
    const volumeMap = new Map();
    const allUnits = [];
    const unitMap = new Map();

    let totalExtraWords = 0;

    rawVolumes.forEach((vol, vIdx) => {
      if (!vol || !vol.id) return;
      const volId = String(vol.id);
      const volName = String(vol.name || `第 ${vIdx + 1} 卷`);
      const volBadge = String(vol.badge || volName);
      const volTopic = String(vol.topic || '官方大纲核心词汇');
      const sourceUnits = Array.isArray(vol.units) && vol.units.length > 0
        ? vol.units
        : (flatByVol.get(volId) || []);

      const volUnits = [];
      let volWordSum = 0;

      sourceUnits.forEach((u, uIdx) => {
        if (!u || !u.id) return;
        const unitWords = Array.isArray(u.words) ? u.words : [];
        volWordSum += unitWords.length;

        const unitRef = u;
        if (!unitRef.volumeId) unitRef.volumeId = volId;
        if (!unitRef.volumeName) unitRef.volumeName = volName;
        if (!unitRef.volumeBadge) unitRef.volumeBadge = volBadge;
        if (typeof unitRef.isOfficialExtra !== 'boolean') unitRef.isOfficialExtra = true;

        volUnits.push(unitRef);
        allUnits.push(unitRef);
        unitMap.set(unitRef.id, {
          unit: unitRef,
          volumeId: volId,
          indexInVolume: uIdx
        });
      });

      const wordCount = Number.isFinite(Number(vol.wordCount)) && Number(vol.wordCount) > 0
        ? Math.round(Number(vol.wordCount))
        : volWordSum;
      const unitCount = volUnits.length > 0
        ? volUnits.length
        : Math.max(0, Math.round(Number(vol.unitCount) || 0));

      totalExtraWords += wordCount;

      const normVol = {
        id: volId,
        name: volName,
        badge: volBadge,
        topic: volTopic,
        wordCount,
        unitCount,
        units: volUnits
      };
      normalizedVolumes.push(normVol);
      volumeMap.set(volId, normVol);
    });

    const normalizedPack = {
      id: tbId,
      officialTarget: String(pack.officialTarget || '').trim(),
      totalExtraWords: Number.isFinite(Number(pack.totalExtraWords)) && Number(pack.totalExtraWords) > 0
        ? Math.round(Number(pack.totalExtraWords))
        : totalExtraWords,
      totalExtraUnits: allUnits.length > 0
        ? allUnits.length
        : Math.max(0, Math.round(Number(pack.totalExtraUnits) || 0)),
      volumes: normalizedVolumes,
      volumeMap,
      units: allUnits,
      unitMap
    };

    this.officialPacks.set(tbId, normalizedPack);

    // Seamless migration for previously mastered words on newly loaded official stages
    const migratedCount = this._migrateUnitsForTextbook(tbId, allUnits);
    if (migratedCount > 0) {
      this.save();
    }

    return {
      textbookId: tbId,
      addedUnits: allUnits.length,
      volumesCount: normalizedVolumes.length
    };
  }

  /**
   * Check whether a textbook's official pack is loaded (or has no extraUnits in manifest).
   */
  isPackLoaded(textbookId) {
    const tbId = String(textbookId || '').trim();
    if (!tbId) return false;
    if (this.officialPacks.has(tbId)) return true;
    const mf = this.manifestMap.get(tbId);
    if (mf) {
      return (Number(mf.extraUnits) || 0) <= 0 && (!Array.isArray(mf.volumes) || mf.volumes.length === 0);
    }
    // If manifest is registered and this textbook is not listed in it, it has no official extra units
    if (this.manifestMap.size > 0 && this.textbookMap.has(tbId)) {
      return true;
    }
    return false;
  }

  isFreeExplore() {
    return !!this.state.freeExplore;
  }

  setFreeExplore(enabled) {
    this.state.freeExplore = !!enabled;
    this.save();
    return this.state.freeExplore;
  }

  _getWorldConfig(textbook) {
    return CAMPAIGN_WORLDS[textbook.id] || createFallbackWorld(textbook);
  }

  /**
   * Collect all saved stage records belonging to `textbookId` in a single pass.
   */
  _getStageRecordsForTextbook(textbookId) {
    const records = [];
    const prefix = `${textbookId}::`;
    const stagesObj = this.state.stages;
    for (const key in stagesObj) {
      if (!Object.prototype.hasOwnProperty.call(stagesObj, key)) continue;
      if (!key.startsWith(prefix)) continue;
      const rec = stagesObj[key];
      if (rec && rec.textbookId === textbookId) {
        records.push(rec);
      }
    }
    return records;
  }

  /**
   * Get raw volume descriptor entries (curated + official from pack or manifest) for a textbook.
   */
  _getRawVolumeSpecs(textbook) {
    const curatedUnits = Array.isArray(textbook.units) ? textbook.units : [];
    const curatedWords = curatedUnits.reduce((sum, u) => sum + countUnitWords(u), 0);

    const specs = [
      {
        id: CURATED_VOLUME_ID,
        name: CURATED_VOLUME_NAME,
        badge: CURATED_VOLUME_BADGE,
        topic: CURATED_VOLUME_TOPIC,
        emblem: CURATED_VOLUME_EMBLEM,
        isCurated: true,
        loaded: true,
        totalStages: curatedUnits.length,
        totalWords: curatedWords,
        units: curatedUnits,
        globalOffset: 0
      }
    ];

    const pack = this.officialPacks.get(textbook.id);
    const mf = this.manifestMap.get(textbook.id);
    const officialSource = pack ? pack.volumes : (mf ? mf.volumes : []);
    const isLoaded = !!pack;

    let runningOffset = curatedUnits.length;

    officialSource.forEach((vol, idx) => {
      const units = isLoaded && Array.isArray(vol.units) ? vol.units : null;
      const totalStages = units ? units.length : Math.max(0, Math.round(Number(vol.unitCount) || 0));
      const totalWords = Number.isFinite(Number(vol.wordCount)) && Number(vol.wordCount) > 0
        ? Math.round(Number(vol.wordCount))
        : (units ? units.reduce((s, u) => s + countUnitWords(u), 0) : 0);

      specs.push({
        id: vol.id,
        name: vol.name,
        badge: vol.badge || vol.name,
        topic: vol.topic || '官方大纲核心词汇',
        emblem: getVolumeEmblem(textbook.id, vol.id, idx),
        isCurated: false,
        loaded: isLoaded,
        totalStages,
        totalWords,
        units,
        globalOffset: runningOffset
      });

      runningOffset += totalStages;
    });

    return {
      specs,
      worldTotalStages: runningOffset
    };
  }

  /**
   * Build the 3 milestone chest objects for a single volume (curated or official).
   */
  _buildVolumeMilestones(textbook, worldConfig, volumeMeta, earnedStars, maxStars) {
    const volumeId = volumeMeta.volumeId || volumeMeta.id || CURATED_VOLUME_ID;
    const volumeName = volumeMeta.name || CURATED_VOLUME_NAME;
    const volumeBadge = volumeMeta.badge || volumeName;

    if (volumeId === CURATED_VOLUME_ID) {
      const rawList = Array.isArray(worldConfig.milestones) ? worldConfig.milestones : [];
      let prevTarget = 0;

      return rawList.map((m, idx) => {
        let targetStars = maxStars > 0
          ? Math.max(1, Math.round(maxStars * (Number(m.ratio) || ((idx + 1) * 0.3))))
          : (idx + 1) * 2;
        if (maxStars > 0) {
          const minStep = maxStars >= rawList.length ? 1 : 0;
          targetStars = Math.min(maxStars, Math.max(prevTarget + minStep, targetStars));
        }
        prevTarget = targetStars;

        const claimKey = makeMilestoneKey(textbook.id, m.id);
        const claimedRecord = this.state.claimedMilestones[claimKey] || null;
        const unlocked = maxStars > 0 && earnedStars >= targetStars;
        const claimed = !!claimedRecord;

        return {
          ...m,
          textbookId: textbook.id,
          volumeId: CURATED_VOLUME_ID,
          volumeName: CURATED_VOLUME_NAME,
          volumeBadge: CURATED_VOLUME_BADGE,
          targetStars,
          unlocked,
          claimed,
          claimable: unlocked && !claimed,
          claimedAt: claimedRecord?.claimedAt || null
        };
      });
    }

    // Official volume: 3 dedicated milestone chests (${volId}-m1/m2/m3)
    const [m1, m2, m3] = computeOfficialVolumeMilestoneTargets(maxStars);
    const defs = [
      {
        id: `${volumeId}-m1`,
        title: `${volumeBadge} · 启航徽章`,
        badgeIcon: '🚀',
        desc: `在「${volumeName}」星域累计斩获 ${m1}★，点燃分册征途星火`,
        targetStars: m1
      },
      {
        id: `${volumeId}-m2`,
        title: `${volumeBadge} · 破阵勋章`,
        badgeIcon: '🏅',
        desc: `在「${volumeName}」星域累计斩获 ${m2}★，横扫分册主力防线`,
        targetStars: m2
      },
      {
        id: `${volumeId}-m3`,
        title: `${volumeBadge} · 星域宗师`,
        badgeIcon: '👑',
        desc: `在「${volumeName}」星域累计斩获 ${m3}★，加冕本分册词魂宗师`,
        targetStars: m3
      }
    ];

    return defs.map(def => {
      const claimKey = makeMilestoneKey(textbook.id, def.id);
      const claimedRecord = this.state.claimedMilestones[claimKey] || null;
      const unlocked = maxStars > 0 && earnedStars >= def.targetStars;
      const claimed = !!claimedRecord;

      return {
        ...def,
        textbookId: textbook.id,
        volumeId,
        volumeName,
        volumeBadge,
        unlocked,
        claimed,
        claimable: unlocked && !claimed,
        claimedAt: claimedRecord?.claimedAt || null
      };
    });
  }

  /**
   * Compute earnedStars & clearedCount for a volume spec, even when its pack is NOT loaded yet.
   */
  _computeVolumeProgress(textbookId, spec, textbookRecords) {
    let earnedStars = 0;
    let clearedCount = 0;

    if (spec.loaded && Array.isArray(spec.units)) {
      for (let i = 0; i < spec.units.length; i++) {
        const u = spec.units[i];
        const rec = this.state.stages[makeStageKey(textbookId, u.id)];
        if (rec && rec.stars > 0) {
          earnedStars += rec.stars;
          clearedCount += 1;
        }
      }
    } else if (!spec.isCurated) {
      const prefix = `${spec.id}-u`;
      for (let i = 0; i < textbookRecords.length; i++) {
        const rec = textbookRecords[i];
        if (!rec || rec.stars <= 0) continue;
        if (rec.unitId && rec.unitId.startsWith(prefix)) {
          const uNum = parseOfficialUnitNumber(rec.unitId, spec.id);
          if (uNum !== null && (spec.totalStages === 0 || uNum <= spec.totalStages)) {
            earnedStars += rec.stars;
            clearedCount += 1;
          }
        }
      }
    }

    return { earnedStars, clearedCount };
  }

  /**
   * Return all volume sectors for a textbook: [Curated Core, ...Official Volumes].
   * Works instantaneously with manifest metadata even before JSON packs are fetched,
   * while accurately scanning persisted stage records in `this.state.stages`.
   */
  getVolumeList(textbookId) {
    const tb = this.textbookMap.get(textbookId);
    if (!tb) return [];

    const world = this._getWorldConfig(tb);
    const { specs } = this._getRawVolumeSpecs(tb);
    const hasUnloaded = specs.some(s => !s.loaded);
    const textbookRecords = hasUnloaded ? this._getStageRecordsForTextbook(tb.id) : [];

    return specs.map(spec => {
      const { earnedStars, clearedCount } = this._computeVolumeProgress(tb.id, spec, textbookRecords);
      const maxStars = spec.totalStages * 3;
      const pct = maxStars > 0 ? (earnedStars > 0 ? Math.max(1, Math.min(100, Math.round((earnedStars / maxStars) * 100))) : 0) : 0;
      const milestones = this._buildVolumeMilestones(tb, world, spec, earnedStars, maxStars);
      const claimableCount = milestones.filter(m => m.claimable).length;

      return {
        id: spec.id,
        volumeId: spec.id,
        textbookId: tb.id,
        name: spec.name,
        badge: spec.badge,
        topic: spec.topic,
        emblem: spec.emblem,
        isCurated: spec.isCurated,
        loaded: spec.loaded,
        totalStages: spec.totalStages,
        totalWords: spec.totalWords,
        clearedCount,
        earnedStars,
        maxStars,
        pct,
        hasClaimableChest: claimableCount > 0,
        claimableCount
      };
    });
  }

  /**
   * Build full stage objects for a single loaded volume with independent per-volume unlock chain.
   */
  _buildVolumeStages(textbook, spec, worldTotalStages) {
    if (!spec || !spec.loaded || !Array.isArray(spec.units)) return [];

    const units = spec.units;
    const totalInVolume = units.length;
    const totalInWorld = Math.max(worldTotalStages || 0, spec.globalOffset + totalInVolume);
    const freeAccess = this.isFreeExplore();
    const result = [];

    let prevCleared = true;
    for (let i = 0; i < totalInVolume; i++) {
      const unit = units[i];
      const stageIndex = i + 1;
      const globalStageIndex = spec.globalOffset + stageIndex;
      const chapterIndex = Math.floor(i / STAGES_PER_CHAPTER);
      const chapterNum = chapterIndex + 1;
      const key = makeStageKey(textbook.id, unit.id);
      const rec = this.state.stages[key] || null;
      const stars = rec ? rec.stars : 0;
      const isCleared = stars >= 1;
      const unlocked = stageIndex === 1 || prevCleared || isCleared;
      const status = isCleared ? 'cleared' : (unlocked ? 'current' : 'locked');

      const meta = spec.isCurated
        ? resolveCuratedStageMetadata(textbook, unit, stageIndex, totalInVolume)
        : resolveOfficialStageMetadata(textbook, spec, unit, stageIndex, totalInVolume);

      result.push({
        textbookId: textbook.id,
        unitId: unit.id,
        volumeId: spec.id,
        volumeName: spec.name,
        volumeBadge: spec.badge,
        stageIndex,
        totalInVolume,
        globalStageIndex,
        totalInWorld,
        chapterIndex,
        chapterNum,
        status,
        unlocked,
        freeAccess,
        playable: unlocked || freeAccess,
        stars,
        bestScore: rec?.bestScore || 0,
        bestGrade: rec?.bestGrade || '',
        bestMastery: rec?.bestMastery || 0,
        bestAccuracy: rec?.bestAccuracy || 0,
        attempts: rec?.attempts || 0,
        dictationCleared: !!rec?.dictationCleared,
        clearedAt: rec?.clearedAt || null,
        chapter: meta.chapter,
        stageTag: meta.stageTag,
        region: meta.region,
        bossName: meta.bossName,
        bossTitle: meta.bossTitle,
        bossEmoji: meta.bossEmoji,
        isBossStage: meta.isBossStage,
        bossTier: meta.bossTier,
        unit
      });

      prevCleared = isCleared;
    }

    return result;
  }

  /**
   * Build 8-stage chapter descriptors for either a loaded or unloaded volume.
   */
  _buildVolumeChapters(textbookId, spec, stages, textbookRecords) {
    const totalStages = spec.loaded ? stages.length : spec.totalStages;
    if (totalStages <= 0) return [];

    const totalChapters = Math.ceil(totalStages / STAGES_PER_CHAPTER);
    const chapters = [];

    if (spec.loaded) {
      for (let c = 0; c < totalChapters; c++) {
        const startIdx = c * STAGES_PER_CHAPTER;
        const slice = stages.slice(startIdx, startIdx + STAGES_PER_CHAPTER);
        const startStage = startIdx + 1;
        const endStage = startIdx + slice.length;
        const clearedCount = slice.filter(s => s.stars >= 1).length;
        const earnedStars = slice.reduce((sum, s) => sum + s.stars, 0);
        const maxStars = slice.length * 3;
        const hasCurrent = slice.some(s => s.status === 'current');
        const isCleared = slice.length > 0 && clearedCount === slice.length;

        chapters.push({
          index: c,
          num: c + 1,
          label: `第 ${c + 1} 航段`,
          rangeLabel: startStage === endStage ? `${startStage}` : `${startStage}–${endStage}`,
          startStage,
          endStage,
          stagesCount: slice.length,
          clearedCount,
          earnedStars,
          maxStars,
          hasCurrent,
          isCleared
        });
      }
      return chapters;
    }

    // Unloaded volume: accurately bucket persisted stage stars into chapters
    const stageStarsByNum = new Map();
    const prefix = `${spec.id}-u`;
    for (let i = 0; i < textbookRecords.length; i++) {
      const rec = textbookRecords[i];
      if (!rec || rec.stars <= 0) continue;
      if (rec.unitId && rec.unitId.startsWith(prefix)) {
        const uNum = parseOfficialUnitNumber(rec.unitId, spec.id);
        if (uNum !== null && uNum <= totalStages) {
          stageStarsByNum.set(uNum, rec.stars);
        }
      }
    }

    // Determine frontier stage number (first uncleared stage whose predecessor is cleared or stage 1)
    let frontierStageNum = 1;
    for (let s = 1; s <= totalStages; s++) {
      if ((stageStarsByNum.get(s) || 0) < 1) {
        frontierStageNum = s;
        break;
      }
      if (s === totalStages) {
        frontierStageNum = -1;
      }
    }

    for (let c = 0; c < totalChapters; c++) {
      const startStage = c * STAGES_PER_CHAPTER + 1;
      const endStage = Math.min(totalStages, (c + 1) * STAGES_PER_CHAPTER);
      const stagesCount = endStage - startStage + 1;
      let clearedCount = 0;
      let earnedStars = 0;

      for (let s = startStage; s <= endStage; s++) {
        const st = stageStarsByNum.get(s) || 0;
        if (st >= 1) {
          clearedCount += 1;
          earnedStars += st;
        }
      }

      chapters.push({
        index: c,
        num: c + 1,
        label: `第 ${c + 1} 航段`,
        rangeLabel: startStage === endStage ? `${startStage}` : `${startStage}–${endStage}`,
        startStage,
        endStage,
        stagesCount,
        clearedCount,
        earnedStars,
        maxStars: stagesCount * 3,
        hasCurrent: frontierStageNum >= startStage && frontierStageNum <= endStage,
        isCleared: stagesCount > 0 && clearedCount === stagesCount
      });
    }

    return chapters;
  }

  _pickRecommendedFromStages(stages) {
    if (!Array.isArray(stages) || stages.length === 0) return null;
    // 1. First un-cleared unlocked stage ('current'), else first un-cleared stage
    const currentStage = stages.find(s => s.status === 'current');
    if (currentStage) return currentStage;
    const firstUncleared = stages.find(s => s.stars < 1);
    if (firstUncleared) return firstUncleared;
    // 2. All cleared -> first stage below 3 stars
    const imperfectStage = stages.find(s => s.stars < 3);
    if (imperfectStage) return imperfectStage;
    // 3. All 3-starred -> final boss stage
    return stages[stages.length - 1];
  }

  /**
   * Look up a single stage across curated and loaded official volumes in O(volumeSize).
   */
  getStage(textbookId, unitId) {
    const tb = this.textbookMap.get(textbookId);
    if (!tb || !unitId) return null;

    const targetUnitId = String(unitId);
    const { specs, worldTotalStages } = this._getRawVolumeSpecs(tb);

    // Check curated units first
    const curatedSpec = specs[0];
    if (curatedSpec && Array.isArray(curatedSpec.units)) {
      if (curatedSpec.units.some(u => u && u.id === targetUnitId)) {
        const stages = this._buildVolumeStages(tb, curatedSpec, worldTotalStages);
        return stages.find(s => s.unitId === targetUnitId) || null;
      }
    }

    // Fast O(1) lookup via official pack index
    const pack = this.officialPacks.get(tb.id);
    if (pack && pack.unitMap.has(targetUnitId)) {
      const entry = pack.unitMap.get(targetUnitId);
      const volSpec = specs.find(s => s.id === entry.volumeId);
      if (volSpec) {
        const stages = this._buildVolumeStages(tb, volSpec, worldTotalStages);
        return stages.find(s => s.unitId === targetUnitId) || null;
      }
    }

    return null;
  }

  /**
   * Get detailed overview for a specific volume sector (curated or any official volume).
   */
  getVolumeOverview(textbookId, volumeId = CURATED_VOLUME_ID) {
    const tb = this.textbookMap.get(textbookId) || this.textbooks[0];
    if (!tb) return null;

    const world = this._getWorldConfig(tb);
    const { specs, worldTotalStages } = this._getRawVolumeSpecs(tb);
    const hasUnloaded = specs.some(s => !s.loaded);
    const textbookRecords = hasUnloaded ? this._getStageRecordsForTextbook(tb.id) : [];

    // Build all volume summaries + world totals in one pass
    let worldStages = 0;
    let worldWords = 0;
    let worldCleared = 0;
    let worldEarned = 0;
    let worldMax = 0;

    const volumes = specs.map(spec => {
      const { earnedStars, clearedCount } = this._computeVolumeProgress(tb.id, spec, textbookRecords);
      const maxStars = spec.totalStages * 3;
      const pct = maxStars > 0 ? (earnedStars > 0 ? Math.max(1, Math.min(100, Math.round((earnedStars / maxStars) * 100))) : 0) : 0;
      const ms = this._buildVolumeMilestones(tb, world, spec, earnedStars, maxStars);
      const claimableCount = ms.filter(m => m.claimable).length;

      worldStages += spec.totalStages;
      worldWords += spec.totalWords;
      worldCleared += clearedCount;
      worldEarned += earnedStars;
      worldMax += maxStars;

      return {
        id: spec.id,
        volumeId: spec.id,
        textbookId: tb.id,
        name: spec.name,
        badge: spec.badge,
        topic: spec.topic,
        emblem: spec.emblem,
        isCurated: spec.isCurated,
        loaded: spec.loaded,
        totalStages: spec.totalStages,
        totalWords: spec.totalWords,
        clearedCount,
        earnedStars,
        maxStars,
        pct,
        hasClaimableChest: claimableCount > 0,
        claimableCount
      };
    });

    const reqVolId = String(volumeId || CURATED_VOLUME_ID);
    let targetIdx = volumes.findIndex(v => v.volumeId === reqVolId);
    if (targetIdx < 0) targetIdx = 0;

    const volume = volumes[targetIdx];
    const targetSpec = specs[targetIdx];
    const stages = targetSpec.loaded
      ? this._buildVolumeStages(tb, targetSpec, worldTotalStages)
      : [];
    const chapters = this._buildVolumeChapters(tb.id, targetSpec, stages, textbookRecords);
    const milestones = this._buildVolumeMilestones(tb, world, volume, volume.earnedStars, volume.maxStars);
    const hasClaimableChest = milestones.some(m => m.claimable);
    const nextStage = targetSpec.loaded ? this._pickRecommendedFromStages(stages) : null;

    const worldTotals = {
      totalStages: worldStages,
      totalWords: worldWords,
      clearedCount: worldCleared,
      earnedStars: worldEarned,
      maxStars: worldMax,
      pct: worldMax > 0 ? Math.min(100, Math.round((worldEarned / worldMax) * 100)) : 0
    };

    return {
      textbook: tb,
      world,
      volumeId: volume.volumeId,
      volume,
      volumes,
      loaded: volume.loaded,
      stages,
      stagesPerChapter: STAGES_PER_CHAPTER,
      totalChapters: chapters.length,
      chapters,
      earnedStars: volume.earnedStars,
      maxStars: volume.maxStars,
      clearedCount: volume.clearedCount,
      totalStages: volume.totalStages,
      totalWords: volume.totalWords,
      pct: volume.pct,
      nextStage,
      milestones,
      hasClaimableChest,
      freeExplore: this.isFreeExplore(),
      worldTotals
    };
  }

  /**
   * Get full-scale textbook world overview (V6 compatible + V7 multi-volume expansion).
   */
  getWorldOverview(textbookId, volumeId = null) {
    const tb = this.textbookMap.get(textbookId) || this.textbooks[0];
    if (!tb) return null;

    const world = this._getWorldConfig(tb);
    const { specs, worldTotalStages } = this._getRawVolumeSpecs(tb);
    const hasUnloaded = specs.some(s => !s.loaded);
    const textbookRecords = hasUnloaded ? this._getStageRecordsForTextbook(tb.id) : [];

    const allStages = [];
    const stagesByVolume = new Map();
    const volumes = [];
    const allMilestones = [];
    const milestonesByVolume = new Map();

    let totalStages = 0;
    let totalWords = 0;
    let clearedCount = 0;
    let earnedStars = 0;
    let maxStars = 0;

    specs.forEach(spec => {
      const volStages = spec.loaded ? this._buildVolumeStages(tb, spec, worldTotalStages) : [];
      if (volStages.length > 0) {
        stagesByVolume.set(spec.id, volStages);
        for (let i = 0; i < volStages.length; i++) {
          allStages.push(volStages[i]);
        }
      }

      const volProgress = spec.loaded
        ? {
            earnedStars: volStages.reduce((sum, s) => sum + s.stars, 0),
            clearedCount: volStages.filter(s => s.stars >= 1).length
          }
        : this._computeVolumeProgress(tb.id, spec, textbookRecords);

      const volMax = spec.totalStages * 3;
      const volPct = volMax > 0 ? Math.min(100, Math.round((volProgress.earnedStars / volMax) * 100)) : 0;
      const volMilestones = this._buildVolumeMilestones(tb, world, spec, volProgress.earnedStars, volMax);
      const volClaimable = volMilestones.filter(m => m.claimable).length;

      milestonesByVolume.set(spec.id, volMilestones);
      volMilestones.forEach(m => allMilestones.push(m));

      volumes.push({
        id: spec.id,
        volumeId: spec.id,
        textbookId: tb.id,
        name: spec.name,
        badge: spec.badge,
        topic: spec.topic,
        emblem: spec.emblem,
        isCurated: spec.isCurated,
        loaded: spec.loaded,
        totalStages: spec.totalStages,
        totalWords: spec.totalWords,
        clearedCount: volProgress.clearedCount,
        earnedStars: volProgress.earnedStars,
        maxStars: volMax,
        pct: volPct,
        hasClaimableChest: volClaimable > 0,
        claimableCount: volClaimable
      });

      totalStages += spec.totalStages;
      totalWords += spec.totalWords;
      clearedCount += volProgress.clearedCount;
      earnedStars += volProgress.earnedStars;
      maxStars += volMax;
    });

    const pct = maxStars > 0 ? (earnedStars > 0 ? Math.max(1, Math.min(100, Math.round((earnedStars / maxStars) * 100))) : 0) : 0;
    const claimableCount = allMilestones.filter(m => m.claimable).length;
    const hasClaimableChest = claimableCount > 0;

    // Pick recommended stage
    let nextStage = null;
    if (volumeId && stagesByVolume.has(volumeId)) {
      nextStage = this._pickRecommendedFromStages(stagesByVolume.get(volumeId));
    } else {
      // Prefer curated if uncleared, otherwise first loaded volume with an uncleared stage
      for (let i = 0; i < specs.length; i++) {
        const vs = stagesByVolume.get(specs[i].id);
        if (!vs || vs.length === 0) continue;
        if (vs.some(s => s.stars < 1)) {
          nextStage = this._pickRecommendedFromStages(vs);
          break;
        }
      }
      if (!nextStage) {
        for (let i = 0; i < specs.length; i++) {
          const vs = stagesByVolume.get(specs[i].id);
          if (!vs || vs.length === 0) continue;
          if (vs.some(s => s.stars < 3)) {
            nextStage = this._pickRecommendedFromStages(vs);
            break;
          }
        }
      }
      if (!nextStage) {
        nextStage = this._pickRecommendedFromStages(stagesByVolume.get(CURATED_VOLUME_ID) || allStages);
      }
    }

    const activeMilestones = (volumeId && milestonesByVolume.get(volumeId))
      || milestonesByVolume.get(CURATED_VOLUME_ID)
      || [];

    return {
      textbook: tb,
      world,
      stages: allStages,
      volumes,
      officialLoaded: this.isPackLoaded(tb.id),
      earnedStars,
      maxStars,
      clearedCount,
      totalStages,
      totalWords,
      pct,
      nextStage,
      milestones: activeMilestones,
      allMilestones,
      hasClaimableChest,
      claimableCount,
      freeExplore: this.isFreeExplore()
    };
  }

  /**
   * Search across all loaded stages of a textbook by stage number, English word,
   * Chinese meaning, region name, Boss name, or volume name.
   */
  searchWorldStages(textbookId, query, limit = 24) {
    const rawQ = String(query || '').trim();
    if (!rawQ) return [];

    const tb = this.textbookMap.get(textbookId);
    if (!tb) return [];

    const q = rawQ.toLowerCase();
    const maxResults = Math.max(1, Math.round(Number(limit) || 24));

    const stageNumMatch = rawQ.match(/^(?:#|s|u|stage\s*|第)?\s*(\d{1,4})\s*关?$/i);
    const stageNumQuery = stageNumMatch ? Number(stageNumMatch[1]) : null;
    const stageNumStr = stageNumQuery !== null ? String(stageNumQuery) : '';

    const { specs, worldTotalStages } = this._getRawVolumeSpecs(tb);
    const results = [];

    for (let vIdx = 0; vIdx < specs.length; vIdx++) {
      const spec = specs[vIdx];
      if (!spec.loaded || !Array.isArray(spec.units) || spec.units.length === 0) continue;

      const stages = this._buildVolumeStages(tb, spec, worldTotalStages);
      const volNameLower = spec.name.toLowerCase();
      const volBadgeLower = spec.badge.toLowerCase();
      const volHit = volNameLower.includes(q) || volBadgeLower.includes(q);

      for (let i = 0; i < stages.length; i++) {
        const stage = stages[i];
        let bestScore = 0;
        let matchType = '';

        const updateBest = (score, type) => {
          if (score > bestScore) {
            bestScore = score;
            matchType = type;
          }
        };

        // 1. Stage number matching (#15, 15, 第15关, s15)
        if (stageNumQuery !== null && Number.isFinite(stageNumQuery)) {
          if (stage.stageIndex === stageNumQuery) {
            updateBest(spec.isCurated ? 142 : 138, 'stage');
          } else if (stage.globalStageIndex === stageNumQuery) {
            updateBest(118, 'stage');
          } else if (String(stage.stageIndex).startsWith(stageNumStr)) {
            updateBest(66, 'stage');
          }
        }

        // 2. English word / Chinese meaning / collocation matching
        const words = Array.isArray(stage.unit?.words) ? stage.unit.words : [];
        const matchedWordsScored = [];
        let bestWordScore = 0;

        for (let wIdx = 0; wIdx < words.length; wIdx++) {
          const w = words[wIdx];
          if (!w) continue;
          const wordStr = normalizeWord(w.word);
          const zhStr = String(w.zh || '').toLowerCase();
          const phEn = String(w.phraseEn || '').toLowerCase();
          const phZh = String(w.phraseZh || '').toLowerCase();

          let wScore = 0;
          if (wordStr === q) {
            wScore = 132;
          } else if (wordStr.startsWith(q)) {
            wScore = 96;
          } else if (wordStr.includes(q)) {
            wScore = 58;
          }

          if (zhStr && zhStr.includes(q)) {
            wScore = Math.max(wScore, zhStr.startsWith(q) ? 88 : 68);
          }

          if (wScore === 0 && ((phEn && phEn.includes(q)) || (phZh && phZh.includes(q)))) {
            wScore = 40;
          }

          if (wScore > 0) {
            matchedWordsScored.push({ word: w, score: wScore });
            if (wScore > bestWordScore) bestWordScore = wScore;
          }
        }

        if (bestWordScore > 0) {
          updateBest(bestWordScore, 'word');
        }

        // 3. Region / Boss / Volume / Unit metadata matching
        const regionLower = String(stage.region || '').toLowerCase();
        if (regionLower) {
          if (regionLower === q) {
            updateBest(116, 'region');
          } else if (regionLower.includes(q)) {
            updateBest(82, 'region');
          }
        }

        const bossNameLower = String(stage.bossName || '').toLowerCase();
        const bossTitleLower = String(stage.bossTitle || '').toLowerCase();
        if (bossNameLower && bossNameLower.includes(q)) {
          updateBest(bossNameLower === q ? 112 : 76, 'boss');
        } else if (bossTitleLower && bossTitleLower.includes(q)) {
          updateBest(46, 'boss');
        }

        const stageTagLower = String(stage.stageTag || '').toLowerCase();
        const unitMetaLower = `${stage.unit?.name || ''} ${stage.unit?.topic || ''} ${stage.chapter || ''}`.toLowerCase();
        if (stageTagLower.includes(q)) {
          updateBest(62, 'stage');
        } else if (unitMetaLower.includes(q)) {
          updateBest(44, 'stage');
        } else if (volHit) {
          updateBest(40, 'volume');
        }

        if (bestScore > 0) {
          matchedWordsScored.sort((a, b) => b.score - a.score);
          const bonus = Math.min(18, matchedWordsScored.length * 3);
          results.push({
            stage,
            volumeId: stage.volumeId,
            volumeName: stage.volumeName,
            volumeBadge: stage.volumeBadge,
            chapterIndex: stage.chapterIndex,
            matchedWords: matchedWordsScored.slice(0, 6).map(m => m.word),
            matchType: matchType || (matchedWordsScored.length > 0 ? 'word' : 'stage'),
            score: bestScore + bonus
          });
        }
      }
    }

    results.sort((a, b) => (
      b.score - a.score
      || a.stage.globalStageIndex - b.stage.globalStageIndex
    ));

    return results.slice(0, maxResults);
  }

  /**
   * Return full-scale summary across all 6 textbooks (223/360/300/408/518/392 stages).
   */
  getAllWorldsSummary() {
    return this.textbooks.map(tb => {
      const world = this._getWorldConfig(tb);
      const volumes = this.getVolumeList(tb.id);

      let totalStages = 0;
      let totalWords = 0;
      let clearedCount = 0;
      let earnedStars = 0;
      let maxStars = 0;
      let claimableCount = 0;

      for (let i = 0; i < volumes.length; i++) {
        const v = volumes[i];
        totalStages += v.totalStages;
        totalWords += v.totalWords;
        clearedCount += v.clearedCount;
        earnedStars += v.earnedStars;
        maxStars += v.maxStars;
        claimableCount += v.claimableCount;
      }

      const pct = maxStars > 0 ? (earnedStars > 0 ? Math.max(1, Math.min(100, Math.round((earnedStars / maxStars) * 100))) : 0) : 0;

      return {
        textbookId: tb.id,
        name: tb.name,
        badge: tb.badge || '',
        levelLabel: tb.levelLabel || '',
        worldTitle: world.worldTitle,
        subtitle: world.subtitle,
        emblem: world.emblem,
        accent: world.accent,
        totalStages,
        totalWords,
        volumesCount: volumes.length,
        officialLoaded: this.isPackLoaded(tb.id),
        clearedCount,
        earnedStars,
        maxStars,
        pct,
        hasClaimableChest: claimableCount > 0,
        claimableCount
      };
    });
  }

  /**
   * Aggregate global campaign progress across all 6 textbooks × 34 volume sectors
   * (2,201 stages / 21,995 words / 6,603 max stars / 102 milestone chests).
   */
  getGlobalProgress() {
    let totalStars = 0;
    let maxStars = 0;
    let totalCleared = 0;
    let totalStages = 0;
    let totalWords = 0;
    let totalVolumes = 0;
    let claimableCount = 0;
    const claimedBadges = [];
    const seenClaimKeys = new Set();

    this.textbooks.forEach(tb => {
      const world = this._getWorldConfig(tb);
      const volumes = this.getVolumeList(tb.id);
      totalVolumes += volumes.length;

      volumes.forEach(vol => {
        totalStars += vol.earnedStars;
        maxStars += vol.maxStars;
        totalCleared += vol.clearedCount;
        totalStages += vol.totalStages;
        totalWords += vol.totalWords;

        const milestones = this._buildVolumeMilestones(tb, world, vol, vol.earnedStars, vol.maxStars);
        milestones.forEach(m => {
          if (m.claimable) claimableCount += 1;
          if (m.claimed) {
            const claimKey = makeMilestoneKey(tb.id, m.id);
            seenClaimKeys.add(claimKey);
            claimedBadges.push({
              textbookId: tb.id,
              textbookName: tb.name,
              worldTitle: world.worldTitle,
              accent: world.accent,
              volumeId: vol.volumeId,
              volumeName: vol.name,
              volumeBadge: vol.badge,
              milestoneId: m.id,
              title: m.title,
              badgeIcon: m.badgeIcon,
              desc: m.desc,
              targetStars: m.targetStars,
              claimedAt: m.claimedAt
            });
          }
        });
      });
    });

    // Preserve any claimed official-volume badges even before manifest finishes loading
    Object.entries(this.state.claimedMilestones || {}).forEach(([claimKey, savedBadge]) => {
      if (seenClaimKeys.has(claimKey) || !savedBadge || typeof savedBadge !== 'object') return;
      seenClaimKeys.add(claimKey);
      claimedBadges.push({
        textbookId: savedBadge.textbookId || '',
        textbookName: savedBadge.textbookName || '',
        worldTitle: savedBadge.worldTitle || '',
        accent: savedBadge.accent || '#fbbf24',
        volumeId: savedBadge.volumeId || CURATED_VOLUME_ID,
        volumeName: savedBadge.volumeName || CURATED_VOLUME_NAME,
        volumeBadge: savedBadge.volumeBadge || savedBadge.volumeName || CURATED_VOLUME_BADGE,
        milestoneId: savedBadge.milestoneId || '',
        title: savedBadge.title || '',
        badgeIcon: savedBadge.badgeIcon || '🏅',
        desc: savedBadge.desc || '',
        targetStars: savedBadge.targetStars || 0,
        claimedAt: savedBadge.claimedAt || null
      });
    });

    claimedBadges.sort((a, b) => (b.claimedAt || 0) - (a.claimedAt || 0));

    return {
      totalStars,
      maxStars,
      totalCleared,
      totalStages,
      totalWords,
      totalVolumes,
      claimedBadges,
      claimableCount
    };
  }

  getRecommendedStage(preferredTextbookId, volumeId = null) {
    const tb = (preferredTextbookId && this.textbookMap.get(preferredTextbookId))
      || this.textbooks[0];
    if (!tb) return null;
    const overview = this.getWorldOverview(tb.id, volumeId);
    return overview ? overview.nextStage : null;
  }

  _resolveUnitForReport(textbook, report) {
    const curatedUnits = Array.isArray(textbook?.units) ? textbook.units : [];
    const pack = this.officialPacks.get(textbook.id);

    if (report.unitId) {
      const targetId = String(report.unitId);
      const curatedHit = curatedUnits.find(u => u && u.id === targetId);
      if (curatedHit) {
        return { unit: curatedHit, volumeId: CURATED_VOLUME_ID };
      }
      if (pack && pack.unitMap.has(targetId)) {
        const entry = pack.unitMap.get(targetId);
        return { unit: entry.unit, volumeId: entry.volumeId };
      }
    }

    if (report.unitName) {
      const targetName = String(report.unitName).trim();
      if (targetName) {
        const byExactCurated = curatedUnits.find(u => String(u?.name || '').trim() === targetName);
        if (byExactCurated) {
          return { unit: byExactCurated, volumeId: CURATED_VOLUME_ID };
        }
        if (pack && Array.isArray(pack.units)) {
          const byExactOfficial = pack.units.find(u => String(u?.name || '').trim() === targetName);
          if (byExactOfficial) {
            return { unit: byExactOfficial, volumeId: byExactOfficial.volumeId };
          }
        }
        const byPartialCurated = curatedUnits.find(u => String(u?.name || '').includes(targetName));
        if (byPartialCurated) {
          return { unit: byPartialCurated, volumeId: CURATED_VOLUME_ID };
        }
        if (pack && Array.isArray(pack.units)) {
          const byPartialOfficial = pack.units.find(u => String(u?.name || '').includes(targetName));
          if (byPartialOfficial) {
            return { unit: byPartialOfficial, volumeId: byPartialOfficial.volumeId };
          }
        }
      }
    }

    return null;
  }

  /**
   * Record a finished battle report into campaign progression (all 2,201 curated + official stages).
   * Computes pre/post delta within the stage's own volume sector and checks same-volume milestones.
   * Returns null for non-campaign modes (custom / srs / mistakes).
   */
  recordBattle(report) {
    if (!report || typeof report !== 'object') return null;

    const textbookId = String(report.textbookId || '');
    if (!textbookId || !this.textbookMap.has(textbookId)) {
      return null;
    }

    const tb = this.textbookMap.get(textbookId);
    const resolved = this._resolveUnitForReport(tb, report);
    if (!resolved || !resolved.unit) return null;

    const { unit, volumeId } = resolved;

    // Capture pre-battle volume snapshot for accurate same-volume delta calculation
    const beforeVol = this.getVolumeOverview(textbookId, volumeId);
    if (!beforeVol || !beforeVol.loaded) return null;

    const beforeStage = beforeVol.stages.find(s => s.unitId === unit.id);
    if (!beforeStage) return null;

    const prevStars = beforeStage.stars;
    const prevCleared = prevStars >= 1;
    const beforeNextStage = beforeStage.stageIndex < beforeVol.stages.length
      ? beforeVol.stages[beforeStage.stageIndex]
      : null;
    const prevNextUnlocked = beforeNextStage ? beforeNextStage.unlocked : false;
    const prevUnlockedMilestoneIds = new Set(
      beforeVol.milestones.filter(m => m.unlocked).map(m => m.id)
    );

    // Evaluate current battle
    const evalResult = evaluateStageStars(report);
    const { stars: earnedStars, passed, dictationCleared, criteria } = evalResult;

    const key = makeStageKey(textbookId, unit.id);
    const existing = this.state.stages[key] || this._normalizeStageRecord({}, textbookId, unit.id);

    const incomingScore = Math.max(0, Math.round(Number(report.score) || 0));
    const incomingGrade = typeof report.grade === 'string' ? report.grade : '';
    const incomingMastery = Math.min(100, Math.max(0, Math.round(Number(report.avgMastery) || 0)));
    const incomingAccuracy = Math.min(100, Math.max(0, Math.round(Number(report.accuracy) || 0)));

    const prevGradeRank = GRADE_RANK[existing.bestGrade] || 0;
    const nextGradeRank = GRADE_RANK[incomingGrade] || 0;

    const updatedRecord = {
      textbookId,
      unitId: unit.id,
      stars: Math.max(existing.stars, earnedStars),
      bestScore: Math.max(existing.bestScore, incomingScore),
      bestGrade: nextGradeRank >= prevGradeRank ? (incomingGrade || existing.bestGrade) : existing.bestGrade,
      bestMastery: Math.max(existing.bestMastery, incomingMastery),
      bestAccuracy: Math.max(existing.bestAccuracy, incomingAccuracy),
      attempts: existing.attempts + 1,
      dictationCleared: !!(existing.dictationCleared || dictationCleared),
      clearedAt: existing.clearedAt || (passed ? Date.now() : null),
      migrated: false
    };

    this.state.stages[key] = updatedRecord;
    this.save();

    // Recompute post-battle volume & world overview
    const afterVol = this.getVolumeOverview(textbookId, volumeId);
    const afterStage = afterVol.stages.find(s => s.unitId === unit.id);
    const nextStage = afterStage.stageIndex < afterVol.stages.length
      ? afterVol.stages[afterStage.stageIndex]
      : null;
    const unlockedNextStage = (nextStage && !prevNextUnlocked && nextStage.unlocked)
      ? nextStage
      : null;
    const newlyUnlockedMilestones = afterVol.milestones.filter(
      m => m.unlocked && !m.claimed && !prevUnlockedMilestoneIds.has(m.id)
    );

    const newlyCleared = !prevCleared && passed;
    const starsImproved = earnedStars > prevStars;

    const worldHasClaimable = afterVol.volumes.some(v => v.hasClaimableChest);

    return {
      textbookId,
      unitId: unit.id,
      textbookName: tb.name,
      worldTitle: afterVol.world.worldTitle,
      volumeId: afterVol.volumeId,
      volumeName: afterVol.volume.name,
      volumeBadge: afterVol.volume.badge,
      stage: afterStage,
      passed,
      earnedStars,
      prevStars,
      bestStars: afterStage.stars,
      newlyCleared,
      starsImproved,
      dictationCleared,
      criteria,
      reason: String(report.reason || ''),
      score: incomingScore,
      grade: incomingGrade,
      avgMastery: incomingMastery,
      accuracy: incomingAccuracy,
      wordsForged: Number(report.wordsForged) || 0,
      totalWords: Number(report.totalWords) || (Array.isArray(report.weapons) ? report.weapons.length : 0),
      unlockedNextStage,
      nextStage,
      newlyUnlockedMilestones,
      volumeOverview: {
        textbookId,
        volumeId: afterVol.volumeId,
        volumeName: afterVol.volume.name,
        volumeBadge: afterVol.volume.badge,
        emblem: afterVol.volume.emblem,
        isCurated: afterVol.volume.isCurated,
        earnedStars: afterVol.earnedStars,
        maxStars: afterVol.maxStars,
        clearedCount: afterVol.clearedCount,
        totalStages: afterVol.totalStages,
        totalWords: afterVol.totalWords,
        pct: afterVol.pct,
        hasClaimableChest: afterVol.hasClaimableChest
      },
      worldOverview: {
        textbookId,
        worldTitle: afterVol.world.worldTitle,
        emblem: afterVol.world.emblem,
        accent: afterVol.world.accent,
        earnedStars: afterVol.worldTotals.earnedStars,
        maxStars: afterVol.worldTotals.maxStars,
        clearedCount: afterVol.worldTotals.clearedCount,
        totalStages: afterVol.worldTotals.totalStages,
        totalWords: afterVol.worldTotals.totalWords,
        pct: afterVol.worldTotals.pct,
        hasClaimableChest: worldHasClaimable
      }
    };
  }

  /**
   * Claim an unlocked star-milestone chest (curated or any official volume) and persist its badge.
   * Automatically locates the milestone across all volumes when `volumeId` is omitted.
   */
  claimMilestone(textbookId, milestoneId, volumeId = null) {
    const tb = this.textbookMap.get(textbookId);
    if (!tb) {
      return { ok: false, reason: 'world_not_found', badge: null, milestone: null };
    }

    const world = this._getWorldConfig(tb);
    const volumes = this.getVolumeList(tb.id);
    const targetMilestoneId = String(milestoneId || '');

    let matchedVolume = null;
    let matchedMilestone = null;

    // Check explicitly provided volumeId first
    if (volumeId) {
      const explicitVol = volumes.find(v => v.volumeId === volumeId);
      if (explicitVol) {
        const list = this._buildVolumeMilestones(tb, world, explicitVol, explicitVol.earnedStars, explicitVol.maxStars);
        const found = list.find(m => m.id === targetMilestoneId);
        if (found) {
          matchedVolume = explicitVol;
          matchedMilestone = found;
        }
      }
    }

    // Fallback: auto-locate across all volumes of this textbook
    if (!matchedMilestone) {
      for (let i = 0; i < volumes.length; i++) {
        const vol = volumes[i];
        const list = this._buildVolumeMilestones(tb, world, vol, vol.earnedStars, vol.maxStars);
        const found = list.find(m => m.id === targetMilestoneId);
        if (found) {
          matchedVolume = vol;
          matchedMilestone = found;
          break;
        }
      }
    }

    if (!matchedMilestone || !matchedVolume) {
      return { ok: false, reason: 'milestone_not_found', badge: null, milestone: null };
    }

    if (!matchedMilestone.unlocked) {
      return { ok: false, reason: 'not_unlocked', badge: null, milestone: matchedMilestone };
    }

    const claimKey = makeMilestoneKey(tb.id, matchedMilestone.id);
    if (matchedMilestone.claimed) {
      return {
        ok: false,
        reason: 'already_claimed',
        badge: this.state.claimedMilestones[claimKey] || null,
        milestone: matchedMilestone
      };
    }

    const badge = {
      textbookId: tb.id,
      textbookName: tb.name,
      worldTitle: world.worldTitle,
      accent: world.accent,
      volumeId: matchedVolume.volumeId,
      volumeName: matchedVolume.name,
      volumeBadge: matchedVolume.badge,
      milestoneId: matchedMilestone.id,
      title: matchedMilestone.title,
      badgeIcon: matchedMilestone.badgeIcon,
      desc: matchedMilestone.desc,
      targetStars: matchedMilestone.targetStars,
      claimedAt: Date.now()
    };

    this.state.claimedMilestones[claimKey] = badge;
    this.save();

    const refreshedMilestones = this._buildVolumeMilestones(
      tb,
      world,
      matchedVolume,
      matchedVolume.earnedStars,
      matchedVolume.maxStars
    );
    const updatedMilestone = refreshedMilestones.find(m => m.id === matchedMilestone.id) || matchedMilestone;

    return {
      ok: true,
      badge,
      milestone: updatedMilestone
    };
  }
}

export const campaignStore = new CampaignEngine();
