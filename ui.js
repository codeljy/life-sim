/* ==========================================================================
   人生模拟器 · 界面渲染与交互
   ========================================================================== */

'use strict';

const ECONOMY_LABELS = ['', '拮据', '紧凑', '普通', '宽裕', '优渥'];

const modalRootEl = document.getElementById('modal-root');
const modalCardEl = document.getElementById('modal-card');
const toastEl = document.getElementById('toast');

let toastTimer = null;

/* ==========================================================================
   基础 UI 工具
   ========================================================================== */
function showScreen(name) {
  ['start', 'birth', 'game', 'end'].forEach(n => {
    const el = document.getElementById('screen-' + n);
    if (el) el.classList.toggle('active', n === name);
  });
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function setModal(html, opts) {
  const o = opts || {};
  let cls = 'modal-card';
  if (o.wide) cls += ' wide';
  if (o.narrow) cls += ' narrow';
  if (o.friend) cls += ' friend-modal';
  modalCardEl.className = cls;
  modalCardEl.innerHTML = html;
  modalCardEl.scrollTop = 0;
  modalRootEl.hidden = false;
  document.body.classList.add('modal-open');
  if (toastEl) toastEl.classList.remove('show');
  requestAnimationFrame(() => {
    const focusEl = modalCardEl.querySelector('[data-autofocus]') || modalCardEl.querySelector('button:not([disabled])');
    if (focusEl) {
      try { focusEl.focus({ preventScroll: true }); } catch (err) { focusEl.focus(); }
    }
  });
}

function closeModal() {
  modalRootEl.hidden = true;
  modalCardEl.innerHTML = '';
  modalCardEl.className = 'modal-card';
  document.body.classList.remove('modal-open');
}

function dismissModal() {
  if (!pending) { closeModal(); return; }
  const dismissable = ['chooser-friend', 'chooser-place', 'chooser-shop', 'chooser-hobby', 'chooser-talk', 'chooser-help',
    'timeline', 'confirm', 'talk-result', 'help-result'].includes(pending.kind);
  if (dismissable) {
    const wasResult = pending.kind === 'talk-result' || pending.kind === 'help-result';
    pending = null;
    closeModal();
    // 结果弹窗关闭后刷新主界面（数值/心愿/情绪已变）
    if (wasResult && state) renderGame();
  }
}

function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2700);
}

function refreshStart() {
  const btn = document.getElementById('btn-continue');
  if (!btn) return;
  const saved = loadSave();
  if (saved) {
    btn.hidden = false;
    btn.textContent = `继续上次的人生 · ${GRADE_NAMES[saved.grade]}第 ${saved.week} 周`;
  } else {
    btn.hidden = true;
  }
}

/* ==========================================================================
   通用 HTML 片段
   ========================================================================== */
function renderChips(diffs, emptyText) {
  if (!diffs || !diffs.length) return `<span class="chip neutral">${emptyText || '平稳度过'}</span>`;
  return diffs.map(d => {
    const meta = EFFECT_META[d.key] || {};
    return `<span class="chip ${d.good ? 'good' : 'bad'}">${meta.icon || ''} ${d.label} ${signed(d.delta)}</span>`;
  }).join('');
}

/* 属性永远是整数（提升只会是 +1 / +2），这里不再处理小数 */
function fmtStat(v) {
  return String(Math.round(Number(v) || 0));
}

/**
 * 单条属性：当前值 / 本学段上限（每个属性的上限不同）
 * 天赋型（智力/体质/魅力）= min(天赋最终上限, 阶段解锁)；情商/毅力 = 阶段解锁（人人相同）
 */
function coreStatRow(k, value, cap, finalCap) {
  const m = STAT_META[k];
  const grade = state ? state.grade : 1;
  const limit = cap == null ? statCap(k, grade) : cap;
  const unlock = STAGE_CAPS[Math.min(stageIndex(grade), STAGE_CAPS.length - 1)];
  const fc = finalCap == null && state && state.finalCaps ? state.finalCaps[k] : finalCap;
  const isTalent = TALENT_STATS.includes(k);
  const capped = isTalent && fc != null && fc < unlock; // 天赋上限先到顶了，升学也不会再涨
  const talentNote = isTalent
    ? (fc != null ? ` · 天赋最终上限 ${fc}（${talentRank(fc)}）` : '')
    : ' · 每阶段上限人人相同，起跑线看家庭与性格';
  const tip = `${m.label}：当前 ${fmtStat(value)} · 本学段上限 ${limit}${talentNote}${capped ? ' · 已到天赋上限' : ''}。${m.note || ''}`;
  // 进度条按 0–MAX_STAT（200）的真实刻度画；上限刻度随学段解锁往右跳
  return `<div class="stat-row${capped ? ' talent-capped' : ''}" style="--c:${m.color};--csoft:${m.soft}">
    <div class="stat-row-head"><span><i class="stat-ico">${m.icon}</i>${m.label}${capped ? '<small class="talent-tag">天赋上限</small>' : ''}</span><b title="${tip}">${fmtStat(value)}<small class="cap-of">/${limit}</small></b></div>
    <div class="bar stat-bar"><i style="width:${clamp(value / MAX_STAT * 100, 0, 100)}%"></i><span class="cap-mark" style="left:${clamp(limit / MAX_STAT * 100, 0, 100)}%" title="本学段上限 ${limit}"></span></div>
  </div>`;
}

/* 尚未解锁的属性（能力属性：大学后 / 工作后逐项开启） */
function lockedStatRow(k) {
  const m = STAT_META[k];
  const at = STAGE_NAMES[unlockStageFor(k)] || '大学';
  return `<div class="stat-row locked" style="--c:${m.color};--csoft:${m.soft}" title="${m.note || ''}">
    <div class="stat-row-head"><span><i class="stat-ico">${m.icon}</i>${m.label}</span><small class="lock-tag">🔒 ${at}后解锁</small></div>
    <div class="bar stat-bar"><i style="width:0%"></i></div>
  </div>`;
}

/* 能力属性块：小学阶段显示为 4 个锁定行 + 行业经验说明；解锁后按正常属性行显示 */
function abilityBlockHtml(useState) {
  const rows = ABILITY_KEYS.map(k => {
    if (useState && state && statCapFor(state.finalCaps, k, state.grade) > 0) return coreStatRow(k, state.stats[k]);
    return lockedStatRow(k);
  }).join('');
  return `<div class="ability-block">
    <div class="ability-head">🧩 能力属性 · 长大后解锁 <small>大学：专业力 / 创造力 · 工作：手艺 / 经营力</small></div>
    <div class="ability-grid">${rows}</div>
    <div class="exp-note">🧭 行业经验（工作后积累）：IT / 医疗 / 教育 / 制造 / 餐饮 / 文创 / 商贸…</div>
  </div>`;
}

function knowledgeRow(value) {
  return `<div class="stat-row knowledge" style="--c:#df6a4c;--csoft:#fbe7df">
    <div class="stat-row-head"><span><i class="stat-ico">📖</i>本学期学业</span><b>${value}<small style="font-size:10px;color:var(--ink-faint);font-weight:600"> /100</small></b></div>
    <div class="bar"><i style="width:${clamp(value, 0, 100)}%"></i></div>
  </div>`;
}

function moodFace(v) {
  if (v >= 75) return '😄';
  if (v >= 50) return '🙂';
  if (v >= 30) return '😐';
  if (v >= 15) return '😟';
  return '😢';
}

function stressFace(v) {
  if (v <= 25) return '🍃';
  if (v <= 50) return '🙂';
  if (v <= 70) return '😮‍💨';
  return '🥵';
}

function brandHtml(button) {
  const inner = `<span class="brand-seal">人</span><span class="brand-copy">人生模拟器<small>LIFE SIMULATOR</small></span>`;
  if (button) return `<button class="brand brand-btn" data-action="go-start" aria-label="返回开始页">${inner}</button>`;
  return `<div class="brand">${inner}</div>`;
}

/* ==========================================================================
   开始页（静态 HTML 已在 index.html 中，此处只负责刷新“继续”按钮）
   ========================================================================== */

/* ==========================================================================
   出生证明
   ========================================================================== */
function renderBirth() {
  if (!pendingBirth) return;
  const b = pendingBirth;
  const fam = b.family;
  const p = b.personality;
  const econDots = [1, 2, 3, 4, 5].map(i => `<i class="${i <= fam.economy ? 'on' : ''}"></i>`).join('');
  const statRows = CORE_KEYS.map(k => coreStatRow(k, b.stats[k], statCapFor(b.finalCaps, k, 1), b.finalCaps[k])).join('');
  const ps = PARENT_STYLES[fam.parentStyle] || PARENT_STYLES.gentle;
  const allowWeek = ALLOWANCE_BY_ECONOMY[fam.economy] || 0;
  const homeItems = (b.items || []).map(id => itemById(id)).filter(Boolean);
  const talentCaps = TALENT_STATS.map(k => `${STAT_META[k].label} ${b.finalCaps[k]}（${talentRank(b.finalCaps[k])}）`).join(' · ');
  const maxStamina = 10 + (b.talent.id === 'energy' ? 1 : 0);
  const canReroll = rerollsLeft > 0;
  const rerollLabel = canReroll ? `🎲 再投一次（剩 ${rerollsLeft} 次）` : '缘分已定，不能反悔啦';

  const html = `
  <div class="page-shell birth-shell">
    <header class="topbar">
      ${brandHtml(true)}
      <div class="topbar-steps">
        <span class="step done">① 投胎</span><i></i>
        <span class="step active">② 出生</span><i></i>
        <span class="step">③ 小学</span>
      </div>
      <span class="chapter-pill">第一章 · 小学时代 <b>DEMO</b></span>
    </header>

    <div class="birth-head">
      <span class="eyebrow"><i></i> 人生开局 · 出生证明</span>
      <h1>你的人生，从这里开始</h1>
      <p>命运刚刚洗好了牌。先看看手里的这一副，再决定要不要认领它。</p>
    </div>

    <article class="certificate">
      <div class="cert-seal">已投胎<small>命运认证</small></div>

      <div class="cert-head">
        <div>
          <span class="cert-kicker">出生证明 · BIRTH CERTIFICATE</span>
          <h2>${b.name}，出生在<span>「${fam.name}」</span></h2>
        </div>
        <span class="cert-no">人生编号 No.${b.code} · 开局：小学一年级</span>
      </div>

      <div class="cert-grid">
        <section class="cert-family">
          <div class="family-banner">
            <div class="family-icon" style="--fcolor:${fam.soft}">${fam.icon}</div>
            <div>
              <span class="tag">家庭背景</span>
              <h3>${fam.name}</h3>
            </div>
          </div>
          <p class="family-desc">${fam.desc}</p>
          <div class="parent-card">
            <span>👪</span>
            <div><b>家庭成员</b><p>${fam.parentDesc}</p></div>
          </div>
          <div class="parent-style-line">
            <b>${ps.icon} 父母风格：${ps.name}</b><span>${ps.desc}</span>
            <small>每周零花钱约 <b>¥${allowWeek}</b> · 想要什么、心里难受时，诉说的结果会看父母风格与亲密度</small>
          </div>
          <div class="home-item-line">🎒 家里本来就有的：${homeItems.length ? homeItems.map(i => `${i.icon} ${i.name}`).join(' · ') : '还没有什么像样的爱好工具'}</div>
          <div class="family-metrics">
            <div class="fm-row"><span>经济条件</span><div class="fm-dots">${econDots}</div><b>${ECONOMY_LABELS[fam.economy]}</b></div>
            <div class="fm-row"><span>家庭氛围</span><div class="fm-bar"><i style="width:${fam.harmony}%"></i></div><b>${fam.harmony}</b></div>
            <div class="fm-row"><span>父母期望</span><div class="fm-bar"><i style="width:${fam.expectation}%;background:var(--blue)"></i></div><b>${fam.expectation}</b></div>
            <div class="fm-row"><span>初始亲密</span><div class="fm-bar"><i style="width:${b.familyRel}%;background:var(--green)"></i></div><b>${b.familyRel}</b></div>
          </div>
        </section>

        <section class="cert-self">
          <div class="self-head">
            <div class="avatar avatar-lg" style="--acolor:${b.avatarColor}">${b.avatar}</div>
            <div>
              <span class="tag">你的出厂设置</span>
              <h3>${b.name}</h3>
              <div class="badge-row"><span class="personality-pill">${p.icon} ${p.name}</span></div>
            </div>
          </div>
          <p class="personality-desc">${p.desc}</p>
          <div class="stat-list">${statRows}</div>
          ${abilityBlockHtml(false)}
          <p class="cap-hint">🌱 每条属性的上限不一样：智力 / 体质 / 魅力 的最终上限出生就定下了（上限越高，天赋越好），小学先解锁到 ${STAGE_CAPS[0]} 与天赋上限中较低的那个；情商 / 毅力没有天赋之说，每阶段上限人人相同，起跑线看家庭和性格。升入初中、高中、大学后上限逐级解锁（${STAGE_CAPS.slice(0, 4).join(' → ')} → ${STAGE_CAPS[4]}）；整条尺子到 ${MAX_STAT}，100 已是很优秀的成年人。</p>
          <p class="talent-cap-line">🧬 天赋最终上限：${talentCaps}<br><small>体质、魅力不保持运动 / 社交会回落（有兜底值）；智力约 20 岁出头见顶后缓慢回落。大学后解锁 专业力 / 创造力，工作后解锁 手艺 / 经营力，并开始积累行业经验。</small></p>
          <div class="self-state-row">
            <span>😊 初始心情 <b>${Math.round(b.stats.mood)}</b></span>
            <span>😮‍💨 初始压力 <b>${Math.round(b.stats.stress)}</b></span>
            <span>⚡ 每周体力 <b>${maxStamina}</b></span>
            <span>🪙 零花钱 <b>¥0</b>（每周 +¥${allowWeek}）</span>
          </div>
          <div class="trait-grid">
            <div class="trait-card talent">
              <span class="trait-label">🌟 天赋</span>
              <b>${b.talent.icon} ${b.talent.name}</b>
              <p>${b.talent.desc}</p>
            </div>
            <div class="trait-card quirk">
              <span class="trait-label">🌀 小毛病</span>
              <b>${b.quirk.icon} ${b.quirk.name}</b>
              <p>${b.quirk.desc}</p>
            </div>
          </div>
        </section>
      </div>

      <div class="cert-foot">
        <p class="cert-tip">💡 没有完美的开局。家境、天赋和性格只决定起跑线；怎么用好每周的体力，才是你自己的事。</p>
        <div class="cert-actions">
          <button class="btn btn-primary btn-lg" data-action="accept-birth" data-autofocus>接受这份人生，去上学 <span class="btn-arrow">→</span></button>
          <button class="btn btn-outline" data-action="reroll-birth" ${canReroll ? '' : 'disabled'}>${rerollLabel}</button>
        </div>
      </div>
    </article>
  </div>`;

  const root = document.getElementById('birth-content');
  root.innerHTML = html;
}

/* ==========================================================================
   主游戏界面
   ========================================================================== */
function weeklyTip() {
  const s = state;
  if (s.stamina < 2) {
    return s.week === WEEKS_PER_GRADE
      ? '本周体力用完了！点击右上角的“结束本周，迎接期末”，去参加期末考试吧。'
      : '本周体力用完啦，点击右上角的“结束本周”进入下一周。';
  }
  if (s.emotions.length && s.talkWeekKey !== weekKey(s)) {
    const e0 = EMOTIONS[s.emotions[0].type];
    return `最近有点${e0.label}（学习效率会打折）。去找家人或朋友聊聊吧——每周能倾诉一次，成功率看关系和对方的性格。`;
  }
  if (s.wish && s.wish.weeksLeft <= 1) return `心愿「${s.wish.title}」只剩最后一周了！${s.wish.how}，别让它落空——落空会压力大增、心情大降。`;
  if (s.wish && s.wishCooldown === 0) return `当前心愿：${s.wish.icon} ${s.wish.title}（${s.wish.how}）。满足了会心情↑压力↓，别拖到落空。`;
  if (s.stats.stress >= 70) return '压力已经很高了，期末发挥会受影响。去公园、找朋友或回家吃顿饭，让自己松一口气吧。';
  if (s.stats.mood <= 30) return '心情有点低落，学习效率会打折。先做点让自己开心的事，再回来读书。';
  if (s.stats.body < 42) return '体质已经偏低了：学习效率打折，连着硬学还容易生病。去公园跑跑、去球场打打球吧（一年运动太少，体质还会继续掉）。';
  const nearCap = CORE_KEYS.filter(k => s.stats[k] >= statCap(k, s.grade));
  if (nearCap.length) {
    const stage = stageIndex(s.grade);
    const nextUnlock = STAGE_CAPS[Math.min(stage + 1, STAGE_CAPS.length - 1)];
    const detail = nearCap.map(k => {
      const fc = s.finalCaps ? s.finalCaps[k] : null;
      if (TALENT_STATS.includes(k) && fc != null && fc <= statCap(k, s.grade)) return `${STAT_META[k].label}（天赋上限 ${fc}，到顶了）`;
      return STAT_META[k].label;
    }).join('、');
    return `${detail}已经摸到${STAGE_NAMES[stage]}阶段的上限了。再往上要等升入下一学段，解锁到 ${nextUnlock}。`;
  }
  if (s.week >= 8) return '快到期末了，最近的学习事件更容易遇到“期末倒计时”和“被老师表扬”哦。';
  if (s.friends.some(f => f.relation < 35 || f.compat < 45)) return '有些朋友和你不太合拍，硬凑在一起容易闹别扭；也可以多陪陪合拍的人。';
  if (s.stats.knowledge >= 85) return '本学期学业已经很高了，可以留点体力给朋友、家人和户外——期末时的心态也很重要。';
  return '学习总有收获，但每个选择都有代价。带 🎲 的选项成败看属性——赌之前，先掂量掂量。';
}

function friendMiniHtml(f) {
  const a = archetypeOf(f);
  const rk = riskInfo(friendRisk(f));
  return `<div class="friend-mini">
    <div class="avatar avatar-sm" style="--acolor:${a.color}">${f.avatar}</div>
    <div class="friend-mini-main">
      <div class="friend-mini-top"><b>${f.name}</b><span>${f.gender === '女' ? '♀' : '♂'} ${a.icon} ${a.name}</span></div>
      <div class="bar-row"><div class="bar"><i style="width:${f.relation}%"></i></div><em>${f.relation}</em></div>
      <div class="friend-mini-sub">
        <span class="compat-tag ${compatClass(f.compat)}">契合 ${f.compat}%</span>
        <span class="risk-tag ${rk.cls}">相处风险${rk.label}</span>
      </div>
    </div>
  </div>`;
}

function actionCardHtml(a) {
  const disabled = state.stamina < a.minCost;
  return `<button class="action-card ${a.cls}" data-action="${a.action}" ${disabled ? 'disabled' : ''} title="${disabled ? '体力不足，先结束本周休息一下吧' : ''}">
    <div class="action-top"><span class="action-icon">${a.icon}</span><span class="cost">${a.costLabel}</span></div>
    <h3>${a.title}</h3>
    <p>${a.desc}</p>
    <div class="action-foot"><span>${a.gain}</span><b>${disabled ? '体力不足' : a.cta}</b></div>
  </button>`;
}

function logItemHtml(e, live) {
  const m = ACTION_META[e.type] || ACTION_META.milestone;
  return `<div class="log-item" style="--lsoft:${m.soft};--lc:${m.color}">
    <span class="log-icon">${e.icon}</span>
    <div class="log-main">
      <div class="log-head"><b>${e.title}</b><span class="log-tag">${m.icon} ${m.label}</span></div>
      <p>${e.summary}</p>
      <div class="chips">${renderChips(e.diffs)}</div>
    </div>
  </div>`;
}

function wishCardHtml() {
  const s = state;
  const w = s.wish;
  if (!w) {
    const txt = s.wishCooldown > 0 ? '刚达成一个心愿，下一个还在路上～' : '暂时没有特别想要的，先过好眼前这周。';
    return `<div class="life-card wish-card empty">
      <div class="life-card-top"><span class="life-kicker">💭 当前心愿</span></div>
      <p class="life-empty">${txt}</p>
    </div>`;
  }
  const urgent = w.weeksLeft <= 1;
  return `<div class="life-card wish-card${urgent ? ' urgent' : ''}">
    <div class="life-card-top">
      <span class="life-kicker">💭 当前心愿</span>
      <span class="wish-time${urgent ? ' urgent' : ''}">${urgent ? '⏳ 只剩最后 1 周！' : `还剩 ${w.weeksLeft} 周`}</span>
    </div>
    <div class="wish-main">
      <span class="wish-icon">${w.icon}</span>
      <div class="wish-body">
        <b>${w.title}</b>
        <p>${w.desc}</p>
        <small>✅ 满足方式：<em>${w.how}</em> · 达成：心情↑ 压力↓ ｜ 落空：压力大增 心情大降</small>
      </div>
    </div>
    <div class="wish-dots" aria-hidden="true"><i class="${w.weeksLeft >= 1 ? 'on' : ''}"></i><i class="${w.weeksLeft >= 2 ? 'on' : ''}"></i></div>
  </div>`;
}

function emotionCardHtml() {
  const s = state;
  const list = s.emotions || [];
  if (!list.length) {
    return `<div class="life-card emo-card calm">
      <div class="life-card-top"><span class="life-kicker">🙂 情绪状态</span></div>
      <p class="life-empty">情绪平稳，没有烦心事。遇到难过或生气的事，可以找家人或朋友聊聊。</p>
    </div>`;
  }
  const items = list.map(e => {
    const d = EMOTIONS[e.type];
    return `<div class="emo-item" style="--ec:${d.color}">
      <span class="emo-ico">${d.icon}</span>
      <div class="emo-body"><b>${d.label} <small>还剩 ${e.weeksLeft} 周</small></b><p>${d.desc}</p></div>
    </div>`;
  }).join('');
  return `<div class="life-card emo-card">
    <div class="life-card-top">
      <span class="life-kicker">💢 情绪困扰</span>
      <span class="emo-count">${list.length} 种</span>
    </div>
    <div class="emo-list">${items}</div>
    <div class="emo-actions">
      <button class="btn btn-primary btn-sm" data-action="open-talk">💬 找家人 / 朋友聊聊</button>
      <span class="emo-hint">每周可倾诉一次 · 不耗体力</span>
    </div>
  </div>`;
}

function renderGame() {
  if (!state) return;
  const s = state;
  const fam = s.family;
  const p = s.personality;
  const tal = s.talent;
  const qui = s.quirk;
  const coreRows = CORE_KEYS.map(k => coreStatRow(k, s.stats[k])).join('');
  const friendsHtml = s.friends.map(friendMiniHtml).join('');
  const ps = PARENT_STYLES[s.parentStyle] || PARENT_STYLES.gentle;
  const ownedItems = (s.items || []).map(id => itemById(id)).filter(Boolean);
  const ownedHobbyList = ownedHobbies(s);
  const allowWeek = weeklyAllowance(s);

  const dots = Array.from({ length: WEEKS_PER_GRADE }, (_, i) => {
    const n = i + 1;
    let cls = '';
    if (n < s.week) cls = 'done';
    else if (n === s.week) cls = n === WEEKS_PER_GRADE ? 'current exam' : 'current';
    else if (n === WEEKS_PER_GRADE) cls = 'exam';
    return `<span class="wdot ${cls}" title="${n === WEEKS_PER_GRADE ? '第 10 周 · 期末考试' : '第 ' + n + ' 周'}"></span>`;
  }).join('');

  const pips = Array.from({ length: s.maxStamina }, (_, i) => `<i class="pip ${i < s.stamina ? 'on' : ''}"></i>`).join('');

  const actions = [
    { action: 'act-study', cls: 'action-study', icon: '📚', costLabel: '⚡ 3 体力', minCost: 3, title: '学习', desc: '认真听讲、写作业、被老师点名……学习总有收获，只是性价比不同；体质差时效率打折，连着硬学还容易生病。', gain: '学业↑ 智力↑ 毅力↑', cta: '去学习 →' },
    { action: 'act-friend', cls: 'action-friend', icon: '🤝', costLabel: '⚡ 2 体力', minCost: 2, title: '朋友', desc: '找小伙伴玩。合拍的人越玩越亲，不合拍的人也可能闹别扭。', gain: '朋友好感 ↔ 心情 ↔', cta: '找朋友 →' },
    { action: 'act-family', cls: 'action-family', icon: '🏠', costLabel: '⚡ 2 体力', minCost: 2, title: '家人', desc: '回家吃饭、聊天、被关心，也可能被比较。', gain: '家人亲密 ↔ 心情 ↔', cta: '回家看看 →' },
    { action: 'act-place', cls: 'action-place', icon: '🗺️', costLabel: '⚡ 2 起', minCost: 2, title: '场所', desc: '公园、球场、图书馆、小卖部、游戏厅……不同的地方，不同的奇遇。', gain: '体质 / 智力 / 心情', cta: '出门逛逛 →' },
    { action: 'act-hobby', cls: 'action-hobby', icon: '🎨', costLabel: '⚡ 2 体力', minCost: 2, title: '爱好', desc: ownedHobbyList.length ? `用家里的${ownedHobbyList.map(h => `${h.icon}${h.name}`).join('、')}打发一个下午，既解压也能长本事。` : '还没有爱好工具。去「我的小家」的零花钱商店看看，画画、练琴、练球、玩电脑都能解锁。', gain: '心情↑ 专长↑', cta: ownedHobbyList.length ? '开始练 →' : '去商店 →' }
  ].map(actionCardHtml).join('');

  const logHtml = s.weekLog.length
    ? `<div class="log-list">${s.weekLog.map(e => logItemHtml(e)).join('')}</div>`
    : `<div class="log-empty"><span>✏️</span><p>这一周还是一张白纸。<br>选一个行动，写下第一笔吧。</p></div>`;

  const examKicker = s.week === WEEKS_PER_GRADE ? `<span class="exam-dot">期末周 · 本周结束后考试</span>` : '';
  const endLabel = s.week === WEEKS_PER_GRADE ? '结束本周，迎接期末' : '结束本周';
  const endClass = (s.stamina < 2 || s.week === WEEKS_PER_GRADE) ? 'pulse' : '';

  const html = `
  <div class="page-shell game-shell">
    <header class="topbar">
      ${brandHtml(false)}
      <div class="topbar-actions">
        <button class="topbar-btn topbar-help" data-action="open-help" title="玩法与规则"><span>❓</span><span class="topbar-label">帮助</span></button>
        <button class="topbar-btn" data-action="open-timeline"><span>📖</span><span>成长记录</span></button>
        <button class="topbar-btn" data-action="restart-request"><span>🎲</span><span>重新投胎</span></button>
      </div>
    </header>

    <div class="game-grid">
      <aside class="profile-panel">
        <section class="student-card">
          <div class="student-top">
            <div class="avatar avatar-md" style="--acolor:${s.avatarColor || '#fbe9c9'}">${s.avatar}</div>
            <div>
              <h2>${s.name}</h2>
              <p>${GRADE_NAMES[s.grade]} · ${p.icon} ${p.name}</p>
            </div>
          </div>
          <div class="family-line"><span>🏠 ${fam.icon} ${fam.name}</span><span class="mini-pill">亲密度 ${s.familyRel}</span></div>
          <div class="trait-chips">
            <span title="${tal.desc}">${tal.icon} ${tal.name}</span>
            <span title="${qui.desc}">${qui.icon} ${qui.name}</span>
          </div>
        </section>

        <section class="panel-block">
          <div class="panel-title"><h3>成长数值</h3><span>${STAGE_NAMES[stageIndex(s.grade)]}阶段 · 上限看天赋</span></div>
          <div class="stat-list">${coreRows}</div>
          <div class="divider"></div>
          <div class="stat-list">${knowledgeRow(s.stats.knowledge)}</div>
          ${(s.mastery || 0) > 0 ? `<div class="mastery-note">🎯 融会贯通 +${s.mastery} · 期末加分</div>` : ''}
          ${abilityBlockHtml(true)}
        </section>

        <section class="panel-block home-block">
          <div class="panel-title"><h3>我的小家</h3><span class="mini-pill">亲密度 ${s.familyRel}</span></div>
          <p class="home-parents">👪 ${fam.parentDesc}</p>
          <div class="home-style-row">
            <span class="style-pill" title="${ps.desc}">${ps.icon} ${ps.name}</span>
            <span class="home-pocket">🪙 手头 <b>¥${s.pocket}</b> · 每周 +¥${allowWeek}</span>
          </div>
          <p class="home-note">${fam.homeNote}</p>
          <p class="home-meta">家庭氛围 ${fam.harmony} · 父母期望 ${fam.expectation} · 经济${ECONOMY_LABELS[fam.economy]}</p>
          <div class="home-items">🎒 家里有：${ownedItems.length ? ownedItems.map(i => `${i.icon}${i.name}`).join(' ') : '还没有爱好工具'}</div>
          <div class="home-actions">
            <button class="btn btn-soft btn-sm" data-action="open-shop">🛍️ 零花钱商店</button>
            ${s.emotions.length ? `<button class="btn btn-soft btn-sm" data-action="open-talk">💬 找家人倾诉</button>` : ''}
          </div>
        </section>

        <section class="panel-block friends-block">
          <div class="panel-title"><h3>我的朋友们</h3><span>${s.friends.length} 位</span></div>
          ${friendsHtml}
        </section>
      </aside>

      <main class="play-panel">
        <section class="week-board">
          <div class="week-head">
            <div>
              <span class="week-kicker">小学 · 第 ${s.grade} 学年 ${examKicker}</span>
              <h1>${GRADE_NAMES[s.grade]}<em>第 ${s.week} 周</em></h1>
            </div>
            <button class="btn btn-ink end-week-btn ${endClass}" data-action="end-week">${endLabel} <span class="btn-arrow">→</span></button>
          </div>
          <div class="week-dots" aria-hidden="true">${dots}</div>
          <div class="week-meters">
            <div class="energy-meter">
              <span class="meter-label">⚡ 体力</span>
              <div class="energy-pips">${pips}</div>
              <b>${s.stamina}<small>/${s.maxStamina}</small></b>
            </div>
            <div class="state-meter mood ${s.stats.mood < 35 ? 'low' : ''}">
              <span>${moodFace(s.stats.mood)} 心情</span>
              <div class="bar"><i style="width:${s.stats.mood}%"></i></div><b>${Math.round(s.stats.mood)}</b>
            </div>
            <div class="state-meter stress">
              <span>${stressFace(s.stats.stress)} 压力</span>
              <div class="bar"><i style="width:${s.stats.stress}%"></i></div><b>${Math.round(s.stats.stress)}</b>
            </div>
          </div>
        </section>

        <section class="life-strip">
          ${wishCardHtml()}
          ${emotionCardHtml()}
        </section>

        <section class="actions-section">
          <div class="section-head">
            <h2>这周做点什么？</h2>
            <p>每次行动消耗体力，并触发一段属于你的成长事件</p>
          </div>
          <div class="action-grid">${actions}</div>
        </section>

        <section class="week-log">
          <div class="section-head">
            <h2>本周足迹</h2>
            <p>${s.weekLog.length ? `已经做了 ${s.weekLog.length} 件事` : '还没有开始'}</p>
          </div>
          ${logHtml}
        </section>

        <div class="tip-strip"><span>💡</span><div>${weeklyTip()}</div></div>
      </main>
    </div>
    <footer class="game-foot">
      <span>人生模拟器 · 第一章 小学时代</span>
      <span class="app-version" data-app-version title="当前页面版本 · 刷新后数字变了就说明更新了">版本 ${APP_VERSION} · ${APP_BUILD}</span>
    </footer>
  </div>`;

  document.getElementById('game-content').innerHTML = html;
}

/* ==========================================================================
   事件弹窗
   ========================================================================== */
/* 普通选项的概率行：只列「这次有概率涨」或「已满」的五维；必涨的不标概率 */
function choiceChanceLine(effects, sourceType) {
  if (!effects) return '';
  const items = [];
  for (const k of CORE_KEYS) {
    const raw = effects[k];
    if (!(raw > 0)) continue;
    const m = STAT_META[k];
    const p = statGainChance(k, raw, sourceType);
    if (p <= 0) {
      items.push(`<span class="chance-item full">${m.icon}${m.label} 已满</span>`);
    } else if (p < 1 - 1e-9) {
      items.push(`<span class="chance-item">${m.icon}${m.label} <b>${Math.max(1, Math.round(p * 100))}%</b></span>`);
    }
  }
  if (!items.length) return '';
  return `<small class="chance-line" title="涨1概率 = 这次行动该属性 +1 的概率，不是必涨；小学阶段原始点数约折算 30%，离上限越近越低；必涨时不标"><em>涨1概率</em>${items.join('')}</small>`;
}

function renderEventModal() {
  if (!pending || pending.kind !== 'event') return;
  const { event, ctx, sourceType, isIntro } = pending;
  const m = ACTION_META[sourceType] || ACTION_META.milestone;
  const typeLabel = isIntro ? '🎒 里程碑事件' : `${m.icon} ${m.label}事件`;
  const costChip = isIntro
    ? `<span class="cost-chip">不消耗体力 · 新的开始</span>`
    : `<span class="cost-chip">⚡ 已消耗 ${pending.cost} 体力</span>`;

  if (pending.phase === 'intro') {
    const desc = fmt(event.desc, ctx);
    let body = '';
    if (event.auto) {
      body = `<div class="ev-actions"><button class="btn btn-primary btn-lg btn-block" data-action="reveal-outcome" data-autofocus>会怎样呢？ <span class="btn-arrow">→</span></button></div>`;
    } else {
      body = `<div class="ev-prompt">你会怎么做？</div>
        <div class="choice-list">
          ${event.choices.map((c, i) => {
            let extra = '';
            if (c.gamble) {
              const pct = Math.round(gambleChance(c.gamble) * 100);
              extra = `<small class="gamble-line"><span class="gamble-tag">🎲 看${gambleStatLabel(c.gamble)}</span>成功率约 <b>${pct}%</b></small>`;
            } else {
              extra = choiceChanceLine(c.effects, sourceType);
            }
            return `<button class="choice-btn${c.gamble ? ' has-gamble' : ''}" data-action="choose" data-idx="${i}" ${i === 0 ? 'data-autofocus' : ''}>
            <span class="choice-key">${'ABC'[i] || (i + 1)}</span>
            <span class="choice-body"><b>${fmt(c.text, ctx)}</b><small>${c.hint || ''}</small>${extra}</span>
            <span class="choice-arrow">→</span>
          </button>`;
          }).join('')}
        </div>`;
    }
    setModal(`<div style="--ec:${m.color};--esoft:${m.soft}">
      <div class="modal-topline"><span class="ev-type">${typeLabel}</span>${costChip}</div>
      <div class="ev-hero"><span class="ev-emoji">${event.icon}</span><i class="spark s1">✦</i><i class="spark s2">✧</i></div>
      <h2 class="ev-title" id="modal-title">${event.title}</h2>
      <p class="ev-desc">${desc}</p>
      ${body}
    </div>`);
    return;
  }

  // ---- 结果阶段 ----
  const diffs = pending.diffs || [];
  const gi = pending.gamble;
  const gambleHtml = gi
    ? `<div class="gamble-verdict ${gi.success ? 'win' : 'lose'}"><span class="gv-ico">🎲</span><b>${gi.success ? '赌对了！' : '没赌对…'}</b><small>看${gi.statName} · 成功率约 ${Math.round(gi.chance * 100)}%</small></div>`
    : '';
  const wishBanner = pending.wishDone
    ? `<div class="outcome-banner wish-done"><span>✨</span><div><b>心愿达成：${pending.wishDone.title}</b>　心里那点惦记落了地，心情↑ 压力↓（已计入上面的数值）</div></div>`
    : '';
  const emoBanner = pending.newEmotion
    ? `<div class="outcome-banner emo-new"><span>${EMOTIONS[pending.newEmotion.type].icon}</span><div>这次的事让你有点<b>${EMOTIONS[pending.newEmotion.type].label}</b>，会持续 2 周。可以找家人或朋友聊聊。</div></div>`
    : '';
  const goodCount = diffs.filter(d => d.good).length;
  const badCount = diffs.length - goodCount;
  let note;
  if (event.valence === -1 && sourceType === 'friend' && ctx.friend) {
    note = `${ctx.friend.name}和你的性格契合度是 ${ctx.friend.compat}%（${compatWord(ctx.friend.compat)}），不合拍时，这类事更容易发生。`;
  } else if (event.valence === -1 && sourceType === 'family') {
    note = '家庭氛围、父母期望和亲密度，都会影响这类事情出现的概率。';
  } else if (event.valence === -1 && sourceType === 'place') {
    note = '地点没有好坏，只是和你的性格、体质合不合拍而已。';
  } else if (diffs.length && goodCount === 0) {
    note = '不太顺利，但这也是成长的一部分。';
  } else if (badCount >= 2) {
    note = '有得有失，这就是真实的生活。';
  } else if (goodCount >= 2) {
    note = '不错的一次经历，继续往前走走吧。';
  } else {
    note = '平常的一小步，也在悄悄塑造你。';
  }

  setModal(`<div style="--ec:${m.color};--esoft:${m.soft}">
    <div class="modal-topline"><span class="ev-type">${typeLabel}</span>${costChip}</div>
    <div class="ev-outcome-head">
      <span class="ev-outcome-emoji">${event.icon}</span>
      <div><h2 id="modal-title">${event.title}</h2><small>${isIntro ? '故事开始了' : '事件结果'}</small></div>
    </div>
    <div class="outcome-box">
      <span class="outcome-label">✏️ 结果揭晓</span>
      ${gambleHtml}
      <p class="outcome-text">${fmt(pending.resultText, ctx)}</p>
      <div class="outcome-chips">${renderChips(diffs)}</div>
      ${wishBanner}${emoBanner}
    </div>
    <p class="outcome-note">${note}</p>
    <div class="ev-outcome-actions">
      <button class="btn btn-primary btn-lg btn-block" data-action="continue-event" data-autofocus>${isIntro ? '走进教室，开始第一周' : '收下这个结果，继续'} <span class="btn-arrow">→</span></button>
    </div>
  </div>`);
}

/* ==========================================================================
   朋友 / 场所选择弹窗
   ========================================================================== */
function renderFriendChooser() {
  const list = state.friends.map(f => {
    const a = archetypeOf(f);
    const rk = riskInfo(friendRisk(f));
    const hint = rk.key === 'high' ? '闹别扭的概率偏高' : rk.key === 'mid' ? '偶尔会有些小摩擦' : '大概率玩得很开心';
    return `<div class="friend-pick">
      <div class="avatar avatar-md" style="--acolor:${a.color}">${f.avatar}</div>
      <div class="friend-pick-main">
        <div class="fp-head"><h3>${f.name}</h3><span class="personality-pill">${a.icon} ${a.name}</span></div>
        <p>${a.desc} · ${f.metAs}</p>
        <div class="fp-meters">
          <div class="fp-meter"><span>好感</span><div class="bar rel"><i style="width:${f.relation}%"></i></div><b>${f.relation}</b></div>
          <div class="fp-meter"><span>契合</span><div class="bar comp"><i style="width:${f.compat}%"></i></div><b>${f.compat}%</b></div>
        </div>
        <div class="fp-tags">
          <span class="risk-badge ${rk.cls}">相处风险：${rk.label}</span>
          <span class="fp-hint">${compatWord(f.compat)} · ${hint}</span>
        </div>
      </div>
      <div class="friend-pick-actions">
        <button class="btn btn-primary btn-sm" data-action="pick-friend" data-id="${f.id}" data-autofocus>找 TA 玩 <span class="btn-arrow">→</span></button>
        <button class="btn btn-ghost btn-sm" data-action="friend-help" data-id="${f.id}" ${f.relation >= 60 ? '' : 'disabled'} title="${f.relation >= 60 ? '请 TA 帮你补课 / 陪你散心 / 介绍新朋友（每周一次）' : '好感到 60 才开得了口请 TA 帮忙'}">🤲 请 TA 帮忙</button>
      </div>
    </div>`;
  }).join('');

  return `<div class="modal-topline">
      <span class="ev-type" style="--ec:#df6a4c;--esoft:#fbe7df">🤝 朋友行动</span>
      <span class="cost-chip">⚡ 消耗 ${ACTION_META.friend.cost} 体力</span>
    </div>
    <h2 class="pick-title" id="modal-title">今天去找谁玩？</h2>
    <p class="modal-sub">每个人都有自己的性格。越合拍、越熟，越容易玩到一块儿；性格不合或关系一般时，更容易闹别扭。好感 ≥60 还可以「请 TA 帮忙」（补课 / 散心 / 介绍新朋友）。</p>
    <div class="friend-pick-list">${list}</div>
    <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">再想想</button></div>`;
}

function renderPlaceChooser() {
  const list = PLACES.map(place => {
    const locked = state.grade < place.minGrade;
    const rk = riskInfo(placeRisk(place));
    const fit = place.fit.includes(state.personality.id);
    const misfit = place.misfit.includes(state.personality.id);
    const fitText = fit ? '和你的性格很合拍' : misfit ? '和你的性格不太合拍' : '无功无过';
    const btn = locked
      ? `<button class="btn btn-soft btn-sm" disabled>${GRADE_NAMES[place.minGrade]}后开放</button>`
      : `<button class="btn btn-primary btn-sm" data-action="pick-place" data-id="${place.id}">去这里 <span class="btn-arrow">→</span></button>`;
    return `<div class="place-pick ${locked ? 'locked' : ''}" style="--pc:${place.color};--psoft:${place.soft}">
      <div class="pp-icon">${place.icon}</div>
      <div class="pp-main">
        <div class="pp-head"><h3>${place.name}</h3><span class="pp-cost">⚡ ${place.cost} 体力</span></div>
        <p class="pp-desc">${place.desc}${locked ? '（三年级后才会开放）' : ''}</p>
        <div class="pp-tags">
          <span class="pp-gain">${place.gain}</span>
          ${locked ? '' : `<span class="risk-tag ${rk.cls}">风险${rk.label}</span><span class="pp-fit">${fitText}</span>`}
        </div>
      </div>
      ${btn}
    </div>`;
  }).join('');

  return `<div class="modal-topline">
      <span class="ev-type" style="--ec:#c28727;--esoft:#f9ecd0">🗺️ 场所行动</span>
      <span class="cost-chip">⚡ 不同地点，体力 2–3</span>
    </div>
    <h2 class="pick-title" id="modal-title">今天想去哪儿？</h2>
    <p class="modal-sub">同一个地方，对不同的人也有不同的脾气。性格合拍、体质好、心情放松时，更容易遇到好事。</p>
    <div class="place-pick-list">${list}</div>
    <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">再想想</button></div>`;
}

/* ==========================================================================
   生活 2.0 弹窗：零花钱商店 / 爱好 / 倾诉 / 朋友帮忙
   ========================================================================== */
function resultModalHtml(o) {
  const verdict = o.verdict
    ? `<div class="gamble-verdict ${o.verdict.win ? 'win' : 'lose'}"><span class="gv-ico">${o.verdict.icon}</span><b>${o.verdict.text}</b><small>${o.verdict.sub || ''}</small></div>`
    : '';
  return `<div style="--ec:${o.color};--esoft:${o.soft}">
    <div class="modal-topline"><span class="ev-type">${o.kicker}</span>${o.chip || ''}</div>
    <div class="ev-outcome-head">
      <span class="ev-outcome-emoji">${o.icon}</span>
      <div><h2 id="modal-title">${o.title}</h2><small>${o.sub || ''}</small></div>
    </div>
    <div class="outcome-box${o.bad ? ' bad' : ''}">
      <span class="outcome-label">${o.label || '✏️ 结果揭晓'}</span>
      ${verdict}
      <p class="outcome-text">${o.text}</p>
      <div class="outcome-chips">${renderChips(o.diffs)}</div>
      ${o.extra || ''}
    </div>
    ${o.note ? `<p class="outcome-note">${o.note}</p>` : ''}
    <div class="ev-outcome-actions">
      <button class="btn btn-primary btn-lg btn-block" data-action="${o.doneAction || 'result-done'}" data-autofocus>${o.doneLabel || '收下这个结果，继续'} <span class="btn-arrow">→</span></button>
    </div>
  </div>`;
}

/* ---------- 零花钱商店 ---------- */
function renderShopModal() {
  const s = state;
  const rows = ITEMS.map(it => {
    const block = itemBlockReason(s, it);
    const owned = it.kind === 'hobby' && hasItem(s, it.id);
    const isHobby = it.kind === 'hobby';
    const h = isHobby ? hobbyById(it.hobby) : null;
    const tag = isHobby ? `<span class="shop-tag hobby">${h ? h.icon : '🎨'} 解锁爱好「${h ? h.name : ''}」</span>` : `<span class="shop-tag">买了就能用</span>`;
    let btn;
    if (owned) btn = `<span class="shop-owned">✓ 已拥有</span>`;
    else if (block) {
      const label = block.startsWith('零花钱') ? `还差 ¥${it.price - (s.pocket || 0)}` : block.startsWith('家里经济') ? '家里买不起' : block;
      btn = `<button class="btn btn-soft btn-sm" disabled>${label}</button>`;
    } else btn = `<button class="btn btn-primary btn-sm" data-action="buy-item" data-id="${it.id}">买下 ¥${it.price}</button>`;
    return `<div class="shop-item${owned ? ' owned' : ''}${block && !owned ? ' locked' : ''}">
      <div class="shop-ico">${it.icon}</div>
      <div class="shop-main">
        <div class="shop-head"><b>${it.name}</b>${tag}<span class="shop-price">¥${it.price}</span></div>
        <p>${it.desc}</p>
        ${block && !owned && !block.startsWith('零花钱') ? `<small class="shop-why">${block}</small>` : ''}
      </div>
      ${btn}
    </div>`;
  }).join('');
  return `<div class="modal-topline">
      <span class="ev-type" style="--ec:#c28727;--esoft:#f9ecd0">🛍️ 零花钱商店</span>
      <span class="cost-chip">🪙 手头 ¥${s.pocket} · 每周 +¥${weeklyAllowance(s)}</span>
    </div>
    <h2 class="pick-title" id="modal-title">零花钱，想怎么花？</h2>
    <p class="modal-sub">零花钱每周自动到账，爸妈手头紧或对你失望时会少给。小零食解馋解压，爱好工具能解锁新的行动——电脑、乐器这类大件，家里经济撑不起就真的买不起。</p>
    <div class="shop-list">${rows}</div>
    <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">先不买了</button></div>`;
}

function openShop() {
  if (!state) return;
  if (pending && !['chooser-shop', 'chooser-hobby'].includes(pending.kind)) return;
  pending = { kind: 'chooser-shop' };
  setModal(renderShopModal(), { friend: true });
}

function onBuyItem(id) {
  if (!state || !pending || pending.kind !== 'chooser-shop') return;
  const res = buyItem(id);
  if (!res.ok) { showToast(res.reason || '买不了'); return; }
  setModal(renderShopModal(), { friend: true });
  renderGame();
  saveGame();
  let msg = `🛒 ${res.text}`;
  if (res.diffs && res.diffs.length) {
    msg += ' ' + res.diffs.map(d => `${EFFECT_META[d.key] ? EFFECT_META[d.key].icon : ''}${d.label} ${signed(d.delta)}`).join(' ');
  }
  if (res.wish) msg += ` ✨ 心愿达成：${res.wish.title}！`;
  showToast(msg);
}

/* ---------- 爱好选择 ---------- */
function renderHobbyChooser() {
  const s = state;
  const owned = ownedHobbies(s);
  if (!owned.length) {
    return `<div class="modal-topline">
        <span class="ev-type" style="--ec:#b06a8a;--esoft:#f6e6ee">🎨 爱好</span>
        <span class="cost-chip">⚡ 每次消耗 2 体力</span>
      </div>
      <h2 class="pick-title" id="modal-title">还没有爱好工具</h2>
      <p class="modal-sub">画画、练琴、练球、玩电脑，都需要先有工具。有的东西家里本来就有（出生时写着 🎒 家里本来就有的）；没有的话，可以用零花钱买——电脑、乐器这类大件，还得看家里经济撑不撑得起。</p>
      <div class="modal-actions">
        <button class="btn btn-ghost" data-action="close-modal">再想想</button>
        <button class="btn btn-primary" data-action="open-shop" data-autofocus>🛍️ 去零花钱商店</button>
      </div>`;
  }
  const list = owned.map(h => `<div class="hobby-pick" style="--hc:${h.color};--hsoft:${h.soft}">
      <div class="hp-ico">${h.icon}</div>
      <div class="hp-main">
        <div class="hp-head"><b>${h.name}</b><span class="pp-cost">⚡ ${h.cost} 体力</span></div>
        <p>${h.desc}</p>
        <span class="pp-gain">${h.gain}</span>
      </div>
      <button class="btn btn-primary btn-sm" data-action="pick-hobby" data-id="${h.id}" data-autofocus>开始练 <span class="btn-arrow">→</span></button>
    </div>`).join('');
  return `<div class="modal-topline">
      <span class="ev-type" style="--ec:#b06a8a;--esoft:#f6e6ee">🎨 爱好</span>
      <span class="cost-chip">⚡ 每次消耗 2 体力</span>
    </div>
    <h2 class="pick-title" id="modal-title">今天想练点什么？</h2>
    <p class="modal-sub">爱好是属于自己的时间：能放松心情、涨点专长，也可能碰上新奇的事。有些爱好还会满足心愿、帮你顶住压力。</p>
    <div class="hobby-pick-list">${list}</div>
    <div class="modal-actions">
      <button class="btn btn-ghost" data-action="close-modal">再想想</button>
      <button class="btn btn-soft btn-sm" data-action="open-shop">🛍️ 商店</button>
    </div>`;
}

function openHobbyChooser() {
  if (!state || pending) return;
  pending = { kind: 'chooser-hobby' };
  setModal(renderHobbyChooser(), { friend: true });
}

function pickHobby(id) {
  if (!state || !pending || pending.kind !== 'chooser-hobby') return;
  const h = hobbyById(id);
  if (!h || !hasItem(state, h.item)) return;
  if (state.stamina < h.cost) { showToast('体力不够啦，先结束本周休息一下'); return; }
  spendStamina(h.cost);
  beginEvent('hobby', { hobby: h, cost: h.cost });
}

/* ---------- 倾诉（情绪困扰） ---------- */
function renderTalkChooser() {
  const s = state;
  const ps = PARENT_STYLES[s.parentStyle] || PARENT_STYLES.gentle;
  const famP = Math.round(talkChance({ type: 'family' }) * 100);
  const famRow = `<div class="talk-pick">
      <div class="talk-ico">${ps.icon}</div>
      <div class="talk-main">
        <div class="talk-head"><b>找家人聊</b><span class="talk-pct">成功率约 ${famP}%</span></div>
        <p>父母风格：${ps.name}（${ps.desc}）· 亲密度 ${s.familyRel} · 情商 ${s.stats.eq}</p>
      </div>
      <button class="btn btn-primary btn-sm" data-action="pick-talk" data-kind="family" data-autofocus>找家人 <span class="btn-arrow">→</span></button>
    </div>`;
  const friendRows = s.friends.map(f => {
    const a = archetypeOf(f);
    const p = Math.round(talkChance({ type: 'friend', friend: f }) * 100);
    const how = a.talkBonus >= 0.1 ? '很会安慰人' : a.talkBonus > 0 ? '愿意听你说' : a.talkBonus < -0.05 ? '不太会安慰人' : '中规中矩';
    return `<div class="talk-pick">
      <div class="talk-ico">${a.icon}</div>
      <div class="talk-main">
        <div class="talk-head"><b>找 ${f.name} 聊</b><span class="talk-pct">成功率约 ${p}%</span></div>
        <p>${a.name}（${how}）· 好感 ${f.relation} · 契合 ${f.compat}%</p>
      </div>
      <button class="btn btn-primary btn-sm" data-action="pick-talk" data-kind="friend" data-id="${f.id}">找 TA <span class="btn-arrow">→</span></button>
    </div>`;
  }).join('');
  return `<div class="modal-topline">
      <span class="ev-type" style="--ec:#df6a4c;--esoft:#fbe7df">💬 倾诉</span>
      <span class="cost-chip">不耗体力 · 每周一次</span>
    </div>
    <h2 class="pick-title" id="modal-title">心里不痛快，找谁说？</h2>
    <p class="modal-sub">倾诉能不能被听懂，看的是<b>关系</b>和<b>对方的性格</b>：温和的父母、会安慰人的朋友成功率高；严厉、忙碌或不太会安慰人的，可能反而让你更堵。成功率只是参考，聊砸了情绪还会再拖一周。</p>
    <div class="talk-list">${famRow}${friendRows}</div>
    <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">先自己扛着</button></div>`;
}

function openTalkChooser() {
  if (!state || pending) return;
  const block = talkBlockReason(state);
  if (block) { showToast(block); return; }
  pending = { kind: 'chooser-talk' };
  setModal(renderTalkChooser(), { friend: true });
}

function talkResultHtml(res) {
  const pct = Math.round(res.p * 100);
  const head = res.targetType === 'family' ? `找${res.who}聊了聊` : `找 ${res.who} 聊了聊`;
  return resultModalHtml({
    kicker: '💬 倾诉结果', color: '#df6a4c', soft: '#fbe7df',
    chip: `<span class="cost-chip">成功率约 ${pct}%</span>`,
    icon: res.success ? '🫂' : '💭',
    title: res.success ? '说出来了，好受多了' : '话没说进去…',
    sub: head,
    label: res.success ? '🫶 被听懂了' : '😶 没被理解',
    bad: !res.success,
    verdict: { win: res.success, icon: '💬', text: res.success ? '聊开了' : '没聊开', sub: `成功率约 ${pct}%` },
    text: res.text,
    diffs: res.diffs,
    note: res.success
      ? '情绪困扰解除了，心里松快多了。'
      : '情绪还在，不过也少了一周的折腾——下周可以再找人聊，或者让它自己慢慢过去。',
    doneAction: 'talk-done', doneLabel: '收下这份心情，继续'
  });
}

function onPickTalk(kind, id) {
  if (!state || !pending || pending.kind !== 'chooser-talk') return;
  const target = kind === 'family'
    ? { type: 'family' }
    : { type: 'friend', friend: state.friends.find(f => f.id === id) };
  if (target.type === 'friend' && !target.friend) return;
  const res = doTalk(target);
  if (!res.ok) { showToast(res.reason); return; }
  pending = { kind: 'talk-result', res };
  setModal(talkResultHtml(res), { friend: true });
  renderGame();
  saveGame();
}

/* ---------- 请朋友帮忙 ---------- */
function renderFriendHelpModal(f) {
  const s = state;
  const a = archetypeOf(f);
  const block = friendHelpBlockReason(s, f);
  const p = Math.round(friendIntroChance(f) * 100);
  const body = block
    ? `<p class="life-empty">${block}</p>`
    : `<div class="help-pick-list">
        <button class="help-pick" data-action="pick-help" data-kind="study" data-autofocus>
          <span class="hp-icon">📚</span>
          <span class="hp-main"><b>帮我补补课</b><small>学业↑（看 TA 的智力 ${Math.round(f.stats.intel)}）· 好感↑ · 心情↓ 压力↑</small></span>
          <span class="choice-arrow">→</span>
        </button>
        <button class="help-pick" data-action="pick-help" data-kind="play">
          <span class="hp-icon">🎈</span>
          <span class="hp-main"><b>陪我散散心</b><small>心情↑ 压力↓ · 好感↑</small></span>
          <span class="choice-arrow">→</span>
        </button>
        <button class="help-pick" data-action="pick-help" data-kind="intro">
          <span class="hp-icon">👥</span>
          <span class="hp-main"><b>介绍朋友给我认识</b><small>成功率约 ${p}%（看好感与你的魅力）· 成功后多一位朋友 ${s.friends.length >= 4 ? '（已满 4 位）' : ''}</small></span>
          <span class="choice-arrow">→</span>
        </button>
      </div>`;
  return `<div class="modal-topline">
      <span class="ev-type" style="--ec:#df6a4c;--esoft:#fbe7df">🤲 请朋友帮忙</span>
      <span class="cost-chip">⚡ 消耗 ${FRIEND_HELP_COST} 体力 · 每周一次</span>
    </div>
    <h2 class="pick-title" id="modal-title">想请 ${f.name} 帮什么忙？</h2>
    <p class="modal-sub">${a.icon} ${a.name} · 好感 ${f.relation} · 契合 ${f.compat}%。关系越好，TA 越愿意帮你；好感 ≥60 才开得了口。</p>
    ${body}
    <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">算了，不麻烦 TA 了</button></div>`;
}

function openFriendHelp(friendId) {
  if (!state) return;
  if (pending && pending.kind !== 'chooser-friend') return;
  const f = state.friends.find(x => x.id === friendId);
  if (!f) return;
  pending = { kind: 'chooser-help', friendId };
  setModal(renderFriendHelpModal(f), { friend: true });
}

function onPickHelp(kind) {
  if (!state || !pending || pending.kind !== 'chooser-help') return;
  const f = state.friends.find(x => x.id === pending.friendId);
  if (!f) return;
  const res = doFriendHelp(f.id, kind);
  if (!res.ok) { showToast(res.reason); return; }
  pending = { kind: 'help-result', res };
  setModal(helpResultHtml(res, f), { friend: true });
  renderGame();
  saveGame();
}

function helpResultHtml(res, f) {
  const extra = res.newFriend
    ? `<div class="outcome-banner wish-done"><span>👥</span><div>新朋友：<b>${res.newFriend.name}</b>（${archetypeOf(res.newFriend).icon} ${archetypeOf(res.newFriend).name}）· 契合 ${res.newFriend.compat}% · 好感 ${res.newFriend.relation}</div></div>`
    : '';
  return `<div style="--ec:#df6a4c;--esoft:#fbe7df">
    <div class="modal-topline"><span class="ev-type">🤲 朋友帮忙</span><span class="cost-chip">⚡ 已消耗 ${FRIEND_HELP_COST} 体力</span></div>
    <div class="ev-outcome-head">
      <span class="ev-outcome-emoji">${res.icon}</span>
      <div><h2 id="modal-title">${res.title}</h2><small>${f.name} · 好感 ${f.relation}</small></div>
    </div>
    <div class="outcome-box">
      <span class="outcome-label">✏️ 结果揭晓</span>
      <p class="outcome-text">${res.text}</p>
      <div class="outcome-chips">${renderChips(res.diffs)}</div>
      ${extra}
    </div>
    <div class="ev-outcome-actions">
      <button class="btn btn-primary btn-lg btn-block" data-action="help-done" data-autofocus>收下这个结果，继续 <span class="btn-arrow">→</span></button>
    </div>
  </div>`;
}

function closeResultModal() {
  pending = null;
  closeModal();
  if (state) renderGame();
}

/* ==========================================================================
   期末成绩单
   ========================================================================== */
function renderExamModal() {
  if (!pending || pending.kind !== 'exam') return;
  const ex = pending;
  const r = ex.record;
  const s = state;
  const rating = ratingInfo(r.score);
  const b = ex.breakdown;
  const parts = [['基础分', b.base == null ? 26 : b.base], ['学业底子', b.kPart], ['融会贯通', b.masteryPart || 0], ['脑力', b.iPart], ['毅力', b.wPart], ['心态', b.mPart], ['压力', b.stPart], ['天赋', b.tPart], ['临场运气', b.luckPart]];
  const breakdownHtml = parts.map(([label, val]) => `<span><b>${label}</b>${signed(val)}</span>`).join('');
  const isFinal = r.grade === 6;
  const nextName = isFinal ? '' : GRADE_NAMES[r.grade + 1];
  const news = ex.newFriend
    ? `<div class="exam-news"><span>🎒</span><div>${ex.newFriendNote}和你性格的契合度是 ${ex.newFriend.compat}%（${compatWord(ex.newFriend.compat)}）。</div></div>`
    : '';
  const capNote = isFinal
    ? `<div class="cap-unlock-note">🌱 小学阶段上限：情商 / 毅力 ${STAGE_CAPS[0]}；智力 / 体质 / 魅力 取「天赋最终上限」与 ${STAGE_CAPS[0]} 中较低的那个。升入初中解锁到 ${STAGE_CAPS[1]}，高中 ${STAGE_CAPS[2]}、大学 ${STAGE_CAPS[3]}（开启 专业力 / 创造力），工作后 ${STAGE_CAPS[4]}（开启 手艺 / 经营力，并开始积累行业经验）。尺子一共长 ${MAX_STAT}——100 已是很优秀的成年人；保持运动、多出门，体质和魅力才不会悄悄回落。</div>`
    : '';

  setModal(`<div class="exam-paper">
    <h2 id="modal-title" class="sr-only">期末成绩单</h2>
    <div class="exam-top"><span>人生小学 · 期末统一考试</span><span>第 ${r.grade} 学年</span></div>
    <div class="exam-name-row">
      <span>姓名<b>${s.name}</b></span>
      <span>年级<b>${GRADE_NAMES[r.grade]}</b></span>
      <span>班级<b>${r.grade}年（2）班</b></span>
      <span>考试<b>期末考试</b></span>
    </div>
    <div class="exam-main">
      <div class="score-ring" style="--pct:${r.score};--ring:${rating.ring}">
        <div class="score-ring-inner"><b>${r.score}</b><small>分</small></div>
      </div>
      <div class="exam-meta">
        <span class="rating-stamp r-${rating.key}">${r.rating}</span>
        <h2>班级第 ${r.rank} 名 <small>/ ${CLASS_SIZE} 人</small></h2>
        <p>期末卷面得分。平时学业越扎实、心态越稳，分数就越好看。</p>
      </div>
    </div>
    <div class="exam-breakdown">${breakdownHtml}</div>
    <div class="exam-rows">
      <div class="exam-row"><b>老师评语</b><p>${r.comment}</p></div>
      <div class="exam-row reaction-${r.reactionType}">
        <b>家长的反应</b>
        <p>${r.reactionText}</p>
        <div class="chips" style="margin-top:6px">${renderChips(ex.reactionDiffs, '情绪平稳')}</div>
      </div>
    </div>
    <div class="exam-vacation">
      <span>🏖️</span>
      <div>假期里痛痛快快地玩了一场，状态恢复了不少。<div class="chips" style="margin-top:5px">${renderChips(ex.vacationDiffs, '状态已经很好了')}</div></div>
    </div>
    ${news}
    ${capNote}
    <button class="btn btn-primary btn-lg btn-block" data-action="exam-continue" data-autofocus>${isFinal ? '参加小学毕业典礼' : '升入' + nextName} <span class="btn-arrow">→</span></button>
  </div>`);
}

/* ==========================================================================
   成长记录（时间线）
   ========================================================================== */
function renderTimelineModal() {
  const s = state;
  const examCells = [1, 2, 3, 4, 5, 6].map(g => {
    const ex = s.exams.find(e => e.grade === g);
    if (!ex) return `<div class="tl-exam" style="opacity:.42"><small>${GRADE_NAMES[g]}</small><b>—</b><em>未考</em></div>`;
    return `<div class="tl-exam"><small>${GRADE_NAMES[g]}</small><b>${ex.score}</b><em>${ex.rating} · 第${ex.rank}名</em></div>`;
  }).join('');

  const groups = {};
  s.history.forEach(w => {
    if (!groups[w.grade]) groups[w.grade] = [];
    groups[w.grade].push({ grade: w.grade, week: w.week, entries: w.entries || [], live: false });
  });
  if (!s.finished && s.weekLog && s.weekLog.length) {
    if (!groups[s.grade]) groups[s.grade] = [];
    groups[s.grade].push({ grade: s.grade, week: s.week, entries: s.weekLog.slice(), live: true });
  }

  let body = '';
  for (let g = 1; g <= 6; g++) {
    if (!groups[g] || !groups[g].length) continue;
    const weeks = groups[g].slice().sort((a, b) => a.week - b.week);
    const weeksHtml = weeks.map(w => {
      const entries = w.entries.map(e => `<div class="tl-entry"><span>${e.icon}</span><span class="tl-entry-title">${e.title}</span><span class="chips">${renderChips(e.diffs)}</span></div>`).join('');
      return `<div class="tl-week"><div class="tl-week-head">第 ${w.week} 周 ${w.live ? '<span class="live">本周 · 进行中</span>' : ''}</div>${entries}</div>`;
    }).join('');
    body += `<div class="tl-grade"><div class="tl-grade-head">${GRADE_NAMES[g]}</div>${weeksHtml}</div>`;
  }
  if (!body) body = `<div class="tl-empty">还没有留下足迹。去选一个行动，开始写你的故事吧。</div>`;

  const recordedWeeks = s.history.length;
  const hasLive = !s.finished && s.weekLog && s.weekLog.length;
  return `<div class="tl-head">
      <div>
        <h2 id="modal-title">成长记录</h2>
        <p>${s.name} 的小学手账 · 已归档 ${recordedWeeks} 周、完成 ${s.exams.length} 次期末考${hasLive ? ' · 本周进行中' : ''}</p>
      </div>
      <button class="modal-close-x" data-action="close-modal" aria-label="关闭成长记录" data-autofocus>✕</button>
    </div>
    <div class="tl-exams">${examCells}</div>
    ${body}
    <div class="modal-actions"><button class="btn btn-outline" data-action="close-modal">合上手账</button></div>`;
}

function renderRestartConfirm() {
  return `<div class="confirm-box">
    <div class="confirm-emoji">🎲</div>
    <h2 id="modal-title">要重新投胎吗？</h2>
    <p>这一世从出生到现在的进度会被清空，而且找不回来。确定要放下现在的人生，重新抽一次出身吗？</p>
    <div class="confirm-actions">
      <button class="btn btn-outline" data-action="close-modal" data-autofocus>再想想</button>
      <button class="btn btn-primary" data-action="confirm-restart">重新投胎 <span class="btn-arrow">→</span></button>
    </div>
  </div>`;
}

/* ==========================================================================
   毕业页
   ========================================================================== */
function gradTitleIcon(title) {
  const map = {
    '六边形小学生': '🌟', '文曲星下凡': '📜', '小学霸': '📘', '孩子王': '👑', '家里的小太阳': '🌞',
    '操场小霸王': '🏀', '人群里的发光体': '✨', '快乐小狗': '🐶', '稳步前进的小学霸': '📘'
  };
  return map[title] || '🌟';
}

function renderEnd() {
  if (!state) return;
  const s = state;
  const g = buildGraduation(s);
  const best = g.best;

  const coreRows = CORE_KEYS.map(k => {
    const m = STAT_META[k];
    const fc = s.finalCaps ? s.finalCaps[k] : FINAL_CAP_DYNAMIC;
    return `<div class="grad-core-row"><span>${m.icon} ${m.label}</span><div class="bar"><i style="width:${clamp(s.stats[k] / MAX_STAT * 100, 0, 100)}%;background:${m.color}"></i></div><b title="天赋最终上限 ${fc}">${fmtStat(s.stats[k])}<small class="cap-of">/${fc}</small></b></div>`;
  }).join('');

  const friendRows = s.friends.map(f => {
    const a = archetypeOf(f);
    return `<div class="grad-friend">
      <div class="avatar avatar-sm" style="--acolor:${a.color}">${f.avatar}</div>
      <div class="grad-friend-main"><b>${f.name} · ${a.icon} ${a.name}</b><small>${f.metAs} · 性格契合 ${f.compat}%（${compatWord(f.compat)}）</small></div>
      <div class="grad-friend-right">好感<b>${f.relation}</b></div>
    </div>`;
  }).join('');

  const tagHtml = g.tags.map(t => `<span class="grad-tag">${t.icon} ${t.text}</span>`).join('');
  const totals = g.totals;
  const activityChips = `<div class="chips" style="margin-top:12px">
    <span class="chip neutral">😊 毕业心情 ${Math.round(s.stats.mood)}</span>
    <span class="chip neutral">😮‍💨 毕业压力 ${Math.round(s.stats.stress)}</span>
    <span class="chip neutral">📚 学习 ${totals.study || 0} 次</span>
    <span class="chip neutral">🤝 朋友 ${totals.friend || 0} 次</span>
    <span class="chip neutral">🏠 家人 ${totals.family || 0} 次</span>
    <span class="chip neutral">🗺️ 场所 ${totals.place || 0} 次</span>
    <span class="chip neutral">🎨 爱好 ${totals.hobby || 0} 次</span>
    <span class="chip neutral">💭 心愿 ${s.wishDone || 0} 成 / ${s.wishFailed || 0} 落空</span>
  </div>`;

  const pathNodes = [['小学', 'done'], ['初中', 'current'], ['中考', ''], ['职高 / 普高', ''], ['大专 / 本科', ''], ['研究生', ''], ['博士', '']];
  const pathHtml = pathNodes.map((n, i) => {
    const cls = n[1];
    const text = n[0] === '小学' ? '✓ 小学' : n[0] === '初中' ? '初中（下一章）' : n[0];
    return `${i ? '<span class="next-arrow">→</span>' : ''}<span class="next-node ${cls}">${text}</span>`;
  }).join('');

  const html = `
  <div class="page-shell end-shell">
    <header class="topbar">
      ${brandHtml(false)}
      <span class="chapter-pill">第一章 · 小学时代 <b>完</b></span>
    </header>

    <section class="grad-hero">
      <span class="grad-cap">🎓</span>
      <div class="eyebrow"><i></i> 小学毕业典礼 · 第一章完</div>
      <h1 class="grad-title">${s.name}，<em>小学毕业啦！</em></h1>
      <p class="grad-sub">从一年（2）班那个攥着书包带的小孩，到如今背着书包走出校门的大孩子。六年，六十周，每一周都算数。</p>
    </section>

    <article class="grad-card">
      <div class="grad-top">
        <div class="avatar grad-avatar" style="--acolor:${s.avatarColor || '#fbe9c9'}">${s.avatar}</div>
        <div class="grad-id">
          <h2>${s.name}</h2>
          <p>${s.personality.icon} ${s.personality.name} · ${s.family.icon} ${s.family.name} · 天赋 ${s.talent.icon} ${s.talent.name} · 小毛病 ${s.quirk.icon} ${s.quirk.name}</p>
        </div>
        <div class="grad-title-badge">${gradTitleIcon(g.title)} ${g.title}</div>
      </div>

      <div class="grad-tags">${tagHtml}</div>

      <div class="grad-stats-grid">
        <div class="grad-stat"><small>六年平均分</small><b>${g.avg}<span>分</span></b><em>综合评级 · ${ratingInfo(g.avg).label}</em></div>
        <div class="grad-stat"><small>最高光时刻</small><b>${best ? best.score : '—'}<span>分</span></b><em>${best ? GRADE_NAMES[best.grade] + '期末 · ' + best.rating : '暂无考试'}</em></div>
        <div class="grad-stat"><small>家人亲密度</small><b>${s.familyRel}<span>/100</span></b><em>${s.family.icon} ${s.family.name}</em></div>
        <div class="grad-stat"><small>朋友平均好感</small><b>${g.avgRel}<span>/100</span></b><em>${s.friends.length} 位朋友 · 最高 ${g.topFriend ? g.topFriend.relation : 0}</em></div>
      </div>

      <div class="grad-two-col">
        <div>
          <div class="grad-section-title">核心成长 <small>截止六年级毕业 · 数值 / 天赋最终上限</small></div>
          <div class="grad-core-list">${coreRows}</div>
          ${activityChips}
        </div>
        <div>
          <div class="grad-section-title">一路同行的人 <small>${s.friends.length} 位朋友</small></div>
          <div class="grad-friends">${friendRows}</div>
        </div>
      </div>

      <div class="grad-summary-box">📖 ${g.summary}</div>

      <div class="grad-ability-note">🧩 长大后解锁的能力属性：<b>大学</b> 专业力 / 创造力 · <b>工作</b> 手艺 / 经营力；并开始积累行业经验（IT / 医疗 / 教育 / 制造 / 餐饮 / 文创 / 商贸…）。</div>

      <div class="grad-next">
        <div class="grad-next-head">
          <b>人生地图 · 下一站</b>
          <span>当前 Demo 只开放到小学毕业，后面的路已经在地图上啦</span>
        </div>
        <div class="next-path">${pathHtml}</div>
      </div>

      <div class="grad-actions">
        <button class="btn btn-outline btn-lg" data-action="open-timeline">📖 翻翻六年手账</button>
        <button class="btn btn-primary btn-lg" data-action="new-life" data-autofocus>🎲 再活一次 <span class="btn-arrow">→</span></button>
      </div>
    </article>

    <p class="grad-note">人生模拟器 · 第一章「小学时代」完 · 感谢游玩这个 Demo<br>下一站初中：阶段解锁到 ${STAGE_CAPS[1]}（${STAGE_CAPS.slice(0, 4).join(' → ')} → ${STAGE_CAPS[4]}，满格 ${MAX_STAT}）——但天赋型属性最终只能长到各自的天赋上限<br>大学后解锁 专业力 / 创造力，工作后解锁 手艺 / 经营力，按行业积累经验；家庭与朋友的支持，也会随着你长大越来越重要。职高 / 普高、大学、研究生、博士…… 我们下一章见。</p>
    <p class="app-version grad-version" data-app-version title="当前页面版本 · 刷新后数字变了就说明更新了">版本 ${APP_VERSION} · ${APP_BUILD}</p>
  </div>`;

  document.getElementById('end-content').innerHTML = html;
}

/* ==========================================================================
   帮助与首次引导
   ========================================================================== */
const GUIDE_KEY = 'life-sim-guide-seen-v1';
let guideMemory = false;

function guideSeen() {
  if (guideMemory) return true;
  try { return localStorage.getItem(GUIDE_KEY) === '1'; } catch (err) { return false; }
}
function markGuideSeen() {
  guideMemory = true;
  try { localStorage.setItem(GUIDE_KEY, '1'); } catch (err) { /* ignore */ }
}

function openOnboarding() {
  markGuideSeen();
  setModal(`<div class="onboarding-modal">
    <div class="modal-topline"><span class="ev-type">🧭 新手指引</span><button class="modal-close-x" data-action="close-modal" aria-label="关闭引导">✕</button></div>
    <h2 class="modal-title" id="modal-title">第一次来？四句话说清</h2>
    <ul class="help-list">
      <li><b>每周 10 点体力</b>做行动（学习 3 · 朋友 2 · 家人 2 · 场所 2–3 · 爱好 2），用完就结束本周；每 10 周期末考。</li>
      <li><b>五维不是必涨</b>选项旁的「30%」是这次 +1 的概率；离上限越近越低，到上限要等升学解锁。</li>
      <li><b>角色有自己的心愿</b>每两周冒出一个，满足会心情↑压力↓；到周数没满足就压力大增、心情大降，还可能闹情绪。</li>
      <li><b>家庭和朋友是后盾</b>零花钱看家里经济；闹情绪可以找家人 / 朋友倾诉（看关系和对方性格）；零花钱能买零食和爱好工具。</li>
    </ul>
    <div class="modal-actions">
      <button class="btn btn-ghost" data-action="onboarding-help">看完整规则</button>
      <button class="btn btn-primary" data-action="close-modal" data-autofocus>知道了，开始第一周 <span class="btn-arrow">→</span></button>
    </div>
  </div>`, { narrow: true });
}

function openHelp() {
  setModal(`<div class="help-modal">
    <div class="modal-topline"><span class="ev-type">🧭 玩法与规则</span><button class="modal-close-x" data-action="close-modal" aria-label="关闭帮助">✕</button></div>
    <h2 class="modal-title" id="modal-title">一分钟看懂怎么玩</h2>
    <ul class="help-list">
      <li><b>回合</b>一周一回合，10 点体力：学习 3 · 朋友 2 · 家人 2 · 场所 2–3 · 爱好 2。每学年 10 周，第 10 周末期末考；六年读完毕业。</li>
      <li><b>属性</b>智力 / 体质 / 情商 / 魅力 / 毅力 + 学业。智力、体质、魅力上限看天赋，情商、毅力人人相同；升学解锁上限（85 → 105 → … → 185）。大学后新增专业力 / 创造力，工作后新增手艺 / 经营力，并积累行业经验。</li>
      <li><b>概率成长</b>选项旁的「智力 30%」是这次 +1 的概率，不是必涨；离上限越近越低，到上限显示「已满」；🎲 看发挥按属性算成功率。</li>
      <li><b>心愿 💭</b>角色每两周冒出一个心愿（想要什么、想去哪、想找谁玩），不受你控制。两周内满足 → 心情↑ 压力↓；落空 → 压力大增、心情大降，还可能留下情绪困扰。</li>
      <li><b>情绪 💢</b>心情大跌或倒霉事件可能让人难过 / 生气 / 焦虑：学习效率打折、更容易起摩擦、每周加压。找家人或朋友聊聊（每周一次，不耗体力），成功率看亲密度 / 好感 + 对方性格（父母风格、朋友原型）+ 情商。</li>
      <li><b>小家与零花钱 🪙</b>零花钱每周按家庭经济到账（亲密高多给，关系差会少给）。商店可买零食、小玩具，或画画工具 / 运动装备 / 乐器 / 电脑解锁「爱好」行动；电脑、乐器等大件要看家里经济撑不撑得起。</li>
      <li><b>朋友 👥</b>好感 ≥60 可「请 TA 帮忙」：补课、陪你散心、介绍新朋友（最多 4 位）；越合拍越不容易闹别扭，家人关系好也会遇事撑腰。</li>
      <li><b>状态与身体</b>心情好、压力低，学习和考试更稳；体质差学习打折，一周连学 3 次以上可能病倒；一年运动、社交太少，体质 / 魅力会掉（有兜底值）。</li>
      <li><b>存档</b>自动保存；顶栏「📖 成长记录」可回看；页面底部的版本号变了就说明更新了。</li>
    </ul>
    <div class="modal-actions"><button class="btn btn-primary" data-action="close-modal" data-autofocus>知道了</button></div>
  </div>`, { narrow: true });
}

/* 首次玩（本机没看过引导）且刚进入游戏主界面时，弹一次轻量说明 */
function maybeShowOnboarding() {
  if (guideSeen()) return false;
  if (!state || !state.introDone || pending) return false;
  openOnboarding();
  return true;
}

/* ==========================================================================
   事件委托
   ========================================================================== */
function handleClick(ev) {
  const el = ev.target.closest('[data-action]');
  if (!el || el.disabled) return;
  const action = el.dataset.action;

  switch (action) {
    case 'new-game': startNewGame(); break;
    case 'continue-game': continueGame(); break;
    case 'go-start': backToStart(); break;
    case 'reroll-birth': rerollBirth(); break;
    case 'accept-birth': acceptBirth(); break;

    case 'act-study': doDirectAction('study'); break;
    case 'act-family': doDirectAction('family'); break;
    case 'act-friend': openFriendChooser(); break;
    case 'act-place': openPlaceChooser(); break;
    case 'act-hobby': openHobbyChooser(); break;
    case 'end-week': onEndWeek(); break;

    case 'pick-friend': pickFriend(el.dataset.id); break;
    case 'pick-place': pickPlace(el.dataset.id); break;
    case 'pick-hobby': pickHobby(el.dataset.id); break;
    case 'open-shop': openShop(); break;
    case 'buy-item': onBuyItem(el.dataset.id); break;
    case 'open-talk': openTalkChooser(); break;
    case 'pick-talk': onPickTalk(el.dataset.kind, el.dataset.id); break;
    case 'talk-done': closeResultModal(); break;
    case 'friend-help': openFriendHelp(el.dataset.id); break;
    case 'pick-help': onPickHelp(el.dataset.kind); break;
    case 'help-done': closeResultModal(); break;
    case 'choose': onChoose(Number(el.dataset.idx)); break;
    case 'reveal-outcome': onReveal(); break;
    case 'continue-event': onContinueEvent(); break;
    case 'exam-continue': onExamContinue(); break;

    case 'close-modal': dismissModal(); break;
    case 'open-help': openHelp(); break;
    case 'onboarding-help': openHelp(); break;
    case 'open-timeline': openTimeline(); break;
    case 'restart-request': openRestartConfirm(); break;
    case 'confirm-restart': onConfirmRestart(); break;
    case 'new-life': onNewLife(); break;
    default: break;
  }
}

/* ==========================================================================
   初始化
   ========================================================================== */
document.addEventListener('click', handleClick);

modalRootEl.addEventListener('click', (ev) => {
  if (ev.target === modalRootEl) dismissModal();
});

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && !modalRootEl.hidden) dismissModal();
});

refreshStart();

/* 调试 / 自动化测试接口 */
window.__lifeSim = {
  get state() { return state; },
  get pending() { return pending; },
  get pendingBirth() { return pendingBirth; },
  get rerollsLeft() { return rerollsLeft; },
  rollBirth, createInitialState, pickEvent, studyMult, applyEffects,
  gambleChance, gambleStatLabel,
  friendRisk, familyRisk, placeRisk, riskInfo, eventWeight,
  statCap, statCapFor, stageUnlock, stageIndex, stageDecay, STAGE_CAPS, STAGE_DECAY, MAX_STAT, STAT_BASE, AGE_START,
  AGING_RULES, applyAging, applyNeglect, rollStatGain, talentRank, NEGLECT, FLOOR_STAT,
  CORE_KEYS, ABILITY_KEYS, STAT_KEYS, TALENT_STATS, FINAL_CAP_DYNAMIC, ABILITY_UNLOCK, unlockStageFor, examParts,
  buildReaction, buildGraduation, saveGame, loadSave, clearSave,
  statGainChance, openHelp, maybeShowOnboarding,
  // 生活系统 2.0
  weeklyAllowance, hasItem, ownedHobbies, newWish, wishPool, trySatisfyWish, wishMatches,
  EMOTIONS, grantEmotion, removeEmotion, emotionStudyMult, talkChance, talkBlockReason, doTalk,
  friendHelpBlockReason, friendIntroChance, doFriendHelp, itemBlockReason, buyItem,
  PARENT_STYLES, ITEMS, HOBBIES, WISH_TEMPLATES, ALLOWANCE_BY_ECONOMY, INDUSTRIES, ensureSystems
};
