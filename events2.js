/* ==========================================================================
   事件库（下）：家人事件 + 场所事件 + 开学事件
   - 选项设计同 events.js：每个选项都有得有失；🎲 看发挥的选项成败由属性决定
   ========================================================================== */

const FAMILY_EVENTS = [
  {
    id: 'family_walk', type: 'family', title: '晚饭后散步', icon: '🌆', weight: 9, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    desc: '吃完晚饭，家里难得没人忙着手里的事，有人提议一起下楼走走。晚风里有桂花和炒栗子的味道。',
    effects: { familyRel: 5, mood: 4, stress: -3 },
    result: '你们沿着小区外的马路慢慢走，大人讲起自己小时候的糗事，笑得直不起腰。你走在中间，觉得这条路要是再长一点就好了。'
  },
  {
    id: 'family_homework', type: 'family', title: '辅导作业', icon: '📐', weight: 9, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '晚饭后，大人搬了把椅子坐到你旁边：“今天的作业写完了吗？拿来我看看。”',
    choices: [
      { text: '乖乖拿出作业，认真听TA讲', hint: '亲密↑ 学业↑ 毅力↑ 心情↓ 压力↑', effects: { familyRel: 3, knowledge: 5, will: 1, mood: -1, stress: 2 }, result: '大人讲得仔细，你听得认真。虽然少看了一集动画片，但那几道原本不会的题，你全都弄懂了。' },
      { text: '嫌TA讲得啰嗦，自己埋头写', hint: '亲密↓ 学业↑ 智力↑ 毅力↑ 心情↑', effects: { familyRel: -2, knowledge: 3, intel: 1, will: 1, mood: 1 }, result: '你握着笔自己琢磨，花了双倍的时间，居然也做对了。只是旁边的人坐了一会儿，默默起身走了。' },
      { text: '撒娇：“先陪我玩十分钟嘛！”', hint: '亲密↑ 心情↑↑ 压力↓ 毅力↓ 学业↑', effects: { familyRel: 4, mood: 4, stress: -2, knowledge: 1, will: -1 }, result: '十分钟后还有十分钟，最后作业是踩着点写完的。大人一边摇头一边笑：“下不为例啊。”' }
    ]
  },
  {
    id: 'family_compare', type: 'family', title: '别人家的孩子', icon: '🏆', weight: 9, minGrade: 1, maxGrade: 6, valence: 0,
    when: (s) => s.family.expectation >= 60,
    desc: '饭桌上，有人忽然提起：“你看隔壁的×××，这次又考了双百。你再看看你。”空气一下子安静了。',
    choices: [
      { text: '顶回去：“那你让×××当你的小孩啊！”', hint: '亲密↓↓ 心情↑ 压力↓', effects: { familyRel: -5, mood: 2, stress: -1 }, result: '话一出口你就后悔了。大人愣在原地，筷子停在半空。这顿饭谁都没再说话，你却觉得胸口那股闷气终于出去了。' },
      { text: '低头扒饭，默默听着', hint: '亲密↑ 毅力↑↑ 心情↓↓ 压力↑↑', effects: { familyRel: 1, will: 2, mood: -3, stress: 3 }, result: '你把米饭嚼了很久才咽下去，喉咙里像堵着一团棉花。' },
      { text: '认真说：“我这次会努力的，你看着吧。”', hint: '亲密↑ 毅力↑ 学业↑ 心情↓ 压力↑', effects: { familyRel: 2, will: 1, knowledge: 2, mood: -2, stress: 2 }, result: '大人看了你一会儿，语气软了下来：“行，那我可记住了。”话说出口，你自己也悄悄上了心。' }
    ]
  },
  {
    id: 'family_quarrel', type: 'family', title: '夜里的争吵', icon: '🌒', weight: 10, minGrade: 1, maxGrade: 6, valence: -1, auto: true,
    when: (s) => s.family.harmony < 76,
    desc: '夜里，你被客厅里压低的争吵声吵醒。门缝里漏出一线灯光，大人的声音一句比一句急，你缩在被窝里，一动也不敢动。',
    effects: { familyRel: -3, mood: -6, stress: 5 },
    result: '第二天早上，他们像什么都没发生过一样叫你起床吃饭。可你还是敏锐地发现，有人眼睛有点肿。'
  },
  {
    id: 'family_cooking', type: 'family', title: '一起包饺子', icon: '🥟', weight: 8, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    desc: '周末，家里决定包饺子。你被安排负责把面团按成小圆饼，结果按得满手都是面粉，连鼻尖上都沾了一点。',
    effects: { familyRel: 5, mood: 5, stress: -2 },
    result: '有人笑着拿手机给你拍了张照，还有人把一枚洗干净的硬币包进其中一个饺子里：“谁吃到，今年运气最好。”'
  },
  {
    id: 'family_forgot', type: 'family', title: '被放鸽子', icon: '🎡', weight: 8, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '大人上周明明答应你，这周末带你去游乐园。可到了周六早上，一个接起了工作电话，一个开始翻找车钥匙——然后同时说：“下周再去，好不好？”',
    choices: [
      { text: '懂事地说“没关系”，还反过来安慰他们', hint: '亲密↑↑ 毅力↑↑ 心情↓ 压力↑', effects: { familyRel: 4, will: 2, mood: -3, stress: 1 }, result: '你点点头，回房间把画好的游乐园路线图折起来，塞进了抽屉最里面。大人站在门口看了你好久，晚上悄悄给你煮了碗面。' },
      { text: '把房门一摔，大哭一场', hint: '亲密↓ 心情↑ 压力↓↓', effects: { familyRel: -3, mood: 2, stress: -3 }, result: '门“砰”地一声关上。你在房间里哭得喘不上气，哭完倒觉得心里空了一块，也轻了一块。门外安静了很久，最后传来轻轻的敲门声。' },
      { text: '提出条件：“那陪我去公园，不许看手机！”', hint: '亲密↓ 心情↑ 魅力↑ 压力↓', effects: { familyRel: -1, mood: 3, charm: 1, stress: -1 }, result: '大人对视了一眼，脸上有点挂不住，还是收起了手机。那天下午，你在公园里赢了TA三局飞行棋。' }
    ]
  },
  {
    id: 'family_praise', type: 'family', title: '家长会的表扬', icon: '🌸', weight: 9, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    when: (s) => s.stats.knowledge >= 45,
    desc: '家长会结束后，大人一进门就扬着手里的笔记本：“老师今天当着全班家长的面表扬你了！说你上课积极，作业也认真。”',
    effects: { familyRel: 5, mood: 5, stress: -2, will: 1 },
    result: '晚饭多了一道你最爱吃的菜。有人假装不在意，却偷偷把最大的一块夹进了你碗里。'
  },
  {
    id: 'family_scold', type: 'family', title: '家长会的批评', icon: '🌩️', weight: 9, minGrade: 1, maxGrade: 6, valence: -1, auto: true,
    when: (s) => s.stats.knowledge < 40 && s.week >= 4,
    desc: '家长会结束后，大人一路上都没说话。到家关上门，才沉着脸开口：“老师说你这段时间上课总走神，作业也马虎。”',
    effects: { familyRel: -3, mood: -5, stress: 4, will: 1 },
    result: '你站在玄关，鞋都没来得及换。那一晚，家里的灯亮到很晚，你的心情也沉到了谷底。'
  },
  {
    id: 'family_illness', type: 'family', title: '半夜发烧', icon: '🌡️', weight: 7, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    desc: '半夜你烧得迷迷糊糊，是家里人先发现的。有人背着你下楼，有人在一旁举着手机照明，一路小声催着出租车司机开快点。',
    effects: { familyRel: 6, mood: 3, stress: -2 },
    result: '从医院回来，有人给你熬了白粥，有人坐在床边给你换退烧贴。你含着体温计想：生病虽然难受，但被这样照顾着，好像也没那么糟。'
  },
  {
    id: 'family_cousin', type: 'family', title: '亲戚家的表弟', icon: '🧸', weight: 7, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '过年走亲戚，表弟看上了你最喜欢的那个玩具，抱着不撒手。大人们笑着打圆场：“你是大的，让着点弟弟嘛。”',
    choices: [
      { text: '咬咬牙，让给他', hint: '亲密↑ 毅力↑ 心情↓ 压力↑', effects: { familyRel: 3, will: 1, mood: -3, stress: 1 }, result: '你看着表弟欢天喜地地把玩具抱走，心疼得直抽抽。有人摸了摸你的头，悄悄往你兜里塞了两颗糖。' },
      { text: '一把抢回来：“这是我的！”', hint: '亲密↓ 毅力↑ 心情↑ 压力↑', effects: { familyRel: -2, will: 1, mood: 2, stress: 1 }, result: '表弟当场嚎啕大哭。大人们的脸色有点尴尬，你攥着玩具，心里也并不痛快。' },
      { text: '提议：“轮流玩，每人十分钟。”', hint: '亲密↑ 情商↑↑ 魅力↑ 压力↑', effects: { familyRel: 2, eq: 2, charm: 1, stress: 1 }, result: '表弟想了想，居然同意了。大人们都说你懂事，你翘着脚坐在沙发上当起了计时员，只是盯着钟表的每一分钟都格外漫长。' }
    ]
  },
  {
    id: 'family_story', type: 'family', title: '睡前聊天', icon: '🛏️', weight: 8, minGrade: 1, maxGrade: 4, valence: 0,
    desc: '关灯前，门外传来轻轻的脚步声。有人坐到你的床边：“今天在学校过得怎么样？有没有什么想跟我说的？”',
    choices: [
      { text: '绘声绘色地讲了一整天的趣事', hint: '亲密↑↑ 心情↑ 情商↑ 压力↑', effects: { familyRel: 5, mood: 4, eq: 1, stress: 1 }, result: '你从早读讲到体育课，连谁掉了一颗牙都没落下。越讲越精神，直到被强行按进被窝，脑子里还在放电影。' },
      { text: '把心里的委屈说了出来', hint: '亲密↑ 压力↓↓ 毅力↑ 心情↓', effects: { familyRel: 2, mood: -1, stress: -3, will: 1 }, result: '说着说着你声音有点哽咽。对方没有急着讲道理，只是拍了拍你的背：“我知道了，明天会好起来的。”那晚你睡得特别沉。' },
      { text: '翻个身：“没什么好说的，我困了。”', hint: '亲密↓ 心情↑ 压力↓↓', effects: { familyRel: -3, mood: 1, stress: -4 }, result: '门被轻轻带上，房间重新安静下来。你睁着眼睛看天花板，忽然有点后悔，却也没有再开口。' }
    ]
  },
  {
    id: 'family_allowance', type: 'family', title: '第一笔零花钱', icon: '💴', weight: 7, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '这周你拿到了人生中第一笔“巨款”——十块钱零花钱。大人把纸币递给你：“自己想想，要怎么花。”',
    choices: [
      { text: '全部存起来，放进小铁盒', hint: '毅力↑↑ 亲密↑ 心情↓', effects: { familyRel: 1, will: 2, mood: -1 }, result: '你把十块钱抚平，郑重地放进小铁盒。虽然什么都没买，但看着铁盒里的“资产”，你心里踏实极了。' },
      { text: '买一包零食，和家人分着吃', hint: '亲密↑↑ 心情↑↑ 压力↓ 毅力↓', effects: { familyRel: 4, mood: 4, stress: -1, will: -1 }, result: '你挑了平时舍不得买的薯片，回家倒在盘子里，一家人你一片我一片，很快就见了底。钱花光了，屋子里倒是香了一晚上。' },
      { text: '买一个一直想要的小玩具', hint: '心情↑↑ 魅力↑ 亲密↓ 毅力↓', effects: { mood: 5, charm: 1, familyRel: -1, will: -1 }, result: '你抱着新玩具回了家，第二天还带去了学校，同学们都围过来看。大人看了一眼价格，欲言又止，最后只说：“下不为例啊。”' }
    ]
  },
  {
    id: 'family_bad_mood', type: 'family', title: '大人的坏心情', icon: '🌫️', weight: 7, minGrade: 1, maxGrade: 6, valence: -1, auto: true,
    when: (s) => s.stats.stress >= 55 || s.familyRel < 50,
    desc: '这周家里气压很低。大人下班回来就沉着脸，你只是不小心把水杯碰倒，就被凶了一句。你知道TA不是真的在生你的气，可还是很难过。',
    effects: { familyRel: -2, mood: -5, stress: 4 },
    result: '你默默拿抹布擦干桌子，回了自己房间。原来大人也会有控制不住情绪的时候。'
  },
  {
    id: 'family_cleaning', type: 'family', title: '周末大扫除', icon: '🧹', weight: 7, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '周六一早，家里决定来一次大扫除。有人叉着腰宣布：“谁干得多，中午就加一个鸡腿！”',
    choices: [
      { text: '撸起袖子，把自己的房间收拾干净', hint: '亲密↑↑ 毅力↑↑ 心情↑ 压力↑', effects: { familyRel: 4, will: 2, mood: 1, stress: 1 }, result: '你把书桌、床底和衣柜整理得井井有条，还翻出了失踪半年的橡皮。看着焕然一新的房间，心情都亮堂了。' },
      { text: '随便糊弄两下，躲回房间', hint: '亲密↓ 心情↑ 压力↓', effects: { familyRel: -2, mood: 2, stress: -2 }, result: '你拿着抹布在桌角画了几个圈就溜了。中午的鸡腿，自然也没你的份。' },
      { text: '主动帮大人擦窗户', hint: '亲密↑↑ 魅力↑ 心情↑ 压力↑', effects: { familyRel: 5, charm: 1, mood: 2, stress: 1 }, foreshadow: 'family_promise', result: '你踩着小板凳，把窗户擦得能照出人影，胳膊酸得抬不起来。大人兑现承诺，把最大的鸡腿夹给了你。' }
    ]
  }
];

const PLACE_EVENTS = [
  /* ---------- 公园 ---------- */
  {
    id: 'park_run', type: 'place', place: 'park', title: '草地疯跑', icon: '🌿', weight: 10, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    desc: '公园里的草地刚浇过水，空气里全是青草味。你把书包往长椅上一扔，撒腿就跑了起来。',
    effects: { body: 2, mood: 4, stress: -3 },
    result: '你追着鸽子跑过大半个公园，直到肚子笑得发疼。回家路上，腿是酸的，心里却轻飘飘的。'
  },
  {
    id: 'park_ants', type: 'place', place: 'park', title: '蚂蚁搬家', icon: '🐜', weight: 9, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '你在老槐树下发现了一队搬家的蚂蚁，它们排着长长的队，驮着比自己大好几倍的面包屑。',
    choices: [
      { text: '蹲下来，津津有味地观察半天', hint: '智力↑↑ 心情↑ 压力↓', effects: { intel: 2, mood: 2, stress: -2 }, result: '你数到第三十七只的时候，蚂蚁队伍终于钻进了树根下的洞。你拍拍发麻的腿，觉得自己像刚看完一部纪录片。' },
      { text: '掰一小块饼干喂它们', hint: '情商↑ 魅力↑ 心情↑ 压力↓', effects: { eq: 1, charm: 1, mood: 1, stress: -1 }, result: '饼干屑一落地，蚂蚁们立刻围了过来。你蹲在旁边小声给它们加油，路过的大爷笑着摇了摇头。' },
      { text: '拿小树枝挡住路，看它们怎么办', hint: '智力↑ 心情↑↑ 压力↓', effects: { intel: 1, mood: 3, stress: -1 }, result: '蚂蚁们乱了一阵，很快绕过树枝重新排好了队。你不得不佩服这些小东西的聪明，又有点小小的失望。' }
    ]
  },
  {
    id: 'park_fall', type: 'place', place: 'park', title: '滑梯摔跤', icon: '🩹', weight: 8, minGrade: 1, maxGrade: 6, valence: -1, auto: true,
    desc: '你从滑梯上冲下来，脚下一滑，结结实实地摔了个屁股墩。膝盖蹭破了皮，火辣辣地疼。',
    effects: { mood: -4, stress: 2 },
    result: '你龇牙咧嘴地爬起来，拍了拍裤子上的土。旁边的小孩看了你一眼，又继续玩自己的去了。'
  },
  {
    id: 'park_puppy', type: 'place', place: 'park', title: '纸箱里的小狗', icon: '🐶', weight: 7, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '公园角落的纸箱里，蜷着一只脏兮兮的小奶狗，正用湿漉漉的眼睛看着你。',
    choices: [
      { text: '把口袋里的饼干全分给它', hint: '情商↑ 魅力↑ 心情↑ 压力↓', effects: { eq: 1, charm: 1, mood: 3, stress: -2 }, result: '小狗狼吞虎咽地吃完，还舔了舔你的手指。你蹲在那儿陪了它很久，直到它在纸箱里睡着，才想起自己肚子还是空的。' },
      { text: '跑回家，问大人能不能收养它', hint: '亲密↑ 情商↑ 心情↑ 压力↑', effects: { familyRel: 3, eq: 1, mood: 3, stress: 1 }, result: '你一路跑回家，拽着大人的衣角回到公园。虽然最后没能把它带回家，但大人帮它找了个旧毛巾，还答应明天来看看。' },
      { text: '蹲下来陪它玩一会儿，再赶去玩滑梯', hint: '心情↑↑ 体质↑ 压力↓', effects: { mood: 4, body: 1, stress: -1 }, result: '你和小狗在草地上滚作一团，笑得肚子疼。等想起滑梯，太阳已经偏西了，你拍拍裤子上的草屑，觉得今天没白来。' }
    ]
  },
  {
    id: 'park_swing', type: 'place', place: 'park', title: '秋千争夺战', icon: '🛝', weight: 7, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '你好不容易等到一个空秋千，刚坐上去，一个高年级的男孩就横在你面前：“下来，这个我先看上的。”',
    choices: [
      { text: '抓紧绳子：“是我先来的！”', hint: '毅力↑↑ 心情↓ 压力↑', effects: { will: 2, mood: -1, stress: 2 }, result: '你攥得手心发白，声音却一点没抖。那个男孩“啧”了一声，嘟囔着走开了。你坐在秋千上，心跳得飞快。' },
      { text: '让给他，自己去玩滑梯，还认识了新朋友', hint: '情商↑ 魅力↑ 心情↓ 压力↓', effects: { eq: 1, charm: 1, mood: -1, stress: -2 }, result: '你从秋千上跳下来，把位置让了出去。滑梯那边有个同龄的小孩主动跟你搭话，你们很快玩成一片，只是偶尔还会往秋千那边瞟一眼。' },
      { text: '跑去叫公园里的保安叔叔', hint: '魅力↑ 毅力↑ 心情↑ 压力↑', effects: { charm: 1, will: 1, mood: 1, stress: 1 }, result: '保安叔叔过来问了两句，那个男孩立刻怂了，灰溜溜地跑远了。你重新坐回秋千，越荡越高，就是有点担心以后在公园再碰见他。' }
    ]
  },

  /* ---------- 篮球场 ---------- */
  {
    id: 'court_shoot', type: 'place', place: 'court', title: '夕阳下的投篮', icon: '🏀', weight: 10, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '篮球场的篮筐在夕阳下被镀上一层金色。你抱着球站在三分线外，深吸一口气，把球投了出去——',
    choices: [
      { text: '继续投，不进就一直投', hint: '体质↑↑ 毅力↑↑ 心情↑ 压力↑', effects: { body: 2, will: 2, mood: 2, stress: 1 }, result: '球“哐”地砸在篮筐上弹了回来。你捡起球，再投，再捡。直到第十几次，球终于擦板入网，你握紧拳头吼了一声，累得胳膊都抬不起来。' },
      { text: '走近一点，先从篮下练起', hint: '体质↑↑ 智力↑ 心情↑ 压力↓', effects: { body: 2, intel: 1, mood: 1, stress: -1 }, result: '你退到篮下，瞄准，出手——球“唰”地进了！你越投越顺，汗水顺着下巴滴在地上。' },
      { text: '招呼路过的人一起打比赛', hint: '体质↑ 情商↑ 魅力↑ 心情↑↑ 压力↑', effects: { body: 1, eq: 1, charm: 1, mood: 4, stress: 1 }, result: '很快凑齐了三对三。虽然你们输多赢少，但进球时大家一起吼的那一嗓子，痛快极了。' }
    ]
  },
  {
    id: 'court_taken', type: 'place', place: 'court', title: '场地被占了', icon: '🚫', weight: 8, minGrade: 1, maxGrade: 6, valence: -1, auto: true,
    desc: '你抱着球兴冲冲跑到篮球场，却发现几个高年级学生把两个半场都占了。你站在场边等了很久，始终没人理你。',
    effects: { mood: -4, stress: 2 },
    result: '你拍了两下球，声音在空旷的角落里显得有点孤单。最后你抱着球，沿着操场慢慢走回了家。'
  },
  {
    id: 'court_sprain', type: 'place', place: 'court', title: '扭伤脚踝', icon: '🦶', weight: 6, minGrade: 1, maxGrade: 6, valence: -1, auto: true,
    when: (s) => s.stats.body < 58,
    desc: '你跳起来抢篮板，落地时脚下一歪，脚踝传来一阵钻心的疼。你抱着脚坐在场边，冷汗一下子冒了出来。',
    effects: { mood: -5, stress: 3 },
    result: '保安室的阿姨给你抹了点药油，疼得你直抽气。接下来好几天，你走路都一瘸一拐的。'
  },
  {
    id: 'court_team', type: 'place', place: 'court', title: '班级篮球赛', icon: '🏆', weight: 8, minGrade: 3, maxGrade: 6, valence: 0,
    desc: '年级要办班级篮球赛，体育老师拿着报名表问：“咱们班还差两个人，谁上？”',
    choices: [
      { text: '举手：“我上！”再每天留下来加练', hint: '体质↑↑ 魅力↑↑ 毅力↑ 心情↑ 压力↑↑', effects: { body: 2, will: 1, charm: 2, mood: 3, stress: 3 }, result: '比赛那天，你们班输了三分。但你投进了全场最漂亮的一个球，连班主任都在场边跳了起来。赛前那半个月的加练，只有你自己知道有多累。' },
      { text: '报名当后勤，负责送水和记分', hint: '情商↑ 魅力↑ 心情↑', effects: { eq: 1, charm: 1, mood: 3 }, result: '你抱着记分牌跑前跑后，嗓子都喊哑了。比赛结束，队员们把矿泉水瓶当奖杯，第一个递给了你。' },
      { text: '举手：“我上！”——但平时一次都没练过', hint: '看体质：成了魅力↑↑↑ 心情↑ ｜ 砸了丢人又内疚', gamble: { stat: 'body', base: 0.48, span: 0.016, success: { effects: { body: 1, charm: 3, mood: 4, stress: 2 }, result: '谁也没想到，你上场就像开了挂，抢断、快攻、上篮一气呵成，投进了制胜一球！全班冲上来把你围在中间，那一刻你觉得整个操场都在喊你的名字。' }, fail: { effects: { charm: -2, mood: -3, stress: 3 }, result: '你上场后连续几次传球失误，球不是掉在脚边就是传到对方手里。全班同学从呐喊变成叹气，你低着头下场，恨不得找个地缝钻进去。' } } }
    ]
  },
  {
    id: 'court_share', type: 'place', place: 'court', title: '场边的小孩', icon: '🧒', weight: 8, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '你正练得起劲，一个矮你半个头的小孩抱着球站在场边，眼巴巴地看了你好久，终于鼓起勇气问：“我能和你一起玩吗？”',
    choices: [
      { text: '爽快答应，还教TA投篮', hint: '魅力↑↑ 情商↑ 心情↑ 压力↑', effects: { charm: 2, eq: 1, mood: 3, stress: 1 }, result: '你教TA手腕怎么发力，TA学得很认真。临走时，小孩大声说了句“谢谢”，蹦蹦跳跳地跑了。你自己的球倒是没练成，回家晚了一刻钟。' },
      { text: '“等我练完这一轮，就陪你投。”', hint: '体质↑↑ 魅力↑ 心情↑', effects: { body: 2, charm: 1, mood: 1 }, result: '你按自己的节奏练完，又陪TA投了二十个球。小孩走的时候一步三回头，你觉得自己今天既练了球，又做了件好事。' },
      { text: '提议打一场“一打一”，让着TA点', hint: '体质↑ 情商↑ 魅力↑ 心情↑', effects: { body: 1, eq: 1, charm: 1, mood: 3 }, result: '你故意放慢动作，让TA进了好几个球。TA赢的时候笑得露出两颗门牙，你也忍不住跟着笑。' }
    ]
  },
  {
    id: 'court_swish', type: 'place', place: 'court', title: '空心入网', icon: '🏀', weight: 9, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    desc: '你站在罚球线上，拍了拍球，抬眼瞄准篮筐。手腕一抖，球在空中划出一道高高的弧线——',
    effects: { body: 2, charm: 1, mood: 3, stress: -2 },
    result: '“唰——”球空心入网，连篮网都没怎么晃。场边几个不认识的高年级生吹了声口哨：“哟，可以啊！”你故作镇定地去捡球，耳朵却悄悄红了。'
  },

  /* ---------- 图书馆 ---------- */
  {
    id: 'lib_read', type: 'place', place: 'library', title: '读到一本好书', icon: '📗', weight: 10, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    desc: '你在书架最底层翻到一本封面有点旧的《昆虫记》，本来只想随便翻翻，结果一坐就是一个下午。',
    effects: { knowledge: 3, intel: 1, mood: 3, stress: -2 },
    result: '闭馆的广播响了两遍，你才恋恋不舍地把书放回原处。回家的路上，你满脑子都是屎壳郎和蝉。'
  },
  {
    id: 'lib_quiet', type: 'place', place: 'library', title: '安静的自习区', icon: '✍️', weight: 9, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '图书馆的自习区很安静，只能听见笔尖划过纸面的沙沙声。你摊开作业本，发现旁边坐着一个写字特别好看的大姐姐。',
    choices: [
      { text: '专心写自己的作业', hint: '学业↑ 毅力↑ 压力↑', effects: { knowledge: 4, will: 1, stress: 1 }, result: '你一口气把作业写完，还预习了明天要学的内容。合上本子时脖子都僵了，抬头才发现天已经黑了。' },
      { text: '偷偷瞄她是怎么写字的', hint: '学业↑ 魅力↑↑ 心情↑', effects: { knowledge: 2, charm: 2, mood: 1 }, result: '你学着她的样子把字写得工工整整，虽然手有点酸，但作业本确实好看了不少。' },
      { text: '看了一会儿，趴桌上睡着了', hint: '学业↑ 心情↑ 压力↓ 毅力↓', effects: { knowledge: 1, mood: 3, stress: -3, will: -1 }, result: '你睡得口水都快流出来了，醒来时发现身上多了件外套——是旁边的大姐姐帮你披上的。你臊得连声道谢。' }
    ]
  },
  {
    id: 'lib_noisy', type: 'place', place: 'library', title: '吵闹的阅览室', icon: '🔇', weight: 7, minGrade: 1, maxGrade: 6, valence: -1, auto: true,
    desc: '你刚在图书馆找到一本喜欢的书，旁边两个小孩就开始追逐打闹，图书管理员说了两遍也没用。',
    effects: { mood: -3, stress: 2 },
    result: '你皱着眉头换了个座位，可安静的氛围已经没了。看了半天，一页书都没翻过去。'
  },
  {
    id: 'lib_story', type: 'place', place: 'library', title: '绘本故事会', icon: '🐳', weight: 8, minGrade: 1, maxGrade: 3, valence: 1, auto: true,
    desc: '周六下午，图书馆有志愿者讲绘本故事。你挤在一群小朋友中间，听一个关于鲸鱼和灯塔的故事。',
    effects: { knowledge: 2, intel: 1, mood: 4, charm: 1 },
    result: '故事讲完，志愿者姐姐提了个问题，你第一个举起了手。答对之后，你得到了一张小鱼贴纸。'
  },
  {
    id: 'lib_lost', type: 'place', place: 'library', title: '弄丢借的书', icon: '📕', weight: 6, minGrade: 2, maxGrade: 6, valence: 0,
    desc: '到了还书日，你翻遍书包，也没找到那本借来的《恐龙百科》。冷汗“唰”地就下来了。',
    choices: [
      { text: '主动找管理员说明，用零花钱赔', hint: '毅力↑↑ 魅力↑ 心情↓ 压力↑', effects: { will: 2, charm: 1, mood: -3, stress: 2 }, result: '管理员阿姨没有责怪你，只是让你以后保管好书。你用攒了很久的零花钱赔了书，心疼，但心里踏实。' },
      { text: '硬说已经还了，赌管理员记不清', hint: '赌一把：蒙过去就省下零花钱；穿帮就丢人', gamble: { stat: 'charm', base: 0.3, span: 0.02, success: { effects: { mood: 1, stress: -2, will: -1 }, result: '管理员皱着眉翻了翻记录，嘟囔着“可能是我记错了”，居然让你走了。你省下了零花钱，可接下来好几天，路过图书馆都绕着走。' }, fail: { effects: { mood: -3, stress: 4, will: -1, charm: -1 }, result: '管理员翻了三遍记录，又调出了借阅登记，你站在柜台前脸越来越烫，最后还是小声承认了。零花钱照赔，还多挨了一顿批评。' } } },
      { text: '回家翻箱倒柜，终于在床缝里找到', hint: '心情↑ 毅力↑ 压力↑', effects: { mood: 2, will: 1, stress: 2 }, result: '原来书掉在了床缝里！你举着书冲回图书馆，赶在闭馆前把它还了回去，长长地舒了一口气。' }
    ]
  },

  /* ---------- 小卖部 ---------- */
  {
    id: 'store_snack', type: 'place', place: 'store', title: '辣条与汽水', icon: '🥤', weight: 10, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '放学后的小卖部挤满了人。玻璃柜里摆着辣条、汽水、唐僧肉和五颜六色的泡泡糖，每一包都在朝你招手。',
    choices: [
      { text: '买一包辣条和一瓶汽水，痛快吃', hint: '心情↑↑ 压力↓ 体质↓', effects: { mood: 5, stress: -2, body: -1 }, result: '辣条辣得你直吸气，汽水一灌下去，整个人都活了过来。你打了个响亮的嗝，满足地眯起了眼——就是晚上肚子有点咕噜。' },
      { text: '只买一包最便宜的，把剩下的钱存起来', hint: '毅力↑↑ 心情↑ 压力↓', effects: { will: 2, mood: 1, stress: -1 }, result: '你捏着剩下的硬币走出小卖部，虽然嘴上有点馋，心里却有种小小的得意。' },
      { text: '买一包新出的“集卡干脆面”', hint: '心情↑ 魅力↑ 压力↑', effects: { mood: 3, charm: 1, stress: 1 }, result: '你撕开包装，抽出了一张重复的卡。虽然有点失望，但和同学蹲在门口比谁的卡更稀有，还是很有意思。' }
    ]
  },
  {
    id: 'store_card', type: 'place', place: 'store', title: '抽卡手气', icon: '🃏', weight: 8, minGrade: 2, maxGrade: 6, valence: 0,
    desc: '小卖部新进了一批“水浒英雄卡”，据说全班已经有三个人抽到了稀有款。你攥着零花钱，心里痒痒的。',
    choices: [
      { text: '抽一次试试手气', hint: '心情↑ 压力↑ 毅力↓', effects: { mood: 4, stress: 1, will: -1 }, result: '你闭着眼睛抽出卡片，眯着眼从指缝里看——是一张普通款。你安慰自己：下次一定。' },
      { text: '在旁边看别人抽', hint: '心情↑ 情商↑ 压力↓', effects: { mood: 2, eq: 1, stress: -1 }, result: '你看了半天，发现大家抽到的都是普通卡。你默默把零花钱塞回了口袋，觉得自己省下了一笔巨款。' },
      { text: '把零花钱全买了卡包，赌一把手气', hint: '赌手气：抽到稀有就血赚；全砸手里就挨骂', gamble: { stat: null, base: 0.38, success: { effects: { mood: 7, charm: 2, will: -1 }, result: '最后一包撕开的时候，一张金边的稀有卡掉了出来！你举着卡片在班里炫了一整天，所有人都凑过来想摸一摸。' }, fail: { effects: { mood: -4, stress: 3, will: -1, familyRel: -1 }, result: '几十包拆完，桌上全是普通卡，一张稀有的影子都没有。零花钱见了底，大人发现后沉着脸收走了你所有的卡。' } } }
    ]
  },
  {
    id: 'store_expired', type: 'place', place: 'store', title: '吃坏肚子', icon: '🤢', weight: 7, minGrade: 1, maxGrade: 6, valence: -1, auto: true,
    desc: '你贪便宜买了一包快过期的辣条，上课上到一半，肚子突然咕噜噜地抗议起来，疼得你直冒冷汗。',
    effects: { mood: -4, stress: 3 },
    result: '你一趟趟往厕所跑，最后还是被老师送回了家。躺在床上，你发誓再也不贪这种小便宜了。'
  },
  {
    id: 'store_share', type: 'place', place: 'store', title: '忘带钱的小朋友', icon: '🍬', weight: 8, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '你买零食时，发现旁边有个低年级的小朋友忘带钱了，正眼巴巴地看着货架上的棒棒糖。',
    choices: [
      { text: '多买一根，分给TA', hint: '魅力↑↑ 情商↑ 心情↑', effects: { charm: 2, eq: 1, mood: 2 }, foreshadow: 'kind_return', result: '小朋友接过棒棒糖，响亮地说了声“谢谢”。你叼着自己的那根，觉得今天的糖格外甜，就是自己的零食少了一样。' },
      { text: '借TA一块钱，让TA明天还', hint: '情商↑↑ 魅力↑ 心情↑ 压力↑', effects: { eq: 2, charm: 1, mood: 2, stress: 1 }, foreshadow: 'kind_return', result: '第二天一早，小朋友真的在教室门口等你，把一枚还带着体温的硬币放到你手心里，还塞给你一颗糖。你一晚上没睡好，怕TA忘了，又怕TA真来。' },
      { text: '攥紧零花钱，只给自己买', hint: '心情↑ 压力↓ 魅力↓', effects: { mood: 3, stress: -1, charm: -1 }, result: '你付了钱走出小卖部，身后传来小朋友吸鼻子的声音。你脚步顿了一下，还是没有回头，只是手里的辣条好像没那么香了。' }
    ]
  },
  {
    id: 'store_lucky', type: 'place', place: 'store', title: '再来一瓶', icon: '🎉', weight: 8, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    desc: '你拧开刚买的汽水，随手翻过瓶盖看了一眼——上面印着四个红字：再来一瓶。',
    effects: { mood: 4, stress: -1 },
    result: '你几乎是小跑着冲回小卖部，把瓶盖拍在柜台上。老板笑着又递给你一瓶，你抱着两瓶汽水走出门，觉得今天的太阳都格外顺眼。'
  },

  /* ---------- 游戏厅 ---------- */
  {
    id: 'arcade_play', type: 'place', place: 'arcade', title: '两个游戏币', icon: '👾', weight: 10, minGrade: 3, maxGrade: 6, valence: 0,
    desc: '游戏厅里光线昏暗，街机发出噼里啪啦的按键声。你换了两个游戏币，站在一台格斗机前，心跳得比屏幕里的角色还快。',
    choices: [
      { text: '专心练连招，不通关不罢休', hint: '心情↑↑ 毅力↑ 压力↑', effects: { mood: 4, will: 1, stress: 1 }, result: '在投下最后一个币时，你终于打通了关。屏幕亮起“WIN”的字样，你激动得差点跳起来，只是脖子和手指都酸得不行。' },
      { text: '和旁边的陌生人对战', hint: '情商↑ 魅力↑ 心情↑ 压力↑', effects: { eq: 1, charm: 1, mood: 3, stress: 1 }, result: '你被虐得很惨，但对方玩得很开心，还教了你怎么防他的必杀技。临走时，你们约好下周再战。' },
      { text: '看别人玩，把游戏币揣回兜里', hint: '毅力↑↑ 心情↑ 压力↓', effects: { will: 2, mood: 1, stress: -1 }, result: '你站在高手身后看了一下午，学到了不少套路，游戏币还安安稳稳地躺在口袋里。只是回家路上手有点痒。' }
    ]
  },
  {
    id: 'arcade_caught', type: 'place', place: 'arcade', title: '被逮个正着', icon: '👮', weight: 8, minGrade: 3, maxGrade: 6, valence: -1, auto: true,
    desc: '你正玩到关键时刻，肩膀忽然被人拍了一下。一回头，是沉着脸的大人：“放学不回家，原来躲在这儿！”',
    effects: { familyRel: -4, mood: -5, stress: 4 },
    result: '你被拎着耳朵带回了家，游戏厅老板还在后面喊：“小朋友，下次再来啊！”——当然，你短期内是别想再来了。'
  },
  {
    id: 'arcade_record', type: 'place', place: 'arcade', title: '打破纪录', icon: '🥇', weight: 7, minGrade: 3, maxGrade: 6, valence: 1, auto: true,
    desc: '你像被游戏之神附体了一样，手指快得看不清，一举刷新了游戏厅的排行榜！',
    effects: { mood: 6, charm: 1, stress: -3 },
    result: '你在排行榜上歪歪扭扭地签下自己的名字，围观的人发出一阵惊呼。那一刻，你觉得自己简直是全校最靓的仔。'
  },
  {
    id: 'arcade_bully', type: 'place', place: 'arcade', title: '借两个币', icon: '😠', weight: 7, minGrade: 3, maxGrade: 6, valence: 0,
    desc: '你刚换好游戏币，两个高年级的男生就凑了过来，笑嘻嘻地伸手：“借两个币玩玩呗，不还的那种。”',
    choices: [
      { text: '攥紧游戏币：“凭什么？”', hint: '毅力↑↑ 心情↓ 压力↑', effects: { will: 2, mood: -1, stress: 2 }, result: '你瞪回去，声音比想象中还要大。那两个人对视一眼，骂骂咧咧地走开了。你攥着游戏币，手心全是汗。' },
      { text: '不情愿地给了他们两个', hint: '情商↑ 心情↓ 压力↓', effects: { eq: 1, mood: -3, stress: -1 }, result: '他们拿着币大摇大摆地走了，你松了口气，却也攥着剩下的几个币，玩什么都没了兴致。' },
      { text: '转身去找老板求助', hint: '魅力↑ 情商↑ 心情↑ 压力↑', effects: { charm: 1, eq: 1, mood: 2, stress: 1 }, result: '老板拎着扫帚出来吼了一嗓子，那两个人立刻溜得没影了。老板还多送了你两个游戏币，就是你这半天都提心吊胆怕被堵。' }
    ]
  }
];

/* ---------- 开学第一天（里程碑事件，不消耗体力） ---------- */
const INTRO_EVENT = {
  id: 'intro_grade1', type: 'milestone', icon: '🎒', title: '开学第一天', isIntro: true, valence: 1,
  desc: '九月的风里带着新书包的塑料味。你站在一年（2）班门口，攥紧了书包带，深吸一口气走了进去。老师笑着说：“来，跟大家做个自我介绍吧。”',
  choices: [
    { text: '大声说出自己的名字和爱好', hint: '魅力↑↑ 心情↑ 压力↑', effects: { charm: 2, mood: 2, stress: 1 }, result: '你的声音有点抖，但全班都听清了。老师带头鼓掌：“欢迎你，{name}同学！”你找到自己的座位坐下，心怦怦直跳，却一点也不害怕了。' },
    { text: '小声说完，快步跑回座位', hint: '情商↑ 心情↑ 压力↓', effects: { eq: 1, mood: 1, stress: -1 }, result: '你的声音像蚊子哼哼，前排的同学都没听清。不过没关系，坐下之后，你的新同桌悄悄冲你笑了笑。' },
    { text: '讲个小笑话，把大家都逗笑', hint: '看情商：成了魅力↑↑ 心情↑ ｜ 冷场就尴尬了', gamble: { stat: 'eq', base: 0.55, span: 0.015, success: { effects: { charm: 3, eq: 1, mood: 3, stress: 1 }, result: '你一本正经地讲完，教室里安静了两秒，然后“轰”地笑成一片。老师也忍不住弯了弯嘴角：“好了好了，欢迎这位新同学！”' }, fail: { effects: { charm: -1, mood: -2, stress: 2 }, result: '你背到一半忘了词，教室里安安静静，只有窗外的蝉在叫。你红着脸跑回座位，恨不得把头埋进书包里。' } } }
  ]
};


/* ==========================================================================
   事件库（补）：生活 2.0 —— 家庭支持、朋友撑腰、爱好事件（画画 / 练琴 / 练球 / 玩电脑）
   - 爱好事件按 e.hobby 过滤（pickEvent 里按 ctx.hobby.id 选取）
   ========================================================================== */
const FAMILY_EVENTS_2 = [
  {
    id: 'family_support', type: 'family', title: '爸妈撑腰', icon: '🛡️', weight: 9, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    when: (s) => s.familyRel >= 65,
    desc: '你在学校受了委屈，回家闷闷不乐。大人看出了不对劲，放下手里的事坐到你旁边：“谁欺负你了？还是遇上什么难事了？别怕，有我们呢。”',
    effects: { mood: 4, stress: -4, familyRel: 3 },
    result: '你把事情原原本本说了一遍。大人听完没有怪你，只说明天会去学校和老师沟通，还给你削了一盘水果。“家里永远是你的退路。”这句话你记了很久。'
  },
  {
    id: 'family_weekend', type: 'family', title: '周末怎么过', icon: '📅', weight: 9, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '难得的周末，家里难得都有空。大人问你：“今天想怎么过？听你的。”',
    choices: [
      { text: '拉着大人去公园野餐、放风筝', hint: '心情↑ 体质↑ 压力↓ 学业↓', effects: { mood: 4, body: 1, stress: -3, knowledge: -2 }, result: '你们在草地上铺开桌布，风筝飞得比树还高。疯玩了一整天，作业只能晚上赶——但这一天你们笑了很久。' },
      { text: '在家一起包饺子、做顿好吃的', hint: '家人亲密↑↑ 心情↑ 压力↓ 毅力↓', effects: { familyRel: 4, mood: 3, stress: -2, will: -1 }, result: '你包的饺子一个比一个歪，下锅前还露了馅。一家人围在桌边边吃边笑，屋子里全是热气。就是原定的复习计划又泡汤了。' },
      { text: '让大人陪着把作业先写完', hint: '学业↑↑ 家人亲密↑ 心情↓ 压力↑', effects: { knowledge: 4, familyRel: 2, mood: -1, stress: 1 }, result: '大人搬了把椅子坐在旁边，你写得格外认真。作业早早收工，只是看着窗外的好天气，心里多少有点痒。' }
    ]
  }
];

const FRIEND_EVENTS_2 = [
  {
    id: 'friend_defend', type: 'friend', title: 'TA替你出头', icon: '🛡️', weight: 8, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    when: (s, c) => c.friend.relation >= 65,
    desc: '有人拿你的短处开玩笑，你正不知道怎么接，{friend}一下子站到你前面：“说够了没有？人家的事轮得到你笑？”',
    effects: { friendRel: 4, mood: 3, stress: -2, eq: 1 },
    result: '起哄的人讪讪散了。{friend}回过头冲你挤挤眼：“别理他们。”你忽然明白，好朋友不是天天黏在一起，而是关键时候会站到你这边。'
  },
  {
    id: 'friend_share', type: 'friend', title: '分你一半', icon: '🍪', weight: 8, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    when: (s, c) => c.friend.relation >= 55,
    desc: '{friend}神秘兮兮地把手伸到你面前，摊开——是两块烤得有点糊的小饼干。“我偷偷藏的，给你一块。”',
    effects: { friendRel: 3, mood: 4, stress: -1 },
    result: '饼干有点甜过头了，还有点糊味，但你吃得特别香。你俩躲在走廊拐角，一边掉渣一边偷笑。'
  }
];

const HOBBY_EVENTS = [
  /* ---------- 画画（需拥有画画工具） ---------- */
  {
    id: 'hobby_draw_copy', type: 'hobby', hobby: 'draw', title: '临摹插画', icon: '🖍️', weight: 10, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '画本摊在桌上，你盯着图画书里那幅插画，心里有点痒：要不要照着画一张？',
    choices: [
      { text: '一笔一笔照着临摹，连阴影也画上', hint: '魅力↑ 毅力↑ 心情↑ 压力↓ 学业↓', effects: { charm: 1, will: 1, mood: 2, stress: -1, knowledge: -2 }, foreshadow: 'art_show', result: '你擦了又画，画了又擦，最后那张画居然真有了几分原图的样子。就是桌上的作业本，被你冷落了一下午。' },
      { text: '不管像不像，画自己脑子里的画面', hint: '魅力↑ 心情↑↑ 压力↓ 毅力↓', effects: { charm: 1, mood: 4, stress: -2, will: -1 }, result: '你画了一只长着翅膀的鲸鱼，在云里游泳。没人看得懂这是什么，但你自己越画越起劲，心里轻快极了——就是静不下心做别的事了。' }
    ]
  },
  {
    id: 'hobby_draw_board', type: 'hobby', hobby: 'draw', title: '班级黑板报', icon: '🖼️', weight: 9, minGrade: 2, maxGrade: 6, valence: 0,
    desc: '老师说这期黑板报要换新，问谁愿意留下来帮忙。你是班里公认“会画两笔”的人。',
    choices: [
      { text: '主动承包插画部分，留到天黑', hint: '魅力↑↑ 毅力↑ 心情↑ 压力↑ 学业↓', effects: { charm: 2, will: 1, mood: 2, stress: 1, knowledge: -2 }, foreshadow: 'art_show', result: '你踩着凳子画了整整一版向日葵，粉笔灰落了一头。第二天同学们围着黑板报看，老师还拍了照。就是昨晚的复习，一个字没看。' },
      { text: '只帮忙涂颜色，早点回家写作业', hint: '魅力↑ 心情↑ 压力↓ 学业↓', effects: { charm: 1, mood: 2, stress: -2, knowledge: -1 }, result: '你帮同学把边框涂得齐齐整整，又顺手帮着擦了回黑板。活不多，老师的表扬也没少你的，回家还赶上了作业。' }
    ]
  },
  {
    id: 'hobby_draw_good', type: 'hobby', hobby: 'draw', title: '画得像模像样', icon: '✨', weight: 8, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    desc: '你随手翻开画本，越画越顺，连自己都没想到能画成这样。',
    effects: { charm: 1, mood: 3, stress: -2 },
    result: '一只毛茸茸的小猫跃然纸上，连胡须都画得一丝不苟。同桌凑过来看了半天：“这是你画的？！”你把这张画夹进了画本最里面。'
  },
  {
    id: 'hobby_draw_mess', type: 'hobby', hobby: 'draw', title: '画到一半被打断', icon: '💦', weight: 7, minGrade: 1, maxGrade: 6, valence: -1, auto: true,
    desc: '你正画到最得意的一笔，旁边有人一胳膊肘撞了过来——墨水瓶翻了。',
    effects: { mood: -3, stress: 1, will: 1 },
    result: '大半张画洇成了一团蓝黑色。你盯着那本画本心疼了好久，最后深吸一口气翻开新的一页——这次，你学会了先把墨水瓶放到够不着的地方。'
  },

  /* ---------- 练琴（需拥有口风琴） ---------- */
  {
    id: 'hobby_music_hard', type: 'hobby', hobby: 'music', title: '练那首难曲', icon: '🎵', weight: 10, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '新曲子中间那一段总也吹不顺，你的手指在键上磕磕绊绊。',
    choices: [
      { text: '一遍一遍抠那一段，吹到顺为止', hint: '毅力↑ 魅力↑ 心情↓ 压力↑', effects: { will: 1, charm: 1, mood: -1, stress: 2 }, result: '你反复吹了二十多遍，嘴唇都麻了，那一段终于像抹了油一样顺了下来。虽然练得有点憋闷，但指尖记住的东西不会轻易忘。' },
      { text: '只吹最熟的那一首，开心就好', hint: '心情↑ 压力↓ 魅力↑ 毅力↓', effects: { mood: 3, stress: -2, charm: 1, will: -1 }, result: '熟悉的旋律在房间里转了一圈又一圈，你越吹越放松。难的那首还在那儿等着你——明天再说。' }
    ]
  },
  {
    id: 'hobby_music_show', type: 'hobby', hobby: 'music', title: '班级才艺展示', icon: '🎤', weight: 9, minGrade: 2, maxGrade: 6, valence: 0,
    desc: '班里要办一次小才艺展示，老师问你想不想上台吹一段。',
    choices: [
      { text: '报名上台吹一曲', hint: '看魅力：成了魅力↑↑ 心情↑ ｜ 砸了丢人又难过', gamble: { stat: 'charm', base: 0.5, span: 0.015, success: { effects: { charm: 2, mood: 3, will: 1, stress: 1 }, result: '你深吸一口气走上台，第一个音有点颤，后面却越吹越稳。最后一个音符落下，教室里掌声响成一片。' }, fail: { effects: { charm: -1, mood: -3, stress: 2 }, result: '吹到一半你填错了一个键，刺耳的音让台下哄笑起来。你红着脸跑下台——那首曲子，回家后你偷偷又练了很多遍。' } } },
      { text: '坐在台下认真当听众，帮同学鼓掌', hint: '情商↑ 魅力↑ 心情↑ 学业↓', effects: { eq: 1, charm: 1, mood: 2, knowledge: -1 }, result: '你把手掌拍得通红，还认真夸了上台的同学。虽然没轮到自己发光，但听着别人的琴声，你心里也满是欢喜。' }
    ]
  },
  {
    id: 'hobby_music_flow', type: 'hobby', hobby: 'music', title: '吹顺了一段', icon: '🎶', weight: 8, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    desc: '今天的练习出奇地顺，一整首曲子从头到尾没卡壳。',
    effects: { charm: 1, will: 1, mood: 2, stress: -1 },
    result: '最后一个音落下，连你自己都愣了一下。窗外的风吹动窗帘，你忽然觉得，原来“练会了”的感觉这么棒。'
  },
  {
    id: 'hobby_music_tired', type: 'hobby', hobby: 'music', title: '手指酸了', icon: '😩', weight: 7, minGrade: 1, maxGrade: 6, valence: -1, auto: true,
    desc: '练了太久，手指又酸又僵，连铅笔都握不太稳。',
    effects: { mood: -2, stress: 1, will: 1 },
    result: '你把琴放到一边，甩了甩手。虽然有点懊恼今天练得不够好，但你知道明天再拿起它时，手指会比今天听话。'
  },

  /* ---------- 练球（需拥有运动装备） ---------- */
  {
    id: 'hobby_sport_practice', type: 'hobby', hobby: 'sport', title: '练到天黑', icon: '🏃', weight: 10, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '天快黑了，你还在练那个动作。是再练一会儿，还是回家写作业？',
    choices: [
      { text: '练到天黑透才回家', hint: '体质↑ 毅力↑ 心情↑ 压力↑ 学业↓', effects: { body: 1, will: 1, mood: 2, stress: 1, knowledge: -2 }, result: '你终于把那个动作做顺了，汗把衣服都浸透。回家时灯已经亮了，作业本摊在桌上等着你，你只能哈欠连天地赶。' },
      { text: '练一会儿就收，回家写作业', hint: '体质↑ 心情↑ 压力↓ 毅力↓', effects: { body: 1, mood: 2, stress: -1, will: -1 }, result: '你投了二十来个球，手心出了点汗，见好就收。回家把作业写完，还有时间看一会儿电视——就是那股狠劲，好像松了一点。' }
    ]
  },
  {
    id: 'hobby_sport_window', type: 'hobby', hobby: 'sport', title: '球砸到窗台', icon: '🪟', weight: 8, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '一个没接稳，球“砰”地砸到旁边人家的窗台上，窗玻璃晃晃悠悠。四周一下子安静了。',
    choices: [
      { text: '上门道歉，把事情说清楚', hint: '情商↑ 毅力↑ 心情↓ 压力↑', effects: { eq: 1, will: 1, mood: -2, stress: 2 }, result: '你硬着头皮敲了门，低着头把事情说了。人家看你是小孩，没多为难，只提醒你下次小心。回家的路上，你心里反倒踏实了。' },
      { text: '捡起球装作无事发生', hint: '心情↑ 压力↓ 情商↓', effects: { mood: 1, stress: -1, eq: -1 }, result: '你抱着球溜得飞快，谁也没看见。可接下来好几天，每次路过那扇窗你都会绕道走——没被发现的错事，比被骂还让人心虚。' }
    ]
  },
  {
    id: 'hobby_sport_swish', type: 'hobby', hobby: 'sport', title: '漂亮的进球', icon: '🏀', weight: 8, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    desc: '你起跳、出手，球在空中划出一道弧线——',
    effects: { body: 1, charm: 1, mood: 4, stress: -2 },
    result: '“刷”的一声，空心入网。你自己都忍不住握了下拳头。旁边路过的大人笑着说了句“好球”，你练得更起劲了。'
  },
  {
    id: 'hobby_sport_twist', type: 'hobby', hobby: 'sport', title: '崴了一下', icon: '🦶', weight: 7, minGrade: 1, maxGrade: 6, valence: -1, auto: true,
    desc: '落地时脚下一滑，脚踝传来一阵酸痛。',
    effects: { body: -1, mood: -2, will: 1 },
    result: '你龇牙咧嘴地坐到场边，脚踝有点红肿。今天只能到这里了，但你记住了这个动作错在哪儿——下次不会再犯。'
  },

  /* ---------- 玩电脑（需拥有家用电脑） ---------- */
  {
    id: 'hobby_pc_draw', type: 'hobby', hobby: 'pc', title: '电脑前的一小时', icon: '💻', weight: 10, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '电脑打开了，先干点什么好呢？',
    choices: [
      { text: '跟着教程练打字、用画图软件乱涂', hint: '智力↑ 心情↑ 压力↓ 学业↓', effects: { intel: 1, mood: 2, stress: -2, knowledge: -1 }, result: '你学会了盲打几个键，还在画图软件里画了一张歪歪扭扭的笑脸。手指在键盘上越走越顺——只是作业又要晚点写了。' },
      { text: '点开动画片，一看就停不下来', hint: '心情↑↑ 压力↓ 毅力↓ 学业↓', effects: { mood: 4, stress: -2, will: -1, knowledge: -2 }, result: '一集接一集，等回过神天已经暗了。你伸了个懒腰，觉得好久没这么痛快——就是站起来时，腿有点麻。' }
    ]
  },
  {
    id: 'hobby_pc_broken', type: 'hobby', hobby: 'pc', title: '电脑蓝屏了', icon: '⚠️', weight: 8, minGrade: 2, maxGrade: 6, valence: 0,
    desc: '你正玩得起劲，屏幕突然一蓝，不动了。大人马上要回来了。',
    choices: [
      { text: '试着自己捣鼓，把它修好', hint: '看智力：修好了智力↑ 心情↑ ｜ 弄坏了挨训', gamble: { stat: 'intel', base: 0.45, span: 0.015, success: { effects: { intel: 1, will: 1, mood: 3, stress: -1 }, result: '你照着平时看大人操作的样子，重启、拔插线、再开机——屏幕居然亮了！你长出一口气，偷偷把这段记在了心里。' }, fail: { effects: { mood: -3, stress: 2, familyRel: -1 }, result: '你按了几下，屏幕没亮，还弹出了一串看不懂的英文。大人回来看了一眼，沉着脸说了你两句，你缩着脖子不敢吭声。' } } },
      { text: '老老实实等大人回来处理', hint: '情商↑ 家人亲密↑ 心情↓ 压力↓', effects: { eq: 1, familyRel: 2, mood: -2, stress: -1 }, result: '你有点心虚地坐在旁边，等大人回来把事情说了。大人没怎么怪你，打了个电话就弄好了。虽然被念叨“下次别乱按”，但心里是踏实的。' }
    ]
  },
  {
    id: 'hobby_pc_learn', type: 'hobby', hobby: 'pc', title: '屏幕里的新世界', icon: '🌐', weight: 8, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    desc: '你随手点开一个科普小视频，居然看得入了迷。',
    effects: { intel: 1, mood: 2, stress: -1 },
    result: '原来恐龙有羽毛，原来星星也会死掉。你一口气看了好几个短片，脑子里装满了新奇的东西——比动画片有意思多了。'
  },
  {
    id: 'hobby_pc_over', type: 'hobby', hobby: 'pc', title: '被赶下来了', icon: '⏰', weight: 7, minGrade: 1, maxGrade: 6, valence: -1, auto: true,
    desc: '说好只玩半小时，可你一抬头，窗外天都黑了。',
    effects: { mood: -3, stress: 2, intel: 1 },
    result: '大人走过来看了一眼钟，二话不说拔了电源。你瘪着嘴坐回书桌前，脑子里还停留在游戏画面上——刚才上手试的那些操作，倒也不算白玩。'
  }
];

/* ==========================================================================
   突发事件库（生活 2.1）
   - type: 'sudden' —— 每周开始时概率触发，不消耗体力，不是玩家主动选的行动
   - 一次性事件：来了就来了，给一次有得有失的选择或直接结果
   - 连续事件（chain）：第 1 步出现后，下一周会强制接上第 2 步，直到链走完
       chain_pet   路边的小猫（3 步）     chain_newkid 新来的转学生（3 步）
       chain_sports 运动会（3 步）
   - needsFriend: true 的事件由 pickSudden 挑一位朋友（关系越好越可能来）
   - 所有选择都遵循「有来有回」：每个选项都有得有失，没有白拿的好处
   ========================================================================== */
const SUDDEN_EVENTS = [
  /* ---------- 朋友主动来找你（一次性） ---------- */
  {
    id: 'sudden_friend_knock', type: 'sudden', subtype: 'friend', needsFriend: true, needRelation: 25,
    title: '朋友突然来敲门', icon: '🚪', weight: 11, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '周末下午，门铃突然响了。{friend}背着书包站在门口，脸跑得红扑扑的：“走啊！楼下新开了一块沙地，可好玩了！”',
    choices: [
      { text: '抓起外套就跟TA冲下楼', hint: '心情↑↑ 体质↑ 朋友好感↑ 学业↓ 压力↓', effects: { mood: 4, body: 1, friendRel: 3, stress: -2, knowledge: -2 }, result: '你们在沙地上堆城堡、挖地道，一直玩到天擦黑。回家才想起来作业一个字没动，只好在台灯下奋笔疾书到很晚——但这一天玩得真痛快。' },
      { text: '“等我写完作业再下去！”', hint: '学业↑ 毅力↑ 朋友好感↑ 心情↓ 压力↑', effects: { knowledge: 4, will: 1, friendRel: 1, mood: -1, stress: 1 }, result: '{friend}只好坐在门口等你，时不时探头看你写到哪儿了。作业是写得又快又认真，可听着楼下传来的笑闹声，你的心早就飞出去了。' },
      { text: '拉TA进屋，两个人一起写作业', hint: '学业↑ 朋友好感↑ 情商↑ 心情↑ 压力↑', effects: { knowledge: 2, friendRel: 2, eq: 1, mood: 1, stress: 1 }, result: '两个人挤在一张桌子上写作业，写着写着就开始互相检查、互相挑错，居然比一个人写得快。写完才一起下楼玩了一小会儿。' }
    ]
  },
  {
    id: 'sudden_friend_treat', type: 'sudden', subtype: 'friend', needsFriend: true, needRelation: 45,
    title: '朋友请你吃冰棍', icon: '🍦', weight: 9, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '放学路上，{friend}忽然从背后掏出一根还冒着冷气的冰棍：“我攒的零花钱买的！一根给你，一根我自己吃！”',
    choices: [
      { text: '开心地接过来，一起坐在路边吃', hint: '心情↑↑ 朋友好感↑ 压力↓ 体质↓', effects: { mood: 4, friendRel: 2, stress: -1, body: -1 }, result: '你们俩蹲在马路牙子上，一边吃一边看蚂蚁搬家。冰棍化得很快，滴到手上的那几滴你俩都舔干净了。就是吃完嗓子有点干，明天要多喝热水。' },
      { text: '掰一半，留一半带回家给家人尝尝', hint: '家人亲密↑ 朋友好感↑ 心情↑ 情商↑', effects: { familyRel: 2, friendRel: 1, mood: 2, eq: 1 }, result: '你把那一半裹好放在书包最上层。回家时冰棍已经化了一半，但家人还是笑着说“真甜”，还夸你懂事。{friend}听说了，也觉得你这人挺够意思。' },
      { text: '摆手婉拒：“你自己吃吧，我不用。”', hint: '毅力↑ 魅力↑ 朋友好感↓ 心情↓', effects: { will: 1, charm: 1, friendRel: -1, mood: -1 }, result: '你咽了口口水，还是摆摆手说不用。{friend}愣了一下，举着冰棍的手停在半空，有点尴尬地自己吃掉了。“下次请你你可不许推了！”TA嘟囔了一句。' }
    ]
  },
  {
    id: 'sudden_friend_homework', type: 'sudden', subtype: 'friend', needsFriend: true, needRelation: 40,
    title: '朋友抱着作业来求助', icon: '📝', weight: 9, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '晚上刚吃完饭，{friend}抱着作业本来敲门，一脸不好意思：“这道题我算了半天都算不出来……你能给我讲讲吗？”',
    choices: [
      { text: '拿出草稿纸，一道一道讲给TA听', hint: '学业↑ 朋友好感↑↑ 情商↑ 心情↓ 压力↑', effects: { knowledge: 3, friendRel: 3, eq: 1, mood: -1, stress: 1 }, foreshadow: 'friend_favor', result: '你讲得口干舌燥，{friend}听得直点头。讲第二遍时，你自己忽然也把那道题想得更透了。等把TA送走，已经比平时晚睡了一小时。' },
      { text: '把自己的作业本借TA抄', hint: '朋友好感↑ 心情↑ 压力↓ 学业↓ 毅力↓', effects: { friendRel: 2, mood: 2, stress: -1, knowledge: -1, will: -1 }, result: '{friend}三下五除二抄完，千恩万谢地走了。你省了事，可心里清楚TA什么都没学会，自己也没好好复习。' },
      { text: '老实说：“我其实也不太会，明天一起问老师吧。”', hint: '学业↑ 朋友好感↑ 压力↓ 毅力↓', effects: { knowledge: 2, friendRel: 1, stress: -1, will: -1 }, result: '{friend}挠挠头：“那好吧。”第二天你俩真的在下课后把题拿去问了老师，被老师夸了一句“不会就问，好”。就是昨晚少了一次硬着头皮弄懂它的机会。' }
    ]
  },
  {
    id: 'sudden_friend_sick', type: 'sudden', subtype: 'friend', needsFriend: true, needRelation: 45,
    title: '朋友生病请假了', icon: '🤒', weight: 8, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '今天{friend}的座位空了一整天。放学时你才听说，TA发烧请假了，要在家休息好几天。',
    choices: [
      { text: '放学绕路去TA家，把作业和笔记带给TA', hint: '朋友好感↑↑ 情商↑ 心情↑ 压力↑ 学业↓', effects: { friendRel: 4, eq: 1, mood: 2, stress: 1, knowledge: -1 }, result: '{friend}裹着被子来接你，看到作业本时先哀嚎了一声，又忍不住笑了。TA妈妈硬塞给你两个橘子。回家晚了一点，你的作业只能熬夜补。' },
      { text: '折一只纸鹤，托同学带给TA', hint: '朋友好感↑↑ 魅力↑ 心情↑ 学业↓', effects: { friendRel: 3, charm: 1, mood: 2, knowledge: -1 }, result: '你在纸鹤翅膀上写了一行小字：“早点好起来。”第二天{friend}就托人带话回来：“纸鹤收到啦，我快好了。”你上课时忍不住偷偷笑。' },
      { text: '什么也没做，等TA回来再说', hint: '学业↑↑ 毅力↑ 朋友好感↓', effects: { knowledge: 3, will: 1, friendRel: -2 }, result: '你把心思都放在了功课上，这几天作业写得格外认真。只是等{friend}回来时，听别人说“好多同学都去看过我”，看你的眼神有点失落。' }
    ]
  },
  {
    id: 'sudden_friend_secret', type: 'sudden', subtype: 'friend', needsFriend: true, needRelation: 55,
    title: '朋友要你保守秘密', icon: '🤫', weight: 8, minGrade: 2, maxGrade: 6, valence: 0,
    desc: '课间，{friend}把你拉到楼梯拐角，神秘兮兮地压低声音：“我跟你说个事，你千万别告诉别人……”',
    choices: [
      { text: '认真听完，并且保证守口如瓶', hint: '朋友好感↑↑ 毅力↑ 压力↑↑', effects: { friendRel: 4, will: 1, stress: 2 }, foreshadow: 'secret_kept', result: '原来TA把家里的花瓶打碎了，一直没敢说。这个秘密压在你心里，接下来好几天你看见TA爸妈都心虚。但{friend}看你的眼神，明显更亲近了。' },
      { text: '听完没忍住，转头告诉了同桌', hint: '魅力↑ 心情↑ 朋友好感↓↓', effects: { charm: 1, mood: 1, friendRel: -4 }, result: '消息像长了翅膀，不到一天就传遍了半个班。{friend}红着眼睛来问你，你支支吾吾说不出话。那天以后，TA再也没跟你说过心里话。' },
      { text: '劝TA：“真要是闯祸了，还是早点跟大人说吧。”', hint: '情商↑ 毅力↑ 朋友好感↑ 压力↑', effects: { eq: 2, will: 1, friendRel: 2, stress: 1 }, result: '{friend}纠结了一整个下午，放学还是主动跟家里坦白了。虽然挨了一顿说，但回来时松了口气：“说了反而踏实。”TA拍拍你：“谢啦，还是你会想办法。”' }
    ]
  },
  {
    id: 'sudden_friend_borrow', type: 'sudden', subtype: 'friend', needsFriend: true, needRelation: 40,
    title: '朋友想借你的新文具', icon: '✏️', weight: 8, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '{friend}盯着你的新文具看了半天，终于开口：“这个……能借我用两天吗？我保证不弄坏！”',
    choices: [
      { text: '爽快借给TA，还叮嘱别弄丢', hint: '朋友好感↑↑ 压力↑ 心情↓', effects: { friendRel: 3, stress: 1, mood: -1 }, result: '东西是借出去了，可接下来两天你每次看见{friend}，目光都会不自觉地飘向TA的文具盒。直到TA把东西完好无损地还回来，你才把心放回肚子里。' },
      { text: '有点舍不得，委婉地拒绝了', hint: '毅力↑ 心情↑ 朋友好感↓', effects: { will: 1, mood: 1, friendRel: -2 }, result: '你说“我自己还要用”。{friend}“哦”了一声，转头去找别人借了。东西还在你手里，你却莫名其妙地高兴不起来。' },
      { text: '提议：“那我们换着用两天？”', hint: '情商↑ 朋友好感↑ 魅力↑ 压力↑', effects: { eq: 1, friendRel: 2, charm: 1, stress: 1 }, result: '{friend}眼睛一亮：“好啊！”你们交换了各自的宝贝，彼此都新鲜了两天。只是用别人的东西总归不顺手，你写作业都格外小心。' }
    ]
  },
  {
    id: 'sudden_friend_break', type: 'sudden', subtype: 'friend', needsFriend: true, needRelation: 35,
    title: '朋友不小心弄坏了你的东西', icon: '💔', weight: 8, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '“啪”的一声，你心爱的东西被{friend}碰掉在地上，摔成了两半。{friend}愣在原地，脸一下子白了：“我、我不是故意的……”',
    choices: [
      { text: '深吸一口气：“没事，粘一粘还能用。”', hint: '朋友好感↑↑ 情商↑ 心情↓ 压力↑', effects: { friendRel: 3, eq: 1, mood: -2, stress: 1 }, result: '你蹲下去把碎片一点点捡起来，心里疼得直抽抽。{friend}在一旁手足无措地帮你递胶水，小声说了三遍对不起。东西裂了道缝，但你们的关系没裂。' },
      { text: '忍不住冲TA发了火', hint: '心情↑ 压力↓ 朋友好感↓↓ 毅力↓', effects: { mood: 1, stress: -1, friendRel: -4, will: -1 }, result: '你把憋着的火全吼了出来。{friend}眼圈红了，转身就走。气是出了，可回到座位上，你看着摔坏的东西，又后悔又难受。' },
      { text: '和TA一起蹲下来把它修好', hint: '情商↑↑ 朋友好感↑ 毅力↑ 心情↓', effects: { eq: 2, friendRel: 2, will: 1, mood: -1 }, result: '你们俩头碰着头研究了半天，用胶带、用胶水，终于把它重新拼了起来，虽然有一道丑丑的疤。{friend}长舒一口气：“以后我赔你一个新的。”你笑了笑：“不用，这样也挺特别。”' }
    ]
  },
  {
    id: 'sudden_friend_club', type: 'sudden', subtype: 'friend', needsFriend: true, needRelation: 40,
    title: '朋友拉你参加兴趣小组', icon: '🧩', weight: 8, minGrade: 2, maxGrade: 6, valence: 0,
    desc: '{friend}兴冲冲地跑过来：“学校新开了一个兴趣小组，每周活动一次，我已经报名了，你也一起来吧！”',
    choices: [
      { text: '跟着去看看，当场就报了名', hint: '魅力↑ 心情↑ 朋友好感↑ 学业↓ 压力↑', effects: { charm: 1, mood: 2, friendRel: 2, knowledge: -1, stress: 1 }, result: '小组里全是新鲜玩意儿，你和{friend}忙得不亦乐乎。只是活动占掉了写作业的时间，回家还得补，但你一点都不后悔。' },
      { text: '先去看看，不急着报名', hint: '情商↑ 智力↑ 朋友好感↑ 心情↓', effects: { eq: 1, intel: 1, friendRel: 1, mood: -1 }, result: '你在门口看了一会儿，觉得还有点意思，又有点拿不准。{friend}催了你两次你都没松口，TA有点扫兴：“那你想好了再说吧。”' },
      { text: '摇头：“我还得写作业呢。”', hint: '学业↑ 毅力↑ 压力↓ 朋友好感↓', effects: { knowledge: 2, will: 1, stress: -1, friendRel: -1 }, result: '你回到座位把作业一口气写完，还预习了明天的课。{friend}出发去活动时经过你桌边，脚步顿了一下，没再说什么。' }
    ]
  },
  {
    id: 'sudden_friend_ignore', type: 'sudden', subtype: 'friend', needsFriend: true, needRelation: 45,
    title: '好朋友最近不太理你', icon: '🌧️', weight: 6, minGrade: 2, maxGrade: 6, valence: -1,
    desc: '这几天{friend}课间总跟别的同学凑在一起，你喊TA，TA也只是随口应了一声。你心里有点不是滋味。',
    choices: [
      { text: '直接问TA：“你最近怎么不理我了？”', hint: '看情商：聊开了情谊更深 ｜ 没聊好更尴尬', gamble: { stat: 'eq', base: 0.5, span: 0.015, success: { effects: { friendRel: 4, eq: 1, mood: 3, stress: -1 }, result: '{friend}愣了一下，挠挠头：“我哪有！就是最近在跟TA们做一个手工，忘了叫你……”说着就把你拉进了他们的小圈子。话说开了，心里的疙瘩一下子没了。' }, fail: { effects: { friendRel: -2, mood: -3, stress: 2 }, result: '你语气有点冲，{friend}也来了脾气：“你怎么这么想我？”两个人不欢而散。你回到座位上，越想越委屈。' } } },
      { text: '假装不在乎，找别人玩去', hint: '毅力↑ 心情↑ 朋友好感↓', effects: { will: 1, mood: 1, friendRel: -2 }, result: '你故意和别人玩得很开心，余光却一直瞟着{friend}那边。TA好像也看见了，两个人就这么别扭了好几天。' },
      { text: '找个机会，约TA周末一起出去玩', hint: '朋友好感↑ 情商↑ 心情↓ 学业↓', effects: { friendRel: 2, eq: 1, mood: -1, knowledge: -1 }, result: '你鼓起勇气递了张纸条：“周末去公园吗？”{friend}很快回了个“好呀”。原来只是自己想多了——但这个弯，绕得你一整天都没心思学习。' }
    ]
  },

  /* ---------- 家人突然发生的事（一次性） ---------- */
  {
    id: 'sudden_family_pickup', type: 'sudden', subtype: 'family', title: '家人突然来接你放学', icon: '🚲', weight: 11, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '放学铃响，你背起书包往校门口走。往常都是自己回家，今天却看见{parent}在校门口冲你使劲招手，手里还拎着一袋热乎乎的烤红薯。',
    choices: [
      { text: '跑过去，一路挽着胳膊聊回家', hint: '家人亲密↑↑ 心情↑↑ 压力↓ 毅力↓', effects: { familyRel: 4, mood: 4, stress: -2, will: -1 }, result: '一路走一路说，连校门口那只流浪狗的事都讲了一遍。到家时烤红薯还热着，你掰了一半给{parent}，被笑着塞了回来。' },
      { text: '先问：“今天怎么有空来接我？”', hint: '情商↑ 家人亲密↑↑ 心情↑ 压力↑', effects: { eq: 1, familyRel: 3, mood: 2, stress: 1 }, result: '原来今天厂里/单位提前放了假。TA顺势问起你最近的功课和成绩，你一边吃红薯一边答，心里忽然多了一点“要争气”的压力。' },
      { text: '让TA先回去，自己还想和同学再玩一会儿', hint: '心情↑ 毅力↑ 家人亲密↓', effects: { mood: 2, will: 1, familyRel: -2 }, result: '{parent}把烤红薯塞进你怀里，站在原地看你跑远，又站了一会儿才转身。你和同学玩得很开心，回到家时，桌上的菜已经热过两遍了。' }
    ]
  },
  {
    id: 'sudden_family_trip', type: 'sudden', subtype: 'family', title: '突然说走就走', icon: '🚗', weight: 9, minGrade: 1, maxGrade: 6, valence: 0,
    when: (s) => s.familyRel >= 45,
    desc: '周六一早，{parent}忽然把火一关：“今天不做饭了，咱们出去转转！”',
    choices: [
      { text: '去郊外爬山，出一身透汗', hint: '体质↑ 心情↑↑ 压力↓ 学业↓', effects: { body: 1, mood: 4, stress: -2, knowledge: -1 }, result: '你们爬到半山腰，风一吹，整座城都在脚下。回家路上你靠着车窗睡着了，作业？明天再说吧。' },
      { text: '去游乐园，一直玩到天黑', hint: '心情↑↑↑ 魅力↑ 压力↓ 体质↓', effects: { mood: 5, charm: 1, stress: -2, body: -1 }, result: '过山车、海盗船、棉花糖，一个都没落下。排队排到腿软，嗓子喊到沙哑，可你笑得脸都酸了。' },
      { text: '“我想在家先把作业写完。”', hint: '学业↑↑ 毅力↑ 家人亲密↓ 心情↓', effects: { knowledge: 4, will: 1, familyRel: -2, mood: -2 }, result: '门轻轻带上，家里一下子安静了。你把作业写得整整齐齐，可写完抬头，看见窗外的大太阳，还是有点后悔。' }
    ]
  },
  {
    id: 'sudden_family_guest', type: 'sudden', subtype: 'family', title: '亲戚突然来做客', icon: '🍵', weight: 9, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '门铃响了，是亲戚们带着小表弟突然来串门。客厅一下子热闹起来，{parent}在厨房忙得团团转。',
    choices: [
      { text: '大大方方打招呼，帮忙端茶倒水', hint: '魅力↑↑ 情商↑ 家人亲密↑ 压力↑', effects: { charm: 2, eq: 1, familyRel: 2, stress: 1 }, result: '亲戚们直夸你嘴甜懂事。你被拉着问了一路的学习成绩，笑得脸都僵了，但{parent}悄悄冲你竖了个大拇指。' },
      { text: '被夸的时候，主动表演一个小才艺', hint: '魅力↑↑↑ 心情↑ 压力↑↑ 毅力↓', effects: { charm: 3, mood: 2, stress: 2, will: -1 }, result: '你背了首古诗/唱了首歌，满屋子人拍手叫好。那一刻你确实有点飘，可被起哄着又来了两段，练了一周的“绝活”全抖落出去了。' },
      { text: '躲进厨房，给{parent}打下手', hint: '家人亲密↑↑ 毅力↑ 心情↑ 学业↓ 压力↑', effects: { familyRel: 3, will: 1, mood: 1, stress: 1, knowledge: -1 }, result: '你择菜、摆碗筷、端盘子，忙得脚不沾地。{parent}一边炒菜一边念叨“还是自己的孩子贴心”，你心里甜滋滋的，就是作业又得往后拖了。' }
    ]
  },
  {
    id: 'sudden_family_letter', type: 'sudden', subtype: 'family', title: '远方寄来的包裹', icon: '📦', weight: 8, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    when: (s) => s.family.remote || s.familyRel >= 45,
    desc: '邮递员送来一个沉甸甸的包裹，寄件人那一栏写着熟悉的名字。拆开一看，是家乡的土特产，还有一张歪歪扭扭写着“想你了”的纸条。',
    effects: { familyRel: 4, mood: 5, stress: -2 },
    result: '你抱着那袋土特产，闻着熟悉的味道，鼻尖有点酸。原来隔着那么远，还是有人一直惦记着你。'
  },
  {
    id: 'sudden_family_cook', type: 'sudden', subtype: 'family', title: '今天有你最爱吃的', icon: '🍲', weight: 8, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    when: (s) => s.familyRel >= 50,
    desc: '还没进门就闻到了香味——今天晚饭，桌上摆着满满一盘你最爱的菜。',
    effects: { familyRel: 3, mood: 4, stress: -2 },
    result: '大人把盘子往你面前推了推：“多吃点，看你最近都瘦了。”你埋头扒饭，嘴里的菜比平时香了一倍。'
  },
  {
    id: 'sudden_family_rain', type: 'sudden', subtype: 'family', title: '暴雨里的一把伞', icon: '☔', weight: 8, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    when: (s) => s.familyRel >= 55,
    desc: '放学时天像漏了个洞，雨点砸在地上啪啪响。你正发愁怎么回家，就看见{parent}举着一把大伞，裤脚全湿了，在校门口张望。',
    effects: { familyRel: 4, mood: 4, stress: -1 },
    result: '伞大半边都倾向你这边。你走着走着才发现，{parent}的半个肩膀早就湿透了，却还笑着说：“没事，回家擦擦就好。”'
  },
  {
    id: 'sudden_family_sick', type: 'sudden', subtype: 'family', title: '家人感冒病倒了', icon: '🤧', weight: 7, minGrade: 2, maxGrade: 6, valence: 0,
    when: (s) => s.familyRel >= 45,
    desc: '{parent}感冒了，躺在床上昏昏沉沉，晚饭还没有着落。屋子里静悄悄的，只有偶尔的咳嗽声。',
    choices: [
      { text: '学着煮了一锅白粥', hint: '家人亲密↑↑ 毅力↑ 学业↓ 压力↑', effects: { familyRel: 4, will: 1, knowledge: -1, stress: 1 }, result: '粥有点稀，还差点糊了锅，但端到床前时，{parent}撑起身子喝了两口，哑着嗓子说：“我们家孩子长大了。”' },
      { text: '把碗洗了、地扫了，让家里干净一点', hint: '家人亲密↑↑ 体质↑ 毅力↑ 心情↓ 压力↑', effects: { familyRel: 3, body: 1, will: 1, mood: -1, stress: 1 }, result: '你笨手笨脚地收拾完厨房，出了一身汗。腰有点酸，可看着亮堂堂的屋子，心里还挺踏实。' },
      { text: '给TA讲个笑话，让TA开心一点', hint: '心情↑ 家人亲密↑ 情商↑ 学业↓', effects: { mood: 2, familyRel: 2, eq: 1, knowledge: -1 }, result: '你讲了个自己都觉得冷的笑话，{parent}还是笑出了声，笑完又咳了两下：“别逗我了……不过，好多了。”' }
    ]
  },
  {
    id: 'sudden_family_tension', type: 'sudden', subtype: 'family', title: '客厅里的低声争执', icon: '🌫️', weight: 7, minGrade: 2, maxGrade: 6, valence: -1,
    when: (s) => s.family.harmony < 72 || s.stats.stress >= 55,
    desc: '晚上，客厅里传来压低声音的争执：“这个月开销又超了……”“孩子的补习费你倒是想想办法啊。”你假装在写作业，一个字也写不进去。',
    choices: [
      { text: '悄悄把台灯调暗，假装没听见', hint: '学业↑ 心情↓ 压力↑ 毅力↑', effects: { knowledge: 2, mood: -2, stress: 2, will: 1 }, result: '你把耳朵捂上，硬是把两道题做了出来。可那些压低的声音还是往耳朵里钻，你在草稿纸上画了一团乱七八糟的线。' },
      { text: '走出去，给两人各倒了一杯水', hint: '情商↑ 家人亲密↑ 心情↓ 压力↑', effects: { eq: 1, familyRel: 2, mood: -1, stress: 1 }, result: '你端着两杯水站在客厅门口，两个人一下子都不说话了。大人接过水，有点不好意思地咳嗽了一声：“没事，大人的事。”那天晚上，客厅很久都没再吵。' },
      { text: '戴上耳机，把作业写得飞快', hint: '学业↑↑ 压力↑ 家人亲密↓ 情商↓', effects: { knowledge: 3, stress: 2, familyRel: -1, eq: -1 }, result: '你把音量开到最大，一门心思扑在作业上，做得又快又对。可等摘下耳机，发现客厅早就安静了，心里的那点闷却还在。' }
    ]
  },

  /* ---------- 自己 / 学校突然发生的（一次性） ---------- */
  {
    id: 'sudden_school_rain', type: 'sudden', subtype: 'school', title: '放学突然下大雨', icon: '🌧️', weight: 9, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '下午最后一节课，天忽然黑了下来。放学铃响时，大雨哗哗地下，你这才发现——伞忘在家里了。',
    choices: [
      { text: '把书包顶在头上，冲进雨里跑回家', hint: '毅力↑ 体质↓ 心情↑ 压力↑', effects: { will: 1, body: -1, mood: 1, stress: 1 }, result: '你一路狂奔，水花溅得裤腿全湿。到家时像只落汤鸡，还打了个响亮的喷嚏。回家挨了一顿念叨，但那种迎着雨跑的感觉，居然挺爽。' },
      { text: '在走廊上等雨小一点，顺便把作业写了', hint: '学业↑ 毅力↑ 心情↓ 压力↓', effects: { knowledge: 2, will: 1, mood: -1, stress: -1 }, result: '你趴在窗台上写作业，雨点敲着玻璃。等雨小下来，作业也写完了大半。就是看着同学一个个被接走，心里有点空落落的。' },
      { text: '和同学挤一把伞，一起走到公交站', hint: '情商↑ 魅力↑ 心情↑ 学业↓', effects: { eq: 1, charm: 1, mood: 2, knowledge: -1 }, result: '两个人挤在一把小伞下，肩膀全湿了，却一路笑个不停。原来雨天的放学路，也能这么好玩。' }
    ]
  },
  {
    id: 'sudden_found_wallet', type: 'sudden', subtype: 'self', title: '路上捡到一个钱包', icon: '👛', weight: 8, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '放学路上，你在墙根下踢到一个鼓鼓的钱包，打开一看，里面有好几张零钱和一张借书卡。四周一个人也没有。',
    choices: [
      { text: '在原地等失主回来找', hint: '魅力↑↑ 毅力↑ 心情↑ 学业↓ 压力↑', effects: { charm: 2, will: 1, mood: 2, knowledge: -1, stress: 1 }, result: '你在墙根下站了快一个小时，腿都酸了，终于等来一个满头大汗的阿姨。她连声道谢，还非要去小卖部给你买瓶汽水。作业是没时间写了，但回家路上你脚步很轻。' },
      { text: '交给学校门口的保安叔叔', hint: '魅力↑ 家人亲密↑ 毅力↑ 心情↓', effects: { charm: 1, familyRel: 2, will: 1, mood: -1 }, result: '保安叔叔记下了你的名字。第二天，失主找到学校来表扬你，老师在班上念了你的名字。只是你心里偷偷想过那几张零钱能买什么，有点小失落。' },
      { text: '揣进兜里，快步走开', hint: '零花钱↑ 心情↑ 压力↑↑ 魅力↓ 毅力↓', effects: { mood: 1, stress: 2, charm: -1, will: -1 }, meta: { pocketBonus: 4 }, result: '你揣着钱包一路小跑回家，用里面的零钱买了一包零食。可吃着吃着，总觉得背后有人看着你——那包零食，一点都不香。' }
    ]
  },

  /* ---------- 连续事件 1：路边的小猫（3 步） ---------- */
  {
    id: 'sudden_pet1', type: 'sudden', subtype: 'self', chainId: 'chain_pet', chainStep: 1,
    title: '路边的小猫', icon: '🐱', weight: 7, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '放学路上，一只瘦得能看见肋骨的小猫从墙根探出头，冲你“喵”了一声，然后一直跟在你脚边走了两条街。',
    choices: [
      { text: '把书包里的饼干掰一半给它', hint: '心情↑ 情商↑ 压力↓', effects: { mood: 3, eq: 1, stress: -1 }, chain: { id: 'chain_pet', step: 2 }, result: '小猫狼吞虎咽，吃完还舔了舔你的手指。它抬头看了你一眼，好像记住你了。' },
      { text: '蹲下来摸摸它，想把它带回家', hint: '心情↑↑ 毅力↑ 压力↑', effects: { mood: 4, will: 1, stress: 2 }, chain: { id: 'chain_pet', step: 2 }, result: '你把它抱起来，小家伙在你怀里缩成一团，暖乎乎的。可回家怎么跟大人说呢？你一路都在想这个问题。' },
      { text: '硬着心肠快步走开', hint: '毅力↑ 心情↓', effects: { will: 1, mood: -1 }, result: '你走出很远，还是忍不住回头看了一眼。它还蹲在原地，越来越小。' }
    ]
  },
  {
    id: 'sudden_pet2', type: 'sudden', subtype: 'self', chainId: 'chain_pet', chainStep: 2,
    title: '小猫又来了', icon: '🐾', weight: 7, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '第二天放学，你刚走到楼下，一团毛茸茸的东西就蹿了出来，蹭着你的裤腿打转——是昨天那只小猫。它仰着头，眼巴巴地看着你。',
    choices: [
      { text: '跟{parent}认真谈谈：“我想照顾它，用我的零花钱买猫粮。”', hint: '毅力↑ 家人亲密↑ 心情↑ 压力↑', effects: { will: 1, familyRel: 1, mood: 3, stress: 1 }, chain: { id: 'chain_pet', step: 3 }, result: '你一口气说了好多，从“我会自己喂”说到“保证不影响学习”。{parent}被你说得又气又笑：“行吧，先养着，表现不好就送人。”' },
      { text: '给它搭个小窝，每天带点吃的下来', hint: '情商↑ 体质↑ 心情↑ 学业↓', effects: { eq: 1, body: 1, mood: 2, knowledge: -1 }, chain: { id: 'chain_pet', step: 3 }, result: '你找来一个纸箱，垫上旧毛衣，放在车棚的角落。每天放学先去看它一眼，连作业都差点忘了写。' },
      { text: '狠狠心，把它托付给愿意养它的邻居', hint: '情商↑ 毅力↑ 心情↓ 压力↓', effects: { eq: 1, will: 1, mood: -2, stress: -1 }, result: '邻居阿姨爽快地答应了。小猫被抱走时还回头看了你一眼。你心里空落落的，但也知道，它会过得比跟着你好。' }
    ]
  },
  {
    id: 'sudden_pet3', type: 'sudden', subtype: 'self', chainId: 'chain_pet', chainStep: 3,
    title: '它认家了', icon: '🏠', weight: 7, minGrade: 1, maxGrade: 6, valence: 1,
    desc: '一周过去，那只小猫已经能一眼认出你的脚步声，老远就迎上来。今天，连{parent}都蹲下来挠了挠它的下巴：“这小家伙，还真挺乖。”',
    choices: [
      { text: '给它起个名字，正式成为家里的一员', hint: '心情↑↑ 家人亲密↑ 毅力↑ 压力↓', effects: { mood: 5, familyRel: 2, will: 1, stress: -2 }, chain: { id: 'chain_pet', step: 0 }, result: '你给它取了个名字，它好像听懂了似的“喵”了一声。从今天起，它也是这个家的一员了。' },
      { text: '教它握手、转圈，当个“小教练”', hint: '情商↑ 魅力↑ 心情↑ 毅力↑ 学业↓', effects: { eq: 1, charm: 1, mood: 3, will: 1, knowledge: -1 }, chain: { id: 'chain_pet', step: 0 }, result: '你每天用一点猫粮当奖励，练了整整一周，它居然真的学会了握爪。你得意地到处表演，连作业都忘了写。' }
    ]
  },

  /* ---------- 连续事件 2：新来的转学生（3 步） ---------- */
  {
    id: 'sudden_newkid1', type: 'sudden', subtype: 'school', chainId: 'chain_newkid', chainStep: 1,
    title: '新来的转学生', icon: '🎒', weight: 7, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '第二节下课，班主任领进来一个陌生面孔：“这是新转来的同学，以后就是咱们班的一员了。谁愿意带 TA 熟悉一下学校？”教室里安静了一秒，大家都在东张西望。',
    choices: [
      { text: '第一个举手：“我来！”', hint: '魅力↑↑ 情商↑ 压力↑', effects: { charm: 2, eq: 1, stress: 1 }, chain: { id: 'chain_newkid', step: 2 }, result: '全班的目光一下子聚到你身上。新同学有点惊讶地看着你，坐下后小声说了句“谢谢”。你莫名觉得挺直了腰。' },
      { text: '下课后主动走过去跟 TA 搭话', hint: '情商↑ 心情↑ 学业↓', effects: { eq: 1, mood: 2, knowledge: -1 }, chain: { id: 'chain_newkid', step: 2 }, result: '课间你凑过去问了 TA 的名字，发现你们居然喜欢同一部动画片。就是聊得太投入，上课铃响了才想起来作业本还没发下去。' },
      { text: '低头假装看书，等别人去', hint: '学业↑ 毅力↑ 魅力↓ 心情↓', effects: { knowledge: 2, will: 1, charm: -1, mood: -1 }, result: '你盯着书页，耳朵却一直听着那边的动静。后来是班长举了手。你悄悄松了口气，又有点说不上来的失落。' }
    ]
  },
  {
    id: 'sudden_newkid2', type: 'sudden', subtype: 'school', chainId: 'chain_newkid', chainStep: 2,
    title: '带 TA 逛逛学校', icon: '🗺️', weight: 7, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '新同学还认不清路，课间站在走廊上有点手足无措，手里攥着一张课程表看来看去。',
    choices: [
      { text: '带 TA 把操场、图书室、厕所都认一遍', hint: '情商↑↑ 魅力↑ 心情↑ 学业↓', effects: { eq: 2, charm: 1, mood: 2, knowledge: -1 }, result: '你像个称职的小导游，连哪棵树下最凉快都介绍了一遍。新同学跟在你后面，脸上的局促慢慢没了。就是课间光顾着逛，作业本又没来得及整理。' },
      { text: '把各科老师的脾气和作业要求讲给 TA 听', hint: '学业↑ 情商↑ 魅力↑ 压力↓', effects: { knowledge: 2, eq: 1, charm: 1, stress: -1 }, result: '“数学老师抽查作业最严，语文老师喜欢上课举手的人……”你一口气说了十分钟。新同学掏出小本子记得认认真真，你忽然觉得自己像个“前辈”，心里美滋滋的。' },
      { text: '顺手把 TA 的作业本一起交了，别的没管', hint: '心情↑ 学业↑ 情商↓', effects: { mood: 1, knowledge: 1, eq: -1 }, result: '你顺口帮 TA 带了句交作业，然后就忙自己的去了。新同学自己摸索了半天，走错了两间教室，回来时看你的眼神有点疏远。' }
    ]
  },
  {
    id: 'sudden_newkid3', type: 'sudden', subtype: 'school', chainId: 'chain_newkid', chainStep: 3,
    title: '新同学想和你做朋友', icon: '🤝', weight: 7, minGrade: 1, maxGrade: 6, valence: 1,
    desc: '放学时，新同学磨磨蹭蹭走到你桌边，把一个小礼物放在你桌上：“这几天多亏你……我能和你做朋友吗？”',
    choices: [
      { text: '用力点头：“当然可以！”', hint: '魅力↑ 心情↑↑ 多一位朋友', effects: { charm: 1, mood: 4 }, chain: { id: 'chain_newkid', step: 0 }, meta: { addFriend: '转学来的新同桌' }, result: '新同学一下子笑开了花。从这天起，班里多了一个总爱跟在你后面的人。' },
      { text: '有点不好意思：“那……你先帮我讲讲这道题？”', hint: '学业↑ 情商↑ 多一位朋友', effects: { knowledge: 2, eq: 1 }, chain: { id: 'chain_newkid', step: 0 }, meta: { addFriend: '转学来的新同学' }, result: '新同学愣了一下，随即也笑了：“这个我在行！”两个人凑在课桌前算了起来，算完题，也就算成了朋友。' },
      { text: '犹豫了一下：“我们……先做普通同学吧。”', hint: '毅力↑ 情商↑ 心情↓ 魅力↓', effects: { will: 1, eq: 1, mood: -1, charm: -1 }, chain: { id: 'chain_newkid', step: 0 }, result: '新同学眼里的光暗了一下，还是把礼物往你桌上一放，小声说了句“没关系”。你看着那个小礼物，心里有点不是滋味。' }
    ]
  },

  /* ---------- 连续事件 3：运动会（3 步） ---------- */
  {
    id: 'sudden_sports1', type: 'sudden', subtype: 'school', chainId: 'chain_sports', chainStep: 1,
    title: '运动会要来了', icon: '🏅', weight: 7, minGrade: 2, maxGrade: 6, valence: 0,
    when: (s) => s.week <= 6,
    desc: '体育老师在班上宣布：下周开运动会，这周五之前报名。教室里一下子炸开了锅，有人已经开始比划跳远，有人悄悄往后缩。',
    choices: [
      { text: '报个短跑，冲一把', hint: '毅力↑ 心情↑ 压力↑', effects: { will: 1, mood: 2, stress: 1 }, chain: { id: 'chain_sports', step: 2 }, result: '你在报名表上写下自己的名字，心跳有点快。接下来的几天，你总忍不住去操场上跑两圈。' },
      { text: '报个跳远，试试看', hint: '体质↑ 心情↑ 学业↓', effects: { body: 1, mood: 2, knowledge: -1 }, chain: { id: 'chain_sports', step: 2 }, result: '沙坑边围了不少人，你试着跳了几次，摔得满身是沙子，却越跳越上瘾。就是上课时脑子里还在琢磨助跑的步子。' },
      { text: '不报名，安心当啦啦队', hint: '心情↑ 压力↓ 魅力↓', effects: { mood: 2, stress: -1, charm: -1 }, result: '你决定在场边喊加油。看着大家热火朝天地练，你觉得自己好像错过了点什么。' }
    ]
  },
  {
    id: 'sudden_sports2', type: 'sudden', subtype: 'school', chainId: 'chain_sports', chainStep: 2,
    title: '赛前特训', icon: '🏃', weight: 7, minGrade: 2, maxGrade: 6, valence: 0,
    desc: '离运动会还有几天。放学后的操场空着一大半，你的项目还没练熟——腿有点酸，作业也还没写。',
    choices: [
      { text: '每天留下来练到天黑', hint: '体质↑↑ 毅力↑ 学业↓ 压力↑', effects: { body: 2, will: 1, knowledge: -2, stress: 1 }, chain: { id: 'chain_sports', step: 3 }, result: '你一遍一遍地起跑、腾空、落地，汗把校服都浸透了。动作越来越顺，只是晚上写作业时困得直点头。' },
      { text: '练一会儿就回家，作业别落下', hint: '体质↑ 学业↑ 压力↓ 毅力↓', effects: { body: 1, knowledge: 1, stress: -1, will: -1 }, chain: { id: 'chain_sports', step: 3 }, result: '你练了半小时就收工，回家把作业写得整整齐齐。练得不算多，但心里踏实，就是那股狠劲差了点。' },
      { text: '算了，比赛那天随缘发挥', hint: '心情↑ 压力↓ 毅力↓', effects: { mood: 2, stress: -1, will: -1 }, chain: { id: 'chain_sports', step: 3 }, result: '你把训练的事抛在脑后，每天照常玩、照常写作业。比赛那天会怎么样，就交给临场吧。' }
    ]
  },
  {
    id: 'sudden_sports3', type: 'sudden', subtype: 'school', chainId: 'chain_sports', chainStep: 3,
    title: '运动会当天', icon: '🏆', weight: 7, minGrade: 2, maxGrade: 6, valence: 0,
    desc: '操场上彩旗飘飘，广播里念着各班的加油稿。轮到你上场了，看台上黑压压坐满了人，你的心怦怦直跳。',
    choices: [
      { text: '深吸一口气，站上起跑线', hint: '看体质：赢了拿名次 ｜ 失手也不丢人', gamble: { stat: 'body', base: 0.5, span: 0.014, success: { effects: { body: 1, charm: 2, will: 1, mood: 4, stress: -1 }, result: '哨声一响，你什么都听不见了，只顾着往前冲。冲过终点时整个人都在喘，班里同学却全跳了起来喊你的名字——你拿了个好名次！', chain: { id: 'chain_sports', step: 0 } }, fail: { effects: { body: 1, will: 1, mood: -2, stress: 1, charm: -1 }, result: '你拼尽了全力，可还是差了那么一点。坐在地上直喘气的时候，同学们围过来递水：“没事，你跑得真拼！”你红着脸笑了。', chain: { id: 'chain_sports', step: 0 } } } },
      { text: '重在参与，稳稳地完成就好', hint: '体质↑ 毅力↑ 心情↑ 压力↓ 魅力↓', effects: { body: 1, will: 1, mood: 2, stress: -1, charm: -1 }, chain: { id: 'chain_sports', step: 0 }, result: '你没有去争名次，只是把动作稳稳当当地做完。掌声不算最响的，但你一点也不失落——能站上去，就已经赢过了以前的自己。' }
    ]
  }
];

/* ---------- 伏笔回响（几周前埋下的选择，现在有了下文） ----------
 * type: 'echo'，不耗体力，在周初自动触发（优先于随机突发事件）。
 * foreshadow 指向 FORESHADOW_META 的 id；needsFriend 的回响会绑定埋下伏笔的那位朋友。
 * 选项同样有得有失；也可以在选项上继续 foreshadow 埋下第二段伏笔。
 */
const ECHO_EVENTS = [
  {
    id: 'echo_art_show', type: 'echo', foreshadow: 'art_show', kindLabel: '伏笔回响', kindIcon: '🔖',
    title: '走廊上的那幅画', icon: '🖼️', valence: 0, minGrade: 1, maxGrade: 6,
    desc: '课间，美术老师把你叫到走廊。前几周你用心画的那张画，被贴在了展示栏最显眼的位置。老师笑着问：“要不要重画一张更好的，送去区里参加少儿画展？”',
    choices: [
      { text: '晚上熬夜重画一张，认真上色', hint: '魅力↑ 毅力↑ 心情↑ 压力↑ 学业↓', effects: { charm: 1, will: 1, mood: 2, stress: 2, knowledge: -2 }, foreshadow: 'art_result', result: '台灯下，你一笔一笔重新勾线、上色，橡皮屑落了一桌。画交上去的那天，老师仔细看了很久，点点头把它装进了牛皮纸信封。' },
      { text: '把画取回来，夹进自己的画本', hint: '心情↑ 学业↑ 压力↓ 魅力↓', effects: { mood: 2, knowledge: 2, stress: -1, charm: -1 }, result: '你把画从展示栏上小心揭下来，夹进画本最里面那页。没有送去评选，可它安安静静地属于你，谁也别想弄丢。' }
    ]
  },
  {
    id: 'echo_art_result', type: 'echo', foreshadow: 'art_result', kindLabel: '伏笔回响', kindIcon: '🔖',
    title: '区里的奖状', icon: '🏅', valence: 1, minGrade: 1, maxGrade: 6,
    desc: '收发室送来一个牛皮纸信封，里面是一张区少儿画展的入选奖状，还有一行评语：“画面里有股不服输的劲儿。”',
    choices: [
      { text: '举着奖状一路跑回家给爸妈看', hint: '家人亲密↑↑ 魅力↑ 心情↑↑ 学业↓', effects: { familyRel: 3, charm: 1, mood: 4, knowledge: -1 }, result: '你一进门就把奖状举过了头顶。大人擦了擦手接过去，看了又看，最后把它贴在了冰箱最显眼的位置。那天晚上，你写作业都忍不住一直笑。' },
      { text: '悄悄夹进画本，接着画下一张', hint: '毅力↑↑ 心情↑ 压力↓ 魅力↓', effects: { will: 2, mood: 2, stress: -1, charm: -1 }, result: '你把奖状和旧画夹在一起，又翻开了新的一页。没有到处炫耀，可握笔的时候，你觉得自己比以前稳多了。' }
    ]
  },
  {
    id: 'echo_secret', type: 'echo', foreshadow: 'secret_kept', needsFriend: true, kindLabel: '伏笔回响', kindIcon: '🔖',
    title: '秘密好像传开了', icon: '🤫', valence: 0, minGrade: 1, maxGrade: 6,
    desc: '不知怎么的，班里开始有人在传{friend}那件事。课间几个人凑在一起嘀咕，有人回头看了你一眼。{friend}站在教室门口，脸色有点发白，正望着你。',
    choices: [
      { text: '走过去说：“反正不是我传的。”', hint: '朋友好感↑↑ 毅力↑ 压力↑ 心情↓', effects: { friendRel: 5, will: 1, stress: 2, mood: -1 }, result: '你走到{friend}身边，声音不大却很清楚。{friend}盯了你一会儿，慢慢点了点头：“我信你。”那几个同学讪讪地散开了，你的心却还在怦怦跳。' },
      { text: '先装作没看见，回头再私下解释', hint: '情商↑ 朋友好感↑ 压力↑ 心情↓', effects: { eq: 2, friendRel: 2, stress: 1, mood: -1 }, result: '你低头转开了视线。放学后你在楼梯口把事情原原本本讲了一遍，{friend}听得很认真，末了轻轻“嗯”了一声。误会解开了，只是中间那半天，两个人都很难熬。' },
      { text: '被问得慌，顺口把知道的那点说了出来', hint: '魅力↑ 心情↑ 朋友好感↓↓ 毅力↓', effects: { charm: 1, mood: 2, friendRel: -6, will: -1 }, result: '话一出口你就想收回来。围着的同学一下子来了精神，{friend}在门口站了几秒，转身走了。那天以后，TA再没跟你分享过任何心事。' }
    ]
  },
  {
    id: 'echo_favor', type: 'echo', foreshadow: 'friend_favor', needsFriend: true, kindLabel: '伏笔回响', kindIcon: '🔖',
    title: '轮到你值日', icon: '🧹', valence: 0, minGrade: 1, maxGrade: 6,
    desc: '放学铃响，你被安排留下来值日，可肚子已经饿得咕咕叫。正发愁，{friend}拎着两把扫帚出现在门口：“上次你帮我讲题，这回换我帮你！”',
    choices: [
      { text: '两个人一起干，很快就扫完了', hint: '朋友好感↑↑ 心情↑↑ 压力↓ 学业↑ 毅力↓', effects: { friendRel: 4, mood: 3, stress: -2, knowledge: 2, will: -1 }, result: '你们一个扫地一个倒垃圾，边干边闹，十分钟就把教室收拾得干干净净。回家还赶上了看动画片——就是自己一个人干活的那股韧劲，好像差了点。' },
      { text: '谢过TA，自己留下来把教室扫干净', hint: '毅力↑↑ 魅力↑ 朋友好感↑ 心情↓ 压力↑', effects: { will: 2, charm: 1, friendRel: 1, mood: -1, stress: 1 }, result: '你冲{friend}摆摆手：“我自己来就行。”等锁上门时天已经擦黑，胳膊有点酸，可看着亮堂堂的教室，心里有种说不出的踏实。' }
    ]
  },
  {
    id: 'echo_promise', type: 'echo', foreshadow: 'family_promise', kindLabel: '伏笔回响', kindIcon: '🔖',
    title: '说好的周末', icon: '🎡', valence: 1, minGrade: 1, maxGrade: 6,
    desc: '晚饭桌上，{parent}忽然提起几周前说好的事：“这周末，把之前答应你的兑现了。你想去哪儿，还是想要点什么？”你愣了一下，才想起那时候自己认认真真干活的样子。',
    choices: [
      { text: '去游乐园，疯玩一整天', hint: '心情↑↑↑ 家人亲密↑↑ 压力↓ 学业↓', effects: { mood: 5, familyRel: 3, stress: -2, knowledge: -2 }, result: '旋转木马、过山车、棉花糖，你玩到嗓子都喊哑了。回家的车上，你靠着大人的肩膀睡着了——作业是什么，明天再说吧。' },
      { text: '把约定换成一套新画笔，自己在家练', hint: '学业↑↑ 毅力↑ 家人亲密↑ 心情↑', effects: { knowledge: 4, will: 1, familyRel: 2, mood: 1 }, result: '你抱着新画笔回了房间，一画就是一下午。大人本来还有点失落，晚饭时看你把画拿给TA看，又忍不住笑了：“行吧，也比出去疯强。”' }
    ]
  },
  {
    id: 'echo_broadcast', type: 'echo', foreshadow: 'broadcast', kindLabel: '伏笔回响', kindIcon: '🔖',
    title: '广播站招人', icon: '📻', valence: 0, minGrade: 1, maxGrade: 6,
    desc: '红领巾广播站要招小播音员。语文老师把你叫到办公室，笑着说：“上次你上台朗读，声音稳、有感情，要不要去试试？”',
    choices: [
      { text: '去试音，接下这个差事', hint: '魅力↑↑ 情商↑ 心情↑ 压力↑ 学业↓', effects: { charm: 2, eq: 1, mood: 3, stress: 2, knowledge: -2 }, result: '你对着话筒念了一段稿子，声音在空荡荡的广播室里回荡。第二天中午，全校都听见了你的声音。只是每天晚上要留校练稿，作业只能在灯光下赶。' },
      { text: '婉拒老师，把时间留给功课', hint: '学业↑↑ 毅力↑ 压力↓ 魅力↓', effects: { knowledge: 4, will: 1, stress: -1, charm: -1 }, result: '你鞠了一躬说想先把成绩稳住。老师有点惋惜，还是拍了拍你的肩：“想好了就好。”那段时间你的作业写得格外工整——只是走廊里的广播响起时，你偶尔会回头听一会儿。' }
    ]
  },
  {
    id: 'echo_kind', type: 'echo', foreshadow: 'kind_return', kindLabel: '伏笔回响', kindIcon: '🔖',
    title: '又遇见那个小朋友', icon: '🍭', valence: 1, minGrade: 1, maxGrade: 6,
    desc: '放学路过小卖部，一个低年级的小朋友忽然跑到你面前，仰着脸看了半天：“你是不是上次帮我的人？这个给你！”说着把一颗攥得温热的糖塞进你手里。',
    choices: [
      { text: '收下糖，笑着摸摸TA的头', hint: '心情↑↑ 魅力↑ 情商↑ 压力↓', effects: { mood: 3, charm: 1, eq: 1, stress: -1 }, result: '你把糖剥开含进嘴里，甜味一直漫到心里。小朋友蹦蹦跳跳地跑远了，还回头冲你挥了挥手。原来随手的一点好，真的会绕回来。' },
      { text: '把糖推回去：“你自己留着吃吧。”', hint: '毅力↑ 魅力↑ 情商↑ 心情↑', effects: { will: 1, charm: 1, eq: 1, mood: 1 }, result: '你笑着摆摆手，小朋友却更认真地又往你兜里一塞，转身就跑。你摸出那颗糖，站在夕阳里笑了好一会儿。' }
    ]
  }
];

/* ---------- 自己的生日（每学年一次，到生日那周强制触发） ---------- */
const BIRTHDAY_SELF_EVENT = {
  id: 'birthday_self', type: 'sudden', subtype: 'self', birthdayOnly: true, kindLabel: '生日', kindIcon: '🎂',
  title: '生日快乐！', icon: '🎂', valence: 1,
  desc: '今天是你的生日（{bmonth}月{bday}日）。早上醒来，餐桌上多了一碗卧着荷包蛋的长寿面，{parent}冲你眨眨眼：“又长大一岁啦。”',
  choices: [
    { text: '请好朋友来家里开个小派对', hint: '心情↑↑ 魅力↑ 朋友好感↑ 家人亲密↑ 压力↑', effects: { mood: 5, charm: 1, familyRel: 1, stress: 1 }, meta: { friendBonus: 2 }, result: '蛋糕不大，气球是大家一起吹的，吵吵闹闹一直到傍晚。来的人不算多，可都是平时真把你放在心上的那几个。' },
    { text: '和家人一起切蛋糕、许个愿', hint: '家人亲密↑↑ 心情↑ 压力↓ 毅力↓', effects: { familyRel: 4, mood: 4, stress: -2, will: -1 }, result: '你闭上眼睛许了个愿，吹灭蜡烛。大人们拍着手，有人眼眶有点红：“一转眼都这么高了。”你不知道愿望会不会实现，但这一刻，心里是满满的。' },
    { text: '收下长辈给的红包，自己去挑个小礼物', hint: '零花钱↑ 心情↑ 毅力↑ 学业↓', effects: { mood: 3, will: 1, knowledge: -1 }, meta: { pocketBonus: 5 }, result: '你攥着还带着体温的红包，盘算着要去小卖部/书店挑点什么。盘算本身就足够让人开心，只是盘算了一晚上，作业又拖到了很晚。' }
  ]
};

const EVENTS = [...STUDY_EVENTS, ...FRIEND_EVENTS, ...FAMILY_EVENTS, ...PLACE_EVENTS, ...FAMILY_EVENTS_2, ...FRIEND_EVENTS_2, ...HOBBY_EVENTS, ...SUDDEN_EVENTS, ...ECHO_EVENTS, BIRTHDAY_SELF_EVENT];


/* ==========================================================================
   每周两难（v13）：每周开始随机出一个「只能选一样」的抉择
   - 每个模板 build(s) 返回 { title, desc, options:[{ label, hint, effects, result, friendId?, pocket?, foreshadow? }] }
   - 条件不满足（没朋友 / 零花钱不够 / 没爱好工具等）时返回 null
   - 两边都有明确好处与代价；选项里的 friendRel 需要 friendId 指定对象
   ========================================================================== */
const DILEMMA_TEMPLATES = [
  {
    id: 'dil_saturday', icon: '🏀', weight: 10, minGrade: 1, maxGrade: 6,
    build(s) {
      if (!s.friends || !s.friends.length) return null;
      const f = pickOne(s.friends);
      return {
        title: '周六上午只能选一样',
        desc: `周六上午，${f.name}约你去公园练球，可爸妈早就给你排好了在家复习。两边都等着你回话。`,
        options: [
          { label: `跟${f.name}去公园练球`, friendId: f.id, hint: '体质↑↑ 朋友好感↑↑ 心情↑ 压力↓ 学业↓ 家人亲密↓',
            effects: { body: 2, friendRel: 5, mood: 3, stress: -2, knowledge: -3, familyRel: -1 },
            result: `你在球场上跑得满头大汗，${f.name}笑着说“下次还找你”。回家时，爸妈的脸色不太好看。` },
          { label: '留在家里复习', friendId: f.id, hint: '学业↑↑↑ 智力↑ 家人亲密↑ 压力↑ 心情↓ 朋友好感↓',
            effects: { knowledge: 7, intel: 1, familyRel: 3, stress: 1, mood: -2, friendRel: -3 },
            result: `你把练习册翻了两遍，爸妈很满意。晚上${f.name}发来消息：“今天你没来，少了个对手。”你盯着屏幕看了一会儿。` }
        ]
      };
    }
  },
  {
    id: 'dil_exam_help', icon: '📚', weight: 9, minGrade: 1, maxGrade: 6,
    build(s) {
      if (!s.friends || !s.friends.length) return null;
      const f = pickOne(s.friends);
      return {
        title: '考前那节自习课',
        desc: `离期末没几天了，${f.name}把错题本推到你面前，眼巴巴地看着你：“这几道我完全不会，你能给我讲讲吗？”你自己也还有一堆没复习完。`,
        options: [
          { label: '先给TA把题讲明白', friendId: f.id, hint: '朋友好感↑↑ 情商↑ 学业↑ 压力↑ 心情↑ 效率↓',
            effects: { friendRel: 5, eq: 2, knowledge: 2, stress: 1, mood: 1 },
            result: `你一道一道讲，${f.name}听得连连点头。讲完才发现自己只剩半小时复习，急急忙忙背了几页——但那些讲过的题，你反而记得最牢。` },
          { label: '先顾自己的复习', friendId: f.id, hint: '学业↑↑ 智力↑ 毅力↑ 压力↑ 朋友好感↓ 心情↓',
            effects: { knowledge: 7, intel: 1, will: 1, stress: 2, friendRel: -3, mood: -1 },
            result: `你埋头把错题过了一遍，心里踏实了不少。${f.name}默默把本子收了回去，之后一节课都没怎么跟你说话。` }
        ]
      };
    }
  },
  {
    id: 'dil_stray_cat', icon: '🐈', weight: 9, minGrade: 1, maxGrade: 6,
    build() {
      return {
        title: '放学路上那只小猫',
        desc: '天快黑了，墙角蹲着一只瘦瘦的小猫，冲你一声一声地叫。你书包里的作业，还一个字没动。',
        options: [
          { label: '蹲下来喂它，再找个纸箱给它挡风', hint: '心情↑↑ 情商↑ 压力↓ 学业↓ 家人亲密↓',
            effects: { mood: 4, eq: 1, stress: -2, knowledge: -2, familyRel: -1 },
            result: '你蹲到腿都麻了，才想起回家。到家挨了两句念叨，可一想起小猫埋头吃东西的样子，心里软软的。' },
          { label: '先回家写作业，明天再说', hint: '学业↑ 毅力↑ 家人亲密↑ 心情↓',
            effects: { knowledge: 4, will: 1, familyRel: 1, mood: -1 },
            result: '你很早就写完了作业。可第二天再路过那个墙角时，那里已经空空的——你在原地站了一会儿。' }
        ]
      };
    }
  },
  {
    id: 'dil_pocket', icon: '🪙', weight: 9, minGrade: 1, maxGrade: 6,
    when: (s) => (s.pocket || 0) >= 10,
    build(s) {
      return {
        title: '攒下的零花钱怎么花',
        desc: `手头攒了 ¥${s.pocket}。路过商店，那个念叨了好久的玩具和零食在橱窗里冲你招手；可你也想起，家里那两位最近总舍不得给自己买东西。`,
        options: [
          { label: '买下心心念念的那个玩具', pocket: -8, hint: '心情↑↑ 魅力↑ 压力↓ 零花钱 -8',
            effects: { mood: 5, charm: 1, stress: -1 },
            result: '你抱着新玩具一路小跑回家，拆开包装的那一刻，觉得攒这些天的零花钱都值了。' },
          { label: '给家里带一份小礼物', pocket: -6, hint: '家人亲密↑↑ 情商↑ 心情↑ 零花钱 -6',
            effects: { familyRel: 4, eq: 1, mood: 2 },
            result: '你把小礼物藏在身后，看大人拆开时愣了一下、又忍不住笑的样子，你觉得这六块钱花得比给自己买还值。' },
          { label: '一分不花，继续攒着', hint: '毅力↑↑ 压力↓ 心情↓',
            effects: { will: 2, stress: -1, mood: -2 },
            result: '你把钱重新数了一遍，放回铁盒。什么都没买到的下午有点空落落的，但看着盒子里的数字，又莫名安心。' }
        ]
      };
    }
  },
  {
    id: 'dil_interest_club', icon: '🎪', weight: 9, minGrade: 2, maxGrade: 6,
    build() {
      return {
        title: '兴趣小组二选一',
        desc: '学校兴趣小组开始报名：合唱队和田径队都向你招手，可两边训练时间一样，只能选一个。',
        options: [
          { label: '报名合唱队', hint: '魅力↑↑ 情商↑ 心情↑ 压力↑ 学业↓',
            effects: { charm: 2, eq: 1, mood: 2, knowledge: -2, stress: 1 },
            result: '排练室里全是歌声，你站进队列，第一次觉得自己的声音能和大家合在一起。回教室赶作业的时候有点狼狈。' },
          { label: '报名田径队', hint: '体质↑↑ 毅力↑ 心情↑ 压力↑ 学业↓',
            effects: { body: 2, will: 1, mood: 2, knowledge: -2, stress: 1 },
            result: '放学后的操场上多了一个天天跑步的你。腿酸得上下楼都龇牙，可晚上躺在床上，浑身透着一种累出来的舒坦。' },
          { label: '都不报，把时间留给学习', hint: '学业↑↑ 压力↓ 魅力↓ 心情↓',
            effects: { knowledge: 4, stress: -1, charm: -1, mood: -1 },
            result: '放学后的教室很安静，你写完作业还能预习一会儿。只是路过操场听见广播里的排练声，你忍不住回头看了一眼。' }
        ]
      };
    }
  },
  {
    id: 'dil_friend_bday', icon: '🎁', weight: 8, minGrade: 1, maxGrade: 6,
    when: (s) => (s.pocket || 0) >= 8,
    build(s) {
      if (!s.friends || !s.friends.length) return null;
      const f = pickOne(s.friends);
      return {
        title: '朋友的生日快到了',
        desc: `${f.name}的生日就在这几周。你的零花钱够买一份像样的礼物，可你也早就想给自己添点东西。`,
        options: [
          { label: '花 ¥12 买一份像样的礼物', friendId: f.id, pocket: -12, hint: '朋友好感↑↑↑ 心情↑ 魅力↑ 零花钱 -12',
            effects: { friendRel: 7, mood: 2, charm: 1 },
            result: `你把礼物递过去时，${f.name}眼睛一下子亮了，翻来覆去地看，嘴上说“你怎么这么破费”，手却一直没松开。` },
          { label: '自己动手做一张贺卡和小手工', friendId: f.id, hint: '朋友好感↑ 魅力↑ 毅力↑ 心情↑ 学业↓ 压力↑',
            effects: { friendRel: 5, charm: 2, will: 1, mood: 2, knowledge: -1, stress: 1 },
            result: `你熬了两个晚上做手工，胶水沾了一手。${f.name}接过那张歪歪扭扭的贺卡，却小心地夹进了课本里。` }
        ]
      };
    }
  },
  {
    id: 'dil_class_monitor', icon: '🎖️', weight: 8, minGrade: 2, maxGrade: 6,
    build() {
      return {
        title: '班干部竞选',
        desc: '新学期选班委，老师鼓励你上台竞选。可你最近成绩有点飘，怕分心；不报名，又觉得机会可惜。',
        options: [
          { label: '上台竞选，接下这份责任', hint: '魅力↑↑ 情商↑ 毅力↑ 心情↑ 压力↑ 学业↓',
            effects: { charm: 2, eq: 1, will: 1, mood: 2, stress: 2, knowledge: -2 },
            result: '你站在讲台上把准备好的话说完，手心全是汗。票数不算最高，可你居然真的选上了。接下来的日子，收作业、管纪律，事情多了一大截。' },
          { label: '把心思放在学习上', hint: '学业↑↑ 智力↑ 压力↓ 魅力↓ 心情↓',
            effects: { knowledge: 5, intel: 1, stress: -1, charm: -1, mood: -1 },
            result: '你没有报名，安安静静看别人在讲台上竞选。你的作业写得又快又整齐，只是看到当选的同学被大家围着时，心里空了一下。' }
        ]
      };
    }
  },
  {
    id: 'dil_family_vs_friend', icon: '🚗', weight: 9, minGrade: 1, maxGrade: 6,
    build(s) {
      if (!s.friends || !s.friends.length) return null;
      const f = pickOne(s.friends);
      return {
        title: '周末撞车了',
        desc: `爸妈说好这周末全家一起出去走走，可${f.name}早就跟你约了同一天去图书馆。`,
        options: [
          { label: '跟家里人出门', friendId: f.id, hint: '家人亲密↑↑ 心情↑ 压力↓ 朋友好感↓ 学业↓',
            effects: { familyRel: 5, mood: 3, stress: -2, friendRel: -2, knowledge: -1 },
            result: `一家人难得凑齐，拍了好多照片。晚上你给${f.name}解释了半天，TA回了个“哦”，你赶紧约了下周补上。` },
          { label: `去赴${f.name}的约`, friendId: f.id, hint: '朋友好感↑↑ 心情↑ 体质↑ 压力↑ 家人亲密↓',
            effects: { friendRel: 5, mood: 3, body: 1, familyRel: -2, stress: 1 },
            result: `你和${f.name}在图书馆待了一下午，又跑去旁边的小公园疯玩。回家时爸妈已经回来了，屋里有点安静。` }
        ]
      };
    }
  },
  {
    id: 'dil_witness', icon: '🛡️', weight: 8, minGrade: 2, maxGrade: 6,
    build() {
      return {
        title: '有人被起外号',
        desc: '课间，几个同学围着班里一个新来的同学起外号，对方低着头，眼眶都红了。你站在不远处。',
        options: [
          { label: '走过去拦在前面', hint: '魅力↑↑ 毅力↑ 心情↑ 压力↑ 体质↓',
            effects: { charm: 2, will: 1, mood: 2, stress: 2, body: -1 },
            result: '你挡在那个人前面，说“差不多得了”。起哄的同学愣了一下，撇撇嘴散了。你手心也有点抖，可心里挺直。' },
          { label: '先悄悄去告诉老师', hint: '情商↑↑ 毅力↑ 压力↑ 魅力↓ 心情↓',
            effects: { eq: 2, will: 1, stress: 1, charm: -1, mood: -1 },
            result: '老师很快赶到，事情平息了。可不知道是谁说漏了嘴，起哄的人开始说你“爱打小报告”，你有点委屈。' }
        ]
      };
    }
  },
  {
    id: 'dil_late_homework', icon: '🕙', weight: 9, minGrade: 1, maxGrade: 6,
    build() {
      return {
        title: '睡前的两页练习',
        desc: '已经晚上十点了，练习册还剩两页空白，明早要交。眼皮已经开始打架。',
        options: [
          { label: '撑着写完', hint: '学业↑↑ 毅力↑ 体质↓ 心情↓ 压力↑',
            effects: { knowledge: 4, will: 1, body: -1, mood: -1, stress: 2 },
            result: '你写着写着趴在桌上睡着了，又迷迷糊糊爬起来写完。第二天顶着黑眼圈交了作业，老师打了个“优”，你却在课间补了一觉。' },
          { label: '先睡，明早早点起来写', hint: '体质↑ 心情↑ 压力↓ 学业↑ 毅力↓',
            effects: { body: 1, mood: 2, stress: -1, knowledge: 1, will: -1 },
            result: '你定好闹钟睡了个好觉，第二天提前二十分钟起来赶完了作业。字有点潦草，但至少没拖到最后一刻。' }
        ]
      };
    }
  },
  {
    id: 'dil_friend_gossip', icon: '🤐', weight: 8, minGrade: 1, maxGrade: 6,
    build(s) {
      if (!s.friends || !s.friends.length) return null;
      const f = pickOne(s.friends.filter(x => x.relation >= 40));
      if (!f) return null;
      return {
        title: '有人在打听TA的事',
        desc: `一个同学凑过来压低声音问你：“听说${f.name}家里出了点事，你知道多少？”一脸等着听八卦的表情。`,
        options: [
          { label: '守口如瓶：不清楚', friendId: f.id, hint: '毅力↑ 朋友好感↑↑ 情商↑ 压力↑ 心情↓',
            effects: { will: 1, friendRel: 4, eq: 1, stress: 1, mood: -1 },
            result: '你摇摇头说不知道，那个人讨了个没趣走了。你忍着没说，心里却像揣了块石头，直到放学才松了口气。' },
          { label: '含糊地说了两句', friendId: f.id, hint: '魅力↑ 情商↑ 心情↑ 朋友好感↓',
            effects: { charm: 1, eq: 1, mood: 2, friendRel: -4 },
            result: `你话说得含糊，可对方听懂了，眼睛一下子亮了。没两天，${f.name}就听说了这事，看你的眼神变得有点冷。` }
        ]
      };
    }
  },
  {
    id: 'dil_snack_share', icon: '🥟', weight: 8, minGrade: 1, maxGrade: 6,
    build(s) {
      if (!s.friends || !s.friends.length) return null;
      const f = pickOne(s.friends);
      return {
        title: '只剩一份早餐',
        desc: `早上起晚了，你只来得及买一份早餐。到了教室才发现，${f.name}空着肚子来了，正有气无力地趴在桌上。`,
        options: [
          { label: '分给TA一半', friendId: f.id, hint: '情商↑↑ 朋友好感↑↑ 魅力↑ 心情↑ 体质↓',
            effects: { eq: 2, friendRel: 4, charm: 1, mood: 2, body: -1 },
            result: `你们你一口我一口分完了那份早餐。${f.name}说这是TA吃过最香的一半包子。你上午饿得肚子直叫，却莫名觉得挺值。` },
          { label: '自己吃完，假装没看见', friendId: f.id, hint: '体质↑ 学业↑ 朋友好感↓ 心情↓',
            effects: { body: 1, knowledge: 2, friendRel: -2, mood: -1 },
            result: '你背过身把早餐吃完，上午听课确实有精神。只是一整天都不太敢看同桌的眼睛。' }
        ]
      };
    }
  },
  {
    id: 'dil_help_family', icon: '🏠', weight: 9, minGrade: 1, maxGrade: 6,
    build() {
      return {
        title: '家里突然忙不过来',
        desc: '店里 / 家里忽然来了一堆事，大人忙得脚不沾地，问你愿不愿意搭把手。可你的作业也还没写完。',
        options: [
          { label: '放下作业去帮忙', hint: '家人亲密↑↑ 魅力↑ 毅力↑ 压力↑ 学业↓',
            effects: { familyRel: 5, charm: 1, will: 1, stress: 1, knowledge: -2 },
            result: '你跑前跑后忙到天黑，累得腰酸。大人一边说“快去写作业”，一边把最好吃的留给了你。作业只能熬夜补了。' },
          { label: '先回房间把作业写完', hint: '学业↑↑ 毅力↑ 心情↑ 压力↓ 家人亲密↓',
            effects: { knowledge: 5, will: 1, mood: 1, stress: -1, familyRel: -2 },
            result: '你关上房门把作业写得整整齐齐。出来喝水时，看见大人还在忙，桌上给你留了饭，你心里有点不是滋味。' }
        ]
      };
    }
  },
  {
    id: 'dil_competition', icon: '🏆', weight: 8, minGrade: 2, maxGrade: 6,
    when: (s) => s.week >= 3,
    build() {
      return {
        title: '比赛报名今天截止',
        desc: '学校比赛今天截止报名，老师觉得你可以试试。可离期末只剩几周了，复习也不能松。',
        options: [
          { label: '报名，去试一试', hint: '魅力↑↑ 毅力↑ 心情↑↑ 压力↑ 学业↓',
            effects: { charm: 2, will: 1, mood: 3, stress: 2, knowledge: -2 },
            result: '你在报名表上写下名字，心怦怦直跳。接下来要抽时间准备，作业只能挤时间写，可每天都有了点盼头。' },
          { label: '不报名，把时间留给期末', hint: '学业↑↑↑ 智力↑ 压力↓ 魅力↓ 心情↓',
            effects: { knowledge: 6, intel: 1, stress: -1, charm: -1, mood: -1 },
            result: '你把报名表传给了后面的同学，低头继续刷题。期末的把握更足了，只是看到比赛海报时，心里还是痒了一下。' }
        ]
      };
    }
  },
  {
    id: 'dil_hobby_or_play', icon: '🌧️', weight: 8, minGrade: 1, maxGrade: 6,
    when: (s) => ownedHobbies(s).length > 0,
    build(s) {
      const hs = ownedHobbies(s);
      const h = pickOne(hs);
      return {
        title: '下雨的周六下午',
        desc: `外面下着大雨出不去。你刚想拿出${h.icon}${h.name}练一会儿，朋友发来消息问要不要一起看动画片。`,
        options: [
          { label: `留下来练${h.name}`, hint: '魅力↑ 毅力↑ 心情↑ 压力↓',
            effects: { charm: 1, will: 1, mood: 1, stress: -1 },
            result: `雨声里，你安安静静练了一下午${h.name}。手指 / 手腕有点酸，但那种一点点变熟的感觉，比什么都让人踏实。` },
          { label: '和朋友看动画片放松一下', hint: '心情↑↑ 压力↓↓ 毅力↓ 学业↓',
            effects: { mood: 4, stress: -2, will: -1, knowledge: -1 },
            result: '你们一边看一边吐槽剧情，笑得肚子疼。一下午飞快地过去，晚上才想起来作业还摊在桌上。' }
        ]
      };
    }
  },
  {
    id: 'dil_donate', icon: '❤️', weight: 8, minGrade: 1, maxGrade: 6,
    when: (s) => (s.pocket || 0) >= 8,
    build(s) {
      return {
        title: '学校里的募捐箱',
        desc: `学校为一个生病的同学募捐，你攒了 ¥${s.pocket} 零花钱。募捐箱就放在讲台上，旁边排着队。`,
        options: [
          { label: '捐出一半', pocket: -8, hint: '情商↑↑ 魅力↑↑ 心情↑ 家人亲密↑ 零花钱 -8',
            effects: { eq: 2, charm: 2, mood: 3, familyRel: 1 },
            result: '你把钱投进箱子，老师冲你点了点头。放学回家说了这事，大人摸了摸你的头：“做得对。”铁盒空了，心里却满满的。' },
          { label: '捐一点点意思一下，钱留着买想要的', pocket: -2, hint: '毅力↑ 心情↑ 压力↓ 魅力↓ 零花钱 -2',
            effects: { will: 1, mood: 2, stress: -1, charm: -1 },
            result: '你投了两块钱，既没空着手，也没委屈自己。排队时看见有人投了张大的，你捏了捏自己的口袋，悄悄移开了视线。' }
        ]
      };
    }
  }
];
