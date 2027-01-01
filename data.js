/* ==========================================================================
   人生模拟器 · 数据：出身、性格、天赋、朋友原型、场所
   ========================================================================== */

const ACTION_META = {
  study:  { label: '学习', icon: '📚', color: '#4f7fa3', soft: '#e3eff6', cost: 3 },
  friend: { label: '朋友', icon: '🤝', color: '#df6a4c', soft: '#fbe7df', cost: 2 },
  family: { label: '家人', icon: '🏠', color: '#5c886c', soft: '#e3efe2', cost: 2 },
  place:  { label: '场所', icon: '🗺️', color: '#c28727', soft: '#f9ecd0', cost: null },
  hobby:  { label: '爱好', icon: '🎨', color: '#b06a8a', soft: '#f6e6ee', cost: 2 },
  shop:   { label: '零花钱', icon: '🪙', color: '#c28727', soft: '#f9ecd0', cost: 0 },
  sudden: { label: '突发事件', icon: '⚡', color: '#c25e33', soft: '#fbe6d8', cost: 0 },
  gift:   { label: '礼物', icon: '🎁', color: '#b0567a', soft: '#f7e3ec', cost: 0 },
  echo:   { label: '回响', icon: '🔖', color: '#7a5a7d', soft: '#efe6f0', cost: 0 },
  dilemma:{ label: '两难', icon: '⚖️', color: '#8a5a1c', soft: '#f9ecd0', cost: 0 },
  milestone: { label: '里程碑', icon: '🎒', color: '#4b4339', soft: '#efe6d5', cost: 0 }
};

const GRADE_NAMES = ['', '一年级', '二年级', '三年级', '四年级', '五年级', '六年级'];
const WEEKS_PER_GRADE = 10;
const CLASS_SIZE = 48;
const SAVE_KEY = 'life-sim-demo-save-v1';

/* 页面显示的版本号（开始页底栏 / 游戏页页脚 / 毕业页都会显示）。
   发版规则：每次改动游戏文件，这里与 sw.js 的 CACHE_VERSION 一起递增，日期改成当天。 */
const APP_VERSION = 'v13';
const APP_BUILD = '2027-01-01';

const NAMES = ['小满', '念念', '一诺', '安安', '小宇', '朵朵', '阿哲', '果果', '可可', '小北', '糖糖', '阳阳', '米粒', '团子', '阿禾', '小野', '乐乐', '辰辰', '桃子', '小鹿', '阿饼', '啾啾', '木木', '星星'];
const AVATARS = ['🐣', '🐰', '🐻', '🐯', '🦊', '🐼', '🐨', '🐸', '🐹', '🐧', '🦁', '🐮'];
const AVATAR_COLORS = ['#fbe9c9', '#f8e3dc', '#e2eef5', '#e4f0e2', '#efe6f2', '#f9ecd9'];

/* ---------- 8 种家庭背景 ---------- */
const FAMILIES = [
  {
    id: 'scholar', name: '高知书香家庭', icon: '📚', soft: '#e9e1f3', weight: 7, parentStyle: 'gentle',
    economy: 4, harmony: 78, expectation: 86, studyBonus: 1.12, singleParent: false, remote: false,
    desc: '爸妈都在大学里教书，家里最多的东西是书和草稿纸。晚饭桌上的话题，常常从唐诗一路聊到恐龙。',
    parentDesc: '爸爸：大学讲师 · 妈妈：中学语文老师',
    homeNote: '家里书比玩具多，爸妈聊着聊着就会聊到你的成绩。',
    mods: { intel: 9, body: -3, eq: 1, charm: 0, will: 4, mood: 0, stress: 8, familyRel: 2 }
  },
  {
    id: 'city', name: '城市双职工家庭', icon: '🏢', soft: '#e1edf4', weight: 14, parentStyle: 'gentle',
    economy: 3, harmony: 72, expectation: 68, studyBonus: 1.04, singleParent: false, remote: false,
    desc: '爸妈都是普通上班族，日子按部就班。周末偶尔去一趟公园，就是你最期待的大事。',
    parentDesc: '爸爸：公司职员 · 妈妈：会计',
    homeNote: '爸妈下班不算早，但周末总会尽量空出一天陪你。',
    mods: { intel: 3, body: 2, eq: 3, charm: 2, will: 2, mood: 4, stress: 2, familyRel: 4 }
  },
  {
    id: 'shop', name: '小城个体户家庭', icon: '🏪', soft: '#fbe7cd', weight: 12, parentStyle: 'relaxed',
    economy: 3, harmony: 68, expectation: 58, studyBonus: 1.0, singleParent: false, remote: false,
    desc: '爸妈经营着一家小卖部，你从小在柜台边长大，见谁都敢喊一声叔叔阿姨。',
    parentDesc: '爸爸：小卖部老板 · 妈妈：看店一把手',
    homeNote: '家里总有人进进出出，饭点永远不太准时，但很热闹。',
    mods: { intel: 1, body: 3, eq: 8, charm: 5, will: 2, mood: 6, stress: 0, familyRel: 0 }
  },
  {
    id: 'gov', name: '县城体制内家庭', icon: '🏛️', soft: '#e4efe2', weight: 10, parentStyle: 'strict',
    economy: 4, harmony: 74, expectation: 80, studyBonus: 1.05, singleParent: false, remote: false,
    desc: '爸妈都在单位上班，作息规律，饭桌上最常听见的一句话是“稳当点”。逢年过节，家里总有人来串门。',
    parentDesc: '爸爸：公务员 · 妈妈：事业单位职员',
    homeNote: '家里讲究规矩和体面，成绩单是亲戚聚会上的常见话题。',
    mods: { intel: 4, body: 1, eq: 4, charm: 3, will: 4, mood: 2, stress: 6, familyRel: 4 }
  },
  {
    id: 'factory', name: '工厂工人家庭', icon: '🔧', soft: '#e9e4dc', weight: 12, parentStyle: 'busy',
    economy: 2, harmony: 70, expectation: 66, studyBonus: 1.0, singleParent: false, remote: false,
    desc: '爸妈在厂里倒班，手上总有洗不掉的机油味。他们不怎么会讲大道理，却总把最好吃的留给你。',
    parentDesc: '爸爸：车间技工 · 妈妈：流水线工人',
    homeNote: '爸妈陪你的时间不算多，但每次发工资都会给你带点小零食。',
    mods: { intel: 0, body: 7, eq: 2, charm: 0, will: 7, mood: 0, stress: 6, familyRel: 4 }
  },
  {
    id: 'rural', name: '农村留守家庭', icon: '🌾', soft: '#e6efd9', weight: 10, parentStyle: 'relaxed',
    economy: 1, harmony: 62, expectation: 52, studyBonus: 0.96, singleParent: false, remote: true,
    desc: '爸妈常年在外打工，你跟着爷爷奶奶在村里长大。田埂、小河和晒谷场，就是你的游乐场。',
    parentDesc: '爸爸：外地务工 · 妈妈：外地务工 · 日常由爷爷奶奶照顾',
    homeNote: '爸妈只在电话里和过年时出现，爷爷奶奶很疼你，却不太管得了作业。',
    mods: { intel: 0, body: 10, eq: -2, charm: 0, will: 8, mood: -6, stress: 10, familyRel: -8 }
  },
  {
    id: 'single', name: '单亲家庭', icon: '🌙', soft: '#e8e6f2', weight: 8, parentStyle: 'busy',
    economy: 2, harmony: 50, expectation: 68, studyBonus: 1.0, singleParent: true, remote: false,
    desc: '你很早就学会看大人的脸色。家里有时很安静，安静得能听见钟表走路的声音。',
    parentDesc: '妈妈独自撑起这个家，工作很忙，很少有空坐下来听你说话',
    homeNote: '妈妈很爱你，只是常常累得顾不上说话。你习惯了自己照顾自己。',
    mods: { intel: 2, body: 1, eq: 7, charm: 0, will: 7, mood: -8, stress: 12, familyRel: -6 }
  },
  {
    id: 'rich', name: '经商富裕家庭', icon: '💼', soft: '#f8e6c8', weight: 8, parentStyle: 'busy',
    economy: 5, harmony: 60, expectation: 82, studyBonus: 1.1, singleParent: false, remote: false,
    desc: '家里生意做得不小，你从不缺新书包和进口零食。只是爸妈的饭局很多，陪你吃晚饭的次数，用一只手数得过来。',
    parentDesc: '爸爸：公司老板 · 妈妈：帮忙打理生意',
    homeNote: '你的书包和文具总是最新款，但餐桌常常只有你和保姆阿姨。',
    mods: { intel: 3, body: 1, eq: 1, charm: 8, will: 0, mood: 2, stress: 4, familyRel: -10 }
  }
];

/* ---------- 5 种性格底色 ---------- */
const PERSONALITIES = [
  { id: 'sunny', name: '阳光开朗', icon: '🌻', desc: '像个小太阳，情绪来得快去得也快，走到哪儿都容易交到朋友。', mods: { charm: 4, eq: 2, mood: 4 } },
  { id: 'quiet', name: '安静慢热', icon: '🌱', desc: '不爱抢话，喜欢自己琢磨；熟了以后话才会慢慢多起来。', mods: { intel: 4, eq: -1, mood: 0, will: 1 } },
  { id: 'driven', name: '要强较真', icon: '🎯', desc: '什么都想做到最好，输了会偷偷难过很久，但也最容易较着劲往前跑。', mods: { will: 5, intel: 2, mood: -3, stress: 4 } },
  { id: 'easygoing', name: '温柔随和', icon: '🍃', desc: '很少和人红脸，习惯先照顾别人的感受，是大家眼里“最好相处”的人。', mods: { eq: 5, charm: 2, will: -1, stress: -3 } },
  { id: 'quirky', name: '古灵精怪', icon: '🪁', desc: '脑回路清奇，鬼点子一箩筐，就是坐不住三分钟。', mods: { charm: 4, intel: 2, will: -2, mood: 3 } }
];

/* ---------- 6 种天赋 ---------- */
const TALENTS = [
  { id: 'memory', name: '过目不忘', icon: '🧠', capMods: { intel: 8 }, desc: '课本看两遍就能记住。学习类事件的学业收益 +20%；先天智力上限 +8。' },
  { id: 'energy', name: '精力旺盛', icon: '🔋', capMods: { body: 5 }, desc: '别人午睡你还能再玩两轮。每周体力上限 +1；先天体质上限 +5。' },
  { id: 'social', name: '自来熟', icon: '🫧', capMods: { charm: 8 }, desc: '三句话就能和陌生人玩到一起。朋友好感收益 +25%，相处更不容易闹僵；先天魅力上限 +8。' },
  { id: 'sport', name: '运动细胞', icon: '🤸', capMods: { body: 9 }, desc: '跑得快、跳得高、学动作也快。场所行动带来的体质 / 魅力收益 +30%；先天体质上限 +9。' },
  { id: 'brave', name: '大心脏', icon: '🫀', capMods: { body: 3 }, desc: '上台发言也不腿软。压力增长 -25%，期末考试发挥 +3 分；先天体质上限 +3。' },
  { id: 'lucky', name: '小锦鲤', icon: '🍀', capMods: { charm: 5 }, desc: '说不清为什么，好事总能轮到你。好事件更常出现，考试运气也站在你这边；先天魅力上限 +5。' }
];

/* ---------- 7 种小毛病 ---------- */
const QUIRKS = [
  { id: 'glass', name: '玻璃心', icon: '🥺', desc: '被说两句就会难过很久。所有负面事件带来的心情下降 +30%。' },
  { id: 'procrast', name: '拖延症', icon: '🛋️', desc: '“再玩五分钟”是你的口头禅。学习类事件的学业收益 -10%。' },
  { id: 'fidget', name: '坐不住', icon: '🌀', desc: '凳子像长了刺。每次学习事件都会额外增加 1 点压力。' },
  { id: 'shy', name: '社恐', icon: '🙈', desc: '见到生人就想躲到大人身后。新朋友初始好感偏低，朋友之间更容易闹别扭。' },
  { id: 'sensitive', name: '敏感', icon: '📡', desc: '大人一个眼神，你能脑补一整晚。家人负面事件带来的压力 +30%。' },
  { id: 'playful', name: '贪玩', icon: '🎈', desc: '一听到“出去玩”眼睛就发光。朋友 / 场所事件的心情收益 +20%，学习收益 -8%。' },
  { id: 'stubborn', name: '倔脾气', icon: '🦔', desc: '吃软不吃硬：和朋友闹矛盾时好感掉得更多（+20%），但抗压能力更强（压力增长 -10%）。' }
];

/* ---------- 8 种朋友性格原型 ---------- */
const FRIEND_ARCHETYPES = {
  sunny:    { id: 'sunny', name: '小太阳', talkBonus: 0.08, icon: '🌞', color: '#fbe6c8', desc: '自来熟，走到哪儿都能聊起来，课间永远第一个冲出去玩。', mods: { intel: 0, body: 2, eq: 8, charm: 10, will: 0 } },
  scholar:  { id: 'scholar', name: '小学霸', talkBonus: 0.02, icon: '📖', color: '#e2ecf5', desc: '安静认真，作业本永远整整齐齐，下课也在看书。', mods: { intel: 10, body: -2, eq: 0, charm: -2, will: 8 } },
  leader:   { id: 'leader', name: '孩子王', talkBonus: -0.02, icon: '👑', color: '#f7e2d6', desc: '主意多、好胜心强，玩游戏一定要当队长。', mods: { intel: 2, body: 5, eq: 5, charm: 8, will: 5 } },
  trickster:{ id: 'trickster', name: '调皮鬼', talkBonus: -0.12, icon: '😜', color: '#f5e8c8', desc: '坐不住三分钟，鬼点子却特别多，经常被老师点名。', mods: { intel: 2, body: 6, eq: 2, charm: 5, will: -6 } },
  artist:   { id: 'artist', name: '小画家', talkBonus: 0.06, icon: '🎨', color: '#f1e3ee', desc: '安静敏感，脑子里装着一个五颜六色的世界。', mods: { intel: 5, body: -2, eq: 4, charm: 4, will: 3 } },
  athlete:  { id: 'athlete', name: '运动健将', talkBonus: -0.06, icon: '🏀', color: '#e1efe1', desc: '精力旺盛，说话直来直去，体育课永远第一个冲出去。', mods: { intel: -1, body: 10, eq: -2, charm: 5, will: 5 } },
  gentle:   { id: 'gentle', name: '小暖炉', talkBonus: 0.16, icon: '🍮', color: '#fbe9db', desc: '脾气很好，总是先照顾别人的感受，口袋里常备创可贴。', mods: { intel: 2, body: 0, eq: 10, charm: 4, will: 2 } },
  stubborn: { id: 'stubborn', name: '小倔牛', talkBonus: -0.08, icon: '🐮', color: '#e9e7df', desc: '认准的事九头牛都拉不回来，吵起架来绝不服软。', mods: { intel: 3, body: 5, eq: -3, charm: 0, will: 10 } }
};

/* 性格底色 × 朋友原型的初始契合度（0-100） */
const COMPAT_MATRIX = {
  sunny:     { sunny: 92, scholar: 62, leader: 84, trickster: 70, artist: 60, athlete: 80, gentle: 86, stubborn: 50 },
  quiet:     { sunny: 55, scholar: 90, leader: 40, trickster: 32, artist: 86, athlete: 42, gentle: 78, stubborn: 55 },
  driven:    { sunny: 70, scholar: 88, leader: 76, trickster: 28, artist: 52, athlete: 66, gentle: 58, stubborn: 72 },
  easygoing: { sunny: 88, scholar: 72, leader: 66, trickster: 66, artist: 74, athlete: 72, gentle: 94, stubborn: 58 },
  quirky:    { sunny: 84, scholar: 48, leader: 70, trickster: 92, artist: 82, athlete: 66, gentle: 68, stubborn: 44 }
};

/* ---------- 5 个可去的地方 ---------- */
const PLACES = [
  { id: 'park', name: '公园', icon: '🌳', cost: 2, minGrade: 1, color: '#5c886c', soft: '#e3efe2', desc: '滑梯、沙坑和追不完的鸽子，免费的快乐最多。', gain: '体质↑ 心情↑ 压力↓', fit: ['sunny', 'quirky', 'easygoing'], misfit: [], riskBase: 0.28 },
  { id: 'court', name: '篮球场', icon: '🏀', cost: 3, minGrade: 1, color: '#d97a3f', soft: '#fbe9db', desc: '流汗、奔跑、投进一个球能高兴一整天，偶尔也要抢场地。', gain: '体质↑ 魅力↑ 心情↑', fit: ['sunny', 'driven', 'quirky'], misfit: ['quiet'], riskBase: 0.40 },
  { id: 'library', name: '图书馆', icon: '📚', cost: 2, minGrade: 1, color: '#4f7fa3', soft: '#e3eff6', desc: '安静地待一下午，书页里什么都有，连时间都走得慢一些。', gain: '学业↑ 智力↑ 心情↑', fit: ['quiet', 'driven', 'easygoing'], misfit: ['sunny', 'quirky'], riskBase: 0.20 },
  { id: 'store', name: '小卖部', icon: '🍭', cost: 2, minGrade: 1, color: '#c28727', soft: '#f9ecd0', desc: '辣条、汽水、抽卡贴纸，快乐很便宜，偶尔也会踩雷。', gain: '心情↑ 偶有惊喜', fit: ['sunny', 'quirky'], misfit: [], riskBase: 0.34 },
  { id: 'arcade', name: '游戏厅', icon: '🕹️', cost: 3, minGrade: 3, color: '#7a5a7d', soft: '#efe6f0', desc: '三年级后新发现的神秘基地，快乐很多，风险也更高。', gain: '心情↑ 压力↓ 风险偏高', fit: ['quirky', 'sunny'], misfit: ['quiet'], riskBase: 0.45 }
];


/* ==========================================================================
   生活系统 2.0：父母风格、零花钱、物品、爱好、心愿、行业经验
   ========================================================================== */

/* ---------- 父母风格：影响「找家人倾诉」的成功率与回应方式 ---------- */
const PARENT_STYLES = {
  gentle:  { id: 'gentle',  name: '温和讲理', icon: '😌', talkBonus: 0.16, desc: '愿意听你把话说完，很少上来就批评。' },
  strict:  { id: 'strict',  name: '严厉高要求', icon: '📏', talkBonus: -0.10, desc: '规矩多、要求高，考砸了比你还着急。' },
  busy:    { id: 'busy',    name: '忙碌少陪伴', icon: '🕗', talkBonus: -0.06, desc: '不是不爱你，只是常常腾不出空来。' },
  relaxed: { id: 'relaxed', name: '放养信任', icon: '🌿', talkBonus: 0.06, desc: '管得不多，出事时却会站在你这边。' }
};

/* ---------- 每周零花钱：按家庭经济条件发放（1 拮据 → 5 优渥） ---------- */
const ALLOWANCE_BY_ECONOMY = [0, 1, 2, 4, 6, 9];

/* ---------- 零花钱商店：不是所有东西每个家庭都买得起 ---------- */
const ITEMS = [
  { id: 'snack', name: '零食礼包', icon: '🍭', price: 4, kind: 'consumable',
    desc: '辣条、汽水和饼干。买下就能吃：心情↑ 压力↓。',
    effects: { mood: 5, stress: -3 }, useText: '撕开包装，汽水的气泡冲上来，你觉得整个人都松快了。' },
  { id: 'toy', name: '小玩具', icon: '🧸', price: 10, kind: 'consumable',
    desc: '一个能摆在书桌上的小玩意。摆弄一会儿，烦恼暂时靠边站。',
    effects: { mood: 6, stress: -2 }, useText: '你把小玩具摆在书桌最显眼的地方，越看越喜欢。' },
  { id: 'sketch', name: '画画工具', icon: '🎨', price: 18, kind: 'hobby', hobby: 'draw',
    desc: '一盒彩铅和一本画本。买下后解锁爱好「画画」。' },
  { id: 'gear', name: '运动装备', icon: '🏀', price: 22, kind: 'hobby', hobby: 'sport',
    desc: '一双球鞋加一颗篮球。买下后解锁爱好「练球」。' },
  { id: 'music', name: '口风琴', icon: '🎹', price: 32, kind: 'hobby', hobby: 'music', needEconomy: 2,
    desc: '一把不算贵的乐器。买下后解锁爱好「练琴」。',
    note: '家里经济太紧，这类大件现在还买不起。' },
  { id: 'pc', name: '家用电脑', icon: '💻', price: 88, kind: 'hobby', hobby: 'pc', needEconomy: 3,
    desc: '家里有了一台电脑，能打字、画图、玩点小游戏。买下后解锁爱好「玩电脑」。',
    note: '家里经济还撑不起一台电脑。' }
];

/* ---------- 爱好：拥有对应物品后解锁，耗 2 体力 ---------- */
const HOBBIES = [
  { id: 'draw',  name: '画画',   icon: '🎨', item: 'sketch', cost: 2, color: '#c28727', soft: '#f9ecd0',
    desc: '摊开画本，把脑子里的东西画出来。', gain: '魅力↑ 心情↑ 压力↓' },
  { id: 'music', name: '练琴',   icon: '🎹', item: 'music',  cost: 2, color: '#7a5a7d', soft: '#efe6f0',
    desc: '一遍一遍地吹同一段旋律，直到手指记住了它。', gain: '魅力↑ 毅力↑ 心情↑' },
  { id: 'sport', name: '练球',   icon: '🏀', item: 'gear',   cost: 2, color: '#d97a3f', soft: '#fbe9db',
    desc: '找个空地把球练熟，流一身汗。', gain: '体质↑ 毅力↑ 心情↑' },
  { id: 'pc',    name: '玩电脑', icon: '💻', item: 'pc',     cost: 2, color: '#4f7fa3', soft: '#e3eff6',
    desc: '打字、画图、玩点小游戏。玩归玩，也能学到东西。', gain: '智力↑ 心情↑ 压力↓' }
];

/* ---------- 心愿（欲望）：每两周冒出一个，满足有奖励，落空重罚 ---------- */
const WISH_TEMPLATES = [
  { id: 'wish_snack',  kind: 'item',  target: 'snack',  icon: '🍭', title: '嘴馋了',       desc: '路过小卖部就走不动道，满脑子都是汽水和辣条。',         how: '花零花钱买一份零食' },
  { id: 'wish_toy',    kind: 'item',  target: 'toy',    icon: '🧸', title: '想要新玩具',   desc: '同桌带来了新玩具，你也想要一个属于自己的。',             how: '花零花钱买一个小玩具' },
  { id: 'wish_sketch', kind: 'item',  target: 'sketch', icon: '🎨', title: '想要画画工具', desc: '脑子里总有些画面，你想把它们画下来。',                   how: '花零花钱买一套画画工具' },
  { id: 'wish_park',   kind: 'place', target: 'park',   icon: '🌳', title: '想去公园撒欢', desc: '好想滑滑梯、追鸽子，在外面疯跑一下午。',                 how: '去一次公园' },
  { id: 'wish_court',  kind: 'place', target: 'court',  icon: '🏀', title: '手痒想打球',   desc: '浑身有劲儿没处使，想去球场出出汗。',                     how: '去一次篮球场' },
  { id: 'wish_library',kind: 'place', target: 'library',icon: '📚', title: '想去图书馆看看', desc: '听说新到了一批绘本，你心里痒痒的。',                   how: '去一次图书馆' },
  { id: 'wish_arcade', kind: 'place', target: 'arcade', icon: '🕹️', title: '想去游戏厅',  desc: '同学都在聊新出的街机，你也想去见识见识。', minGrade: 3, how: '去一次游戏厅' },
  { id: 'wish_friend', kind: 'friend',               icon: '🧒', title: '想找朋友玩',   desc: '一个人待着有点闷，想找个人说说笑笑。',                 how: '进行一次「朋友」行动' },
  { id: 'wish_family', kind: 'family',               icon: '🏠', title: '想有人陪',     desc: '想让大人放下手里的事，好好陪自己吃顿饭、聊聊天。',     how: '进行一次「家人」行动' },
  { id: 'wish_draw',   kind: 'hobby',  target: 'draw',  icon: '🖌️', title: '手痒想画画', desc: '新学的画法还没练熟，心里总惦记着。', needItem: 'sketch', how: '进行一次「画画」' },
  { id: 'wish_sport',  kind: 'hobby',  target: 'sport', icon: '🏃', title: '想练练球',   desc: '昨天那个动作还没做顺，今天想再练练。', needItem: 'gear', how: '进行一次「练球」' },
  { id: 'wish_music',  kind: 'hobby',  target: 'music', icon: '🎵', title: '想练琴',     desc: '那首曲子就差最后一段了，心里老惦记着。', needItem: 'music', how: '进行一次「练琴」' },
  { id: 'wish_pc',     kind: 'hobby',  target: 'pc',    icon: '💻', title: '想玩电脑',   desc: '放学到家，满脑子都是昨天没打完的那一关。', needItem: 'pc', how: '进行一次「玩电脑」' }
];

/* ---------- 行业经验：工作后才开始积累（大学选专业 → 行业经验 ↑） ---------- */
const INDUSTRIES = [
  { id: 'it',    name: 'IT / 互联网', icon: '💻' },
  { id: 'health',name: '医疗健康',    icon: '🩺' },
  { id: 'edu',   name: '教育',        icon: '📚' },
  { id: 'mfg',   name: '制造 / 工程', icon: '🔧' },
  { id: 'food',  name: '餐饮',        icon: '🍜' },
  { id: 'media', name: '文创 / 传媒', icon: '🎬' },
  { id: 'trade', name: '商贸 / 金融', icon: '💼' },
  { id: 'gov',   name: '公共事务',    icon: '🏛️' }
];

/* 性别（朋友/角色用；小学阶段只体现为「好朋友」，长大后才有更多可能） */
const GENDERS = ['男', '女'];

/* ==========================================================================
   生活系统 2.1：生日与送礼
   - 每个角色（自己 / 朋友 / 爸妈）都有生日：{ month, day, week }，week 是每学年的第几周
   - 送礼花零花钱：普通 +好感，赶上对方生日那周 ×2；每人每周只能送一次
   ========================================================================== */
const GIFTS = [
  { id: 'gift_card',   name: '手绘贺卡',   icon: '💌', price: 3,  rel: 2,
    desc: '自己画一张贺卡，写上想说的话。便宜，但心意不便宜。' },
  { id: 'gift_sticker', name: '贴纸盲袋',  icon: '✨', price: 5,  rel: 3,
    desc: '小卖部新到的贴纸盲袋，拆开才知道里面是什么。' },
  { id: 'gift_snack',  name: '零食大礼包', icon: '🍬', price: 10, rel: 5,
    desc: '一袋塞得满满当当的零食，谁收到都会笑。' },
  { id: 'gift_comic',  name: '漫画单行本', icon: '📖', price: 16, rel: 7,
    desc: '攒了好久才舍得买的那本漫画，送给同样爱看的人。' },
  { id: 'gift_model',  name: '拼装模型',   icon: '🤖', price: 26, rel: 10,
    desc: '有点贵，但送出手时，对方眼睛会亮。' }
];

/* 生日 / 送礼说明（信息弹窗用） */
const BIRTHDAY_INFO = {
  title: '生日与送礼',
  icon: '🎂',
  desc: '每个人都有自己的生日（几月几日，对应每学年的第几周）。到了自己生日那周会触发「生日」事件；朋友 / 爸妈生日那周，送出的礼物效果翻倍。',
  tips: [
    '🎁 礼物在「我的朋友们」或「我的小家」里送，花零花钱，不耗体力',
    '📅 每位朋友每周只能送一次礼物，家人每周一次——零花钱有限，送给谁要想想',
    '🎂 生日当周送出的礼物，好感和心情收益 ×2',
    '🎉 自己生日那周，朋友来不来、礼物多不多，看平时攒下的人缘'
  ]
};


/* ==========================================================================
   伏笔与回响（v13）
   - 某些选择的后果不会立刻发生：先「埋下伏笔」，过 3–5 周在周初自动回响
   - 回响事件不耗体力，有自己的选择和得失；同一条伏笔一次只留一个
   ========================================================================== */
const FORESHADOW_META = {
  art_show:      { icon: '🖼️', title: '被老师留下的画',   desc: '你在美术课上用心画的东西，被老师多看了两眼。', delay: [3, 5] },
  art_result:    { icon: '🏅', title: '送去区里的画',     desc: '你熬夜重画的那张画，被送去区里参加评选了。', delay: [3, 4] },
  secret_kept:   { icon: '🤫', title: '替朋友守住的秘密', desc: '你答应朋友守住的秘密，还压在心底。', delay: [3, 5] },
  friend_favor:  { icon: '🧹', title: '欠下的人情',       desc: '你耐心帮过朋友一次，这份人情还记在对方心里。', delay: [3, 5] },
  family_promise:{ icon: '🤝', title: '和爸妈的约定',     desc: '你在家里认真表现了一回，爸妈说会记着。', delay: [3, 5] },
  broadcast:     { icon: '📻', title: '朗读留下的印象',   desc: '那次上台朗读，让语文老师记住了你的声音。', delay: [3, 5] },
  kind_return:   { icon: '🍬', title: '分出去的那点善意', desc: '你随手照顾过的小朋友，把你的好记在了心里。', delay: [3, 6] }
};

/* 两难说明（信息弹窗用） */
const DILEMMA_INFO = {
  title: '每周两难',
  desc: '每周都会遇到一件「只能选一样」的事：两边的理由都站得住，选了 A 就得放下 B。没有标准答案，只能看你更看重什么。',
  tips: [
    '⚖️ 每周一换，出现在周面板下方；同一周只能选一次，选了就不能反悔',
    '🎁 每个选项都有明确的好处和代价，有些还会顺手埋下一条伏笔',
    '⏳ 拖到周末还没选，会「两头落空」：心情↓ 压力↑ 学业↓'
  ]
};
