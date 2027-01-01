/* ==========================================================================
   人生模拟器 · 核心逻辑：出生、属性、事件权重、结算、考试、存档
   ========================================================================== */

'use strict';

// 五维（小学到中学的面板常驻） + 能力属性（大学 / 工作后逐项解锁）
const CORE_KEYS = ['intel', 'body', 'eq', 'charm', 'will'];
const ABILITY_KEYS = ['pro', 'create', 'craft', 'biz'];
const STAT_KEYS = ['intel', 'body', 'eq', 'charm', 'will', 'pro', 'create', 'craft', 'biz'];

const STAT_META = {
  intel:   { key: 'intel',   label: '智力', icon: '🧠', color: '#4f7fa3', soft: '#e3eff6',
             note: '流体智力：处理新问题、推理和记忆的速度。儿童期长得最快，青春期后放缓，20 岁出头见顶，之后缓慢回落。' },
  body:    { key: 'body',    label: '体质', icon: '💪', color: '#5c886c', soft: '#e3efe2',
             note: '天赋固定最终上限。常运动才保得住：一年运动太少会回落（有兜底值）；体质差时学习效率打折，硬学还容易生病。' },
  eq:      { key: 'eq',      label: '情商', icon: '🫶', color: '#d97958', soft: '#fbe7df',
             note: '动态值，没有天赋上限：每个阶段的上限人人一样，起跑线看家庭与性格。越活越明白，很晚才回落。' },
  charm:   { key: 'charm',   label: '魅力', icon: '✨', color: '#c28727', soft: '#f9ecd0',
             note: '天赋固定最终上限。越活跃、越被看见越能保持；长期不社交会回落（有兜底值）。' },
  will:    { key: 'will',    label: '毅力', icon: '🧗', color: '#7a5a7d', soft: '#efe6f0',
             note: '动态值，没有天赋上限：每个阶段的上限人人一样，起跑线看家庭与性格。' },
  pro:     { key: 'pro',     label: '专业力', icon: '📐', color: '#4f7fa3', soft: '#e3eff6', locked: true,
             note: '把专业知识用出来的能力。大学后解锁：学什么专业，就更擅长什么。' },
  create:  { key: 'create',  label: '创造力', icon: '🎨', color: '#c28727', soft: '#f9ecd0', locked: true,
             note: '审美、点子，把想法做成东西的本事。大学后解锁，长期积累。' },
  craft:   { key: 'craft',   label: '手艺', icon: '🔧', color: '#5c886c', soft: '#e3efe2', locked: true,
             note: '动手实操、把事做漂亮的本事。工作后解锁，靠练、靠经验。' },
  biz:     { key: 'biz',     label: '经营力', icon: '💼', color: '#d97958', soft: '#fbe7df', locked: true,
             note: '买卖、管理、让事情转起来的能力。工作后解锁，做生意、带团队都用得上。' }
};

const EFFECT_META = {
  knowledge: { label: '学业', icon: '📖' },
  intel:     { label: '智力', icon: '🧠' },
  body:      { label: '体质', icon: '💪' },
  eq:        { label: '情商', icon: '🫶' },
  charm:     { label: '魅力', icon: '✨' },
  will:      { label: '毅力', icon: '🧗' },
  pro:       { label: '专业力', icon: '📐' },
  create:    { label: '创造力', icon: '🎨' },
  craft:     { label: '手艺', icon: '🔧' },
  biz:       { label: '经营力', icon: '💼' },
  mood:      { label: '心情', icon: '😊' },
  stress:    { label: '压力', icon: '😮‍💨' },
  familyRel: { label: '家人亲密', icon: '🏠' },
  friendRel: { label: '朋友好感', icon: '🤝' },
  mastery:   { label: '融会贯通', icon: '🎯' },
  pocket:    { label: '零花钱', icon: '🪙' },
  academic:  { label: '学业力', icon: '📚' },
  skillExp:  { label: '技艺力', icon: '🏅' },
  finExp:    { label: '财商力', icon: '🪙' },
  socialExp: { label: '协作力', icon: '🤝' },
  wellExp:   { label: '身心力', icon: '💪' }
};

const EFFECT_ORDER = ['knowledge', 'intel', 'body', 'eq', 'charm', 'will', 'pro', 'create', 'craft', 'biz', 'mood', 'stress', 'familyRel', 'friendRel'];

/* ---------- 成长规则：属性按“天赋 / 动态”分两类，上限各不相同 ----------
 * 标度是 0–200 的能力尺（60–80 普通人，100 很优秀的成年人，140+ 拔尖，180–200 极少有人企及）。
 *   · 天赋型（智力 / 体质 / 魅力）：出生时就固定“最终上限”，抽到多少就是多少——
 *     上限越高 = 这方面天赋越好；再被阶段解锁表卡住，升入下一学段才继续往天赋上限长。
 *   · 动态型（情商 / 毅力 / 能力属性）：没有天赋之说，每个阶段的上限人人相同，
 *     只是起跑线不同（家庭、性格给的初始值不一样）。
 *   · 能力属性（长大后解锁）：
 *       大学 —— 专业力（学什么专业就更擅长什么）、创造力（审美与点子）
 *       工作 —— 手艺（动手实操）、经营力（买卖与管理）
 *     工作后还会按行业积累「行业经验」（IT / 医疗 / 教育 / 制造 / 餐饮 / 文创 / 商贸…）。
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
const FINAL_CAP_DYNAMIC = STAGE_CAPS[STAGE_CAPS.length - 1]; // 情商 / 毅力 / 能力属性的最终上限（人人一样）
// 能力属性在哪个学段解锁：大学（学段 3）→ 专业力 / 创造力；工作（学段 4）→ 手艺 / 经营力
const ABILITY_UNLOCK = { pro: 3, create: 3, craft: 4, biz: 4 };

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
  eq:      { peak: 58, rate: 0.25 }, // 情商：越活越明白，很晚才退化
  pro:     { peak: 52, rate: 0.25 }, // 专业力：经验越攒越厚，晚年才回落
  create:  { peak: 38, rate: 0.4 },  // 创造力：中年后慢慢收
  craft:   { peak: 45, rate: 0.45 }, // 手艺：熟能生巧，但体力跟不上了会退
  biz:     { peak: 55, rate: 0.25 }  // 经营力：越做越精，很晚才回落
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
/** 能力属性的解锁学段（未解锁返回 0） */
function unlockStageFor(key) { return ABILITY_UNLOCK[key] != null ? ABILITY_UNLOCK[key] : 0; }
/** 当前阶段上限：天赋型 = min(天赋最终上限, 阶段解锁)；情商 / 毅力 = 阶段解锁；能力属性未到解锁学段前为 0 */
function statCapFor(caps, key, grade) {
  const unlock = stageUnlock(grade);
  if (ABILITY_KEYS.includes(key)) {
    return stageIndex(grade) >= ABILITY_UNLOCK[key] ? unlock : 0;
  }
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
    if (ABILITY_KEYS.includes(key) && statCapFor(s.finalCaps, key, s.grade) <= 0) continue;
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
    if (key === 'parent') return (ctx && ctx.parent) || (state && state.family && state.family.singleParent ? '妈妈' : '爸妈');
    if (key === 'bmonth') return state && state.birthday ? state.birthday.month : '';
    if (key === 'bday') return state && state.birthday ? state.birthday.day : '';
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
   生活系统 2.0：零花钱 / 物品 / 心愿（欲望） / 情绪 / 倾诉 / 朋友帮忙
   ========================================================================== */
function hasItem(s, id) { return !!(s && s.items && s.items.includes(id)); }
function itemById(id) { return ITEMS.find(i => i.id === id) || null; }
function hobbyById(id) { return HOBBIES.find(h => h.id === id) || null; }
function ownedHobbies(s) { return HOBBIES.filter(h => hasItem(s, h.item)); }
function weekKey(s) { return `${s.grade}-${s.week}`; }

/** 每周零花钱：按家庭经济发放；家人亲密高会多给一点，关系差会克扣 */
function weeklyAllowance(s) {
  const base = ALLOWANCE_BY_ECONOMY[s.family.economy] || 0;
  if (base <= 0) return 0;
  let out = base;
  if (s.familyRel >= 80) out += 1;
  if (s.familyRel < 45) out = Math.max(0, out - 1);
  // 欠债时家里先扣下一部分零花钱抵债
  if ((s.finance && s.finance.debt || 0) > 0) out = Math.max(0, out - Math.min(3, s.finance.debt));
  return out;
}

/* ---------- 情绪困扰 ---------- */
const EMOTIONS = {
  sad:     { id: 'sad',     label: '难过', icon: '😢', color: '#4f7fa3', study: 0.92, risk: 0.04, recover: 0.5,
             desc: '心里堵得慌：学习效率 ×0.92，周末心情恢复减半。' },
  angry:   { id: 'angry',   label: '生气', icon: '😠', color: '#df6a4c', study: 0.95, risk: 0.08,
             desc: '看谁都不顺眼：学习效率 ×0.95，朋友 / 家人更容易起摩擦。' },
  anxious: { id: 'anxious', label: '焦虑', icon: '😰', color: '#7a5a7d', study: 0.93, risk: 0.03, weeklyStress: 2,
             desc: '心里七上八下：学习效率 ×0.93，每周压力还会 +2。' }
};
const EMOTION_KEYS = ['sad', 'angry', 'anxious'];

function grantEmotion(s, type) {
  if (!EMOTIONS[type]) type = pickOne(EMOTION_KEYS);
  s.emotions = s.emotions || [];
  const ex = s.emotions.find(e => e.type === type);
  if (ex) { ex.weeksLeft = 2; return { type, isNew: false }; }
  if (s.emotions.length >= 2) return null;
  s.emotions.push({ type, weeksLeft: 2 });
  return { type, isNew: true };
}
function removeEmotion(s, type) {
  const n = s.emotions.length;
  s.emotions = s.emotions.filter(e => e.type !== type);
  return s.emotions.length !== n;
}
function emotionStudyMult(s) {
  let m = 1;
  for (const e of s.emotions || []) {
    const d = EMOTIONS[e.type];
    if (d && d.study) m *= d.study;
  }
  return m;
}
function emotionRisk(s) {
  return (s.emotions || []).reduce((a, e) => a + ((EMOTIONS[e.type] && EMOTIONS[e.type].risk) || 0), 0);
}

/* ---------- 心愿（欲望）：每两周一个，不受控制 ---------- */
function wishPool(s) {
  const allow = weeklyAllowance(s);
  return WISH_TEMPLATES.filter(w => {
    if (w.minGrade && s.grade < w.minGrade) return false;
    if (w.kind === 'place') {
      const p = PLACES.find(x => x.id === w.target);
      if (!p || s.grade < p.minGrade) return false;
    }
    if (w.kind === 'item') {
      const it = itemById(w.target);
      if (!it) return false;
      if (it.kind === 'hobby' && hasItem(s, it.id)) return false; // 已经有了，不用再许愿买
      if (it.price > s.pocket + allow * 3 + 5) return false;      // 两三周内买不起的不出现
    }
    if (w.kind === 'hobby' && !hasItem(s, w.needItem)) return false;
    return true;
  });
}
function newWish(s, forceId) {
  let tpl = forceId ? WISH_TEMPLATES.find(w => w.id === forceId) : null;
  if (!tpl) {
    const pool = wishPool(s).filter(w => w.id !== s.lastWishId);
    const use = pool.length ? pool : wishPool(s);
    if (!use.length) { s.wish = null; return null; }
    tpl = pickOne(use);
  }
  s.wishDoneInfo = null;
  s.wish = {
    id: tpl.id, kind: tpl.kind, target: tpl.target || null,
    icon: tpl.icon, title: tpl.title, desc: tpl.desc, how: tpl.how,
    weeksLeft: 2, bornGrade: s.grade, bornWeek: s.week
  };
  s.lastWishId = tpl.id;
  return s.wish;
}
function wishMatches(w, type, extra) {
  if (!w) return false;
  const ex = extra || {};
  if (w.kind === 'place') return type === 'place' && !!ex.place && ex.place.id === w.target;
  if (w.kind === 'friend') return type === 'friend';
  if (w.kind === 'family') return type === 'family';
  if (w.kind === 'hobby') return type === 'hobby' && !!ex.hobby && ex.hobby.id === w.target;
  if (w.kind === 'item') return type === 'purchase' && !!ex.item && ex.item.id === w.target;
  return false;
}
/** 某个行动完成了当前心愿 → 发奖励；返回 { diffs, title, icon } 或 null */
function trySatisfyWish(s, type, extra) {
  const w = s.wish;
  if (!w || !wishMatches(w, type, extra)) return null;
  const diffs = applyEffects({ mood: 9, stress: -8 }, { sourceType: 'wish' });
  s.wish = null;
  s.wishCooldown = 2;
  s.wishDone = (s.wishDone || 0) + 1;
  s.wishDoneInfo = { title: w.title, icon: w.icon, weekKey: weekKey(s) };
  s.weekLog.push({
    type: 'milestone', eventId: 'wish_done', icon: '✨',
    title: `心愿达成：${w.title}`,
    summary: `想做的事终于做到了，心里那点惦记落了地，整个人都轻快起来。`,
    diffs, valence: 1
  });
  return { diffs, title: w.title, icon: w.icon };
}

/* ---------- 倾诉：找家人 / 找朋友聊聊情绪困扰 ---------- */
function talkChance(target) {
  const s = state;
  if (!target) return 0;
  if (target.type === 'family') {
    const style = PARENT_STYLES[s.parentStyle] || PARENT_STYLES.gentle;
    let p = 0.34 + (s.familyRel - 50) / 140 + (s.stats.eq - STAT_BASE) / 300 + (style.talkBonus || 0);
    if (s.quirk.id === 'sensitive') p -= 0.05;
    return clamp(p, 0.12, 0.94);
  }
  const f = target.friend;
  if (!f) return 0;
  const a = archetypeOf(f);
  let p = 0.28 + (f.relation - 45) / 120 + (f.compat - 50) / 240 + (s.stats.eq - STAT_BASE) / 300 + (a.talkBonus || 0);
  if (s.talent.id === 'social') p += 0.06;
  if (s.quirk.id === 'shy') p -= 0.05;
  return clamp(p, 0.10, 0.94);
}
function talkBlockReason(s) {
  if (!s.emotions || !s.emotions.length) return '现在情绪平稳，没有什么需要倾诉的。';
  if (s.talkWeekKey === weekKey(s)) return '这周已经聊过了，先自己消化一下，下周再说吧。';
  return '';
}
function familyTalkText(styleId, success) {
  const st = styleId || 'gentle';
  if (success) {
    if (st === 'strict') return '爸爸放下手里的报纸，难得没有先问成绩，而是听你把话说完：“谁欺负你了？说出来。”那一刻你鼻子一酸，心里的委屈散了大半。';
    if (st === 'busy') return '妈妈刚下班，包还没放下，却还是坐下来听你讲了半天，最后摸摸你的头：“辛苦了，妈妈知道。”你发现她其实一直放在心上。';
    if (st === 'relaxed') return '家里大人听完，没讲什么大道理，只是说：“这有什么大不了的，天塌下来有我们顶着。”你噗嗤笑了出来，胸口一下子松了。';
    return '爸妈听你絮絮叨叨说完，没有打断，也没有讲道理，只是说：“我们懂，这事确实让人不好受。”被理解的感觉，比什么安慰都管用。';
  }
  if (st === 'strict') return '你刚开口，就被打断：“有这工夫想这些，不如多写两张卷子。”你把剩下的话咽了回去，反而更堵了。';
  if (st === 'busy') return '你说了两句，对方看了眼手机：“等会儿啊，我这正忙着。”你默默回了房间，话没说完，心里却更沉了。';
  if (st === 'relaxed') return '大人笑呵呵地摆摆手：“小孩子哪来那么多心事，玩一会儿就好了。”你知道他们不是不关心，可那份难过还是没处放。';
  return '你鼓起勇气开口，却越说越乱，最后被当成“又在鬧脾气”。你低着头回了房间，觉得没人真的懂你。';
}
function friendTalkText(f, a, success) {
  const name = f ? f.name : '朋友';
  if (success) {
    if (a && a.id === 'gentle') return `${name}安安静静地听你讲完，还从口袋里掏出一颗糖塞给你：“我懂，换我我也难受。明天我陪你。”你攥着那颗糖，忽然觉得没那么糟了。`;
    if (a && a.id === 'sunny') return `${name}拉着你去操场吹风，一边听一边替你打抱不平，讲着讲着还做了个鬼脸，把你逗笑了。原来有人站在你这边，是这种感觉。`;
    if (a && a.id === 'artist') return `${name}听得很认真，还递给你一张画着歪歪扭扭太阳的小卡片：“难过的时候就看看它。”你小心地把卡片夹进了书里。`;
    return `${name}坐在你旁边，听你把心里的委屈一股脑倒出来，拍拍你的肩膀：“没事，有我呢。”被认真听完之后，心里真的轻多了。`;
  }
  if (a && a.id === 'trickster') return `${name}没听两句就笑出了声，还把这事当成玩笑讲给别人听。你涨红了脸，觉得自己像个小丑。`;
  if (a && (a.id === 'stubborn' || a.id === 'athlete')) return `${name}听完皱着眉：“这有什么好难过的，你也太矫情了吧。”你一下子噎住了，把话咽了回去——本来是想找人说说的。`;
  if (a && a.id === 'leader') return `${name}听完只说了句“行了行了，别想了”，就被别的同学叫去玩了。你站在原地，觉得那点难过好像还重了一点。`;
  return `${name}似乎不太会安慰人，听你说完只“哦”了一声就换了话题。你知道TA没有恶意，可心里那团东西还是没散。`;
}
/**
 * 进行一次倾诉：返回结果对象（不改 UI）。
 * target: { type:'family' } 或 { type:'friend', friend }
 */
function doTalk(target) {
  const s = state;
  const block = talkBlockReason(s);
  if (block) return { ok: false, reason: block };
  const p = talkChance(target);
  const success = Math.random() < p;
  s.talkWeekKey = weekKey(s);
  s.totals.talk = (s.totals.talk || 0) + 1;
  let text, diffs, who;
  if (target.type === 'family') {
    who = s.family.remote ? '电话那头的爸妈' : '家人';
    if (success) {
      s.emotions = [];
      diffs = applyEffects({ mood: 7, stress: -9, familyRel: 3 }, { sourceType: 'talk' });
    } else {
      diffs = applyEffects({ mood: -2, stress: 3, familyRel: -1 }, { sourceType: 'talk' });
    }
    text = familyTalkText(s.parentStyle, success);
  } else {
    const f = target.friend;
    who = f.name;
    const a = archetypeOf(f);
    if (success) {
      s.emotions = [];
      diffs = applyEffects({ mood: 6, stress: -8, friendRel: 2 }, { sourceType: 'talk', friend: f });
    } else {
      diffs = applyEffects({ mood: -2, stress: 3, friendRel: -1 }, { sourceType: 'talk', friend: f });
    }
    text = friendTalkText(f, a, success);
  }
  // 没被理解：情绪还在，但也会自己慢慢消化（少 1 周）
  if (!success) for (const e of s.emotions) e.weeksLeft = Math.max(1, e.weeksLeft - 1);
  return { ok: true, success, p, targetType: target.type, who, text, diffs, remaining: s.emotions.map(e => e.type) };
}

/* ---------- 请朋友帮个忙：每周一次，好感 ≥60 ---------- */
const FRIEND_HELP_COST = 1;
function friendHelpBlockReason(s, f) {
  if (!f) return '没有找到这位朋友。';
  if (s.helpWeekKey === weekKey(s)) return '这周已经请朋友帮过忙了，下周再说吧。';
  if (f.relation < 60) return `你和${f.name}还没熟到能开口的程度（好感 ≥60 才行）。`;
  if (s.stamina < FRIEND_HELP_COST) return '体力不够啦，先结束本周休息一下。';
  return '';
}
function friendIntroChance(f) {
  const s = state;
  return clamp(0.32 + (f.relation - 50) / 120 + (s.stats.charm - STAT_BASE) / 260, 0.15, 0.9);
}
function doFriendHelp(friendId, kind) {
  const s = state;
  const f = s.friends.find(x => x.id === friendId);
  const block = friendHelpBlockReason(s, f);
  if (block) return { ok: false, reason: block };
  if (kind === 'intro' && s.friends.length >= 4) return { ok: false, reason: '朋友已经够多啦（最多同时 4 位）。' };
  s.stamina = Math.max(0, s.stamina - FRIEND_HELP_COST);
  s.helpWeekKey = weekKey(s);
  s.totals.help = (s.totals.help || 0) + 1;

  if (kind === 'study') {
    const bonus = clamp(3 + Math.round((f.stats.intel - 50) / 14), 1, 8);
    const diffs = applyEffects({ knowledge: bonus, friendRel: 2, mood: -1, stress: 1 }, { sourceType: 'friend', friend: f });
    return { ok: true, kind, title: '📚 帮我补补课', icon: '📚',
      text: `${f.name}把笔记摊在桌上，一道题一道题给你讲明白，讲完还出了两道题考你。虽然占了下课时间，但你确实弄懂了几个卡了很久的知识点。`,
      diffs };
  }
  if (kind === 'play') {
    const diffs = applyEffects({ mood: 6, stress: -5, friendRel: 1 }, { sourceType: 'friend', friend: f });
    return { ok: true, kind, title: '🎈 陪我散散心', icon: '🎈',
      text: `${f.name}什么也没多问，拉着你去操场边坐了一会儿，讲了一堆有的没的。风一吹，烦心事好像也没那么大了。`,
      diffs };
  }
  // intro：认识朋友的朋友
  const p = friendIntroChance(f);
  if (Math.random() < p) {
    const nf = makeFriend(s, `${f.name}的朋友`);
    nf.relation = clamp(Math.round(nf.relation + (f.relation - 50) * 0.25), 20, 85);
    nf.compat = clamp(Math.round(nf.compat + (f.compat - 50) * 0.2), 15, 96);
    s.friends.push(nf);
    const diffs = applyEffects({ mood: 4, stress: -2, friendRel: 1 }, { sourceType: 'friend', friend: f });
    return { ok: true, kind, success: true, title: '👥 认识了新朋友', icon: '👥',
      text: `${f.name}把你拉到隔壁班门口：“这是${nf.name}，我最好的朋友之一！”${nf.name}有点不好意思地冲你笑了笑。以后课间，又多了一个可以一起玩的人。`,
      diffs, newFriend: nf };
  }
  const diffs = applyEffects({ friendRel: 1 }, { sourceType: 'friend', friend: f });
  return { ok: true, kind, success: false, title: '👥 认识新朋友', icon: '👥',
    text: `${f.name}挠了挠头：“我认识的人好像你都见过了……”虽然没认识新朋友，但你们俩在走廊上笑闹了一阵。`,
    diffs };
}

/* ==========================================================================
   生活 2.1：生日 · 送礼
   ========================================================================== */
function rollBirthday() {
  return { month: randInt(1, 12), day: randInt(1, 28), week: randInt(1, WEEKS_PER_GRADE) };
}
function birthdayText(b) { return b ? `${b.month}月${b.day}日` : ''; }
function isBirthdayWeek(b, week) { return !!b && b.week === week; }
function giftById(id) { return GIFTS.find(g => g.id === id) || null; }

/** 这周过生日的家人（单亲家庭只有妈妈） */
function familyBirthdayThisWeek(s) {
  const out = [];
  if (!s) return out;
  const pb = s.parentBirthdays || {};
  if (pb.mom && isBirthdayWeek(pb.mom, s.week)) out.push({ who: 'mom', name: '妈妈', birthday: pb.mom });
  if (!s.family.singleParent && pb.dad && isBirthdayWeek(pb.dad, s.week)) out.push({ who: 'dad', name: '爸爸', birthday: pb.dad });
  return out;
}
function friendBirthdayThisWeek(f, s) { return isBirthdayWeek(f && f.birthday, s ? s.week : 0); }
function isPlayerBirthdayWeek(s) { return isBirthdayWeek(s && s.birthday, s ? s.week : 0); }

function giftBlockReason(s, gift, target) {
  if (!s || !gift) return '没有这个礼物。';
  if ((s.pocket || 0) < gift.price) return `零花钱不够（还差 ¥${gift.price - (s.pocket || 0)}）`;
  if (target && target.type === 'friend') {
    const f = s.friends.find(x => x.id === target.friendId);
    if (!f) return '找不到这位朋友。';
    if (s.giftWeek && s.giftWeek[f.id] === weekKey(s)) return `这周已经送过${f.name}礼物了`;
  } else if (target && target.type === 'family') {
    if (s.familyGiftWeek === weekKey(s)) return '这周已经给家人送过礼物了';
  } else return '不知道要送给谁。';
  return '';
}

function giveGift(giftId, target) {
  const s = state;
  const gift = giftById(giftId);
  const block = giftBlockReason(s, gift, target);
  if (block) return { ok: false, reason: block };
  const wk = weekKey(s);
  if (target.type === 'friend') {
    const f = s.friends.find(x => x.id === target.friendId);
    const a = archetypeOf(f);
    const doubled = isBirthdayWeek(f.birthday, s.week);
    s.pocket -= gift.price;
    s.giftWeek = s.giftWeek || {};
    s.giftWeek[f.id] = wk;
    s.totals.gift = (s.totals.gift || 0) + 1;
    const diffs = applyEffects({ friendRel: gift.rel * (doubled ? 2 : 1), mood: doubled ? 3 : 1 }, { sourceType: 'gift', friend: f });
    const text = doubled
      ? `今天是${f.name}的生日！你把${gift.icon} ${gift.name}递过去，${f.name}愣了一下，随即笑得眼睛都弯了：“你居然记得！”`
      : `${gift.icon} ${gift.name}递到${f.name}手里，${a.id === 'stubborn' ? `${f.name}嘴上说着“干嘛突然送我东西”，手却已经收下了` : `${f.name}开心地收下了，还翻来覆去看了好几遍`}。`;
    s.weekLog.push({
      type: 'gift', eventId: 'gift_' + gift.id, icon: gift.icon,
      title: `送${f.name}礼物`, summary: brief(text + (doubled ? '（生日礼物加成 ×2）' : ''), 46),
      diffs, valence: 1
    });
    return { ok: true, gift, doubled, targetType: 'friend', whoName: f.name, friendId: f.id, icon: f.avatar, diffs, text };
  }
  // 家人
  const bday = familyBirthdayThisWeek(s);
  const doubled = bday.length > 0;
  s.pocket -= gift.price;
  s.familyGiftWeek = wk;
  s.totals.gift = (s.totals.gift || 0) + 1;
  const diffs = applyEffects({ familyRel: gift.rel * (doubled ? 2 : 1), mood: doubled ? 3 : 1 }, { sourceType: 'gift' });
  const whoName = doubled ? bday[0].name : '家人';
  const text = doubled
    ? `今天是${whoName}的生日！你把${gift.icon} ${gift.name}送给${whoName}，${whoName}把礼物捧在手里看了又看，嘴上说着“乱花钱”，眼睛却一直笑着。`
    : `你把${gift.icon} ${gift.name}送给家人，${s.parentStyle === 'strict' ? '嘴上念叨了一句“心思别都花在这上面”，转头还是把礼物收进了抽屉' : '大家围着看了半天，直夸你长大了、有心了'}。`;
  s.weekLog.push({
    type: 'gift', eventId: 'gift_' + gift.id, icon: gift.icon,
    title: '给家人送礼物', summary: brief(text + (doubled ? '（生日礼物加成 ×2）' : ''), 46),
    diffs, valence: 1
  });
  return { ok: true, gift, doubled, targetType: 'family', whoName, icon: '🏠', diffs, text };
}

/* ---------- 零花钱商店 ---------- */
function itemBlockReason(s, item) {
  if (!item) return '没有这件东西。';
  if (item.kind === 'hobby' && hasItem(s, item.id)) return '已经拥有了。';
  if (item.needEconomy && s.family.economy < item.needEconomy) return item.note || '家里经济还不支持。';
  if ((s.pocket || 0) < item.price) return '零花钱不够。';
  return '';
}
function buyItem(id) {
  const s = state;
  const item = itemById(id);
  const block = itemBlockReason(s, item);
  if (block) return { ok: false, reason: block };
  s.pocket -= item.price;
  s.totals.shop = (s.totals.shop || 0) + 1;
  const out = { ok: true, item, diffs: [], wish: null, text: '' };
  if (item.kind === 'hobby') {
    s.items.push(item.id);
    const h = hobbyById(item.hobby);
    out.text = `你买下了 ${item.icon} ${item.name}。${h ? `从现在起，可以做「${h.name}」了！` : ''}`;
  } else {
    const diffs = applyEffects(item.effects, { sourceType: 'shop' });
    out.diffs = diffs;
    out.text = item.useText;
    s.weekLog.push({
      type: 'shop', eventId: 'buy_' + item.id, icon: item.icon,
      title: `买了${item.name}`, summary: item.useText, diffs, valence: 1
    });
  }
  const wish = trySatisfyWish(s, 'purchase', { item });
  if (wish) {
    out.wish = wish;
    out.diffs = out.diffs.concat(wish.diffs);
  }
  return out;
}

/**
 * 读档兼容：把生活系统 2.0 的字段补齐（旧存档会因 SAVE_VERSION 递增自然作废，这里主要防缺字段）
 */
function ensureSystems(s) {
  if (!s) return s;
  if (!Array.isArray(s.items)) s.items = [];
  if (typeof s.pocket !== 'number') s.pocket = 0;
  if (s.wish === undefined) s.wish = null;
  if (typeof s.wishCooldown !== 'number') s.wishCooldown = 0;
  if (typeof s.wishDone !== 'number') s.wishDone = 0;
  if (typeof s.wishFailed !== 'number') s.wishFailed = 0;
  if (s.wishDoneInfo === undefined) s.wishDoneInfo = null;
  if (!Array.isArray(s.emotions)) s.emotions = [];
  if (typeof s.talkWeekKey !== 'string') s.talkWeekKey = '';
  if (typeof s.helpWeekKey !== 'string') s.helpWeekKey = '';
  if (!s.parentStyle) s.parentStyle = (s.family && s.family.parentStyle) || 'gentle';
  if (!s.industryExp) s.industryExp = {};
  // 生活 2.1 字段
  if (!s.birthday) s.birthday = rollBirthday();
  if (!s.parentBirthdays) s.parentBirthdays = { dad: rollBirthday(), mom: rollBirthday() };
  if (typeof s.birthdayDoneGrade !== 'number') s.birthdayDoneGrade = 0;
  if (!s.giftWeek || typeof s.giftWeek !== 'object') s.giftWeek = {};
  if (typeof s.familyGiftWeek !== 'string') s.familyGiftWeek = '';
  if (s.chain === undefined) s.chain = null;
  if (typeof s.weekToast !== 'string') s.weekToast = '';
  for (const f of s.friends || []) if (!f.birthday) f.birthday = rollBirthday();
  if (!s.totals) s.totals = {};
  for (const k of ['study', 'friend', 'family', 'place', 'hobby', 'gift', 'sudden', 'echo', 'dilemma', 'dilemmaChosen', 'dilemmaTimeout', 'studyMode',
                   'skill', 'finance', 'financeDeal', 'lead', 'rest', 'showcase']) {
    if (typeof s.totals[k] !== 'number') s.totals[k] = 0;
  }
  // 伏笔与每周两难（v13）
  if (!Array.isArray(s.foreshadows)) s.foreshadows = [];
  if (s.dilemma === undefined) s.dilemma = null;
  if (!Array.isArray(s.recentDilemmas)) s.recentDilemmas = [];
  // 成长素养（v14）
  const subj = s.subjects || {};
  s.subjects = {
    chinese: typeof subj.chinese === 'number' ? subj.chinese : 20,
    math: typeof subj.math === 'number' ? subj.math : 18,
    english: typeof subj.english === 'number' ? subj.english : 16
  };
  const lp = s.lastPracticeTurn || {};
  s.lastPracticeTurn = {
    chinese: typeof lp.chinese === 'number' ? lp.chinese : -9,
    math: typeof lp.math === 'number' ? lp.math : -9,
    english: typeof lp.english === 'number' ? lp.english : -9
  };
  if (!Array.isArray(s.wrongBook)) s.wrongBook = [];
  const sk = s.skill || {};
  s.skill = Object.assign({ id: null, exp: 0, streak: 0, lastTurn: -9, bottleneck: false, breakGrade: 0, works: [], showcaseGrade: 0 }, sk);
  if (!Array.isArray(s.skill.works)) s.skill.works = [];
  const fi = s.finance || {};
  s.finance = Object.assign({ saved: 0, exp: 0, debt: 0, goal: 'sketch', jobWeekKey: '', dealWeekKey: '', saveExpWeekKey: '', deal: null, earned: 0, lost: 0 }, fi);
  if (typeof s.socialExp !== 'number') s.socialExp = 0;
  if (typeof s.wellnessExp !== 'number') s.wellnessExp = 0;
  if (!s.leadWeekKey) s.leadWeekKey = '';
  if (!s.restWeekKey) s.restWeekKey = '';
  if (!Array.isArray(s.yearReports)) s.yearReports = [];
  if (s.gradTrack === undefined) s.gradTrack = null;
  return s;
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
  for (const k of ABILITY_KEYS) caps[k] = FINAL_CAP_DYNAMIC;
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
  for (const k of ABILITY_KEYS) stats[k] = 0; // 能力属性：大学 / 工作后才解锁
  stats.mood = clamp(62 + (family.mods.mood || 0) + (personality.mods.mood || 0) + randInt(-5, 5), 18, 92);
  stats.stress = clamp(18 + (family.mods.stress || 0) + (personality.mods.stress || 0) + randInt(-4, 6), 4, 82);
  stats.knowledge = 0;
  const familyRel = clamp(58 + (family.mods.familyRel || 0) + randInt(-5, 5), 12, 92);

  return {
    family, personality, talent, quirk, name, avatar, avatarColor,
    stats, finalCaps, familyRel,
    items: rollHomeItems(family), // 家里本来就有的东西（看家庭经济）
    gender: pickOne(GENDERS),
    birthday: rollBirthday(),     // 生日：{ month, day, week }（week = 每学年第几周）
    code: String(randInt(100000, 999999))
  };
}

/**
 * 家里本来就有的物品：经济越好，越可能已经有画具 / 球 / 乐器 / 电脑。
 * 不是每个家庭都齐全——这也是「出身」的一部分。
 */
function rollHomeItems(family) {
  const econ = family.economy;
  const items = [];
  if (Math.random() < (econ >= 2 ? 0.55 : 0.30)) items.push('sketch');
  if (Math.random() < (econ >= 2 ? 0.45 : 0.25)) items.push('gear');
  if (Math.random() < (econ >= 3 ? 0.50 : 0.10)) items.push('music');
  if (Math.random() < (econ >= 3 ? 0.50 : 0.05)) items.push('pc');
  return items;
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
    gender: pickOne(GENDERS),
    archetype: archId,
    stats: fstats,
    compat, relation, metAs,
    birthday: rollBirthday(),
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
    gender: birth.gender || '男',
    // ---- 生活 2.0：零花钱 / 物品 / 心愿 / 情绪 / 父母风格 / 行业经验 ----
    pocket: 0,                                     // 手头零花钱（元）
    items: (birth.items || []).slice(),            // 已拥有的物品 id（画画工具、乐器、电脑…）
    wish: null,                                    // 当前心愿（欲望）：{ id, kind, target, icon, title, desc, how, weeksLeft }
    wishCooldown: 0,                               // 心愿达成后的冷却周数
    lastWishId: '',
    wishDone: 0,
    wishFailed: 0,
    wishDoneInfo: null,                            // 最近一次达成的心愿（用于心愿卡上的「已完成」标志）
    emotions: [],                                  // 当前情绪困扰：[{ type:'sad'|'angry'|'anxious', weeksLeft }]
    talkWeekKey: '',                               // 本周是否已经倾诉过（grade-week）
    helpWeekKey: '',                               // 本周是否已经请朋友帮过忙（grade-week）
    parentStyle: birth.family.parentStyle || 'gentle',
    industryExp: {},                               // 行业经验：{ it: 12, edu: 8 … }（工作后才有）
    // ---- 生活 2.1：生日 / 送礼 / 突发事件 / 连续事件 ----
    birthday: birth.birthday || rollBirthday(),    // 自己的生日
    parentBirthdays: { dad: rollBirthday(), mom: rollBirthday() }, // 爸妈的生日（单亲只有妈妈）
    birthdayDoneGrade: 0,                          // 哪个年级已经过了生日（一年一次）
    giftWeek: {},                                  // 朋友 id → 周 key（每人每周只能送一次礼物）
    familyGiftWeek: '',                            // 本周是否给家人送过礼物
    chain: null,                                   // 进行中的连续事件：{ id, step }
    foreshadows: [],                               // 埋下的伏笔：[{ id, icon, title, plantedWeek, plantedTurn, dueTurn, friendId }]
    dilemma: null,                                 // 本周两难：{ id, icon, title, desc, options, chosen, weekKey }
    recentDilemmas: [],                            // 最近出过的两难模板 id（短期不重复）
    weekToast: '',                                 // 触发突发事件时暂存的周提示，事件结束后再弹
    lastSuddenGrade: 0,
    lastSuddenWeek: 0,
    friends: [],
    friendSeq: 1,
    weekLog: [],
    history: [],
    exams: [],
    recentEvents: [],
    // ---- 成长素养（v14）：面向进入社会的五项可经营属性 ----
    subjects: { chinese: 20, math: 18, english: 16 }, // 三科掌握度 0–100
    lastPracticeTurn: { chinese: -9, math: -9, english: -9 },
    wrongBook: [],                                    // [{ subject, weeksLeft, note }]
    skill: { id: null, exp: 0, streak: 0, lastTurn: -9, bottleneck: false, breakGrade: 0, works: [], showcaseGrade: 0 },
    finance: { saved: 0, exp: 0, debt: 0, goal: 'sketch', jobWeekKey: '', dealWeekKey: '', saveExpWeekKey: '', deal: null, earned: 0, lost: 0 },
    socialExp: 0,                                     // 协作力 0–100
    wellnessExp: 0,                                   // 身心力 0–100
    leadWeekKey: '',
    restWeekKey: '',
    yearReports: [],                                  // 每学年的成长画像
    gradTrack: null,                                  // 小升初分流
    totals: { study: 0, friend: 0, family: 0, place: 0, hobby: 0, gift: 0, sudden: 0, echo: 0,
              dilemma: 0, dilemmaChosen: 0, dilemmaTimeout: 0, studyMode: 0,
              skill: 0, finance: 0, financeDeal: 0, lead: 0, rest: 0, showcase: 0 },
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
        + (s.stats.stress > 70 ? 0.10 : 0)
        + emotionRisk(s);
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
        + (s.stats.mood < 40 ? 0.15 : 0)
        + emotionRisk(s);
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

/* 关系越亲近，好事越容易发生、坏事越不容易发生（不是只在某个阈值触发一个固定事件） */
function bondFactors(bond) {
  const b = clamp(bond == null ? 50 : bond, 0, 100) / 100;
  return { good: 0.62 + b * 0.86, bad: 1.42 - b * 0.86, neutral: 0.92 + b * 0.16 };
}

function eventWeight(e, risk, bond) {
  const base = e.weight || 8;
  const lucky = state.talent.id === 'lucky';
  const v = e.valence || 0;
  const bf = bondFactors(bond);
  if (v < 0) return base * (0.08 + Math.pow(risk, 1.5) * 1.6) * bf.bad * (lucky ? 0.85 : 1);
  if (v > 0) return base * (1.45 - risk * 0.5) * bf.good * (lucky ? 1.15 : 1);
  return base * (1.05 - risk * 0.18) * bf.neutral * (lucky ? 1.04 : 1);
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
    if (type === 'hobby' && (!c.hobby || e.hobby !== c.hobby.id)) return false;
    return safeWhen(e, s, c);
  });
  if (!candidates.length) return null;

  const recent = new Set((s.recentEvents || []).slice(-8));
  let pool = candidates.filter(e => !recent.has(e.id));
  if (!pool.length) pool = candidates;

  let risk = 0.5;
  let bond = null;
  if (type === 'friend' && c.friend) { risk = friendRisk(c.friend); bond = c.friend.relation; }
  else if (type === 'family') { risk = familyRisk(); bond = s.familyRel; }
  else if (type === 'place' && c.place) risk = placeRisk(c.place);

  const weights = pool.map(e => (type === 'study' ? (e.weight || 8) : eventWeight(e, risk, bond)));
  const chosen = weightedPick(pool, weights);
  s.recentEvents.push(chosen.id);
  if (s.recentEvents.length > 14) s.recentEvents.splice(0, s.recentEvents.length - 14);
  return chosen;
}

/* ==========================================================================
   突发事件（每周开始时概率触发；连续事件会占用下一周的触发）
   - 事件库里 type === 'sudden'：朋友 / 家人 / 自己 / 学校 几类
   - 一次性事件：来了就来了，给一次有得有失的选择
   - 连续事件（chain）：第 1 步出现后，下一周会强制接上第 2 步，直到链走完
   - 关系与家庭氛围：越亲近，好事型突发事件越多；疏远则相反
   ========================================================================== */
function suddenPool(s) {
  return (typeof SUDDEN_EVENTS !== 'undefined' ? SUDDEN_EVENTS : []).filter(e => {
    if (e.chainId) return false; // 连续事件的后续步骤单独取
    if (e.birthdayOnly) return false; // 生日事件单独触发
    if (e.minGrade != null && s.grade < e.minGrade) return false;
    if (e.maxGrade != null && s.grade > e.maxGrade) return false;
    return true;
  });
}

/** 这周发生突发事件的概率（16%–62%）：朋友多且亲、家庭暖会更高；太累时更低；小锦鲤加成 */
function suddenChance(s) {
  let p = 0.34;
  const warmFriends = (s.friends || []).filter(f => f.relation >= 60).length;
  p += Math.min(0.10, warmFriends * 0.035);
  if (s.familyRel >= 70) p += 0.05;
  else if (s.familyRel < 40) p -= 0.05;
  if (s.talent.id === 'lucky') p += 0.06;
  if (s.stats.stress >= 78) p -= 0.05;
  return clamp(p, 0.16, 0.62);
}

function suddenBond(s, e, ctx) {
  if (e.subtype === 'friend' && ctx && ctx.friend) return ctx.friend.relation;
  if (e.subtype === 'family') return s.familyRel;
  return null;
}

/** 主动来找你的朋友：关系越好越可能来 */
function pickFriendForSudden(s, e) {
  const friends = s.friends || [];
  if (!friends.length) return null;
  const cands = friends.filter(f => {
    if (e.needRelation != null && f.relation < e.needRelation) return false;
    if (e.maxRelation != null && f.relation > e.maxRelation) return false;
    return true;
  });
  if (!cands.length) return null;
  const weights = cands.map(f => 0.35 + Math.pow(Math.max(0, f.relation) / 100, 1.5) * 1.4);
  return weightedPick(cands, weights);
}

function pickSudden(s) {
  const pool = suddenPool(s);
  if (!pool.length) return null;
  const recent = new Set((s.recentEvents || []).slice(-6));
  const scored = [];
  for (const e of pool) {
    if (e.needsFriend) {
      const f = pickFriendForSudden(s, e);
      if (!f) continue;
      const ctx = { friend: f };
      if (!safeWhen(e, s, ctx)) continue;
      scored.push({ e, ctx });
    } else {
      if (!safeWhen(e, s, {})) continue;
      scored.push({ e, ctx: {} });
    }
  }
  if (!scored.length) return null;
  let use = scored.filter(x => !recent.has(x.e.id));
  if (!use.length) use = scored;
  const weights = use.map(x => {
    const bond = suddenBond(s, x.e, x.ctx);
    let w = eventWeight(x.e, 0.5, bond);
    if (s.talent.id === 'lucky') {
      const v = x.e.valence || 0;
      w *= v > 0 ? 1.12 : v < 0 ? 0.9 : 1;
    }
    return w;
  });
  return weightedPick(use, weights);
}

function openSuddenModal(event, ctx, extra) {
  const base = { parent: state && state.family && state.family.singleParent ? '妈妈' : '爸妈' };
  pending = {
    kind: 'event', event, ctx: Object.assign(base, ctx || {}), phase: 'intro',
    sourceType: 'sudden', cost: 0, isIntro: false, isSudden: true,
    birthday: !!(extra && extra.birthday)
  };
  renderEventModal();
}

function chainStepEvent(chain) {
  if (!chain) return null;
  return (typeof SUDDEN_EVENTS !== 'undefined' ? SUDDEN_EVENTS : [])
    .find(e => e.chainId === chain.id && e.chainStep === chain.step) || null;
}

/**
 * 每周开始时调用（周结束进入下一周 / 新学期开始）：
 * 1) 自己生日那周 → 生日事件（每学年一次）
 * 2) 有未完成的连续事件 → 强制接上下一步
 * 3) 否则按 suddenChance 掷一次，由事件库挑一个突发事件
 * 返回 true 表示弹出了事件（此时周提示暂存到 state.weekToast，事件结束后再弹）
 */
function maybeTriggerWeekStart() {
  const s = state;
  if (!s || s.finished || !s.introDone || pending) return false;
  if (s.birthday && s.birthday.week === s.week && s.birthdayDoneGrade !== s.grade && typeof BIRTHDAY_SELF_EVENT !== 'undefined') {
    s.birthdayDoneGrade = s.grade;
    s.totals.sudden = (s.totals.sudden || 0) + 1;
    openSuddenModal(BIRTHDAY_SELF_EVENT, {}, { birthday: true });
    return true;
  }
  if (s.chain) {
    const ev = chainStepEvent(s.chain);
    if (ev) {
      const ctx = {};
      let ok = safeWhen(ev, s, ctx);
      if (ok) {
        s.totals.sudden = (s.totals.sudden || 0) + 1;
        openSuddenModal(ev, ctx);
        return true;
      }
    }
    s.chain = null; // 接不上就结束这条链，回到正常流程
  }
  // 伏笔回响：到期的伏笔优先于随机突发事件（不耗体力）
  const dueEcho = echoDue(s);
  if (dueEcho) {
    openEchoModal(dueEcho);
    return true;
  }
  if (Math.random() >= suddenChance(s)) return false;
  const picked = pickSudden(s);
  if (!picked) return false;
  s.totals.sudden = (s.totals.sudden || 0) + 1;
  s.recentEvents = s.recentEvents || [];
  s.recentEvents.push(picked.e.id);
  if (s.recentEvents.length > 14) s.recentEvents.splice(0, s.recentEvents.length - 14);
  openSuddenModal(picked.e, picked.ctx);
  return true;
}

/* ==========================================================================
   伏笔与回响（v13）
   - 选项上写 foreshadow: 'id'，选择后会先埋下伏笔（写入 state.foreshadows）
   - dueTurn（绝对周数）到期后，在周初自动弹出对应的 ECHO_EVENTS（不耗体力）
   - 同一条伏笔同时只留一条；最多同时留 2 条，避免回响太密
   ========================================================================== */
function absTurn(s) { return (s.grade - 1) * WEEKS_PER_GRADE + (s.week - 1); }
function foreshadowMeta(id) { return (typeof FORESHADOW_META !== 'undefined' && FORESHADOW_META[id]) || null; }
function echoEventFor(fid) {
  return (typeof ECHO_EVENTS !== 'undefined' ? ECHO_EVENTS : []).find(e => e.foreshadow === fid) || null;
}

function plantForeshadow(s, id, opts) {
  const meta = foreshadowMeta(id);
  if (!s || !meta) return null;
  if (!Array.isArray(s.foreshadows)) s.foreshadows = [];
  if (s.foreshadows.length >= 2) return null;
  if (s.foreshadows.some(f => f.id === id)) return null;
  const delay = meta.delay || [2, 4];
  const now = absTurn(s);
  const rec = {
    id,
    icon: meta.icon || '🔖',
    title: meta.title || '一条伏笔',
    plantedWeek: weekKey(s),
    plantedTurn: now,
    dueTurn: now + randInt(delay[0], delay[1]),
    friendId: (opts && opts.friendId) || null
  };
  s.foreshadows.push(rec);
  if (s.totals) s.totals.foreshadow = (s.totals.foreshadow || 0) + 1;
  return rec;
}

/** 找到一条到期（或已就绪）的伏笔，返回 { f, ev, ctx }；数据失效的伏笔顺手清掉 */
function echoDue(s) {
  if (!s || !Array.isArray(s.foreshadows) || !s.foreshadows.length) return null;
  const now = absTurn(s);
  const due = s.foreshadows.filter(f => now >= f.dueTurn).sort((a, b) => a.dueTurn - b.dueTurn);
  for (const f of due) {
    const ev = echoEventFor(f.id);
    if (!ev) { s.foreshadows = s.foreshadows.filter(x => x.id !== f.id); continue; }
    const ctx = {};
    if (ev.needsFriend) {
      let fr = f.friendId ? (s.friends || []).find(x => x.id === f.friendId) : null;
      if (!fr) fr = (s.friends || [])[0] || null;
      if (!fr) continue;                 // 暂时没有朋友：伏笔留着，等有了再回响
      ctx.friend = fr;
    }
    if (!safeWhen(ev, s, ctx)) continue; // 条件不满足：留到以后
    return { f, ev, ctx };
  }
  return null;
}

function openEchoModal(due) {
  const s = state;
  const f = due.f, ev = due.ev;
  s.foreshadows = (s.foreshadows || []).filter(x => x.id !== f.id);
  s.totals.echo = (s.totals.echo || 0) + 1;
  const fm = foreshadowMeta(f.id) || {};
  const ctx = Object.assign({ parent: s.family && s.family.singleParent ? '妈妈' : '爸妈' }, due.ctx || {});
  pending = {
    kind: 'event', event: ev, ctx, phase: 'intro',
    sourceType: 'echo', cost: 0, isIntro: false, isEcho: true,
    echoId: f.id, echoTitle: f.title || fm.title || '之前埋下的伏笔'
  };
  renderEventModal();
}

/* ==========================================================================
   每周两难（v13）
   - 每周生成一个：state.dilemma = { id, icon, title, desc, options, chosen, weekKey }
   - 选项互斥：选一个即得其一失其一；也可埋下伏笔 / 调整零花钱
   - 到周末还没选：两头落空（心情↓ 压力↑ 学业↓），记入本周足迹
   ========================================================================== */
function pickDilemma(s) {
  if (!s || typeof DILEMMA_TEMPLATES === 'undefined') return null;
  const recent = new Set((s.recentDilemmas || []).slice(-6));
  const cands = [];
  for (const tpl of DILEMMA_TEMPLATES) {
    if (tpl.minGrade != null && s.grade < tpl.minGrade) continue;
    if (tpl.maxGrade != null && s.grade > tpl.maxGrade) continue;
    try {
      if (tpl.when && !tpl.when(s)) continue;
      const inst = tpl.build ? tpl.build(s) : null;
      if (!inst || !Array.isArray(inst.options) || inst.options.length < 2) continue;
      if (!inst.title || !inst.desc) continue;
      if (!inst.options.every(o => o && o.label && o.result && o.effects)) continue;
      cands.push({ tpl, inst });
    } catch (err) { /* 单个模板异常不影响其它模板 */ }
  }
  if (!cands.length) return null;
  let pool = cands.filter(x => !recent.has(x.tpl.id));
  if (!pool.length) pool = cands;
  const chosen = weightedPick(pool, pool.map(x => x.tpl.weight || 8));
  const d = Object.assign({}, chosen.inst, {
    id: chosen.tpl.id,
    icon: chosen.inst.icon || chosen.tpl.icon || '⚖️',
    weekKey: weekKey(s),
    chosen: null
  });
  s.recentDilemmas = (s.recentDilemmas || []).concat(d.id).slice(-8);
  s.totals.dilemma = (s.totals.dilemma || 0) + 1;
  return d;
}

function newDilemma(s) {
  if (!s) return null;
  const d = pickDilemma(s);
  s.dilemma = d;
  return d;
}

function settleDilemmaTimeout(s) {
  if (!s || !s.dilemma || s.dilemma.chosen) return null;
  const d = s.dilemma;
  const diffs = applyEffects({ mood: -3, stress: 3, knowledge: -2 }, { sourceType: 'dilemma' });
  if (!Array.isArray(s.weekLog)) s.weekLog = [];
  s.weekLog.push({
    type: 'dilemma', eventId: d.id, icon: d.icon,
    title: `犹豫不决：${d.title}`,
    summary: '两边都想顾，结果两边都没顾上。下周别再拖啦。',
    diffs, valence: -1
  });
  s.totals.dilemmaTimeout = (s.totals.dilemmaTimeout || 0) + 1;
  s.dilemma = null;
  return { title: d.title };
}

/** 点选本周两难中的一个选项（只能选一次；不弹窗，结果就地显示在两难卡上） */
function onDilemmaChoose(idx) {
  const s = state;
  if (!s || !s.dilemma || s.dilemma.chosen) return false;
  if (pending) return false;
  const d = s.dilemma;
  const opt = d.options[idx];
  if (!opt) return false;
  const friend = opt.friendId ? (s.friends || []).find(f => f.id === opt.friendId) || null : null;
  const diffs = applyEffects(opt.effects || {}, { sourceType: 'dilemma', friend });
  let pocketDelta = 0;
  if (opt.pocket) {
    const before = s.pocket || 0;
    s.pocket = clamp(before + opt.pocket, 0, 999);
    pocketDelta = s.pocket - before;
    if (pocketDelta) diffs.push(makeDiff('pocket', pocketDelta));
  }
  let planted = null;
  if (opt.foreshadow) planted = plantForeshadow(s, opt.foreshadow, { friendId: friend ? friend.id : null });
  const ctx = { friend, parent: s.family && s.family.singleParent ? '妈妈' : '爸妈' };
  const resultText = fmt(opt.result || '', ctx);
  d.chosen = {
    idx, label: opt.label, result: resultText, diffs,
    planted: planted ? { icon: planted.icon, title: planted.title } : null
  };
  s.totals.dilemmaChosen = (s.totals.dilemmaChosen || 0) + 1;
  if (!Array.isArray(s.weekLog)) s.weekLog = [];
  s.weekLog.push({
    type: 'dilemma', eventId: d.id, icon: d.icon,
    title: `两难抉择：${d.title}`,
    summary: brief(resultText, 46),
    diffs, valence: 0
  });
  renderGame();
  saveGame();
  if (planted) showToast(`⚖️ 已做出选择 · 🔖 埋下伏笔：${planted.title}`);
  else showToast('⚖️ 已做出选择');
  return true;
}

/* ==========================================================================
   成长素养（v14）：五项可经营属性的核心玩法
   ========================================================================== */
function growthValue(s, key) {
  if (!s) return 0;
  if (key === 'academic') return subjectAvg(s);
  if (key === 'skill') return clamp((s.skill && s.skill.exp) || 0, 0, 100);
  if (key === 'finance') return clamp((s.finance && s.finance.exp) || 0, 0, 100);
  if (key === 'social') return clamp(s.socialExp || 0, 0, 100);
  if (key === 'wellness') return clamp(s.wellnessExp || 0, 0, 100);
  return 0;
}
function growthTier(value) {
  let tier = 0;
  for (let i = 0; i < GROWTH_TIERS.length; i++) if (value >= GROWTH_TIERS[i].min) tier = i;
  return tier;
}
function growthLevel(s, key) {
  const value = Math.round(growthValue(s, key));
  const tier = growthTier(value);
  return { key, value, tier, label: GROWTH_TIERS[tier].label, meta: GROWTH_META[key] };
}
function growthProfile(s) {
  return GROWTH_KEYS.map(k => growthLevel(s, k));
}
function subjectCap(s) { return SUBJECT_CAPS[clamp((s.grade || 1) - 1, 0, SUBJECT_CAPS.length - 1)]; }
function subjectAvg(s) {
  const sub = (s && s.subjects) || {};
  return SUBJECTS.reduce((acc, x) => acc + clamp(sub[x.id] || 0, 0, 100) * x.weight, 0);
}
function subjectById(id) { return SUBJECTS.find(x => x.id === id) || null; }
function weakestSubject(s) {
  return SUBJECTS.slice().sort((a, b) => ((s.subjects || {})[a.id] || 0) - ((s.subjects || {})[b.id] || 0))[0];
}
function gainSubject(s, id, delta, opts) {
  const o = opts || {};
  if (!s.subjects || !(id in s.subjects) || !delta) return 0;
  const before = s.subjects[id];
  s.subjects[id] = clamp(Math.round(before + delta), 0, subjectCap(s));
  if (delta > 0 || o.practiced) s.lastPracticeTurn[id] = absTurn(s);
  return s.subjects[id] - before;
}
function refreshWrongBook(s) {
  if (!Array.isArray(s.wrongBook)) s.wrongBook = [];
  const weak = SUBJECTS.slice().sort((a, b) => ((s.subjects || {})[a.id] || 0) - ((s.subjects || {})[b.id] || 0));
  const add = weak.filter(x => (s.subjects[x.id] || 0) < 72).slice(0, 2);
  s.wrongBook = s.wrongBook.filter(w => w.weeksLeft > 1 && add.some(a => a.id === w.subject));
  for (const a of add) {
    if (!s.wrongBook.some(w => w.subject === a.id)) {
      s.wrongBook.push({ subject: a.id, weeksLeft: 2, note: `${a.name}还有没吃透的地方` });
    }
  }
}
function skillLevel(s) {
  const exp = (s.skill && s.skill.exp) || 0;
  let i = 0;
  for (let j = 0; j < SKILL_LEVELS.length; j++) if (exp >= SKILL_LEVELS[j].min) i = j;
  return Object.assign({}, SKILL_LEVELS[i], { exp, index: i });
}
function currentSkill(s) {
  const owned = ownedHobbies(s);
  if (!owned.length) return null;
  const sk = s.skill || {};
  return owned.find(h => h.id === sk.id) || owned[0];
}
function computeMaxStamina(s) {
  const base = 10 + ((s.talent && s.talent.id === 'energy') ? 1 : 0);
  return base + Math.min(2, Math.floor(((s.wellnessExp || 0) / 35)));
}
function growthGain(s, key, delta) {
  if (key === 'social') s.socialExp = clamp((s.socialExp || 0) + delta, 0, 100);
  else if (key === 'wellness') s.wellnessExp = clamp((s.wellnessExp || 0) + delta, 0, 100);
  else if (key === 'finance' && s.finance) s.finance.exp = clamp((s.finance.exp || 0) + delta, 0, 100);
  else if (key === 'skill' && s.skill) s.skill.exp = clamp((s.skill.exp || 0) + delta, 0, 100);
}

/* ---- 学习专研面板 ---- */
function studyModeInfo(id) { return STUDY_MODES.find(m => m.id === id) || null; }
function studyModeBlocked(s, mode) {
  if (!mode) return '不存在的方案';
  if (mode.id === 'weak' && !(s.wrongBook || []).length) return '错题本还是空的，先考一次或专攻一科吧';
  if (mode.id === 'sprint' && s.week < 7) return '第 7 周起才能考前冲刺';
  return null;
}
function openStudyPanel() {
  const s = state;
  if (!s || pending || s.stamina < 2) {
    if (s) showToast('体力不够啦，先结束本周休息一下');
    return false;
  }
  pending = { kind: 'chooser-study' };
  setModal(renderStudyPanel(), { friend: true });
  return true;
}
function onStudyChoose(modeId, subId) {
  const s = state;
  if (!s || !pending || pending.kind !== 'chooser-study') return false;
  const mode = studyModeInfo(modeId);
  const block = studyModeBlocked(s, mode);
  if (block) { showToast(block); return false; }
  if (s.stamina < mode.cost) { showToast('体力不够这个方案啦'); return false; }
  let sub = subjectById(subId);
  if (!sub) {
    const w = (s.wrongBook || [])[0];
    sub = subjectById(w && w.subject) || weakestSubject(s);
  }
  const now = absTurn(s);
  const gains = [];
  if (mode.id === 'daily') gains.push([sub.id, 7 + (s.stats.intel >= 65 ? 1 : 0)]);
  else if (mode.id === 'weak') {
    const ws = subjectById((s.wrongBook || [])[0] && s.wrongBook[0].subject) || weakestSubject(s);
    gains.push([ws.id, 10]);
    s.wrongBook = (s.wrongBook || []).filter(w => w.subject !== ws.id);
  } else if (mode.id === 'review') {
    for (const sj of SUBJECTS) gains.push([sj.id, 1]);
    s.lastPracticeTurn = { chinese: now, math: now, english: now };
  } else if (mode.id === 'sprint') gains.push([sub.id, 14]);

  const diffs = [];
  for (const [id, val] of gains) {
    const d = gainSubject(s, id, val, { practiced: true });
    if (d) { s.subjects[id] = clamp(s.subjects[id], 0, 100); }
    const meta = subjectById(id);
    diffs.push({ key: id, label: meta.name, delta: d, good: d > 0 });
  }
  const moodDiffs = applyEffects({ mood: mode.mood, stress: mode.stress }, { sourceType: 'study' });
  for (const d of moodDiffs) if (!diffs.some(x => x.key === d.key)) diffs.push(d);
  s.lastPracticeTurn[sub.id] = now;

  pending = null;
  closeModal();
  spendStamina(mode.cost);
  s.totals.studyMode = (s.totals.studyMode || 0) + 1;
  if (!Array.isArray(s.weekLog)) s.weekLog = [];
  s.weekLog.push({
    type: 'study-mode', icon: mode.icon,
    title: `${mode.name} · ${mode.id === 'review' ? '三科' : sub.name}`,
    summary: mode.id === 'weak' ? '把最薄弱的那块啃了一遍，错题本薄了一页。' : mode.desc,
    diffs: diffs.filter(d => d.delta !== 0), valence: 0
  });
  renderGame();
  saveGame();
  beginEvent('study', { cost: mode.cost, mode: mode.id, subject: sub.id });
  return true;
}

/* ---- 技艺专精面板 ---- */
function skillModeInfo(id) { return SKILL_MODES.find(m => m.id === id) || null; }
function skillModeBlocked(s, mode) {
  if (!mode) return '不存在的练法';
  if (!currentSkill(s)) return '还没有爱好工具，先去零花钱商店买一件';
  if (mode.id === 'breakthrough') {
    if (!s.skill.bottleneck) return '还没卡瓶颈，多练几周再来';
    if ((s.pocket || 0) < 10) return '请老师 / 看展需要 ¥10';
  }
  if (mode.id === 'showcase') {
    if (s.week !== SKILL_SHOWCASE_WEEK) return `展演只在每学年第 ${SKILL_SHOWCASE_WEEK} 周报名`;
    if ((s.skill.exp || 0) < 35) return '熟练度要到 35 才拿得出手';
    if (s.skill.showcaseGrade === s.grade) return '这学年的展演已经报过名了';
  }
  return null;
}
function openSkillPanel() {
  const s = state;
  if (!s || pending || s.stamina < 2) {
    if (s) showToast('体力不够啦，先结束本周休息一下');
    return false;
  }
  const owned = ownedHobbies(s);
  if (!owned.length) { showToast('还没有爱好工具，先去零花钱商店看看'); return false; }
  if (!owned.some(h => h.id === (s.skill && s.skill.id))) s.skill.id = owned[0].id;
  pending = { kind: 'chooser-skill' };
  setModal(renderSkillPanel(), { friend: true });
  return true;
}
function pickSkill(id) {
  const s = state;
  if (!s || !pending || pending.kind !== 'chooser-skill') return false;
  if (!ownedHobbies(s).some(h => h.id === id)) return false;
  if (s.skill.id !== id) {
    s.skill.id = id;
    s.skill.streak = 0; // 换手艺要重新找手感
    showToast('换了手艺，连击从零开始');
  }
  setModal(renderSkillPanel(), { friend: true });
  return true;
}
function onSkillChoose(modeId) {
  const s = state;
  if (!s || !pending || pending.kind !== 'chooser-skill') return false;
  const mode = skillModeInfo(modeId);
  const block = skillModeBlocked(s, mode);
  if (block) { showToast(block); return false; }
  if (s.stamina < mode.cost) { showToast('体力不够啦'); return false; }
  const h = currentSkill(s);
  const now = absTurn(s);
  const sk = s.skill;
  const diffs = [];
  let title = '', summary = '', valence = 0;

  if (mode.id === 'practice') {
    const broke = sk.streak > 0 && (now - sk.lastTurn) >= 2;
    if (broke) { sk.streak = 0; growthGain(s, 'skill', -2); }
    const before = sk.exp;
    sk.exp = clamp(sk.exp + 5 + (sk.streak >= 2 ? 2 : 0), 0, 100); // 第 3 周连练起额外 +2
    sk.streak += 1;
    sk.lastTurn = now;
    const eff = h.id === 'sport' ? { body: 1, mood: 1 } : { charm: 1, mood: 1 };
    diffs.push.apply(diffs, applyEffects(eff, { sourceType: 'hobby' }));
    if (sk.exp - before) diffs.push({ key: 'skillExp', label: '技艺力', delta: sk.exp - before, good: true });
    title = `练${h.name} · 第 ${sk.streak} 周`;
    summary = broke ? '隔了一阵没练，手感生疏了些，不过重新捡了回来。' : '一遍一遍地练，手上越来越有分寸。';
  } else if (mode.id === 'breakthrough') {
    s.pocket = Math.max(0, (s.pocket || 0) - 10);
    const before = sk.exp;
    sk.exp = clamp(sk.exp + 14, 0, 100);
    sk.bottleneck = false;
    // breakGrade 记录已经突破过的最高瓶颈阈值，避免突破后又立刻卡在同一个坎上
    const cleared = SKILL_BOTTLENECKS.filter(th => th <= sk.exp);
    if (cleared.length) sk.breakGrade = Math.max(sk.breakGrade || 0, cleared[cleared.length - 1]);
    sk.lastTurn = now;
    sk.streak += 1;
    diffs.push({ key: 'pocket', label: '零花钱', delta: -10, good: false });
    if (sk.exp - before) diffs.push({ key: 'skillExp', label: '技艺力', delta: sk.exp - before, good: true });
    diffs.push.apply(diffs, applyEffects({ mood: 2, stress: -1 }, { sourceType: 'hobby' }));
    title = `请人点拨 · ${h.name}`;
    summary = '老师一眼点破了卡住你的地方，练了这么久，忽然就通了。';
    valence = 1;
  } else if (mode.id === 'showcase') {
    const before = sk.exp;
    sk.exp = clamp(sk.exp + 8, 0, 100);
    sk.showcaseGrade = s.grade;
    sk.lastTurn = now;
    const lv = skillLevel(s);
    const work = { name: `${GRADE_NAMES[s.grade]} · ${h.name}${lv.index >= 3 ? '入选作品' : '习作'}`, icon: h.icon, grade: s.grade, tier: lv.label };
    sk.works.push(work);
    s.totals.showcase = (s.totals.showcase || 0) + 1;
    diffs.push({ key: 'skillExp', label: '技艺力', delta: sk.exp - before, good: true });
    diffs.push.apply(diffs, applyEffects({ charm: 2, mood: 5, stress: -1 }, { sourceType: 'hobby' }));
    title = `展演 · ${work.name}`;
    summary = `你把${h.name}交了出去，${lv.index >= 3 ? '还被老师贴在了展示栏上' : '不管结果如何，这一年的功夫有了落点'}。`;
    valence = 1;
  }
  // 跨过瓶颈阈值 → 进入瓶颈，光重复没用
  for (const th of SKILL_BOTTLENECKS) {
    if (sk.exp >= th && sk.breakGrade < th && !sk.bottleneck) {
      sk.bottleneck = true;
      sk.breakGrade = th;
      summary += ' 不过越往上越吃劲，光靠重复练不动了，得找人点拨。';
      break;
    }
  }
  if (h.id === 'sport' && !s.yearCounts) s.yearCounts = { sport: 0, social: 0 };
  if (h.id === 'sport' && s.yearCounts) s.yearCounts.sport += 1;

  pending = null;
  closeModal();
  spendStamina(mode.cost);
  s.totals.skill = (s.totals.skill || 0) + 1;
  s.totals.hobby = (s.totals.hobby || 0) + 1;
  if (!Array.isArray(s.weekLog)) s.weekLog = [];
  s.weekLog.push({ type: 'skill', hobby: h.id, icon: h.icon, title, summary, diffs: diffs.filter(d => d.delta !== 0), valence });
  renderGame();
  saveGame();
  showToast(mode.id === 'showcase' ? `🎪 ${title}` : `🏅 ${title}`);
  return true;
}

/* ---- 财商经营面板 ---- */
function financeGoal(id) { return FINANCE_GOALS.find(g => g.id === id) || FINANCE_GOALS[0]; }
function generateFinanceDeal(s) {
  const f = s.finance || {};
  const cands = FINANCE_DEALS.filter(d => (d.minGrade || 1) <= s.grade);
  if (!cands.length) return null;
  const recent = new Set((f.recent || []).slice(-3));
  const pool = cands.filter(d => !recent.has(d.id));
  const pick = pickOne(pool.length ? pool : cands);
  f.deal = Object.assign({}, pick, { weekKey: weekKey(s) });
  f.recent = (f.recent || []).concat(pick.id).slice(-5);
  return f.deal;
}
function currentFinanceDeal(s) {
  const d = s.finance && s.finance.deal;
  if (d && d.weekKey === weekKey(s)) return d;
  return generateFinanceDeal(s);
}
function openFinancePanel() {
  const s = state;
  if (!s || pending) return false;
  currentFinanceDeal(s);
  pending = { kind: 'chooser-finance' };
  setModal(renderFinancePanel(), { friend: true });
  return true;
}
function onFinanceAction(kind, arg) {
  const s = state;
  if (!s || !pending || pending.kind !== 'chooser-finance') return false;
  const f = s.finance;
  const wk = weekKey(s);
  const diffs = [];
  let title = '', text = '', valence = 0;
  const money = (delta, label) => {
    if (!delta) return;
    const before = s.pocket || 0;
    s.pocket = clamp(before + delta, 0, 999);
    const d = s.pocket - before;
    if (d) diffs.push({ key: 'pocket', label: label || '零花钱', delta: d, good: d > 0 });
  };
  const exp = (delta) => {
    const before = f.exp;
    f.exp = clamp(f.exp + delta, 0, 100);
    if (f.exp !== before) diffs.push({ key: 'finExp', label: '财商力', delta: f.exp - before, good: true });
  };

  if (kind === 'save') {
    const amt = clamp(Number(arg) || 5, 1, s.pocket || 0);
    if (amt <= 0) { showToast('手头没有可存的钱'); return false; }
    s.pocket -= amt; f.saved += amt;
    diffs.push({ key: 'pocket', label: '零花钱', delta: -amt, good: false });
    if (f.saveExpWeekKey !== wk) { f.saveExpWeekKey = wk; exp(amt >= 5 ? 2 : 1); }
    diffs.push.apply(diffs, applyEffects({ mood: 1, stress: -1 }, { sourceType: 'none' }));
    title = `存进储蓄罐 ¥${amt}`;
    text = `铁盒里又沉了一点。攒着不花需要忍住，但心里也多了一份踏实。`;
    valence = 1;
  } else if (kind === 'withdraw') {
    const amt = clamp(Number(arg) || 5, 1, f.saved || 0);
    if (amt <= 0) { showToast('储蓄罐里是空的'); return false; }
    f.saved -= amt; money(amt, '储蓄取出');
    title = `从储蓄罐取出 ¥${amt}`;
    text = '攒了这么久，总算到了要用它的时候。';
  } else if (kind === 'redeem') {
    const goal = financeGoal(arg);
    if (f.saved < goal.amount) { showToast(`还差 ¥${goal.amount - f.saved} 才够${goal.name}`); return false; }
    if (hasItem(s, goal.item)) { showToast('这件东西家里已经有了'); return false; }
    f.saved -= goal.amount;
    s.items = (s.items || []).concat(goal.item);
    exp(6);
    diffs.push.apply(diffs, applyEffects({ mood: 4, stress: -2 }, { sourceType: 'none' }));
    title = `兑现目标：${goal.icon} ${goal.name}`;
    text = '看着储蓄罐一点点装满，再到今天真正把它带回家，你第一次尝到「等一等」的回报。';
    valence = 1;
  } else if (kind === 'job') {
    if (f.jobWeekKey === wk) { showToast('这周已经接过小活了'); return false; }
    const job = FINANCE_JOBS[(s.grade + (s.week - 1)) % FINANCE_JOBS.length];
    const pay = job.pay + Math.floor((f.exp || 0) / 35) + Math.floor((s.grade - 1) / 2);
    f.jobWeekKey = wk;
    money(pay, '打工收入');
    exp(job.exp);
    diffs.push.apply(diffs, applyEffects({ mood: -2, stress: 2, body: -1 }, { sourceType: 'none' }));
    title = `${job.icon} ${job.text}`;
    text = `忙了一阵，挣到 ¥${pay}。钱来得不容易，花的时候也更知道掂量。`;
  } else if (kind === 'deal') {
    const d = currentFinanceDeal(s);
    if (!d) { showToast('这周没有机会'); return false; }
    if (f.dealWeekKey === wk) { showToast('这周的机会已经处理过了'); return false; }
    f.dealWeekKey = wk;
    const take = Number(arg) === 1;
    if (take) {
      if ((s.pocket || 0) < d.stake) { showToast(`手头不到 ¥${d.stake}，接不了这个`); return false; }
      money(-d.stake, '本金');
      const chance = clamp(d.success + ((f.exp || 0) - 30) / 280 + ((s.wellnessExp || 0) >= 55 ? 0.03 : 0), 0.12, 0.92);
      const win = Math.random() < chance;
      if (win) {
        const profit = d.stake + 2 + Math.floor((f.exp || 0) / 40);
        money(profit, '回报');
        f.earned = (f.earned || 0) + profit;
        exp(5);
        text = d.win;
        valence = 1;
      } else {
        f.lost = (f.lost || 0) + d.stake;
        exp(1);
        diffs.push.apply(diffs, applyEffects({ mood: -3, stress: 2 }, { sourceType: 'none' }));
        text = d.lose;
        valence = -1;
      }
      title = `${d.icon} ${d.title} · ${win ? '划算' : '踩了坑'}`;
      s.totals.financeDeal = (s.totals.financeDeal || 0) + 1;
    } else {
      f.deal = null;
      exp(d.id === 'deal_trick' ? 4 : 2);
      diffs.push.apply(diffs, applyEffects({ mood: 1 }, { sourceType: 'none' }));
      title = `${d.icon} 没接「${d.title}」`;
      text = d.id === 'deal_trick' ? '多问了一句、没急着掏钱，这种警觉比赚几块钱更值。' : '忍住没动心，钱还安安稳稳躺在口袋里。';
      valence = 1;
    }
  } else if (kind === 'repay') {
    if ((f.debt || 0) <= 0) { showToast('没有欠债'); return false; }
    if ((s.pocket || 0) < 5) { showToast('手头不够 ¥5 还债'); return false; }
    money(-5, '还债');
    f.debt = Math.max(0, f.debt - 5);
    exp(2);
    diffs.push.apply(diffs, applyEffects({ stress: -2, mood: 1 }, { sourceType: 'none' }));
    title = '还掉 ¥5 欠款';
    text = '肩上轻了一点。以后借钱之前，会先想想怎么还。';
    valence = 1;
  } else return false;

  pending = null;
  closeModal();
  s.totals.finance = (s.totals.finance || 0) + 1;
  if (!Array.isArray(s.weekLog)) s.weekLog = [];
  s.weekLog.push({ type: 'finance', icon: '🪙', title, summary: brief(text, 60), diffs: diffs.filter(d => d.delta !== 0), valence });
  renderGame();
  saveGame();
  showToast(`🪙 ${title}`);
  return true;
}

/* ---- 协作力：牵头做一件事 ---- */
const LEAD_PROJECTS = [
  { title: '张罗一次班级活动', desc: '班里想办一次读书分享，没人愿意牵头，你站了出来。', ok: '你排场地、分任务、挨个催，活动那天全班都到齐了。老师说「有你在事情就有着落」。', no: '临到当天有人爽约，场面有点乱，你忙了一整天还是没兜住。' },
  { title: '替被起外号的同学说话', desc: '新同学又被围着取笑，你决定不再只是旁观。', ok: '你把话讲清楚，也拉了两位同学一起挡在前面。事情平了，班里看你的眼神不一样了。', no: '起哄的人反过来把矛头对准你，闹到了老师那里，几天里都不太好受。' },
  { title: '调解朋友的争执', desc: '两位好朋友因为一件事僵住了，都来找你评理。', ok: '你没急着站队，先让两边把话说完，最后拉他们一起吃了顿饭。', no: '说了一句偏向的话，两边都不太满意，好几周没一起玩。' }
];
function openLeadChooser() {
  const s = state;
  if (!s || (pending && pending.kind !== 'chooser-friend') || s.stamina < 2) { if (s) showToast('体力不够啦'); return false; }
  if (s.leadWeekKey === weekKey(s)) { showToast('这周已经牵头过一次了'); return false; }
  if (!s.friends || !s.friends.length) { showToast('还没有可以一起做事的朋友'); return false; }
  pending = { kind: 'chooser-lead' };
  setModal(renderLeadChooser(), { friend: true });
  return true;
}
function onLeadChoose(idx) {
  const s = state;
  if (!s || !pending || pending.kind !== 'chooser-lead') return false;
  const proj = LEAD_PROJECTS[clamp(Number(idx) || 0, 0, LEAD_PROJECTS.length - 1)];
  if (s.leadWeekKey === weekKey(s)) return false;
  if (s.stamina < 2) { showToast('体力不够啦'); return false; }
  const avgRel = mean((s.friends || []).map(f => f.relation));
  const chance = clamp(0.44 + (s.socialExp || 0) / 190 + avgRel / 320, 0.25, 0.86);
  const win = Math.random() < chance;
  const diffs = [];
  const seBefore = s.socialExp || 0;
  s.socialExp = clamp(seBefore + (win ? 9 : 3), 0, 100);
  diffs.push({ key: 'socialExp', label: '协作力', delta: s.socialExp - seBefore, good: true });
  if (win) {
    for (const f of s.friends) f.relation = clamp(f.relation + 2, 0, 100);
    diffs.push({ key: 'friendRel', label: '朋友好感', delta: 2, good: true });
    diffs.push.apply(diffs, applyEffects({ mood: 4, stress: 1 }, { sourceType: 'friend' }));
  } else {
    diffs.push.apply(diffs, applyEffects({ mood: -3, stress: 3 }, { sourceType: 'friend' }));
  }
  s.leadWeekKey = weekKey(s);
  pending = null;
  closeModal();
  spendStamina(2);
  s.totals.lead = (s.totals.lead || 0) + 1;
  s.totals.friend = (s.totals.friend || 0) + 1;
  if (!Array.isArray(s.weekLog)) s.weekLog = [];
  s.weekLog.push({ type: 'lead', icon: '🤝', title: `牵头：${proj.title}`, summary: win ? proj.ok : proj.no, diffs: diffs.filter(d => d.delta !== 0), valence: win ? 1 : -1 });
  renderGame();
  saveGame();
  showToast(win ? '🤝 这事你张罗成了' : '🤝 没兜住，也算长了经验');
  return true;
}

/* ---- 身心力：好好休息 ---- */
function onRest() {
  const s = state;
  if (!s || pending) return false;
  if (s.restWeekKey === weekKey(s)) { showToast('这周已经好好休息过了'); return false; }
  if (s.stamina < 2) { showToast('体力不够啦'); return false; }
  const before = s.wellnessExp || 0;
  s.wellnessExp = clamp(before + 5, 0, 100);
  const diffs = [{ key: 'wellExp', label: '身心力', delta: s.wellnessExp - before, good: true }];
  diffs.push.apply(diffs, applyEffects({ mood: 3, stress: -5 }, { sourceType: 'none' }));
  s.restWeekKey = weekKey(s);
  spendStamina(2);
  s.totals.rest = (s.totals.rest || 0) + 1;
  if (!Array.isArray(s.weekLog)) s.weekLog = [];
  s.weekLog.push({ type: 'rest', icon: '💪', title: '早睡一次，好好休息', summary: '放下练习册，洗个热水澡早早躺下。第二天醒来，整个人都松快了。', diffs: diffs.filter(d => d.delta !== 0), valence: 1 });
  renderGame();
  saveGame();
  showToast('💪 好好休息了一下');
  return true;
}

/* ---- 每周末的素养结算 ---- */
function settleGrowthWeek(s) {
  const notes = [];
  const now = absTurn(s);
  // 1) 三科遗忘
  let decayed = 0;
  for (const sj of SUBJECTS) {
    const raw = ((s.lastPracticeTurn || {})[sj.id] ?? -9);
    const gap = raw < 0 ? 1 : now - raw;
    const extra = Math.floor((s.grade - 1) / 2); // 高年级遗忘更快，不能靠一次复习躺到毕业
    const loss = gap <= 0 ? 0 : (gap === 1 ? 2 : 3) + extra;
    if (loss > 0 && (s.subjects[sj.id] || 0) > 0) {
      const before = s.subjects[sj.id];
      s.subjects[sj.id] = Math.max(0, before - loss);
      decayed += before - s.subjects[sj.id];
    }
  }
  if (decayed >= 3) notes.push(`📚 有阵子没碰功课，三科掌握度掉了 ${decayed}`);
  s.wrongBook = (s.wrongBook || []).map(w => Object.assign({}, w, { weeksLeft: w.weeksLeft - 1 })).filter(w => w.weeksLeft > 0);
  // 2) 技艺连击 / 生疏
  const sk = s.skill || {};
  if (sk.streak > 0 && (now - (sk.lastTurn ?? -9)) >= 2) {
    sk.streak = 0;
    sk.exp = Math.max(0, (sk.exp || 0) - 2);
    notes.push('🏅 隔了两周没练，手艺有点生疏');
  }
  // 3) 储蓄利息与债务
  const f = s.finance || {};
  if ((f.saved || 0) >= 10) {
    const rate = 0.005 + clamp((f.exp || 0) / 100, 0, 1) * 0.005;
    const interest = Math.min(3, Math.floor(f.saved * rate));
    if (interest > 0) { f.saved += interest; notes.push(`🪙 储蓄利息 +¥${interest}`); }
  }
  if ((f.debt || 0) > 0) {
    s.stats.mood = clamp(s.stats.mood - 2, 0, 100);
    s.stats.stress = clamp(s.stats.stress + 2, 0, 100);
    notes.push(`🪙 还欠着 ¥${f.debt}，心里总惦记`);
  }
  f.deal = null; // 下周换一个新的机会 / 陷阱
  // 4) 身心力：只有好好休息或真去运动才长，光坐着画画不算；硬撑 / 高压扣分
  const log = s.weekLog || [];
  const rested = log.some(e => e.type === 'rest');
  const exercised = log.some(e => (e.type === 'skill' && e.hobby === 'sport')
    || (e.type === 'place' && SPORT_PLACES.includes(e.eventId || '')));
  const strained = log.some(e => (e.type === 'study-mode' && /冲刺/.test(e.title || ''))
    || (e.type === 'dilemma' && /睡前|熬夜/.test(e.title || ''))) || s.stats.stress >= 75;
  const cared = rested || exercised;
  const wDelta = (rested ? 3 : 0) + (exercised ? 2 : 0) - (strained ? 3 : 0) + (!cared && !strained ? -1 : 0);
  if (wDelta) {
    const before = s.wellnessExp || 0;
    s.wellnessExp = clamp(before + wDelta, 0, 100);
    const newMax = computeMaxStamina(s);
    if (newMax > (s.maxStamina || 10)) notes.push(`💪 作息稳住了，精力上限涨到 ${newMax}`);
  }
  s.maxStamina = computeMaxStamina(s);
  return notes;
}

/* ---- 小升初分流 ---- */
function pickGradTrack(s) {
  const g = (k) => growthValue(s, k);
  const avg = s.exams && s.exams.length ? mean(s.exams.map(e => e.score)) : (s.exams && s.exams[s.exams.length - 1] ? s.exams[s.exams.length - 1].score : 0);
  const lastScore = s.exams && s.exams.length ? s.exams[s.exams.length - 1].score : 0;
  const works = (s.skill && s.skill.works || []).length;
  const tr = (id) => GRADE_TRACKS.find(x => x.id === id);
  const ac = g('academic'), sk = g('skill'), fi = g('finance'), so = g('social'), we = g('wellness');
  // 先看你真正把时间押在了哪里，再看分数
  if (sk >= 60 && (works >= 2 || sk >= 75) && ac < 95) return tr('specialty');
  if (so >= 55 && fi >= 50 && we >= 45) return tr('comprehensive');
  if (ac >= 75 && (lastScore >= 84 || avg >= 82)) return tr('key');
  if (sk >= 60) return tr('specialty');
  if ((so >= 60 && fi >= 45) || (so >= 60 && we >= 45) || (fi >= 60 && we >= 45)) return tr('comprehensive');
  return tr('regular');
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
  // 情绪困扰（难过 / 生气 / 焦虑）会让注意力打折
  m *= emotionStudyMult(s);
  return clamp(m, 0.45, 1.5);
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
        if (val <= 0) { if (sourceType === 'gift') val = 1; else continue; }
      } else {
        let m = 1;
        if (s.quirk.id === 'stubborn') m *= 1.2;
        val = -Math.max(1, Math.round(-val * m));
      }
    } else if (key === 'familyRel') {
      if (val > 0) {
        const relFactor = relationFactor(s.familyRel);
        val = Math.round(val * relFactor);
        if (val <= 0) { if (sourceType === 'gift') val = 1; else continue; }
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
const SAVE_VERSION = 8;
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
    ensureSystems(s);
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
  if (!state.wish && !state.wishCooldown) newWish(state);
  if (!state.dilemma && state.introDone) newDilemma(state);
  state.maxStamina = computeMaxStamina(state);
  state.weekToast = '';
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
  if (type === 'hobby' && extra.hobby && extra.hobby.id === 'sport') state.yearCounts.sport += 1;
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
    finalizeEvent(branch.effects, branch.result, branch.chain || ch.chain, ch.meta, branch.foreshadow || ch.foreshadow || ev.foreshadow);
    return;
  }
  finalizeEvent(ch.effects, ch.result, ch.chain, ch.meta, ch.foreshadow || ev.foreshadow);
}

function onReveal() {
  if (!pending || pending.kind !== 'event' || pending.phase !== 'intro') return;
  const ev = pending.event;
  if (!ev.auto) return;
  finalizeEvent(ev.effects, ev.result, ev.chain, ev.meta, ev.foreshadow);
}

function finalizeEvent(effects, resultText, chainSpec, meta, foreshadowId) {
  const s = state;
  const diffs = applyEffects(effects, {
    sourceType: pending.sourceType,
    friend: pending.ctx.friend || null
  });
  pending.phase = 'outcome';
  pending.resultText = resultText;
  pending.diffs = diffs;
  pending.wishDone = null;
  pending.newEmotion = null;
  pending.newFriend = null;
  pending.friendBonus = 0;
  pending.pocketBonus = 0;
  pending.plantedForeshadow = null;
  pending.echoResolved = null;

  // 连续事件链：由选项决定下一步（step 0 或不写 → 结束）
  if (chainSpec && chainSpec.id) {
    if (chainSpec.step > 0) s.chain = { id: chainSpec.id, step: chainSpec.step };
    else s.chain = null;
  } else if (pending.event && pending.event.chainId) {
    s.chain = null;
  }

  if (!pending.isIntro) {
    // 选项附加效果：交到新朋友 / 所有朋友涨好感 / 生日红包
    if (meta) {
      if (meta.addFriend) {
        if ((s.friends || []).length < 6) {
          const nf = makeFriend(s, meta.addFriend);
          s.friends.push(nf);
          pending.newFriend = nf;
        } else if (meta.friendBonus == null) {
          meta.friendBonus = 1;
        }
      }
      if (meta.friendBonus) {
        for (const f of s.friends || []) f.relation = clamp(f.relation + meta.friendBonus, 0, 100);
        pending.friendBonus = meta.friendBonus;
      }
      if (meta.pocketBonus) {
        s.pocket = Math.min(999, (s.pocket || 0) + meta.pocketBonus);
        pending.pocketBonus = meta.pocketBonus;
      }
    }
    // 伏笔：选择埋下的后续（几周后会有回响）
    if (foreshadowId) {
      const planted = plantForeshadow(s, foreshadowId, { friendId: pending.ctx.friend ? pending.ctx.friend.id : null });
      if (planted) pending.plantedForeshadow = planted;
    }
    if (pending.isEcho) {
      const fm = foreshadowMeta(pending.echoId) || {};
      pending.echoResolved = { icon: fm.icon || '🔖', title: pending.echoTitle || fm.title || '之前埋下的伏笔' };
    }
    const fullText = fmt(resultText, pending.ctx);
    s.weekLog.push({
      type: pending.sourceType,
      eventId: pending.event.id,
      icon: pending.event.icon,
      title: pending.event.title,
      summary: brief(fullText, 46),
      diffs: diffs,
      valence: pending.event.valence || 0
    });
    // 心愿（欲望）：这次行动正好满足了当前心愿 → 额外奖励
    const wish = trySatisfyWish(s, pending.sourceType, pending.ctx);
    if (wish) {
      pending.wishDone = wish;
      pending.diffs = pending.diffs.concat(wish.diffs);
    }
    // 情绪困扰：心情大跌或者触发倒霉事件时，可能留下难过 / 生气 / 焦虑
    const moodDiff = diffs.find(d => d.key === 'mood');
    let chance = 0;
    if (moodDiff && moodDiff.delta <= -4) chance = 0.42;
    else if (pending.event.valence === -1 && moodDiff && moodDiff.delta < 0) chance = 0.22;
    if (chance > 0 && Math.random() < chance) {
      const emo = grantEmotion(s, pickOne(EMOTION_KEYS));
      if (emo) pending.newEmotion = { type: emo.type, isNew: emo.isNew };
    }
  }
  renderEventModal();
}

function onContinueEvent() {
  if (!pending || pending.kind !== 'event' || pending.phase !== 'outcome') return;
  const wasIntro = !!pending.isIntro;
  const wasStart = !!pending.isSudden || !!pending.isEcho;
  pending = null;
  closeModal();

  if (wasIntro) {
    state.introDone = true;
    if (!state.wish) newWish(state);
    if (!state.dilemma) newDilemma(state);
    renderGame();
    saveGame();
    showToast('一年级开学啦，第一周开始 ⚡');
    if (typeof maybeShowOnboarding === 'function') maybeShowOnboarding();
  } else if (wasStart) {
    // 突发事件结束：把被事件让位的周提示补上
    renderGame();
    const msg = state.weekToast || '';
    state.weekToast = '';
    saveGame();
    if (msg) showToast(msg);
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
  // 本周两难还没选：拖到周末两头落空
  const missedDilemma = settleDilemmaTimeout(s);
  const missedNote = missedDilemma ? ' · ⚖️ 两难没来得及选，两头落空' : '';
  s.dilemma = null; // 进入下一周：清掉上周（无论选没选）的两难，稍后生成新的

  if (s.week < WEEKS_PER_GRADE) {
    // ---- 心愿结算：到期没满足 → 压力大增、心情大降，还可能憋出情绪 ----
    const notes = [];
    if (s.wish) {
      s.wish.weeksLeft -= 1;
      if (s.wish.weeksLeft <= 0) {
        const w = s.wish;
        const wdiffs = applyEffects({ mood: -11, stress: 15 }, { sourceType: 'wish' });
        s.wish = null;
        s.wishFailed = (s.wishFailed || 0) + 1;
        s.wishCooldown = 0;
        s.wishDoneInfo = null;
        let emo = null;
        if (Math.random() < 0.55) emo = grantEmotion(s, pickOne(['sad', 'angry']));
        s.weekLog.push({
          type: 'milestone', eventId: 'wish_fail', icon: '💔',
          title: `心愿落空：${w.title}`,
          summary: `「${w.how}」这件事到最后也没做成，心里像堵了块石头。`,
          diffs: wdiffs, valence: -1
        });
        notes.push(`💔 心愿「${w.title}」落空${emo ? `，你有点${EMOTIONS[emo.type].label}` : ''}`);
      }
    }

    // ---- 情绪：焦虑每周加压；到期自然平复 ----
    for (const e of s.emotions.slice()) {
      const d = EMOTIONS[e.type];
      if (d && d.weeklyStress) s.stats.stress = clamp(s.stats.stress + d.weeklyStress, 0, 100);
      e.weeksLeft -= 1;
      if (e.weeksLeft <= 0) {
        removeEmotion(s, e.type);
        notes.push(`${d ? d.label : '情绪'}慢慢平复了`);
      }
    }
    // 压力太高也可能憋出焦虑
    if (s.stats.stress >= 82 && !s.emotions.some(x => x.type === 'anxious') && Math.random() < 0.35) {
      if (grantEmotion(s, 'anxious')) notes.push('压力太大，有点焦虑');
    }

    // ---- 零花钱到账 ----
    const allow = weeklyAllowance(s);
    s.pocket = Math.min(999, (s.pocket || 0) + allow);

    archiveWeek();
    s.weeksPlayed = (s.weeksPlayed || 0) + 1;

    // ---- 成长素养周结算：遗忘、技艺生疏、储蓄利息、债务、作息（须在本周周记清空前算） ----
    const growthNotes = settleGrowthWeek(s);
    if (growthNotes.length) notes.push.apply(notes, growthNotes);

    // 周末恢复（和成长一样按学年周数缩放；难过时心情恢复减半）
    const rec = round2(2 * turnScale());
    const recMood = s.emotions.some(e => e.type === 'sad') ? round2(rec * 0.5) : rec;
    s.stats.stress = clamp(s.stats.stress - rec, 0, 100);
    let extra = '';
    if (s.stats.stress >= 80) {
      s.stats.mood = clamp(s.stats.mood - recMood, 0, 100);
      extra = `；压力太大，心情 -${recMood}`;
    } else if (s.stats.mood < 45) {
      s.stats.mood = clamp(s.stats.mood + recMood, 0, 100);
      extra = `；好好休息，心情 +${recMood}`;
    }

    // 体质差还硬学：可能病倒（体质 -1、心情 -4，下周体力 -2）
    const sick = maybeFallSick(s);

    s.week += 1;
    s.weekLog = [];
    s.stamina = sick ? Math.max(4, s.maxStamina - 2) : s.maxStamina;
    // 心愿冷却与新心愿：满足后隔一周，落空/到期则下周就冒新的（大概两周一个）
    if (s.wishCooldown > 0) s.wishCooldown -= 1;
    let newWishTitle = '';
    if (!s.wish && s.wishCooldown <= 0) {
      const nw = newWish(s);
      if (nw) newWishTitle = ` · 新的心愿：${nw.icon} ${nw.title}`;
    }
    // 新的一周：新的两难（每周一个「只能选一样」的抉择）
    let dilemmaNote = '';
    if (!s.dilemma) {
      const nd = newDilemma(s);
      if (nd) dilemmaNote = ' · ⚖️ 新的两难等着你';
    }
    // 这周谁过生日（自己生日会触发生日事件，不在这里提示）
    const bdayWho = [];
    if (!(s.birthday && s.birthday.week === s.week)) {
      for (const f of s.friends) if (f.birthday && f.birthday.week === s.week) bdayWho.push(f.name);
      const pb = s.parentBirthdays || {};
      if (pb.mom && pb.mom.week === s.week) bdayWho.push('妈妈');
      if (!s.family.singleParent && pb.dad && pb.dad.week === s.week) bdayWho.push('爸爸');
    }
    if (bdayWho.length) notes.push(`🎂 这周生日：${bdayWho.join('、')}`);

    renderGame();
    saveGame();
    let msg = sick
      ? `第 ${s.week} 周开始 · 🤒 你病倒了：${sick.chip}，这周体力只有 ${s.stamina}`
      : `第 ${s.week} 周开始 · 体力回满，压力 -${rec}${extra}`;
    if (allow > 0) msg += ` · 零花钱 +${allow}元`;
    if (notes.length) msg += ' · ' + notes.join(' · ');
    msg += newWishTitle + dilemmaNote + missedNote;
    s.weekToast = msg;
    const hasSudden = maybeTriggerWeekStart();
    if (!hasSudden) { s.weekToast = ''; showToast(msg); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  // 第 10 周结束：期末考试
  archiveWeek();
  s.weeksPlayed = (s.weeksPlayed || 0) + 1;
  startExam();
}

/* 期末考试：分数构成。属性基准随标度上调（STAT_BASE），权重相应减小，保证分数仍在 0–100 */
const EXAM_BASE = 18;
const EXAM_K_KNOW = 0.90;      // 由三科加权掌握度驱动，是期末分的绝对主力
const EXAM_GRADE_DEMAND = 0.07; // 年级越高，同样的掌握度折算的分越少（要求更严）
const SUBJECT_CAPS = [45, 60, 72, 84, 94, 100]; // 每学年的掌握度天花板，逐年抬高
const EXAM_K_INTEL = 0.09;
const EXAM_K_WILL = 0.06;
const EXAM_K_MOOD = 0.04;
const EXAM_FREE_STRESS = 55;
const EXAM_K_STRESS = 0.14;

function examParts(s) {
  const masteryPart = clamp(Math.round(s.mastery || 0), 0, 8);
  const kPart = Math.round(subjectAvg(s) / (1 + (s.grade - 1) * EXAM_GRADE_DEMAND) * EXAM_K_KNOW);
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
  // 考试暴露薄弱科，记入错题本；三科掌握度跨学年保留，但高年级要求更高
  refreshWrongBook(s);
  // 学年画像 + 六年级小升初分流
  const report = { grade: s.grade, score, levels: growthProfile(s), track: null };
  if (s.grade === 6) {
    s.gradTrack = pickGradTrack(s);
    report.track = s.gradTrack;
  }
  s.yearReports = (s.yearReports || []).filter(r => r.grade !== s.grade);
  s.yearReports.push(report);
  // 学期翻篇：没完成的心愿不再追究（不罚款），新学期重新开始
  s.wish = null;
  s.wishCooldown = 0;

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
    subjects: Object.assign({}, s.subjects),
    yearReport: report,
    gradTrack: s.gradTrack,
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
  state.chain = null;          // 连续事件不跨学年
  state.dilemma = null;        // 新学期换新的两难
  state.stats.knowledge = 0;
  state.mastery = 0;
  state.finance = state.finance || {};
  state.finance.deal = null;
  state.skill = state.skill || {};
  state.skill.bottleneck = false;
  state.skill.breakGrade = 0;
  state.maxStamina = computeMaxStamina(state);
  state.stamina = state.maxStamina;
  newWish(state);
  newDilemma(state);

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
    const opened = unlockedNow.filter(k => ABILITY_KEYS.includes(k));
    if (opened.length) msg += `（新能力开启：${opened.map(k => STAT_META[k].label).join(' / ')}）`;
  }
  for (const d of changes) {
    msg += ` · ${d.reason ? d.reason + '，' : '年龄增长，'}${d.label} ${signed(d.delta)}`;
  }
  state.weekToast = msg;
  const hasSudden = maybeTriggerWeekStart();
  if (!hasSudden) { state.weekToast = ''; showToast(msg); }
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
  if ((s.wishDone || 0) >= 4 && (s.wishFailed || 0) <= 1) addTag('🌟', '心想事成');
  else if ((s.wishFailed || 0) >= 3) addTag('💔', '学着和遗憾相处');
  if ((totals.hobby || 0) >= 8) addTag('🎨', '小有才艺');
  if ((totals.gift || 0) >= 5) addTag('🎁', '送礼小达人');
  if ((totals.sudden || 0) >= 10) addTag('⚡', '故事收集者');
  if ((totals.echo || 0) >= 3) addTag('🔖', '凡事有回响');
  if ((totals.study || 0) >= 30) addTag('📖', '课桌前的钉子户');
  if ((totals.place || 0) >= 18) addTag('🗺️', '闲不住的探索家');
  if ((totals.family || 0) >= 16) addTag('🍚', '顾家小能手');
  if ((totals.friend || 0) >= 16) addTag('🎈', '聚会发起人');
  if (s.exams.length >= 6 && s.exams[5].score > s.exams[0].score + 8) addTag('🚀', '越到后面越猛');

  const topTotal = Math.max(totals.study || 0, totals.friend || 0, totals.family || 0, totals.place || 0, totals.hobby || 0);
  let focusWord = '认真生活';
  if (topTotal > 0) {
    if (totals.study === topTotal) focusWord = '把最多的时间留给了课桌';
    else if (totals.friend === topTotal) focusWord = '把最多的时间留给了朋友';
    else if (totals.family === topTotal) focusWord = '把最多的时间留给了家人';
    else if (totals.hobby === topTotal) focusWord = '把最多的时间留给了自己的爱好';
    else focusWord = '把最多的时间留给了外面的世界';
  }

  const levels = growthProfile(s);
  const topGrowth = levels.slice().sort((a, b) => b.value - a.value)[0];
  const track = s.gradTrack || pickGradTrack(s);
  const works = (s.skill && s.skill.works) || [];
  if (topGrowth && topGrowth.value >= 40) addTag(topGrowth.meta.icon, topGrowth.meta.label + '突出');
  if (works.length >= 2) addTag('🏅', '留下 ' + works.length + ' 件作品');
  if ((s.finance && s.finance.saved || 0) >= 40) addTag('🪙', '会攒钱的小主人');
  if ((s.socialExp || 0) >= 55) addTag('🤝', '能把事张罗起来');
  if ((s.wellnessExp || 0) >= 55) addTag('💪', '作息稳、底子好');

  const summary = `${s.name}的小学六年，从「${s.family.name}」出发，${focusWord}，最后长成了「${title}」。` +
    (best ? ` 最亮的一刻，是${GRADE_NAMES[best.grade]}期末考试考出 ${best.score} 分的那天。` : '') +
    ` 毕业去向：${track.icon}${track.name}——${track.future}`;

  return { avg, best, avgRel, topFriend, totals, title, tags: tags.slice(0, 5), summary, focusWord, levels, track, works };
}
