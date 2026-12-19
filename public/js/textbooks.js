// Curated Multi-Textbook Vocabulary Library + Auto Word-to-Weapon Forge Engine

import { WEAPON_TYPES } from './weapons-svg.js';
import { PEP_JUNIOR_EXTRA_UNITS } from './vocab-pep-junior.js';
import { PEP_SENIOR_EXTRA_UNITS } from './vocab-pep-senior.js';
import { CET4_EXTRA_UNITS } from './vocab-cet4.js';
import { CET6_EXTRA_UNITS } from './vocab-cet6.js';

const ELEMENTS = ['fire', 'ice', 'lightning', 'light', 'wind', 'arcane'];
const ELEMENT_TITLES = {
  fire: '炽焰',
  ice: '寒霜',
  lightning: '雷霆',
  light: '圣光',
  wind: '疾风',
  arcane: '奥术'
};
const WEAPON_TITLES = {
  blade: '长剑',
  staff: '法杖',
  spear: '战矛',
  bow: '长弓',
  axe: '战斧',
  shield: '圣盾',
  daggers: '双刃',
  scythe: '魔镰',
  grimoire: '魔典',
  hammer: '战锤'
};

const SYLLABLE_VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);
const VOWEL_DIGRAPHS = new Set([
  'ai', 'au', 'aw', 'ay', 'ea', 'ee', 'ei', 'eu', 'ew', 'ey',
  'ie', 'oa', 'oe', 'oi', 'oo', 'ou', 'ow', 'oy', 'ue', 'ui'
]);
const VALID_ONSETS_3 = new Set(['scr', 'shr', 'spl', 'spr', 'str', 'thr']);
const VALID_ONSETS_2 = new Set([
  'bl', 'br', 'ch', 'cl', 'cr', 'dr', 'fl', 'fr', 'gh', 'gl', 'gr',
  'ph', 'pl', 'pr', 'qu', 'sh', 'th', 'tr', 'tw', 'wh', 'wr'
]);

function isVowelAt(w, i) {
  const ch = w[i];
  if (SYLLABLE_VOWELS.has(ch)) {
    // 'u' in 'qu' followed by another vowel acts as a glide consonant
    if (ch === 'u' && i > 0 && w[i - 1] === 'q' && i + 1 < w.length && (SYLLABLE_VOWELS.has(w[i + 1]) || w[i + 1] === 'y')) {
      return false;
    }
    return true;
  }
  if (ch === 'y' && i > 0) {
    const prevIsV = SYLLABLE_VOWELS.has(w[i - 1]);
    const nextIsV = i + 1 < w.length && SYLLABLE_VOWELS.has(w[i + 1]);
    return !prevIsV && !nextIsV;
  }
  return false;
}

function splitSingleEnglishWord(w) {
  if (w.length <= 3 || !/^[a-z]+$/.test(w)) return w;

  // Identify vowel nuclei ranges [start, end)
  const nuclei = [];
  let i = 0;
  while (i < w.length) {
    if (!isVowelAt(w, i)) {
      i++;
      continue;
    }
    const start = i;
    // Handle -tion / -sion / -cious / -tious / -tial / -cial / -cient vowel blocks as one nucleus
    if (
      i > 0 &&
      /[tscg]/.test(w[i - 1]) &&
      (w.startsWith('iou', i) || w.startsWith('io', i) || w.startsWith('ia', i) || w.startsWith('ie', i))
    ) {
      const len = w.startsWith('iou', i) ? 3 : 2;
      nuclei.push([start, start + len]);
      i += len;
      continue;
    }
    if (i + 1 < w.length && VOWEL_DIGRAPHS.has(w.slice(i, i + 2))) {
      nuclei.push([start, start + 2]);
      i += 2;
      continue;
    }
    nuclei.push([start, start + 1]);
    i++;
  }

  if (nuclei.length <= 1) return w;

  // Check if trailing 'e' is silent (not syllabic consonant + 'le')
  const last = nuclei[nuclei.length - 1];
  const isConsonantLe =
    w.length >= 4 &&
    w.endsWith('le') &&
    !SYLLABLE_VOWELS.has(w[w.length - 3]) &&
    w[w.length - 3] !== 'y';

  if (last[0] === w.length - 1 && w[last[0]] === 'e' && !isConsonantLe) {
    nuclei.pop();
  } else if (
    nuclei.length >= 2 &&
    w.endsWith('ed') &&
    last[0] === w.length - 2 &&
    !/[td]ed$/.test(w)
  ) {
    nuclei.pop();
  } else if (
    nuclei.length >= 2 &&
    w.endsWith('es') &&
    last[0] === w.length - 2 &&
    !/(?:[sxz]|[cs]h|[cg])es$/.test(w)
  ) {
    nuclei.pop();
  }

  if (nuclei.length <= 1) return w;

  // Compute split points between consecutive vowel nuclei
  const splits = [];
  for (let n = 0; n < nuclei.length - 1; n++) {
    const end1 = nuclei[n][1];
    const start2 = nuclei[n + 1][0];
    const cLen = start2 - end1;

    // Special consonant + 'le' final syllable rule (e.g., ta·ble, cy·cle, ap·ple, can·dle)
    if (n === nuclei.length - 2 && isConsonantLe && start2 === w.length - 1) {
      const cleStart = w.length - 3;
      if (cleStart > end1 && w.slice(cleStart - 1, cleStart + 1) === 'ck') {
        splits.push(cleStart + 1);
      } else {
        splits.push(Math.max(end1, cleStart));
      }
      continue;
    }

    if (cLen <= 0) {
      splits.push(end1);
    } else if (cLen === 1) {
      const c = w[end1];
      // 'x' stays as coda (ex·am, ex·e·cu·tion)
      splits.push(c === 'x' ? end1 + 1 : end1);
    } else if (cLen === 2) {
      const pair = w.slice(end1, start2);
      if (pair === 'ck') {
        splits.push(start2);
      } else if (VALID_ONSETS_2.has(pair)) {
        splits.push(end1);
      } else {
        splits.push(end1 + 1);
      }
    } else {
      const cluster = w.slice(end1, start2);
      const last3 = cluster.slice(-3);
      const last2 = cluster.slice(-2);
      if (cLen > 3 && VALID_ONSETS_3.has(last3)) {
        splits.push(start2 - 3);
      } else if (VALID_ONSETS_2.has(last2)) {
        splits.push(start2 - 2);
      } else {
        splits.push(start2 - 1);
      }
    }
  }

  const parts = [];
  let prev = 0;
  for (const sp of splits) {
    if (sp > prev && sp < w.length) {
      parts.push(w.slice(prev, sp));
      prev = sp;
    }
  }
  parts.push(w.slice(prev));

  return parts.filter(Boolean).join('·') || w;
}

// Lightweight English syllabification helper (fallback for custom word decks)
export function formatSyllables(word) {
  const raw = String(word || '').trim().toLowerCase();
  if (!raw) return '';
  if (raw.includes('-')) {
    return raw
      .split('-')
      .map(seg => splitSingleEnglishWord(seg))
      .join('-');
  }
  return splitSingleEnglishWord(raw);
}

// Auto-generate unique materialized weapon attributes for any word
export function autoForgeWeapon(item, idx = 0) {
  const word = String(item.word || '').trim().toLowerCase();
  let hash = idx * 31;
  for (let i = 0; i < word.length; i++) {
    hash = (hash * 37 + word.charCodeAt(i)) >>> 0;
  }
  const weaponType = item.weaponType || WEAPON_TYPES[hash % WEAPON_TYPES.length];
  const element = item.element || ELEMENTS[(hash >>> 3) % ELEMENTS.length];
  const zhCore = String(item.zh || '词锋').replace(/[（(].*?[)）]/g, '').split(/[；;，,、]/)[0].slice(0, 4);
  const weaponName = item.weaponName || `${ELEMENT_TITLES[element]}·${zhCore}${WEAPON_TITLES[weaponType]}`;
  const baseAtk = 26 + Math.min(18, word.length * 2);
  const syllables = item.syllables || formatSyllables(word);

  return {
    word,
    syllables,
    phonetic: item.phonetic || '',
    pos: item.pos || 'n./v.',
    zh: item.zh || '核心词汇',
    example: item.example || `Master the word "${word}" to forge your blade.`,
    exampleZh: item.exampleZh || `掌握单词 ${word} 以锻造你的武器。`,
    tip: item.tip || `按音节拆读记忆：${syllables || word}`,
    weaponType,
    element,
    weaponName,
    baseAtk
  };
}

export const TEXTBOOKS = [
  {
    id: 'pep-junior',
    name: '人教版初中英语',
    badge: 'PEP Go for it!',
    levelLabel: '初中核心 · L1',
    grammarTier: 'junior',
    color: '#10b981',
    desc: '紧扣人教版八/九年级高频核心词汇与中考核心语法，适合打牢词形与基础句法。',
    units: [
      {
        id: 'pep-j-u1',
        name: 'Unit 1 · 成长与探索',
        topic: '学习方法、毅力与科学发现',
        words: [
          { word: 'discover', syllables: 'dis·cov·er', phonetic: '/dɪˈskʌvər/', pos: 'v.', zh: '发现；发觉', example: 'Scientists hope to discover a cleaner energy source.', exampleZh: '科学家希望发现更清洁的能源。', tip: 'dis(去掉)+cover(盖子)→揭开盖子→发现', weaponType: 'spear', element: 'light', weaponName: '破雾探真矛' },
          { word: 'patient', syllables: 'pa·tient', phonetic: '/ˈpeɪʃnt/', pos: 'adj./n.', zh: '有耐心的；病人', example: 'Be patient; mastering a new skill takes steady practice.', exampleZh: '要有耐心；掌握新技能需要持续练习。', tip: 'pati(忍受)+ent→能忍受等待的→有耐心的', weaponType: 'shield', element: 'ice', weaponName: '沉心凝霜盾' },
          { word: 'knowledge', syllables: 'knowl·edge', phonetic: '/ˈnɒlɪdʒ/', pos: 'n.', zh: '知识；学问', example: 'Reading widens our knowledge of the world.', exampleZh: '阅读拓宽我们对世界的认知。', tip: 'know(知道)+ledge→所知道的积累→知识', weaponType: 'grimoire', element: 'arcane', weaponName: '星穹万象典' },
          { word: 'connect', syllables: 'con·nect', phonetic: '/kəˈnekt/', pos: 'v.', zh: '连接；把……联系起来', example: 'Good learners connect new words with vivid images.', exampleZh: '优秀的学习者会把新词与生动画面联系起来。', tip: 'con(共同)+nect(捆绑)→绑在一起→连接', weaponType: 'staff', element: 'lightning', weaponName: '雷脉连结杖' },
          { word: 'create', syllables: 'cre·ate', phonetic: '/kriˈeɪt/', pos: 'v.', zh: '创造；创建', example: 'Students worked together to create a solar model car.', exampleZh: '学生们合作制作了一辆太阳能模型车。', tip: 'cre(生长)+ate→使之生出→创造', weaponType: 'hammer', element: 'fire', weaponName: '创世熔炉锤' },
          { word: 'active', syllables: 'ac·tive', phonetic: '/ˈæktɪv/', pos: 'adj.', zh: '活跃的；积极的', example: 'An active mind remembers vocabulary far faster.', exampleZh: '活跃的大脑记住词汇的速度快得多。', tip: 'act(行动)+ive→爱行动的→积极的', weaponType: 'daggers', element: 'wind', weaponName: '疾风迅影刃' },
          { word: 'attention', syllables: 'at·ten·tion', phonetic: '/əˈtenʃn/', pos: 'n.', zh: '注意；专心', example: 'Pay close attention to the spelling of each weapon.', exampleZh: '密切注意每把武器的拼写。', tip: 'at(朝向)+tent(伸展)→把心思伸向某处→专注', weaponType: 'bow', element: 'light', weaponName: '凝神破晓弓' },
          { word: 'review', syllables: 're·view', phonetic: '/rɪˈvjuː/', pos: 'v./n.', zh: '复习；回顾', example: 'Review new words regularly to lock them in memory.', exampleZh: '定时复习新单词以把它们锁进记忆。', tip: 're(再次)+view(看)→再看一遍→复习', weaponType: 'blade', element: 'ice', weaponName: '回溯冰锋剑' },
          { word: 'courage', syllables: 'cour·age', phonetic: '/ˈkʌrɪdʒ/', pos: 'n.', zh: '勇气；胆量', example: 'It takes courage to speak English in front of a crowd.', exampleZh: '在众人面前讲英语需要勇气。', tip: 'cour(心)+age→发自内心的力量→勇气', weaponType: 'axe', element: 'fire', weaponName: '赤心勇烈斧' },
          { word: 'achieve', syllables: 'a·chieve', phonetic: '/əˈtʃiːv/', pos: 'v.', zh: '达到；完成；实现', example: 'With steady effort, you will achieve your goal.', exampleZh: '只要持续努力，你定会实现目标。', tip: 'a+chieve(首领/顶点)→抵达顶点→实现', weaponType: 'scythe', element: 'arcane', weaponName: '登峰揽月镰' }
        ]
      },
      {
        id: 'pep-j-u2',
        name: 'Unit 2 · 科技与环保',
        topic: '发明创造、生态与未来生活',
        words: [
          { word: 'invent', syllables: 'in·vent', phonetic: '/ɪnˈvent/', pos: 'v.', zh: '发明；创造', example: 'Engineers strive to invent smarter medical devices.', exampleZh: '工程师们努力发明更智能的医疗设备。', tip: 'in(进入)+vent(来)→走进视野的新物→发明', weaponType: 'hammer', element: 'lightning', weaponName: '星电巧工锤' },
          { word: 'protect', syllables: 'pro·tect', phonetic: '/prəˈtekt/', pos: 'v.', zh: '保护；防护', example: 'Everyone has a duty to protect wild habitats.', exampleZh: '每个人都有责任保护野生栖息地。', tip: 'pro(在前面)+tect(遮盖)→在前方遮挡→保护', weaponType: 'shield', element: 'light', weaponName: '辉光守护盾' },
          { word: 'recycle', syllables: 're·cy·cle', phonetic: '/ˌriːˈsaɪkl/', pos: 'v.', zh: '回收利用；再循环', example: 'We recycle paper and glass bottles at school.', exampleZh: '我们在学校回收纸张和玻璃瓶。', tip: 're(再)+cycle(圆圈/循环)→再循环', weaponType: 'staff', element: 'wind', weaponName: '翠风轮回杖' },
          { word: 'energy', syllables: 'en·er·gy', phonetic: '/ˈenədʒi/', pos: 'n.', zh: '能源；精力', example: 'Wind turbines turn breeze into clean energy.', exampleZh: '风力涡轮机将微风转化为清洁能源。', tip: 'en(内在)+erg(做功)→内在做功之力→能量', weaponType: 'spear', element: 'lightning', weaponName: '聚能奔雷矛' },
          { word: 'pollute', syllables: 'pol·lute', phonetic: '/pəˈluːt/', pos: 'v.', zh: '污染', example: 'Factories must not pollute nearby rivers.', exampleZh: '工厂绝不能污染附近的河流。', tip: 'pol+lut(泥水)→弄脏成泥水→污染', weaponType: 'scythe', element: 'arcane', weaponName: '净浊蚀影镰' },
          { word: 'planet', syllables: 'plan·et', phonetic: '/ˈplænɪt/', pos: 'n.', zh: '行星；地球', example: 'Earth is the only planet known to support life.', exampleZh: '地球是已知唯一孕育生命的行星。', tip: 'plan(漫游)+et→天空漫游之星→行星', weaponType: 'grimoire', element: 'ice', weaponName: '天体星轨典' },
          { word: 'develop', syllables: 'de·vel·op', phonetic: '/dɪˈveləp/', pos: 'v.', zh: '发展；开发', example: 'The city plans to develop green public transport.', exampleZh: '这座城市计划发展绿色公共交通。', tip: 'de(展开)+velop(包裹)→打开包裹展开→发展', weaponType: 'blade', element: 'wind', weaponName: '青岚破界剑' },
          { word: 'improve', syllables: 'im·prove', phonetic: '/ɪmˈpruːv/', pos: 'v.', zh: '改进；提高', example: 'Daily practice will rapidly improve your memory.', exampleZh: '每日练习将迅速提高你的记忆力。', tip: 'im(使)+prove(好/证)→使之更好→改进', weaponType: 'bow', element: 'fire', weaponName: '炽羽精进弓' },
          { word: 'promise', syllables: 'prom·ise', phonetic: '/ˈprɒmɪs/', pos: 'v./n.', zh: '承诺；诺言', example: 'Keep your promise to finish one battle each day.', exampleZh: '信守每天完成一局对战的承诺。', tip: 'pro(向前)+mise(送出)→预先送出的话→承诺', weaponType: 'daggers', element: 'light', weaponName: '誓约金辉刃' },
          { word: 'future', syllables: 'fu·ture', phonetic: '/ˈfjuːtʃər/', pos: 'n./adj.', zh: '未来；将来的', example: 'Your effort today shapes a brighter future.', exampleZh: '你今天的努力塑造更光明的未来。', tip: 'fut(将是)+ure→将要到来之时→未来', weaponType: 'axe', element: 'ice', weaponName: '启明极光斧' }
        ]
      }
    ]
  },
  {
    id: 'pep-senior',
    name: '人教版高中英语',
    badge: 'NSEFC 必修/选修',
    levelLabel: '高中高考 · L2',
    grammarTier: 'senior',
    color: '#38bdf8',
    desc: '覆盖人教版新课标高中必修与选择性必修高频核心词，搭配高考倒装/非谓语/从句实战。',
    units: [
      {
        id: 'pep-s-u1',
        name: '必修 · 文化遗产与科学精神',
        topic: '文明传承、探索精神与理性求证',
        words: [
          { word: 'preserve', syllables: 'pre·serve', phonetic: '/prɪˈzɜːv/', pos: 'v.', zh: '保护；保存；维护', example: 'Digital scanning helps preserve fragile murals.', exampleZh: '数字扫描有助于保存脆弱的壁画。', tip: 'pre(预先)+serve(保留)→提前留存→保存', weaponType: 'shield', element: 'light', weaponName: '永昼存世盾' },
          { word: 'heritage', syllables: 'her·i·tage', phonetic: '/ˈherɪtɪdʒ/', pos: 'n.', zh: '遗产；传统', example: 'The ancient observatory is a priceless cultural heritage.', exampleZh: '这座古老观象台是无价的文化遗产。', tip: 'her(继承)+itage→继承之物→遗产', weaponType: 'grimoire', element: 'light', weaponName: '古今秘传典' },
          { word: 'investigate', syllables: 'in·ves·ti·gate', phonetic: '/ɪnˈvestɪɡeɪt/', pos: 'v.', zh: '调查；研究', example: 'Archaeologists investigate clues hidden beneath the sand.', exampleZh: '考古学家调查隐藏在沙层下的线索。', tip: 'in(深入)+vestig(足迹)+ate→循迹深追→调查', weaponType: 'spear', element: 'ice', weaponName: '追迹寒星矛' },
          { word: 'contribute', syllables: 'con·trib·ute', phonetic: '/kənˈtrɪbjuːt/', pos: 'v.', zh: '贡献；捐献；促成', example: 'Every small discovery can contribute to scientific progress.', exampleZh: '每个微小发现都能促进科学进步。', tip: 'con(共同)+tribute(给予)→共同给予→贡献', weaponType: 'staff', element: 'wind', weaponName: '汇流青风杖' },
          { word: 'attempt', syllables: 'at·tempt', phonetic: '/əˈtempt/', pos: 'v./n.', zh: '企图；尝试', example: 'They made a bold attempt to cross the glacier.', exampleZh: '他们大胆尝试穿越冰川。', tip: 'at(去)+tempt(试探)→去试一试→尝试', weaponType: 'blade', element: 'fire', weaponName: '逐火试锋剑' },
          { word: 'establish', syllables: 'es·tab·lish', phonetic: '/ɪˈstæblɪʃ/', pos: 'v.', zh: '建立；确立', example: 'The university plans to establish an AI ethics lab.', exampleZh: '该大学计划建立人工智能伦理实验室。', tip: 'e+stabl(稳定)+ish→使稳固树立→建立', weaponType: 'hammer', element: 'light', weaponName: '定鼎筑基锤' },
          { word: 'promote', syllables: 'pro·mote', phonetic: '/prəˈməʊt/', pos: 'v.', zh: '促进；提升；推广', example: 'Interactive games promote deeper memory retention.', exampleZh: '互动游戏能促进更深层的记忆保持。', tip: 'pro(向前)+mote(移动)→向前推进→促进', weaponType: 'bow', element: 'lightning', weaponName: '跃进惊雷弓' },
          { word: 'balance', syllables: 'bal·ance', phonetic: '/ˈbæləns/', pos: 'n./v.', zh: '平衡；权衡', example: 'We must balance rapid development with ecology.', exampleZh: '我们必须在快速发展与生态间取得平衡。', tip: 'bi(两)+lance(盘子)→天平两盘→平衡', weaponType: 'daggers', element: 'ice', weaponName: '衡星双月刃' },
          { word: 'prevent', syllables: 'pre·vent', phonetic: '/prɪˈvent/', pos: 'v.', zh: '阻止；阻碍', example: 'Timely review can prevent sudden memory loss.', exampleZh: '及时复习可以防止记忆突然流失。', tip: 'pre(在前面)+vent(来)→抢先拦住→阻止', weaponType: 'axe', element: 'arcane', weaponName: '断厄紫晶斧' },
          { word: 'worthwhile', syllables: 'worth·while', phonetic: '/ˌwɜːθˈwaɪl/', pos: 'adj.', zh: '值得做的；有价值的', example: 'Spending focused minutes here is truly worthwhile.', exampleZh: '在这里投入专注的几分钟非常值得。', tip: 'worth(值得)+while(时间)→值得花时间的', weaponType: 'scythe', element: 'fire', weaponName: '赤金嘉值镰' }
        ]
      },
      {
        id: 'pep-s-u2',
        name: '选修 · 创新探索与自然生态',
        topic: '科研突破、坚韧品格与环境保护',
        words: [
          { word: 'breakthrough', syllables: 'break·through', phonetic: '/ˈbreɪkθruː/', pos: 'n.', zh: '突破；重大进展', example: 'Battery chemistry achieved a historic breakthrough.', exampleZh: '电池化学取得了历史性突破。', tip: 'break(打破)+through(穿过)→破壁穿行→突破', weaponType: 'spear', element: 'lightning', weaponName: '破壁奔雷矛' },
          { word: 'transform', syllables: 'trans·form', phonetic: '/trænsˈfɔːm/', pos: 'v.', zh: '转变；彻底改变', example: 'Clean power will transform how cities operate.', exampleZh: '清洁能源将彻底改变城市运转方式。', tip: 'trans(跨越)+form(形态)→跨形态转变', weaponType: 'staff', element: 'arcane', weaponName: '幻形紫渊杖' },
          { word: 'adapt', syllables: 'a·dapt', phonetic: '/əˈdæpt/', pos: 'v.', zh: '适应；改编', example: 'Desert plants adapt brilliantly to extreme heat.', exampleZh: '沙漠植物出色地适应了酷热环境。', tip: 'ad(向)+apt(合适)→调整至合适→适应', weaponType: 'daggers', element: 'wind', weaponName: '灵风顺势刃' },
          { word: 'harmony', syllables: 'har·mo·ny', phonetic: '/ˈhɑːməni/', pos: 'n.', zh: '和谐；融洽', example: 'Humanity thrives best in harmony with nature.', exampleZh: '人类与自然和谐共处方能繁荣。', tip: 'harm(接合)+ony→严丝合缝→和谐', weaponType: 'grimoire', element: 'wind', weaponName: '青律协奏典' },
          { word: 'observe', syllables: 'ob·serve', phonetic: '/əbˈzɜːv/', pos: 'v.', zh: '观察；遵守', example: 'Astronomers observe distant galaxies with radio arrays.', exampleZh: '天文学家用射电阵列观测遥远星系。', tip: 'ob(对着)+serve(保持看守)→注视→观察', weaponType: 'bow', element: 'ice', weaponName: '观星极寒弓' },
          { word: 'analyze', syllables: 'an·a·lyze', phonetic: '/ˈænəlaɪz/', pos: 'v.', zh: '分析；剖析', example: 'We analyze every error to sharpen our grammar.', exampleZh: '我们剖析每个错题以打磨语法。', tip: 'ana(分开)+lyze(解开)→拆解开看→分析', weaponType: 'blade', element: 'arcane', weaponName: '析理星芒剑' },
          { word: 'endure', syllables: 'en·dure', phonetic: '/ɪnˈdjʊər/', pos: 'v.', zh: '忍受；持久', example: 'Great literature can endure for centuries.', exampleZh: '伟大的文学作品能历经数世纪而不朽。', tip: 'en(使)+dure(坚硬/持久)→经久耐磨→持久', weaponType: 'shield', element: 'fire', weaponName: '不屈炽钢盾' },
          { word: 'inspire', syllables: 'in·spire', phonetic: '/ɪnˈspaɪər/', pos: 'v.', zh: '激励；启发灵感', example: 'Her resilience continues to inspire young scientists.', exampleZh: '她的坚韧持续激励着年轻科学家。', tip: 'in(向内)+spire(呼吸)→注入生命气息→启发', weaponType: 'hammer', element: 'light', weaponName: '燃灵启迪锤' },
          { word: 'vital', syllables: 'vi·tal', phonetic: '/ˈvaɪtl/', pos: 'adj.', zh: '至关重要的；充满活力的', example: 'Spaced review plays a vital role in language fluency.', exampleZh: '间隔复习在语言流利度中起着至关重要的作用。', tip: 'vit(生命)+al→关乎生命的→至关重要的', weaponType: 'axe', element: 'fire', weaponName: '命脉赤焰斧' },
          { word: 'strategy', syllables: 'strat·e·gy', phonetic: '/ˈstrætədʒi/', pos: 'n.', zh: '策略；战略', example: 'Forging weapons by spelling is a smart memory strategy.', exampleZh: '通过拼写锻造武器是一种聪明的记忆策略。', tip: 'strat(军队)+egy→行军布阵之法→策略', weaponType: 'scythe', element: 'lightning', weaponName: '弈雷决胜镰' }
        ]
      }
    ]
  },
  {
    id: 'nce',
    name: '新概念英语',
    badge: 'NCE 2 / 3 精选',
    levelLabel: '经典进阶 · L2+',
    grammarTier: 'senior',
    color: '#a855f7',
    desc: '提炼新概念第二、三册最地道鲜活的叙事动词与形容词，强化英语地道表达与复合句感。',
    units: [
      {
        id: 'nce-u1',
        name: 'Unit 1 · 经典叙事与锋芒描写',
        topic: '生动叙事、悬念与情感刻画',
        words: [
          { word: 'astonish', syllables: 'as·ton·ish', phonetic: '/əˈstɒnɪʃ/', pos: 'v.', zh: '使惊讶；使震惊', example: 'The sudden twist in the tale will astonish readers.', exampleZh: '故事的突然反转会让读者大吃一惊。', tip: 'a+ston(雷击)→如遭雷击般震惊', weaponType: 'hammer', element: 'lightning', weaponName: '惊雷撼心锤' },
          { word: 'precious', syllables: 'pre·cious', phonetic: '/ˈpreʃəs/', pos: 'adj.', zh: '珍贵的；宝贵的', example: 'Every minute of focused study is precious.', exampleZh: '每一分钟专注学习都弥足珍贵。', tip: 'preci(价值)+ous→极有价值的→珍贵的', weaponType: 'grimoire', element: 'light', weaponName: '璨金秘宝典' },
          { word: 'escape', syllables: 'es·cape', phonetic: '/ɪˈskeɪp/', pos: 'v./n.', zh: '逃脱；避开', example: 'No subtle detail can escape a sharp observer.', exampleZh: '任何细微之处都逃不过敏锐观察者的眼睛。', tip: 'es(出)+cape(斗篷)→金蝉脱壳留斗篷→逃脱', weaponType: 'daggers', element: 'wind', weaponName: '脱影疾风刃' },
          { word: 'persuade', syllables: 'per·suade', phonetic: '/pəˈsweɪd/', pos: 'v.', zh: '说服；劝说', example: 'Clear evidence helped persuade the whole council.', exampleZh: '确凿证据帮助说服了整个委员会。', tip: 'per(彻底)+suade(甜言)→彻底劝服→说服', weaponType: 'staff', element: 'light', weaponName: '言灵劝世杖' },
          { word: 'desperate', syllables: 'des·per·ate', phonetic: '/ˈdespərət/', pos: 'adj.', zh: '绝望的；拼命的', example: 'They made a desperate dash before the storm struck.', exampleZh: '暴风雨袭来前他们拼命冲刺。', tip: 'de(失去)+sper(希望)+ate→失去希望→拼命的', weaponType: 'blade', element: 'fire', weaponName: '背水燃魂剑' },
          { word: 'hesitate', syllables: 'hes·i·tate', phonetic: '/ˈhezɪteɪt/', pos: 'v.', zh: '犹豫；迟疑', example: 'Never hesitate to cast a grammar skill when ready.', exampleZh: '语法奥义就绪时切勿犹豫。', tip: 'hes(粘住)+itate→脚步粘住不前→犹豫', weaponType: 'bow', element: 'ice', weaponName: '决断霜羽弓' },
          { word: 'mysterious', syllables: 'mys·te·ri·ous', phonetic: '/mɪˈstɪəriəs/', pos: 'adj.', zh: '神秘的；难以理解的', example: 'A mysterious rune glowed upon the iron gate.', exampleZh: '铁门上亮起一道神秘符文。', tip: 'mystery(神秘)+ous→神秘的', weaponType: 'scythe', element: 'arcane', weaponName: '幽冥秘纹镰' },
          { word: 'conquer', syllables: 'con·quer', phonetic: '/ˈkɒŋkər/', pos: 'v.', zh: '征服；克服', example: 'Consistent practice will conquer exam anxiety.', exampleZh: '持续练习终将克服考试焦虑。', tip: 'con(全部)+quer(寻求获得)→全部拿下→征服', weaponType: 'axe', element: 'fire', weaponName: '烈焰征伐斧' },
          { word: 'splendid', syllables: 'splen·did', phonetic: '/ˈsplendɪd/', pos: 'adj.', zh: '壮丽的；极好的', example: 'What a splendid combo you just unleashed!', exampleZh: '你刚才打出了一套多么华丽的连击！', tip: 'splend(发光)+id→光彩夺目的→壮丽的', weaponType: 'spear', element: 'light', weaponName: '耀日华光矛' },
          { word: 'triumph', syllables: 'tri·umph', phonetic: '/ˈtraɪʌmf/', pos: 'n./v.', zh: '胜利；凯旋', example: 'Mastering every core word marks a true triumph.', exampleZh: '牢记全部核心词汇标志着真正的凯旋。', tip: 'tri(三)+umph→古罗马凯旋式三步欢呼→凯旋', weaponType: 'shield', element: 'light', weaponName: '凯旋金辉盾' }
        ]
      },
      {
        id: 'nce-u2',
        name: 'Unit 2 · 思辨叙事与高频表达',
        topic: '人物刻画、转折推进与地道描写',
        words: [
          { word: 'reluctant', syllables: 're·luc·tant', phonetic: '/rɪˈlʌktənt/', pos: 'adj.', zh: '不情愿的；勉强的', example: 'She was reluctant to leave the quiet mountain village.', exampleZh: '她不情愿离开那座宁静的山村。', tip: 're(反)+luct(挣扎)+ant→反抗挣扎的→不情愿的', weaponType: 'shield', element: 'ice', weaponName: '凛霜拒锋盾' },
          { word: 'fascinate', syllables: 'fas·ci·nate', phonetic: '/ˈfæsɪneɪt/', pos: 'v.', zh: '深深吸引；迷住', example: 'Ancient star maps still fascinate modern travelers.', exampleZh: '古老星图至今仍深深吸引着现代旅人。', tip: 'fascin(施魅)+ate→施加魔力吸引→迷住', weaponType: 'grimoire', element: 'arcane', weaponName: '星魅秘影典' },
          { word: 'disturb', syllables: 'dis·turb', phonetic: '/dɪˈstɜːb/', pos: 'v.', zh: '打扰；扰乱；使不安', example: 'A sudden knock began to disturb the silent library.', exampleZh: '一阵突如其来的敲门声打破了图书馆的宁静。', tip: 'dis(分开)+turb(搅动)→把平静搅乱→打扰', weaponType: 'daggers', element: 'wind', weaponName: '惊岚扰影刃' },
          { word: 'peculiar', syllables: 'pe·cu·liar', phonetic: '/pɪˈkjuːliər/', pos: 'adj.', zh: '奇特的；特有的', example: 'A peculiar melody echoed down the cobblestone street.', exampleZh: '一段奇特的旋律在鹅卵石街道上回荡。', tip: 'peculi(私有/独特)+ar→独具一格的→奇特的', weaponType: 'bow', element: 'light', weaponName: '异彩流光弓' },
          { word: 'ambition', syllables: 'am·bi·tion', phonetic: '/æmˈbɪʃn/', pos: 'n.', zh: '抱负；雄心；志向', example: 'Her lifelong ambition was to sail across the Pacific.', exampleZh: '她毕生的抱负是扬帆横渡太平洋。', tip: 'amb(四处)+it(走)+ion→四处奔走谋求→雄心', weaponType: 'spear', element: 'fire', weaponName: '逐日凌云矛' },
          { word: 'genuine', syllables: 'gen·u·ine', phonetic: '/ˈdʒenjuɪn/', pos: 'adj.', zh: '真正的；真诚的', example: 'The curator confirmed that the bronze coin was genuine.', exampleZh: '馆长证实那枚青铜古币是真品。', tip: 'genu(天生/本源)+ine→源自本真的→真诚的', weaponType: 'blade', element: 'light', weaponName: '澄心鉴真剑' },
          { word: 'convince', syllables: 'con·vince', phonetic: '/kənˈvɪns/', pos: 'v.', zh: '使确信；使信服', example: 'His calm testimony helped convince the skeptical judge.', exampleZh: '他冷静的证词让心存疑虑的法官信服了。', tip: 'con(彻底)+vinc(征服)+e→用道理彻底折服→使确信', weaponType: 'staff', element: 'lightning', weaponName: '明辩霆威杖' },
          { word: 'vanish', syllables: 'van·ish', phonetic: '/ˈvænɪʃ/', pos: 'v.', zh: '突然消失；消逝', example: 'The morning mist seemed to vanish as the sun rose.', exampleZh: '太阳一升起，晨雾便仿佛瞬间消失了。', tip: 'van(空)+ish→归于空无→消失', weaponType: 'scythe', element: 'arcane', weaponName: '匿迹幽影镰' },
          { word: 'endless', syllables: 'end·less', phonetic: '/ˈendləs/', pos: 'adj.', zh: '无尽的；无穷的', example: 'Across the desert stretched an endless sea of golden dunes.', exampleZh: '沙漠彼端延展着无边无际的金色沙海。', tip: 'end(终点)+less(无)→没有尽头的→无尽的', weaponType: 'axe', element: 'wind', weaponName: '苍穹无极斧' },
          { word: 'resolve', syllables: 're·solve', phonetic: '/rɪˈzɒlv/', pos: 'v./n.', zh: '解决；决心', example: 'Clear dialogue can resolve even stubborn misunderstandings.', exampleZh: '坦诚对话甚至能化解顽固的误会。', tip: 're(彻底)+solve(解开)→彻底解开难题→解决', weaponType: 'hammer', element: 'fire', weaponName: '破局定志锤' }
        ]
      }
    ]
  },
  {
    id: 'cet4',
    name: '大学英语四级',
    badge: 'CET-4 高频核心',
    levelLabel: '四级冲刺 · L3',
    grammarTier: 'college',
    color: '#f59e0b',
    desc: '精选历年四级阅读与听力最高频核心词，助你高效攻克阅读同义替换与高频语法考点。',
    units: [
      {
        id: 'cet4-u1',
        name: 'Unit 1 · 认知与成长高频词',
        topic: '心理、决策、效率与习惯养成',
        words: [
          { word: 'enhance', syllables: 'en·hance', phonetic: '/ɪnˈhɑːns/', pos: 'v.', zh: '提高；增强；增进', example: 'Active recall can dramatically enhance long-term memory.', exampleZh: '主动回忆能显著增强长期记忆。', tip: 'en(使)+hance(高)→使之升高→增强', weaponType: 'blade', element: 'lightning', weaponName: '增幅鸣雷剑' },
          { word: 'sustain', syllables: 'sus·tain', phonetic: '/səˈsteɪn/', pos: 'v.', zh: '维持；支撑；承受', example: 'Short reviews help sustain peak focus during study.', exampleZh: '简短复习有助于维持学习时的巅峰专注。', tip: 'sus(在下面)+tain(握住)→从下方托住→维持', weaponType: 'shield', element: 'wind', weaponName: '永续翠风盾' },
          { word: 'cognitive', syllables: 'cog·ni·tive', phonetic: '/ˈkɒɡnətɪv/', pos: 'adj.', zh: '认知的；感知的', example: 'Gamified quizzes reduce cognitive fatigue.', exampleZh: '游戏化测验能减轻认知疲劳。', tip: 'cogn(知道)+itive→与认知相关的', weaponType: 'grimoire', element: 'arcane', weaponName: '灵智星典' },
          { word: 'priority', syllables: 'pri·or·i·ty', phonetic: '/praɪˈɒrəti/', pos: 'n.', zh: '优先事项；优先权', example: 'Repairing rusting weapons should be your top priority.', exampleZh: '修复锈蚀武器应当是你的首要任务。', tip: 'prior(在先)+ity→排在最前的事→优先权', weaponType: 'spear', element: 'fire', weaponName: '先锋炽枪' },
          { word: 'distinguish', syllables: 'dis·tin·guish', phonetic: '/dɪˈstɪŋɡwɪʃ/', pos: 'v.', zh: '区分；辨别', example: 'Sharp ears distinguish subtle vowel differences.', exampleZh: '敏锐的耳朵能辨别细微的元音差异。', tip: 'dis(分开)+stingu(刺)→刺出界限→区分', weaponType: 'daggers', element: 'ice', weaponName: '明辨寒霜刃' },
          { word: 'evaluate', syllables: 'e·val·u·ate', phonetic: '/ɪˈvæljueɪt/', pos: 'v.', zh: '评估；评价', example: 'The final report will evaluate each word you forged.', exampleZh: '最终报告将评估你锻造的每个单词。', tip: 'e(出)+valu(价值)+ate→估出价值→评估', weaponType: 'staff', element: 'light', weaponName: '衡值圣辉杖' },
          { word: 'resilient', syllables: 're·sil·ient', phonetic: '/rɪˈzɪliənt/', pos: 'adj.', zh: '有韧性的；能迅速恢复的', example: 'Resilient learners treat spelling mistakes as clues.', exampleZh: '有韧性的学习者把拼写错误当作线索。', tip: 're(回)+sili(跳)+ent→受压能回弹的→有韧性的', weaponType: 'hammer', element: 'wind', weaponName: '韧心回响锤' },
          { word: 'eliminate', syllables: 'e·lim·i·nate', phonetic: '/ɪˈlɪmɪneɪt/', pos: 'v.', zh: '消除；淘汰', example: 'Repeated retrieval helps eliminate spelling blind spots.', exampleZh: '重复提取有助于消除拼写盲区。', tip: 'e(出)+limin(门槛)+ate→扫出门槛→消除', weaponType: 'scythe', element: 'fire', weaponName: '涤尘烈焰镰' },
          { word: 'allocate', syllables: 'al·lo·cate', phonetic: '/ˈæləkeɪt/', pos: 'v.', zh: '分配；拨出', example: 'Allocate energy wisely between forging and skills.', exampleZh: '在锻造和放技能之间明智地分配能量。', tip: 'al(去)+loc(地方)+ate→派到各自位置→分配', weaponType: 'bow', element: 'arcane', weaponName: '星轨调度弓' },
          { word: 'implement', syllables: 'im·ple·ment', phonetic: '/ˈɪmplɪment/', pos: 'v./n.', zh: '实施；执行；工具', example: 'The team will implement a spaced review schedule.', exampleZh: '团队将实施一套间隔复习计划。', tip: 'im(进入)+ple(填满)+ment→把计划填实→实施', weaponType: 'axe', element: 'lightning', weaponName: '践行霹雳斧' }
        ]
      },
      {
        id: 'cet4-u2',
        name: 'Unit 2 · 社会与经济核心词',
        topic: '产业变革、趋势洞察与商业表达',
        words: [
          { word: 'accelerate', syllables: 'ac·cel·er·ate', phonetic: '/əkˈseləreɪt/', pos: 'v.', zh: '加速；促进', example: 'New chips accelerate training of neural models.', exampleZh: '新芯片加速了神经网络模型的训练。', tip: 'ac+celer(快)+ate→加快速度', weaponType: 'daggers', element: 'lightning', weaponName: '极速电光刃' },
          { word: 'incentive', syllables: 'in·cen·tive', phonetic: '/ɪnˈsentɪv/', pos: 'n.', zh: '激励；动机', example: 'Combo rewards provide a strong incentive to stay sharp.', exampleZh: '连击奖励提供了保持敏锐的强大动力。', tip: 'in(内)+cent(唱)→内心鼓舞之歌→激励', weaponType: 'staff', element: 'fire', weaponName: '燃志激励杖' },
          { word: 'dominant', syllables: 'dom·i·nant', phonetic: '/ˈdɒmɪnənt/', pos: 'adj.', zh: '占主导地位的；支配的', example: 'Electric vehicles are becoming the dominant trend.', exampleZh: '电动汽车正成为主导趋势。', tip: 'domin(主人)+ant→居主宰之位的→主导的', weaponType: 'axe', element: 'light', weaponName: '主宰辉金斧' },
          { word: 'fluctuate', syllables: 'fluc·tu·ate', phonetic: '/ˈflʌktʃueɪt/', pos: 'v.', zh: '波动；起伏', example: 'Energy prices tend to fluctuate across seasons.', exampleZh: '能源价格往往随季节波动。', tip: 'fluct(波浪)+uate→像海浪般起伏→波动', weaponType: 'scythe', element: 'ice', weaponName: '沧浪潮汐镰' },
          { word: 'consensus', syllables: 'con·sen·sus', phonetic: '/kənˈsensəs/', pos: 'n.', zh: '共识；一致意见', example: 'Educators reached a consensus on active retrieval.', exampleZh: '教育者就主动提取达成了共识。', tip: 'con(共同)+sens(感觉)→感受一致→共识', weaponType: 'shield', element: 'light', weaponName: '协心同盟盾' },
          { word: 'efficient', syllables: 'ef·fi·cient', phonetic: '/ɪˈfɪʃnt/', pos: 'adj.', zh: '高效的；有效率的', example: 'Focused retrieval beats an hour of passive reading.', exampleZh: '专注提取胜过一小时被动翻书。', tip: 'ef(出)+fic(做)+ient→能做出成果的→高效的', weaponType: 'bow', element: 'wind', weaponName: '迅捷青羽弓' },
          { word: 'navigate', syllables: 'nav·i·gate', phonetic: '/ˈnævɪɡeɪt/', pos: 'v.', zh: '导航；应对复杂局面', example: 'Strong vocabulary helps you navigate global media.', exampleZh: '扎实词汇量助你畅游全球资讯。', tip: 'nav(船)+ig(驾驶)+ate→驾船航行→导航', weaponType: 'spear', element: 'ice', weaponName: '破浪领航矛' },
          { word: 'threshold', syllables: 'thresh·old', phonetic: '/ˈθreʃhəʊld/', pos: 'n.', zh: '门槛；临界值', example: 'Cross the mastery threshold to awaken your blade.', exampleZh: '跨过掌握门槛以唤醒你的武器。', tip: 'thresh+hold→守住门口之坎→临界值', weaponType: 'hammer', element: 'arcane', weaponName: '界域破阈锤' },
          { word: 'substantial', syllables: 'sub·stan·tial', phonetic: '/səbˈstænʃl/', pos: 'adj.', zh: '大量的；实质性的', example: 'Learners achieved substantial gains in recall speed.', exampleZh: '学习者在回忆速度上取得了实质性进步。', tip: 'sub(下)+stant(站)+ial→根基扎实的→实质性的', weaponType: 'blade', element: 'fire', weaponName: '重锋熔岩剑' },
          { word: 'versatile', syllables: 'ver·sa·tile', phonetic: '/ˈvɜːsətaɪl/', pos: 'adj.', zh: '多才多艺的；多用途的', example: 'A versatile vocabulary adapts to any speaking context.', exampleZh: '灵活多变的词汇库能适配任何表达场景。', tip: 'vers(转)+atile→能自如转换的→多面手的', weaponType: 'grimoire', element: 'wind', weaponName: '千面灵风典' }
        ]
      }
    ]
  },
  {
    id: 'cet6',
    name: '六级 / 考研核心',
    badge: 'CET-6 & 考研高频',
    levelLabel: '高阶思辨 · L4',
    grammarTier: 'college',
    color: '#f97316',
    desc: '针对六级与考研英一/英二真题阅读高频难词，强化词根词缀联想与长难句语法直觉。',
    units: [
      {
        id: 'cet6-u1',
        name: 'Unit 1 · 思辨与论证高频词',
        topic: '学术论证、机制剖析与精准动词',
        words: [
          { word: 'ubiquitous', syllables: 'u·biq·ui·tous', phonetic: '/juːˈbɪkwɪtəs/', pos: 'adj.', zh: '无处不在的；普遍存在的', example: 'Smart sensors have become ubiquitous in modern cities.', exampleZh: '智能传感器在现代城市中已无处不在。', tip: 'ubique(到处)+ous→到处都有的→无处不在的', weaponType: 'staff', element: 'arcane', weaponName: '弥天星尘杖' },
          { word: 'mitigate', syllables: 'mit·i·gate', phonetic: '/ˈmɪtɪɡeɪt/', pos: 'v.', zh: '减轻；缓和', example: 'Timely review can mitigate the forgetting curve.', exampleZh: '及时复习可以缓和遗忘曲线。', tip: 'mit(柔和)+igate→使之柔和→缓和', weaponType: 'shield', element: 'ice', weaponName: '缓震霜晶盾' },
          { word: 'scrutinize', syllables: 'scru·ti·nize', phonetic: '/ˈskruːtənaɪz/', pos: 'v.', zh: '仔细审查；细看', example: 'Reviewers scrutinize every assumption in the paper.', exampleZh: '审稿人仔细审查论文中的每个假设。', tip: 'scrut(细查)+inize→逐字细查', weaponType: 'bow', element: 'light', weaponName: '洞微曜金弓' },
          { word: 'paradox', syllables: 'par·a·dox', phonetic: '/ˈpærədɒks/', pos: 'n.', zh: '悖论；矛盾现象', example: 'It is a paradox that slowing down often speeds mastery.', exampleZh: '放慢节奏反而常加快掌握，这颇具悖论意味。', tip: 'para(相反)+dox(观点)→与常理相反的观点→悖论', weaponType: 'grimoire', element: 'arcane', weaponName: '逆理悖论典' },
          { word: 'catalyze', syllables: 'cat·a·lyze', phonetic: '/ˈkætəlaɪz/', pos: 'v.', zh: '催化；促成巨变', example: 'Friendly rivalry can catalyze rapid language growth.', exampleZh: '良性竞争能催化语言能力的快速成长。', tip: 'cata(向下)+lyze(解开)→催化反应', weaponType: 'blade', element: 'fire', weaponName: '星火催化剑' },
          { word: 'coherent', syllables: 'co·her·ent', phonetic: '/kəʊˈhɪərənt/', pos: 'adj.', zh: '连贯的；条理清晰的', example: 'Build a coherent argument before casting your ultimate.', exampleZh: '释放终极技能前先组织连贯的论点。', tip: 'co(共同)+her(粘连)+ent→紧密粘连→连贯的', weaponType: 'spear', element: 'wind', weaponName: '贯脉青冥矛' },
          { word: 'ambiguous', syllables: 'am·big·u·ous', phonetic: '/æmˈbɪɡjuəs/', pos: 'adj.', zh: '模棱两可的；含糊的', example: 'Avoid ambiguous phrasing in academic essays.', exampleZh: '在学术写作中避免含糊其辞。', tip: 'ambi(两边)+ig(走)+ous→两边摇摆→模棱两可', weaponType: 'scythe', element: 'arcane', weaponName: '破雾明晰镰' },
          { word: 'bolster', syllables: 'bol·ster', phonetic: '/ˈbəʊlstər/', pos: 'v.', zh: '加强；支撑；鼓舞', example: 'Concrete examples bolster the persuasiveness of claims.', exampleZh: '具体事例能增强论点的说服力。', tip: 'bolster原指长枕头→垫高支撑→加强', weaponType: 'hammer', element: 'light', weaponName: '擎天柱石锤' },
          { word: 'discrepancy', syllables: 'dis·crep·an·cy', phonetic: '/dɪˈskrepənsi/', pos: 'n.', zh: '差异；不一致', example: 'The audit exposed a stark discrepancy in the figures.', exampleZh: '审计揭示了数据中的显著差异。', tip: 'dis(分开)+crep(响声)→发声不齐→差异', weaponType: 'daggers', element: 'lightning', weaponName: '裂隙电弧刃' },
          { word: 'consolidate', syllables: 'con·sol·i·date', phonetic: '/kənˈsɒlɪdeɪt/', pos: 'v.', zh: '巩固；整合', example: 'Final-wave blind spelling will consolidate your memory.', exampleZh: '终局盲拼将彻底巩固你的词汇记忆。', tip: 'con(共同)+solid(坚固)+ate→使其共同变坚固→巩固', weaponType: 'axe', element: 'fire', weaponName: '磐石固本斧' }
        ]
      },
      {
        id: 'cet6-u2',
        name: 'Unit 2 · 科研逻辑与现象洞察',
        topic: '因果推演、实验验证与高阶认知',
        words: [
          { word: 'hypothesis', syllables: 'hy·poth·e·sis', phonetic: '/haɪˈpɒθəsɪs/', pos: 'n.', zh: '假设；假说', example: 'Researchers designed a double-blind trial to test the hypothesis.', exampleZh: '研究人员设计了双盲试验以检验这一假说。', tip: 'hypo(在下面)+thesis(论点)→置于论证之下的前提→假说', weaponType: 'grimoire', element: 'ice', weaponName: '推演寒星典' },
          { word: 'plausible', syllables: 'plau·si·ble', phonetic: '/ˈplɔːzəbl/', pos: 'adj.', zh: '貌似合理的；可信的', example: 'That explanation sounds plausible, yet it still lacks solid data.', exampleZh: '那个解释听起来颇有道理，但仍缺乏确凿数据。', tip: 'plaus(鼓掌)+ible→值得鼓掌认可的→貌似合理的', weaponType: 'shield', element: 'light', weaponName: '析信曜金盾' },
          { word: 'correlate', syllables: 'cor·re·late', phonetic: '/ˈkɒrəleɪt/', pos: 'v.', zh: '相互关联；使有相关性', example: 'Regular sleep schedules closely correlate with sharper recall.', exampleZh: '规律作息与更敏锐的记忆提取密切相关。', tip: 'cor(共同)+relate(联系)→彼此联系→相关联', weaponType: 'staff', element: 'lightning', weaponName: '电弧关联杖' },
          { word: 'attribute', syllables: 'at·trib·ute', phonetic: '/əˈtrɪbjuːt/', pos: 'v./n.', zh: '把……归因于；属性', example: 'Scholars attribute the rapid shift to open-source collaboration.', exampleZh: '学者们将这一迅速转变归因于开源协作。', tip: 'at(给予)+tribute(赋予)→归属给某原因→归因于', weaponType: 'spear', element: 'wind', weaponName: '溯源青锋矛' },
          { word: 'intricate', syllables: 'in·tri·cate', phonetic: '/ˈɪntrɪkət/', pos: 'adj.', zh: '错综复杂的；精细的', example: 'Microscopes reveal the intricate geometry of snowflake crystals.', exampleZh: '显微镜揭示了雪花晶体错综复杂的几何结构。', tip: 'in(进入)+tric(缠绕)+ate→缠绕交织的→错综复杂的', weaponType: 'daggers', element: 'arcane', weaponName: '千机织影刃' },
          { word: 'deteriorate', syllables: 'de·te·ri·o·rate', phonetic: '/dɪˈtɪəriəreɪt/', pos: 'v.', zh: '恶化；退化；变坏', example: 'Without timely maintenance, metal bridges rapidly deteriorate.', exampleZh: '若缺乏及时维护，金属桥梁会迅速老化恶化。', tip: 'de+terior(更坏)+ate→变得更糟→恶化', weaponType: 'scythe', element: 'fire', weaponName: '蚀锈赤炎镰' },
          { word: 'trigger', syllables: 'trig·ger', phonetic: '/ˈtrɪɡər/', pos: 'v./n.', zh: '触发；引发；扳机', example: 'A familiar scent can instantly trigger vivid childhood memories.', exampleZh: '熟悉的气味能瞬间触发鲜活的童年记忆。', tip: 'trigg(拉动)+er→扣动扳机→触发', weaponType: 'bow', element: 'lightning', weaponName: '疾雷引弦弓' },
          { word: 'phenomenon', syllables: 'phe·nom·e·non', phonetic: '/fəˈnɒmɪnən/', pos: 'n.', zh: '现象；奇观', example: 'Bioluminescence is a breathtaking marine phenomenon.', exampleZh: '生物发光是一种令人叹为观止的海洋现象。', tip: 'phen(显现)+omenon→显现出来的事物→现象', weaponType: 'blade', element: 'arcane', weaponName: '万象星辉剑' },
          { word: 'rigorous', syllables: 'rig·or·ous', phonetic: '/ˈrɪɡərəs/', pos: 'adj.', zh: '严谨的；严密的；严格的', example: 'Every clinical claim must undergo rigorous peer review.', exampleZh: '每一项临床结论都必须经过严谨的同行评审。', tip: 'rigor(严格/坚挺)+ous→严密苛刻的→严谨的', weaponType: 'hammer', element: 'ice', weaponName: '玄冰铁律锤' },
          { word: 'prevalent', syllables: 'prev·a·lent', phonetic: '/ˈprevələnt/', pos: 'adj.', zh: '普遍的；盛行的', example: 'Mobile payment has become prevalent across urban and rural towns.', exampleZh: '移动支付已在城乡各地普遍流行。', tip: 'pre(在前)+val(强壮)+ent→占上风普及的→盛行的', weaponType: 'axe', element: 'fire', weaponName: '炽潮盛行斧' }
        ]
      }
    ]
  },
  {
    id: 'ielts',
    name: '雅思 / 托福学术',
    badge: 'IELTS / TOEFL 7.5+',
    levelLabel: '留学高分 · L5',
    grammarTier: 'ielts',
    color: '#ec4899',
    desc: '严选雅思 7.5+ 与托福学术读写高频精准词，配合高级倒装/同位语/含蓄虚拟语法技。',
    units: [
      {
        id: 'ielts-u1',
        name: 'Unit 1 · 学术高阶精准词',
        topic: '科研实证、环境政策与高分写作替换',
        words: [
          { word: 'empirical', syllables: 'em·pir·i·cal', phonetic: '/ɪmˈpɪrɪkl/', pos: 'adj.', zh: '实证的；以实验观察为依据的', example: 'The theory is backed by decades of empirical evidence.', exampleZh: '该理论有数十年实证证据支持。', tip: 'em+pir(尝试/经验)+ical→基于经验实测的', weaponType: 'grimoire', element: 'ice', weaponName: '实证寒星典' },
          { word: 'unprecedented', syllables: 'un·prec·e·dent·ed', phonetic: '/ʌnˈpresɪdentɪd/', pos: 'adj.', zh: '史无前例的；空前的', example: 'AI tools are evolving at an unprecedented velocity.', exampleZh: '人工智能工具正以前所未有的速度演进。', tip: 'un(无)+precede(在先)+ent+ed→无先例的', weaponType: 'spear', element: 'lightning', weaponName: '开元破穹矛' },
          { word: 'exacerbate', syllables: 'ex·ac·er·bate', phonetic: '/ɪɡˈzæsəbeɪt/', pos: 'v.', zh: '使恶化；加剧', example: 'Urban sprawl can exacerbate traffic congestion.', exampleZh: '城市无序扩张会加剧交通拥堵。', tip: 'ex(极度)+acerb(尖锐苦涩)+ate→使更尖锐恶化', weaponType: 'scythe', element: 'fire', weaponName: '裂焰棘锋镰' },
          { word: 'viable', syllables: 'vi·a·ble', phonetic: '/ˈvaɪəbl/', pos: 'adj.', zh: '可行的；能存活的', example: 'Solar storage has become an economically viable option.', exampleZh: '光伏储能已成为经济上可行的选择。', tip: 'vi(生命)+able→有生命力的→可行的', weaponType: 'shield', element: 'wind', weaponName: '生机可行盾' },
          { word: 'proliferate', syllables: 'pro·lif·er·ate', phonetic: '/prəˈlɪfəreɪt/', pos: 'v.', zh: '激增；迅速扩散', example: 'Online learning platforms began to proliferate globally.', exampleZh: '在线学习平台在全球迅速激增。', tip: 'proli(后代)+fer(带来)+ate→大量繁衍→激增', weaponType: 'staff', element: 'wind', weaponName: '繁盛青枝杖' },
          { word: 'prudent', syllables: 'pru·dent', phonetic: '/ˈpruːdnt/', pos: 'adj.', zh: '审慎的；深谋远虑的', example: 'It is prudent to verify sources before citing statistics.', exampleZh: '引用统计数据前核验来源是审慎之举。', tip: 'prud(=provid预见)+ent→有远见的→审慎的', weaponType: 'bow', element: 'light', weaponName: '远谋圣辉弓' },
          { word: 'intrinsic', syllables: 'in·trin·sic', phonetic: '/ɪnˈtrɪnzɪk/', pos: 'adj.', zh: '固有的；内在的', example: 'Curiosity provides intrinsic motivation for lifelong study.', exampleZh: '好奇心为终身学习提供内在动力。', tip: 'intr(内部)+insic→生于内部的→固有的', weaponType: 'blade', element: 'arcane', weaponName: '本源星辉剑' },
          { word: 'corroborate', syllables: 'cor·rob·o·rate', phonetic: '/kəˈrɒbəreɪt/', pos: 'v.', zh: '证实；确证', example: 'Independent trials corroborate the initial discovery.', exampleZh: '独立试验确证了最初的发现。', tip: 'cor(加强)+robor(强壮橡木)+ate→使证据更硬→证实', weaponType: 'hammer', element: 'light', weaponName: '铁证金石锤' },
          { word: 'ephemeral', syllables: 'e·phem·er·al', phonetic: '/ɪˈfemərəl/', pos: 'adj.', zh: '短暂的；转瞬即逝的', example: 'Without review, new vocabulary remains ephemeral.', exampleZh: '如果不加复习，新词汇只是转瞬即逝的。', tip: 'epi(在)+hemer(一天)+al→朝生暮死→短暂的', weaponType: 'daggers', element: 'ice', weaponName: '瞬华霜影刃' },
          { word: 'paradigm', syllables: 'par·a·digm', phonetic: '/ˈpærədaɪm/', pos: 'n.', zh: '范式；典范', example: 'Combat-based drills offer a fresh paradigm for study.', exampleZh: '对战式训练为英语学习提供了全新范式。', tip: 'para(旁边)+digm(展示)→摆在旁边作样板→范式', weaponType: 'axe', element: 'arcane', weaponName: '新纪范式斧' }
        ]
      },
      {
        id: 'ielts-u2',
        name: 'Unit 2 · 社会治理与学术论证',
        topic: '公共政策、伦理思辨与高分写作动词',
        words: [
          { word: 'alleviate', syllables: 'al·le·vi·ate', phonetic: '/əˈliːvieɪt/', pos: 'v.', zh: '缓解；减轻（压力或痛苦）', example: 'Expanding green parks helps alleviate summer urban heat.', exampleZh: '扩建绿色公园有助于缓解夏季城市热岛效应。', tip: 'al(使)+levi(轻)+ate→使负担变轻→缓解', weaponType: 'staff', element: 'wind', weaponName: '抚风舒压杖' },
          { word: 'advocate', syllables: 'ad·vo·cate', phonetic: '/ˈædvəkeɪt/', pos: 'v./n.', zh: '提倡；拥护；倡导者', example: 'Nutritionists advocate balanced meals over extreme diets.', exampleZh: '营养学家提倡均衡膳食而非极端节食。', tip: 'ad(向)+voc(呼喊)+ate→大声疾呼支持→提倡', weaponType: 'spear', element: 'light', weaponName: '昭言先驱矛' },
          { word: 'legitimate', syllables: 'le·git·i·mate', phonetic: '/lɪˈdʒɪtɪmət/', pos: 'adj.', zh: '合法的；正当的；合情合理的', example: 'Citizens raised legitimate concerns regarding algorithmic privacy.', exampleZh: '市民们就算法隐私提出了合情合理的关切。', tip: 'leg(法律)+itim+ate→符合法理的→正当合法的', weaponType: 'shield', element: 'light', weaponName: '正理明法盾' },
          { word: 'compelling', syllables: 'com·pel·ling', phonetic: '/kəmˈpelɪŋ/', pos: 'adj.', zh: '令人信服的；极具说服力的', example: 'Longitudinal studies offer compelling proof for spaced repetition.', exampleZh: '长期追踪研究为间隔重复提供了极具说服力的证据。', tip: 'com(共同)+pel(推动)+ling→强力打动人心的→令人信服的', weaponType: 'blade', element: 'lightning', weaponName: '折锋雷言剑' },
          { word: 'detrimental', syllables: 'det·ri·men·tal', phonetic: '/ˌdetrɪˈmentl/', pos: 'adj.', zh: '有害的；不利的', example: 'Chronic sleep deprivation is detrimental to executive function.', exampleZh: '长期睡眠不足对大脑执行功能极为有害。', tip: 'de(向下)+tri(磨损)+mental→造成损耗的→有害的', weaponType: 'scythe', element: 'fire', weaponName: '断害焚棘镰' },
          { word: 'equitable', syllables: 'eq·ui·ta·ble', phonetic: '/ˈekwɪtəbl/', pos: 'adj.', zh: '公平合理的；公正的', example: 'Public scholarships promote equitable access to higher education.', exampleZh: '公共奖学金促进了高等教育的公平可及。', tip: 'equi(平等)+table→公平对待的→公正合理的', weaponType: 'hammer', element: 'ice', weaponName: '衡平霜鉴锤' },
          { word: 'pragmatic', syllables: 'prag·mat·ic', phonetic: '/præɡˈmætɪk/', pos: 'adj.', zh: '务实的；实用主义的', example: 'Policymakers adopted a pragmatic roadmap for grid modernization.', exampleZh: '政策制定者为电网现代化采取了务实路线图。', tip: 'pragm(行动/实事)+atic→立足实事的→务实的', weaponType: 'axe', element: 'wind', weaponName: '笃行破风斧' },
          { word: 'reconcile', syllables: 'rec·on·cile', phonetic: '/ˈrekənsaɪl/', pos: 'v.', zh: '调和；使一致；和解', example: 'Smart zoning seeks to reconcile housing demand with heritage protection.', exampleZh: '智慧规划力图在住房需求与遗产保护间达成调和。', tip: 're(重新)+concile(召集一起)→重新聚拢和好→调和', weaponType: 'grimoire', element: 'arcane', weaponName: '合契星轨典' },
          { word: 'trajectory', syllables: 'tra·jec·to·ry', phonetic: '/trəˈdʒektəri/', pos: 'n.', zh: '轨迹；发展走势', example: 'Early mentorship can alter a young scholar\'s career trajectory.', exampleZh: '早期导师指导能够改变青年学者的职业轨迹。', tip: 'tra(跨越)+ject(投射)+ory→投射划出的路径→轨迹', weaponType: 'bow', element: 'arcane', weaponName: '星弧轨迹弓' },
          { word: 'undermine', syllables: 'un·der·mine', phonetic: '/ˌʌndəˈmaɪn/', pos: 'v.', zh: '逐渐削弱；破坏根基', example: 'Misinformation can seriously undermine public trust in science.', exampleZh: '虚假信息会严重削弱公众对科学的信任。', tip: 'under(在下面)+mine(挖矿/掘坑)→在底部挖空→暗中削弱', weaponType: 'daggers', element: 'ice', weaponName: '破蚀寒锋刃' }
        ]
      }
    ]
  }
];

const EXTRA_UNITS_BY_TEXTBOOK = {
  'pep-junior': PEP_JUNIOR_EXTRA_UNITS,
  'pep-senior': PEP_SENIOR_EXTRA_UNITS,
  cet4: CET4_EXTRA_UNITS,
  cet6: CET6_EXTRA_UNITS
};

const UPDATED_TB_DESC = {
  'pep-junior': '紧扣人教版七/八/九年级 8 大核心主题（80 词）与中考核心语法，涵盖校园、健康、传统、自然与中考冲刺。',
  'pep-senior': '全面覆盖 2019 人教版新课标高中必修与选择性必修 8 大单元（80 词），搭配高考倒装/非谓语/从句实战。',
  cet4: '精选历年四级阅读、听力与翻译 8 大高频场景核心词（80 词），攻克同义替换与核心语法考点。',
  cet6: '聚焦六级与考研英一/英二真题 8 大高阶思辨主题（80 词），强化词根联想与学术长难句直觉。'
};

// Merge V6 expanded units & enrich all textbook words via autoForgeWeapon
TEXTBOOKS.forEach(tb => {
  if (EXTRA_UNITS_BY_TEXTBOOK[tb.id]) {
    tb.units = [...tb.units, ...EXTRA_UNITS_BY_TEXTBOOK[tb.id]];
  }
  if (UPDATED_TB_DESC[tb.id]) {
    tb.desc = UPDATED_TB_DESC[tb.id];
  }
  tb.units.forEach(u => {
    u.words = u.words.map((w, idx) => autoForgeWeapon(w, idx));
  });
});

export function parseCustomWordText(rawText) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  const parsed = [];
  const seen = new Set();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Support formats: "word - 中文", "word : 中文", "word, 中文", "word 中文", or just "word"
    const m = line.match(/^([A-Za-z][A-Za-z\-']{1,26})(?:\s*[-–—:,，\t|]+\s*(.+)|\s+([^\x00-\x7F].+))?$/);
    if (!m) continue;
    const word = m[1].toLowerCase();
    if (seen.has(word)) continue;
    seen.add(word);
    const zh = (m[2] || m[3] || '自定义武器词').trim().slice(0, 42);
    const syllables = formatSyllables(word);
    parsed.push(autoForgeWeapon({
      word,
      syllables,
      zh,
      pos: 'custom',
      phonetic: '',
      example: `Use "${word}" accurately in battle to master its spelling.`,
      exampleZh: `在战斗中准确拼写 ${word}（${zh}）以牢固记忆。`,
      tip: `自定义词 · 音节 ${syllables}（共 ${word.length} 字母，首字母 ${word[0].toUpperCase()}）`
    }, parsed.length));
    if (parsed.length >= 12) break;
  }
  return parsed;
}
