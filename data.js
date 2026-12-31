/* ==========================================================================
   人生模拟器 · 数据：出身、性格、天赋、朋友原型、场所
   ========================================================================== */

const ACTION_META = {
  study:  { label: '学习', icon: '📚', color: '#4f7fa3', soft: '#e3eff6', cost: 3 },
  friend: { label: '朋友', icon: '🤝', color: '#df6a4c', soft: '#fbe7df', cost: 2 },
  family: { label: '家人', icon: '🏠', color: '#5c886c', soft: '#e3efe2', cost: 2 },
  place:  { label: '场所', icon: '🗺️', color: '#c28727', soft: '#f9ecd0', cost: null },
  milestone: { label: '里程碑', icon: '🎒', color: '#4b4339', soft: '#efe6d5', cost: 0 }
};

const GRADE_NAMES = ['', '一年级', '二年级', '三年级', '四年级', '五年级', '六年级'];
const WEEKS_PER_GRADE = 10;
const CLASS_SIZE = 48;
const SAVE_KEY = 'life-sim-demo-save-v1';

/* 页面显示的版本号（开始页底栏 / 游戏页页脚 / 毕业页都会显示）。
   发版规则：每次改动游戏文件，这里与 sw.js 的 CACHE_VERSION 一起递增，日期改成当天。 */
const APP_VERSION = 'v7';
const APP_BUILD = '2026-12-31';

const NAMES = ['小满', '念念', '一诺', '安安', '小宇', '朵朵', '阿哲', '果果', '可可', '小北', '糖糖', '阳阳', '米粒', '团子', '阿禾', '小野', '乐乐', '辰辰', '桃子', '小鹿', '阿饼', '啾啾', '木木', '星星'];
const AVATARS = ['🐣', '🐰', '🐻', '🐯', '🦊', '🐼', '🐨', '🐸', '🐹', '🐧', '🦁', '🐮'];
const AVATAR_COLORS = ['#fbe9c9', '#f8e3dc', '#e2eef5', '#e4f0e2', '#efe6f2', '#f9ecd9'];

/* ---------- 8 种家庭背景 ---------- */
const FAMILIES = [
  {
    id: 'scholar', name: '高知书香家庭', icon: '📚', soft: '#e9e1f3', weight: 7,
    economy: 4, harmony: 78, expectation: 86, studyBonus: 1.12, singleParent: false, remote: false,
    desc: '爸妈都在大学里教书，家里最多的东西是书和草稿纸。晚饭桌上的话题，常常从唐诗一路聊到恐龙。',
    parentDesc: '爸爸：大学讲师 · 妈妈：中学语文老师',
    homeNote: '家里书比玩具多，爸妈聊着聊着就会聊到你的成绩。',
    mods: { intel: 9, body: -3, eq: 1, charm: 0, will: 4, mood: 0, stress: 8, familyRel: 2 }
  },
  {
    id: 'city', name: '城市双职工家庭', icon: '🏢', soft: '#e1edf4', weight: 14,
    economy: 3, harmony: 72, expectation: 68, studyBonus: 1.04, singleParent: false, remote: false,
    desc: '爸妈都是普通上班族，日子按部就班。周末偶尔去一趟公园，就是你最期待的大事。',
    parentDesc: '爸爸：公司职员 · 妈妈：会计',
    homeNote: '爸妈下班不算早，但周末总会尽量空出一天陪你。',
    mods: { intel: 3, body: 2, eq: 3, charm: 2, will: 2, mood: 4, stress: 2, familyRel: 4 }
  },
  {
    id: 'shop', name: '小城个体户家庭', icon: '🏪', soft: '#fbe7cd', weight: 12,
    economy: 3, harmony: 68, expectation: 58, studyBonus: 1.0, singleParent: false, remote: false,
    desc: '爸妈经营着一家小卖部，你从小在柜台边长大，见谁都敢喊一声叔叔阿姨。',
    parentDesc: '爸爸：小卖部老板 · 妈妈：看店一把手',
    homeNote: '家里总有人进进出出，饭点永远不太准时，但很热闹。',
    mods: { intel: 1, body: 3, eq: 8, charm: 5, will: 2, mood: 6, stress: 0, familyRel: 0 }
  },
  {
    id: 'gov', name: '县城体制内家庭', icon: '🏛️', soft: '#e4efe2', weight: 10,
    economy: 4, harmony: 74, expectation: 80, studyBonus: 1.05, singleParent: false, remote: false,
    desc: '爸妈都在单位上班，作息规律，饭桌上最常听见的一句话是“稳当点”。逢年过节，家里总有人来串门。',
    parentDesc: '爸爸：公务员 · 妈妈：事业单位职员',
    homeNote: '家里讲究规矩和体面，成绩单是亲戚聚会上的常见话题。',
    mods: { intel: 4, body: 1, eq: 4, charm: 3, will: 4, mood: 2, stress: 6, familyRel: 4 }
  },
  {
    id: 'factory', name: '工厂工人家庭', icon: '🔧', soft: '#e9e4dc', weight: 12,
    economy: 2, harmony: 70, expectation: 66, studyBonus: 1.0, singleParent: false, remote: false,
    desc: '爸妈在厂里倒班，手上总有洗不掉的机油味。他们不怎么会讲大道理，却总把最好吃的留给你。',
    parentDesc: '爸爸：车间技工 · 妈妈：流水线工人',
    homeNote: '爸妈陪你的时间不算多，但每次发工资都会给你带点小零食。',
    mods: { intel: 0, body: 7, eq: 2, charm: 0, will: 7, mood: 0, stress: 6, familyRel: 4 }
  },
  {
    id: 'rural', name: '农村留守家庭', icon: '🌾', soft: '#e6efd9', weight: 10,
    economy: 1, harmony: 62, expectation: 52, studyBonus: 0.96, singleParent: false, remote: true,
    desc: '爸妈常年在外打工，你跟着爷爷奶奶在村里长大。田埂、小河和晒谷场，就是你的游乐场。',
    parentDesc: '爸爸：外地务工 · 妈妈：外地务工 · 日常由爷爷奶奶照顾',
    homeNote: '爸妈只在电话里和过年时出现，爷爷奶奶很疼你，却不太管得了作业。',
    mods: { intel: 0, body: 10, eq: -2, charm: 0, will: 8, mood: -6, stress: 10, familyRel: -8 }
  },
  {
    id: 'single', name: '单亲家庭', icon: '🌙', soft: '#e8e6f2', weight: 8,
    economy: 2, harmony: 50, expectation: 68, studyBonus: 1.0, singleParent: true, remote: false,
    desc: '你很早就学会看大人的脸色。家里有时很安静，安静得能听见钟表走路的声音。',
    parentDesc: '妈妈独自撑起这个家，工作很忙，很少有空坐下来听你说话',
    homeNote: '妈妈很爱你，只是常常累得顾不上说话。你习惯了自己照顾自己。',
    mods: { intel: 2, body: 1, eq: 7, charm: 0, will: 7, mood: -8, stress: 12, familyRel: -6 }
  },
  {
    id: 'rich', name: '经商富裕家庭', icon: '💼', soft: '#f8e6c8', weight: 8,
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
  sunny:    { id: 'sunny', name: '小太阳', icon: '🌞', color: '#fbe6c8', desc: '自来熟，走到哪儿都能聊起来，课间永远第一个冲出去玩。', mods: { intel: 0, body: 2, eq: 8, charm: 10, will: 0 } },
  scholar:  { id: 'scholar', name: '小学霸', icon: '📖', color: '#e2ecf5', desc: '安静认真，作业本永远整整齐齐，下课也在看书。', mods: { intel: 10, body: -2, eq: 0, charm: -2, will: 8 } },
  leader:   { id: 'leader', name: '孩子王', icon: '👑', color: '#f7e2d6', desc: '主意多、好胜心强，玩游戏一定要当队长。', mods: { intel: 2, body: 5, eq: 5, charm: 8, will: 5 } },
  trickster:{ id: 'trickster', name: '调皮鬼', icon: '😜', color: '#f5e8c8', desc: '坐不住三分钟，鬼点子却特别多，经常被老师点名。', mods: { intel: 2, body: 6, eq: 2, charm: 5, will: -6 } },
  artist:   { id: 'artist', name: '小画家', icon: '🎨', color: '#f1e3ee', desc: '安静敏感，脑子里装着一个五颜六色的世界。', mods: { intel: 5, body: -2, eq: 4, charm: 4, will: 3 } },
  athlete:  { id: 'athlete', name: '运动健将', icon: '🏀', color: '#e1efe1', desc: '精力旺盛，说话直来直去，体育课永远第一个冲出去。', mods: { intel: -1, body: 10, eq: -2, charm: 5, will: 5 } },
  gentle:   { id: 'gentle', name: '小暖炉', icon: '🍮', color: '#fbe9db', desc: '脾气很好，总是先照顾别人的感受，口袋里常备创可贴。', mods: { intel: 2, body: 0, eq: 10, charm: 4, will: 2 } },
  stubborn: { id: 'stubborn', name: '小倔牛', icon: '🐮', color: '#e9e7df', desc: '认准的事九头牛都拉不回来，吵起架来绝不服软。', mods: { intel: 3, body: 5, eq: -3, charm: 0, will: 10 } }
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
