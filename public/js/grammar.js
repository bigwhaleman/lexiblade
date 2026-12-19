// Tiered English Grammar Question Bank for Skill Casting
// Modes:
// - fill: Quick grammar multiple-choice (Skill 1: Flash Slash)
// - fix: Grammar error spotting / accurate usage (Skill 2: Syntax Aegis)
// - order: Word-block sentence reordering (Skill 3: Ultimate Lexi-Meteor)

import {
  resolveTopicForQuestion,
  resolveQuickHintForQuestion
} from './grammar-curriculum.js';

export const GRAMMAR_BANK = {
  // Tier 1: Junior High (PEP Go for it!)
  junior: {
    fill: [
      {
        prompt: 'She ______ to the science museum twice since last autumn.',
        options: ['has been', 'went', 'goes', 'will go'],
        answer: 0,
        point: '现在完成时',
        explanation: '句中有 since + 过去时间点，主句应使用现在完成时 has/have + done。'
      },
      {
        prompt: 'If it ______ tomorrow, we will hold the English debate indoors.',
        options: ['rains', 'will rain', 'rained', 'is raining'],
        answer: 0,
        point: '主将从现',
        explanation: 'if 引导的条件状语从句遵循“主将从现”，从句用一般现在时表将来。'
      },
      {
        prompt: 'The bridge ______ by local engineers in 2019 is still very strong.',
        options: ['built', 'building', 'was built', 'to build'],
        answer: 0,
        point: '过去分词作定语',
        explanation: 'bridge 与 build 为被动关系且已完成，用过去分词 built 作后置定语。'
      },
      {
        prompt: 'My teacher advised me ______ a notebook for new vocabulary.',
        options: ['to keep', 'keeping', 'keep', 'kept'],
        answer: 0,
        point: '动词不定式搭配',
        explanation: '固定搭配 advise sb. to do sth. 表示“建议某人做某事”。'
      },
      {
        prompt: 'Neither Tom nor his classmates ______ late for morning reading.',
        options: ['are', 'is', 'was', 'be'],
        answer: 0,
        point: '就近原则',
        explanation: 'neither...nor... 连接主语时，谓语单复数与较近的主语 classmates 保持一致。'
      },
      {
        prompt: 'You ______ cross the street when the traffic light is red.',
        options: ["mustn't", "needn't", "don't have to", 'might not'],
        answer: 0,
        point: '情态动词辨析',
        explanation: "mustn't 表示“绝对禁止”，而 needn't 表示“不必”。"
      },
      {
        prompt: 'Look! The students ______ an experiment in the physics lab.',
        options: ['are doing', 'do', 'did', 'have done'],
        answer: 0,
        point: '现在进行时',
        explanation: '标志词 Look! 提示动作正在发生，应使用现在进行时 are doing。'
      },
      {
        prompt: 'This is the most inspiring documentary ______ I have ever watched.',
        options: ['that', 'which', 'who', 'what'],
        answer: 0,
        point: '定语从句关系词',
        explanation: '先行词被形容词最高级 the most inspiring 修饰时，关系代词只用 that。'
      },
      {
        prompt: 'While I ______ my English essay, the lights suddenly went out.',
        options: ['was writing', 'wrote', 'write', 'have written'],
        answer: 0,
        point: '过去进行时',
        explanation: 'while 引导过去某一动作正在进行的背景，主句为瞬间动作 went out，从句用 was writing。'
      },
      {
        prompt: 'These traditional paper lanterns ______ by local craftsmen over a century ago.',
        options: ['were made', 'made', 'are made', 'have made'],
        answer: 0,
        point: '一般过去时被动语态',
        explanation: '主语 lanterns 与 make 为被动关系，且时间状语为 over a century ago，用 were made。'
      },
      {
        prompt: 'Whether we hold the outdoor sports meet depends ______ the weekend weather.',
        options: ['on', 'in', 'at', 'with'],
        answer: 0,
        point: '固定搭配 depend on',
        explanation: '固定动词短语 depend on 表示“取决于……”，不可替换为 in/at/with。'
      },
      {
        prompt: 'The vegetable soup my grandmother cooked smells ______ and tastes even better.',
        options: ['delicious', 'deliciously', 'more deliciously', 'delight'],
        answer: 0,
        point: '感官系动词 + 形容词',
        explanation: 'smell、taste、look 等感官系动词后须接形容词作表语，不能用副词。'
      }
    ],
    fix: [
      {
        prompt: '选出语法完全正确的一项（避开中式常见错误）：',
        options: [
          'Although he was tired, he kept practicing English.',
          'Although he was tired, but he kept practicing English.',
          'Though he was tired, but he kept practicing English.',
          'Because he was tired, so he stopped early.'
        ],
        answer: 0,
        point: '连词不可并用',
        explanation: '英语中 although/though 不与 but 连用，because 不与 so 连用。'
      },
      {
        prompt: '选出关于“花费时间”表达完全正确的一项：',
        options: [
          'It took me ten minutes to master these ten words.',
          'It spent me ten minutes to master these ten words.',
          'I took ten minutes mastering these ten words.',
          'It cost me ten minutes to master these ten words.'
        ],
        answer: 0,
        point: 'take/spend/cost 辨析',
        explanation: 'It takes sb. + 时间 + to do sth. 是表示“花费时间做某事”的标准句型。'
      },
      {
        prompt: '选出宾语从句语序正确的一项：',
        options: [
          'Could you tell me where the library is?',
          'Could you tell me where is the library?',
          'Could you tell me where does the library?',
          'Could you tell me is where the library?'
        ],
        answer: 0,
        point: '宾语从句陈述语序',
        explanation: '宾语从句必须使用“连接词 + 主语 + 谓语”的陈述语序。'
      },
      {
        prompt: '选出比较级用法正确的一项：',
        options: [
          'The more you review, the better you will remember.',
          'More you review, better you will remember.',
          'The much you review, the good you will remember.',
          'The more you review, the best you will remember.'
        ],
        answer: 0,
        point: 'the + 比较级句型',
        explanation: '“越……越……”固定结构为 The + 比较级..., the + 比较级...。'
      },
      {
        prompt: '选出表示“某处有某物”完全正确的一项：',
        options: [
          'There are two science labs on the third floor.',
          'There have two science labs on the third floor.',
          'There is two science labs on the third floor.',
          'It has two science labs on the third floor.'
        ],
        answer: 0,
        point: 'there be 句型与 have 辨析',
        explanation: '表示“某处存在某物”应用 There is/are 句型，不可用 There have；主语 two science labs 为复数，故用 There are。'
      },
      {
        prompt: '选出表示“过去常常做某事”完全正确的一项：',
        options: [
          'My brother used to be afraid of speaking in public.',
          'My brother used to afraid of speaking in public.',
          'My brother was used to be afraid of speaking in public.',
          'My brother used to being afraid of speaking in public.'
        ],
        answer: 0,
        point: 'used to do 过去常常',
        explanation: 'used to + 动词原形表示“过去常常……”；形容词 afraid 前必须保留系动词 be。'
      },
      {
        prompt: '选出避开中式英语“very like”错误的地道句子：',
        options: [
          'I like reading English short stories very much.',
          'I very like reading English short stories.',
          'I like very much reading English short stories.',
          'I very much like to reading English short stories.'
        ],
        answer: 0,
        point: '中式英语排雷：like...very much',
        explanation: '英语中不能说 very like，程度副词 very much 应放在“like + 宾语”之后。'
      },
      {
        prompt: '选出关于“到达某地”介词搭配正确的一项：',
        options: [
          'We arrived at the train station twenty minutes before departure.',
          'We arrived to the train station twenty minutes before departure.',
          'We reached to the train station twenty minutes before departure.',
          'We got the train station twenty minutes before departure.'
        ],
        answer: 0,
        point: 'arrive / reach / get to 辨析',
        explanation: '小地点用 arrive at，大地点用 arrive in；reach 为及物动词不加 to，get 须配 to。'
      },
      {
        prompt: '选出“太……而不能……”句型完全正确的一项：',
        options: [
          'The box was too heavy for the little boy to carry alone.',
          'The box was too heavy for the little boy to carry it alone.',
          'The box was so heavy for the little boy to carry alone.',
          'The box was very heavy for the little boy to carry alone.'
        ],
        answer: 0,
        point: 'too...to 结构',
        explanation: 'too + adj. + (for sb.) + to do 表示“太……而不能……”，主语即不定式逻辑宾语时末尾不再重复 it。'
      },
      {
        prompt: '选出不可数名词搭配完全正确的一项：',
        options: [
          'Miss Li gave us a piece of useful advice on listening practice.',
          'Miss Li gave us a useful advice on listening practice.',
          'Miss Li gave us many useful advices on listening practice.',
          'Miss Li gave us an useful advice on listening practice.'
        ],
        answer: 0,
        point: '不可数名词 advice',
        explanation: 'advice 为不可数名词，不能加 a/an 或变复数 advices，表达“一条建议”须用 a piece of advice。'
      }
    ],
    order: [
      {
        zh: '每天坚持复习让我把单词记得更牢。',
        chunks: ['Reviewing', 'every day', 'helps me', 'remember words', 'much better.'],
        point: '动名词作主语',
        explanation: '动名词短语 Reviewing every day 作主语，谓语动词用第三人称单数 helps。'
      },
      {
        zh: '我期待尽快收到你的来信。',
        chunks: ['I am', 'looking forward', 'to hearing', 'from you', 'soon.'],
        point: 'look forward to + doing',
        explanation: 'look forward to 中的 to 是介词，后接动名词 hearing。'
      },
      {
        zh: '这本词典非常有用，我每天都会用它。',
        chunks: ['This dictionary', 'is so useful', 'that I', 'use it', 'every day.'],
        point: 'so...that 结果状语从句',
        explanation: 'so + 形容词 + that 从句，表示“如此……以至于……”。'
      },
      {
        zh: '在词典的帮助下，我能轻松读懂这篇短文。',
        chunks: ['With the help of', 'a dictionary,', 'I can read', 'this short passage', 'easily.'],
        point: 'with the help of 介词短语',
        explanation: 'With the help of... 意为“在……的帮助下”，副词 easily 置于句末修饰动词 read。'
      },
      {
        zh: '养成每天记单词的习惯非常重要。',
        chunks: ['It is', 'very important', 'to form', 'a habit of', 'learning words daily.'],
        point: 'It is + adj. + to do 句型',
        explanation: 'It 作形式主语，真正主语是不定式短语 to form a habit of doing sth.。'
      },
      {
        zh: '阅读不仅能扩大词汇量，还能提升语感。',
        chunks: ['Reading', 'not only', 'builds vocabulary,', 'but also', 'improves language sense.'],
        point: 'not only...but also 并列谓语',
        explanation: '动名词 Reading 作主语，not only...but also 连接两个第三人称单数谓语 builds 与 improves。'
      },
      {
        zh: '他每晚花二十分钟大声朗读英语。',
        chunks: ['He spends', 'twenty minutes', 'reading English', 'aloud', 'every evening.'],
        point: 'spend + 时间 + doing',
        explanation: 'spend + 时间 + (in) doing sth. 表示“花时间做某事”，频率状语 every evening 置句末。'
      },
      {
        zh: '我一到机场就会给你发消息。',
        chunks: ['I will', 'send you', 'a message', 'as soon as', 'I reach the airport.'],
        point: 'as soon as 主将从现',
        explanation: 'as soon as 引导时间状语从句遵循主将从现：主句用 will send，从句用一般现在时 reach。'
      }
    ]
  },

  // Tier 2: Senior High & NCE
  senior: {
    fill: [
      {
        prompt: 'Not only ______ the pronunciation, but he also memorized every example sentence.',
        options: ['did he master', 'he mastered', 'mastered he', 'has he'],
        answer: 0,
        point: '部分倒装',
        explanation: 'Not only 位于句首引导分句时，该分句需用部分倒装（助动词 did 提前）。'
      },
      {
        prompt: '______ from the top of the tower, the whole ancient city looks magnificent.',
        options: ['Seen', 'Seeing', 'To see', 'Having seen'],
        answer: 0,
        point: '非谓语作状语',
        explanation: '主语 the whole ancient city 与 see 是被动关系，因此用过去分词 Seen。'
      },
      {
        prompt: 'We reached the ancient ruins, ______ many rare relics had been preserved.',
        options: ['where', 'which', 'that', 'when'],
        answer: 0,
        point: '非限制性定语从句',
        explanation: '从句主谓完整，缺少地点状语（in the ruins），应用关系副词 where。'
      },
      {
        prompt: 'It is high time that we ______ concrete measures to protect biodiversity.',
        options: ['took', 'take', 'will take', 'have taken'],
        answer: 0,
        point: '虚拟语气',
        explanation: 'It is (high) time that... 从句常用过去式或 should + 动词原形表虚拟建议。'
      },
      {
        prompt: 'With all the tasks ______, the research team finally took a well-earned break.',
        options: ['completed', 'completing', 'to complete', 'complete'],
        answer: 0,
        point: 'with 复合结构',
        explanation: 'tasks 与 complete 为被动且已完成关系，用 with + 宾语 + 过去分词。'
      },
      {
        prompt: '______ surprised the judges most was her calm response under pressure.',
        options: ['What', 'That', 'Which', 'Whether'],
        answer: 0,
        point: '主语从句',
        explanation: '从句缺少主语且意为“……的事情”，必须用连接代词 What。'
      },
      {
        prompt: 'Hardly ______ the classroom when the bell rang for the debate.',
        options: ['had she entered', 'she had entered', 'did she enter', 'she entered'],
        answer: 0,
        point: 'Hardly...when 倒装',
        explanation: 'Hardly 放句首需用过去完成时部分倒装：Hardly had + 主语 + done... when...。'
      },
      {
        prompt: 'The scientist insisted that the experiment ______ repeated to verify the data.',
        options: ['be', 'was', 'is', 'would be'],
        answer: 0,
        point: 'insist 虚拟语气',
        explanation: 'insist 表示“坚决要求”时，宾语从句用 (should) + 动词原形，被动即 be repeated。'
      },
      {
        prompt: 'The museum ______ roof resembles a giant lotus attracts thousands of visitors daily.',
        options: ['whose', 'which', 'that', 'where'],
        answer: 0,
        point: '定语从句关系代词 whose',
        explanation: 'whose 在定语从句中作定语修饰名词 roof，表示“博物馆的屋顶”。'
      },
      {
        prompt: 'After living in London for a year, she is now used to ______ on the left.',
        options: ['driving', 'drive', 'drove', 'driven'],
        answer: 0,
        point: 'be used to + doing',
        explanation: 'be used to 中的 to 是介词，表示“习惯于……”，后须接动名词 driving。'
      },
      {
        prompt: 'More than seventy percent of Earth’s surface ______ covered by oceans.',
        options: ['is', 'are', 'were', 'have been'],
        answer: 0,
        point: '百分数主谓一致',
        explanation: '“百分数 + of + 名词”作主语时谓语与 of 后的名词一致，surface 为单数故用 is。'
      },
      {
        prompt: '______ for three hours without a break, the hikers paused beside a clear stream.',
        options: ['Having walked', 'Walked', 'To walk', 'Walk'],
        answer: 0,
        point: '现在分词完成式作状语',
        explanation: 'hikers 与 walk 为主动关系且动作发生在主句 paused 之前，应用 Having walked。'
      }
    ],
    fix: [
      {
        prompt: '选出主谓一致与修饰关系完全正确的一项：',
        options: [
          'The number of volunteers joining the clean-up has doubled this year.',
          'The number of volunteers joining the clean-up have doubled this year.',
          'A large number of volunteers joining the clean-up has doubled.',
          'The number of volunteers joined the clean-up has doubled.'
        ],
        answer: 0,
        point: 'the number of 主谓一致',
        explanation: 'the number of... 意为“……的数量”，中心词是 number，谓语必须用单数 has。'
      },
      {
        prompt: '选出强调句使用正确的一项：',
        options: [
          'It was persistent practice that turned his weakness into strength.',
          'It was persistent practice what turned his weakness into strength.',
          'It was persistent practice which turned his weakness into strength.',
          'That was persistent practice that turned his weakness into strength.'
        ],
        answer: 0,
        point: 'It is/was...that 强调句',
        explanation: '强调句固定框架为 It is/was + 被强调部分 + that/who...，不可用 what/which。'
      },
      {
        prompt: '选出非限制性定语从句正确的一项：',
        options: [
          'He finished the marathon in three hours, which amazed everyone.',
          'He finished the marathon in three hours, that amazed everyone.',
          'He finished the marathon in three hours, what amazed everyone.',
          'He finished the marathon in three hours, it amazed everyone.'
        ],
        answer: 0,
        point: 'which 指代整句',
        explanation: '非限制性定语从句指代前面整个主句内容时用 which，不能用 that，也不能用 it 逗号拼接。'
      },
      {
        prompt: '选出虚拟条件句（与过去事实相反）正确的一项：',
        options: [
          'If she had left earlier, she would have caught the express train.',
          'If she left earlier, she would have caught the express train.',
          'If she had left earlier, she would catch the express train.',
          'If she would leave earlier, she caught the express train.'
        ],
        answer: 0,
        point: '过去虚拟语气',
        explanation: '与过去事实相反：从句用 had done，主句用 would/could have done。'
      },
      {
        prompt: '选出关于 suggest 用法完全正确的一项：',
        options: [
          'The coach suggested that we focus on active recall every evening.',
          'The coach suggested us to focus on active recall every evening.',
          'The coach suggested to focus on active recall every evening.',
          'The coach suggested that we focused on active recall every evening.'
        ],
        answer: 0,
        point: 'suggest 搭配与虚拟语气',
        explanation: '英语中没有 suggest sb. to do 或 suggest to do；suggest 表“建议”接 that 从句时，从句谓语用 (should) + 动词原形。'
      },
      {
        prompt: '选出避免“一句双谓语”错误的规范句子：',
        options: [
          'Facing unexpected challenges, the team adjusted its strategy immediately.',
          'Faced unexpected challenges, the team adjusted its strategy immediately.',
          'Face unexpected challenges, the team adjusted its strategy immediately.',
          'The team faced unexpected challenges, adjusted its strategy immediately.'
        ],
        answer: 0,
        point: '非谓语避免双谓语',
        explanation: '一个单句不能用逗号直接连接两个谓语动词；主语 the team 与 face 为主动关系，应用现在分词 Facing 作状语（用过去分词须写作 Faced with）。'
      },
      {
        prompt: '选出使役动词 make 宾语补足语完全正确的一项：',
        options: [
          'The documentary made everyone realize the urgency of ocean conservation.',
          'The documentary made everyone to realize the urgency of ocean conservation.',
          'The documentary made everyone realized the urgency of ocean conservation.',
          'The documentary made everyone realizing the urgency of ocean conservation.'
        ],
        answer: 0,
        point: 'make sb. do sth.',
        explanation: '主动语态中使役动词 make 后接不带 to 的动词原形作宾补：make everyone realize。'
      },
      {
        prompt: '选出“阻止某人做某事”搭配准确的一项：',
        options: [
          'Heavy fog prevented the rescue helicopter from taking off on schedule.',
          'Heavy fog prevented the rescue helicopter to take off on schedule.',
          'Heavy fog prevented the rescue helicopter from take off on schedule.',
          'Heavy fog prevented the rescue helicopter taking off from schedule.'
        ],
        answer: 0,
        point: 'prevent...from doing',
        explanation: '固定结构 prevent sb./sth. from doing sth. 表示“阻止……做某事”，介词 from 后接动名词。'
      },
      {
        prompt: '选出句首非限制性定语从句完全正确的一项：',
        options: [
          'As is widely acknowledged, consistent reading builds deep language intuition.',
          'Which is widely acknowledged, consistent reading builds deep language intuition.',
          'That is widely acknowledged, consistent reading builds deep language intuition.',
          'What is widely acknowledged, consistent reading builds deep language intuition.'
        ],
        answer: 0,
        point: 'As 引导句首非限制性定语从句',
        explanation: '指代后面整句且位于句首时只能用 As（如 As is widely acknowledged），which 不能放在句首。'
      },
      {
        prompt: '选出 instead of 搭配完全正确的一项：',
        options: [
          'Instead of memorizing isolated lists, try using new words in real sentences.',
          'Instead of memorize isolated lists, try using new words in real sentences.',
          'Instead memorizing isolated lists, try using new words in real sentences.',
          'Instead of to memorize isolated lists, try using new words in real sentences.'
        ],
        answer: 0,
        point: 'instead of + 动名词',
        explanation: 'instead of 是介词短语，后面必须接名词或动名词 memorizing，不能接动词原形或不定式。'
      }
    ],
    order: [
      {
        zh: '直到亲眼见到遗迹，她才明白它的价值。',
        chunks: ['Not until', 'she saw', 'the ruins', 'did she realize', 'their value.'],
        point: 'Not until 句首倒装',
        explanation: 'Not until 置于句首时，主句（而非从句）使用部分倒装 did she realize。'
      },
      {
        zh: '无论面对多少困难，我们都不会放弃探索。',
        chunks: ['No matter', 'how many difficulties', 'we face,', 'we will never', 'give up exploring.'],
        point: '让步状语从句',
        explanation: 'No matter how + 形容词/副词 + 主谓，构成“无论多么……”让步状语从句。'
      },
      {
        zh: '被这个故事深深打动，他决定投身教育事业。',
        chunks: ['Deeply moved', 'by the story,', 'he decided', 'to devote himself', 'to education.'],
        point: '过去分词状语 + devote to',
        explanation: 'Deeply moved 表被动状态作原因状语；devote oneself to 中 to 为介词。'
      },
      {
        zh: '正是持续的自我测试让长期记忆成为可能。',
        chunks: ['It is', 'consistent self-testing', 'that makes', 'long-term retention', 'possible.'],
        point: 'It is...that 强调句',
        explanation: 'It is...that 强调主语 consistent self-testing；make + 宾语 + 形容词 possible 表“使……成为可能”。'
      },
      {
        zh: '随着考试临近，学生们意识到了专注复习的价值。',
        chunks: ['With the exam', 'approaching,', 'students realize', 'the value of', 'focused review.'],
        point: 'with 复合结构',
        explanation: 'With + 名词 + 现在分词 approaching 表伴随与时间推进，exam 与 approach 为主动进行关系。'
      },
      {
        zh: '这是一场如此精彩的演讲，所有听众都起立鼓掌。',
        chunks: ['It was', 'such an inspiring', 'speech that', 'every listener', 'stood up to applaud.'],
        point: 'such + a/an + adj. + n. + that',
        explanation: '修饰“冠词 + 形容词 + 可数名词单数”用 such an inspiring speech，引导 that 结果从句。'
      },
      {
        zh: '光为过去的失误后悔是没有用的。',
        chunks: ['It is', 'no use', 'regretting', 'the mistakes', 'made in the past.'],
        point: 'It is no use doing 句型',
        explanation: '固定句型 It is no use doing sth. 中 It 为形式主语，真正主语是动名词 regretting。'
      },
      {
        zh: '只有当你在语境中运用单词时，才能真正掌握它。',
        chunks: ['Only when', 'you use a word', 'in context', 'can you truly', 'master it.'],
        point: 'Only when 状语从句倒装',
        explanation: 'Only + 状语从句置于句首时，主句须部分倒装，将情态动词 can 提到主语 you 之前。'
      }
    ]
  },

  // Tier 3: CET-4 / CET-6 / Postgraduate
  college: {
    fill: [
      {
        prompt: '______ the rapid pace of automation, workers must continuously upgrade their skills.',
        options: ['Given', 'Giving', 'To give', 'Being given'],
        answer: 0,
        point: '介词化分词 Given',
        explanation: 'Given 意为“鉴于、考虑到”，可直接引导名词短语作条件或原因状语。'
      },
      {
        prompt: 'Little ______ that a single algorithm would transform the entire logistics industry.',
        options: ['did they anticipate', 'they anticipated', 'they did anticipate', 'anticipated they'],
        answer: 0,
        point: '否定副词倒装',
        explanation: '否定副词 Little 置于句首，句子必须部分倒装：did + 主语 + 动词原形。'
      },
      {
        prompt: 'The committee proposed that the funding allocation ______ transparently audited.',
        options: ['be', 'is', 'was', 'would be'],
        answer: 0,
        point: '建议类动词虚拟语气',
        explanation: 'propose/suggest/recommend 后的宾语从句用 (should) + 动词原形，被动即 be audited。'
      },
      {
        prompt: 'The new policy aims to foster innovation ______ compromising data privacy.',
        options: ['without', 'besides', 'except', 'despite'],
        answer: 0,
        point: '介词逻辑搭配',
        explanation: 'without doing 表示“在不损害……的前提下”，精准契合语境。'
      },
      {
        prompt: 'So compelling ______ the evidence that the skeptics immediately revised their model.',
        options: ['was', 'were', 'is', 'did'],
        answer: 0,
        point: 'So + adj. 倒装',
        explanation: 'So + 形容词放句首构成部分倒装；主语 evidence 为不可数名词，配单数 was。'
      },
      {
        prompt: 'Had the team conducted a pilot test, they ______ the bottleneck much earlier.',
        options: ['would have identified', 'would identify', 'identified', 'had identified'],
        answer: 0,
        point: '省略 if 的倒装虚拟',
        explanation: 'Had + 主语 + done 等价于 If + 主语 + had done，主句配 would have done。'
      },
      {
        prompt: 'The survey indicates that urban residents are twice as likely ______ public transit.',
        options: ['to use', 'using', 'used', 'use'],
        answer: 0,
        point: 'be likely to do',
        explanation: '固定结构 be likely to do sth.，前加倍数词 twice as likely to use。'
      },
      {
        prompt: 'Much ______ I admire his ambition, I remain cautious about the timeline.',
        options: ['as', 'although', 'however', 'despite'],
        answer: 0,
        point: 'as 引导倒装让步',
        explanation: '副词/形容词 + as + 主语 + 谓语 表示“尽管……”，此处 Much as = Although...very much。'
      },
      {
        prompt: 'Historians largely attribute the city’s rapid rise ______ its strategic deep-water port.',
        options: ['to', 'for', 'with', 'in'],
        answer: 0,
        point: '动词搭配 attribute...to',
        explanation: '固定搭配 attribute A to B 意为“把 A 归因于 B”，是四六级与考研阅读高频考点。'
      },
      {
        prompt: 'We missed the early shuttle; otherwise, we ______ the opening keynote on time.',
        options: ['would have attended', 'would attend', 'attended', 'had attended'],
        answer: 0,
        point: 'otherwise 含蓄虚拟语气',
        explanation: '前句为过去事实 missed，otherwise 引出与过去事实相反的假设，主句用 would have done。'
      },
      {
        prompt: 'Several critical details of the reform plan still remain ______ before the final vote.',
        options: ['to be clarified', 'clarifying', 'clarified', 'to clarify'],
        answer: 0,
        point: 'remain to be done',
        explanation: 'details 与 clarify 为被动关系且尚未完成，固定结构 remain to be done 表示“有待被……”。'
      },
      {
        prompt: 'The online archive remains accessible to all learners, ______ their geographic location.',
        options: ['regardless of', 'in case of', 'on account of', 'in addition to'],
        answer: 0,
        point: '固定介词短语 regardless of',
        explanation: 'regardless of 意为“无论、不顾”，后接名词短语作让步状语。'
      }
    ],
    fix: [
      {
        prompt: '选出学术写作中无“垂悬分词”错误的句子：',
        options: [
          'Having analyzed the dataset, the researchers noticed a clear upward trend.',
          'Having analyzed the dataset, a clear upward trend appeared.',
          'Analyzing the dataset, the conclusion became obvious immediately.',
          'To analyze the dataset accurately, the software must be updated.'
        ],
        answer: 0,
        point: '逻辑主语一致',
        explanation: '分词短语 Having analyzed 的逻辑主语必须与主句主语（the researchers）一致。'
      },
      {
        prompt: '选出介词 + 关系代词定语从句完全正确的一项：',
        options: [
          'This is the mechanism by which spaced repetition strengthens memory.',
          'This is the mechanism by that spaced repetition strengthens memory.',
          'This is the mechanism which spaced repetition strengthens memory.',
          'This is the mechanism by whom spaced repetition strengthens memory.'
        ],
        answer: 0,
        point: '介词 + which',
        explanation: '介词后指物只能用 which，绝对不能用 that。'
      },
      {
        prompt: '选出平行结构（Parallelism）最规范的学术句：',
        options: [
          'Effective learning requires clear goals, active recall, and timely feedback.',
          'Effective learning requires clear goals, recalling actively, and to get feedback.',
          'Effective learning requires clear goals, active recall, and getting timely feedback.',
          'Effective learning requires to set goals, active recall, and timely feedback.'
        ],
        answer: 0,
        point: '平行结构',
        explanation: '并列成分应保持词性结构一致：三个“形容词 + 名词”短语并列最地道。'
      },
      {
        prompt: '选出比较对象一致的规范表达：',
        options: [
          'The battery efficiency of the new chip surpasses that of its predecessor.',
          'The battery efficiency of the new chip surpasses its predecessor.',
          'The battery efficiency of the new chip surpasses those of its predecessor.',
          'The battery efficiency of the new chip is higher than it of its predecessor.'
        ],
        answer: 0,
        point: 'that 指代同类单数',
        explanation: '同类事物比较时，用 that 指代前面不可数名词 efficiency，避免错把效率和芯片本身比较。'
      },
      {
        prompt: '选出主谓一致完全符合学术英语规范的一项：',
        options: [
          'The professor, as well as her doctoral students, attends the annual symposium.',
          'The professor, as well as her doctoral students, attend the annual symposium.',
          'The professor, as well as her doctoral students, are attending the annual symposium.',
          'The professor, along with her doctoral students, were attending the annual symposium.'
        ],
        answer: 0,
        point: 'as well as 就远原则',
        explanation: '主语后接 as well as / along with 等插入短语时，谓语单复数由前面的核心主语（单数 The professor）决定，用单数 attends。'
      },
      {
        prompt: '选出否定副词置于句首时语序完全正确的一项：',
        options: [
          'Rarely have urban planners encountered such a rapid demographic shift.',
          'Rarely urban planners have encountered such a rapid demographic shift.',
          'Rarely did urban planners encountered such a rapid demographic shift.',
          'Rarely encountered urban planners such a rapid demographic shift.'
        ],
        answer: 0,
        point: '否定副词 Rarely 倒装',
        explanation: '否定副词 Rarely 置于句首时，主句须用部分倒装，将助动词 have 提前至主语 urban planners 之前。'
      },
      {
        prompt: '选出避开中式“There are many people think...”双谓语错误的一项：',
        options: [
          'There are many commuters who prefer cycling to driving during rush hour.',
          'There are many commuters prefer cycling to driving during rush hour.',
          'There have many commuters who prefer cycling to driving during rush hour.',
          'There are many commuters preferred cycling to driving during rush hour.'
        ],
        answer: 0,
        point: '避开 There be 双谓语',
        explanation: 'There are 已含谓语动词，后接动作须用定语从句 who prefer 或非谓语分词，不能直接再跟原形谓语。'
      },
      {
        prompt: '选出“与……相比”分词状语用法正确的一项：',
        options: [
          'Compared with last quarter, user retention rose by nearly eighteen percent.',
          'Comparing with last quarter, user retention rose by nearly eighteen percent.',
          'To compare with last quarter, user retention rose by nearly eighteen percent.',
          'Having compared with last quarter, user retention rose by nearly eighteen percent.'
        ],
        answer: 0,
        point: 'Compared with 作状语',
        explanation: '主语 user retention 与 compare 为被动关系，“与……相比”固定用过去分词短语 Compared with/to。'
      },
      {
        prompt: '选出关于 worth 用法完全地道的一项：',
        options: [
          'This longitudinal study is well worth reading for anyone interested in linguistics.',
          'This longitudinal study is well worth to read for anyone interested in linguistics.',
          'This longitudinal study is well worth being read for anyone interested in linguistics.',
          'This longitudinal study is very worth reading for anyone interested in linguistics.'
        ],
        answer: 0,
        point: 'be well worth doing',
        explanation: 'be worth 后须接动名词主动形式表被动意义，且修饰“很值得”用 well worth 而不用 very worth。'
      },
      {
        prompt: '选出主语从句引导词完全规范的一项：',
        options: [
          'Whether the pilot program scales nationwide depends on next month’s audit.',
          'If the pilot program scales nationwide depends on next month’s audit.',
          'That the pilot program scales nationwide or not depends on next month’s audit.',
          'What the pilot program scales nationwide depends on next month’s audit.'
        ],
        answer: 0,
        point: '句首主语从句只用 Whether',
        explanation: '表示“是否”的主语从句位于句首时只能用 Whether 引导，不可用 If。'
      }
    ],
    order: [
      {
        zh: '唯有通过主动回忆，我们才能把短期记忆转化为长期掌握。',
        chunks: ['Only through', 'active recall', 'can we turn', 'short-term memory', 'into mastery.'],
        point: 'Only + 状语倒装',
        explanation: 'Only + 介词短语放句首，主句需部分倒装：can we turn...。'
      },
      {
        zh: '令人瞩目的是，这项研究挑战了一个流行数十年的假设。',
        chunks: ['What is', 'remarkable', 'is that', 'the study challenges', 'a decades-old assumption.'],
        point: '主语从句 + 表语从句',
        explanation: 'What is remarkable 作主语从句，that 引导表语从句，是高分学术强调结构。'
      },
      {
        zh: '随着数据量呈指数级增长，高效筛选变得至关重要。',
        chunks: ['As data', 'grows exponentially,', 'efficient filtering', 'becomes', 'increasingly essential.'],
        point: 'As 时间/伴随从句',
        explanation: 'As 引导从句表“随着……”，搭配精确副词 exponentially 与 increasingly。'
      },
      {
        zh: '尽管资金有限，该实验室仍实现了重大技术突破。',
        chunks: ['Despite', 'limited funding,', 'the laboratory', 'still achieved', 'a major breakthrough.'],
        point: 'Despite 介词让步结构',
        explanation: 'Despite 是介词，后直接跟名词短语 limited funding，不接完整从句也不与 but 并用。'
      },
      {
        zh: '该框架不仅降低了成本，而且提升了可靠性。',
        chunks: ['Not only', 'does the framework', 'reduce costs,', 'but it also', 'enhances reliability.'],
        point: 'Not only...but also 倒装',
        explanation: 'Not only 放句首引发前分句部分倒装 does the framework reduce，后分句保持陈述语序。'
      },
      {
        zh: '这项发现如此具有突破性，以至于改写了整本教科书。',
        chunks: ['So groundbreaking', 'was the discovery', 'that it rewrote', 'the entire', 'textbook.'],
        point: 'So + adj. 倒装句',
        explanation: 'So + 形容词置于句首构成部分倒装 was the discovery，后接 that 引导结果状语从句。'
      },
      {
        zh: '人工智能远非取代人类，而是放大了我们的创造力。',
        chunks: ['Far from', 'replacing humans,', 'artificial intelligence', 'amplifies', 'our creativity.'],
        point: 'Far from doing 对比结构',
        explanation: 'Far from + 动名词意为“远非……反而……”，是四六级与学术写作极佳的辨证表达。'
      },
      {
        zh: '值得注意的是，跨语境练习能显著提升表达准确度。',
        chunks: ['It is', 'worth noting', 'that cross-context practice', 'sharply improves', 'expression accuracy.'],
        point: 'It is worth noting that 句式',
        explanation: 'It is worth noting that... 引导核心观点，适合清晰客观地引入研究或学习结论。'
      }
    ]
  },

  // Tier 4: IELTS / TOEFL Academic
  ielts: {
    fill: [
      {
        prompt: 'Were policymakers ______ in public transit today, urban congestion would decline markedly.',
        options: ['to invest', 'investing', 'invested', 'invest'],
        answer: 0,
        point: '将来虚拟倒装 Were...to',
        explanation: 'Were + 主语 + to do 等价于 If + 主语 + were to do，用于正式学术假设。'
      },
      {
        prompt: 'The correlation, ______ statistically significant, does not automatically prove causation.',
        options: ['albeit', 'despite', 'however', 'whereas'],
        answer: 0,
        point: '高分让步连词 albeit',
        explanation: 'albeit 意为“尽管”，后面可直接跟形容词短语（statistically significant），简洁高级。'
      },
      {
        prompt: 'A growing consensus holds that economic growth need not come ______ ecological stability.',
        options: ['at the expense of', 'in the light of', 'on behalf of', 'by means of'],
        answer: 0,
        point: '学术固定介词短语',
        explanation: 'at the expense of 意为“以……为代价”，雅思托福写作高频加分表达。'
      },
      {
        prompt: 'Scarcely ______ been published when researchers worldwide began replicating its findings.',
        options: ['had the paper', 'the paper had', 'has the paper', 'did the paper'],
        answer: 0,
        point: 'Scarcely...when 倒装',
        explanation: 'Scarcely 放句首配过去完成时倒装，表示“刚一……就……”。'
      },
      {
        prompt: 'The manuscript contains several annotations, most of ______ date back to the 16th century.',
        options: ['which', 'them', 'whom', 'that'],
        answer: 0,
        point: '量词 + of + which',
        explanation: '逗号连接两句无连词时须构成非限制性定语从句，用 most of which 而非 most of them。'
      },
      {
        prompt: 'Not only does renewable energy curb emissions, it also ______ energy security.',
        options: ['bolsters', 'bolstering', 'bolster', 'to bolster'],
        answer: 0,
        point: 'Not only...also 主谓一致',
        explanation: '后半句主语为单数 it，与前句一般现在时并列，谓语用第三人称单数 bolsters。'
      },
      {
        prompt: 'It is imperative that municipal authorities ______ aging water infrastructure without delay.',
        options: ['upgrade', 'upgraded', 'upgrading', 'will upgrade'],
        answer: 0,
        point: 'It is imperative that 虚拟语气',
        explanation: 'It is imperative/essential/vital that... 从句使用 (should) + 动词原形表正式建议或要求。'
      },
      {
        prompt: 'The two studies differ fundamentally ______ the former relies on longitudinal data.',
        options: ['in that', 'for that', 'on that', 'by that'],
        answer: 0,
        point: '原因连词 in that',
        explanation: 'in that 意为“在于、因为”，可精准引导原因状语从句，是雅思托福写作高分连接词。'
      },
      {
        prompt: 'By no means ______ be viewed as a substitute for sustained human mentorship.',
        options: ['should technology', 'technology should', 'does technology', 'is technology'],
        answer: 0,
        point: 'By no means 否定倒装',
        explanation: '否定介词短语 By no means 置于句首须部分倒装，情态动词 should 提前至主语前。'
      },
      {
        prompt: 'A quiet, distraction-free environment is highly conducive ______ deep comprehension.',
        options: ['to', 'for', 'with', 'in'],
        answer: 0,
        point: '学术搭配 conducive to',
        explanation: '固定搭配 be conducive to + 名词/动名词 意为“有助于……”，介词只能用 to。'
      },
      {
        prompt: 'Long-term fluency hinges on active retrieval ______ passive re-reading of notes.',
        options: ['rather than', 'other than', 'more than', 'no less than'],
        answer: 0,
        point: '学术对比 rather than',
        explanation: 'rather than 连接平行名词短语表示“而不是”，鲜明对比主动回忆与被动重读。'
      },
      {
        prompt: 'The initial grant ______, the laboratory had to seek private sponsorship to continue.',
        options: ['having been exhausted', 'exhausting', 'to exhaust', 'was exhausted'],
        answer: 0,
        point: '独立主格完成被动式',
        explanation: '前后两句无连词且主语不同，grant 与 exhaust 为被动且已完成，用独立主格 having been exhausted。'
      }
    ],
    fix: [
      {
        prompt: '选出雅思/托福高分复合句中标点与连接完全正确的一项：',
        options: [
          'Automation displaces routine tasks; however, it also generates novel professions.',
          'Automation displaces routine tasks, however, it also generates novel professions.',
          'Automation displaces routine tasks, therefore, it generates novel professions.',
          'Although automation displaces routine tasks; it generates novel professions.'
        ],
        answer: 0,
        point: 'however 分号规则',
        explanation: 'however 是副词而非连词，连接两个独立主句时前面须用分号或句号，不可只用逗号（逗号拼接错误）。'
      },
      {
        prompt: '选出同位语从句引导词正确的一项：',
        options: [
          'The hypothesis that bilingualism delays cognitive decline has gained empirical support.',
          'The hypothesis which bilingualism delays cognitive decline has gained empirical support.',
          'The hypothesis what bilingualism delays cognitive decline has gained empirical support.',
          'The hypothesis where bilingualism delays cognitive decline has gained empirical support.'
        ],
        answer: 0,
        point: '同位语从句 that',
        explanation: '从句成分完整，解释说明 hypothesis 的具体内容，必须用同位语从句引导词 that。'
      },
      {
        prompt: '选出倒装与主谓一致完全正确的一项：',
        options: [
          'Beneath the Arctic permafrost lie vast reservoirs of trapped methane.',
          'Beneath the Arctic permafrost lies vast reservoirs of trapped methane.',
          'Beneath the Arctic permafrost laying vast reservoirs of trapped methane.',
          'Beneath the Arctic permafrost does vast reservoirs of trapped methane lie.'
        ],
        answer: 0,
        point: '地点状语完全倒装',
        explanation: '地点介词短语放句首引起完全倒装，真正主语是复数 reservoirs，谓语用复数 lie。'
      },
      {
        prompt: '选出学术写作中无“逗号拼接（Comma Splice）”错误的一项：',
        options: [
          'Urban density lowers per-capita emissions, whereas urban sprawl intensifies car dependency.',
          'Urban density lowers per-capita emissions, urban sprawl intensifies car dependency.',
          'Urban density lowers per-capita emissions, furthermore, urban sprawl intensifies car dependency.',
          'Whereas urban density lowers per-capita emissions, but urban sprawl intensifies car dependency.'
        ],
        answer: 0,
        point: '规避逗号拼接与 whereas 对比',
        explanation: '两个独立主句不能仅用逗号或逗号加副词 furthermore 连接；使用从属连词 whereas 引导对比分句才合规范。'
      },
      {
        prompt: '选出正式学术文本中虚拟语气与被动语态完全准确的一项：',
        options: [
          'The treaty mandates that carbon emissions be verified by independent auditors.',
          'The treaty mandates that carbon emissions be verify by independent auditors.',
          'The treaty mandates carbon emissions be verifying by independent auditors.',
          'The treaty mandates that carbon emissions should verified by independent auditors.'
        ],
        answer: 0,
        point: 'mandate 虚拟语气被动式',
        explanation: 'mandate/require/demand 表强制要求时，that 从句用 (should) + 动词原形表虚拟，被动语态为 (should) be verified。'
      },
      {
        prompt: '选出“量词 + of + which/whom”非限制性定语从句完全正确的一项：',
        options: [
          'The report cites twelve case studies, several of which challenge conventional wisdom.',
          'The report cites twelve case studies, several of them challenge conventional wisdom.',
          'The report cites twelve case studies, several of that challenge conventional wisdom.',
          'The report cites twelve case studies, several of whom challenge conventional wisdom.'
        ],
        answer: 0,
        point: 'several of which 定语从句',
        explanation: '逗号后指代物（case studies）构成非限制性定语从句须用 several of which，不可用 of them（逗号拼接）或 of that/whom。'
      },
      {
        prompt: '选出 Despite 让步结构完全规范的一项：',
        options: [
          'Despite mounting fiscal pressure, the city preserved free access to public libraries.',
          'Despite of mounting fiscal pressure, the city preserved free access to public libraries.',
          'Despite fiscal pressure mounted, the city preserved free access to public libraries.',
          'Despite mounting fiscal pressure, but the city preserved free access to public libraries.'
        ],
        answer: 0,
        point: 'Despite 零 of 与短语宾语',
        explanation: 'Despite 本身即介词，不能加 of，后接名词短语且主句不能再连用 but。'
      },
      {
        prompt: '选出 Not only 倒装与平行结构完全准确的一项：',
        options: [
          'Not only did the policy curb congestion, but it also revitalized local commerce.',
          'Not only the policy curbed congestion, but it also revitalized local commerce.',
          'Not only did the policy curbed congestion, but it also revitalized local commerce.',
          'Not only did the policy curb congestion, but also revitalizing local commerce.'
        ],
        answer: 0,
        point: 'Not only 倒装与动词形态',
        explanation: 'Not only 句首触发助动词 did 提前，后跟动词原形 curb，后分句保持完整主谓平行。'
      },
      {
        prompt: '选出学术英语中客观审慎（Hedging）且语法无误的一项：',
        options: [
          'A growing body of evidence suggests that sleep deprivation impairs memory consolidation.',
          'A growing body of evidences suggest that sleep deprivation impairs memory consolidation.',
          'More and more evidence are suggesting that sleep deprivation impairs memory consolidation.',
          'A growing body of evidence suggests that sleep deprivation impairing memory consolidation.'
        ],
        answer: 0,
        point: '不可数名词 evidence 与学术论证',
        explanation: 'evidence 为不可数名词，搭配 A growing body of evidence 作单数主语，谓语用第三人称单数 suggests。'
      },
      {
        prompt: '选出“介词 + which”学术定语从句完全规范的一项：',
        options: [
          'The framework within which these algorithms operate requires transparent oversight.',
          'The framework within that these algorithms operate requires transparent oversight.',
          'The framework which these algorithms operate requires transparent oversight.',
          'The framework within which these algorithms operate require transparent oversight.'
        ],
        answer: 0,
        point: 'within which 与主句主谓一致',
        explanation: 'operate within the framework 转为定语从句须用 within which；主句主语为单数 framework，谓语用 requires。'
      }
    ],
    order: [
      {
        zh: '虽然这项技术前景广阔，但其伦理边界仍需审慎监管。',
        chunks: ['Promising', 'as the technology is,', 'its ethical boundaries', 'still require', 'prudent regulation.'],
        point: '形容词前置 as 倒装',
        explanation: 'Promising as the technology is = Although the technology is promising，雅思写作 7.5+ 经典句式。'
      },
      {
        zh: '这一现象的根源不仅在于资源稀缺，更在于分配失衡。',
        chunks: ['This phenomenon', 'stems not merely', 'from scarcity,', 'but also from', 'unequal distribution.'],
        point: 'not merely...but also',
        explanation: 'stem from（源于）搭配 not merely...but also...，形成精准学术递进。'
      },
      {
        zh: '如果没有跨学科合作，如此复杂的气候挑战难以破解。',
        chunks: ['Without', 'interdisciplinary collaboration,', 'such complex', 'climate challenges', 'could scarcely be resolved.'],
        point: '含蓄虚拟语气 Without',
        explanation: 'Without + 名词短语替代 if 条件句，主句用 could scarcely be resolved 构成含蓄虚拟。'
      },
      {
        zh: '不可否认的是，早期语言接触会深刻塑造认知灵活性。',
        chunks: ['It is undeniable', 'that early', 'language exposure', 'profoundly shapes', 'cognitive flexibility.'],
        point: 'It is undeniable that 主语从句',
        explanation: 'It is undeniable that... 是雅思托福论证常用客观起手式，配副词 profoundly 增强学术表达力。'
      },
      {
        zh: '正是在跨文化交流中，隐性偏见才得以被察觉与反思。',
        chunks: ['It is through', 'cross-cultural exchange', 'that implicit biases', 'can be recognized', 'and reflected upon.'],
        point: '强调介词短语 + 被动短语动词',
        explanation: 'It is through...that 强调途径状语；reflect upon 在被动语态中须保留介词 upon。'
      },
      {
        zh: '唯有通过持续实践，抽象的语法规则才能内化为语感。',
        chunks: ['Only by', 'consistent practice', 'can abstract', 'grammar rules', 'become intuition.'],
        point: 'Only by 倒装句',
        explanation: 'Only by + 名词短语置于句首引发主句部分倒装，情态动词 can 提前。'
      },
      {
        zh: '尽管数字化工具提升了效率，它们却无法替代深度思考。',
        chunks: ['While digital tools', 'enhance efficiency,', 'they can never', 'replace', 'deep critical thinking.'],
        point: 'While 让步对比从句',
        explanation: 'While 放句首引出温和让步，与主句形成严谨学术转折。'
      },
      {
        zh: '若气候政策未能及时落实，沿海城市将面临严峻风险。',
        chunks: ['Should climate policies', 'fail to take effect,', 'coastal cities', 'would face', 'severe risks.'],
        point: 'Should 倒装将来虚拟',
        explanation: 'Should + 主语 + 动词原形省略了 if，表示对将来较低可能性的正式假设。'
      }
    ]
  }
};

export function getGrammarTierForTextbook(textbookId) {
  if (textbookId === 'pep-junior') return 'junior';
  if (textbookId === 'pep-senior' || textbookId === 'nce') return 'senior';
  if (textbookId === 'ielts') return 'ielts';
  return 'college';
}

const VALID_SKILL_KINDS = ['fill', 'fix', 'order'];

function normalizeAllowedKeys(allowedKeys) {
  if (!allowedKeys) return null;
  if (allowedKeys instanceof Set) {
    return allowedKeys.size > 0 ? allowedKeys : null;
  }
  if (Array.isArray(allowedKeys) && allowedKeys.length > 0) {
    return new Set(allowedKeys);
  }
  return null;
}

function collectAllowedBankItems(allowedSet, filterTier = null, filterKind = null) {
  const items = [];
  if (!allowedSet) return items;
  for (const rawKey of allowedSet) {
    if (typeof rawKey !== 'string') continue;
    const parts = rawKey.split(':');
    if (parts.length !== 3) continue;
    const [kTier, kKind, idxStr] = parts;
    const idx = Number(idxStr);
    if (!Number.isInteger(idx) || idx < 0) continue;
    if (filterTier && kTier !== filterTier) continue;
    if (filterKind && kKind !== filterKind) continue;
    const q = GRAMMAR_BANK[kTier]?.[kKind]?.[idx];
    if (q) {
      items.push({ q, key: rawKey, tier: kTier, skillKind: kKind });
    }
  }
  return items;
}

export function pickGrammarQuestion(tier, skillKind, usedKeys = new Set(), options = {}) {
  const safeTier = GRAMMAR_BANK[tier] ? tier : 'college';
  const safeKind = VALID_SKILL_KINDS.includes(skillKind) ? skillKind : 'fill';
  const allowedSet = normalizeAllowedKeys(options && options.allowedKeys);

  let candidates = [];
  if (allowedSet) {
    // 1. Exact tier + skillKind intersection
    candidates = collectAllowedBankItems(allowedSet, safeTier, safeKind);
    // 2. Cross-tier same skillKind (e.g., player locked a topic in another tier)
    if (candidates.length === 0) {
      candidates = collectAllowedBankItems(allowedSet, null, safeKind);
    }
    // 3. Same tier any skillKind inside allowedKeys
    if (candidates.length === 0) {
      candidates = collectAllowedBankItems(allowedSet, safeTier, null);
    }
    // 4. Any tier / any skillKind inside allowedKeys
    if (candidates.length === 0) {
      candidates = collectAllowedBankItems(allowedSet, null, null);
    }
  }

  // Graceful fallback to full tier+skillKind bank pool
  if (candidates.length === 0) {
    const bank = GRAMMAR_BANK[safeTier] || GRAMMAR_BANK.college;
    const list = bank[safeKind] || bank.fill;
    candidates = list.map((q, idx) => ({
      q,
      key: `${safeTier}:${safeKind}:${idx}`,
      tier: safeTier,
      skillKind: safeKind
    }));
  }

  const unused = candidates.filter(item => !usedKeys || !usedKeys.has(item.key));
  const pool = unused.length > 0 ? unused : candidates;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  if (usedKeys && typeof usedKeys.add === 'function') {
    usedKeys.add(chosen.key);
  }

  const resolvedTopic = resolveTopicForQuestion(
    { ...chosen.q, key: chosen.key, tier: chosen.tier, skillKind: chosen.skillKind },
    chosen.tier
  );
  const topicId = resolvedTopic ? resolvedTopic.id : null;
  const quickHint = resolveQuickHintForQuestion(
    { ...chosen.q, key: chosen.key, tier: chosen.tier, skillKind: chosen.skillKind, topicId },
    chosen.tier
  );

  if (chosen.skillKind === 'order') {
    const shuffled = [...chosen.q.chunks]
      .map((text, idx) => ({ text, idx, sort: Math.random() }))
      .sort((a, b) => a.sort - b.sort);
    // Ensure not already identical order if >2 items
    if (shuffled.every((x, i) => x.idx === i) && shuffled.length > 2) {
      [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
    }
    return {
      ...chosen.q,
      key: chosen.key,
      tier: chosen.tier,
      skillKind: chosen.skillKind,
      topicId,
      quickHint,
      shuffled
    };
  }

  // Shuffle multiple-choice options while tracking correct answer index
  const indexed = chosen.q.options.map((text, i) => ({ text, isCorrect: i === chosen.q.answer }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  return {
    ...chosen.q,
    key: chosen.key,
    tier: chosen.tier,
    skillKind: chosen.skillKind,
    topicId,
    quickHint,
    options: indexed.map(o => o.text),
    answer: indexed.findIndex(o => o.isCorrect)
  };
}

// ---------- V9 Context Cloze & Contextual Grammar Challenge Helpers ----------

const PLACEHOLDER_EXAMPLE_RE = /^Master the word\s+["'“”]?[^"'“”]+["'“”]?\s+to forge your blade\.?$/i;

function escapeRegex(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stableWordHash(word) {
  let h = 0;
  const s = String(word || '').toLowerCase();
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  return h;
}

function normalizePrimaryPos(rawPos) {
  const p = String(rawPos || '').toLowerCase();
  if (/\bprep\b|prep\./.test(p)) return 'prep';
  if (/\badv\b|adv\./.test(p)) return 'adv';
  if (/\badj\b|adj\./.test(p)) return 'adj';
  if (/\bv[it]?\b|v[it]?\./.test(p)) return 'v';
  if (/\bn\b|n\./.test(p)) return 'n';
  if (/\bconj\b|conj\./.test(p)) return 'conj';
  return 'n';
}

function cleanZhMeaning(zh) {
  const s = String(zh || '').replace(/[（(].*?[)）]/g, '').trim();
  const first = s.split(/[；;，,、]/)[0]?.trim();
  return first || s || '该词';
}

function indefiniteArticleFor(word) {
  const w = String(word || '').trim().toLowerCase();
  if (!w) return 'a';
  if (/^(uni|use|usu|euro|one|once)/.test(w)) return 'a';
  if (/^(honest|hour|heir|honor|honour)/.test(w)) return 'an';
  return /^[aeiou]/.test(w) ? 'an' : 'a';
}

function buildInflectionVariants(word) {
  const base = String(word || '').trim().toLowerCase();
  if (!base) return [];
  const forms = new Set([base]);
  if (/^[a-z]+$/.test(base) && base.length >= 3) {
    forms.add(`${base}s`);
    forms.add(`${base}es`);
    forms.add(`${base}ed`);
    forms.add(`${base}d`);
    forms.add(`${base}ing`);
    forms.add(`${base}er`);
    forms.add(`${base}est`);
    forms.add(`${base}ly`);
    if (base.endsWith('e') && !base.endsWith('ee')) {
      const stem = base.slice(0, -1);
      forms.add(`${stem}ing`);
      forms.add(`${stem}ed`);
      forms.add(`${stem}er`);
      forms.add(`${stem}est`);
    }
    if (base.endsWith('y') && !/[aeiou]y$/.test(base)) {
      const stem = base.slice(0, -1);
      forms.add(`${stem}ies`);
      forms.add(`${stem}ied`);
      forms.add(`${stem}ier`);
      forms.add(`${stem}iest`);
      forms.add(`${stem}ily`);
    }
    const last = base[base.length - 1];
    if (/[bdgmnprt]$/.test(base) && /[aeiou][^aeiou]$/.test(base)) {
      forms.add(`${base}${last}ed`);
      forms.add(`${base}${last}ing`);
      forms.add(`${base}${last}er`);
      forms.add(`${base}${last}est`);
    }
  }
  return Array.from(forms).sort((a, b) => b.length - a.length);
}

function buildFallbackContextSentence(word, posType, zhCore) {
  const idx = stableWordHash(word);
  const art = indefiniteArticleFor(word);

  const templates = {
    v: [
      {
        en: `We should ${word} this matter carefully before making a final decision.`,
        zh: `在做最终决定之前，我们应当认真“${zhCore}”这件事。`
      },
      {
        en: `Consistent practice helps learners ${word} more effectively in real communication.`,
        zh: `持续练习有助于学习者在真实交流中更高效地“${zhCore}”。`
      },
      {
        en: `The team decided to ${word} the proposal after reviewing every detail.`,
        zh: `在审阅每个细节后，团队决定“${zhCore}”这项方案。`
      }
    ],
    n: [
      {
        en: `A deeper understanding of ${word} can make complex discussions much clearer.`,
        zh: `更深入地理解“${zhCore}”能让复杂的讨论清晰得多。`
      },
      {
        en: `During the seminar, everyone noticed how this ${word} shaped the final outcome.`,
        zh: `在研讨会上，大家都注意到这个“${zhCore}”如何影响了最终结果。`
      },
      {
        en: `In daily communication, choosing the right ${word} helps express ideas accurately.`,
        zh: `在日常交流中，选用恰当的“${zhCore}”有助于准确表达观点。`
      }
    ],
    adj: [
      {
        en: `She offered a remarkably ${word} perspective during the group discussion.`,
        zh: `她在小组讨论中提出了一个相当“${zhCore}”的视角。`
      },
      {
        en: `Staying ${word} under pressure is a valuable habit in both study and work.`,
        zh: `在压力下保持“${zhCore}”在学习和工作中都是宝贵的习惯。`
      },
      {
        en: `The report highlighted ${art} ${word} trend that deserves closer attention.`,
        zh: `这份报告强调了一个值得密切关注的“${zhCore}”趋势。`
      }
    ],
    adv: [
      {
        en: `He responded ${word}, earning immediate respect from the entire audience.`,
        zh: `他“${zhCore}”地作出了回应，立刻赢得了全场听众的尊重。`
      },
      {
        en: `The situation changed ${word} once the new policy took effect.`,
        zh: `新政策生效后，局势“${zhCore}”地发生了变化。`
      }
    ],
    prep: [
      {
        en: `They reached a clear agreement ${word} further delay despite tight schedules.`,
        zh: `尽管日程紧张，他们仍在“${zhCore}”的情况下达成了明确协议。`
      },
      {
        en: `Progress becomes much steadier ${word} clear goals and regular feedback.`,
        zh: `在明确目标和定期反馈的语境下（${zhCore}），进步会稳健得多。`
      }
    ],
    conj: [
      {
        en: `We kept refining the draft ${word} every sentence sounded natural and clear.`,
        zh: `我们不断打磨草稿（${zhCore}），让每一句话都自然清晰。`
      }
    ]
  };

  const list = templates[posType] || templates.n;
  return list[idx % list.length];
}

function getPosBaseHint(posType, rawPos) {
  const posLabel = String(rawPos || '').trim();
  switch (posType) {
    case 'v':
      return `${posLabel || 'v.'} 动词 · 注意谓语时态或不定式位置`;
    case 'adj':
      return `${posLabel || 'adj.'} 形容词 · 修饰名词或作系动词表语`;
    case 'adv':
      return `${posLabel || 'adv.'} 副词 · 修饰动词、形容词或全句`;
    case 'prep':
      return `${posLabel || 'prep.'} 介词 · 后接名词短语或动名词`;
    case 'conj':
      return `${posLabel || 'conj.'} 连词 · 衔接分句逻辑关系`;
    case 'n':
    default:
      return `${posLabel || 'n.'} 名词 · 注意冠词搭配与单复数`;
  }
}

function inspectContextStructure(sentenceMasked, posType) {
  const s = String(sentenceMasked || '');
  const idx = s.indexOf('________');
  if (idx === -1) return { structureCue: '', collocation: '' };

  const beforeRaw = s.slice(0, idx).trim();
  const afterRaw = s.slice(idx + '________'.length).trim();
  const prevWordMatch = beforeRaw.match(/([A-Za-z']+)$/);
  const prevWord = prevWordMatch ? prevWordMatch[1].toLowerCase() : '';
  const nextWordMatch = afterRaw.match(/^([A-Za-z']+)/);
  const nextWord = nextWordMatch ? nextWordMatch[1].toLowerCase() : '';

  let structureCue = '';
  let collocation = '';

  if (prevWord === 'to' && posType === 'v') {
    structureCue = '结构提醒：to + 动词原形（不定式）';
    collocation = 'to ___';
  } else if (['can', 'could', 'will', 'would', 'should', 'must', 'may', 'might'].includes(prevWord)) {
    structureCue = `结构提醒：情态动词 ${prevWord} + 动词原形`;
    collocation = `${prevWord} ___`;
  } else if (['a', 'an', 'the', 'this', 'that', 'our', 'your', 'their', 'my', 'his', 'her'].includes(prevWord)) {
    structureCue = posType === 'adj'
      ? `结构提醒：限定词 ${prevWord} + 形容词 + 名词`
      : `结构提醒：限定词 ${prevWord} + 名词核心`;
    collocation = nextWord && posType === 'adj' ? `${prevWord} ___ ${nextWord}` : `${prevWord} ___`;
  } else if (['in', 'on', 'at', 'for', 'of', 'with', 'by', 'from', 'without', 'about', 'into'].includes(prevWord)) {
    structureCue = `结构提醒：介词 ${prevWord} + 宾语成分`;
    collocation = `${prevWord} ___`;
  } else if (['is', 'are', 'was', 'were', 'be', 'become', 'became', 'stay', 'staying', 'remain', 'feel', 'look', 'looks', 'smell', 'smells'].includes(prevWord)) {
    structureCue = `结构提醒：系动词 ${prevWord} + 表语`;
    collocation = `${prevWord} ___`;
  }

  if (['to', 'with', 'in', 'on', 'for', 'of', 'from', 'at', 'by', 'about'].includes(nextWord)) {
    const postCue = `常与介词 ${nextWord} 连用`;
    structureCue = structureCue ? `${structureCue} · ${postCue}` : `结构提醒：${postCue}`;
    collocation = collocation ? `${collocation} ${nextWord}` : `___ ${nextWord}`;
  }

  return { structureCue, collocation };
}

export function buildWordContextCloze(weapon) {
  if (!weapon || !weapon.word) {
    return {
      sentenceMasked: '',
      sentenceFull: '',
      zh: '',
      grammarHint: '',
      collocation: ''
    };
  }

  const word = String(weapon.word).trim();
  const posType = normalizePrimaryPos(weapon.pos);
  const zhCore = cleanZhMeaning(weapon.zh);
  const rawExample = String(weapon.example || '').trim();
  const hasRealExample = rawExample.length > 0 && !PLACEHOLDER_EXAMPLE_RE.test(rawExample);

  let sentenceFull = '';
  let sentenceMasked = '';
  let zh = '';

  if (hasRealExample) {
    const variants = buildInflectionVariants(word);
    const pattern = new RegExp(`\\b(?:${variants.map(escapeRegex).join('|')})\\b`, 'i');
    if (pattern.test(rawExample)) {
      sentenceFull = rawExample;
      sentenceMasked = rawExample.replace(pattern, '________');
      zh = String(weapon.exampleZh || '').trim();
    }
  }

  if (!sentenceMasked) {
    const fallback = buildFallbackContextSentence(word, posType, zhCore);
    sentenceFull = fallback.en;
    const directRe = new RegExp(`\\b${escapeRegex(word)}\\b`, 'i');
    sentenceMasked = sentenceFull.replace(directRe, '________');
    zh = fallback.zh;
  }

  const baseHint = getPosBaseHint(posType, weapon.pos);
  const { structureCue, collocation: detectedCollocation } = inspectContextStructure(sentenceMasked, posType);
  const collocation = String(weapon.collocation || '').trim() || detectedCollocation || `${posType}. · ${word}`;
  const grammarHint = structureCue ? `${baseHint} · ${structureCue}` : baseHint;

  return {
    sentenceMasked,
    sentenceFull,
    zh,
    grammarHint,
    collocation
  };
}

function makeSimpleVerbForms(baseWord) {
  const w = String(baseWord || '').trim().toLowerCase();
  if (!/^[a-z]{3,}$/.test(w)) return null;
  let ing = `${w}ing`;
  let ed = `${w}ed`;
  if (w.endsWith('e') && !w.endsWith('ee')) {
    ing = `${w.slice(0, -1)}ing`;
    ed = `${w}d`;
  } else if (w.endsWith('y') && !/[aeiou]y$/.test(w)) {
    ed = `${w.slice(0, -1)}ied`;
  }
  return { base: w, ing, ed };
}

function shuffleChoices(options, correctIdx = 0) {
  const indexed = options.map((text, i) => ({ text, isCorrect: i === correctIdx }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }
  return {
    options: indexed.map(o => o.text),
    answer: indexed.findIndex(o => o.isCorrect)
  };
}

const COLLOCATION_PREPS = ['to', 'with', 'in', 'on', 'for', 'of', 'from', 'at', 'by'];

function tryBuildContextualUsageChallenge(activeWeapon, usedKeys, tier = 'college') {
  if (!activeWeapon || !activeWeapon.word) return null;
  const word = String(activeWeapon.word).trim().toLowerCase();
  const usageKey = `usage:${word}`;
  if (usedKeys && usedKeys.has(usageKey)) return null;

  const rawExample = String(activeWeapon.example || '').trim();
  if (!rawExample || PLACEHOLDER_EXAMPLE_RE.test(rawExample)) return null;
  const posType = normalizePrimaryPos(activeWeapon.pos);

  const attachUsageMeta = (qObj) => {
    const topic = resolveTopicForQuestion({ ...qObj, tier }, tier);
    const topicId = topic ? topic.id : null;
    const quickHint = resolveQuickHintForQuestion({ ...qObj, tier, topicId }, tier);
    return {
      ...qObj,
      key: usageKey,
      tier,
      topicId,
      quickHint
    };
  };

  // Pattern 1: Clear infinitive structure "<trigger> to <word>" (excluding "help" where bare infinitive is also valid)
  if (posType === 'v') {
    const infRe = new RegExp(`\\b(hope|hopes|hoped|try|tries|tried|plan|plans|planned|strive|strives|decide|decided|attempt|attempts|need|needs|want|wants|promise|promises|duty|courage|effort|way)\\s+(to\\s+${escapeRegex(word)})\\b`, 'i');
    const m = rawExample.match(infRe);
    const forms = makeSimpleVerbForms(word);
    if (m && forms) {
      const targetPhrase = m[2];
      const prompt = rawExample.replace(targetPhrase, '______');
      const { options, answer } = shuffleChoices([`to ${forms.base}`, forms.ing, forms.ed, forms.base], 0);
      if (usedKeys) usedKeys.add(usageKey);
      return attachUsageMeta({
        skillKind: 'fill',
        point: `不定式搭配 · ${m[1].toLowerCase()} to do`,
        prompt,
        zh: activeWeapon.exampleZh || '',
        options,
        answer,
        explanation: `${m[1]} 后常接动词不定式 to ${forms.base}，构成地道动词/名词搭配。`,
        contextWord: word,
        badgeLabel: '词法语境 · 破防'
      });
    }

    // Pattern 2: Modal verb + base verb "<modal> [not] <word>"
    const modalRe = new RegExp(`\\b(can|must|should|will|would|could|may|might)(\\s+not)?\\s+(${escapeRegex(word)})\\b`, 'i');
    const mm = rawExample.match(modalRe);
    if (mm && forms) {
      const modalText = `${mm[1]}${mm[2] || ''}`;
      const prompt = rawExample.replace(mm[0], `${modalText} ______`);
      const { options, answer } = shuffleChoices([forms.base, forms.ing, forms.ed, `to ${forms.base}`], 0);
      if (usedKeys) usedKeys.add(usageKey);
      return attachUsageMeta({
        skillKind: 'fill',
        point: `情态动词 + 原形 (${mm[1].toLowerCase()})`,
        prompt,
        zh: activeWeapon.exampleZh || '',
        options,
        answer,
        explanation: `情态动词 ${modalText} 后必须紧跟动词原形 ${forms.base}。`,
        contextWord: word,
        badgeLabel: '词法语境 · 破防'
      });
    }
  }

  // Pattern 3: High-frequency preposition collocation right after the target word (or 1 adverb later)
  const collocationPairs = [
    { re: new RegExp(`\\b(${escapeRegex(word)}(?:s|ed|ing)?)\\s+(to|with|from|on|in|for|of)\\b`, 'i') },
    { re: new RegExp(`\\b(${escapeRegex(word)}(?:s|ed|ing)?)\\s+[a-z]+ly\\s+(to|with|from|on|in|for|of)\\b`, 'i') }
  ];
  for (const rule of collocationPairs) {
    const cm = rawExample.match(rule.re);
    if (cm) {
      const correctPrep = cm[2].toLowerCase();
      // Only trigger for high-value verb/noun/adj collocations where preposition choice is grammatical
      const distractors = COLLOCATION_PREPS.filter(p => p !== correctPrep).slice(0, 3);
      if (distractors.length === 3) {
        const matchedSlice = cm[0];
        const replacedSlice = matchedSlice.replace(new RegExp(`\\b${escapeRegex(cm[2])}$`, 'i'), '______');
        const prompt = rawExample.replace(matchedSlice, replacedSlice);
        const { options, answer } = shuffleChoices([correctPrep, ...distractors], 0);
        if (usedKeys) usedKeys.add(usageKey);
        return attachUsageMeta({
          skillKind: 'fill',
          point: `高频介词搭配 · ${word} ... ${correctPrep}`,
          prompt,
          zh: activeWeapon.exampleZh || '',
          options,
          answer,
          explanation: `结合当前例句语境，${cm[1]} 在此处与介词 ${correctPrep} 构成地道固定搭配。`,
          contextWord: word,
          badgeLabel: '词法搭配 · 破防'
        });
      }
    }
  }

  return null;
}

const BADGE_LABELS = {
  fill: '语境填空 · 破防',
  fix: '句式排雷 · 破防',
  order: '语序重组 · 破防'
};

const SKILL_KIND_WEIGHTS = {
  fill: 0.50,
  fix: 0.35,
  order: 0.15
};

function pickSkillKindFromAllowed(allowedSet, safeTier, preferredKind) {
  let items = collectAllowedBankItems(allowedSet, safeTier, null);
  if (items.length === 0) {
    items = collectAllowedBankItems(allowedSet, null, null);
  }
  const availableKinds = Array.from(new Set(items.map(it => it.skillKind)));
  if (availableKinds.length === 0) {
    return VALID_SKILL_KINDS.includes(preferredKind) ? preferredKind : 'fill';
  }
  if (VALID_SKILL_KINDS.includes(preferredKind) && availableKinds.includes(preferredKind)) {
    return preferredKind;
  }
  const totalWeight = availableKinds.reduce((sum, k) => sum + (SKILL_KIND_WEIGHTS[k] || 0.2), 0);
  let r = Math.random() * totalWeight;
  for (const k of availableKinds) {
    r -= (SKILL_KIND_WEIGHTS[k] || 0.2);
    if (r <= 0) return k;
  }
  return availableKinds[0];
}

export function pickContextualGrammarChallenge(
  tier,
  activeWeapon = null,
  usedKeys = new Set(),
  preferredKind = null,
  options = {}
) {
  const safeTier = GRAMMAR_BANK[tier] ? tier : 'college';
  const allowedSet = normalizeAllowedKeys(options && options.allowedKeys);

  // When allowedKeys is NOT active (normal 'all' mode) or usage is explicitly requested, allow contextual usage micro-questions
  if (activeWeapon && (preferredKind === 'usage' || (!allowedSet && !preferredKind && Math.random() < 0.30))) {
    const usageQ = tryBuildContextualUsageChallenge(activeWeapon, usedKeys, safeTier);
    if (usageQ) {
      return usageQ;
    }
  }

  let kind = preferredKind;
  if (allowedSet) {
    kind = pickSkillKindFromAllowed(allowedSet, safeTier, preferredKind);
  } else if (!VALID_SKILL_KINDS.includes(kind)) {
    const r = Math.random();
    kind = r < 0.50 ? 'fill' : (r < 0.85 ? 'fix' : 'order');
  }

  const baseQ = pickGrammarQuestion(safeTier, kind, usedKeys, { allowedKeys: allowedSet });
  const resolvedKind = baseQ.skillKind || kind;
  return {
    ...baseQ,
    skillKind: resolvedKind,
    prompt: baseQ.prompt || baseQ.zh || '',
    contextWord: activeWeapon && activeWeapon.word ? String(activeWeapon.word).trim().toLowerCase() : '',
    badgeLabel: BADGE_LABELS[resolvedKind] || '句法破壁'
  };
}
