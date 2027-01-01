/* ==========================================================================
   事件库（上）：学习事件 + 朋友事件
   - auto: true 表示没有选择，直接给出结果
   - valence: 1 好事 / 0 中性或有来有回 / -1 坏事（用于非学习事件的正负权重）
   - 选择设计原则（“有来有回”）：
       1) 每个选项都要有得有失：在某个维度占便宜，就在另一个维度付代价，不设“纯赚/纯亏”选项
       2) 学习事件的任何选项/分支都保证有学业增益（只是多少不同）
       3) 🎲 看发挥： gamble { stat, stat2, base, span, min, max, success:{effects,result}, fail:{effects,result} }
          成功率由属性决定，成则大赚、败则尴尬，没有稳赢的选项
   ========================================================================== */

const STUDY_EVENTS = [
  {
    id: 'study_daydream', type: 'study', title: '上课走神', icon: '💭', weight: 11, minGrade: 1, maxGrade: 6,
    desc: '窗外的麻雀在电线杆上蹦来蹦去，你的魂儿也跟着飞了出去。老师的声音越来越远，黑板上的字开始像一群游动的小蝌蚪……',
    choices: [
      { text: '掐自己一把，把思路拽回来', hint: '学业↑↑ 毅力↑ 心情↓ 压力↑', effects: { knowledge: 7, will: 1, mood: -2, stress: 2 }, result: '你狠狠掐了一下大腿，疼得龇牙咧嘴，但总算把老师讲的重点听进去了。' },
      { text: '和同桌小声接话，聊起昨晚的动画片', hint: '学业↑ 情商↑ 心情↑↑ 压力↓ 毅力↓', effects: { knowledge: 3, eq: 1, mood: 4, stress: -1, will: -1 }, result: '你们俩头碰着头嘀咕了半节课，从动画片聊到新出的零食。老师讲的知识点飞了大半，但那个课间你们一直笑。' },
      { text: '举手：“老师，刚才那一步我没听懂。”', hint: '成了：学业↑↑ 智力↑ ｜ 砸了：学业↑ 心情↓ 压力↑', gamble: { stat: 'intel', base: 0.58, span: 0.014, success: { effects: { knowledge: 7, intel: 1, will: 1, stress: 1 }, result: '老师愣了一下，居然重新讲了一遍，还夸你“不懂就问是好习惯”。你一下子把那一步想通了，比掐自己大腿管用多了。' }, fail: { effects: { knowledge: 4, mood: -2, stress: 2 }, result: '老师皱了皱眉：“刚才讲的时候你在干嘛？”全班齐刷刷看过来，你脸上火辣辣地坐下，后半节课听得格外认真。' } } }
    ]
  },
  {
    id: 'study_question', type: 'study', title: '老师提问', icon: '🙋', weight: 10, minGrade: 1, maxGrade: 6,
    desc: '老师推了推眼镜，目光在教室里扫了一圈，最后落在你身上：“这道题，你来试试？”',
    choices: [
      { text: '站起来，把想到的思路大声说出来', hint: '成了：学业↑↑ 魅力↑↑ 心情↑ ｜ 砸了：学业↑ 心情↓ 压力↑', gamble: { stat: 'intel', stat2: 'charm', base: 0.56, span: 0.016, success: { effects: { knowledge: 9, charm: 2, intel: 1, mood: 2, stress: 1 }, result: '你站起来，把思路慢慢说了出来，越说越顺。老师带头鼓起了掌：“不错，有自己的想法！”坐下时，同桌悄悄冲你竖了个大拇指。' }, fail: { effects: { knowledge: 4, mood: -3, stress: 3, charm: -1 }, result: '你站起来刚说两句就卡住了，越急越乱，声音越来越小。老师叹了口气让你坐下，你盯着课本，耳朵烧了一整节课。' } } },
      { text: '老实说：“我不会，能请老师提示一下吗？”', hint: '学业↑ 情商↑ 毅力↑ 心情↓ 压力↑', effects: { knowledge: 6, will: 1, eq: 1, mood: -1, stress: 1 }, result: '你红着脸承认不会。老师没有批评你，反而一步步给了提示，你终于自己把答案推了出来。“不会就问到会，挺好。”' },
      { text: '低头假装翻书包，盼着老师点别人', hint: '学业↑ 心情↑ 压力↓ 魅力↓', effects: { knowledge: 2, mood: 2, stress: -2, charm: -1 }, result: '你把头埋得低低的，时间过得像一年那么慢。老师等了几秒，点了别人的名字。你松了口气，却发现老师看了你一眼。' }
    ]
  },
  {
    id: 'study_review', type: 'study', title: '课后复习', icon: '✏️', weight: 10, minGrade: 1, maxGrade: 6,
    desc: '放学铃响了，黑板上的作业写得密密麻麻。今天讲的内容你其实有点似懂非懂。',
    choices: [
      { text: '趁热打铁，把错题整理一遍', hint: '学业↑↑ 智力↑ 毅力↑ 心情↓ 压力↑↑', effects: { knowledge: 8, intel: 1, will: 1, mood: -3, stress: 3 }, result: '你对着错题本一道一道啃，等合上本子时，窗外的天已经擦黑了。虽然脑袋发胀，但那些数字终于不再和你作对。' },
      { text: '只挑最没把握的两道题去问同桌', hint: '学业↑ 情商↑ 魅力↑ 压力↑', effects: { knowledge: 5, eq: 1, charm: 1, stress: 1 }, result: '同桌被你问得一激灵，两个人凑在一起算了半天，终于把那两道题弄明白了。原来问问题，比一个人死磕快多了。' },
      { text: '先看十分钟动画片，等会儿再说', hint: '学业↑ 心情↑↑ 压力↓ 毅力↓', effects: { knowledge: 2, mood: 4, stress: -2, will: -1 }, result: '十分钟变成了半小时。动画片确实好看，等你想起作业，天已经擦黑，只好胡乱写完，第二天被老师圈出了一大片红圈。' }
    ]
  },
  {
    id: 'study_math_open', type: 'study', title: '数学开窍', icon: '💡', weight: 9, minGrade: 1, maxGrade: 6, auto: true,
    desc: '数学老师在黑板上写下一道题，你盯着那些数字，突然觉得它们像排队的小鸭子，一下子就看懂了。',
    effects: { knowledge: 7, intel: 1, mood: 3 },
    result: '你第一个举起了手。原来想通一道题的感觉，比夏天喝到第一口汽水还爽。'
  },
  {
    id: 'study_caught', type: 'study', title: '被老师批评', icon: '📕', weight: 8, minGrade: 1, maxGrade: 6, auto: true,
    desc: '作业本发下来，上面画着三个大大的红叉。老师把你叫到讲台边，声音不大，却让全班都安静了下来。',
    effects: { knowledge: 3, mood: -5, stress: 4, will: 1 },
    result: '你低着头回到座位，把红叉看了又看，心里暗暗发誓：下次一定要写对。'
  },
  {
    id: 'study_sports_math', type: 'study', title: '边跑边背口诀', icon: '🏃', weight: 7, minGrade: 1, maxGrade: 6, auto: true,
    desc: '体育课跑圈，你一边跑一边数着步子，不知不觉把早上学的乘法口诀背了一遍。',
    effects: { knowledge: 3, body: 1, mood: 2, stress: -1 },
    result: '跑到终点时，你气喘吁吁，却觉得脑子格外清醒。'
  },
  {
    id: 'study_praise', type: 'study', title: '被老师表扬', icon: '🌟', weight: 8, minGrade: 1, maxGrade: 6, auto: true,
    when: (s) => s.stats.knowledge >= 25,
    desc: '早读时，老师拿起你的作文本，在班上念了其中一段。念完，她笑着说：“这段话写得真有画面感。”',
    effects: { knowledge: 5, charm: 1, mood: 5, stress: -1, will: 1 },
    result: '同学们纷纷回头看你。你假装镇定地翻着书，耳朵尖却悄悄红了。'
  },
  {
    id: 'study_group', type: 'study', title: '小组手抄报', icon: '🎨', weight: 9, minGrade: 2, maxGrade: 6,
    desc: '老师布置了小组作业，要一起完成一张手抄报。组里有人想画画，有人想写字，还有人只想玩。',
    choices: [
      { text: '主动扛起最麻烦的排版和写字', hint: '学业↑↑ 智力↑ 毅力↑ 心情↓ 压力↑', effects: { knowledge: 7, intel: 1, will: 1, mood: -2, stress: 3 }, foreshadow: 'art_show', result: '你画格子、抄标题、调整布局，忙得满头大汗。手抄报交上去，老师把它贴在了教室后墙最中间。' },
      { text: '张罗分工，把大家哄着一起干', hint: '学业↑↑ 情商↑↑ 魅力↑ 压力↑', effects: { knowledge: 5, eq: 2, charm: 1, stress: 1 }, result: '你把任务一项项分好，连最想玩的同学也领到了涂色的活儿。大家边做边聊，居然提前完成了。只是协调这一圈人，比你自己画还费神。' },
      { text: '随便画两笔，把活儿推给组里最勤快的人', hint: '学业↑ 心情↑ 压力↓ 魅力↓', effects: { knowledge: 2, mood: 2, stress: -2, charm: -1 }, result: '你早早交了差，溜到走廊上晒太阳。手抄报最后得了奖，署名里也有你，可组员看你的眼神都有点微妙。' }
    ]
  },
  {
    id: 'study_comic', type: 'study', title: '课桌里的漫画', icon: '📖', weight: 8, minGrade: 3, maxGrade: 6,
    desc: '你在课桌肚里藏了一本漫画，正看到最精彩的地方，教室里忽然安静下来——班主任从前门走了进来。',
    choices: [
      { text: '赶紧把书塞回去，装作在看书', hint: '学业↑ 心情↓ 压力↑', effects: { knowledge: 5, mood: -2, stress: 2 }, result: '你以生平最快的速度把漫画塞进课本底下，心跳得像打鼓。班主任在过道里走了一圈，停了两秒，又走开了。' },
      { text: '主动把书交给老师，约好下课再看', hint: '学业↑ 魅力↑↑ 毅力↑ 心情↓', effects: { knowledge: 3, charm: 2, will: 1, mood: -1 }, result: '班主任愣了一下，随即笑了：“说话算话。”她把书放进了讲台抽屉。漫画没看成，但你发现自己居然能安心听完一整节课，心里挺踏实。' },
      { text: '硬着头皮继续看，赌她看不见', hint: '赌一把：没被发现就偷着乐；被抓就请家长', gamble: { stat: null, base: 0.4, success: { effects: { knowledge: 4, mood: 4, stress: 1 }, result: '班主任的皮鞋声从你身边经过，停也没停。你屏住呼吸，直到她走出后门，才把憋着的那口气吐出来——这一页漫画，看得比什么都刺激。' }, fail: { effects: { knowledge: 2, mood: -4, stress: 4, familyRel: -3 }, result: '班主任走到你身边，轻轻抽走了漫画。放学后你被留下来谈话，还请了家长。回到家，那本漫画被锁进了柜子。' } } }
    ]
  },
  {
    id: 'study_exam_near', type: 'study', title: '期末倒计时', icon: '⏰', weight: 9, minGrade: 1, maxGrade: 6,
    when: (s) => s.week >= 8,
    desc: '黑板右上角写上了期末倒计时。教室里飘着橡皮屑和风油精的味道，连平时最闹腾的同学都安静了几分。',
    choices: [
      { text: '制定复习计划，每天多学半小时', hint: '学业↑↑↑ 智力↑ 毅力↑ 心情↓ 压力↑↑', effects: { knowledge: 9, intel: 1, will: 1, mood: -4, stress: 4 }, result: '你把错题、生字和公式列成清单，一项项打勾。虽然每天都学得头昏脑涨，但心里越来越有底。' },
      { text: '跟着老师的节奏，稳稳复习', hint: '学业↑↑ 心情↑ 压力↑', effects: { knowledge: 6, mood: 1, stress: 1 }, result: '老师讲什么你就复习什么，不贪多也不偷懒。合上书本时，你觉得该会的基本都会了，还顺手看了一会儿课外书。' },
      { text: '临时抱佛脚，熬夜突击', hint: '看毅力：成了学业↑↑↑ ｜ 垮了学业↓ 心情↓↓ 压力↑↑', gamble: { stat: 'will', base: 0.45, span: 0.018, success: { effects: { knowledge: 11, intel: 1, mood: -3, stress: 5 }, result: '台灯亮到半夜，你把整本书的重点硬生生背进了脑子。第二天走进考场时眼圈发黑，可卷子上的题居然大多都眼熟。' }, fail: { effects: { knowledge: 3, mood: -5, stress: 6 }, result: '你顶着两个黑眼圈走进考场，脑子里像塞了一团浆糊，昨晚背的内容全搅在了一起。交卷时，你连自己写了什么都记不清。' } } }
    ]
  },
  {
    id: 'study_stage_read', type: 'study', title: '上台朗读', icon: '🎤', weight: 8, minGrade: 1, maxGrade: 6,
    desc: '语文课要轮流上台朗读课文。轮到你了，台下几十双眼睛齐刷刷看过来，你的手心开始冒汗。',
    choices: [
      { text: '深吸一口气，大声读完', hint: '成了：学业↑ 魅力↑↑ 心情↑ ｜ 砸了：学业↑ 心情↓ 压力↑', gamble: { stat: 'charm', base: 0.55, span: 0.015, success: { effects: { knowledge: 7, charm: 2, mood: 3, stress: 1 }, foreshadow: 'broadcast', result: '你的声音从发抖到平稳，越读越顺。读到最后一段，教室里安静极了，然后老师带头鼓起了掌。' }, fail: { effects: { knowledge: 4, mood: -2, stress: 3, charm: -1 }, result: '读到一半你念错了一个字，台下有人笑出了声。你涨红了脸，磕磕绊绊念完，逃一样地跑回了座位。' } } },
      { text: '先讲个小笑话暖场，再开始读', hint: '学业↑ 魅力↑ 情商↑ 心情↑ 压力↑', effects: { knowledge: 5, charm: 1, eq: 1, mood: 2, stress: 1 }, result: '笑话有点冷，但全班还是笑了。气氛一松，你顺势读了下去，居然意外地流利。' },
      { text: '捂着肚子：“老师，我有点不舒服……”', hint: '学业↑ 心情↑ 压力↓ 魅力↓', effects: { knowledge: 2, mood: 1, stress: -2, charm: -1 }, result: '老师让你趴在桌上休息。你逃过了上台，可听着别人一个个朗读完，心里有点不是滋味。下课后，同桌问你：“你脸怎么不白了？”' }
    ]
  },
  {
    id: 'study_missing_hw', type: 'study', title: '作业忘写了', icon: '😰', weight: 7, minGrade: 1, maxGrade: 6,
    desc: '早上到教室才想起来，昨晚光顾着看动画片，数学作业一个字都没动。课代表已经开始收作业了。',
    choices: [
      { text: '主动向老师坦白，中午留下来补', hint: '学业↑ 毅力↑ 心情↓ 压力↑', effects: { knowledge: 5, will: 1, mood: -2, stress: 2 }, result: '老师看了你一眼，点了点头：“中午到我办公室来写。”午休时间你一笔一画补完了作业，老师还顺便给你讲了两道错题。' },
      { text: '借同桌的抄一抄，先混过去', hint: '学业↑ 情商↑ 心情↑ 压力↓ 毅力↓', effects: { knowledge: 2, eq: 1, mood: 1, stress: -1, will: -1 }, result: '你手忙脚乱地抄完，字迹潦草得像地震现场。老师扫了一眼，没说什么，你却一整天都心虚。' },
      { text: '硬着头皮说“忘带了”，赌老师不追究', hint: '赌一把：蒙过去就省心；被拆穿就请家长', gamble: { stat: 'charm', base: 0.35, span: 0.02, success: { effects: { knowledge: 2, mood: 1, stress: -2 }, result: '老师看了你两秒，挥挥手让你坐下：“明天带来。”你长出一口气，心想回家一定补上——当然，你心里最清楚这承诺有多不牢靠。' }, fail: { effects: { knowledge: 1, mood: -4, stress: 4, familyRel: -3 }, result: '老师当场给家长打了电话。晚上回家，你收获了一顿结结实实的批评，还有一句“明天把作业补两遍”。' } } }
    ]
  },
  {
    id: 'study_quiet_class', type: 'study', title: '下雨的自习课', icon: '🌧️', weight: 8, minGrade: 2, maxGrade: 6, auto: true,
    desc: '自习课上，窗外下起了雨，雨点敲在玻璃上，像有人在轻轻打拍子。教室里只剩下翻书和写字的沙沙声。',
    effects: { knowledge: 5, intel: 1, mood: 2, stress: -2, will: 1 },
    result: '你难得安安静静地坐了一整节课，把落下的知识点一点点补了回来。'
  },
  {
    id: 'study_note', type: 'study', title: '同桌的纸条', icon: '💌', weight: 7, minGrade: 2, maxGrade: 6,
    desc: '上课时，同桌悄悄推过来一张纸条：“放学去不去小卖部？我请客。”',
    choices: [
      { text: '回一句“下课再说”，继续听课', hint: '学业↑↑ 毅力↑ 心情↓ 压力↑', effects: { knowledge: 6, will: 1, mood: -1, stress: 1 }, result: '你把纸条压在铅笔盒下面，强迫自己看向黑板。下课铃一响，同桌又凑了过来：“所以，去不去？”你憋了半节课的那口气，才终于松开。' },
      { text: '回一句“去！我要吃辣条”', hint: '学业↑ 情商↑ 心情↑↑ 压力↓ 毅力↓', effects: { knowledge: 3, eq: 1, mood: 4, stress: -1, will: -1 }, result: '你们俩用纸条聊了一整节课，从辣条聊到新出的动画片。老师讲的知识点，你一个都没听进去——但放学那包辣条，确实很香。' },
      { text: '认认真真写完回信，约好下课见', hint: '学业↑ 情商↑ 心情↑ 压力↑', effects: { knowledge: 5, eq: 1, mood: 1, stress: 1 }, result: '你一边听讲一边分神写回信，两头都没落下，也两头都费劲。下课铃响，你把折好的回信递过去，同桌看完笑得直拍桌子。' }
    ]
  },
  {
    id: 'study_contest', type: 'study', title: '计算比赛', icon: '🏅', weight: 8, minGrade: 3, maxGrade: 6,
    when: (s) => s.stats.knowledge >= 45 || s.stats.intel >= 58,
    desc: '数学老师把你叫到走廊上：“学校要办计算比赛，每个班选三个人，你想不想试试？”',
    choices: [
      { text: '报名！每天留下来加练半小时', hint: '学业↑↑ 智力↑ 毅力↑↑ 心情↓ 压力↑↑', effects: { knowledge: 8, intel: 1, will: 2, mood: -3, stress: 4 }, result: '你每天放学留下来刷题，草稿纸用掉了一沓。比赛那天你拿了三等奖，奖品是一支印着校徽的钢笔。' },
      { text: '报名，但只靠临场发挥', hint: '看智力：成了学业↑↑ 魅力↑↑ 心情↑ ｜ 败了学业↓ 心情↓ 压力↑', gamble: { stat: 'intel', base: 0.5, span: 0.016, success: { effects: { knowledge: 8, intel: 1, charm: 2, mood: 3, stress: 2 }, result: '你空着手进了考场，却一路算得飞快，居然拿了二等奖！同学们围着你问“你怎么练的”，你笑着说：“多亏平时看了不少闲书。”' }, fail: { effects: { knowledge: 2, mood: -3, stress: 3, charm: -1 }, result: '卷子发下来，密密麻麻的数字看得你眼晕，交卷时还有一半空着。老师没说什么，只是下次选人时，目光在你身上停了一下就移开了。' } } },
      { text: '摇摇头：“我怕给班里丢脸。”', hint: '学业↑ 心情↑ 压力↓ 魅力↓', effects: { knowledge: 2, mood: 1, stress: -2, charm: -1 }, result: '老师没有勉强你，只是拍了拍你的肩：“那下次准备好再来。”你看着报名表上的三个名字，心里有点不是滋味，却也暗自庆幸躲过一劫。' }
    ]
  }
];

const FRIEND_EVENTS = [
  {
    id: 'friend_play', type: 'friend', title: '课间疯玩', icon: '🤸', weight: 9, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    desc: '下课铃一响，{friend}就像一颗小炮弹一样冲到你桌边：“走啊！去操场占秋千！”',
    effects: { friendRel: 5, mood: 4, body: 1, stress: -1 },
    result: '你们在操场上疯跑了一整节下课，直到上课铃响才气喘吁吁地冲回教室。{friend}偷偷塞给你一颗水果糖。'
  },
  {
    id: 'friend_secret', type: 'friend', title: '交换秘密', icon: '🤫', weight: 8, minGrade: 1, maxGrade: 6, valence: 0,
    when: (s, c) => c.friend.relation >= 45,
    desc: '{friend}凑到你耳边，神秘兮兮地说：“我告诉你一个秘密，你千万不能告诉别人……”',
    choices: [
      { text: '认真听完，并保证守口如瓶', hint: '好感↑↑ 情商↑ 心情↑ 压力↑', effects: { friendRel: 7, eq: 1, mood: 2, stress: 1 }, foreshadow: 'secret_kept', result: '你郑重地点了点头。{friend}松了口气，看你的眼神都变得更信任了。只是替人守着秘密，心里总像揣了只小兔子。' },
      { text: '说：“那你先听我的秘密。”', hint: '好感↑ 心情↑↑ 压力↓', effects: { friendRel: 4, mood: 3, stress: -2 }, result: '你们交换了各自的小秘密，像两个守着宝藏的小海盗，还拉了勾。把自己的心事说出口，你反倒觉得轻松了不少。' },
      { text: '转头把这个秘密当笑话讲给别人听', hint: '好感↓↓ 情商↑ 魅力↑ 心情↑ 压力↓', effects: { friendRel: -9, eq: 1, charm: 1, mood: 3, stress: -1 }, result: '秘密像长了翅膀一样传遍了全班，围着你听的人笑成一团，你也跟着笑。只有{friend}红着眼睛看了你一眼，一个字都没说。' }
    ]
  },
  {
    id: 'friend_homework', type: 'friend', title: '作业救急', icon: '📝', weight: 8, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '放学前，{friend}苦着脸把作业本推到你面前：“这道题我盯了十分钟，一个字都写不出来。救救我！”',
    choices: [
      { text: '耐着性子，一步一步讲给TA听', hint: '好感↑↑ 学业↑ 毅力↑ 心情↓ 压力↑', effects: { friendRel: 5, knowledge: 3, will: 1, mood: -1, stress: 1 }, foreshadow: 'friend_favor', result: '你讲得口干舌燥，{friend}终于一拍脑门：“懂了！”看着TA的作业本写满算式，你居然也有点成就感，就是放学晚了半小时。' },
      { text: '把本子一推：“拿去抄吧。”', hint: '好感↑↑ 心情↑ 压力↓ 毅力↓', effects: { friendRel: 4, mood: 2, stress: -2, will: -1 }, result: '{friend}千恩万谢地抄了起来。你收拾书包时总觉得哪里不太对，但看TA如释重负的样子，也没再多想。' },
      { text: '“我也不会，走，一起去问老师！”', hint: '学业↑ 好感↑ 情商↑ 压力↑', effects: { friendRel: 3, knowledge: 4, eq: 1, stress: 1 }, result: '你们俩抱着作业本堵在办公室门口，老师哭笑不得地讲了两遍。回教室的路上，{friend}说：“以后不会的题，咱俩都来问！”' }
    ]
  },
  {
    id: 'friend_newtoy', type: 'friend', title: '新玩具', icon: '🤖', weight: 7, minGrade: 1, maxGrade: 4, valence: 0,
    desc: '{friend}带了一个新买的变形玩具来学校，课间故意在你面前晃来晃去：“想玩吗？叫哥就给你玩。”',
    choices: [
      { text: '配合地喊了一声，开心地玩起来', hint: '好感↑ 心情↑↑ 压力↓ 毅力↓', effects: { friendRel: 4, mood: 4, stress: -1, will: -1 }, result: '你一点也没吃亏地喊了一声，接过玩具玩得不亦乐乎。{friend}在旁边急得直跺脚：“轻点轻点！”就是旁边同学看你的眼神有点想笑。' },
      { text: '假装不稀罕，回座位看自己的书', hint: '好感↓ 学业↑ 毅力↑ 心情↓', effects: { friendRel: -2, knowledge: 2, will: 1, mood: -1 }, result: '你头也不回地走了。{friend}在后面“切”了一声，把玩具收回了书包。那节课你把生字表的字全写会了，只是下课没人来找你说话。' },
      { text: '提议：“换着玩，我明天带我的。”', hint: '好感↑ 情商↑ 魅力↑ 心情↑ 压力↑', effects: { friendRel: 5, eq: 1, charm: 1, mood: 2, stress: 1 }, result: '第二天你真的带来了自己的宝贝，却一晚上都在担心它被玩坏。你们蹲在走廊上交换玩具，约定以后每周都换一次。' }
    ]
  },
  {
    id: 'friend_argument', type: 'friend', title: '闹别扭', icon: '⛈️', weight: 9, minGrade: 1, maxGrade: 6, valence: 0,
    when: (s, c) => c.friend.relation >= 35,
    desc: '不知道是谁先起的头，你和{friend}为了一件小事争得面红耳赤——好像是谁先说了句“你根本不懂”。空气一下子冷了下来。',
    choices: [
      { text: '先递个台阶：“刚才是我语气不好。”', hint: '好感↑↑ 毅力↑ 心情↓ 压力↓', effects: { friendRel: 6, will: 1, mood: -1, stress: -1 }, result: '你挠了挠头，先开了口。{friend}愣了一下，也小声说：“我也有不对。”你们又凑到一起看起了同一本漫画，只是拉下脸的那几秒，确实有点憋屈。' },
      { text: '冷战到底，谁先说话谁是狗', hint: '好感↓↓ 毅力↑↑ 心情↓ 压力↑', effects: { friendRel: -8, will: 2, mood: -2, stress: 2 }, result: '你们一整天都没再理对方。上课时你偷偷瞟了{friend}好几眼，发现TA也在瞟你，然后又同时别过了头。你咬着牙没先开口，心里却一点也不痛快。' },
      { text: '转身找别的同学玩，故意让TA看见', hint: '好感↓ 情商↑ 魅力↑ 心情↑', effects: { friendRel: -4, eq: 1, charm: 1, mood: 2 }, result: '你很快和后排的同学笑成一团，余光却一直往{friend}那边瞟。TA假装写作业，笔尖把本子戳出了一个小坑。' }
    ]
  },
  {
    id: 'friend_clash', type: 'friend', title: '不在一个频道', icon: '📻', weight: 10, minGrade: 1, maxGrade: 6, valence: -1, auto: true,
    when: (s, c) => c.friend.compat < 50,
    desc: '你兴冲冲地想跟{friend}分享刚想到的点子，{friend}却皱起眉头泼了一盆冷水：“无聊，我才不玩这个。”你们俩又一次不在一个频道上。',
    effects: { friendRel: -8, mood: -4, stress: 2 },
    result: '气氛尴尬得像没拧紧的瓶盖。你忽然觉得，有些人可能真的天生玩不到一块儿去。'
  },
  {
    id: 'friend_tease', type: 'friend', title: '被起外号', icon: '😖', weight: 8, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '课间，{friend}突然给你起了个外号，还带着周围几个同学一起喊。你听着心里很不是滋味。',
    choices: [
      { text: '认真告诉TA：“我不喜欢这个外号。”', hint: '好感↓ 毅力↑ 魅力↑ 心情↓ 压力↑', effects: { friendRel: -2, will: 1, charm: 1, mood: -1, stress: 1 }, result: '你的语气很平静，却很坚定。{friend}怔了怔，挠挠头：“行吧，不叫了。”旁边的同学也渐渐散了，只是气氛一时有点僵。' },
      { text: '假装无所谓，跟着一起笑', hint: '好感↑ 情商↑ 心情↓ 压力↑', effects: { friendRel: 2, eq: 1, mood: -2, stress: 2 }, result: '你笑得比谁都大声，可放学路上，那个外号还在你脑子里转来转去。你学会了看场合挤出笑脸，只是心里有点累。' },
      { text: '也给TA起一个更难听的外号', hint: '好感↓↓ 魅力↓ 心情↑ 压力↑', effects: { friendRel: -6, charm: -1, mood: 2, stress: 1 }, result: '你们互相喊了一下午外号，喊得脸颊发烫、口干舌燥，倒也算痛快。可梁子，就这么结下了。' }
    ]
  },
  {
    id: 'friend_gossip', type: 'friend', title: '背后的坏话', icon: '🗯️', weight: 7, minGrade: 2, maxGrade: 6, valence: -1, auto: true,
    when: (s, c) => c.friend.relation < 55 || c.friend.compat < 55,
    desc: '你无意间听到{friend}在别人面前说你“小气又爱打小报告”。那些话像小石子一样，一颗颗砸在你心上。',
    effects: { friendRel: -9, mood: -5, stress: 3 },
    result: '你没有冲出去质问，只是默默记住了这件事。接下来的几天，你都没再主动找{friend}说话。'
  },
  {
    id: 'friend_basketball', type: 'friend', title: '球场分队', icon: '🏀', weight: 8, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '体育课自由活动，{friend}抱着篮球冲你喊：“快来！我们队还差一个人！”',
    choices: [
      { text: '上场拼一把，把球传给TA', hint: '好感↑ 体质↑↑ 心情↑ 压力↑', effects: { friendRel: 5, body: 2, mood: 3, stress: 1 }, result: '你接到了{friend}的回传，三步上篮——球在篮筐上转了两圈，居然进了！你们俩击掌击得手心发麻，就是跑得腿都软了。' },
      { text: '坐在树荫下帮TA看衣服，把加油声喊到最大', hint: '好感↑ 魅力↑ 压力↓', effects: { friendRel: 2, charm: 1, stress: -2 }, result: '你坐在树荫底下，看{friend}在场上跑来跑去，每次TA进球你都跳起来喊得最响。{friend}下场时，把外套甩给你：“还是你够意思。”' },
      { text: '嫌太热，拉TA去小卖部', hint: '好感↑ 心情↑↑ 压力↓', effects: { friendRel: 3, mood: 4, stress: -2 }, result: '{friend}犹豫了两秒，果断扔下球跟你走了。毕竟，比起输赢，还是冰棍更重要。只是体育老师远远地瞪了你们一眼。' }
    ]
  },
  {
    id: 'friend_birthday', type: 'friend', title: '生日请柬', icon: '🎂', weight: 7, minGrade: 1, maxGrade: 6, valence: 0,
    when: (s, c) => c.friend.relation >= 50,
    desc: '下周是{friend}的生日，TA悄悄给你递了一张手写请柬，上面画着一个歪歪扭扭的蛋糕。',
    choices: [
      { text: '精心准备一份手工礼物', hint: '好感↑↑ 情商↑ 毅力↑ 心情↑ 压力↑', effects: { friendRel: 8, eq: 1, will: 1, mood: 2, stress: 2 }, result: '你用攒下来的彩纸折了一整罐幸运星，熬了两个晚上。{friend}拆开时眼睛亮亮的，把它摆在了书桌最显眼的位置。' },
      { text: '花零花钱买一大包零食凑数', hint: '好感↑↑ 心情↑ 毅力↓', effects: { friendRel: 5, mood: 3, will: -1 }, result: '你拎着一大包辣条出现在门口，{friend}哈哈大笑，说这是今天最实在的礼物。只是这个月的零花钱，就这么见底了。' },
      { text: '亲手画一张夸张的贺卡，当着全班送出去', hint: '看情商：成好感↑↑↑ 魅力↑↑ ｜ 砸了丢人又伤感情', gamble: { stat: 'eq', base: 0.55, span: 0.015, success: { effects: { friendRel: 9, charm: 2, mood: 3, stress: 1 }, result: '贺卡上画着{friend}的夸张大头像，还配了一首打油诗。全班传着看，笑成一片，{friend}笑得最大声，把它举过头顶：“这是我收过最好的礼物！”' }, fail: { effects: { friendRel: -1, charm: -1, mood: -3, stress: 2 }, result: '你兴冲冲地把贺卡举到讲台上，全班却安静了两秒——画得太丑，诗也念得结结巴巴。{friend}尴尬地笑了笑，把贺卡悄悄塞进了抽屉最底下。' } } }
    ]
  },
  {
    id: 'friend_whisper', type: 'friend', title: '被误会告密', icon: '🫢', weight: 6, minGrade: 2, maxGrade: 6, valence: -1, auto: true,
    when: (s, c) => c.friend.relation < 60,
    desc: '班里有人上课说话被老师点名，不知怎么的，大家都觉得是你告的密。{friend}看你的眼神也变了，冷冷地丢下一句：“真没想到你是这种人。”',
    effects: { friendRel: -7, mood: -5, stress: 3 },
    result: '你张了张嘴，却不知道该怎么解释。被冤枉的滋味，比考砸了还难受。'
  },
  {
    id: 'friend_study_together', type: 'friend', title: '一起写作业', icon: '📚', weight: 8, minGrade: 1, maxGrade: 6, valence: 0,
    when: (s, c) => c.friend.relation >= 40,
    desc: '{friend}约你周末一起去写作业：“两个人写比较有动力，写完还能一起玩。”',
    choices: [
      { text: '认认真真写完，再痛痛快快玩', hint: '好感↑ 学业↑ 毅力↑ 心情↑ 压力↑', effects: { friendRel: 4, knowledge: 4, will: 1, mood: 1, stress: 2 }, result: '你们互相监督，居然真的在午饭前写完了所有作业。剩下的时间，玩得比平时还痛快——就是写作业时较着劲，比一个人写还累。' },
      { text: '写两笔就聊起了动画片', hint: '好感↑ 心情↑↑ 压力↓ 毅力↓ 学业↑', effects: { friendRel: 5, mood: 5, stress: -2, knowledge: 1, will: -1 }, result: '作业本摊了一下午，只写了三行。但你们聊动画片聊得前仰后合，{friend}说下次还要约。回家路上，你才想起作业还剩一大半。' },
      { text: '推掉约会，自己在家学', hint: '好感↓ 学业↑ 智力↑ 心情↓ 压力↑', effects: { friendRel: -3, knowledge: 6, intel: 1, mood: -1, stress: 1 }, result: '你一个人把作业写得工工整整，还多做了两页练习册。只是第二天{friend}提起周末的动画片时，你一句也接不上。' }
    ]
  },
  {
    id: 'friend_bully', type: 'friend', title: '漫画书风波', icon: '📕', weight: 6, minGrade: 3, maxGrade: 6, valence: 0,
    when: (s, c) => c.friend.relation >= 55,
    desc: '放学路上，两个高年级学生拦住了你们，非要“借”{friend}新买的漫画书。{friend}攥着书角，求助地看向你。',
    choices: [
      { text: '挡在TA前面，扯着嗓子喊老师', hint: '好感↑↑↑ 毅力↑↑ 魅力↑ 心情↓ 压力↑', effects: { friendRel: 9, will: 2, charm: 1, mood: -1, stress: 3 }, result: '你扯着嗓子喊了一声“老师来了”，那两个人骂骂咧咧地走了。{friend}抱着漫画书，半天才憋出一句：“你真够意思。”你的腿其实一直在抖。' },
      { text: '拉起TA撒腿就跑', hint: '好感↑ 体质↑ 心情↑ 压力↑', effects: { friendRel: 4, body: 1, mood: 2, stress: 1 }, result: '你们俩像两只受惊的兔子一样狂奔了两条街，停下来时扶着膝盖直喘气，然后莫名其妙地笑作一团。' },
      { text: '装作没看见，自己先走', hint: '好感↓↓ 心情↓ 压力↓', effects: { friendRel: -8, mood: -2, stress: -2 }, result: '你低着头快步走开，躲过了一场麻烦，心却怦怦直跳。第二天，{friend}的座位空了一整天。' }
    ]
  },
  {
    id: 'friend_joke', type: 'friend', title: '玩笑开过头', icon: '😆', weight: 7, minGrade: 1, maxGrade: 6, valence: 0,
    desc: '{friend}在班上绘声绘色地讲你上周摔倒的糗事，还模仿了你当时的样子，全班哄堂大笑。',
    choices: [
      { text: '等TA讲完，笑着补一句自嘲', hint: '好感↑ 魅力↑↑ 心情↑ 压力↑', effects: { friendRel: 4, charm: 2, mood: 1, stress: 1 }, result: '你接过话头，把自己摔跤的姿势形容得更夸张。全班笑得更厉害了，但这一次，笑点里有你的一半。只有你自己知道，硬挤出笑容有多费劲。' },
      { text: '当场翻脸：“你有完没完？”', hint: '好感↓ 毅力↑ 心情↑ 压力↓', effects: { friendRel: -5, will: 1, mood: 1, stress: -1 }, result: '教室一下子安静了。{friend}讪讪地闭了嘴，一整天都没再跟你说话。你出了口气，却也觉得教室里的人看你的眼神有点怪。' },
      { text: '把TA的课本藏起来报复', hint: '好感↓↓ 魅力↓ 心情↑ 压力↑', effects: { friendRel: -7, charm: -1, mood: 3, stress: 1 }, result: '{friend}找了半节课的课本，急得满头大汗，你在底下偷偷乐。最后TA在你的抽屉里发现了它，看着你的眼神里全是失望。' }
    ]
  },
  {
    id: 'friend_gift', type: 'friend', title: '掰一半的饼干', icon: '🍪', weight: 8, minGrade: 1, maxGrade: 6, valence: 1, auto: true,
    desc: '午休时，{friend}偷偷从书包里掏出一包饼干，掰成两半，把大的那一半递给了你。',
    effects: { friendRel: 4, mood: 3, stress: -1 },
    result: '饼干有点碎了，但很甜。你们趴在课桌上，一边掉渣一边小声聊天，直到值日生来催。'
  },
  {
    id: 'friend_skip_class', type: 'friend', title: '翻墙买冰棍', icon: '🧊', weight: 6, minGrade: 3, maxGrade: 6, valence: 0,
    desc: '{friend}神秘兮兮地拉你到楼梯口：“下节课太无聊了，我们翻墙出去买冰棍吧？就一次，不会被发现的。”',
    choices: [
      { text: '坚决摇头：“要去你自己去。”', hint: '好感↓ 毅力↑↑ 心情↓', effects: { friendRel: -2, will: 2, mood: -1 }, result: '{friend}撇撇嘴，自己溜了。上课铃响前，TA灰头土脸地溜回座位——冰棍没买成，还在校门口撞见了教导主任。你暗自庆幸，也有点替他捏把汗。' },
      { text: '心一横，跟着翻墙出去', hint: '看体质：没被发现就爽翻；被抓就请家长', gamble: { stat: 'body', base: 0.45, span: 0.015, success: { effects: { friendRel: 6, mood: 5, body: 2, stress: -1 }, result: '你俩翻墙的动作比体育课还利落，来回只用了十分钟，冰棍含在嘴里刚好打铃。这大概是本学期最刺激的一节课间。' }, fail: { effects: { friendRel: 2, mood: -3, stress: 4, familyRel: -3 }, result: '你脚下一滑卡在墙头上，被保安逮了个正着。班主任的电话，比你到家还快。“共患难”的{friend}倒是讲义气，陪你一起在办公室站了半节课。' } } },
      { text: '劝TA别去，下课一起去小卖部', hint: '好感↑ 情商↑ 魅力↑ 心情↑', effects: { friendRel: 3, eq: 1, charm: 1, mood: 1 }, result: '你连拉带拽把TA劝了回来，下课一起去小卖部买了根棒棒糖。{friend}说：“行吧，听你的。”' }
    ]
  }
];
