// LexiBlade V9 — Scenario Studio Data (8 Real-World Scenarios × 5 Interactive Turns)
// Bridges isolated vocabulary & grammar with authentic communicative situations.

export const SCENARIO_CATEGORIES = [
  { id: 'all', label: '全部场景', enLabel: 'All' },
  { id: 'daily', label: '日常生活', enLabel: 'Daily Life' },
  { id: 'travel', label: '旅行出行', enLabel: 'Travel' },
  { id: 'campus', label: '校园留学', enLabel: 'Campus' },
  { id: 'workplace', label: '职场沟通', enLabel: 'Workplace' },
  { id: 'academic', label: '学术答辩', enLabel: 'Academic' }
];

export const SCENARIOS = [
  // =========================================================================
  // 1. INTERNATIONAL AIRPORT — FLIGHT REBOOKING & BAGGAGE TRACKING (L1-L2)
  // =========================================================================
  {
    id: 'airport-rebook',
    title: '国际机场 · 航班延误改签与行李追踪',
    enTitle: 'Flight Rebooking & Baggage Transfer',
    subtitle: '冷静应对航班延误，礼貌敲定替代航班、行李直挂与延误餐券',
    category: 'travel',
    categoryLabel: '旅行出行',
    level: 1,
    levelTag: 'L1-L2',
    durationMin: 4,
    linkedTextbooks: ['pep-junior', 'nce'],
    accentColor: '#4338CA',
    setting: '伦敦希思罗机场 T5 · 转机服务柜台',
    goal: '核对航班改签选项、确认托运行李直挂并礼貌申领延误餐食券',
    npcName: 'Claire Bennett',
    npcRole: 'Transfer Desk Agent · British Airways',
    npcInitials: 'CB',
    vocabWords: [
      {
        word: 'rebook',
        pos: 'v.',
        phonetic: '/ˌriːˈbʊk/',
        zh: '改签；重新预订',
        syllables: 're·book',
        tip: 're(再次) + book(预订) → 重新订票/改签',
        example: 'Could you help me rebook onto the next available flight to Edinburgh?',
        exampleZh: '请问您能帮我改签到下一班飞往爱丁堡的可用航班吗？',
        collocation: 'rebook onto the next available flight'
      },
      {
        word: 'delay',
        pos: 'n./v.',
        phonetic: '/dɪˈleɪ/',
        zh: '延误；推迟',
        syllables: 'de·lay',
        tip: '机场广播最高频词：flight delay（航班延误）',
        example: 'Because of the two-hour delay, I missed my connecting flight.',
        exampleZh: '由于延误了两小时，我错过了转机航班。',
        collocation: 'due to a weather delay'
      },
      {
        word: 'transfer',
        pos: 'v./n.',
        phonetic: '/trænsˈfɜːr/',
        zh: '转运；转机；转移',
        syllables: 'trans·fer',
        tip: 'trans(跨越) + fer(搬运) → 搬到另一班去 → 转运/转机',
        example: 'Will my checked luggage transfer automatically to the new flight?',
        exampleZh: '我的托运行李会自动转运到新航班吗？',
        collocation: 'transfer luggage automatically'
      },
      {
        word: 'luggage',
        pos: 'n.',
        phonetic: '/ˈlʌɡɪdʒ/',
        zh: '行李（不可数名词）',
        syllables: 'lug·gage',
        tip: '注意 luggage 不可数，不能加 s，件数用 a piece of luggage',
        example: 'Please keep your luggage tag until you collect your suitcase.',
        exampleZh: '请保留您的行李牌，直到取回行李箱为止。',
        collocation: 'checked luggage / carry-on luggage'
      },
      {
        word: 'boarding',
        pos: 'n.',
        phonetic: '/ˈbɔːrdɪŋ/',
        zh: '登机',
        syllables: 'board·ing',
        tip: 'board(登机) + ing → boarding pass 登机牌，boarding gate 登机口',
        example: 'Boarding starts forty minutes before departure at Gate B14.',
        exampleZh: 'B14 登机口将在起飞前四十分钟开始登机。',
        collocation: 'boarding pass / boarding time'
      },
      {
        word: 'voucher',
        pos: 'n.',
        phonetic: '/ˈvaʊtʃər/',
        zh: '代金券；凭证',
        syllables: 'vouch·er',
        tip: '机场延误常发的餐券叫 meal voucher，住宿券叫 hotel voucher',
        example: 'Passengers affected by the delay are eligible for a meal voucher.',
        exampleZh: '受延误影响的旅客有资格领取一张餐食券。',
        collocation: 'meal voucher / travel voucher'
      },
      {
        word: 'itinerary',
        pos: 'n.',
        phonetic: '/aɪˈtɪnəreri/',
        zh: '行程单；旅行路线',
        syllables: 'i·tin·er·ar·y',
        tip: '核心词根 itiner(行走) → 行程安排表',
        example: 'Could you email me the updated itinerary for my insurance claim?',
        exampleZh: '您能把更新后的行程单发到我邮箱以便保险理赔吗？',
        collocation: 'updated itinerary'
      }
    ],
    turns: [
      {
        id: 'airport-t1',
        type: 'cloze',
        npcLine: 'Good afternoon! Welcome to the transfer desk. How can I help you today?',
        npcZh: '下午好！欢迎来到转机服务台。今天有什么可以帮您？',
        promptHint: '说明因前序航班延误错过了转机，询问能否改签到下一班最早的航班',
        template: 'My incoming flight arrived late, so I missed my connection. Could you help me ___ onto the next available flight to Edinburgh?',
        options: ['rebooking', 'rebook', 'rebooked', 'reserve'],
        answerIndex: 1,
        answerWord: 'rebook',
        acceptSpelling: ['rebook'],
        grammarPoint: '情态动词后接动词原形 · help sb. (to) do sth.',
        takeaway: 'rebook onto the next available flight',
        explanation: 'help sb. 后接不带 to 的动词原形（或 to do），表示“改签到另一航班”最地道的搭配是 rebook onto + 航班。',
        fullReplyEn: 'My incoming flight arrived late, so I missed my connection. Could you help me rebook onto the next available flight to Edinburgh?',
        fullReplyZh: '我的前序航班晚点了，错过了转机。您能帮我改签到下一班飞往爱丁堡的可用航班吗？',
        targetWord: 'rebook'
      },
      {
        id: 'airport-t2',
        type: 'polish',
        npcLine: 'I see your booking here. The earliest seat I can confirm is at 6:40 PM, which is about four hours from now.',
        npcZh: '我查到您的预订了。我能确认的最早座位是晚上 6:40，距离现在大约四个小时。',
        promptHint: '礼貌询问此次延误是否符合领取餐食券的条件',
        chinglish: 'Wait four hours is too long! You must give me a food ticket right now.',
        chinglishNote: '直接用祈使句和 must 语气生硬，且“餐券”在航司场景中习惯用 meal voucher 而非 food ticket。',
        options: [
          'Four hours delay is very bad, so please send me free dinner immediately.',
          'Can you give food voucher to me because my airplane was late?',
          'Since it is a four-hour delay, would I be eligible for a meal voucher?',
          'I need you compensate me a meal ticket for this long wait.'
        ],
        answerIndex: 2,
        grammarPoint: '委婉询问资格 · would I be eligible for...',
        takeaway: 'be eligible for a meal voucher',
        explanation: '用 Since 引出客观原因，再以 would I be eligible for... 询问是否符合餐食券资格，既礼貌又专业，成功率最高。',
        fullReplyEn: 'Since it is a four-hour delay, would I be eligible for a meal voucher?',
        fullReplyZh: '既然延误了四个小时，请问我符合领取餐食券的条件吗？',
        targetWord: 'voucher'
      },
      {
        id: 'airport-t3',
        type: 'builder',
        npcLine: 'Yes, of course—I will print a £15 meal voucher along with your new boarding pass. Anything else I can check?',
        npcZh: '当然可以，我会把一张 15 英镑的餐食券和您的新登机牌一起打印出来。还有其他需要核对的吗？',
        intentZh: '您能帮我确认一下，我的托运行李会自动转运到新航班吗？',
        promptHint: '按自然英语语序拼接礼貌核实行李直挂的句子',
        chunks: [
          'Could you double-check',
          'whether my checked luggage',
          'will transfer automatically',
          'to the new flight?'
        ],
        shuffled: [
          'will transfer automatically',
          'Could you double-check',
          'to the new flight?',
          'whether my checked luggage'
        ],
        grammarPoint: '宾语从句语序 · whether + 主语 + 谓语',
        takeaway: 'double-check whether ... will transfer automatically',
        explanation: 'whether 引导宾语从句时必须保持陈述句语序（my checked luggage will transfer），且 luggage 为不可数名词。',
        fullReplyEn: 'Could you double-check whether my checked luggage will transfer automatically to the new flight?',
        fullReplyZh: '您能帮我再确认一下，我的托运行李会自动转运到新航班吗？',
        targetWord: 'transfer'
      },
      {
        id: 'airport-t4',
        type: 'cloze',
        npcLine: 'I have updated your bag tag in the system, so your suitcase will go straight onto the 6:40 PM flight.',
        npcZh: '我已经在系统里更新了您的行李牌，您的行李箱会直接转运到晚上 6:40 的航班上。',
        promptHint: '询问新航班几点开始登机以及大概在哪个区域登机',
        template: 'That is a huge relief. What time does ___ begin, and do we know the gate yet?',
        options: ['board', 'boarded', 'boards', 'boarding'],
        answerIndex: 3,
        answerWord: 'boarding',
        acceptSpelling: ['boarding'],
        grammarPoint: '动名词作主语 · What time does boarding begin?',
        takeaway: 'What time does boarding begin?',
        explanation: '助动词 does 之后需要一个名词性主语，boarding（登机）是机场最常用的动名词形式，后接动词原形 begin。',
        fullReplyEn: 'That is a huge relief. What time does boarding begin, and do we know the gate yet?',
        fullReplyZh: '那我就放心多了。请问几点开始登机？目前知道登机口了吗？',
        targetWord: 'boarding'
      },
      {
        id: 'airport-t5',
        type: 'polish',
        npcLine: 'Boarding opens at 6:00 PM, and the gate will appear on the screens about an hour before departure.',
        npcZh: '下午 6:00 开始登机，登机口信息会在起飞前约一小时显示在大屏幕上。',
        promptHint: '礼貌请求将更新后的电子行程单发至邮箱，方便留存或保险理赔',
        chinglish: 'Please send me the new plan paper to my email for my insurance.',
        chinglishNote: '“行程单”不用 plan paper，地道表达是 updated itinerary，且 email 本身就可直接作动词。',
        options: [
          'Thanks, give me a new flying schedule to my mailbox quickly.',
          'Thank you so much. Could you also email me the updated itinerary for my travel insurance?',
          'Please write a delay proof paper and give it into my email box.',
          'I want you email my itinerary paper now for insurance use.'
        ],
        answerIndex: 1,
        grammarPoint: '双宾语动词 · email sb. sth.',
        takeaway: 'email me the updated itinerary',
        explanation: 'email 可直接作及物动词接双宾语（email me the updated itinerary），简洁自然又地道。',
        fullReplyEn: 'Thank you so much. Could you also email me the updated itinerary for my travel insurance?',
        fullReplyZh: '非常感谢。您能顺便把更新后的行程单发到我邮箱吗？我需要用来办旅行险。',
        targetWord: 'itinerary'
      }
    ]
  },

  // =========================================================================
  // 2. LONDON SPECIALTY CAFE — CUSTOM ORDER & ALLERGY CHECK (L1)
  // =========================================================================
  {
    id: 'cafe-order',
    title: '伦敦精品咖啡馆 · 点单定制与过敏沟通',
    enTitle: 'Custom Coffee Order & Allergy Check',
    subtitle: '告别生硬点餐，学会自然定制奶基、说明食物过敏与结账沟通',
    category: 'daily',
    categoryLabel: '日常生活',
    level: 1,
    levelTag: 'L1',
    durationMin: 4,
    linkedTextbooks: ['pep-junior', 'nce'],
    accentColor: '#B45309',
    setting: '伦敦苏豪区独立咖啡馆 · 点单吧台',
    goal: '自然点一杯定制外带咖啡、确认糕点坚果过敏原并完成结账',
    npcName: 'Oliver Grant',
    npcRole: 'Head Barista · Monmouth Roasters',
    npcInitials: 'OG',
    vocabWords: [
      {
        word: 'takeaway',
        pos: 'n./adj.',
        phonetic: '/ˈteɪkəweɪ/',
        zh: '外带；外卖（英式高频）',
        syllables: 'take·a·way',
        tip: '英式点单常问 Having here or takeaway?（堂食还是外带？）',
        example: 'Could I have a medium flat white as a takeaway, please?',
        exampleZh: '请问可以来一杯中杯澳白外带吗？',
        collocation: 'to take away / for takeaway'
      },
      {
        word: 'substitute',
        pos: 'v./n.',
        phonetic: '/ˈsʌbstɪtjuːt/',
        zh: '替换；用……代替',
        syllables: 'sub·sti·tute',
        tip: 'sub(下面/顶替) + stitute(站立) → 顶上去站位 → 替换',
        example: 'Could I substitute regular milk with oat milk?',
        exampleZh: '我可以把普通牛奶换成燕麦奶吗？',
        collocation: 'substitute A with B'
      },
      {
        word: 'allergic',
        pos: 'adj.',
        phonetic: '/əˈlɜːrdʒɪk/',
        zh: '过敏的',
        syllables: 'al·ler·gic',
        tip: '核心搭配：be allergic to + 过敏原（注意介词用 to）',
        example: 'I am allergic to peanuts, so I always check bakery ingredients.',
        exampleZh: '我对花生过敏，所以我总是会确认烘焙原料。',
        collocation: 'be allergic to nuts'
      },
      {
        word: 'decaf',
        pos: 'adj./n.',
        phonetic: '/ˈdiːkæf/',
        zh: '低因咖啡；无咖啡因的',
        syllables: 'de·caf',
        tip: 'decaffeinated 的地道口语缩写，咖啡馆人人都用 decaf',
        example: 'Since it is late afternoon, I will make it a decaf latte.',
        exampleZh: '因为已经下午晚些时候了，我点低因拿铁吧。',
        collocation: 'make it decaf / decaf espresso'
      },
      {
        word: 'ingredient',
        pos: 'n.',
        phonetic: '/ɪnˈɡriːdiənt/',
        zh: '原料；配料；成分',
        syllables: 'in·gre·di·ent',
        tip: '餐厅/超市看配料表核心词，常以复数 ingredients 出现',
        example: 'Do you happen to know if this croissant contains any nut ingredients?',
        exampleZh: '请问您知道这款可颂里含坚果成分吗？',
        collocation: 'check the ingredients'
      },
      {
        word: 'receipt',
        pos: 'n.',
        phonetic: '/rɪˈsiːt/',
        zh: '收据；小票',
        syllables: 're·ceipt',
        tip: '注意字母 p 不发音！读作 /rɪˈsiːt/',
        example: 'Could I get a receipt for my expense report, please?',
        exampleZh: '请问能给我一张小票用来报销吗？',
        collocation: 'get a receipt / keep the receipt'
      }
    ],
    turns: [
      {
        id: 'cafe-t1',
        type: 'polish',
        npcLine: 'Morning! What can I get started for you today? Drinking in or takeaway?',
        npcZh: '早上好！今天想来点什么？堂食还是外带？',
        promptHint: '礼貌点一杯中杯外带澳白（flat white）',
        chinglish: 'I want a middle flat white coffee, bring away.',
        chinglishNote: '点单避免直说 I want...（略显生硬），中杯用 medium 而非 middle，外带用 to take away 或 to go。',
        options: [
          'Morning! Could I get a medium flat white to take away, please?',
          'Give me one middle cup flat white, I will bring it out.',
          'I want drink a medium flat white in the outside.',
          'Please make for me a flat white with takeaway cup.'
        ],
        answerIndex: 0,
        grammarPoint: '礼貌点单句式 · Could I get / have ... please?',
        takeaway: 'Could I get a medium flat white to take away?',
        explanation: '英语点单最自然的开场是 Could I get / have + 饮品 + to take away（英式）或 to go（美式）。',
        fullReplyEn: 'Morning! Could I get a medium flat white to take away, please?',
        fullReplyZh: '早上好！请问能给我来一杯中杯澳白外带吗？',
        targetWord: 'takeaway'
      },
      {
        id: 'cafe-t2',
        type: 'cloze',
        npcLine: 'Sure thing, one medium flat white to go. Would you like regular whole milk with that?',
        npcZh: '没问题，一杯中杯澳白外带。需要普通全脂奶吗？',
        promptHint: '礼貌询问能否把普通牛奶替换成燕麦奶',
        template: 'Actually, could I ___ regular milk with oat milk instead?',
        options: ['substitute', 'substituting', 'substituted', 'substitution'],
        answerIndex: 0,
        answerWord: 'substitute',
        acceptSpelling: ['substitute'],
        grammarPoint: '动词搭配 · substitute A with B（用 B 替代 A）',
        takeaway: 'substitute regular milk with oat milk',
        explanation: '情态动词 could 后接动词原形 substitute；在点餐定制中，substitute A with B 或 swap A for B 都非常地道。',
        fullReplyEn: 'Actually, could I substitute regular milk with oat milk instead?',
        fullReplyZh: '其实我想把普通牛奶换成燕麦奶，可以吗？',
        targetWord: 'substitute'
      },
      {
        id: 'cafe-t3',
        type: 'builder',
        npcLine: 'Oat milk it is! Would you like to grab a pastry to go with your coffee? Our almond croissants are fresh out of the oven.',
        npcZh: '好的，燕麦奶！要配个点心吗？我们的杏仁可颂刚出炉。',
        intentZh: '我对坚果过敏，所以我还是点原味黄油可颂吧。',
        promptHint: '拼接清晰说明食物过敏并改选安全餐点的句子',
        chunks: [
          'I am allergic to nuts,',
          'so I will just stick with',
          'a plain butter croissant',
          'if it is nut-free.'
        ],
        shuffled: [
          'a plain butter croissant',
          'I am allergic to nuts,',
          'if it is nut-free.',
          'so I will just stick with'
        ],
        grammarPoint: '固定搭配 · be allergic to + 名词 / stick with',
        takeaway: 'be allergic to nuts / stick with sth.',
        explanation: 'be allergic to 是表达过敏的标准结构；stick with 表示“稳妥选择/坚持选某个选项”，非常自然。',
        fullReplyEn: 'I am allergic to nuts, so I will just stick with a plain butter croissant if it is nut-free.',
        fullReplyZh: '我对坚果过敏，如果原味黄油可颂不含坚果的话，我就要那个吧。',
        targetWord: 'allergic'
      },
      {
        id: 'cafe-t4',
        type: 'cloze',
        npcLine: 'Good call—I will use clean tongs for the plain butter croissant. Regular espresso shots, or would you prefer something lighter?',
        npcZh: '提醒得很及时，我会用干净的夹子帮您拿原味黄油可颂。浓缩用常规的，还是想来点温和的？',
        promptHint: '因为快到傍晚了，询问能否做成低因咖啡',
        template: 'Since it is already late afternoon, could you make it ___ please?',
        options: ['decaf', 'decaffeinate', 'caffeine', 'decafed'],
        answerIndex: 0,
        answerWord: 'decaf',
        acceptSpelling: ['decaf'],
        grammarPoint: '动词宾补结构 · make it + adj.',
        takeaway: 'make it decaf / make it iced',
        explanation: '在咖啡馆表达定制要求时，make it + 形容词（如 make it decaf / make it iced / make it extra hot）是最地道的口语句式。',
        fullReplyEn: 'Since it is already late afternoon, could you make it decaf please?',
        fullReplyZh: '因为已经下午晚些时候了，能帮我做成低因的吗？',
        targetWord: 'decaf'
      },
      {
        id: 'cafe-t5',
        type: 'polish',
        npcLine: 'One decaf oat flat white and a plain croissant—that comes to £6.80. Feel free to tap whenever you are ready.',
        npcZh: '一杯低因燕麦澳白加一个原味可颂，一共 6.80 英镑。准备好就可以直接刷卡感应。',
        promptHint: '刷卡后礼貌询问能否拿一张小票',
        chinglish: 'I already paid. Give me the bill paper, thank you.',
        chinglishNote: '付款后要的小票是 receipt（bill 通常是餐馆买单前的账单），且直接说 Give me 偏生硬。',
        options: [
          'All tapped! Could I grab a receipt as well, please?',
          'Money is finished, please hand out my payment paper.',
          'I tapped my card, you need to print a bill for me.',
          'Can you show me a price paper after paying?'
        ],
        answerIndex: 0,
        grammarPoint: '委婉请求 · Could I grab a receipt?',
        takeaway: 'Could I grab a receipt, please?',
        explanation: '在咖啡馆或零售店，Could I grab a receipt, please? 轻松礼貌，注意区分 bill（账单）和 receipt（付款后的收据）。',
        fullReplyEn: 'All tapped! Could I grab a receipt as well, please?',
        fullReplyZh: '已经感应付款啦！请问可以顺便给我一张小票吗？',
        targetWord: 'receipt'
      }
    ]
  },

  // =========================================================================
  // 3. OVERSEAS HOTEL — ROOM ISSUE NEGOTIATION & UPGRADE (L2)
  // =========================================================================
  {
    id: 'hotel-negotiation',
    title: '海外酒店入住 · 房间问题礼貌交涉与升级',
    enTitle: 'Hotel Room Negotiation & Upgrade',
    subtitle: '遇到暖气故障或临街噪音时，不卑不亢地礼貌交涉换房与延迟退房',
    category: 'travel',
    categoryLabel: '旅行出行',
    level: 2,
    levelTag: 'L2',
    durationMin: 5,
    linkedTextbooks: ['pep-senior', 'cet4'],
    accentColor: '#0F766E',
    setting: '爱丁堡市中心精品酒店 · 前台接待处',
    goal: '高效办理入住、礼貌反馈房间设备问题、协商安静房型并争取延迟退房',
    npcName: 'Hannah Reed',
    npcRole: 'Front Desk Supervisor · Royal Mile Hotel',
    npcInitials: 'HR',
    vocabWords: [
      {
        word: 'reservation',
        pos: 'n.',
        phonetic: '/ˌrezərˈveɪʃn/',
        zh: '预订；预约',
        syllables: 'res·er·va·tion',
        tip: '常用搭配：have a reservation under the name of...',
        example: 'Hi, I have a reservation under the name Lin for three nights.',
        exampleZh: '您好，我用 Lin 这个名字预订了三晚房间。',
        collocation: 'have a reservation under...'
      },
      {
        word: 'heater',
        pos: 'n.',
        phonetic: '/ˈhiːtər/',
        zh: '暖气；加热器',
        syllables: 'heat·er',
        tip: 'heat(加热) + er(器具) → 暖气设备',
        example: 'The heater in our room does not seem to be working properly.',
        exampleZh: '我们房间的暖气似乎不太正常工作。',
        collocation: 'work properly / out of order'
      },
      {
        word: 'quiet',
        pos: 'adj.',
        phonetic: '/ˈkwaɪət/',
        zh: '安静的',
        syllables: 'qui·et',
        tip: '不要与 quite（相当）拼混！quiet 结尾是 -et',
        example: 'Would it be possible to move to a quieter room facing the courtyard?',
        exampleZh: '请问有可能换一间朝向庭院、更安静的房间吗？',
        collocation: 'a quieter room away from the elevator'
      },
      {
        word: 'complimentary',
        pos: 'adj.',
        phonetic: '/ˌkɒmplɪˈmentri/',
        zh: '免费赠送的；礼遇的',
        syllables: 'com·pli·men·ta·ry',
        tip: '酒店高频高端词，比 free 更有礼貌和质感',
        example: 'The manager offered us a complimentary room upgrade for the inconvenience.',
        exampleZh: '经理为弥补不便，为我们提供了免费房型升级。',
        collocation: 'complimentary upgrade / complimentary breakfast'
      },
      {
        word: 'upgrade',
        pos: 'n./v.',
        phonetic: '/ˈʌpɡreɪd/',
        zh: '升级；提升档次',
        syllables: 'up·grade',
        tip: 'up(向上) + grade(等级) → 升舱/升级房型',
        example: 'Thank you so much for arranging the upgrade to a courtyard suite.',
        exampleZh: '非常感谢您帮我们安排升级到庭院套房。',
        collocation: 'arrange a room upgrade'
      },
      {
        word: 'checkout',
        pos: 'n.',
        phonetic: '/ˈtʃekaʊt/',
        zh: '退房；结账离店',
        syllables: 'check·out',
        tip: '动词短语分开写 check out，名词通常连写 checkout',
        example: 'Could we request a late checkout at 1:00 PM tomorrow?',
        exampleZh: '请问我们明天可以申请下午 1 点延迟退房吗？',
        collocation: 'late checkout / express checkout'
      },
      {
        word: 'inconvenience',
        pos: 'n.',
        phonetic: '/ˌɪnkənˈviːniəns/',
        zh: '不便；麻烦',
        syllables: 'in·con·ve·nience',
        tip: 'in(否定) + convenience(便利) → 不便之处',
        example: 'I appreciate how quickly you resolved the inconvenience.',
        exampleZh: '非常感谢您这么快就解决了这个不便。',
        collocation: 'apologize for the inconvenience'
      }
    ],
    turns: [
      {
        id: 'hotel-t1',
        type: 'cloze',
        npcLine: 'Good evening and welcome to the Royal Mile Hotel. Are you checking in with us tonight?',
        npcZh: '晚上好，欢迎光临皇家大道酒店。您今晚办理入住吗？',
        promptHint: '报出自己的预订姓名和入住晚数',
        template: 'Yes, good evening. I have a ___ under the name Alex Lin for two nights.',
        options: ['reservation', 'reserve', 'reserved', 'reserving'],
        answerIndex: 0,
        answerWord: 'reservation',
        acceptSpelling: ['reservation'],
        grammarPoint: '名词搭配 · have a reservation under the name...',
        takeaway: 'have a reservation under the name...',
        explanation: '不定冠词 a 后需要可数名词单数 reservation；在海外酒店/餐厅，“用某人名字预订”固定说 under the name ...。',
        fullReplyEn: 'Yes, good evening. I have a reservation under the name Alex Lin for two nights.',
        fullReplyZh: '是的，晚上好。我用 Alex Lin 的名字预订了两晚房间。',
        targetWord: 'reservation'
      },
      {
        id: 'hotel-t2',
        type: 'polish',
        npcLine: 'Welcome back to the desk, Mr. Lin. Is everything alright with Room 204?',
        npcZh: '林先生，欢迎回到前台。204 房间一切都还满意吗？',
        promptHint: '委婉但清晰地反馈房间暖气不制热，且紧邻主路非常吵',
        chinglish: 'Your room is very cold and too noisy! The heater is broken, change my room now.',
        chinglishNote: '直接指责 Your room... 和命令式 change my room 会让对话紧张；用客观描述 + seem to be 能既温和又有说服力。',
        options: [
          'Sorry to bother you, but the heater does not seem to be working, and the street noise is quite loud.',
          'This hotel room has a big problem, the warm machine is dead and outside is crazy loud.',
          'I am very angry because my room is freezing cold, please give me another one immediately.',
          'The room 204 heater cannot open and cars make me no sleep.'
        ],
        answerIndex: 0,
        grammarPoint: '委婉缓冲表达 · Sorry to bother you, but ... does not seem to be ...',
        takeaway: 'does not seem to be working properly',
        explanation: '用 Sorry to bother you, but... 缓冲开场，配合 does not seem to be working 客观陈述故障，既显教养又能促使对方积极处理。',
        fullReplyEn: 'Sorry to bother you, but the heater does not seem to be working, and the street noise is quite loud.',
        fullReplyZh: '不好意思打扰您，房间的暖气好像不太工作，而且临街噪音有点大。',
        targetWord: 'heater'
      },
      {
        id: 'hotel-t3',
        type: 'builder',
        npcLine: 'I am so sorry about that! Let me check our availability right away to see how we can make your stay comfortable.',
        npcZh: '非常抱歉给您带来不便！我马上查一下空房情况，看看怎么让您住得更舒适。',
        intentZh: '如果方便的话，您看有没有朝向庭院、更安静一点的房间可以更换？',
        promptHint: '礼貌提出换到朝向庭院的安静房间',
        chunks: [
          'Would it be possible',
          'to move to a quieter room',
          'facing the courtyard',
          'if you have one available?'
        ],
        shuffled: [
          'facing the courtyard',
          'Would it be possible',
          'if you have one available?',
          'to move to a quieter room'
        ],
        grammarPoint: '礼貌协商句型 · Would it be possible to do... + 现在分词作后置定语',
        takeaway: 'Would it be possible to move to a quieter room?',
        explanation: 'Would it be possible to... 是英语服务交涉中的黄金句式；facing the courtyard 为现在分词短语修饰 room。',
        fullReplyEn: 'Would it be possible to move to a quieter room facing the courtyard if you have one available?',
        fullReplyZh: '如果您这边有空房的话，请问有可能换到一间朝向庭院、更安静的房间吗？',
        targetWord: 'quiet'
      },
      {
        id: 'hotel-t4',
        type: 'cloze',
        npcLine: 'Good news—we have a quiet Deluxe Room on the fifth floor facing the garden, and I am happy to move you there at no extra charge.',
        npcZh: '好消息，我们五楼有一间朝向花园的安静豪华房，我很乐意免费为您换过去。',
        promptHint: '真诚感谢对方的免费升级与高效处理',
        template: 'That is really kind of you—I truly appreciate the ___ upgrade and your quick help.',
        options: ['complimentary', 'compliment', 'complete', 'comply'],
        answerIndex: 0,
        answerWord: 'complimentary',
        acceptSpelling: ['complimentary'],
        grammarPoint: '形近词辨析 · complimentary（免费礼遇的）vs. compliment（赞美）',
        takeaway: 'appreciate the complimentary upgrade',
        explanation: '名词 upgrade 前需要形容词修饰，complimentary 表示酒店/航司的“免费礼遇”，比 free 更得体优雅。',
        fullReplyEn: 'That is really kind of you—I truly appreciate the complimentary upgrade and your quick help.',
        fullReplyZh: '您真是太周到了，非常感谢您提供的免费升级和及时帮忙。',
        targetWord: 'complimentary'
      },
      {
        id: 'hotel-t5',
        type: 'builder',
        npcLine: 'Here are your new key cards for Room 512. Please let us know if there is anything else we can arrange for your stay.',
        npcZh: '这是 512 房间的新房卡。入住期间如果还有任何需要安排的，请随时告诉我们。',
        intentZh: '顺便问一下，因为我后天下午才有航班，能申请中午 1 点延迟退房吗？',
        promptHint: '礼貌顺带询问延迟退房的可能性',
        chunks: [
          'By the way,',
          'since my flight leaves in the afternoon,',
          'could I request a late checkout',
          'around 1:00 PM on Sunday?'
        ],
        shuffled: [
          'could I request a late checkout',
          'By the way,',
          'around 1:00 PM on Sunday?',
          'since my flight leaves in the afternoon,'
        ],
        grammarPoint: '原因状语从句 + 礼貌请求 · since ... , could I request ...?',
        takeaway: 'request a late checkout around 1:00 PM',
        explanation: '先用 since 给出合理解释（航班在下午），再提出具体时间点的 late checkout 请求，沟通顺畅自然。',
        fullReplyEn: 'By the way, since my flight leaves in the afternoon, could I request a late checkout around 1:00 PM on Sunday?',
        fullReplyZh: '顺便问一下，因为我周日下午才飞，可以申请周日下午 1 点左右延迟退房吗？',
        targetWord: 'checkout'
      }
    ]
  },

  // =========================================================================
  // 4. OVERSEAS CAMPUS SEMINAR — DISCUSSION & POLITE DISAGREEMENT (L2-L3)
  // =========================================================================
  {
    id: 'campus-seminar',
    title: '海外高校 Seminar · 课堂讨论与礼貌反驳',
    enTitle: 'University Seminar & Constructive Debate',
    subtitle: '告别课堂沉默，掌握承接发言、礼貌反驳、举证论述与提问澄清',
    category: 'campus',
    categoryLabel: '校园留学',
    level: 2,
    levelTag: 'L2-L3',
    durationMin: 5,
    linkedTextbooks: ['pep-senior', 'cet4'],
    accentColor: '#3730A3',
    setting: '大学本科 Seminar 研讨室 · 数字媒体与社会',
    goal: '自然切入课堂讨论、有理有据地礼貌反驳同学观点并精准请教导师',
    npcName: 'Dr. Elena Vance',
    npcRole: 'Seminar Tutor · Media Studies',
    npcInitials: 'EV',
    vocabWords: [
      {
        word: 'perspective',
        pos: 'n.',
        phonetic: '/pərˈspektɪv/',
        zh: '视角；观点；看法',
        syllables: 'per·spec·tive',
        tip: 'per(穿透) + spect(看) + ive → 透视的角度 → 视角',
        example: 'Building on Sam’s point, I would like to look at this from an ethical perspective.',
        exampleZh: '顺着 Sam 的观点，我想从伦理视角来看待这个问题。',
        collocation: 'from a practical/ethical perspective'
      },
      {
        word: 'overlook',
        pos: 'v.',
        phonetic: '/ˌəʊvərˈlʊk/',
        zh: '忽视；忽略；俯瞰',
        syllables: 'o·ver·look',
        tip: 'over(越过) + look(看) → 眼神越过去了 → 忽视',
        example: 'That argument makes sense, yet it may overlook long-term privacy risks.',
        exampleZh: '那个论点有道理，但可能忽视了长期的隐私风险。',
        collocation: 'overlook a crucial factor'
      },
      {
        word: 'evidence',
        pos: 'n.',
        phonetic: '/ˈevɪdəns/',
        zh: '证据；论据（不可数）',
        syllables: 'ev·i·dence',
        tip: '学术讨论不可数名词，不能说 an evidence，要说 strong evidence',
        example: 'Recent survey evidence suggests that younger users value data transparency.',
        exampleZh: '近期的调查证据表明，年轻用户非常看重数据透明度。',
        collocation: 'empirical evidence / compelling evidence'
      },
      {
        word: 'clarify',
        pos: 'v.',
        phonetic: '/ˈklærəfaɪ/',
        zh: '澄清；阐明',
        syllables: 'clar·i·fy',
        tip: 'clar(清楚) + ify(使……) → 使之清楚 → 澄清',
        example: 'Could you clarify how the author distinguishes attention from engagement?',
        exampleZh: '您能阐明一下作者是如何区分“注意力”和“参与度”的吗？',
        collocation: 'clarify a concept / clarify the distinction'
      },
      {
        word: 'valid',
        pos: 'adj.',
        phonetic: '/ˈvælɪd/',
        zh: '站得住脚的；有效的',
        syllables: 'val·id',
        tip: '先肯定对方 That is a valid point，再转折反驳是英美课堂黄金法则',
        example: 'You raise a valid point about convenience, though regulation still matters.',
        exampleZh: '你关于便利性的观点很有道理，不过监管依然重要。',
        collocation: 'raise a valid point'
      },
      {
        word: 'counterargument',
        pos: 'n.',
        phonetic: '/ˈkaʊntərˌɑːrɡjumənt/',
        zh: '反方论点；反驳理由',
        syllables: 'coun·ter·ar·gu·ment',
        tip: 'counter(反对) + argument(论点) → 反方观点',
        example: 'A strong essay always anticipates and addresses the main counterargument.',
        exampleZh: '一篇优秀的论文总会预判并回应核心反方论点。',
        collocation: 'address a counterargument'
      },
      {
        word: 'summarize',
        pos: 'v.',
        phonetic: '/ˈsʌməraɪz/',
        zh: '总结；概括',
        syllables: 'sum·ma·rize',
        tip: 'summary(摘要) 的动词形式，结尾发言常用 To summarize...',
        example: 'To summarize our group discussion, transparency builds stronger user trust.',
        exampleZh: '总结我们小组的讨论，透明度能建立更稳固的用户信任。',
        collocation: 'to summarize our main takeaway'
      }
    ],
    turns: [
      {
        id: 'campus-t1',
        type: 'cloze',
        npcLine: 'Sam just argued that recommendation algorithms save students time. Does anyone want to jump in with another angle?',
        npcZh: 'Sam 刚才认为推荐算法能帮学生节省时间。有人想从另一个角度补充讨论吗？',
        promptHint: '先承接 Sam 的观点，再引出自己从学习深度视角的看法',
        template: 'Building on Sam’s point, I would like to look at this from a long-term learning ___.',
        options: ['perspective', 'perspectively', 'prospect', 'inspect'],
        answerIndex: 0,
        answerWord: 'perspective',
        acceptSpelling: ['perspective'],
        grammarPoint: '讨论切入句式 · Building on sb.’s point + from a ... perspective',
        takeaway: 'Building on Sam’s point, from a ... perspective',
        explanation: 'from a ... perspective（从……视角）是 Seminar 发言高频搭配；prospect 意为“前景”，不要与 perspective 混淆。',
        fullReplyEn: 'Building on Sam’s point, I would like to look at this from a long-term learning perspective.',
        fullReplyZh: '顺着 Sam 的观点，我想从长期学习的视角来看待这个问题。',
        targetWord: 'perspective'
      },
      {
        id: 'campus-t2',
        type: 'polish',
        npcLine: 'Interesting—another classmate earlier claimed algorithms only show what users genuinely want. Do you agree with that claim?',
        npcZh: '很有意思——刚才另一位同学说算法只展示用户真正想要的内容。你同意这个说法吗？',
        promptHint: '先礼貌肯定部分合理性，再指出该观点忽视了信息茧房效应',
        chinglish: 'No, I totally disagree! That opinion is completely wrong because it forgot echo chambers.',
        chinglishNote: '海外课堂反驳忌讳直接说 totally wrong / forgot；应采用“先肯定合理点 + 然而可能忽视了……”的建设性结构。',
        options: [
          'I see why that sounds convincing, yet it seems to overlook how echo chambers narrow our choices.',
          'Your classmate is totally wrong, nobody should believe that stupid algorithm claim.',
          'I cannot agree with this idea at all because it does not remember echo chamber.',
          'Actually that is a mistake point, algorithms are always bad for students.'
        ],
        answerIndex: 0,
        grammarPoint: '礼貌反驳结构 · I see why..., yet it seems to overlook...',
        takeaway: 'I see why ..., yet it seems to overlook ...',
        explanation: '用 I see why... 表达理解，再用 yet it seems to overlook... 指出盲区，既有学术风度又精准有力。',
        fullReplyEn: 'I see why that sounds convincing, yet it seems to overlook how echo chambers narrow our choices.',
        fullReplyZh: '我理解为什么这个说法听起来有说服力，但它似乎忽视了信息茧房是如何收窄我们选择的。',
        targetWord: 'overlook'
      },
      {
        id: 'campus-t3',
        type: 'builder',
        npcLine: 'Fair pushback! What concrete reading or data from this week’s syllabus supports your concern?',
        npcZh: '很好的反驳！本周课程阅读材料中有哪些具体的论据或数据支持你的担忧？',
        intentZh: '事实上，这周读的那篇研究提供了有力证据，说明多样化的信息流能提升批判性思维。',
        promptHint: '按自然学术口语语序组织举证句子',
        chunks: [
          'In fact, this week’s study',
          'provides compelling evidence',
          'that diverse news feeds',
          'strengthen critical thinking.'
        ],
        shuffled: [
          'that diverse news feeds',
          'provides compelling evidence',
          'strengthen critical thinking.',
          'In fact, this week’s study'
        ],
        grammarPoint: '同位语从句 · evidence that + 完整陈述句',
        takeaway: 'provide compelling evidence that...',
        explanation: 'evidence 为不可数名词，不能加 a/an；后接 that 引导的同位语从句解释证据的具体内容。',
        fullReplyEn: 'In fact, this week’s study provides compelling evidence that diverse news feeds strengthen critical thinking.',
        fullReplyZh: '事实上，本周的这篇研究提供了有力证据，表明多元化的信息流能够增强批判性思维。',
        targetWord: 'evidence'
      },
      {
        id: 'campus-t4',
        type: 'cloze',
        npcLine: 'Great reference to Chapter 4. Before we wrap up, are there any terms in the paper that still feel fuzzy?',
        npcZh: '对第四章的引用非常精准。在结束讨论前，论文里还有哪些概念大家觉得模糊吗？',
        promptHint: '礼貌请导师澄清作者对两个核心术语的区分',
        template: 'Dr. Vance, could you briefly ___ how the author distinguishes passive exposure from active engagement?',
        options: ['clarify', 'clarity', 'clear', 'clarified'],
        answerIndex: 0,
        answerWord: 'clarify',
        acceptSpelling: ['clarify'],
        grammarPoint: '情态动词 + 动词原形 · distinguish A from B',
        takeaway: 'could you briefly clarify how ...',
        explanation: 'could you 后需接动词原形 clarify（阐明/澄清），clarity 是名词，clear 是形容词。',
        fullReplyEn: 'Dr. Vance, could you briefly clarify how the author distinguishes passive exposure from active engagement?',
        fullReplyZh: 'Vance 博士，您能简短阐明一下作者是如何区分“被动接触”与“主动参与”的吗？',
        targetWord: 'clarify'
      },
      {
        id: 'campus-t5',
        type: 'builder',
        npcLine: 'Great question—passive exposure is scrolling past headlines, while active engagement means questioning or verifying them. Would you like to summarize your table’s takeaway for the class?',
        npcZh: '问得好——被动接触是随手刷过标题，而主动参与意味着质疑或核实信息。你愿意替你们小组向全班总结核心收获吗？',
        intentZh: '总结我们小组的讨论，算法虽然提升了效率，但用户仍需保持媒介素养。',
        promptHint: '用简洁的学术收束句式做小组总结',
        chunks: [
          'To summarize our discussion,',
          'while algorithms boost efficiency,',
          'readers still need strong',
          'media literacy skills.'
        ],
        shuffled: [
          'readers still need strong',
          'To summarize our discussion,',
          'media literacy skills.',
          'while algorithms boost efficiency,'
        ],
        grammarPoint: '让步状语从句 · To summarize..., while..., ...',
        takeaway: 'To summarize our discussion, while A, B',
        explanation: '不定式 To summarize... 作独立成分引出总结，while 引导让步状语从句体现辩证思维，英语中不可与 but 连用。',
        fullReplyEn: 'To summarize our discussion, while algorithms boost efficiency, readers still need strong media literacy skills.',
        fullReplyZh: '总结我们的讨论，虽然算法提升了效率，但读者仍然需要扎实的媒介素养。',
        targetWord: 'summarize'
      }
    ]
  },

  // =========================================================================
  // 5. OVERSEAS CLINIC VISIT — SYMPTOMS & PRESCRIPTION (L2)
  // =========================================================================
  {
    id: 'clinic-visit',
    title: '海外诊所就医 · 症状描述与医嘱确认',
    enTitle: 'Clinic Consultation & Prescription Care',
    subtitle: '清晰描述持续症状、药物过敏史，精准听懂并复述用药剂量与复诊指征',
    category: 'daily',
    categoryLabel: '日常生活',
    level: 2,
    levelTag: 'L2',
    durationMin: 5,
    linkedTextbooks: ['nce', 'cet4'],
    accentColor: '#0E7490',
    setting: '社区全科诊所（GP Clinic）· 问诊室',
    goal: '准确向医生描述病程与症状、说明药物敏感史并确认处方用法用量',
    npcName: 'Dr. Marcus Patel',
    npcRole: 'General Practitioner · City Health Clinic',
    npcInitials: 'MP',
    vocabWords: [
      {
        word: 'persistent',
        pos: 'adj.',
        phonetic: '/pərˈsɪstənt/',
        zh: '持续的；反复不愈的',
        syllables: 'per·sis·tent',
        tip: 'per(一直) + sist(站立) + ent → 一直不走 → 持续的',
        example: 'I have had a persistent dry cough for the past four days.',
        exampleZh: '过去四天我一直有持续性的干咳。',
        collocation: 'a persistent cough / persistent fatigue'
      },
      {
        word: 'symptom',
        pos: 'n.',
        phonetic: '/ˈsɪmptəm/',
        zh: '症状；征兆',
        syllables: 'symp·tom',
        tip: '就医高频词：describe your symptoms（描述你的症状）',
        example: 'My symptoms usually feel much worse late at night.',
        exampleZh: '我的症状通常在深夜感觉加重。',
        collocation: 'mild symptoms / relieve symptoms'
      },
      {
        word: 'fever',
        pos: 'n.',
        phonetic: '/ˈfiːvər/',
        zh: '发烧；发热',
        syllables: 'fe·ver',
        tip: '表达“低烧”最地道的是 run a low-grade fever',
        example: 'I have been running a slight fever since yesterday evening.',
        exampleZh: '从昨天傍晚开始我一直在发低烧。',
        collocation: 'run a slight fever'
      },
      {
        word: 'sensitive',
        pos: 'adj.',
        phonetic: '/ˈsensətɪv/',
        zh: '敏感的；易过敏的',
        syllables: 'sen·si·tive',
        tip: '搭配介词 to：be sensitive to certain antibiotics',
        example: 'I should mention that I am sensitive to penicillin.',
        exampleZh: '我需要说明一下，我对青霉素过敏/敏感。',
        collocation: 'be sensitive to medication'
      },
      {
        word: 'prescription',
        pos: 'n.',
        phonetic: '/prɪˈskrɪpʃn/',
        zh: '处方；药方',
        syllables: 'pre·scrip·tion',
        tip: 'pre(预先) + script(写) + ion → 医生提前写好的单子 → 处方',
        example: 'Where can I pick up this prescription near the clinic?',
        exampleZh: '请问诊所附近哪里可以按这张处方取药？',
        collocation: 'fill / pick up a prescription'
      },
      {
        word: 'dosage',
        pos: 'n.',
        phonetic: '/ˈdəʊsɪdʒ/',
        zh: '剂量；用量',
        syllables: 'dos·age',
        tip: 'dose(一剂药) + age → 用药剂量',
        example: 'Just to confirm the dosage, should I take one tablet twice a day after meals?',
        exampleZh: '确认一下剂量，我应该每天饭后吃两次、每次一片吗？',
        collocation: 'recommended dosage / confirm the dosage'
      },
      {
        word: 'recovery',
        pos: 'n.',
        phonetic: '/rɪˈkʌvəri/',
        zh: '康复；恢复',
        syllables: 're·cov·er·y',
        tip: 're(重新) + cover(复原) + y → 恢复健康',
        example: 'How long does a full recovery usually take with rest?',
        exampleZh: '如果好好休息，完全康复通常需要多久？',
        collocation: 'a full recovery / speed up recovery'
      }
    ],
    turns: [
      {
        id: 'clinic-t1',
        type: 'cloze',
        npcLine: 'Hello! Come in and have a seat. What brings you into the clinic today?',
        npcZh: '你好！请进请坐。今天来诊所主要是哪里不舒服？',
        promptHint: '说明自己过去四天一直有持续性干咳和喉咙痛',
        template: 'Hi Doctor. I have had a ___ dry cough and a sore throat for the past four days.',
        options: ['persistent', 'persist', 'persisted', 'persistence'],
        answerIndex: 0,
        answerWord: 'persistent',
        acceptSpelling: ['persistent'],
        grammarPoint: '现在完成时表持续病程 + 形容词修饰名词',
        takeaway: 'have had a persistent cough for four days',
        explanation: '描述从过去持续到现在的症状，英语必须用现在完成时（have had），名词 cough 前用形容词 persistent 修饰。',
        fullReplyEn: 'Hi Doctor. I have had a persistent dry cough and a sore throat for the past four days.',
        fullReplyZh: '医生您好，过去四天我一直有持续性的干咳和喉咙痛。',
        targetWord: 'persistent'
      },
      {
        id: 'clinic-t2',
        type: 'builder',
        npcLine: 'I see. Have you had a temperature, chills, or any shortness of breath?',
        npcZh: '明白了。你有发烧、发冷或者呼吸急促的情况吗？',
        intentZh: '我没有呼吸困难，不过从昨晚开始一直在发低烧。',
        promptHint: '准确说明没有呼吸困难，但一直在发低烧',
        chunks: [
          'No shortness of breath,',
          'but I have been running',
          'a slight fever',
          'since yesterday evening.'
        ],
        shuffled: [
          'a slight fever',
          'No shortness of breath,',
          'since yesterday evening.',
          'but I have been running'
        ],
        grammarPoint: '现在完成进行时 · have been running a slight fever since...',
        takeaway: 'running a slight fever since yesterday',
        explanation: '表达“发烧”最自然的动词是 run a fever（如 running a slight fever），配合 since + 过去时间点使用现在完成进行时。',
        fullReplyEn: 'No shortness of breath, but I have been running a slight fever since yesterday evening.',
        fullReplyZh: '没有呼吸困难，不过从昨天傍晚开始我一直在发低烧。',
        targetWord: 'fever'
      },
      {
        id: 'clinic-t3',
        type: 'polish',
        npcLine: 'Your chest sounds clear, and it looks like a mild upper respiratory infection. Before I prescribe anything, do you have any drug allergies?',
        npcZh: '你的肺部听诊很清晰，看起来是轻度上呼吸道感染。在开药前，你有什么药物过敏吗？',
        promptHint: '清晰告知医生自己对青霉素敏感，吃了会起皮疹',
        chinglish: 'Yes, if I eat penicillin, my skin will become very bad and red.',
        chinglishNote: '英文“吃药”不用 eat 而用 take；表达药物过敏/敏感用 be sensitive/allergic to，起皮疹是 develop a rash。',
        options: [
          'Yes, I should mention that I am sensitive to penicillin—it gave me a rash once.',
          'Yes, I cannot eat penicillin medicine because my body does not like it.',
          'Penicillin is dangerous to eat for me, my skin gets red dots.',
          'I have bad reaction when eating penicillin pills before.'
        ],
        answerIndex: 0,
        grammarPoint: '医疗核心搭配 · be sensitive to + 药物 / give sb. a rash',
        takeaway: 'be sensitive to penicillin / give me a rash',
        explanation: '清晰告知过敏史和具体反应（gave me a rash）是海外就医安全的关键，切记吃药用 take 而非 eat。',
        fullReplyEn: 'Yes, I should mention that I am sensitive to penicillin—it gave me a rash once.',
        fullReplyZh: '是的，我需要说明我对青霉素敏感，以前用过一次起了皮疹。',
        targetWord: 'sensitive'
      },
      {
        id: 'clinic-t4',
        type: 'cloze',
        npcLine: 'Thank you for letting me know—I have noted that in your chart. I am prescribing a safe alternative and a soothing throat spray.',
        npcZh: '谢谢你告诉我，我已经记在病历里了。我给你开一种安全的替代药和一支舒缓咽喉喷雾。',
        promptHint: '向医生复述确认用药剂量以及是否需要饭后服用',
        template: 'Just to confirm the ___, should I take one tablet twice a day after meals?',
        options: ['dosage', 'doseful', 'dosing', 'dosed'],
        answerIndex: 0,
        answerWord: 'dosage',
        acceptSpelling: ['dosage'],
        grammarPoint: '医嘱复述确认 · Just to confirm the dosage...',
        takeaway: 'confirm the dosage / twice a day after meals',
        explanation: '定冠词 the 后接名词 dosage（用药剂量），Just to confirm... 是核对关键信息时非常礼貌高效的开场。',
        fullReplyEn: 'Just to confirm the dosage, should I take one tablet twice a day after meals?',
        fullReplyZh: '我确认一下用药剂量，是每天两次、每次饭后吃一片吗？',
        targetWord: 'dosage'
      },
      {
        id: 'clinic-t5',
        type: 'builder',
        npcLine: 'Exactly—one tablet after breakfast and dinner for five days, plus plenty of fluids and rest.',
        npcZh: '完全正确——早晚饭后各一片，连吃五天，同时多喝水多休息。',
        intentZh: '通常需要多久才能完全康复？如果症状没有好转我什么时候应该回来复诊？',
        promptHint: '确认预期康复周期及需要复诊的节点',
        chunks: [
          'How long does a full recovery',
          'usually take,',
          'and when should I come back',
          'if my symptoms do not improve?'
        ],
        shuffled: [
          'if my symptoms do not improve?',
          'How long does a full recovery',
          'and when should I come back',
          'usually take,'
        ],
        grammarPoint: '条件状语从句 · 主情从现（should I come back if ... do not improve）',
        takeaway: 'when should I come back if my symptoms do not improve?',
        explanation: 'if 引导的条件从句用一般现在时（do not improve）表示将来可能发生的情况，结构严谨地道。',
        fullReplyEn: 'How long does a full recovery usually take, and when should I come back if my symptoms do not improve?',
        fullReplyZh: '完全康复通常需要多久？如果症状没有好转，我应该什么时候回来复诊？',
        targetWord: 'recovery'
      }
    ]
  },

  // =========================================================================
  // 6. CROSS-BORDER TECH STANDUP — PROGRESS & BLOCKERS (L3)
  // =========================================================================
  {
    id: 'tech-standup',
    title: '跨国团队每日站会 · 进度同步与阻塞预警',
    enTitle: 'Daily Standup & Blocker Escalation',
    subtitle: '用干练职场英语汇报进展、建设性暴露阻塞点并提出替代方案',
    category: 'workplace',
    categoryLabel: '职场沟通',
    level: 3,
    levelTag: 'L3',
    durationMin: 5,
    linkedTextbooks: ['cet6', 'ielts'],
    accentColor: '#4338CA',
    setting: '跨国研发团队线上站会 · Zoom / Slack Huddle',
    goal: '30 秒内清晰同步研发进度、不甩锅地暴露阻塞依赖、提出权宜方案并对齐优先级',
    npcName: 'Liam Brooks',
    npcRole: 'Engineering Manager · Platform Squad',
    npcInitials: 'LB',
    vocabWords: [
      {
        word: 'deploy',
        pos: 'v.',
        phonetic: '/dɪˈplɔɪ/',
        zh: '部署；上线；调动',
        syllables: 'de·ploy',
        tip: '研发站会核心词：deploy to staging（部署到测试环境）',
        example: 'Yesterday I wrapped up the auth patch and deployed it to staging.',
        exampleZh: '昨天我完成了鉴权补丁，并已部署到预发测试环境。',
        collocation: 'deploy to staging / production'
      },
      {
        word: 'blocker',
        pos: 'n.',
        phonetic: '/ˈblɒkər/',
        zh: '阻塞项；卡点问题',
        syllables: 'block·er',
        tip: '敏捷站会三问之一：Any blockers?（有没有卡点？）',
        example: 'I have one minor blocker waiting on the updated payment endpoint.',
        exampleZh: '我这边有一个小阻塞项，正在等更新后的支付接口。',
        collocation: 'flag a blocker / resolve a blocker'
      },
      {
        word: 'workaround',
        pos: 'n.',
        phonetic: '/ˈwɜːrkəraʊnd/',
        zh: '临时替代方案；变通办法',
        syllables: 'work·a·round',
        tip: 'work(工作) + around(绕过障碍) → 绕过卡点的临时方案',
        example: 'In the meantime, we can mock the response as a temporary workaround.',
        exampleZh: '在此期间，我们可以先用模拟数据作为临时替代方案。',
        collocation: 'a temporary workaround'
      },
      {
        word: 'estimate',
        pos: 'n./v.',
        phonetic: '/ˈestɪmət/',
        zh: '预估；工期评估',
        syllables: 'es·ti·mate',
        tip: '名词读 /ˈestɪmət/，动词读 /ˈestɪmeɪt/',
        example: 'A realistic estimate for completing integration testing is Thursday afternoon.',
        exampleZh: '完成集成测试的务实预估时间是周四下午。',
        collocation: 'a realistic estimate / revise the estimate'
      },
      {
        word: 'prioritize',
        pos: 'v.',
        phonetic: '/praɪˈɒrətaɪz/',
        zh: '优先处理；按轻重缓急排序',
        syllables: 'pri·or·i·tize',
        tip: 'priority(优先级) + ize(动词后缀) → 确定优先次序',
        example: 'Should we prioritize the checkout bug fix over the dashboard redesign?',
        exampleZh: '我们应该把结账页漏洞修复排在仪表盘改版之前吗？',
        collocation: 'prioritize A over B'
      },
      {
        word: 'milestone',
        pos: 'n.',
        phonetic: '/ˈmaɪlstəʊn/',
        zh: '里程碑；关键节点',
        syllables: 'mile·stone',
        tip: 'mile(英里) + stone(石头) → 路标里程碑',
        example: 'We are still on track to hit Friday’s beta release milestone.',
        exampleZh: '我们目前仍在按计划推进周五的 Beta 发布里程碑。',
        collocation: 'on track to hit a milestone'
      },
      {
        word: 'bottleneck',
        pos: 'n.',
        phonetic: '/ˈbɒtlnek/',
        zh: '瓶颈；制约环节',
        syllables: 'bot·tle·neck',
        tip: 'bottle(瓶子) + neck(瓶颈) → 卡住吞吐量的关键环节',
        example: 'Database indexing turned out to be the main performance bottleneck.',
        exampleZh: '结果发现数据库索引才是主要的性能瓶颈。',
        collocation: 'eliminate a bottleneck'
      }
    ],
    turns: [
      {
        id: 'standup-t1',
        type: 'cloze',
        npcLine: 'Morning everyone! Let’s kick off standup. Alex, how are things looking on your side since yesterday?',
        npcZh: '大家早上好！开始今天的站会吧。Alex，你这边从昨天到现在进展怎么样？',
        promptHint: '干练汇报昨天完成了鉴权修复并部署到测试环境，今天将进入联调',
        template: 'Morning! Yesterday I wrapped up the login patch and ___ it to staging; today I am moving on to checkout integration.',
        options: ['deployed', 'deploy', 'deploying', 'deployment'],
        answerIndex: 0,
        answerWord: 'deployed',
        acceptSpelling: ['deployed'],
        grammarPoint: '并列谓语时态一致 · wrapped up ... and deployed ...',
        takeaway: 'wrapped up X and deployed it to staging',
        explanation: 'Yesterday 决定两个并列谓语动词都使用一般过去时（wrapped up 和 deployed），汇报紧凑清晰。',
        fullReplyEn: 'Morning! Yesterday I wrapped up the login patch and deployed it to staging; today I am moving on to checkout integration.',
        fullReplyZh: '早安！昨天我完成了登录补丁并部署到了测试环境；今天我会推进结账模块联调。',
        targetWord: 'deploy'
      },
      {
        id: 'standup-t2',
        type: 'polish',
        npcLine: 'Nice progress on the login patch. Are there any blockers we should be aware of before the sprint review?',
        npcZh: '登录补丁进展不错。在迭代评审前，有什么阻塞项需要团队提前知晓吗？',
        promptHint: '专业、不带指责地提出自己正在等待后端团队的新支付接口字段',
        chinglish: 'Backend team did not finish their API yet, so I am totally stuck and cannot do my job.',
        chinglishNote: '跨国团队沟通忌讳直接指责其他团队；应聚焦“依赖项本身”并给出明确需要的支持。',
        options: [
          'One quick blocker to flag: I am still waiting on the updated payment payload from backend to finalize end-to-end tests.',
          'The backend guys are always too slow, so my task is completely dead today.',
          'I have no way to work because API people broke their promise yesterday.',
          'My work is stopped by backend team, you should go push them right now.'
        ],
        answerIndex: 0,
        grammarPoint: '建设性职场沟通 · One quick blocker to flag: waiting on...',
        takeaway: 'flag a blocker / waiting on the updated payload',
        explanation: '用 flag a blocker 对事不对人地同步卡点，waiting on（等待某上游依赖交付）是欧美研发团队最高频表达。',
        fullReplyEn: 'One quick blocker to flag: I am still waiting on the updated payment payload from backend to finalize end-to-end tests.',
        fullReplyZh: '同步一个小阻塞项：我目前还在等后端更新后的支付返回体，以便收尾端到端测试。',
        targetWord: 'blocker'
      },
      {
        id: 'standup-t3',
        type: 'builder',
        npcLine: 'Got it—I will sync with Maya from backend right after this call. Can you keep moving in the meantime?',
        npcZh: '收到，会后我马上找后端的 Maya 对齐。在此期间你能先继续推进其他部分吗？',
        intentZh: '可以，在此期间我打算先用模拟接口数据作为临时替代方案来验证界面状态。',
        promptHint: '主动提出临时变通方案，展现工程主动性',
        chunks: [
          'Yes, in the meantime,',
          'I can use mocked API data',
          'as a temporary workaround',
          'to verify the UI states.'
        ],
        shuffled: [
          'as a temporary workaround',
          'to verify the UI states.',
          'Yes, in the meantime,',
          'I can use mocked API data'
        ],
        grammarPoint: '时间过渡 + 目的不定式 · in the meantime ... as a workaround to do...',
        takeaway: 'in the meantime / as a temporary workaround',
        explanation: 'in the meantime（在此期间）衔接自然，as a temporary workaround to verify... 清楚说明了替代方案和目的。',
        fullReplyEn: 'Yes, in the meantime, I can use mocked API data as a temporary workaround to verify the UI states.',
        fullReplyZh: '可以，在此期间我可以先用模拟接口数据作为临时替代方案来验证界面状态。',
        targetWord: 'workaround'
      },
      {
        id: 'standup-t4',
        type: 'cloze',
        npcLine: 'Love that proactive plan. Assuming backend lands the endpoint by tomorrow noon, when do you think QA can start?',
        npcZh: '很棒的主动方案。假设后端明天中午合入接口，你预计测试同学什么时候能介入？',
        promptHint: '给出留有合理余量的交付时间预估，避免盲目拍胸脯',
        template: 'Assuming the schema does not change, a realistic ___ for handing this off to QA is Thursday afternoon.',
        options: ['estimate', 'estimating', 'estimated', 'estimationally'],
        answerIndex: 0,
        answerWord: 'estimate',
        acceptSpelling: ['estimate'],
        grammarPoint: '条件前提 + 名词主语 · Assuming..., a realistic estimate for ... is ...',
        takeaway: 'a realistic estimate for handing off to QA',
        explanation: '不定冠词 a + 形容词 realistic 后需要可数名词 estimate（工期评估）；用 Assuming... 明确前提条件是高阶职场习惯。',
        fullReplyEn: 'Assuming the schema does not change, a realistic estimate for handing this off to QA is Thursday afternoon.',
        fullReplyZh: '如果数据结构不变的话，交接给 QA 测试的务实预估时间是周四下午。',
        targetWord: 'estimate'
      },
      {
        id: 'standup-t5',
        type: 'polish',
        npcLine: 'Thursday afternoon keeps our Friday milestone intact. By the way, product also dropped a minor styling tweak into the backlog.',
        npcZh: '周四下午的话周五的里程碑就稳了。对了，产品刚在需求池里又提了一个小样式微调。',
        promptHint: '礼貌向经理确认优先级：是否先保核心结账缺陷修复，再看样式微调',
        chinglish: 'I have too many things, I cannot do both. Which one do you want me do first?',
        chinglishNote: '避免抱怨 too many things；职场对齐优先级应主动给出你的建议排序，请对方确认（prioritize A over B）。',
        options: [
          'Just to align on scope, should we prioritize the checkout stability fixes over that styling tweak for this sprint?',
          'Product always adds extra tasks, I do not have time to finish their styling thing.',
          'Please tell me what to do because I cannot handle two tasks together.',
          'I refuse to do the styling tweak until next month when I am free.'
        ],
        answerIndex: 0,
        grammarPoint: '优先级对齐 · prioritize A over B（将 A 置于 B 之前）',
        takeaway: 'align on scope / prioritize A over B',
        explanation: '用 Just to align on scope 开场，再用 prioritize A over B 给出专业建议并征询确认，展现资深工程师风范。',
        fullReplyEn: 'Just to align on scope, should we prioritize the checkout stability fixes over that styling tweak for this sprint?',
        fullReplyZh: '为了对齐本期范围，这个迭代我们是不是应该把结账稳定性修复排在样式微调之前？',
        targetWord: 'prioritize'
      }
    ]
  },

  // =========================================================================
  // 7. ENGLISH JOB INTERVIEW — STAR STORYTELLING & OWNERSHIP (L3-L4)
  // =========================================================================
  {
    id: 'job-interview',
    title: '全英文求职面试 · STAR 法则讲项目与挑战',
    enTitle: 'Behavioral Interview & STAR Storytelling',
    subtitle: '用 STAR 结构清晰讲出项目亮点、量化结果、复盘担当与高水平反问',
    category: 'workplace',
    categoryLabel: '职场沟通',
    level: 4,
    levelTag: 'L3-L4',
    durationMin: 6,
    linkedTextbooks: ['cet6', 'ielts'],
    accentColor: '#9A3412',
    setting: '跨国科技公司二面 · Hiring Manager 行为面试',
    goal: '运用 STAR 框架阐述高难度项目、量化业务价值、坦诚复盘失误并提出深度反问',
    npcName: 'Rachel Kim',
    npcRole: 'Hiring Manager · Product Engineering',
    npcInitials: 'RK',
    vocabWords: [
      {
        word: 'streamline',
        pos: 'v.',
        phonetic: '/ˈstriːmlaɪn/',
        zh: '精简；优化流程使之高效',
        syllables: 'stream·line',
        tip: '简历和面试含金量极高的动词：streamline the workflow',
        example: 'I led an effort to streamline our onboarding flow for enterprise clients.',
        exampleZh: '我牵头优化了企业客户的引导上线流程。',
        collocation: 'streamline a workflow / process'
      },
      {
        word: 'initiative',
        pos: 'n.',
        phonetic: '/ɪˈnɪʃətɪv/',
        zh: '主动权；倡议；专项举措',
        syllables: 'in·i·tia·tive',
        tip: '高频黄金短语：take the initiative to do sth.（主动去做某事）',
        example: 'I took the initiative to interview ten support agents before designing the fix.',
        exampleZh: '在设计修复方案前，我主动访谈了十位客服人员。',
        collocation: 'take the initiative to do sth.'
      },
      {
        word: 'measurable',
        pos: 'adj.',
        phonetic: '/ˈmeʒərəbl/',
        zh: '可量化的；显著可见的',
        syllables: 'meas·ur·a·ble',
        tip: 'measure(衡量) + able → 可量化的成果（measurable impact）',
        example: 'Within two months, the redesign delivered a measurable 28% drop in tickets.',
        exampleZh: '两个月内，这次改版带来了工单量下降 28% 的可量化成效。',
        collocation: 'deliver a measurable impact'
      },
      {
        word: 'constraint',
        pos: 'n.',
        phonetic: '/kənˈstreɪnt/',
        zh: '限制条件；约束',
        syllables: 'con·straint',
        tip: '面试讲挑战必用：under tight time/budget constraints',
        example: 'We had to ship the MVP under tight budget and timeline constraints.',
        exampleZh: '我们必须在紧张的预算和时间约束下交付最小可行产品。',
        collocation: 'under tight constraints'
      },
      {
        word: 'ownership',
        pos: 'n.',
        phonetic: '/ˈəʊnərʃɪp/',
        zh: '主人翁意识；责任担当',
        syllables: 'own·er·ship',
        tip: '大厂核心价值观词：take full ownership of a mistake',
        example: 'I took full ownership of the rollout delay and wrote a clear postmortem.',
        exampleZh: '我对发布延期承担了全部责任，并撰写了清晰的复盘报告。',
        collocation: 'take full ownership of'
      },
      {
        word: 'collaborate',
        pos: 'v.',
        phonetic: '/kəˈlæbəreɪt/',
        zh: '协作；跨团队合作',
        syllables: 'col·lab·o·rate',
        tip: 'col(共同) + labor(劳动) + ate → 协同合作，接介词 with',
        example: 'I collaborated closely with data analysts to validate every hypothesis.',
        exampleZh: '我与数据分析师紧密协作，验证了每一项假设。',
        collocation: 'collaborate closely with'
      },
      {
        word: 'scalable',
        pos: 'adj.',
        phonetic: '/ˈskeɪləbl/',
        zh: '可扩展的；能规模化的',
        syllables: 'scal·a·ble',
        tip: 'scale(规模) + able → 能承接未来增长的架构或方案',
        example: 'We wanted a scalable architecture that would support ten times the traffic.',
        exampleZh: '我们需要一套能够支撑十倍流量的可扩展架构。',
        collocation: 'a scalable solution / architecture'
      }
    ],
    turns: [
      {
        id: 'interview-t1',
        type: 'cloze',
        npcLine: 'Thanks for joining today! To start off, could you walk me through a project where you improved a broken process?',
        npcZh: '感谢今天参加面试！先热个身，你能带我回顾一个你改进低效流程的项目吗？',
        promptHint: '用 STAR 开篇（Situation + Task）说明你牵头优化了客户引导流程',
        template: 'Sure—at my previous company, customer setup took nearly a week, so I led a project to ___ our onboarding workflow.',
        options: ['streamline', 'streamlined', 'streamlining', 'stream'],
        answerIndex: 0,
        answerWord: 'streamline',
        acceptSpelling: ['streamline'],
        grammarPoint: '动词不定式表目的 · lead a project to streamline...',
        takeaway: 'lead a project to streamline the workflow',
        explanation: 'to 后接动词原形构成目的不定式；streamline 比 make better 精准得多，专门指“精简并提效复杂流程”。',
        fullReplyEn: 'Sure—at my previous company, customer setup took nearly a week, so I led a project to streamline our onboarding workflow.',
        fullReplyZh: '好的——在上一家公司，客户初始化一度需要近一周，于是我牵头做了一个项目来精简优化客户引导流程。',
        targetWord: 'streamline'
      },
      {
        id: 'interview-t2',
        type: 'builder',
        npcLine: 'That sounds like a high-impact problem. What specific steps did you personally take to diagnose the root cause?',
        npcZh: '听起来是个很有价值的问题。你个人具体采取了哪些步骤来定位根因？',
        intentZh: '我主动访谈了十位一线客服，并在紧张的时间限制下梳理出三大卡点。',
        promptHint: '在 STAR 的 Action 环节突出你的主动性与执行力',
        chunks: [
          'I took the initiative',
          'to interview ten support agents',
          'and mapped out the top bottlenecks',
          'under a tight two-week constraint.'
        ],
        shuffled: [
          'and mapped out the top bottlenecks',
          'under a tight two-week constraint.',
          'I took the initiative',
          'to interview ten support agents'
        ],
        grammarPoint: '动作链表达 · take the initiative to do ... and map out ...',
        takeaway: 'take the initiative to ... under a tight constraint',
        explanation: '面试官最看重“你个人做了什么（I）”，take the initiative to do sth. 精准传递主动担当。',
        fullReplyEn: 'I took the initiative to interview ten support agents and mapped out the top bottlenecks under a tight two-week constraint.',
        fullReplyZh: '我主动访谈了十位客服人员，并在紧迫的两周时间约束下梳理出了核心瓶颈。',
        targetWord: 'initiative'
      },
      {
        id: 'interview-t3',
        type: 'polish',
        npcLine: 'Smart move talking directly to support. What was the final outcome once your changes went live?',
        npcZh: '直接找客服一线聊非常聪明。你的改动上线后，最终取得了什么成果？',
        promptHint: '在 STAR 的 Result 环节用量化指标展示明确业务回报',
        chinglish: 'After we finished, everyone worked very hard and the customers were very happy with the good result.',
        chinglishNote: '面试结果最忌空泛（very hard / very happy）；应呈现时间窗口 + 可量化数据 + 业务意义。',
        options: [
          'Within six weeks, the new flow delivered a measurable impact: setup time dropped by 60% and support tickets fell by a third.',
          'The result was super good because all my teammates tried their best every day.',
          'Our boss praised us a lot and customers stopped complaining so much.',
          'We finished on time and made the system much better than before.'
        ],
        answerIndex: 0,
        grammarPoint: '量化结果句式 · Within [time], X delivered a measurable impact: ...',
        takeaway: 'deliver a measurable impact / drop by 60%',
        explanation: '以具体时间窗口（Within six weeks）加冒号引出两组硬指标（dropped by 60%, fell by a third），说服力瞬间拉满。',
        fullReplyEn: 'Within six weeks, the new flow delivered a measurable impact: setup time dropped by 60% and support tickets fell by a third.',
        fullReplyZh: '上线六周内，新流程带来了可量化的成效：客户配置耗时下降了 60%，支持工单减少了三分之一。',
        targetWord: 'measurable'
      },
      {
        id: 'interview-t4',
        type: 'cloze',
        npcLine: 'Impressive numbers. Still, no project goes 100% smoothly—tell me about a setback you hit and how you handled it.',
        npcZh: '数据很亮眼。不过没有项目是一帆风顺的——能聊聊你遇到的一个挫折以及怎么处理的吗？',
        promptHint: '坦诚承认早期低估了旧版数据迁移，并迅速担责止损与复盘',
        template: 'Early on, I underestimated legacy data edge cases; I took full ___ of the delay, communicated transparently, and added automated checks.',
        options: ['ownership', 'owner', 'own', 'owning'],
        answerIndex: 0,
        answerWord: 'ownership',
        acceptSpelling: ['ownership'],
        grammarPoint: '高频面试动词短语 · take full ownership of sth.',
        takeaway: 'take full ownership of the delay',
        explanation: '形容词 full 后需接抽象名词 ownership；面试谈失误的黄金公式是“坦诚担责 + 透明沟通 + 机制化预防”。',
        fullReplyEn: 'Early on, I underestimated legacy data edge cases; I took full ownership of the delay, communicated transparently, and added automated checks.',
        fullReplyZh: '项目早期我低估了历史数据的边界情况；我对这次延期承担了全部责任，透明同步了进展，并补齐了自动化校验。',
        targetWord: 'ownership'
      },
      {
        id: 'interview-t5',
        type: 'builder',
        npcLine: 'I really appreciate that candor and systematic follow-through. We have a few minutes left—what questions do you have for me?',
        npcZh: '很欣赏你的坦诚和系统化改进意识。我们还剩几分钟，你有什么问题想问我吗？',
        intentZh: '如果我加入团队，您在头九十天里最看重哪些成果，以便我们构建可扩展的系统？',
        promptHint: '提出一个体现业务洞察与前 90 天目标感的反问问题',
        chunks: [
          'What would success look like',
          'in the first ninety days',
          'as the team builds',
          'a more scalable platform?'
        ],
        shuffled: [
          'as the team builds',
          'What would success look like',
          'a more scalable platform?',
          'in the first ninety days'
        ],
        grammarPoint: '反问高分句式 · What would success look like in the first 90 days?',
        takeaway: 'What would success look like in the first ninety days?',
        explanation: '用虚拟语气 would 使提问温和而有前瞻性，聚焦前 90 天成功标准与 scalable platform，让面试官印象深刻。',
        fullReplyEn: 'What would success look like in the first ninety days as the team builds a more scalable platform?',
        fullReplyZh: '随着团队构建更具扩展性的平台，在入职头九十天里，您认为怎样的表现才算成功？',
        targetWord: 'scalable'
      }
    ]
  },

  // =========================================================================
  // 8. INTERNATIONAL ACADEMIC DEFENSE — EVIDENCE, HEDGING & Q&A (L4-L5)
  // =========================================================================
  {
    id: 'academic-defense',
    title: '国际学术答辩 · 论据阐述、审慎让步与回应质疑',
    enTitle: 'Academic Defense & Critical Q&A',
    subtitle: '掌握学术模糊限定（Hedging）、客观承认局限与从容回应评委尖锐质询',
    category: 'academic',
    categoryLabel: '学术答辩',
    level: 5,
    levelTag: 'L4-L5',
    durationMin: 6,
    linkedTextbooks: ['ielts', 'cet6'],
    accentColor: '#5B21B6',
    setting: '国际学术年会论文答辩现场 · 评审委员 Q&A 环节',
    goal: '有理有据捍卫研究方法论、审慎承认样本局限、区分相关与因果并展望后续研究',
    npcName: 'Prof. Julian Mercer',
    npcRole: 'Panel Chair · Applied Linguistics Symposium',
    npcInitials: 'JM',
    vocabWords: [
      {
        word: 'methodology',
        pos: 'n.',
        phonetic: '/ˌmeθəˈdɒlədʒi/',
        zh: '方法论；研究方法体系',
        syllables: 'meth·od·ol·o·gy',
        tip: 'method(方法) + ology(学说/体系) → 学术论文第三章核心词',
        example: 'We chose a mixed-methods methodology to capture both scores and learner reflections.',
        exampleZh: '我们采用了混合研究方法，以同时捕捉成绩数据与学习者反思。',
        collocation: 'mixed-methods methodology'
      },
      {
        word: 'limitation',
        pos: 'n.',
        phonetic: '/ˌlɪmɪˈteɪʃn/',
        zh: '局限性；制约因素',
        syllables: 'lim·i·ta·tion',
        tip: '学术答辩坦承不足用 acknowledge a limitation',
        example: 'That is a fair critique, and we explicitly acknowledge sample size as a limitation.',
        exampleZh: '这是一个公允的批评，我们明确承认样本量是一项局限。',
        collocation: 'acknowledge a key limitation'
      },
      {
        word: 'mitigate',
        pos: 'v.',
        phonetic: '/ˈmɪtɪɡeɪt/',
        zh: '缓解；减轻（偏差或风险）',
        syllables: 'mit·i·gate',
        tip: '雅思/学术高阶替换动词：mitigate bias（减轻偏差）',
        example: 'To mitigate selection bias, we randomized participants across three cohorts.',
        exampleZh: '为了减轻选择偏差，我们将参与者随机分配到三个组别。',
        collocation: 'mitigate bias / mitigate the risk'
      },
      {
        word: 'correlate',
        pos: 'v.',
        phonetic: '/ˈkɒrəleɪt/',
        zh: '相互关联；呈相关性',
        syllables: 'cor·re·late',
        tip: 'cor(共同) + relate(联系) → 相关联，固定接介词 with',
        example: 'Spaced retrieval appears to correlate strongly with long-term retention.',
        exampleZh: '间隔提取似乎与长期记忆保持呈高度正相关。',
        collocation: 'correlate strongly with'
      },
      {
        word: 'hypothesis',
        pos: 'n.',
        phonetic: '/haɪˈpɒθəsɪs/',
        zh: '假设；假说（复数 hypotheses）',
        syllables: 'hy·poth·e·sis',
        tip: '注意复数形式为 hypotheses（-is 变 -es）',
        example: 'Our findings largely support the initial hypothesis regarding contextual cues.',
        exampleZh: '我们的研究结果在很大程度上支持了关于语境线索的初始假设。',
        collocation: 'support / test a hypothesis'
      },
      {
        word: 'robust',
        pos: 'adj.',
        phonetic: '/rəʊˈbʌst/',
        zh: '稳健的；经得起检验的',
        syllables: 'ro·bust',
        tip: '学术评价方法或结果扎实可靠：robust findings / robust design',
        example: 'The statistical effect remained robust even after controlling for prior proficiency.',
        exampleZh: '即使控制了原有语言水平，这一统计效应依然保持稳健。',
        collocation: 'remain robust across cohorts'
      },
      {
        word: 'generalize',
        pos: 'v.',
        phonetic: '/ˈdʒenrəlaɪz/',
        zh: '推广；泛化（结论）',
        syllables: 'gen·er·al·ize',
        tip: '学术审慎表达：cautious about generalizing these findings to...',
        example: 'We should be cautious about generalizing these results beyond adult learners.',
        exampleZh: '将这些结论推广到成人学习者以外的群体时，我们应保持审慎。',
        collocation: 'generalize findings to broader populations'
      }
    ],
    turns: [
      {
        id: 'defense-t1',
        type: 'cloze',
        npcLine: 'Thank you for a clear presentation. Could you first justify why you combined test scores with learner interviews rather than using a purely quantitative design?',
        npcZh: '感谢清晰的陈述。你能否先解释一下，为什么将测试成绩与学习者访谈结合，而不是采用纯定量设计？',
        promptHint: '阐述采用混合研究方法论的学术理据：同时捕捉结果指标与认知过程',
        template: 'We adopted a mixed-methods ___ because test scores show what improved, while interviews reveal why contextual learning worked.',
        options: ['methodology', 'methodical', 'methodically', 'methodize'],
        answerIndex: 0,
        answerWord: 'methodology',
        acceptSpelling: ['methodology'],
        grammarPoint: '学术对比阐述 · adopted a mixed-methods methodology because ... while ...',
        takeaway: 'adopt a mixed-methods methodology',
        explanation: '复合形容词 mixed-methods 后需要名词 methodology（方法论）；while 连接两组对照子句，逻辑严密。',
        fullReplyEn: 'We adopted a mixed-methods methodology because test scores show what improved, while interviews reveal why contextual learning worked.',
        fullReplyZh: '我们采用了混合研究方法，因为测试分数反映的是“提升了什么”，而访谈揭示的是“语境学习为何有效”。',
        targetWord: 'methodology'
      },
      {
        id: 'defense-t2',
        type: 'polish',
        npcLine: 'Fair enough. However, your sample only included 64 university students from one campus. Does that not weaken your claim?',
        npcZh: '有道理。但你的样本仅包含一所高校的 64 名大学生，这难道不会削弱你的结论吗？',
        promptHint: '不卑不亢地接受批评、坦诚承认样本局限，同时指出在同类群体中结果依然稳健',
        chinglish: 'No, 64 students is already enough, I think you did not look carefully at our statistical table.',
        chinglishNote: '答辩最忌防御性反呛评委；应先肯定评委切中要点（That is a fair critique），坦承局限（limitation）再稳健界定适用边界。',
        options: [
          'That is a fair critique, and we explicitly acknowledge the modest sample size as a key limitation of this pilot study.',
          'Actually 64 students is very big for our budget, so our conclusion cannot be wrong.',
          'You misunderstood our paper; we never said our sample size was a problem.',
          'Maybe the sample is small, but every academic paper has some mistakes anyway.'
        ],
        answerIndex: 0,
        grammarPoint: '学术审慎让步 · That is a fair critique, and we explicitly acknowledge ... as a limitation',
        takeaway: 'acknowledge X as a key limitation',
        explanation: '先用 That is a fair critique 展现学术格局，再用 explicitly acknowledge... as a limitation 化被动为主动。',
        fullReplyEn: 'That is a fair critique, and we explicitly acknowledge the modest sample size as a key limitation of this pilot study.',
        fullReplyZh: '这是一个非常公允的批评，我们也明确承认较小的样本量是这项先导研究的一项关键局限。',
        targetWord: 'limitation'
      },
      {
        id: 'defense-t3',
        type: 'builder',
        npcLine: 'I appreciate that transparency. Within those 64 participants, how did you ensure prior English proficiency did not skew the results?',
        npcZh: '欣赏你的坦诚。在这 64 名参与者中，你如何确保原有英语水平不会扭曲实验结果？',
        intentZh: '为了减轻选择偏差，我们通过前测分层将参与者随机分配到了两个实验组。',
        promptHint: '清晰说明控制混淆变量以减轻偏差的具体实验操作',
        chunks: [
          'To mitigate selection bias,',
          'we stratified participants',
          'by baseline proficiency',
          'before randomizing them into groups.'
        ],
        shuffled: [
          'before randomizing them into groups.',
          'we stratified participants',
          'To mitigate selection bias,',
          'by baseline proficiency'
        ],
        grammarPoint: '目的状语前置 + 学术动名词 · To mitigate..., we ... before randomizing...',
        takeaway: 'To mitigate selection bias, stratify by baseline proficiency',
        explanation: 'To mitigate selection bias 开篇点出方法意图，before 后接动名词 randomizing，语言凝练地道。',
        fullReplyEn: 'To mitigate selection bias, we stratified participants by baseline proficiency before randomizing them into groups.',
        fullReplyZh: '为了减轻选择偏差，我们在随机分组之前先按初始水平对参与者进行了分层。',
        targetWord: 'mitigate'
      },
      {
        id: 'defense-t4',
        type: 'cloze',
        npcLine: 'And in Section 4, are you claiming that scenario practice directly caused the 22% jump in spoken accuracy?',
        npcZh: '那么在第四节中，你是在断言场景演练直接导致了口语准确度 22% 的跃升吗？',
        promptHint: '运用学术模糊限定（Hedging），审慎区分“显著相关”与“绝对因果”',
        template: 'We are careful not to overstate causality; rather, our data indicate that scenario practice tends to ___ strongly with spoken accuracy.',
        options: ['correlate', 'correlation', 'correlative', 'correlated'],
        answerIndex: 0,
        answerWord: 'correlate',
        acceptSpelling: ['correlate'],
        grammarPoint: '学术限定语（Hedging）· tend to correlate strongly with',
        takeaway: 'careful not to overstate causality / correlate strongly with',
        explanation: 'tends to 后接动词原形 correlate；区分 correlation 与 causality 是国际学术答辩的加分素养。',
        fullReplyEn: 'We are careful not to overstate causality; rather, our data indicate that scenario practice tends to correlate strongly with spoken accuracy.',
        fullReplyZh: '我们很注意不过度夸大因果关系；更准确地说，我们的数据表明场景演练往往与口语准确度呈高度正相关。',
        targetWord: 'correlate'
      },
      {
        id: 'defense-t5',
        type: 'builder',
        npcLine: 'Very measured response. Finally, how do you see this line of research expanding in your next paper?',
        npcZh: '非常审慎的回应。最后一个问题，你计划在下一篇论文中如何拓展这一研究方向？',
        intentZh: '在将结论推广到更广泛群体之前，我们计划跨多所院校开展纵向追踪研究。',
        promptHint: '审慎界定外部效度，并提出具体可行的后续研究计划',
        chunks: [
          'Before generalizing these findings',
          'to broader age groups,',
          'we plan to run a longitudinal study',
          'across multiple institutions.'
        ],
        shuffled: [
          'we plan to run a longitudinal study',
          'Before generalizing these findings',
          'across multiple institutions.',
          'to broader age groups,'
        ],
        grammarPoint: '时间介词 + 动名词短语 · Before generalizing X to Y, we plan to...',
        takeaway: 'Before generalizing these findings to broader groups...',
        explanation: 'Before 后接动名词短语 generalizing these findings to... 体现严谨的外部效度意识，并自然引出下一步研究设计。',
        fullReplyEn: 'Before generalizing these findings to broader age groups, we plan to run a longitudinal study across multiple institutions.',
        fullReplyZh: '在将这些发现推广到更广泛的年龄群体之前，我们计划跨多所院校开展一项纵向追踪研究。',
        targetWord: 'generalize'
      }
    ]
  }
];

export function getScenarioById(id) {
  if (!id) return null;
  return SCENARIOS.find(s => s.id === id) || null;
}

export function getRecommendedScenariosForTextbook(textbookId, limit = 3) {
  const maxItems = Math.max(1, Number(limit) || 3);
  if (!textbookId) {
    return SCENARIOS.slice(0, maxItems);
  }
  const scored = SCENARIOS.map((sc, index) => {
    const pos = Array.isArray(sc.linkedTextbooks) ? sc.linkedTextbooks.indexOf(textbookId) : -1;
    // Primary textbook match gets highest score, secondary next, then original order
    const score = pos === 0 ? 100 : pos === 1 ? 60 : pos > 1 ? 30 : 0;
    return { sc, score, index };
  });
  scored.sort((a, b) => (b.score - a.score) || (a.index - b.index));
  return scored.slice(0, maxItems).map(item => item.sc);
}
