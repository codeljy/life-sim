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
      { text: '主动帮大人擦窗户', hint: '亲密↑↑ 魅力↑ 心情↑ 压力↑', effects: { familyRel: 5, charm: 1, mood: 2, stress: 1 }, result: '你踩着小板凳，把窗户擦得能照出人影，胳膊酸得抬不起来。大人兑现承诺，把最大的鸡腿夹给了你。' }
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
    when: (s) => s.stats.body < 60,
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
      { text: '多买一根，分给TA', hint: '魅力↑↑ 情商↑ 心情↑', effects: { charm: 2, eq: 1, mood: 2 }, result: '小朋友接过棒棒糖，响亮地说了声“谢谢”。你叼着自己的那根，觉得今天的糖格外甜，就是自己的零食少了一样。' },
      { text: '借TA一块钱，让TA明天还', hint: '情商↑↑ 魅力↑ 心情↑ 压力↑', effects: { eq: 2, charm: 1, mood: 2, stress: 1 }, result: '第二天一早，小朋友真的在教室门口等你，把一枚还带着体温的硬币放到你手心里，还塞给你一颗糖。你一晚上没睡好，怕TA忘了，又怕TA真来。' },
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

const EVENTS = [...STUDY_EVENTS, ...FRIEND_EVENTS, ...FAMILY_EVENTS, ...PLACE_EVENTS];
