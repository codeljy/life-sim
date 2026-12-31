/* ==========================================================================
   人生模拟器 · 核心逻辑：出生、属性、事件权重、结算、考试、存档
   ========================================================================== */

'use strict';

// 五维（面板常驻） + 晶体智力（工作后才解锁的第六项）
const CORE_KEYS = ['intel', 'body', 'eq', 'charm', 'will'];
const STAT_KEYS = ['intel', 'body', 'eq', 'charm', 'will', 'crystal'];

const STAT_META = {
  intel:   { key: 'intel',   label: '智力', icon: '🧠', color: '#4f7fa3', soft: '#e3eff6',
             note: '流体智力：处理新问题、推理和记忆的速度。儿童期长得最快，青春期后放缓，20 岁出头见顶，之后缓慢回落。' },
  body:    { key: 'body',    label: '体质', icon: '💪', color: '#5c886c', soft: '#e3efe2',
             note: '天赋固定最终上限。常运动才保得住：一年运动太少会回落（有兜底值）；体质差时学习效率打折，硬学还容易生病。' },
  eq:      { key: 'eq',      label: '情商', icon: '🫶', color: '#d97958', soft: '#fbe7df',
             note: '动态值，没有天赋上限：每个阶段的上限人人一样，起跑线看家庭与性格。像晶体智力一样，很晚才回落。' },
  charm:   { key: 'charm',   label: '魅力', icon: '✨', color: '#c28727', soft: '#f9ecd0',
             note: '天赋固定最终上限。越活跃、越被看见越能保持；长期不社交会回落（有兜底值）。' },
  will:    { key: 'will',    label: '毅力', icon: '🧗', color: '#7a5a7d', soft: '#efe6f0',
             note: '动态值，没有天赋上限：每个阶段的上限人人一样，起跑线看家庭与性格。' },
  crystal: { key: 'crystal', label: '晶体智力', icon: '💎', color: '#b08a3e', soft: '#f6efd9', locked: true,
             note: '词汇、常识、经验与专业积累。工作后解锁，中年还在增长，晚年才慢慢回落。' }
};

const EFFECT_META = {
  knowledge: { label: '学业', icon: '📖' },
  intel:     { label: '智力', icon: '🧠' },
  body:      { label: '体质', icon: '💪' },
  eq:        { label: '情商', icon: '🫶' },
  charm:     { label: '魅力', icon: '✨' },
  will:      { label: '毅力', icon: '🧗' },
  crystal:   { label: '晶体智力', icon: '💎' },
  mood:      { label: '心情', icon: '😊' },
  stress:    { label: '压力', icon: '😮‍💨' },
  familyRel: { label: '家人亲密', icon: '🏠' },
  friendRel: { label: '朋友好感', icon: '🤝' },
  mastery:   { label: '融会贯通', icon: '🎯' }
};

const EFFECT_ORDER = ['knowledge', 'intel', 'body', 'eq', 'charm', 'will', 'crystal', 'mood', 'stress', 'familyRel', 'friendRel'];

/* ---------- 成长规则：属性按“天赋 / 动态”分两类，上限各不相同 ----------
 * 标度是 0–200 的能力尺（60–80 普通人，100 很优秀的成年人，140+ 拔尖，180–200 极少有人企及）。
 *   · 天赋型（智力 / 体质 / 魅力）：出生时就固定“最终上限”，抽到多少就是多少——
 *     上限越高 = 这方面天赋越好；再被阶段解锁表卡住，升入下一学段才继续往天赋上限长。
 *   · 动态型（情商 / 毅力 / 晶体智力）：没有天赋之说，每个阶段的上限人人相同，
 *     只是起跑线不同（家庭、性格给的初始值不一样）。
 *   · 晶体智力：工作阶段才解锁（小学到大学阶段不显示成长）。
 * 属性提升一律是整数（+1 / +2），期望收益由 学段成长系数 × 离上限远近 决定。
 */
const MAX_STAT = 200;
const STAGE_NAMES = ['小学', '初中', '高中', '大学', '工作', '中年', '晚年'];
const STAGE_CAPS = [85, 105, 125, 145, 160, 175, 185];       // 阶段解锁表（每个学段能长到的最高值，也是动态型属性的上限）
const STAGE_DECAY = [0.3, 0.26, 0.2, 0.15, 0.11, 0.07, 0.04]; // 各学段的成长系数（小学 → 晚年）
const SOFT_ZONE = 12;                            // 距离上限这么多点以内时，成长开始变慢
const STAT_BASE = 50;                            // 「看发挥」与门槛的基准点
const INIT_STAT_MIN = 34;                        // 出生时五维的随机范围（+家庭/性格修正）
const INIT_STAT_MAX = 54;

// 天赋型属性：出生时抽取的“最终上限”范围（偏态：普通偏弱居多，拔尖的少）
const TALENT_STATS = ['intel', 'body', 'charm'];
const TALENT_CAP_MIN = 62;
const TALENT_CAP_BASE_MAX = 120;                 // 基础抽取上限（天赋卡再往上加）
const TALENT_CAP_HARD_MAX = 132;
const FINAL_CAP_DYNAMIC = STAGE_CAPS[STAGE_CAPS.length - 1]; // 情商 / 毅力 / 晶体智力的最终上限（人人一样）
const CRYSTAL_UNLOCK_STAGE = 4;                  // 晶体智力：工作阶段（学段下标 4）才解锁

// 兜底值：体质、魅力再怎么跌落也有个底，不会一直掉到 0
const FLOOR_STAT = { body: 20, charm: 28 };

// 年龄与退化：6 岁入学，每升一学年长一岁
const AGE_START = 6;
// 巅峰年龄与年退化速度（只在年龄超过巅峰后生效）
const AGING_RULES = {
  intel:   { peak: 22, rate: 0.85 }, // 流体智力：20 岁出头见顶，之后缓慢回落
  body:    { peak: 24, rate: 1.0 },  // 体能：25 岁后下滑，越老越快
  charm:   { peak: 26, rate: 0.65 }, // 外形：26 岁后慢慢变化
  will:    { peak: 42, rate: 0.4 },  // 冲劲：42 岁后渐减
  eq:      { peak: 58, rate: 0.25 }, // 情商像晶体智力：越活越明白，很晚才退化
  crystal: { peak: 58, rate: 0.3 }   // 晶体智力：中年还在涨，晚年才回落
};

// 活力维护：一学年里运动 / 出门社交太少，体质、魅力会向兜底值回落
const NEGLECT = {
  body:  { counter: 'sport',  need: 3, zeroLoss: 2, floor: FLOOR_STAT.body,  why: '今年几乎没运动' },
  charm: { counter: 'social', need: 3, zeroLoss: 2, floor: FLOOR_STAT.charm, why: '今年很少出门和朋友玩' }
};
const SPORT_PLACES = ['park', 'court']; // 公园、篮球场算“运动”

// 年级 → 学段下标：小学 1-6、初中 7-9、高中 10-12、大学 13-16、工作 17+
function stageIndex(grade) {
  const g = grade || 1;
  if (g <= 6) return 0;
  if (g <= 9) return 1;
  if (g <= 12) return 2;
  if (g <= 16) return 3;
  return 4;
}
// 年龄 → 学段下标（工作后按年龄继续细分：17+ 22 岁前后 → 工作，中年 40+，晚年 60+）
function stageByAge(age) {
  if (age <= 12) return 0;
  if (age <= 15) return 1;
  if (age <= 18) return 2;
  if (age <= 22) return 3;
  if (age < 40) return 4;
  if (age < 60) return 5;
  return 6;
}
function stageUnlock(grade) { return STAGE_CAPS[Math.min(stageIndex(grade), STAGE_CAPS.length - 1)]; }
/** 当前阶段上限：天赋型 = min(天赋最终上限, 阶段解锁)；情商 / 毅力 = 阶段解锁；晶体智力工作前为 0（未解锁） */
function statCapFor(caps, key, grade) {
  if (key === 'crystal') return stageIndex(grade) >= CRYSTAL_UNLOCK_STAGE ? stageUnlock(grade) : 0;
  const unlock = stageUnlock(grade);
  if (TALENT_STATS.includes(key)) {
    const finalCap = (caps && caps[key] != null) ? caps[key] : FINAL_CAP_DYNAMIC;
    return Math.min(unlock, finalCap);
  }
  return unlock;
}
function statCap(key, grade) { return statCapFor(state && state.finalCaps, key, grade); }
function statFloor(key) { return FLOOR_STAT[key] || 0; }
function stageDecay(grade) { return STAGE_DECAY[Math.min(stageIndex(grade), STAGE_DECAY.length - 1)]; }
function round1(n) { return Math.round(n * 10) / 10; }
function round2(n) { return Math.round(n * 100) / 100; }

// 属性提升只认整数：把“期望收益”按概率进位成整数（期望值不变），面板上永远只出现 +1 / +2
function rollStatGain(expected) {
  if (!(expected > 0)) return 0;
  const base = Math.floor(expected + 1e-9);
  const frac = expected - base;
  return base + (Math.random() < frac ? 1 : 0);
}

/**
 * 某个选项对某条属性这次「涨 1 点」的概率（0–1），给选项上的概率标签用。
 * 与 applyEffects 里属性成长同一套折算：学段系数 × 距上限衰减 × 周数系数；
 * 小于 1 时按概率进位，所以概率就是期望的小数部分；等于 1 表示必涨。
 */
function statGainChance(key, rawVal, sourceType) {
  if (!STAT_KEYS.includes(key) || !(rawVal > 0)) return 0;
  const s = state;
  if (!s || !s.stats) return 0;
  let val = Number(rawVal) || 0;
  const st = sourceType || 'none';
  if (st === 'place' && (key === 'body' || key === 'charm') && s.talent && s.talent.id === 'sport') {
    val = Math.ceil(val * 1.3);
  }
  const cap = statCapFor(s.finalCaps, key, s.grade);
  const room = cap - s.stats[key];
  if (room <= 0) return 0;
  const soft = clamp(room / SOFT_ZONE, 0, 1);
  const k = (st !== 'exam' && st !== 'vacation') ? turnScale() : 1;
  const expected = val * stageDecay(s.grade) * soft * k;
  const base = Math.floor(expected + 1e-9);
  if (base >= 1) return 1;
  return clamp(expected - base, 0, 1);
}

/* ---------- 学年结算：成长看“一年”，不看“多少回合” ----------
 * 一学年排 10 周也好、42 周也好，这一年总共能长多少分是定的。
 * 单周收益按 WEEKS_REF / WEEKS_PER_GRADE 缩放：周数翻几倍，每周就只涨几分之一。
 * （现在 WEEKS_PER_GRADE = 10，系数为 1，数值与原先完全一致。）
 */
const WEEKS_REF = 10;
function turnScale() { return WEEKS_REF / WEEKS_PER_GRADE; }

/**
 * 每年一次（升学年时）的自然变化：
 * 1) 年龄超过巅峰的属性按规则回落（小学阶段不会触发）；
 * 2) 长期不运动 / 不社交：体质、魅力向兜底值回落。
 * 返回实际变化（用于提示/记录）。
 */
function applyAging(s) {
  const age = s.age != null ? s.age : AGE_START + ((s.grade || 1) - 1);
  const diffs = [];
  for (const key of STAT_KEYS) {
    const rule = AGING_RULES[key];
    if (!rule) continue;
    if (key === 'crystal' && statCapFor(s.finalCaps, key, s.grade) <= 0) continue;
    const over = age - rule.peak;
    if (over <= 0) continue;
    const cur = s.stats[key];
    const floor = statFloor(key);
    if (cur <= floor) continue;
    const cap = statCapFor(s.finalCaps, key, s.grade);
    // 越老掉得越快；带一点随机波动，避免所有人同年一起掉
    const raw = rule.rate * (0.45 + over / 32) * (0.7 + Math.random() * 0.6);
    let loss = Math.floor(raw) + (Math.random() < raw - Math.floor(raw) ? 1 : 0);
    if (loss <= 0) continue;
    const next = clamp(cur - loss, floor, Math.min(cap, MAX_STAT));
    const applied = next - cur;
    if (applied < 0) {
      s.stats[key] = next;
      diffs.push(makeDiff(key, applied));
    }
  }
  return diffs;
}

/** 年度活力结算：一学年里运动 / 社交次数不达标，体质、魅力向兜底值回落（整数） */
function applyNeglect(s) {
  const diffs = [];
  const yc = s.yearCounts || {};
  for (const key of Object.keys(NEGLECT)) {
    const rule = NEGLECT[key];
    const count = yc[rule.counter] || 0;
    if (count >= rule.need) continue;
    const cur = s.stats[key];
    if (cur <= rule.floor) continue;
    const want = count === 0 ? rule.zeroLoss : 1;
    const next = Math.max(rule.floor, cur - want);
    const applied = next - cur;
    if (applied < 0) {
      s.stats[key] = next;
      const d = makeDiff(key, applied);
      d.reason = rule.why;
      diffs.push(d);
    }
  }
  return diffs;
}

/** 天赋上限评级（给出生页展示用） */
function talentRank(finalCap) {
  if (finalCap >= 112) return '拔尖';
  if (finalCap >= 100) return '优秀';
  if (finalCap >= 86) return '不错';
  if (finalCap >= 72) return '普通';
  return '偏弱';
}

let state = null;
let pendingBirth = null;
let pending = null;
let rerollsLeft = 2;

/* ---------- 小工具 ---------- */
function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function pickOne(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function mean(arr) { return arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0; }
function signed(n) { return (n > 0 ? '+' : '') + n; }

function weightedPick(items, weights) {
  let total = 0;
  for (const w of weights) total += Math.max(0, w);
  if (total <= 0) return pickOne(items);
  let r = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= Math.max(0, weights[i]);
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

function fmt(text, ctx) {
  return String(text == null ? '' : text).replace(/\{(\w+)\}/g, (m, key) => {
    if (key === 'friend') return ctx && ctx.friend ? ctx.friend.name : '朋友';
    if (key === 'name') return state ? state.name : '你';
    if (key === 'place') return ctx && ctx.place ? ctx.place.name : '外面';
    return m;
  });
}

function brief(text, max) {
  const t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  const limit = max || 46;
  return t.length > limit ? t.slice(0, limit) + '…' : t;
}

function archetypeOf(friend) {
  return FRIEND_ARCHETYPES[friend.archetype] || FRIEND_ARCHETYPES.sunny;
}

function compatClass(compat) {
  if (compat >= 75) return '';
  if (compat >= 55) return 'mid';
  return 'low';
}

function compatWord(compat) {
  if (compat >= 75) return '很合拍';
  if (compat >= 55) return '还不错';
  if (compat >= 40) return '需要磨合';
  return '容易摩擦';
}

function makeDiff(key, delta) {
  const meta = EFFECT_META[key] || { label: key };
  // 周被切得更细时单次变化可能是 0.07 这种量级，保留两位小数，避免四舍五入成 0 丢提示
  const d = Math.abs(delta) < 0.1 ? round2(delta) : round1(delta);
  return {
    key,
    label: meta.label,
    delta: d,
    good: key === 'stress' ? d < 0 : d > 0
  };
}

/* 关系越亲近，再往上加就越难：70 以后明显放缓，90 左右基本稳定 */
function relationFactor(cur) {
  return Math.pow(clamp((100 - cur) / 60, 0, 1), 1.6) * 0.95 + 0.02;
}

/* ==========================================================================
   出生
   ========================================================================== */
// 出生时定下天赋型属性的“最终上限”：偏态抽取，普通偏弱居多，拔尖的少；天赋卡再补一点先天上限
function rollFinalCaps(talent) {
  const caps = {};
  for (const k of TALENT_STATS) {
    let cap = Math.round(TALENT_CAP_MIN + Math.pow(Math.random(), 1.15) * (TALENT_CAP_BASE_MAX - TALENT_CAP_MIN));
    cap += (talent.capMods && talent.capMods[k]) || 0;
    caps[k] = clamp(cap, TALENT_CAP_MIN, TALENT_CAP_HARD_MAX);
  }
  caps.eq = FINAL_CAP_DYNAMIC;
  caps.will = FINAL_CAP_DYNAMIC;
  caps.crystal = FINAL_CAP_DYNAMIC;
  return caps;
}

function rollBirth() {
  const family = weightedPick(FAMILIES, FAMILIES.map(f => f.weight));
  const personality = pickOne(PERSONALITIES);
  const talent = pickOne(TALENTS);
  const quirk = pickOne(QUIRKS);
  const name = pickOne(NAMES);
  const avatar = pickOne(AVATARS);
  const avatarColor = pickOne(AVATAR_COLORS);

  const finalCaps = rollFinalCaps(talent);
  const stats = {};
  for (const k of CORE_KEYS) {
    // 出生时是 6 岁孩子的起点；小学阶段上限 = min(天赋最终上限, 小学解锁值)，初始值会留出成长空间
    const cap = statCapFor(finalCaps, k, 1);
    const base = randInt(INIT_STAT_MIN, INIT_STAT_MAX) + (family.mods[k] || 0) + (personality.mods[k] || 0);
    stats[k] = clamp(base, 8, Math.max(8, cap - 5));
  }
  stats.crystal = 0; // 晶体智力：工作后才解锁
  stats.mood = clamp(62 + (family.mods.mood || 0) + (personality.mods.mood || 0) + randInt(-5, 5), 18, 92);
  stats.stress = clamp(18 + (family.mods.stress || 0) + (personality.mods.stress || 0) + randInt(-4, 6), 4, 82);
  stats.knowledge = 0;
  const familyRel = clamp(58 + (family.mods.familyRel || 0) + randInt(-5, 5), 12, 92);

  return {
    family, personality, talent, quirk, name, avatar, avatarColor,
    stats, finalCaps, familyRel,
    code: String(randInt(100000, 999999))
  };
}

function makeFriend(s, metAs) {
  const usedNames = new Set([s.name, ...s.friends.map(f => f.name)]);
  const usedAvatars = new Set([s.avatar, ...s.friends.map(f => f.avatar)]);
  const namePool = NAMES.filter(n => !usedNames.has(n));
  const avatarPool = AVATARS.filter(a => !usedAvatars.has(a));
  const name = pickOne(namePool.length ? namePool : NAMES);
  const avatar = pickOne(avatarPool.length ? avatarPool : AVATARS);

  const usedArch = new Set(s.friends.map(f => f.archetype));
  const archPool = Object.keys(FRIEND_ARCHETYPES).filter(id => !usedArch.has(id));
  const archId = pickOne(archPool.length ? archPool : Object.keys(FRIEND_ARCHETYPES));
  const arch = FRIEND_ARCHETYPES[archId];

  const fstats = {};
  for (const k of CORE_KEYS) {
    fstats[k] = clamp(52 + (arch.mods[k] || 0) + randInt(-8, 8), 15, 90);
  }

  const base = COMPAT_MATRIX[s.personality.id][archId];
  let compat = base + (s.stats.eq - STAT_BASE) * 0.35 + (fstats.eq - 50) * 0.18 + randInt(-4, 4);
  if (s.talent.id === 'social') compat += 4;
  if (s.quirk.id === 'shy') compat -= 5;
  compat = clamp(Math.round(compat), 15, 96);

  let relation = 30 + compat * 0.25 + (s.stats.charm - STAT_BASE) * 0.15 + randInt(-4, 4);
  if (s.talent.id === 'social') relation += 6;
  if (s.quirk.id === 'shy') relation -= 8;
  relation = clamp(Math.round(relation), 18, 68);

  return {
    id: 'f' + (s.friendSeq++),
    name, avatar, color: arch.color,
    archetype: archId,
    stats: fstats,
    compat, relation, metAs,
    metGrade: s.grade
  };
}

function createInitialState(birth) {
  const maxStamina = 10 + (birth.talent.id === 'energy' ? 1 : 0);
  const s = {
    name: birth.name,
    avatar: birth.avatar,
    avatarColor: birth.avatarColor,
    code: birth.code,
    family: birth.family,
    personality: birth.personality,
    talent: birth.talent,
    quirk: birth.quirk,
    grade: 1,
    age: AGE_START,
    week: 1,
    stamina: maxStamina,
    maxStamina,
    stats: Object.assign({}, birth.stats),
    finalCaps: Object.assign({}, birth.finalCaps), // 各项属性的最终上限（天赋型在出生时定下，动态型人人相同）
    yearCounts: { sport: 0, social: 0 },           // 本学年的运动 / 社交次数（算年度活力，决定体质、魅力是否回落）
    familyRel: birth.familyRel,
    friends: [],
    friendSeq: 1,
    weekLog: [],
    history: [],
    exams: [],
    recentEvents: [],
    totals: { study: 0, friend: 0, family: 0, place: 0 },
    mastery: 0,
    introDone: false,
    finished: false,
    weeksPlayed: 0
  };
  s.friends.push(makeFriend(s, '幼儿园同学'));
  s.friends.push(makeFriend(s, '一年级同桌'));
  return s;
}

/* ==========================================================================
   风险与事件权重（非学习行动：好事 / 坏事出现的概率）
   ========================================================================== */

function friendRisk(friend) {
  const s = state;
  let r = (100 - friend.compat) / 100 * 0.75
        + (100 - friend.relation) / 100 * 0.45
        + (50 - s.stats.eq) / 220
        + (s.stats.mood < 40 ? 0.18 : 0)
        + (s.stats.stress > 70 ? 0.10 : 0);
  if (s.quirk.id === 'shy') r += 0.10;
  if (s.quirk.id === 'stubborn') r += 0.03;
  if (s.talent.id === 'social') r -= 0.12;
  if (s.talent.id === 'lucky') r -= 0.03;
  if (friend.archetype === 'trickster') r += 0.04;
  return clamp(r, 0.05, 1.5);
}

function familyRisk() {
  const s = state;
  const fam = s.family;
  let r = (100 - fam.harmony) / 100 * 0.70
        + Math.max(0, fam.expectation - 62) / 100 * 0.90
        + (100 - s.familyRel) / 100 * 0.25
        + (s.stats.stress > 60 ? 0.15 : 0)
        + (s.stats.mood < 40 ? 0.15 : 0);
  if (s.quirk.id === 'sensitive') r += 0.06;
  if (s.talent.id === 'lucky') r -= 0.04;
  return clamp(r, 0.05, 1.5);
}

function placeRisk(place) {
  const s = state;
  let r = place.riskBase
        + (95 - s.stats.body) / 100 * 0.25
        + (s.stats.mood < 40 ? 0.15 : 0)
        + (s.stats.stress > 70 ? 0.08 : 0);
  if (place.fit.includes(s.personality.id)) r -= 0.08;
  if (place.misfit.includes(s.personality.id)) r += 0.10;
  if (s.talent.id === 'lucky') r -= 0.04;
  return clamp(r, 0.05, 1.5);
}

function riskInfo(r) {
  if (r < 0.45) return { label: '低', cls: 'risk-low', key: 'low' };
  if (r < 0.8) return { label: '中', cls: 'risk-mid', key: 'mid' };
  return { label: '高', cls: 'risk-high', key: 'high' };
}

function eventWeight(e, risk) {
  const base = e.weight || 8;
  const lucky = state.talent.id === 'lucky';
  const v = e.valence || 0;
  if (v < 0) return base * (0.08 + Math.pow(risk, 1.5) * 1.6) * (lucky ? 0.85 : 1);
  if (v > 0) return base * (1.45 - risk * 0.5) * (lucky ? 1.15 : 1);
  return base * (1.05 - risk * 0.18) * (lucky ? 1.04 : 1);
}

function safeWhen(e, s, ctx) {
  if (!e.when) return true;
  try { return !!e.when(s, ctx); } catch (err) { return false; }
}

function pickEvent(type, ctx) {
  const s = state;
  const c = ctx || {};
  const candidates = EVENTS.filter(e => {
    if (e.type !== type) return false;
    if (e.minGrade != null && s.grade < e.minGrade) return false;
    if (e.maxGrade != null && s.grade > e.maxGrade) return false;
    if (type === 'place' && (!c.place || e.place !== c.place.id)) return false;
    return safeWhen(e, s, c);
  });
  if (!candidates.length) return null;

  const recent = new Set((s.recentEvents || []).slice(-8));
  let pool = candidates.filter(e => !recent.has(e.id));
  if (!pool.length) pool = candidates;

  let risk = 0.5;
  if (type === 'friend' && c.friend) risk = friendRisk(c.friend);
  else if (type === 'family') risk = familyRisk();
  else if (type === 'place' && c.place) risk = placeRisk(c.place);

  const weights = pool.map(e => (type === 'study' ? (e.weight || 8) : eventWeight(e, risk)));
  const chosen = weightedPick(pool, weights);
  s.recentEvents.push(chosen.id);
  if (s.recentEvents.length > 14) s.recentEvents.splice(0, s.recentEvents.length - 14);
  return chosen;
}

/* ==========================================================================
   属性结算
   ========================================================================== */
function studyMult() {
  const s = state;
  let m = 1;
  if (s.talent.id === 'memory') m *= 1.2;
  if (s.quirk.id === 'procrast') m *= 0.9;
  if (s.quirk.id === 'playful') m *= 0.92;
  m *= (s.family.studyBonus || 1);
  if (s.stats.mood >= 70) m *= 1.08;
  else if (s.stats.mood <= 30) m *= 0.8;
  if (s.stats.stress >= 70) m *= 0.8;
  else if (s.stats.stress <= 30) m *= 1.03;
  // 身体是本钱：体质差，脑子转得慢、坐不住，学习效率打折；体质好则学得进
  if (s.stats.body < 38) m *= 0.78;
  else if (s.stats.body < 52) m *= 0.9;
  else if (s.stats.body >= 72) m *= 1.05;
  return clamp(m, 0.55, 1.5);
}

/**
 * 应用一次事件/反应的效果，返回【实际发生变化】的 diff 列表。
 * opts: { sourceType, friend }
 */
function applyEffects(raw, opts) {
  const s = state;
  const o = opts || {};
  const sourceType = o.sourceType || 'none';
  const friend = o.friend || null;
  const worked = Object.assign({}, raw);
  // 按周结算的事件/恢复要随“一学年的周数”缩放；期末考试与假期一年只有一次，不缩放
  const perTurn = sourceType !== 'exam' && sourceType !== 'vacation';
  const k = perTurn ? turnScale() : 1;

  // “坐不住”：每次学习事件额外 +1 压力
  if (sourceType === 'study' && s.quirk.id === 'fidget') {
    worked.stress = (worked.stress || 0) + 1;
  }

  const diffs = [];
  let wantedKnowledge = 0;
  let actualKnowledge = 0;

  for (const key of EFFECT_ORDER) {
    if (!(key in worked)) continue;
    let val = Number(worked[key]) || 0;
    if (val === 0) continue;

    // ---- 修正值 ----
    if (key === 'knowledge') {
      if (val > 0 && sourceType === 'study') {
        val = Math.max(1, Math.round(val * studyMult()));
      } else if (val > 0 && sourceType !== 'study' && s.stats.mood <= 25) {
        val = Math.max(1, Math.round(val * 0.8));
      }
      if (val > 0) wantedKnowledge += val;
    } else if (key === 'mood') {
      if (val < 0) {
        let m = 1;
        if (s.quirk.id === 'glass') m *= 1.3;
        val = -Math.max(1, Math.round(-val * m));
      } else {
        let m = 1;
        if (s.quirk.id === 'playful' && (sourceType === 'friend' || sourceType === 'place')) m *= 1.2;
        // 心情越好，再多开心一点就越难
        const moodFactor = clamp((100 - s.stats.mood) / 55, 0, 1) * 0.8 + 0.2;
        val = Math.max(1, Math.round(val * m * moodFactor));
      }
    } else if (key === 'stress') {
      if (val > 0) {
        let m = 1;
        if (s.talent.id === 'brave') m *= 0.75;
        if (s.quirk.id === 'stubborn') m *= 0.9;
        if (s.quirk.id === 'sensitive' && sourceType === 'family') m *= 1.3;
        val = Math.max(1, Math.round(val * m));
      }
    } else if (key === 'friendRel') {
      if (!friend) continue;
      if (val > 0) {
        let m = 1;
        if (s.talent.id === 'social') m *= 1.25;
        // 关系越亲近，再往上加就越难（也避免动辄满 100）
        const relFactor = relationFactor(friend.relation);
        val = Math.round(val * m * relFactor);
        if (val <= 0) continue;
      } else {
        let m = 1;
        if (s.quirk.id === 'stubborn') m *= 1.2;
        val = -Math.max(1, Math.round(-val * m));
      }
    } else if (key === 'familyRel') {
      if (val > 0) {
        const relFactor = relationFactor(s.familyRel);
        val = Math.round(val * relFactor);
        if (val <= 0) continue;
      }
    } else if (STAT_KEYS.includes(key)) {
      if (val > 0) {
        if (sourceType === 'place' && (key === 'body' || key === 'charm') && s.talent.id === 'sport') {
          val = Math.ceil(val * 1.3);
        }
        // 阶段上限（天赋型 = min(天赋最终上限, 阶段解锁)）；越靠近上限越难涨；越到高学段单次收益越小
        const cur = s.stats[key];
        const cap = statCapFor(s.finalCaps, key, s.grade);
        const room = cap - cur;
        if (room <= 0) {
          val = 0;
        } else {
          const soft = clamp(room / SOFT_ZONE, 0, 1);
          const expected = val * stageDecay(s.grade) * soft * k;
          val = Math.min(rollStatGain(expected), room); // 只会是整数 +1 / +2，最多长到上限
        }
      } else {
        // 负面效果：按点数扣整数，但不低于兜底值、也不低于 0
        const floor = statFloor(key);
        val = -Math.min(-val, Math.max(0, s.stats[key] - floor));
      }
      if (val === 0) continue;
    }

    // 学年结算：一年排多少周，决定单周只拿全年收益的几分之一（属性已在上面按整数换算过，这里只处理心情/关系等）
    if (k !== 1 && !STAT_KEYS.includes(key)) {
      val = round2(val * k);
      if (val === 0) continue;
    }

    // ---- 写入并记录实际变化 ----
    let applied = 0;
    if (key === 'knowledge') {
      const before = s.stats.knowledge;
      s.stats.knowledge = clamp(before + val, 0, 100);
      applied = s.stats.knowledge - before;
      if (val > 0) actualKnowledge += applied;
    } else if (STAT_KEYS.includes(key)) {
      const before = s.stats[key];
      const cap = statCapFor(s.finalCaps, key, s.grade);
      s.stats[key] = clamp(before + val, statFloor(key), Math.max(statFloor(key), cap));
      applied = s.stats[key] - before;
    } else if (key === 'mood' || key === 'stress') {
      const before = s.stats[key];
      s.stats[key] = clamp(before + val, 0, 100);
      applied = s.stats[key] - before;
    } else if (key === 'familyRel') {
      const before = s.familyRel;
      s.familyRel = clamp(before + val, 0, 100);
      applied = s.familyRel - before;
    } else if (key === 'friendRel' && friend) {
      const before = friend.relation;
      friend.relation = clamp(before + val, 0, 100);
      applied = friend.relation - before;
    }

    if (applied !== 0) diffs.push(makeDiff(key, applied));
  }

  // 学业已满 100 时，学习仍然要有增益：溢出部分转化为“融会贯通”，给期末加分（每学期最多 +8）
  if (sourceType === 'study' && wantedKnowledge > actualKnowledge && (wantedKnowledge - actualKnowledge >= 3) && s.stats.knowledge >= 100) {
    const beforeM = s.mastery || 0;
    const afterM = clamp(beforeM + 1, 0, 8);
    if (afterM > beforeM) {
      s.mastery = afterM;
      diffs.push(makeDiff('mastery', afterM - beforeM));
    }
  }

  return diffs;
}

/* ==========================================================================
   考试与家长反应
   ========================================================================== */
function ratingInfo(score) {
  if (score >= 90) return { label: '优秀', key: 'excellent', ring: '#df6a4c' };
  if (score >= 80) return { label: '良好', key: 'good', ring: '#4f7fa3' };
  if (score >= 70) return { label: '中等', key: 'fair', ring: '#c28727' };
  if (score >= 60) return { label: '及格', key: 'pass', ring: '#70655a' };
  return { label: '待努力', key: 'poor', ring: '#9c9082' };
}

function examComment(score, s) {
  let c;
  if (score >= 92) c = '基础扎实，思维灵活，继续保持这份专注。';
  else if (score >= 85) c = '学得扎实，要是再细心一点，还能更好。';
  else if (score >= 78) c = '中上水平，课堂参与积极，潜力很大。';
  else if (score >= 70) c = '中规中矩，基础知识还可以再牢一些。';
  else if (score >= 60) c = '勉强过关，错题要记得及时订正。';
  else c = '基础知识掌握得不够牢，上课要更专心一些。';
  if (s.stats.stress >= 65) c += ' 最近看起来有些疲惫，注意劳逸结合。';
  else if (s.stats.mood <= 32) c += ' 孩子最近心事有点重，家长多陪陪吧。';
  return c;
}

function buildReaction(score, s) {
  const fam = s.family;
  const target = 56 + fam.expectation * 0.34;
  const gap = score - target;
  const p = fam.singleParent ? '妈妈' : '爸妈';
  let type, effects, text;

  if (gap >= 6) {
    type = 'delight';
    effects = { familyRel: 6, mood: 5, stress: -3 };
    if (fam.remote) text = `视频电话那头，${p}笑得眼睛都眯起来了：“好样的！等我们回去，给你带新书包！”`;
    else if (fam.singleParent) text = `妈妈下班回来看到成绩单，疲惫的脸上一下子有了光：“好孩子，今晚给你做好吃的。”`;
    else if (fam.expectation >= 80) text = `爸妈反复看了两遍成绩单，难得没有提“下次要继续努力”，而是当场决定周末带你去吃顿好的。`;
    else text = `爸妈比你还高兴，把成绩单看了又看，爸爸一拍大腿：“今晚加菜！”`;
  } else if (gap >= -4) {
    type = 'ok';
    effects = { familyRel: 3, mood: 2, stress: -1 };
    if (fam.remote) text = `视频电话里，${p}点点头：“还行，别骄傲，在家听爷爷奶奶的话。”`;
    else if (fam.singleParent) text = `妈妈签完字，摸了摸你的头：“不错，继续保持，别让妈妈操心。”`;
    else if (fam.expectation >= 78) text = `爸妈点了点头：“这次还行，但别松懈，下次争取更好。”`;
    else text = `爸妈签完字，笑着摸了摸你的头：“不错，继续保持。”`;
  } else if (gap >= -13) {
    type = 'disappointed';
    effects = { familyRel: -3, mood: -4, stress: 4 };
    if (fam.remote) text = `视频电话里，${p}沉默了一会儿：“我们在外面辛苦，是希望你能争气一点。”`;
    else if (fam.singleParent) text = `妈妈下班回来，看到分数叹了口气：“妈妈没空天天盯着你，你自己要多上心啊。”`;
    else if (fam.expectation >= 78) text = `爸妈的眉头立刻皱了起来：“这个分数离我们的期望还差得远，心思都花到哪儿去了？”`;
    else text = `爸妈叹了口气：“怎么才考这点分？是不是最近太贪玩了？”`;
  } else {
    type = 'strict';
    effects = { familyRel: -5, mood: -6, stress: 6 };
    if (fam.remote) text = `电话那头安静了很久，久到你以为信号断了。${p}的声音有点哑：“我们不在你身边，你就这样对自己？”`;
    else if (fam.singleParent) text = `妈妈把成绩单看了很久，最后什么也没说，只是转身进了厨房。你宁愿她骂你两句。`;
    else if (fam.expectation >= 78) text = `家里气压一下子低到冰点。爸妈把成绩单放在桌上，沉默了很久才开口：“你自己说，这个成绩对得起谁？”`;
    else text = `爸妈看着成绩单，脸色越来越沉：“这个分数，你自己满意吗？”`;
  }
  return { type, text, effects, target: Math.round(target), gap: Math.round(gap) };
}

/* ==========================================================================
   存档
   ========================================================================== */
const SAVE_VERSION = 4;
function saveGame() {
  try {
    if (!state || !state.introDone || state.finished) return;
    localStorage.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, state }));
  } catch (err) { /* 本地文件或隐私模式下可能不可用，忽略即可 */ }
}
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    // 旧版存档（属性标度不同）直接作废，避免数值错乱
    if (!data || data.version !== SAVE_VERSION || !data.state) return null;
    const s = data.state;
    if (!s.introDone || s.finished || !s.stats || !Array.isArray(s.friends)) return null;
    if (!s.family || !s.personality || !s.talent || !s.quirk) return null;
    if (!s.finalCaps || typeof s.finalCaps !== 'object') return null;
    if (!s.yearCounts) s.yearCounts = { sport: 0, social: 0 };
    if (!(s.grade >= 1 && s.grade <= 6 && s.week >= 1 && s.week <= WEEKS_PER_GRADE)) return null;
    return s;
  } catch (err) { return null; }
}

function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (err) { /* ignore */ }
}

/* ==========================================================================
   游戏流程
   ========================================================================== */
function startNewGame() {
  clearModalState();
  state = null;
  pendingBirth = rollBirth();
  rerollsLeft = 2;
  closeModal();
  showScreen('birth');
  renderBirth();
}

function rerollBirth() {
  if (rerollsLeft <= 0) return;
  rerollsLeft -= 1;
  pendingBirth = rollBirth();
  renderBirth();
}

function backToStart() {
  pendingBirth = null;
  clearModalState();
  closeModal();
  showScreen('start');
  refreshStart();
}

function acceptBirth() {
  if (!pendingBirth) return;
  state = createInitialState(pendingBirth);
  pendingBirth = null;
  closeModal();
  showScreen('game');
  renderGame();
  openIntroModal();
}

function continueGame() {
  const saved = loadSave();
  if (!saved) {
    refreshStart();
    showToast('没有找到可以继续的存档');
    return;
  }
  clearModalState();
  state = saved;
  pendingBirth = null;
  closeModal();
  showScreen('game');
  renderGame();
  showToast('欢迎回来，继续你的人生');
  if (typeof maybeShowOnboarding === 'function') maybeShowOnboarding();
}

function clearModalState() {
  pending = null;
}

function spendStamina(cost) {
  state.stamina = Math.max(0, state.stamina - cost);
}

function doDirectAction(type) {
  if (!state || pending) return;
  const cost = ACTION_META[type].cost;
  if (state.stamina < cost) {
    showToast('体力不够啦，先结束本周休息一下');
    return;
  }
  spendStamina(cost);
  beginEvent(type, { cost });
}

function openFriendChooser() {
  if (!state || pending) return;
  if (state.stamina < ACTION_META.friend.cost) {
    showToast('体力不够啦，先结束本周休息一下');
    return;
  }
  pending = { kind: 'chooser-friend' };
  setModal(renderFriendChooser(), { friend: true });
}

function openPlaceChooser() {
  if (!state || pending) return;
  if (state.stamina < 2) {
    showToast('体力不够啦，先结束本周休息一下');
    return;
  }
  pending = { kind: 'chooser-place' };
  setModal(renderPlaceChooser(), { friend: true });
}

function pickFriend(friendId) {
  if (!pending || pending.kind !== 'chooser-friend') return;
  const friend = state.friends.find(f => f.id === friendId);
  if (!friend) return;
  const cost = ACTION_META.friend.cost;
  if (state.stamina < cost) {
    showToast('体力不够啦，先结束本周休息一下');
    return;
  }
  spendStamina(cost);
  beginEvent('friend', { friend, cost });
}

function pickPlace(placeId) {
  if (!pending || pending.kind !== 'chooser-place') return;
  const place = PLACES.find(p => p.id === placeId);
  if (!place) return;
  if (state.grade < place.minGrade) {
    showToast(`${place.name}要到${GRADE_NAMES[place.minGrade]}才开放`);
    return;
  }
  if (state.stamina < place.cost) {
    showToast('体力不够去这里，先结束本周休息一下');
    return;
  }
  spendStamina(place.cost);
  beginEvent('place', { place, cost: place.cost });
}

function beginEvent(type, extra) {
  const ctx = Object.assign({}, extra, { cost: extra.cost });
  const event = pickEvent(type, ctx);
  if (!event) {
    state.stamina = clamp(state.stamina + extra.cost, 0, state.maxStamina);
    showToast('这个行动暂时没有可用的事件');
    pending = null;
    closeModal();
    renderGame();
    return;
  }
  state.totals[type] = (state.totals[type] || 0) + 1;
  // 年度活力计数：公园/球场算运动；朋友、家人、出门逛都算社交（决定年末体质、魅力会不会回落）
  if (!state.yearCounts) state.yearCounts = { sport: 0, social: 0 };
  if (type === 'place' && extra.place && SPORT_PLACES.includes(extra.place.id)) state.yearCounts.sport += 1;
  if (type === 'friend' || type === 'family' || type === 'place') state.yearCounts.social += 1;
  pending = {
    kind: 'event', event, ctx, phase: 'intro',
    sourceType: type, cost: extra.cost, isIntro: false
  };
  renderEventModal();
}

function openIntroModal() {
  pending = {
    kind: 'event', event: INTRO_EVENT, ctx: {}, phase: 'intro',
    sourceType: 'milestone', cost: 0, isIntro: true
  };
  renderEventModal();
}

/**
 * 「看发挥」选项：成功率由属性决定（可看单项或两项平均），运气/大心脏天赋有加成。
 * g: { stat, stat2, base, span, min, max }
 */
function gambleChance(g) {
  const s = state;
  if (!g) return 0.5;
  let stat = STAT_BASE;
  const has1 = g.stat && s.stats[g.stat] != null;
  const has2 = g.stat2 && s.stats[g.stat2] != null;
  if (has1 && has2 && g.stat !== g.stat2) stat = (s.stats[g.stat] + s.stats[g.stat2]) / 2;
  else if (has1) stat = s.stats[g.stat];
  else if (has2) stat = s.stats[g.stat2];
  let p = (g.base != null ? g.base : 0.5) + (stat - STAT_BASE) * (g.span != null ? g.span : 0.012);
  if (s.talent.id === 'lucky') p += 0.06;
  if (s.talent.id === 'brave' && (g.stat === 'will' || g.stat2 === 'will')) p += 0.05;
  return clamp(p, g.min != null ? g.min : 0.15, g.max != null ? g.max : 0.9);
}

function gambleStatLabel(g) {
  if (!g) return '手气';
  const keys = [g.stat, g.stat2].filter(k => k && EFFECT_META[k]);
  if (!keys.length) return '手气';
  return [...new Set(keys)].map(k => EFFECT_META[k].label).join('+');
}

function onChoose(idx) {
  if (!pending || pending.kind !== 'event' || pending.phase !== 'intro') return;
  const ev = pending.event;
  if (!ev.choices || !ev.choices[idx]) return;
  const ch = ev.choices[idx];
  if (ch.gamble) {
    const g = ch.gamble;
    const chance = gambleChance(g);
    const success = Math.random() < chance;
    const branch = success ? g.success : g.fail;
    pending.gamble = { success, chance, statName: gambleStatLabel(g) };
    finalizeEvent(branch.effects, branch.result);
    return;
  }
  finalizeEvent(ch.effects, ch.result);
}

function onReveal() {
  if (!pending || pending.kind !== 'event' || pending.phase !== 'intro') return;
  const ev = pending.event;
  if (!ev.auto) return;
  finalizeEvent(ev.effects, ev.result);
}

function finalizeEvent(effects, resultText) {
  const diffs = applyEffects(effects, {
    sourceType: pending.sourceType,
    friend: pending.ctx.friend || null
  });
  pending.phase = 'outcome';
  pending.resultText = resultText;
  pending.diffs = diffs;

  if (!pending.isIntro) {
    const fullText = fmt(resultText, pending.ctx);
    state.weekLog.push({
      type: pending.sourceType,
      eventId: pending.event.id,
      icon: pending.event.icon,
      title: pending.event.title,
      summary: brief(fullText, 46),
      diffs: diffs,
      valence: pending.event.valence || 0
    });
  }
  renderEventModal();
}

function onContinueEvent() {
  if (!pending || pending.kind !== 'event' || pending.phase !== 'outcome') return;
  const wasIntro = !!pending.isIntro;
  pending = null;
  closeModal();

  if (wasIntro) {
    state.introDone = true;
    renderGame();
    saveGame();
    showToast('一年级开学啦，第一周开始 ⚡');
    if (typeof maybeShowOnboarding === 'function') maybeShowOnboarding();
  } else {
    renderGame();
    saveGame();
    if (state.stamina < 2) {
      showToast(state.week === WEEKS_PER_GRADE ? '本周体力用完了，结束本周迎接期末吧' : '体力用完了，结束本周休息一下');
    } else if (state.stamina === 2) {
      showToast('只剩 2 点体力啦，还可以找朋友、陪家人或逛逛小卖部');
    }
  }
}

function archiveWeek() {
  if (!state.weekLog.length) return;
  state.history.push({
    grade: state.grade,
    week: state.week,
    entries: state.weekLog.slice()
  });
}

/**
 * 病倒判定：一周里学习 3 次及以上 + 体质偏低时，有概率感冒。
 * 返回 { chip } 或 null。会写入本周足迹，方便回看。
 */
function maybeFallSick(s) {
  const studies = (s.weekLog || []).filter(e => e.type === 'study').length;
  if (studies < 3) return null;
  const body = s.stats.body;
  if (body >= 45) return null;
  const chance = clamp(0.12 + (45 - body) / 90 + (studies - 3) * 0.07, 0, 0.6);
  if (Math.random() >= chance) return null;
  const before = body;
  const floor = statFloor('body');
  s.stats.body = Math.max(floor, body - 1);
  s.stats.mood = clamp(s.stats.mood - 4, 0, 100);
  const dB = s.stats.body - before;
  const diffMood = -4;
  const entry = {
    type: 'milestone',
    eventId: 'sick',
    icon: '🤒',
    title: '硬学出病了',
    summary: `这一周连着学了 ${studies} 次，本来就偏低的体质扛不住了，你感冒了。`,
    diffs: [makeDiff('body', dB), makeDiff('mood', diffMood)].filter(Boolean),
    valence: -1
  };
  s.weekLog.push(entry);
  return { chip: `体质 ${signed(dB)}、心情 ${signed(diffMood)}` };
}

function onEndWeek() {
  if (!state || pending) return;
  const s = state;

  if (s.week < WEEKS_PER_GRADE) {
    archiveWeek();
    s.weeksPlayed = (s.weeksPlayed || 0) + 1;

    // 周末恢复（和成长一样按学年周数缩放：周数排得越密，每周恢复得越少）
    const rec = round2(2 * turnScale());
    s.stats.stress = clamp(s.stats.stress - rec, 0, 100);
    let extra = '';
    if (s.stats.stress >= 80) {
      s.stats.mood = clamp(s.stats.mood - rec, 0, 100);
      extra = `；压力太大，心情 -${rec}`;
    } else if (s.stats.mood < 45) {
      s.stats.mood = clamp(s.stats.mood + rec, 0, 100);
      extra = `；好好休息，心情 +${rec}`;
    }

    // 体质差还硬学：可能病倒（体质 -1、心情 -4，下周体力 -2）
    const sick = maybeFallSick(s);

    s.week += 1;
    s.weekLog = [];
    s.stamina = sick ? Math.max(4, s.maxStamina - 2) : s.maxStamina;
    renderGame();
    saveGame();
    showToast(sick
      ? `第 ${s.week} 周开始 · 🤒 你病倒了：${sick.chip}，这周体力只有 ${s.stamina}`
      : `第 ${s.week} 周开始 · 体力回满，压力 -${rec}${extra}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  // 第 10 周结束：期末考试
  archiveWeek();
  s.weeksPlayed = (s.weeksPlayed || 0) + 1;
  startExam();
}

/* 期末考试：分数构成。属性基准随标度上调（STAT_BASE），权重相应减小，保证分数仍在 0–100 */
const EXAM_BASE = 26;
const EXAM_K_KNOW = 0.5;
const EXAM_K_INTEL = 0.12;
const EXAM_K_WILL = 0.09;
const EXAM_K_MOOD = 0.06;
const EXAM_FREE_STRESS = 55;
const EXAM_K_STRESS = 0.14;

function examParts(s) {
  const masteryPart = clamp(Math.round(s.mastery || 0), 0, 8);
  const kPart = Math.round(Math.min(100, s.stats.knowledge) * EXAM_K_KNOW);
  const iPart = Math.round((s.stats.intel - STAT_BASE) * EXAM_K_INTEL);
  const wPart = Math.round((s.stats.will - STAT_BASE) * EXAM_K_WILL);
  const mPart = Math.round((s.stats.mood - 50) * EXAM_K_MOOD);
  const stPart = -Math.round(Math.max(0, s.stats.stress - EXAM_FREE_STRESS) * EXAM_K_STRESS);
  const tPart = s.talent.id === 'brave' ? 3 : 0;
  const base = EXAM_BASE;
  const total = base + masteryPart + kPart + iPart + wPart + mPart + stPart + tPart;
  return { base, masteryPart, kPart, iPart, wPart, mPart, stPart, tPart, total };
}

function startExam() {
  const s = state;
  const parts = examParts(s);
  const luckPart = randInt(-4, 4) + (s.talent.id === 'lucky' ? 1 : 0);
  const raw = parts.total + luckPart;
  const score = clamp(Math.round(raw), 0, 100);
  const rating = ratingInfo(score);
  const rank = Math.max(1, Math.min(CLASS_SIZE, Math.round(CLASS_SIZE + 1 - Math.pow(score / 100, 1.35) * (CLASS_SIZE - 1))));
  const comment = examComment(score, s);
  const reaction = buildReaction(score, s);

  const reactionDiffs = applyEffects(reaction.effects, { sourceType: 'exam' });
  const vacationDiffs = applyEffects({ mood: 5, stress: -8 }, { sourceType: 'vacation' });

  const record = {
    grade: s.grade,
    score,
    rating: rating.label,
    ratingKey: rating.key,
    rank,
    comment,
    reactionType: reaction.type,
    reactionText: reaction.text
  };
  s.exams.push(record);
  s.stats.knowledge = 0;
  s.mastery = 0;

  // 新学期的新朋友：二年级新同桌、四年级转学生
  let newFriend = null;
  let newFriendNote = '';
  if (s.grade === 1) {
    newFriend = makeFriend(s, '二年级新同桌');
    s.friends.push(newFriend);
    const a = archetypeOf(newFriend);
    newFriendNote = `新学期，${newFriend.name}（${a.icon} ${a.name}）会成为你的新同桌。`;
  } else if (s.grade === 3) {
    newFriend = makeFriend(s, '四年级转学生');
    s.friends.push(newFriend);
    const a = archetypeOf(newFriend);
    newFriendNote = `新学期，班里转来一位新同学 ${newFriend.name}（${a.icon} ${a.name}）。`;
  }

  pending = {
    kind: 'exam',
    record,
    reaction,
    reactionDiffs,
    vacationDiffs,
    breakdown: Object.assign({}, parts, { luckPart }),
    newFriend,
    newFriendNote,
    nextGrade: s.grade < 6 ? s.grade + 1 : null
  };

  renderExamModal();
}

function onExamContinue() {
  if (!pending || pending.kind !== 'exam') return;
  const ex = pending;
  pending = null;
  closeModal();

  if (ex.record.grade === 6) {
    finishGame();
    return;
  }

  const oldStage = stageIndex(state.grade);
  const oldCaps = {};
  for (const k of STAT_KEYS) oldCaps[k] = statCapFor(state.finalCaps, k, state.grade);
  state.grade += 1;
  state.age = (state.age || AGE_START) + 1;

  // 长大一岁：年龄退化（成年后才有） + 年度活力结算（今年运动/社交太少，体质、魅力向兜底值回落）
  const ageDiffs = applyAging(state);
  const neglectDiffs = applyNeglect(state);
  state.yearCounts = { sport: 0, social: 0 };
  state.week = 1;
  state.stamina = state.maxStamina;
  state.weekLog = [];
  state.recentEvents = [];
  state.stats.knowledge = 0;
  state.mastery = 0;

  renderGame();
  showScreen('game');
  saveGame();
  // 提示：哪些属性解锁了新上限 + 今年的自然变化（退化 / 活力回落）
  const unlockedNow = STAT_KEYS.filter(k => statCapFor(state.finalCaps, k, state.grade) !== oldCaps[k]);
  const changes = ageDiffs.concat(neglectDiffs);
  let msg = `升入${GRADE_NAMES[state.grade]}`;
  if (unlockedNow.length) {
    const list = unlockedNow.map(k => `${STAT_META[k].label} ${statCapFor(state.finalCaps, k, state.grade)}`).join(' · ');
    msg += ` · 阶段上限解锁：${list} 🎉`;
    if (unlockedNow.includes('crystal')) msg += '（晶体智力开启）';
  }
  for (const d of changes) {
    msg += ` · ${d.reason ? d.reason + '，' : '年龄增长，'}${d.label} ${signed(d.delta)}`;
  }
  showToast(msg);
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function finishGame() {
  if (!state) return;
  state.finished = true;
  clearSave();
  clearModalState();
  closeModal();
  renderEnd();
  showScreen('end');
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function onNewLife() {
  startNewGame();
}

function openTimeline() {
  if (!state) return;
  pending = { kind: 'timeline' };
  setModal(renderTimelineModal(), { wide: true });
}

function openRestartConfirm() {
  if (!state) return;
  pending = { kind: 'confirm' };
  setModal(renderRestartConfirm(), { narrow: true });
}

function onConfirmRestart() {
  clearSave();
  state = null;
  pending = null;
  closeModal();
  startNewGame();
}

/* ==========================================================================
   毕业画像
   ========================================================================== */
function buildGraduation(s) {
  const scores = s.exams.map(e => e.score);
  const avg = scores.length ? Math.round(mean(scores)) : 0;
  const best = s.exams.reduce((a, e) => (!a || e.score > a.score ? e : a), null);
  const avgRel = s.friends.length ? Math.round(mean(s.friends.map(f => f.relation))) : 0;
  const topFriend = s.friends.slice().sort((a, b) => b.relation - a.relation)[0] || null;
  const totals = s.totals || { study: 0, friend: 0, family: 0, place: 0 };
  const core = s.stats;

  let title = '闪闪发光的小学生';
  if (avg >= 88 && core.intel >= 66) title = '文曲星下凡';
  else if (CORE_KEYS.every(k => core[k] >= 52) && avg >= 80) title = '六边形小学生';
  else if (avg >= 86 && core.intel >= 62) title = '小学霸';
  else if (avgRel >= 68 && (totals.friend || 0) >= 20) title = '孩子王';
  else if (s.familyRel >= 85) title = '家里的小太阳';
  else if (core.body >= 66) title = '操场小霸王';
  else if (core.charm >= 72) title = '人群里的发光体';
  else if (s.stats.mood >= 70 && s.stats.stress <= 45) title = '快乐小狗';
  else if (avg >= 80) title = '稳步前进的小学霸';

  const tags = [];
  const addTag = (icon, text) => { if (!tags.some(t => t.text === text)) tags.push({ icon, text }); };
  if (avg >= 88) addTag('🏆', '学霸预备役');
  else if (avg >= 78) addTag('📈', '稳步前进');
  else if (avg >= 64) addTag('🌱', '潜力股');
  else addTag('🐢', '大器晚成');

  if (avgRel >= 68) addTag('🤝', '社交小达人');
  else if (s.friends.length && s.friends.every(f => f.relation >= 55)) addTag('👭', '重情重义');
  else if (s.friends.some(f => f.relation < 35)) addTag('🧩', '友情的必修课');
  else addTag('🤝', '认真交朋友');

  if (s.familyRel >= 80) addTag('🏠', '家里的小太阳');
  else if (s.familyRel >= 62) addTag('🍲', '恋家的小孩');

  if (core.body >= 66) addTag('🏃', '操场小霸王');
  else if (core.body >= 55) addTag('🌿', '活力满满');

  if (core.intel >= 68) addTag('🧠', '小诸葛');
  else if (core.intel >= 60) addTag('📚', '爱动脑筋');

  if (core.will >= 76) addTag('🧗', '坚持小达人');
  if (core.charm >= 72) addTag('✨', '人群焦点');
  if (s.stats.mood >= 68 && s.stats.stress <= 45) addTag('🌈', '心态超好');
  if ((totals.study || 0) >= 30) addTag('📖', '课桌前的钉子户');
  if ((totals.place || 0) >= 18) addTag('🗺️', '闲不住的探索家');
  if ((totals.family || 0) >= 16) addTag('🍚', '顾家小能手');
  if ((totals.friend || 0) >= 16) addTag('🎈', '聚会发起人');
  if (s.exams.length >= 6 && s.exams[5].score > s.exams[0].score + 8) addTag('🚀', '越到后面越猛');

  const topTotal = Math.max(totals.study || 0, totals.friend || 0, totals.family || 0, totals.place || 0);
  let focusWord = '认真生活';
  if (topTotal > 0) {
    if (totals.study === topTotal) focusWord = '把最多的时间留给了课桌';
    else if (totals.friend === topTotal) focusWord = '把最多的时间留给了朋友';
    else if (totals.family === topTotal) focusWord = '把最多的时间留给了家人';
    else focusWord = '把最多的时间留给了外面的世界';
  }

  const summary = `${s.name}的小学六年，从「${s.family.name}」出发，${focusWord}，最后长成了「${title}」。` +
    (best ? ` 最亮的一刻，是${GRADE_NAMES[best.grade]}期末考试考出 ${best.score} 分的那天。` : '');

  return { avg, best, avgRel, topFriend, totals, title, tags: tags.slice(0, 4), summary, focusWord };
}
