// LexiBlade V11 Grammar Dojo Curriculum & Question Metadata Registry
// Covers 4 tiers × 4 topics = 16 systematic grammar topics, mapping 100% of the 120 questions in GRAMMAR_BANK.

import { GRAMMAR_BANK } from './grammar.js';

export const GRAMMAR_TIERS = [
  {
    id: 'junior',
    label: '初中筑基',
    shortLabel: '初中筑基',
    textbooksLabel: '人教版初中英语',
    desc: '夯实时态语态、核心动词搭配、三大从句与中式英语排雷，建立稳固的英语句法直觉。'
  },
  {
    id: 'senior',
    label: '高中进阶',
    shortLabel: '高中 / 新概念',
    textbooksLabel: '人教版高中 / 新概念英语',
    desc: '攻克非谓语分词、高级从句、倒装强调与虚拟语气，全面打通长难句阅读与规范表达。'
  },
  {
    id: 'college',
    label: '大学冲刺',
    shortLabel: '四六级 / 考研',
    textbooksLabel: '四级 / 六级 / 考研核心',
    desc: '聚焦四六级与考研真题高频倒装虚拟、垂悬分词排雷、长难句从句与严谨逻辑衔接。'
  },
  {
    id: 'ielts',
    label: '学术高阶',
    shortLabel: '雅思 / 托福学术',
    textbooksLabel: '雅思 / 托福学术',
    desc: '打磨学术级倒装、正式虚拟、独立主格与无逗号拼接的高分论证结构，直指写作 7.5+。'
  }
];

export const GRAMMAR_TOPICS = [
  // ===================== TIER 1: JUNIOR =====================
  {
    id: 'junior-tenses',
    tier: 'junior',
    index: '01',
    title: '核心时态、语态与主谓一致',
    subtitle: '现在完成时 · 进行时 · 被动语态 · 主将从现 · there be 与就近原则',
    tag: '高频必考',
    formula: '时间信号词 → 定核心时态（have done / be doing / be done）+ 主语定单复数',
    mnemonic: '先看时间状语锁时态，再看主语主动还是被动，并列主语记“就近”。',
    quickHint: '先看时间词定时态，主被动看施动者，并列记就近',
    signalWords: ['since + 过去点', 'Look! / now', 'while + 过去', 'by + 施动者', 'as soon as', 'neither...nor'],
    pitfalls: [
      {
        wrong: 'There have two science labs on the third floor.',
        right: 'There are two science labs on the third floor.',
        why: '表示“某处有某物”只能用 There is/are，绝不能按中文直译成 There have。'
      },
      {
        wrong: 'My brother used to afraid of speaking in public.',
        right: 'My brother used to be afraid of speaking in public.',
        why: 'used to 后必须接动词原形，形容词 afraid 前不能漏掉系动词 be。'
      },
      {
        wrong: 'I will call you as soon as I will arrive.',
        right: 'I will call you as soon as I arrive.',
        why: 'as soon as / if 引导时间或条件从句遵循“主将从现”，从句用一般现在时表将来。'
      }
    ],
    examples: [
      {
        en: 'She has been to the science museum twice since last autumn.',
        zh: '自去年秋天以来，她已经去过科技馆两次了。',
        highlight: 'has been ... since'
      },
      {
        en: 'These traditional lanterns were made by local craftsmen a century ago.',
        zh: '这些传统灯笼是一个世纪前由当地工匠制作的。',
        highlight: 'were made by'
      },
      {
        en: 'Neither Tom nor his classmates are late for morning reading.',
        zh: '汤姆和他的同学们早读都没有迟到。',
        highlight: 'Neither ... nor ... are'
      }
    ]
  },
  {
    id: 'junior-verbs',
    tier: 'junior',
    index: '02',
    title: '非谓语动词与高频动词句型',
    subtitle: 'to do / doing 搭配 · 情态动词 · 花费时间句型 · It 形式主语',
    tag: '核心骨架',
    formula: '动词/介词定 to do 或 doing；It takes sb. time to do / sb. spends time doing',
    mnemonic: '介词后必接 doing，情态动词后跟原形，区分“人作主语 spend”与“It 作主语 take”。',
    quickHint: '介词后用 doing，不定式用 to do，情态动词跟原形',
    signalWords: ['advise sb. to do', 'look forward to', 'spend...doing', 'It takes...to do', 'too...to', "mustn't / needn't"],
    pitfalls: [
      {
        wrong: 'I am looking forward to hear from you soon.',
        right: 'I am looking forward to hearing from you soon.',
        why: 'look forward to 中的 to 是介词而非不定式符号，后须接动名词 hearing。'
      },
      {
        wrong: 'It spent me ten minutes to master these words.',
        right: 'It took me ten minutes to master these words.',
        why: 'spend 只能用“人”作主语（sb. spends time doing）；It 作主语表花费时间必须用 take。'
      },
      {
        wrong: 'The box was too heavy for the boy to carry it.',
        right: 'The box was too heavy for the boy to carry.',
        why: '主语 The box 本身就是 carry 的逻辑宾语，句末不再重复代词 it。'
      }
    ],
    examples: [
      {
        en: 'Reviewing every day helps me remember words much better.',
        zh: '每天坚持复习让我把单词记得更牢。',
        highlight: 'Reviewing ... helps'
      },
      {
        en: 'It is very important to form a habit of learning words daily.',
        zh: '养成每天记单词的习惯非常重要。',
        highlight: 'It is ... to form'
      },
      {
        en: 'He spends twenty minutes reading English aloud every evening.',
        zh: '他每晚花二十分钟大声朗读英语。',
        highlight: 'spends ... reading'
      }
    ]
  },
  {
    id: 'junior-clauses',
    tier: 'junior',
    index: '03',
    title: '三大核心从句与句型连接',
    subtitle: '定语从句 · 宾语从句陈述语序 · 条件/结果从句 · 连词单用与比较级',
    tag: '高频必考',
    formula: '宾语从句 = 引导词 + 主 + 谓；Although/Because 不与 but/so 同句出现',
    mnemonic: '宾语从句永用陈述语序，最高级先行词只用 that，中式连词二选一绝不并用。',
    quickHint: '宾从用陈述语序，最高级后用 that，连词不并用',
    signalWords: ['the most...that', 'tell me where...', 'Although / Because', 'if + 一般现在', 'so + adj. + that', 'The + 比较级'],
    pitfalls: [
      {
        wrong: 'Although he was tired, but he kept practicing English.',
        right: 'Although he was tired, he kept practicing English.',
        why: '英语一个主从复合句只需一个连词，although 与 but、because 与 so 绝对不能同时出现。'
      },
      {
        wrong: 'Could you tell me where is the library?',
        right: 'Could you tell me where the library is?',
        why: '宾语从句无论主句是否疑问，从句内部必须保持“主语 + 谓语”陈述语序。'
      },
      {
        wrong: 'More you review, better you will remember.',
        right: 'The more you review, the better you will remember.',
        why: '“越……越……”固定句型两个比较级前都必须带定冠词 the。'
      }
    ],
    examples: [
      {
        en: 'This is the most inspiring documentary that I have ever watched.',
        zh: '这是我看过最鼓舞人心的纪录片。',
        highlight: 'the most inspiring ... that'
      },
      {
        en: 'This dictionary is so useful that I use it every day.',
        zh: '这本词典非常有用，我每天都会用它。',
        highlight: 'so useful that'
      },
      {
        en: 'If it rains tomorrow, we will hold the English debate indoors.',
        zh: '如果明天下雨，我们将把英语辩论赛改在室内举行。',
        highlight: 'If it rains ... will hold'
      }
    ]
  },
  {
    id: 'junior-idioms',
    tier: 'junior',
    index: '04',
    title: '高频介词搭配与中式英语排雷',
    subtitle: 'depend on / arrive at · 感官系动词 + 形容词 · 不可数名词 · 地道语序',
    tag: '中式排雷',
    formula: '感官系动词 + adj.；like + 宾语 + very much；不可数名词配 a piece of',
    mnemonic: '感官动词后接形容词，arrive 分大小地点，reach 直接跟地点，advice 无复数。',
    quickHint: '感官动词接形容词，very much 放句末，建议不可数',
    signalWords: ['depend on', 'smell / taste + adj.', 'arrive at / in', 'reach + 地点', 'a piece of advice', 'with the help of'],
    pitfalls: [
      {
        wrong: 'I very like reading English short stories.',
        right: 'I like reading English short stories very much.',
        why: 'very 不能直接修饰动词 like，程度副词 very much 必须放在“like + 宾语”之后。'
      },
      {
        wrong: 'We reached to the train station twenty minutes early.',
        right: 'We arrived at the train station twenty minutes early.',
        why: 'reach 是及物动词不加 to；arrive 表小地点配 at、大地点配 in；get 则需配 to。'
      },
      {
        wrong: 'Miss Li gave us a useful advice on listening.',
        right: 'Miss Li gave us a piece of useful advice on listening.',
        why: 'advice 为不可数名词，不能加 a/an 或变复数 advices，一条建议用 a piece of advice。'
      }
    ],
    examples: [
      {
        en: 'The vegetable soup smells delicious and tastes even better.',
        zh: '这碗蔬菜汤闻起来很香，尝起来更美味。',
        highlight: 'smells delicious'
      },
      {
        en: 'Whether we hold the sports meet depends on the weekend weather.',
        zh: '我们是否举办运动会取决于周末的天气。',
        highlight: 'depends on'
      },
      {
        en: 'With the help of a dictionary, I can read this passage easily.',
        zh: '在词典的帮助下，我能轻松读懂这篇短文。',
        highlight: 'With the help of'
      }
    ]
  },

  // ===================== TIER 2: SENIOR =====================
  {
    id: 'senior-nonfinite',
    tier: 'senior',
    index: '01',
    title: '非谓语分词与 with 复合结构',
    subtitle: '分词作状语 · with 复合结构 · 避开双谓语 · 介词后动名词与使役动词',
    tag: '高频必考',
    formula: 'Doing（主动）/ Done（被动）/ Having done（先发生）+ 主句；with + O + doing/done',
    mnemonic: '一句无连词只留一个谓语，非谓语形态看与主语的主被动及先后关系。',
    quickHint: '单句防双谓语：主动 doing、被动 done、先发完成式',
    signalWords: ['Seen from...', 'Having + done', 'With + n. + doing/done', 'be used to doing', 'prevent...from doing', 'instead of'],
    pitfalls: [
      {
        wrong: 'Faced unexpected challenges, the team adjusted its strategy.',
        right: 'Facing unexpected challenges, the team adjusted its strategy.',
        why: 'team 与 face 为主动关系，直接跟宾语用 Facing；若用过去分词则须写 Faced with。'
      },
      {
        wrong: 'She is now used to drive on the left in London.',
        right: 'She is now used to driving on the left in London.',
        why: 'be used to 表示“习惯于”，其中 to 是介词，后面必须接动名词 driving。'
      },
      {
        wrong: 'The documentary made everyone to realize the urgency.',
        right: 'The documentary made everyone realize the urgency.',
        why: '主动语态中使役动词 make 后接不带 to 的动词原形作宾补（make sb. do）。'
      }
    ],
    examples: [
      {
        en: 'Seen from the top of the tower, the whole ancient city looks magnificent.',
        zh: '从塔顶俯瞰，整座古城显得气势恢宏。',
        highlight: 'Seen from'
      },
      {
        en: 'With all the tasks completed, the research team finally took a break.',
        zh: '所有任务完成后，研究团队终于好好休息了一下。',
        highlight: 'With all the tasks completed'
      },
      {
        en: 'Deeply moved by the story, he decided to devote himself to education.',
        zh: '被这个故事深深打动，他决定投身教育事业。',
        highlight: 'Deeply moved ... devote himself to'
      }
    ]
  },
  {
    id: 'senior-clauses',
    tier: 'senior',
    index: '02',
    title: '高级定语从句与三大复合从句',
    subtitle: '非限制性 which / As / where / whose · What 主语从句 · 让步与 such...that',
    tag: '核心骨架',
    formula: '逗号后指代整句用 which，句首指代整句用 As；缺成分且表“……的事”用 What',
    mnemonic: '从句缺主宾用 which/that/what，缺状语用 where/when，表所属用 whose，句首指整句只用 As。',
    quickHint: '逗号后不用 that，句首指整句用 As，缺状语用 where',
    signalWords: [', which...', 'As is known,', 'whose + n.', ', where...', 'What + 谓语', 'No matter how'],
    pitfalls: [
      {
        wrong: 'He finished the marathon in three hours, that amazed everyone.',
        right: 'He finished the marathon in three hours, which amazed everyone.',
        why: '非限制性定语从句（逗号后）绝对不能用 that，指代前文整句应用 which。'
      },
      {
        wrong: 'Which is widely acknowledged, consistent reading builds intuition.',
        right: 'As is widely acknowledged, consistent reading builds intuition.',
        why: 'which 引导非限制性定语从句只能放主句之后；放句首指代后文整句必须用 As。'
      },
      {
        wrong: 'That surprised the judges most was her calm response.',
        right: 'What surprised the judges most was her calm response.',
        why: '主语从句中缺少主语且意为“……的事情”，须用连接代词 What 而非只起连接作用的 That。'
      }
    ],
    examples: [
      {
        en: 'We reached the ancient ruins, where many rare relics had been preserved.',
        zh: '我们抵达了古遗址，那里保存着许多珍贵文物。',
        highlight: ', where'
      },
      {
        en: 'The museum whose roof resembles a giant lotus attracts thousands daily.',
        zh: '那座屋顶酷似巨型莲花的博物馆每天吸引数千名游客。',
        highlight: 'whose roof'
      },
      {
        en: 'No matter how many difficulties we face, we will never give up exploring.',
        zh: '无论面对多少困难，我们都不会放弃探索。',
        highlight: 'No matter how'
      }
    ]
  },
  {
    id: 'senior-inversion',
    tier: 'senior',
    index: '03',
    title: '倒装句与强调句高分句式',
    subtitle: 'Not only / Hardly / Not until / Only when 部分倒装 · It is/was...that 强调句',
    tag: '高分句式',
    formula: '否定词/Only+状语放句首 → 助动词提前；强调句 = It is/was + 被强调部分 + that/who',
    mnemonic: 'Not only/Hardly 倒前不倒后，Not until/Only when 主倒从不倒；强调句删掉框架仍成完整句。',
    quickHint: '否定/Only 状语放句首部分倒装；强调句用 It...that',
    signalWords: ['Not only + 助动词', 'Hardly had...when', 'Not until...', 'Only when...', 'It is/was...that'],
    pitfalls: [
      {
        wrong: 'It was persistent practice what turned his weakness into strength.',
        right: 'It was persistent practice that turned his weakness into strength.',
        why: '强调句连接词只能用 that（指人可用 who），绝不能误用 what 或 which。'
      },
      {
        wrong: 'Not only he mastered pronunciation, but he also remembered examples.',
        right: 'Not only did he master pronunciation, but he also remembered examples.',
        why: 'Not only 位于句首连接分句时，前分句必须部分倒装，将助动词 did 提到主语前。'
      },
      {
        wrong: 'Not until did she see the ruins, she realized their value.',
        right: 'Not until she saw the ruins did she realize their value.',
        why: 'Not until 放句首遵循“主倒从不倒”：从句保持陈述语序，主句倒装 did she realize。'
      }
    ],
    examples: [
      {
        en: 'Hardly had she entered the classroom when the bell rang for the debate.',
        zh: '她刚走进教室，辩论赛的铃声就响了。',
        highlight: 'Hardly had she entered ... when'
      },
      {
        en: 'Only when you use a word in context can you truly master it.',
        zh: '只有当你在语境中运用单词时，才能真正掌握它。',
        highlight: 'Only when ... can you'
      },
      {
        en: 'It is consistent self-testing that makes long-term retention possible.',
        zh: '正是持续的自我测试让长期记忆成为可能。',
        highlight: 'It is ... that'
      }
    ]
  },
  {
    id: 'senior-subjunctive',
    tier: 'senior',
    index: '04',
    title: '虚拟语气、主谓一致与高频 It 句型',
    subtitle: '过去虚拟 · insist / suggest 建议虚拟 · It is high time · 百分数与 the number of 一致',
    tag: '中式排雷',
    formula: '建议要求动词 + that + (should) do；If had done → would have done；the number of + 单数',
    mnemonic: '一坚持二命令三建议四要求后用原形，It is high time 用过去式，the number of 谓语必单数。',
    quickHint: '建议动词从句用原形，high time 用过去式，数量谓语单',
    signalWords: ['insist / suggest that', 'It is high time', 'If...had done', 'the number of', 'percent of + n.', 'It is no use doing'],
    pitfalls: [
      {
        wrong: 'The coach suggested us to focus on active recall.',
        right: 'The coach suggested that we focus on active recall.',
        why: '英语没有 suggest sb. to do！表“建议”须用 suggest doing 或 suggest that sb. (should) do。'
      },
      {
        wrong: 'The number of volunteers joining the clean-up have doubled.',
        right: 'The number of volunteers joining the clean-up has doubled.',
        why: 'the number of 中心词是 number（数量），谓语用单数；a number of（许多）才用复数。'
      },
      {
        wrong: 'If she left earlier, she would have caught the express train.',
        right: 'If she had left earlier, she would have caught the express train.',
        why: '与过去事实相反的虚拟条件句，if 从句须用过去完成时 had done，主句配 would have done。'
      }
    ],
    examples: [
      {
        en: 'It is high time that we took concrete measures to protect biodiversity.',
        zh: '我们早该采取切实措施来保护生物多样性了。',
        highlight: 'It is high time that ... took'
      },
      {
        en: 'The scientist insisted that the experiment be repeated to verify the data.',
        zh: '这位科学家坚决要求重复实验以验证数据。',
        highlight: 'insisted that ... be repeated'
      },
      {
        en: 'More than seventy percent of Earth’s surface is covered by oceans.',
        zh: '地球表面超过百分之七十的面积被海洋覆盖。',
        highlight: 'surface is covered'
      }
    ]
  },

  // ===================== TIER 3: COLLEGE =====================
  {
    id: 'college-inversion',
    tier: 'college',
    index: '01',
    title: '倒装句与虚拟语气冲刺',
    subtitle: 'Little / Rarely / Only / Not only / So 倒装 · 省略 if 虚拟 · otherwise 含蓄虚拟',
    tag: '高频必考',
    formula: '否定词/So+adj./Only+状语放句首 → 部分倒装；Had sb. done = If sb. had done',
    mnemonic: '句首见否定副词、So+形或 Had 立即想倒装；otherwise 引出与前文事实相反的虚拟主句。',
    quickHint: '否定/So/Only 句首倒装；Had 虚拟配完成式',
    signalWords: ['Little / Rarely', 'So + adj.', 'Only through...', 'Had + sb. + done', 'otherwise', 'Not only...but also'],
    pitfalls: [
      {
        wrong: 'Rarely urban planners have encountered such a rapid shift.',
        right: 'Rarely have urban planners encountered such a rapid shift.',
        why: '否定副词 Rarely 置于句首时必须部分倒装，将助动词 have 提到主语前。'
      },
      {
        wrong: 'Had the team tested it, they would identify the bottleneck earlier.',
        right: 'Had the team tested it, they would have identified the bottleneck earlier.',
        why: 'Had + 主语 + done 表示与过去事实相反，主句必须对应 would/could have done。'
      },
      {
        wrong: 'So compelling were the evidence that everyone agreed.',
        right: 'So compelling was the evidence that everyone agreed.',
        why: 'So + adj. 倒装时谓语单复数取决于后置主语，evidence 为不可数名词须用 was。'
      }
    ],
    examples: [
      {
        en: 'Only through active recall can we turn short-term memory into mastery.',
        zh: '唯有通过主动回忆，我们才能把短期记忆转化为长期掌握。',
        highlight: 'Only through ... can we'
      },
      {
        en: 'So groundbreaking was the discovery that it rewrote the entire textbook.',
        zh: '这项发现如此具有突破性，以至于改写了整本教科书。',
        highlight: 'So groundbreaking was'
      },
      {
        en: 'We missed the early shuttle; otherwise, we would have attended the keynote.',
        zh: '我们错过了早班班车，否则本能准时参加开幕主旨演讲。',
        highlight: 'otherwise, ... would have attended'
      }
    ]
  },
  {
    id: 'college-nonfinite',
    tier: 'college',
    index: '02',
    title: '逻辑主语、分词状语与高频动词结构',
    subtitle: '垂悬分词排雷 · Given / Compared with · remain to be done · worth / likely / Far from',
    tag: '中式排雷',
    formula: '分词逻辑主语 ≡ 主句主语；be well worth doing（主动表被动）；remain to be done',
    mnemonic: '句首分词先核对“谁发出的动作”防垂悬，Compared with 与 Given 固定用过去分词。',
    quickHint: '分词逻辑主语须一致；worth doing 主动表被动',
    signalWords: ['Having done, sb.', 'Given + n.', 'Compared with', 'remain to be done', 'be well worth doing', 'Far from doing'],
    pitfalls: [
      {
        wrong: 'Having analyzed the dataset, a clear upward trend appeared.',
        right: 'Having analyzed the dataset, the researchers noticed a clear upward trend.',
        why: '分析数据的发出者是研究人员而非趋势，主句主语必须与分词逻辑主语保持一致。'
      },
      {
        wrong: 'This longitudinal study is very worth to read.',
        right: 'This longitudinal study is well worth reading.',
        why: 'worth 后接动名词主动形式表被动意义，且修饰“很值得”固定用 well worth 而非 very worth。'
      },
      {
        wrong: 'Comparing with last quarter, user retention rose sharply.',
        right: 'Compared with last quarter, user retention rose sharply.',
        why: 'user retention 是“被拿来与上季度比较”，作状语固定使用过去分词 Compared with/to。'
      }
    ],
    examples: [
      {
        en: 'Given the rapid pace of automation, workers must continuously upgrade skills.',
        zh: '鉴于自动化步伐迅猛，劳动者必须持续升级技能。',
        highlight: 'Given'
      },
      {
        en: 'Several critical details of the reform still remain to be clarified.',
        zh: '这项改革方案的若干关键细节仍有待厘清。',
        highlight: 'remain to be clarified'
      },
      {
        en: 'Far from replacing humans, artificial intelligence amplifies our creativity.',
        zh: '人工智能远非取代人类，而是放大了我们的创造力。',
        highlight: 'Far from replacing'
      }
    ]
  },
  {
    id: 'college-clauses',
    tier: 'college',
    index: '03',
    title: '考研长难句：高级从句与主谓一致',
    subtitle: '介词 + which · 句首 Whether 主语从句 · as 倒装让步 · as well as 就远 · There be 防双谓语',
    tag: '高分句式',
    formula: '介词 + which（绝不用 that）；句首“是否”只用 Whether；A, as well as B + 谓语随 A',
    mnemonic: '介词后指物只用 which，句首主语从句只用 Whether，插入语 as well as 遵循就远原则。',
    quickHint: '介词后只用 which，句首是否用 Whether，插入语就远',
    signalWords: ['by / in + which', 'Whether...depends', 'Much as...', 'as well as', 'There be...who', 'What is...is that'],
    pitfalls: [
      {
        wrong: 'This is the mechanism by that spaced repetition works.',
        right: 'This is the mechanism by which spaced repetition works.',
        why: '介词后接关系代词指物只能用 which，指人只能用 whom，绝对不能用 that。'
      },
      {
        wrong: 'There are many commuters prefer cycling during rush hour.',
        right: 'There are many commuters who prefer cycling during rush hour.',
        why: 'There are 已有谓语动词，不能直接再跟原形谓语 prefer，须用定语从句或分词连接。'
      },
      {
        wrong: 'If the pilot program scales nationwide depends on next month’s audit.',
        right: 'Whether the pilot program scales nationwide depends on next month’s audit.',
        why: '表示“是否”引导句首主语从句时只能用 Whether，不可用 If。'
      }
    ],
    examples: [
      {
        en: 'What is remarkable is that the study challenges a decades-old assumption.',
        zh: '令人瞩目的是，这项研究挑战了一个流行数十年的假设。',
        highlight: 'What is remarkable is that'
      },
      {
        en: 'The professor, as well as her doctoral students, attends the annual symposium.',
        zh: '这位教授和她的博士生们一起参加年度学术研讨会。',
        highlight: 'The professor ... attends'
      },
      {
        en: 'Much as I admire his ambition, I remain cautious about the timeline.',
        zh: '尽管我很钦佩他的雄心，但我对时间表仍保持谨慎。',
        highlight: 'Much as'
      }
    ]
  },
  {
    id: 'college-logic',
    tier: 'college',
    index: '04',
    title: '学术逻辑衔接、平行与比较指代',
    subtitle: 'without / regardless of / Despite · attribute A to B · 平行结构 · 同类比较 that',
    tag: '写作提分',
    formula: '平行成分词性一致；同类不可数比较用 that of；Despite / regardless of + 名词短语',
    mnemonic: '并列看词性对称，比较防“苹果比橘子”用 that/those 补齐，介词短语后接名词或动名词。',
    quickHint: '并列词性须平行，同类比较用 that，Despite 接名词',
    signalWords: ['without doing', 'regardless of', 'Despite + n.', 'attribute A to B', 'A, B, and C', 'that of / those of'],
    pitfalls: [
      {
        wrong: 'The battery efficiency of the new chip surpasses its predecessor.',
        right: 'The battery efficiency of the new chip surpasses that of its predecessor.',
        why: '比较对象必须同类对称，用 that 指代不可数名词 efficiency，避免把效率和芯片本身比较。'
      },
      {
        wrong: 'Effective learning requires clear goals, recalling actively, and to get feedback.',
        right: 'Effective learning requires clear goals, active recall, and timely feedback.',
        why: 'and 连接的并列宾语须保持结构平行（三个“形容词 + 名词”短语最规范）。'
      },
      {
        wrong: 'Historians attribute the city’s rapid rise for its deep-water port.',
        right: 'Historians attribute the city’s rapid rise to its deep-water port.',
        why: '固定学术搭配 attribute A to B（把 A 归因于 B），介词只能用 to。'
      }
    ],
    examples: [
      {
        en: 'The new policy aims to foster innovation without compromising data privacy.',
        zh: '这项新政策旨在不损害数据隐私的前提下鼓励创新。',
        highlight: 'without compromising'
      },
      {
        en: 'Despite limited funding, the laboratory still achieved a major breakthrough.',
        zh: '尽管资金有限，该实验室仍实现了重大技术突破。',
        highlight: 'Despite limited funding'
      },
      {
        en: 'The online archive remains accessible to all learners, regardless of location.',
        zh: '无论学习者身处何地，该在线资料库都向所有人开放。',
        highlight: 'regardless of'
      }
    ]
  },

  // ===================== TIER 4: IELTS =====================
  {
    id: 'ielts-inversion',
    tier: 'ielts',
    index: '01',
    title: '学术高阶倒装与强调句式',
    subtitle: 'Scarcely / By no means / Only by / Not only 部分倒装 · 地点完全倒装 · as 前置让步',
    tag: '高分句式',
    formula: '地点短语放句首 → 完全倒装（谓语随真正主语）；形容词 + as + 主谓 = 正式让步',
    mnemonic: '否定/Only 短语放句首助动词提前，地点状语放句首整谓语前置，表语前置配 as 表让步。',
    quickHint: '地点放句首完全倒装；否定/Only 放句首部分倒装',
    signalWords: ['Scarcely had...when', 'By no means', 'Only by + n.', 'Beneath / Among + 动词', 'Adj. + as + S + be', 'It is through...that'],
    pitfalls: [
      {
        wrong: 'Beneath the Arctic permafrost lies vast reservoirs of methane.',
        right: 'Beneath the Arctic permafrost lie vast reservoirs of methane.',
        why: '地点介词短语放句首引发完全倒装，真正主语是复数 reservoirs，谓语须用复数 lie。'
      },
      {
        wrong: 'Not only did the policy curbed congestion, but it also helped commerce.',
        right: 'Not only did the policy curb congestion, but it also revitalized commerce.',
        why: '助动词 did 提前后，后面的实义动词必须还原为原形 curb。'
      },
      {
        wrong: 'By no means technology should replace human mentorship.',
        right: 'By no means should technology replace human mentorship.',
        why: '否定介词短语 By no means 置于句首须部分倒装，情态动词 should 提前至主语前。'
      }
    ],
    examples: [
      {
        en: 'Promising as the technology is, its ethical boundaries require prudent regulation.',
        zh: '虽然这项技术前景广阔，但其伦理边界仍需审慎监管。',
        highlight: 'Promising as the technology is'
      },
      {
        en: 'Only by consistent practice can abstract grammar rules become intuition.',
        zh: '唯有通过持续实践，抽象的语法规则才能内化为语感。',
        highlight: 'Only by ... can'
      },
      {
        en: 'It is through cross-cultural exchange that implicit biases can be reflected upon.',
        zh: '正是在跨文化交流中，隐性偏见才得以被察觉与反思。',
        highlight: 'It is through ... that ... reflected upon'
      }
    ]
  },
  {
    id: 'ielts-subjunctive',
    tier: 'ielts',
    index: '02',
    title: '正式学术虚拟、独立主格与审慎论证',
    subtitle: 'Were...to / Should 倒装虚拟 · imperative / mandate 虚拟 · Without 含蓄虚拟 · 独立主格',
    tag: '学术核心',
    formula: 'Were sb. to do / Should sb. do（省略 if）；imperative/mandate that + (should) do；N + 非谓语',
    mnemonic: 'Were/Should 句首省 if 表将来假设，imperative/mandate 后接原形，前后主语不同且无连词用独立主格。',
    quickHint: 'Were/Should 省 if 虚拟；要求用原形；独立主格',
    signalWords: ['Were...to do', 'Should + S + do', 'It is imperative that', 'mandate that...be done', 'Without + n.', 'N + having been done'],
    pitfalls: [
      {
        wrong: 'The treaty mandates that carbon emissions be verify by auditors.',
        right: 'The treaty mandates that carbon emissions be verified by independent auditors.',
        why: 'mandate 后的虚拟被动语态是 (should) be + 过去分词（be verified），不能接动词原形。'
      },
      {
        wrong: 'A growing body of evidences suggest that sleep loss impairs memory.',
        right: 'A growing body of evidence suggests that sleep deprivation impairs memory.',
        why: 'evidence 不可数无复数；A growing body of evidence 作单数主语，谓语用 suggests。'
      },
      {
        wrong: 'The initial grant was exhausted, the lab had to seek private funding.',
        right: 'The initial grant having been exhausted, the lab had to seek private funding.',
        why: '两句之间只有逗号无连词不能双谓语；前句主语不同且已完成被动，须用独立主格。'
      }
    ],
    examples: [
      {
        en: 'Were policymakers to invest in public transit today, congestion would decline markedly.',
        zh: '若决策者今日加大公共交通投入，城市拥堵将显著缓解。',
        highlight: 'Were policymakers to invest'
      },
      {
        en: 'Should climate policies fail to take effect, coastal cities would face severe risks.',
        zh: '若气候政策未能及时落实，沿海城市将面临严峻风险。',
        highlight: 'Should climate policies fail'
      },
      {
        en: 'Without interdisciplinary collaboration, such complex challenges could scarcely be resolved.',
        zh: '如果没有跨学科合作，如此复杂的挑战难以破解。',
        highlight: 'Without ... could scarcely be resolved'
      }
    ]
  },
  {
    id: 'ielts-clauses',
    tier: 'ielts',
    index: '03',
    title: '学术定语从句、同位语与主语从句',
    subtitle: '量词 + of + which · within which 介词定语 · that 同位语 · in that 原因 · It is undeniable that',
    tag: '学术核心',
    formula: '先行词, most/several of which + 谓语；抽象名词 + that 完整句（同位语）；in that（在于）',
    mnemonic: '逗号后无连词不可用 of them 须用 of which；同位语从句成分完整只用 that；主句谓语紧盯核心主语。',
    quickHint: '逗号用 of which；同位语 that；in that 表因',
    signalWords: ['most / several of which', 'within / by which', 'hypothesis that', 'in that', 'It is undeniable that'],
    pitfalls: [
      {
        wrong: 'The report cites twelve case studies, several of them challenge wisdom.',
        right: 'The report cites twelve case studies, several of which challenge conventional wisdom.',
        why: '逗号不能直接连接两个独立句子，指物构成非限制性定语从句必须用 several of which。'
      },
      {
        wrong: 'The hypothesis which bilingualism delays decline has gained support.',
        right: 'The hypothesis that bilingualism delays cognitive decline has gained support.',
        why: '从句成分完整，是在解释 hypothesis 的具体内容，属于同位语从句，只能用 that。'
      },
      {
        wrong: 'The framework within which these algorithms operate require oversight.',
        right: 'The framework within which these algorithms operate requires transparent oversight.',
        why: '主句真正主语是单数 The framework（within which... 是修饰定语），谓语须用 requires。'
      }
    ],
    examples: [
      {
        en: 'The manuscript contains several annotations, most of which date back to the 16th century.',
        zh: '这份手稿包含数处批注，其中大部分可追溯至十六世纪。',
        highlight: 'most of which'
      },
      {
        en: 'The two studies differ fundamentally in that the former relies on longitudinal data.',
        zh: '两项研究的根本差异在于前者依赖纵向追踪数据。',
        highlight: 'in that'
      },
      {
        en: 'It is undeniable that early language exposure profoundly shapes cognitive flexibility.',
        zh: '不可否认的是，早期语言接触会深刻塑造认知灵活性。',
        highlight: 'It is undeniable that'
      }
    ]
  },
  {
    id: 'ielts-cohesion',
    tier: 'ielts',
    index: '04',
    title: '学术逻辑衔接、标点规范与地道搭配',
    subtitle: 'however 分号规则 · 规避逗号拼接 · albeit / whereas / While / Despite · 学术固定搭配',
    tag: '写作提分',
    formula: '主句; however, 主句；主句, whereas 主句；Despite + 名词短语；be conducive to + n./doing',
    mnemonic: 'however/furthermore 是副词前必用分号或句号；whereas/While 连分句；albeit 可直跟形容词。',
    quickHint: 'however 前用分号防拼接；Despite 零 of 接短语',
    signalWords: ['; however,', ', whereas', 'albeit + adj.', 'Despite + n.', 'at the expense of', 'conducive to / rather than'],
    pitfalls: [
      {
        wrong: 'Automation displaces routine tasks, however, it generates new jobs.',
        right: 'Automation displaces routine tasks; however, it also generates novel professions.',
        why: 'however 是副词而非连词，连接两个独立主句前必须用分号或句号，避免逗号拼接。'
      },
      {
        wrong: 'Despite of mounting fiscal pressure, but the city kept free libraries.',
        right: 'Despite mounting fiscal pressure, the city preserved free access to public libraries.',
        why: 'Despite 本身即介词，不能加 of，后接名词短语且主句不再连用 but。'
      },
      {
        wrong: 'Urban density lowers emissions, urban sprawl intensifies car use.',
        right: 'Urban density lowers per-capita emissions, whereas urban sprawl intensifies car dependency.',
        why: '两个独立主句不能仅靠一个逗号拼接，应使用对比连词 whereas 或分号连接。'
      }
    ],
    examples: [
      {
        en: 'The correlation, albeit statistically significant, does not automatically prove causation.',
        zh: '这种相关性尽管在统计学上显著，但并不自动证明因果关系。',
        highlight: 'albeit'
      },
      {
        en: 'A quiet, distraction-free environment is highly conducive to deep comprehension.',
        zh: '安静、无干扰的环境非常有助于深度理解。',
        highlight: 'conducive to'
      },
      {
        en: 'While digital tools enhance efficiency, they can never replace deep critical thinking.',
        zh: '尽管数字化工具提升了效率，它们却无法替代深度思考。',
        highlight: 'While ... can never replace'
      }
    ]
  }
];

// Exact 1:1 mapping for all 120 questions in GRAMMAR_BANK (`${tier}:${skillKind}:${index}` -> topicId)
const QUESTION_TOPIC_MAP = {
  // ===== JUNIOR (30) =====
  'junior:fill:0': 'junior-tenses',
  'junior:fill:1': 'junior-clauses',
  'junior:fill:2': 'junior-verbs',
  'junior:fill:3': 'junior-verbs',
  'junior:fill:4': 'junior-tenses',
  'junior:fill:5': 'junior-verbs',
  'junior:fill:6': 'junior-tenses',
  'junior:fill:7': 'junior-clauses',
  'junior:fill:8': 'junior-tenses',
  'junior:fill:9': 'junior-tenses',
  'junior:fill:10': 'junior-idioms',
  'junior:fill:11': 'junior-idioms',

  'junior:fix:0': 'junior-clauses',
  'junior:fix:1': 'junior-verbs',
  'junior:fix:2': 'junior-clauses',
  'junior:fix:3': 'junior-clauses',
  'junior:fix:4': 'junior-tenses',
  'junior:fix:5': 'junior-tenses',
  'junior:fix:6': 'junior-idioms',
  'junior:fix:7': 'junior-idioms',
  'junior:fix:8': 'junior-verbs',
  'junior:fix:9': 'junior-idioms',

  'junior:order:0': 'junior-verbs',
  'junior:order:1': 'junior-verbs',
  'junior:order:2': 'junior-clauses',
  'junior:order:3': 'junior-idioms',
  'junior:order:4': 'junior-verbs',
  'junior:order:5': 'junior-clauses',
  'junior:order:6': 'junior-verbs',
  'junior:order:7': 'junior-tenses',

  // ===== SENIOR (30) =====
  'senior:fill:0': 'senior-inversion',
  'senior:fill:1': 'senior-nonfinite',
  'senior:fill:2': 'senior-clauses',
  'senior:fill:3': 'senior-subjunctive',
  'senior:fill:4': 'senior-nonfinite',
  'senior:fill:5': 'senior-clauses',
  'senior:fill:6': 'senior-inversion',
  'senior:fill:7': 'senior-subjunctive',
  'senior:fill:8': 'senior-clauses',
  'senior:fill:9': 'senior-nonfinite',
  'senior:fill:10': 'senior-subjunctive',
  'senior:fill:11': 'senior-nonfinite',

  'senior:fix:0': 'senior-subjunctive',
  'senior:fix:1': 'senior-inversion',
  'senior:fix:2': 'senior-clauses',
  'senior:fix:3': 'senior-subjunctive',
  'senior:fix:4': 'senior-subjunctive',
  'senior:fix:5': 'senior-nonfinite',
  'senior:fix:6': 'senior-nonfinite',
  'senior:fix:7': 'senior-nonfinite',
  'senior:fix:8': 'senior-clauses',
  'senior:fix:9': 'senior-nonfinite',

  'senior:order:0': 'senior-inversion',
  'senior:order:1': 'senior-clauses',
  'senior:order:2': 'senior-nonfinite',
  'senior:order:3': 'senior-inversion',
  'senior:order:4': 'senior-nonfinite',
  'senior:order:5': 'senior-clauses',
  'senior:order:6': 'senior-subjunctive',
  'senior:order:7': 'senior-inversion',

  // ===== COLLEGE (30) =====
  'college:fill:0': 'college-nonfinite',
  'college:fill:1': 'college-inversion',
  'college:fill:2': 'college-clauses',
  'college:fill:3': 'college-logic',
  'college:fill:4': 'college-inversion',
  'college:fill:5': 'college-inversion',
  'college:fill:6': 'college-nonfinite',
  'college:fill:7': 'college-clauses',
  'college:fill:8': 'college-logic',
  'college:fill:9': 'college-inversion',
  'college:fill:10': 'college-nonfinite',
  'college:fill:11': 'college-logic',

  'college:fix:0': 'college-nonfinite',
  'college:fix:1': 'college-clauses',
  'college:fix:2': 'college-logic',
  'college:fix:3': 'college-logic',
  'college:fix:4': 'college-clauses',
  'college:fix:5': 'college-inversion',
  'college:fix:6': 'college-clauses',
  'college:fix:7': 'college-nonfinite',
  'college:fix:8': 'college-nonfinite',
  'college:fix:9': 'college-clauses',

  'college:order:0': 'college-inversion',
  'college:order:1': 'college-clauses',
  'college:order:2': 'college-clauses',
  'college:order:3': 'college-logic',
  'college:order:4': 'college-inversion',
  'college:order:5': 'college-inversion',
  'college:order:6': 'college-nonfinite',
  'college:order:7': 'college-nonfinite',

  // ===== IELTS (30) =====
  'ielts:fill:0': 'ielts-subjunctive',
  'ielts:fill:1': 'ielts-cohesion',
  'ielts:fill:2': 'ielts-cohesion',
  'ielts:fill:3': 'ielts-inversion',
  'ielts:fill:4': 'ielts-clauses',
  'ielts:fill:5': 'ielts-inversion',
  'ielts:fill:6': 'ielts-subjunctive',
  'ielts:fill:7': 'ielts-clauses',
  'ielts:fill:8': 'ielts-inversion',
  'ielts:fill:9': 'ielts-cohesion',
  'ielts:fill:10': 'ielts-cohesion',
  'ielts:fill:11': 'ielts-subjunctive',

  'ielts:fix:0': 'ielts-cohesion',
  'ielts:fix:1': 'ielts-clauses',
  'ielts:fix:2': 'ielts-inversion',
  'ielts:fix:3': 'ielts-cohesion',
  'ielts:fix:4': 'ielts-subjunctive',
  'ielts:fix:5': 'ielts-clauses',
  'ielts:fix:6': 'ielts-cohesion',
  'ielts:fix:7': 'ielts-inversion',
  'ielts:fix:8': 'ielts-subjunctive',
  'ielts:fix:9': 'ielts-clauses',

  'ielts:order:0': 'ielts-inversion',
  'ielts:order:1': 'ielts-cohesion',
  'ielts:order:2': 'ielts-subjunctive',
  'ielts:order:3': 'ielts-clauses',
  'ielts:order:4': 'ielts-inversion',
  'ielts:order:5': 'ielts-inversion',
  'ielts:order:6': 'ielts-cohesion',
  'ielts:order:7': 'ielts-subjunctive'
};

// Tailored ultra-short formula hints (<= 32 chars) per question key for instant in-battle / drill assistance
const QUESTION_QUICK_HINT_MAP = {
  // JUNIOR
  'junior:fill:0': 'since + 过去点 → 现在完成时 have done',
  'junior:fill:1': 'if 条件从句“主将从现”：从句一般现在时',
  'junior:fill:2': '名词与动作被动且已完成 → 过去分词作定语',
  'junior:fill:3': '固定搭配 advise sb. to do sth.',
  'junior:fill:4': 'neither...nor 连接主语遵循“就近原则”',
  'junior:fill:5': "红灯表绝对禁止用 mustn't；needn't 表不必",
  'junior:fill:6': 'Look! 提示动作正在发生 → 现在进行时',
  'junior:fill:7': '先行词被最高级修饰时，定语从句只用 that',
  'junior:fill:8': 'while 引导过去持续背景 → 过去进行时',
  'junior:fill:9': '主语被动 + ago 过去时间 → 一般过去被动',
  'junior:fill:10': '固定短语 depend on 表示“取决于……”',
  'junior:fill:11': 'smell/taste 等感官系动词后接形容词',

  'junior:fix:0': 'although 不配 but，because 不配 so',
  'junior:fix:1': 'It takes sb. + 时间 + to do sth.',
  'junior:fix:2': '宾语从句须用“连接词 + 主语 + 谓语”语序',
  'junior:fix:3': '“越……越……”：The + 比较级, the + 比较级',
  'junior:fix:4': '“某处有某物”用 There is/are，不用 have',
  'junior:fix:5': 'used to + 动词原形，形容词前保留 be',
  'junior:fix:6': '不说 very like，very much 置 like 宾语后',
  'junior:fix:7': '小地点 arrive at，大地点 in，reach 无 to',
  'junior:fix:8': 'too...to 主语作逻辑宾语，句末不重复 it',
  'junior:fix:9': 'advice 不可数，一条建议 a piece of advice',

  'junior:order:0': '动名词短语作主语视为单数，谓语用三单',
  'junior:order:1': 'look forward to 中 to 为介词，接 doing',
  'junior:order:2': 'so + 形容词 + that 从句表“如此……以致”',
  'junior:order:3': 'With the help of + 名词放句首，副词置句末',
  'junior:order:4': 'It is + adj. + to do（It 为形式主语）',
  'junior:order:5': '动名词作主语，not only...but also 连单数',
  'junior:order:6': 'sb. spends + 时间 + doing，频率状语置句末',
  'junior:order:7': 'as soon as 主将从现：主句 will 从句现在时',

  // SENIOR
  'senior:fill:0': 'Not only 放句首引导分句，前分句部分倒装',
  'senior:fill:1': '主语与动作被动关系 → 过去分词作状语',
  'senior:fill:2': '非限制性定语从句完整、缺地点 → 用 where',
  'senior:fill:3': 'It is high time that 从句用过去式表虚拟',
  'senior:fill:4': 'with + 宾语 + 过去分词（表被动已完成）',
  'senior:fill:5': '主语从句缺主语且表“……的事” → 用 What',
  'senior:fill:6': 'Hardly 句首倒装：Hardly had + S + done',
  'senior:fill:7': 'insist 表坚决要求，从句用 (should) 原形',
  'senior:fill:8': '定语从句修饰名词表“……的” → 用 whose',
  'senior:fill:9': 'be used to 表“习惯于”，介词 to 后接 doing',
  'senior:fill:10': '百分数 + of + 名词作主语，谓语随 of 后名词',
  'senior:fill:11': '主动且先于主句发生 → 现在分词 Having done',

  'senior:fix:0': 'the number of（数量）作主语，谓语用单数',
  'senior:fix:1': '强调句固定框架：It is/was + 强调项 + that',
  'senior:fix:2': '非限制性定语从句指代前文整句用 which',
  'senior:fix:3': '过去虚拟：If had done，主句 would have done',
  'senior:fix:4': '无 suggest sb. to do！从句用 (should) 原形',
  'senior:fix:5': '单句不可双谓语，主动面对用 Facing 作状语',
  'senior:fix:6': '主动语态使役动词 make sb. do sth.（无 to）',
  'senior:fix:7': '固定搭配 prevent sb./sth. from doing',
  'senior:fix:8': '句首指代后文整句的非限制性定语从句只用 As',
  'senior:fix:9': 'instead of 是介词短语，后接动名词或名词',

  'senior:order:0': 'Not until 放句首“主倒从不倒”，主句倒装',
  'senior:order:1': 'No matter how + adj./adv. + 主谓表让步',
  'senior:order:2': '过去分词作原因状语 + devote oneself to',
  'senior:order:3': 'It is...that 强调句 + make + O + adj.',
  'senior:order:4': 'With + 名词 + 现在分词（主动进行）作状语',
  'senior:order:5': 'such + a/an + adj. + 单数名词 + that 从句',
  'senior:order:6': '固定句型 It is no use doing sth.',
  'senior:order:7': 'Only + 状语从句放句首，主句情态动词倒装',

  // COLLEGE
  'college:fill:0': '介词化分词 Given + 名词 = “鉴于、考虑到”',
  'college:fill:1': '否定副词 Little 句首倒装：did + S + 原形',
  'college:fill:2': 'propose 建议类动词后从句用 (should) 原形',
  'college:fill:3': 'without doing 表示“在不……的前提下”',
  'college:fill:4': 'So + 形容词放句首倒装，谓语单复看后置主语',
  'college:fill:5': 'Had + S + done 省 if 虚拟，配 would have',
  'college:fill:6': '固定搭配 be likely to do（可加倍数词）',
  'college:fill:7': '副词/形容词 + as + 主谓 = 倒装让步“尽管”',
  'college:fill:8': '固定搭配 attribute A to B（把 A 归因于 B）',
  'college:fill:9': '过去事实 + otherwise 虚拟 → would have done',
  'college:fill:10': 'remain to be done 表“有待被……”',
  'college:fill:11': 'regardless of + 名词短语表示“无论、不顾”',

  'college:fix:0': '分词逻辑主语须与主句主语一致，避垂悬分词',
  'college:fix:1': '介词后指物定语从句只用 which，绝不用 that',
  'college:fix:2': '平行结构要求 and 连接的并列成分词性一致',
  'college:fix:3': '同类不可数名词比较用 that of，防对象错位',
  'college:fix:4': 'as well as / along with 主语遵循就远原则',
  'college:fix:5': '否定副词 Rarely 句首倒装：Rarely have + S',
  'college:fix:6': 'There be 后不可直接跟谓语，需加 who 从句',
  'college:fix:7': '“与……相比”主语被动，用分词 Compared with',
  'college:fix:8': 'be well worth doing（主动表被动，用 well）',
  'college:fix:9': '句首表“是否”的主语从句只用 Whether，不用 If',

  'college:order:0': 'Only + 介词短语放句首，主句情态动词倒装',
  'college:order:1': 'What is + adj. 主语从句 + is that 表语从句',
  'college:order:2': 'As 引导“随着……”时间从句 + 主句系表结构',
  'college:order:3': 'Despite 为介词，接名词短语且不与 but 连用',
  'college:order:4': 'Not only 句首前分句倒装，but also 正常语序',
  'college:order:5': 'So + 形容词放句首倒装 + that 结果状语从句',
  'college:order:6': 'Far from + doing（远非……反而……）表对比',
  'college:order:7': 'It is worth noting that + 完整观点从句',

  // IELTS
  'ielts:fill:0': 'Were + 主语 + to do 省略 if 正式将来虚拟',
  'ielts:fill:1': '让步连词 albeit 可直跟形容词短语表“尽管”',
  'ielts:fill:2': '学术短语 at the expense of 表“以……为代价”',
  'ielts:fill:3': 'Scarcely 句首倒装：Scarcely had...when',
  'ielts:fill:4': '逗号后非限制性定语从句指物：量词 + of which',
  'ielts:fill:5': 'Not only 倒装句后半句主语为单数 it，用三单',
  'ielts:fill:6': 'It is imperative that 从句用 (should) 原形',
  'ielts:fill:7': '连词 in that 意为“在于、因为”，引导原因从句',
  'ielts:fill:8': 'By no means 放句首，情态动词提前部分倒装',
  'ielts:fill:9': '固定学术搭配 be conducive to + 名词/动名词',
  'ielts:fill:10': 'rather than 连接平行成分表鲜明对比“而不是”',
  'ielts:fill:11': '异主语无连词，已完成被动用 having been done',

  'ielts:fix:0': 'however 是副词非连词，连接两主句前须用分号',
  'ielts:fix:1': '解释抽象名词内容的完整从句是同位语，只用 that',
  'ielts:fix:2': '地点短语放句首完全倒装，谓语单复看后置主语',
  'ielts:fix:3': '防逗号拼接，两独立主句对比用从属连词 whereas',
  'ielts:fix:4': 'mandate 虚拟从句被动：(should) be + 过去分词',
  'ielts:fix:5': '逗号后指代复数名词用 several of which 防拼接',
  'ielts:fix:6': 'Despite 即介词不加 of，接名词短语且不配 but',
  'ielts:fix:7': 'Not only did 后跟动词原形，后分句完整平行',
  'ielts:fix:8': 'evidence 不可数，A growing body of 谓语单数',
  'ielts:fix:9': 'within which 定语从句，主句谓语随单数主语',

  'ielts:order:0': '形容词前置 + as + 主语 + be 构成正式让步倒装',
  'ielts:order:1': 'stem from + not merely...but also 学术递进',
  'ielts:order:2': 'Without + 名词短语含蓄虚拟，主句 could 被动',
  'ielts:order:3': 'It is undeniable that + 学术论证主语从句',
  'ielts:order:4': 'It is through...that 强调途径；被动留 upon',
  'ielts:order:5': 'Only by + 名词短语放句首，主句情态动词倒装',
  'ielts:order:6': 'While 放句首引导温和让步对比，与主句转折',
  'ielts:order:7': 'Should + 主语 + 原形省略 if 表正式将来虚拟'
};

// Keyword matching rules used when resolving arbitrary / report / dynamic questions without a bank key
const POINT_KEYWORD_RULES = [
  // Junior
  { tier: 'junior', topicId: 'junior-tenses', re: /完成时|进行时|被动|就近|there be|used to|主将从现|as soon as/i },
  { tier: 'junior', topicId: 'junior-verbs', re: /不定式|动名词|分词|情态动词|take\/spend|spend|look forward|too\.\.\.to|It is \+ adj/i },
  { tier: 'junior', topicId: 'junior-clauses', re: /从句|连词|比较级|so\.\.\.that|not only/i },
  { tier: 'junior', topicId: 'junior-idioms', re: /介词|搭配|感官|系动词|very much|arrive|reach|不可数|advice|with the help/i },
  // Senior
  { tier: 'senior', topicId: 'senior-nonfinite', re: /非谓语|分词|with 复合|双谓语|be used to|make sb|prevent|instead of|devote/i },
  { tier: 'senior', topicId: 'senior-clauses', re: /定语从句|主语从句|让步|which 指代|As 引导|whose|such \+/i },
  { tier: 'senior', topicId: 'senior-inversion', re: /倒装|强调句|Not until|Only when|Hardly/i },
  { tier: 'senior', topicId: 'senior-subjunctive', re: /虚拟|主谓一致|insist|suggest|number of|百分数|It is no use/i },
  // College
  { tier: 'college', topicId: 'college-inversion', re: /倒装|虚拟|Little|Rarely|Only \+|Not only|So \+ adj|otherwise|Had/i },
  { tier: 'college', topicId: 'college-nonfinite', re: /分词|逻辑主语|Given|Compared|worth|likely|remain to|Far from/i },
  { tier: 'college', topicId: 'college-clauses', re: /从句|which|Whether|as well as|There be|As 时间|propose|as 引导倒装让步/i },
  { tier: 'college', topicId: 'college-logic', re: /介词|搭配|平行|指代|Despite|regardless|attribute|without/i },
  // IELTS
  { tier: 'ielts', topicId: 'ielts-inversion', re: /倒装|强调|Scarcely|By no means|Only by|Not only|完全倒装|形容词前置/i },
  { tier: 'ielts', topicId: 'ielts-subjunctive', re: /虚拟|独立主格|Were\.\.\.to|Should|imperative|mandate|Without|evidence/i },
  { tier: 'ielts', topicId: 'ielts-clauses', re: /从句|of which|within which|同位语|in that|undeniable/i },
  { tier: 'ielts', topicId: 'ielts-cohesion', re: /however|逗号拼接|albeit|whereas|Despite|While|conducive|rather than|merely|介词短语|搭配/i }
];

const TOPIC_BY_ID = new Map(GRAMMAR_TOPICS.map(t => [t.id, t]));
const TIER_BY_ID = new Map(GRAMMAR_TIERS.map(t => [t.id, t]));

let cachedAllQuestions = null;
let cachedPromptLookup = null;

function buildAllQuestionsCache() {
  if (cachedAllQuestions) return cachedAllQuestions;
  const result = [];
  const promptMap = new Map();
  const skillKinds = ['fill', 'fix', 'order'];

  for (const tierMeta of GRAMMAR_TIERS) {
    const tier = tierMeta.id;
    const bankTier = GRAMMAR_BANK[tier];
    if (!bankTier) continue;
    for (const skillKind of skillKinds) {
      const list = bankTier[skillKind] || [];
      list.forEach((q, index) => {
        const key = `${tier}:${skillKind}:${index}`;
        const topicId = QUESTION_TOPIC_MAP[key] || getTopicsByTier(tier)[0]?.id || GRAMMAR_TOPICS[0].id;
        const topic = TOPIC_BY_ID.get(topicId);
        const quickHint = QUESTION_QUICK_HINT_MAP[key] || topic?.quickHint || '先抓句子主干谓语，再核对时态与固定搭配';
        const meta = {
          ...q,
          key,
          tier,
          skillKind,
          index,
          topicId,
          quickHint
        };
        result.push(meta);
        const textSig = `${tier}::${String(q.prompt || q.zh || '').trim()}`;
        if (!promptMap.has(textSig)) promptMap.set(textSig, meta);
        const globalTextSig = String(q.prompt || q.zh || '').trim();
        if (globalTextSig && !promptMap.has(globalTextSig)) promptMap.set(globalTextSig, meta);
      });
    }
  }

  cachedAllQuestions = result;
  cachedPromptLookup = promptMap;
  return cachedAllQuestions;
}

export function getTierMeta(tierId) {
  return TIER_BY_ID.get(tierId) || TIER_BY_ID.get('college') || GRAMMAR_TIERS[0];
}

export function getTopicsByTier(tierId) {
  return GRAMMAR_TOPICS.filter(t => t.tier === tierId);
}

export function getTopicById(topicId) {
  if (!topicId) return null;
  return TOPIC_BY_ID.get(topicId) || null;
}

export function getAllQuestionsWithMeta() {
  return buildAllQuestionsCache();
}

export function getQuestionsByTopic(topicId) {
  if (!topicId) return [];
  return buildAllQuestionsCache().filter(q => q.topicId === topicId);
}

export function resolveTopicForQuestion(question, fallbackTier = 'college') {
  const safeTier = TIER_BY_ID.has(question?.tier)
    ? question.tier
    : (TIER_BY_ID.has(fallbackTier) ? fallbackTier : 'college');

  // 1. Direct topicId hit
  if (question && question.topicId && TOPIC_BY_ID.has(question.topicId)) {
    return TOPIC_BY_ID.get(question.topicId);
  }

  // 2. Exact bank key hit
  if (question && question.key && QUESTION_TOPIC_MAP[question.key]) {
    const mapped = TOPIC_BY_ID.get(QUESTION_TOPIC_MAP[question.key]);
    if (mapped) return mapped;
  }

  // 3. Exact prompt/zh match in bank
  if (question && (question.prompt || question.zh)) {
    buildAllQuestionsCache();
    const rawText = String(question.prompt || question.zh).trim();
    const tierHit = cachedPromptLookup.get(`${safeTier}::${rawText}`) || cachedPromptLookup.get(rawText);
    if (tierHit && TOPIC_BY_ID.has(tierHit.topicId)) {
      return TOPIC_BY_ID.get(tierHit.topicId);
    }
  }

  // 4. Keyword match on point (scoped to safeTier first, then global)
  const pointText = String(question?.point || '').trim();
  if (pointText) {
    // Dynamic contextual usage challenges map cleanly to verb/collocation topics of current tier
    if (/不定式搭配|情态动词\s*\+\s*原形/.test(pointText)) {
      const targetByTier = {
        junior: 'junior-verbs',
        senior: 'senior-nonfinite',
        college: 'college-nonfinite',
        ielts: 'ielts-cohesion'
      };
      const t = TOPIC_BY_ID.get(targetByTier[safeTier]);
      if (t) return t;
    }
    if (/高频介词搭配/.test(pointText)) {
      const targetByTier = {
        junior: 'junior-idioms',
        senior: 'senior-nonfinite',
        college: 'college-logic',
        ielts: 'ielts-cohesion'
      };
      const t = TOPIC_BY_ID.get(targetByTier[safeTier]);
      if (t) return t;
    }

    for (const rule of POINT_KEYWORD_RULES) {
      if (rule.tier === safeTier && rule.re.test(pointText)) {
        const t = TOPIC_BY_ID.get(rule.topicId);
        if (t) return t;
      }
    }
    for (const rule of POINT_KEYWORD_RULES) {
      if (rule.re.test(pointText)) {
        const t = TOPIC_BY_ID.get(rule.topicId);
        if (t) return t;
      }
    }
  }

  // 5. Fallback to first topic of safeTier
  return getTopicsByTier(safeTier)[0] || GRAMMAR_TOPICS[0] || null;
}

export function resolveQuickHintForQuestion(question, fallbackTier = 'college') {
  // 1. Existing non-empty quickHint on question object
  if (question && typeof question.quickHint === 'string' && question.quickHint.trim()) {
    return question.quickHint.trim();
  }

  // 2. Dynamic contextual usage micro-challenges (<= 38 chars)
  const pointText = String(question?.point || '').trim();
  if (/不定式搭配/.test(pointText)) {
    return 'hope/decide/plan 等词后接不定式 to + 动词原形';
  }
  if (/情态动词\s*\+\s*原形/.test(pointText)) {
    return '情态动词 can/must/should 等后必须跟动词原形';
  }
  if (/高频介词搭配/.test(pointText)) {
    return '按语境锁定动词/形容词固定介词搭配，避中式直译';
  }

  // 3. Exact bank key lookup
  if (question && question.key && QUESTION_QUICK_HINT_MAP[question.key]) {
    return QUESTION_QUICK_HINT_MAP[question.key];
  }

  // 4. Exact prompt/zh lookup in bank
  if (question && (question.prompt || question.zh)) {
    buildAllQuestionsCache();
    const safeTier = TIER_BY_ID.has(question?.tier)
      ? question.tier
      : (TIER_BY_ID.has(fallbackTier) ? fallbackTier : 'college');
    const rawText = String(question.prompt || question.zh).trim();
    const tierHit = cachedPromptLookup.get(`${safeTier}::${rawText}`) || cachedPromptLookup.get(rawText);
    if (tierHit && tierHit.quickHint) {
      return tierHit.quickHint;
    }
  }

  // 5. Fallback to resolved topic's quickHint (guaranteed non-empty)
  const topic = resolveTopicForQuestion(question, fallbackTier);
  if (topic && topic.quickHint) {
    return topic.quickHint;
  }

  return '先找句子主干谓语，再核对时态、语态与固定搭配';
}
