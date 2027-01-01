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
    'chooser-gift', 'chooser-study', 'chooser-skill', 'chooser-finance', 'chooser-lead',
    'info', 'timeline', 'confirm', 'talk-result', 'help-result', 'gift-result'].includes(pending.kind);
  if (dismissable) {
    const wasResult = pending.kind === 'talk-result' || pending.kind === 'help-result' || pending.kind === 'gift-result';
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
  const tip = `${m.label}：当前 ${fmtStat(value)} · 本学段上限 ${limit}${talentNote}${capped ? ' · 已到天赋上限' : ''}。${m.note || ''}（点击看完整说明）`;
  // 进度条按 0–MAX_STAT（200）的真实刻度画；上限刻度随学段解锁往右跳
  return `<div class="stat-row tappable${capped ? ' talent-capped' : ''}" style="--c:${m.color};--csoft:${m.soft}" data-action="show-info" data-info="stat:${k}" role="button" tabindex="0" title="${tip}">
    <div class="stat-row-head"><span><i class="stat-ico">${m.icon}</i>${m.label}${capped ? '<small class="talent-tag">天赋上限</small>' : ''}</span><b title="${tip}">${fmtStat(value)}<small class="cap-of">/${limit}</small></b></div>
    <div class="bar stat-bar"><i style="width:${clamp(value / MAX_STAT * 100, 0, 100)}%"></i><span class="cap-mark" style="left:${clamp(limit / MAX_STAT * 100, 0, 100)}%" title="本学段上限 ${limit}"></span></div>
  </div>`;
}

/* 尚未解锁的属性（能力属性：大学后 / 工作后逐项开启） */
function lockedStatRow(k) {
  const m = STAT_META[k];
  const at = STAGE_NAMES[unlockStageFor(k)] || '大学';
  return `<div class="stat-row locked tappable" style="--c:${m.color};--csoft:${m.soft}" data-action="show-info" data-info="stat:${k}" role="button" tabindex="0" title="${m.note || ''}（点击看完整说明）">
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
    <div class="ability-head tappable" data-action="show-info" data-info="ability" role="button" tabindex="0" title="点击查看能力属性说明">🧩 能力属性 · 长大后解锁 <small>大学：专业力 / 创造力 · 工作：手艺 / 经营力</small></div>
    <div class="ability-grid">${rows}</div>
    <div class="exp-note tappable" data-action="show-info" data-info="ability" role="button" tabindex="0">🧭 行业经验（工作后积累）：IT / 医疗 / 教育 / 制造 / 餐饮 / 文创 / 商贸…</div>
  </div>`;
}

function knowledgeRow(value) {
  return `<div class="stat-row knowledge tappable" style="--c:#df6a4c;--csoft:#fbe7df" data-action="show-info" data-info="knowledge" role="button" tabindex="0" title="点击查看学业规则">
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
          <div class="family-banner tappable" data-action="show-info" data-info="family" role="button" tabindex="0" title="点击查看家庭说明">
            <div class="family-icon" style="--fcolor:${fam.soft}">${fam.icon}</div>
            <div>
              <span class="tag">家庭背景</span>
              <h3>${fam.name}</h3>
            </div>
          </div>
          <p class="family-desc tappable" data-action="show-info" data-info="family" role="button" tabindex="0">${fam.desc}</p>
          <div class="parent-card">
            <span>👪</span>
            <div><b>家庭成员</b><p>${fam.parentDesc}</p></div>
          </div>
          <div class="parent-style-line tappable" data-action="show-info" data-info="style" role="button" tabindex="0" title="点击查看父母风格说明">
            <b>${ps.icon} 父母风格：${ps.name}</b><span>${ps.desc}</span>
            <small>每周零花钱约 <b>¥${allowWeek}</b> · 想要什么、心里难受时，诉说的结果会看父母风格与亲密度</small>
          </div>
          <div class="home-item-line tappable" data-action="show-info" data-info="items" role="button" tabindex="0" title="点击查看物品说明">🎒 家里本来就有的：${homeItems.length ? homeItems.map(i => `${i.icon} ${i.name}`).join(' · ') : '还没有什么像样的爱好工具'}</div>
          <div class="family-metrics">
            <div class="fm-row tappable" data-action="show-info" data-info="family:economy" role="button" tabindex="0" title="点击查看经济条件说明"><span>经济条件</span><div class="fm-dots">${econDots}</div><b>${ECONOMY_LABELS[fam.economy]}</b></div>
            <div class="fm-row tappable" data-action="show-info" data-info="family:harmony" role="button" tabindex="0" title="点击查看家庭氛围说明"><span>家庭氛围</span><div class="fm-bar"><i style="width:${fam.harmony}%"></i></div><b>${fam.harmony}</b></div>
            <div class="fm-row tappable" data-action="show-info" data-info="family:expectation" role="button" tabindex="0" title="点击查看父母期望说明"><span>父母期望</span><div class="fm-bar"><i style="width:${fam.expectation}%;background:var(--blue)"></i></div><b>${fam.expectation}</b></div>
            <div class="fm-row tappable" data-action="show-info" data-info="family:rel" role="button" tabindex="0" title="点击查看亲子亲密说明"><span>初始亲密</span><div class="fm-bar"><i style="width:${b.familyRel}%;background:var(--green)"></i></div><b>${b.familyRel}</b></div>
          </div>
        </section>

        <section class="cert-self">
          <div class="self-head">
            <div class="avatar avatar-lg" style="--acolor:${b.avatarColor}">${b.avatar}</div>
            <div>
              <span class="tag">你的出厂设置</span>
              <h3>${b.name}</h3>
              <div class="badge-row"><button type="button" class="personality-pill info-btn" data-action="show-info" data-info="personality" title="点击查看性格说明">${p.icon} ${p.name}</button></div>
            </div>
          </div>
          <p class="personality-desc tappable" data-action="show-info" data-info="personality" role="button" tabindex="0">${p.desc}</p>
          <div class="stat-list">${statRows}</div>
          ${abilityBlockHtml(false)}
          <p class="cap-hint">🌱 每条属性的上限不一样：智力 / 体质 / 魅力 的最终上限出生就定下了（上限越高，天赋越好），小学先解锁到 ${STAGE_CAPS[0]} 与天赋上限中较低的那个；情商 / 毅力没有天赋之说，每阶段上限人人相同，起跑线看家庭和性格。升入初中、高中、大学后上限逐级解锁（${STAGE_CAPS.slice(0, 4).join(' → ')} → ${STAGE_CAPS[4]}）；整条尺子到 ${MAX_STAT}，100 已是很优秀的成年人。</p>
          <p class="talent-cap-line">🧬 天赋最终上限：${talentCaps}<br><small>体质、魅力不保持运动 / 社交会回落（有兜底值）；智力约 20 岁出头见顶后缓慢回落。大学后解锁 专业力 / 创造力，工作后解锁 手艺 / 经营力，并开始积累行业经验。</small></p>
          <div class="self-state-row">
            <span>😊 初始心情 <b>${Math.round(b.stats.mood)}</b></span>
            <span>😮‍💨 初始压力 <b>${Math.round(b.stats.stress)}</b></span>
            <span>⚡ 每周体力 <b>${maxStamina}</b></span>
            <span>🪙 零花钱 <b>¥0</b>（每周 +¥${allowWeek}）</span>
            <span>🎂 生日 <b>${birthdayText(b.birthday)}</b>（每学年第 ${b.birthday.week} 周）</span>
          </div>
          <div class="trait-grid">
            <div class="trait-card talent tappable" data-action="show-info" data-info="talent" role="button" tabindex="0" title="点击查看天赋说明">
              <span class="trait-label">🌟 天赋</span>
              <b>${b.talent.icon} ${b.talent.name}</b>
              <p>${b.talent.desc}</p>
            </div>
            <div class="trait-card quirk tappable" data-action="show-info" data-info="quirk" role="button" tabindex="0" title="点击查看小毛病说明">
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
  const bd = f.birthday || { month: 0, day: 0, week: 0 };
  const bdayNow = isBirthdayWeek(bd, state.week);
  return `<div class="friend-mini">
    <div class="avatar avatar-sm" style="--acolor:${a.color}">${f.avatar}</div>
    <div class="friend-mini-main">
      <button type="button" class="friend-mini-top info-btn" data-action="show-info" data-info="friend:${f.id}" title="点击查看 ${f.name} 的完整说明">
        <b>${f.name}</b><span>${f.gender === '女' ? '♀' : '♂'} ${a.icon} ${a.name}</span>
      </button>
      <div class="bar-row"><div class="bar"><i style="width:${f.relation}%"></i></div><em>${f.relation}</em></div>
      <div class="friend-mini-sub">
        <button type="button" class="compat-tag ${compatClass(f.compat)} info-btn" data-action="show-info" data-info="friend:${f.id}" title="点击查看契合度说明">契合 ${f.compat}%</button>
        <button type="button" class="risk-tag ${rk.cls} info-btn" data-action="show-info" data-info="friend:${f.id}" title="点击查看相处风险说明">相处风险${rk.label}</button>
      </div>
      <div class="friend-mini-foot">
        <button type="button" class="friend-mini-bday info-btn${bdayNow ? ' now' : ''}" data-action="show-info" data-info="birthday" title="点击查看生日与送礼说明">🎂 ${birthdayText(bd)} · 第 ${bd.week} 周${bdayNow ? ' <b>本周生日!</b>' : ''}</button>
        <button type="button" class="mini-gift-btn" data-action="friend-gift" data-id="${f.id}" title="送 ${f.name} 礼物">🎁 送礼</button>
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
  const done = s.wishDoneInfo;
  if (!w) {
    if (done && s.wishCooldown > 0) {
      return `<div class="life-card wish-card done">
        <div class="life-card-top">
          <button type="button" class="life-kicker info-btn" data-action="show-info" data-info="wish">💭 当前心愿</button>
          <span class="wish-status done">✅ 已完成</span>
        </div>
        <div class="wish-main">
          <span class="wish-icon">${done.icon}</span>
          <div class="wish-body">
            <b>${done.title}</b>
            <p>已经做到啦，心情↑ 压力↓ 已计入。</p>
          </div>
        </div>
        <div class="wish-next">下一个心愿还在路上，过阵子再来～</div>
      </div>`;
    }
    const txt = s.wishCooldown > 0 ? '刚达成一个心愿，下一个还在路上～' : '暂时没有特别想要的，先过好眼前这周。';
    return `<div class="life-card wish-card empty">
      <div class="life-card-top"><button type="button" class="life-kicker info-btn" data-action="show-info" data-info="wish">💭 当前心愿</button></div>
      <p class="life-empty">${txt}</p>
    </div>`;
  }
  const urgent = w.weeksLeft <= 1;
  return `<div class="life-card wish-card${urgent ? ' urgent' : ''}">
    <div class="life-card-top">
      <button type="button" class="life-kicker info-btn" data-action="show-info" data-info="wish">💭 当前心愿</button>
      <span class="wish-head-right">
        <span class="wish-status doing">未完成</span>
        <span class="wish-time${urgent ? ' urgent' : ''}">${urgent ? '⏳ 只剩 1 周！' : `还剩 ${w.weeksLeft} 周`}</span>
      </span>
    </div>
    <div class="wish-main">
      <span class="wish-icon">${w.icon}</span>
      <div class="wish-body">
        <b>${w.title}</b>
        <p>${w.desc}</p>
      </div>
    </div>
    <div class="wish-way"><span>完成方式</span><b>${w.how}</b></div>
    <div class="wish-meta">
      <span class="ok">达成 心情↑ 压力↓</span>
      <span class="no">落空 心情↓ 压力↑</span>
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

/* 本周两难卡：每周一件「只能选一样」的抉择，结果就地显示 */
function dilemmaCardHtml() {
  const d = state.dilemma;
  if (!d) return '';
  const chosen = d.chosen;
  const top = `<div class="dilemma-top">
    <button type="button" class="life-kicker info-btn" data-action="show-info" data-info="dilemma" title="点击查看每周两难说明">⚖️ 本周两难</button>
    <span class="dilemma-status ${chosen ? 'done' : 'pending'}">${chosen ? '✅ 已做选择' : '⏳ 只能选一样'}</span>
  </div>`;
  if (chosen) {
    return `<div class="life-card dilemma-card done">
      ${top}
      <div class="dilemma-title"><span>${d.icon}</span><b>${d.title}</b></div>
      <div class="dilemma-picked"><span>你的选择</span><b>${chosen.label}</b></div>
      <p class="dilemma-result">${chosen.result}</p>
      <div class="chips">${renderChips(chosen.diffs)}</div>
      ${chosen.planted ? `<div class="dilemma-plant">🔖 埋下伏笔：<b>${chosen.planted.title}</b> · 过几周会有下文</div>` : ''}
      <div class="dilemma-foot">下周会换一件新的两难。</div>
    </div>`;
  }
  return `<div class="life-card dilemma-card">
    ${top}
    <div class="dilemma-title"><span>${d.icon}</span><b>${d.title}</b></div>
    <p class="dilemma-desc">${d.desc}</p>
    <div class="dilemma-options">
      ${d.options.map((o, i) => `<button class="dilemma-opt" data-action="dilemma-choose" data-idx="${i}">
        <span class="dilemma-key">${'ABC'[i] || (i + 1)}</span>
        <span class="dilemma-opt-body"><b>${o.label}</b><small>${o.hint || ''}</small></span>
        <span class="dilemma-arrow">→</span>
      </button>`).join('')}
    </div>
    <div class="dilemma-foot">两边都有道理，只能选一个 · 拖到周末不选，会两头落空</div>
  </div>`;
}

/* 伏笔条：列出还没回响的选择 */
function foreshadowBarHtml() {
  const list = state.foreshadows || [];
  if (!list.length) return '';
  const now = absTurn(state);
  const items = list.map(f => {
    const left = Math.max(0, (f.dueTurn || now) - now);
    const tip = left <= 0 ? '这周就会有下文' : `大约再过 ${left} 周`;
    return `<span class="fs-chip" title="${f.title} · ${tip}">${f.icon} ${f.title}<em>${left <= 0 ? '快了' : `~${left}周`}</em></span>`;
  }).join('');
  return `<div class="foreshadow-bar">
    <button type="button" class="fs-kicker info-btn" data-action="show-info" data-info="foreshadow" title="点击查看伏笔与回响说明">🔖 心里记着的事</button>
    <div class="fs-chips">${items}</div>
  </div>`;
}


/* 五项成长素养总览条 */
function growthStripHtml() {
  const s = state;
  const items = growthProfile(s).map(g => `<button type="button" class="growth-cell info-btn" data-action="show-info" data-info="growth:${g.key}" title="${g.meta.desc}（点击查看说明）">
    <span class="growth-name">${g.meta.icon} ${g.meta.label}</span>
    <span class="growth-bar"><i style="width:${g.value}%;background:${g.meta.color}"></i></span>
    <b>${g.value}<small>${g.label}</small></b>
  </button>`).join('');
  return `<div class="growth-strip">
    <button type="button" class="growth-kicker info-btn" data-action="show-info" data-info="growth" title="点击查看成长素养说明">🌱 面向未来的素养</button>
    <div class="growth-cells">${items}</div>
  </div>`;
}

/* 财商快捷条 */
function financeStripHtml() {
  const s = state;
  const f = s.finance || {};
  const goal = financeGoal(f.goal);
  const deal = currentFinanceDeal(s);
  const done = f.dealWeekKey === weekKey(s);
  return `<div class="finance-strip">
    <button type="button" class="fs-kicker info-btn" data-action="open-finance" title="打开钱袋子：存钱、接小活、看本周机会">🪙 我的钱袋子</button>
    <span class="fin-chip">现金 <b>¥${s.pocket || 0}</b></span>
    <span class="fin-chip">储蓄 <b>¥${f.saved || 0}</b> / ${goal.icon}${goal.amount}</span>
    ${(f.debt || 0) > 0 ? `<span class="fin-chip debt">欠债 <b>¥${f.debt}</b></span>` : ''}
    ${deal ? `<span class="fin-chip deal">${done ? '本周已处理' : `${deal.icon} ${deal.title}`}</span>` : ''}
    <button class="btn btn-soft btn-sm fin-open" data-action="open-finance">经营 →</button>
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
  const pb = s.parentBirthdays || {};
  const bdayParts = [];
  if (pb.mom) bdayParts.push(`妈妈 ${birthdayText(pb.mom)}（第${pb.mom.week}周）${pb.mom.week === s.week ? '🎂' : ''}`);
  if (!s.family.singleParent && pb.dad) bdayParts.push(`爸爸 ${birthdayText(pb.dad)}（第${pb.dad.week}周）${pb.dad.week === s.week ? '🎂' : ''}`);
  const selfBdayNow = isBirthdayWeek(s.birthday, s.week);
  const homeBdayNow = familyBirthdayThisWeek(s).length > 0;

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
    { action: 'open-study', cls: 'action-study', icon: '📚', costLabel: '⚡ 2–3 体力', minCost: 2, title: '学习', desc: `三科掌握度 ${Math.round(subjectAvg(s))} · ${(s.wrongBook || []).length ? '错题本有 ' + s.wrongBook.length + ' 条薄弱点' : '挑一科练，别让功课生疏'}`, gain: '语 / 数 / 英 · 遗忘 · 错题', cta: '安排学习 →' },
    { action: 'act-friend', cls: 'action-friend', icon: '🤝', costLabel: '⚡ 2 体力', minCost: 2, title: '朋友', desc: '找小伙伴玩，合拍的越玩越亲。', gain: '朋友好感 ↔ 心情 ↔', cta: '找朋友 →' },
    { action: 'act-family', cls: 'action-family', icon: '🏠', costLabel: '⚡ 2 体力', minCost: 2, title: '家人', desc: '回家吃顿饭，聊聊天。', gain: '家人亲密 ↔ 心情 ↔', cta: '回家看看 →' },
    { action: 'act-place', cls: 'action-place', icon: '🗺️', costLabel: '⚡ 2–3 体力', minCost: 2, title: '场所', desc: '出门逛逛，每个地方有不同的奇遇。', gain: '体质 / 智力 / 心情', cta: '出门逛逛 →' },
    { action: ownedHobbyList.length ? 'open-skill' : 'open-shop', cls: 'action-hobby', icon: '🎨', costLabel: '⚡ 2 体力', minCost: 2, title: '技艺', desc: ownedHobbyList.length ? `熟练度 ${(s.skill && s.skill.exp) || 0} · ${(s.skill && s.skill.bottleneck) ? '卡瓶颈了，得找人点拨' : `连击 ${(s.skill && s.skill.streak) || 0} · 第 ${SKILL_SHOWCASE_WEEK} 周展演`}` : '还没有爱好工具，去零花钱商店挑一件。', gain: '熟练度 · 连击 · 作品', cta: ownedHobbyList.length ? '去练一手 →' : '去商店 →' }
  ].map(actionCardHtml).join('');

  const logHtml = s.weekLog.length
    ? `<div class="log-list">${s.weekLog.map(e => logItemHtml(e)).join('')}</div>`
    : `<div class="log-empty"><span>✏️</span><p>这一周还是一张白纸。<br>选一个行动，写下第一笔吧。</p></div>`;

  const examKicker = s.week === WEEKS_PER_GRADE ? `<span class="exam-dot">期末周 · 本周结束后考试</span>` : '';
  const endLabel = s.week === WEEKS_PER_GRADE ? '结束本周，迎接期末' : '结束本周';
  const endClass = (s.stamina < 2 || s.week === WEEKS_PER_GRADE) ? 'pulse' : '';

  const vitalsHtml = `
    <div class="vitals-bar" aria-label="本周状态：体力 / 心情 / 压力">
      <div class="week-meters">
        <div class="energy-meter">
          <span class="meter-label">⚡ 体力</span>
          <div class="energy-pips">${pips}</div>
          <b>${s.stamina}<small>/${s.maxStamina}</small></b>
          <button type="button" class="rest-btn" data-action="do-rest" title="花 2 体力早睡一次：身心力↑ 心情↑ 压力↓↓" ${s.restWeekKey === weekKey(s) || s.stamina < 2 ? 'disabled' : ''}>${s.restWeekKey === weekKey(s) ? '✓ 已休息' : '💤 好好休息'}</button>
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
    </div>`;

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
    ${vitalsHtml}

    <div class="game-grid">
      <aside class="profile-panel">
        <section class="student-card">
          <div class="student-top">
            <div class="avatar avatar-md" style="--acolor:${s.avatarColor || '#fbe9c9'}">${s.avatar}</div>
            <div>
              <h2>${s.name}</h2>
              <p>${GRADE_NAMES[s.grade]} · <button type="button" class="inline-info info-btn" data-action="show-info" data-info="personality" title="点击查看性格说明">${p.icon} ${p.name}</button></p>
            </div>
          </div>
          <button type="button" class="student-bday info-btn${selfBdayNow ? ' now' : ''}" data-action="show-info" data-info="birthday" title="点击查看生日与送礼说明">🎂 ${birthdayText(s.birthday)} · 每学年第 ${s.birthday.week} 周${selfBdayNow ? ' · <b>本周生日!</b>' : ''}</button>
          <button type="button" class="family-line info-btn" data-action="show-info" data-info="family" title="点击查看家庭说明"><span>🏠 ${fam.icon} ${fam.name}</span><span class="mini-pill">亲密度 ${s.familyRel}</span></button>
          <div class="trait-chips">
            <button type="button" class="info-btn" data-action="show-info" data-info="talent" title="点击查看天赋说明">${tal.icon} ${tal.name}</button>
            <button type="button" class="info-btn" data-action="show-info" data-info="quirk" title="点击查看小毛病说明">${qui.icon} ${qui.name}</button>
          </div>
        </section>

        <section class="panel-block">
          <div class="panel-title"><h3>成长数值</h3><span>${STAGE_NAMES[stageIndex(s.grade)]}阶段 · 上限看天赋</span></div>
          <div class="stat-list">${coreRows}</div>
          <div class="divider"></div>
          <div class="stat-list">${knowledgeRow(s.stats.knowledge)}</div>
          ${(s.mastery || 0) > 0 ? `<button type="button" class="mastery-note info-btn" data-action="show-info" data-info="mastery" title="点击查看融会贯通说明">🎯 融会贯通 +${s.mastery} · 期末加分</button>` : ''}
          ${abilityBlockHtml(true)}
        </section>

        <section class="panel-block home-block">
          <div class="panel-title"><h3>我的小家</h3><span class="mini-pill">亲密度 ${s.familyRel}</span></div>
          <p class="home-parents">👪 ${fam.parentDesc}</p>
          <div class="home-style-row">
            <button type="button" class="style-pill info-btn" data-action="show-info" data-info="style" title="${ps.desc}（点击查看说明）">${ps.icon} ${ps.name}</button>
            <button type="button" class="home-pocket info-btn" data-action="show-info" data-info="allowance" title="点击查看零花钱说明">🪙 手头 <b>¥${s.pocket}</b> · 每周 +¥${allowWeek}</button>
          </div>
          <p class="home-note">${fam.homeNote}</p>
          <button type="button" class="home-meta info-btn" data-action="show-info" data-info="family" title="点击查看家庭说明">家庭氛围 ${fam.harmony} · 父母期望 ${fam.expectation} · 经济${ECONOMY_LABELS[fam.economy]}</button>
          <button type="button" class="home-bdays info-btn${homeBdayNow ? ' now' : ''}" data-action="show-info" data-info="birthday" title="点击查看生日说明">🎂 爸妈生日：${bdayParts.join(' · ') || '—'}</button>
          <button type="button" class="home-items info-btn" data-action="show-info" data-info="items" title="点击查看物品说明">🎒 家里有：${ownedItems.length ? ownedItems.map(i => `${i.icon}${i.name}`).join(' ') : '还没有爱好工具'}</button>
          <div class="home-actions">
            <button class="btn btn-soft btn-sm" data-action="open-shop">🛍️ 零花钱商店</button>
            <button class="btn btn-soft btn-sm" data-action="family-gift">🎁 给家人送礼物</button>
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
        </section>

        ${growthStripHtml()}
        ${dilemmaCardHtml()}
        ${foreshadowBarHtml()}
        ${financeStripHtml()}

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
  const typeLabel = isIntro ? '🎒 里程碑事件'
    : event.kindLabel ? `${event.kindIcon || '🎂'} ${event.kindLabel}`
    : sourceType === 'sudden' ? '⚡ 突发事件'
    : `${m.icon} ${m.label}事件`;
  const costChip = isIntro
    ? `<span class="cost-chip">不消耗体力 · 新的开始</span>`
    : pending.isEcho
      ? `<span class="cost-chip">🔖 不耗体力 · 几周前的选择有了下文</span>`
      : sourceType === 'sudden'
        ? `<span class="cost-chip">⚡ 不耗体力 · ${pending.birthday ? '生日特辑' : '突然发生'}</span>`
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
  const friendBanner = pending.newFriend
    ? (() => { const a = archetypeOf(pending.newFriend); return `<div class="outcome-banner new-friend"><span>${pending.newFriend.avatar}</span><div>新朋友：<b>${pending.newFriend.name}</b>（${a.icon} ${a.name}）· 契合 ${pending.newFriend.compat}% · 好感 ${pending.newFriend.relation} <small>已加入「我的朋友们」</small></div></div>`; })()
    : '';
  const bonusParts = [];
  if (pending.friendBonus) bonusParts.push(`所有朋友好感 +${pending.friendBonus}`);
  if (pending.pocketBonus) bonusParts.push(`零花钱 +¥${pending.pocketBonus}`);
  const bonusBanner = bonusParts.length
    ? `<div class="outcome-banner bonus"><span>🎁</span><div>${bonusParts.join(' · ')}</div></div>`
    : '';
  const echoBanner = pending.echoResolved
    ? `<div class="outcome-banner echo-resolved"><span>🔖</span><div>回响自之前埋下的伏笔：<b>${pending.echoResolved.title}</b></div></div>`
    : '';
  const plantBanner = pending.plantedForeshadow
    ? `<div class="outcome-banner foreshadow"><span>🔖</span><div>埋下新伏笔：<b>${pending.plantedForeshadow.title}</b> · 过几周会有下文</div></div>`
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
      <div><h2 id="modal-title">${event.title}</h2><small>${isIntro ? '故事开始了' : pending.isEcho ? '伏笔回响 · 结果' : pending.isSudden ? (pending.birthday ? '生日 · 结果' : '突发事件 · 结果') : '事件结果'}</small></div>
    </div>
    <div class="outcome-box">
      <span class="outcome-label">✏️ 结果揭晓</span>
      ${gambleHtml}
      <p class="outcome-text">${fmt(pending.resultText, ctx)}</p>
      <div class="outcome-chips">${renderChips(diffs)}</div>
      ${echoBanner}${wishBanner}${emoBanner}${friendBanner}${bonusBanner}${plantBanner}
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
/* ==========================================================================
   成长素养决策面板（v14）
   ========================================================================== */
function renderStudyPanel() {
  const s = state;
  const subj = s.subjects || {};
  const now = absTurn(s);
  const sub = subjectById(pending.sub) || subjectById((s.wrongBook || [])[0] && s.wrongBook[0].subject) || weakestSubject(s);
  const rows = SUBJECTS.map(x => {
    const raw = ((s.lastPracticeTurn || {})[x.id] ?? -9);
    const gap = raw < 0 ? 1 : Math.max(0, now - raw);
    const extra = Math.floor((s.grade - 1) / 2);
    const loss = (gap >= 2 ? 3 : 2) + extra;
    const warn = raw < 0 ? `<em class="sub-warn">还没专门练过 · 本周会掉 ${loss}</em>` : gap >= 2 ? `<em class="sub-warn">${gap} 周没练 · 本周会掉 ${loss}</em>` : gap === 1 ? `<em class="sub-warn">本周再不练会 -${loss}</em>` : '<em class="sub-ok">本周已练</em>';
    const weak = (s.wrongBook || []).some(w => w.subject === x.id) ? '<span class="sub-tag">错题</span>' : '';
    return `<div class="sub-row">
      <div class="sub-head"><b>${x.icon} ${x.name}</b>${weak}<span>${Math.round(subj[x.id] || 0)} / ${subjectCap(s)}</span></div>
      <div class="sub-bar"><i style="width:${clamp((subj[x.id] || 0) / subjectCap(s) * 100, 0, 100)}%;background:${x.color}"></i></div>
      ${warn}
    </div>`;
  }).join('');
  const picker = `<div class="panel-subpick"><span>这一轮主攻哪一科：</span>${SUBJECTS.map(x => `<button type="button" class="sub-pill${x.id === sub.id ? ' on' : ''}" data-action="pick-study-sub" data-sub="${x.id}">${x.icon} ${x.name}</button>`).join('')}</div>`;
  const modes = STUDY_MODES.map(m => {
    const block = studyModeBlocked(s, m);
    return `<button class="mode-btn${block ? ' locked' : ''}" data-action="study-choose" data-mode="${m.id}" ${block ? 'disabled' : ''}>
      <span class="mode-ico">${m.icon}</span>
      <span class="mode-main"><b>${m.name}</b><small>${m.desc}</small><em>${block || m.hint}</em></span>
      <span class="mode-cost">⚡${m.cost}</span>
    </button>`;
  }).join('');
  return `<div class="skill-panel study-panel">
    <div class="modal-topline"><span class="ev-type">📚 学习安排</span><button class="modal-close-x" data-action="close-modal" aria-label="关闭">✕</button></div>
    <h2 class="pick-title" id="modal-title">这周的功课怎么排？</h2>
    <p class="modal-sub">三科掌握度会慢慢遗忘，期末按真实掌握度算分。挑一个方案，再进入这周的学习事件。</p>
    <div class="sub-list">${rows}</div>
    ${picker}
    <div class="mode-list">${modes}</div>
    <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">先不学</button></div>
  </div>`;
}

function renderSkillPanel() {
  const s = state;
  const h = currentSkill(s);
  const sk = s.skill || {};
  const lv = skillLevel(s);
  const owned = ownedHobbies(s);
  const nextShow = SKILL_SHOWCASE_WEEK - s.week;
  const switcher = owned.length > 1 ? `<div class="panel-subpick"><span>换一门手艺（连击清零）：</span>${owned.map(x => `<button type="button" class="sub-pill${x.id === h.id ? ' on' : ''}" data-action="pick-skill" data-id="${x.id}">${x.icon} ${x.name}</button>`).join('')}</div>` : '';
  const works = (sk.works || []).slice(-3).map(w => `<span class="work-chip">${w.icon} ${w.name}</span>`).join('');
  const modes = SKILL_MODES.map(m => {
    const block = skillModeBlocked(s, m);
    return `<button class="mode-btn${block ? ' locked' : ''}" data-action="skill-choose" data-mode="${m.id}" ${block ? 'disabled' : ''}>
      <span class="mode-ico">${m.icon}</span>
      <span class="mode-main"><b>${m.name}</b><small>${m.desc}</small><em>${block || m.hint}</em></span>
      <span class="mode-cost">⚡${m.cost}</span>
    </button>`;
  }).join('');
  return `<div class="skill-panel">
    <div class="modal-topline"><span class="ev-type">🏅 技艺练习</span><button class="modal-close-x" data-action="close-modal" aria-label="关闭">✕</button></div>
    <h2 class="pick-title" id="modal-title">${h.icon} ${h.name} · ${lv.icon} ${lv.label}</h2>
    <p class="modal-sub">熟练度 ${lv.exp}/100 · 连击 ${sk.streak || 0} 周${sk.bottleneck ? ' · <b>卡在瓶颈，光重复练不动了</b>' : ''}${nextShow >= 0 ? ` · 距展演 ${nextShow} 周` : ''}</p>
    <div class="sub-bar big"><i style="width:${clamp(lv.exp, 0, 100)}%;background:#b06a8a"></i></div>
    ${works ? `<div class="work-list">${works}</div>` : ''}
    ${switcher}
    <div class="mode-list">${modes}</div>
    <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">先不练</button></div>
  </div>`;
}

function renderFinancePanel() {
  const s = state;
  const f = s.finance || {};
  const goal = financeGoal(f.goal);
  const pct = clamp(Math.round((f.saved || 0) / goal.amount * 100), 0, 100);
  const deal = currentFinanceDeal(s);
  const dealDone = f.dealWeekKey === weekKey(s);
  const jobDone = f.jobWeekKey === weekKey(s);
  const canRedeem = (f.saved || 0) >= goal.amount && !hasItem(s, goal.item);
  const dealHtml = deal ? `<div class="fin-deal">
      <span class="fin-deal-ico">${deal.icon}</span>
      <div class="fin-deal-main"><b>${deal.title}</b><p>${deal.desc}</p><small>需投入 ¥${deal.stake} · 财商越高越看得准</small></div>
      <div class="fin-deal-acts">
        <button class="btn btn-primary btn-sm" data-action="finance-action" data-kind="deal" data-arg="1" ${dealDone || (s.pocket || 0) < deal.stake ? 'disabled' : ''}>试一把</button>
        <button class="btn btn-soft btn-sm" data-action="finance-action" data-kind="deal" data-arg="0" ${dealDone ? 'disabled' : ''}>先避开</button>
      </div>
    </div>` : '';
  return `<div class="skill-panel finance-panel">
    <div class="modal-topline"><span class="ev-type">🪙 我的钱袋子</span><button class="modal-close-x" data-action="close-modal" aria-label="关闭">✕</button></div>
    <h2 class="pick-title" id="modal-title">手头 ¥${s.pocket || 0} · 储蓄 ¥${f.saved || 0}</h2>
    <p class="modal-sub">财商力 ${Math.round(f.exp || 0)}/100 · 利息随财商涨${(f.debt || 0) > 0 ? ` · <b>欠债 ¥${f.debt}（每周扣心情加压）</b>` : ''}</p>
    <div class="fin-goal">
      <div><b>攒钱目标：${goal.icon} ${goal.name}</b><span>¥${f.saved || 0} / ¥${goal.amount}</span></div>
      <div class="sub-bar"><i style="width:${pct}%;background:#4f7fa3"></i></div>
      <button class="btn btn-primary btn-sm" data-action="finance-action" data-kind="redeem" data-arg="${goal.id}" ${canRedeem ? '' : 'disabled'}>${hasItem(s, goal.item) ? '已拥有' : canRedeem ? '兑现目标' : `还差 ¥${goal.amount - (f.saved || 0)}`}</button>
    </div>
    <div class="fin-quick">
      <button class="btn btn-soft btn-sm" data-action="finance-action" data-kind="save" data-arg="5" ${(s.pocket || 0) < 5 ? 'disabled' : ''}>存 ¥5</button>
      <button class="btn btn-soft btn-sm" data-action="finance-action" data-kind="save" data-arg="10" ${(s.pocket || 0) < 10 ? 'disabled' : ''}>存 ¥10</button>
      <button class="btn btn-soft btn-sm" data-action="finance-action" data-kind="withdraw" data-arg="5" ${(f.saved || 0) < 5 ? 'disabled' : ''}>取 ¥5</button>
      <button class="btn btn-soft btn-sm" data-action="finance-action" data-kind="job" ${jobDone ? 'disabled' : ''}>${jobDone ? '本周干过活了' : '接个小活'}</button>
      ${(f.debt || 0) > 0 ? `<button class="btn btn-outline btn-sm" data-action="finance-action" data-kind="repay" ${(s.pocket || 0) < 5 ? 'disabled' : ''}>还 ¥5 欠款</button>` : ''}
    </div>
    ${dealHtml}
    <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">先关上钱袋子</button></div>
  </div>`;
}

function renderLeadChooser() {
  const s = state;
  const avgRel = mean((s.friends || []).map(f => f.relation));
  const chance = Math.round(clamp(0.44 + (s.socialExp || 0) / 190 + avgRel / 320, 0.25, 0.86) * 100);
  const rows = LEAD_PROJECTS.map((p, i) => `<button class="mode-btn" data-action="lead-choose" data-idx="${i}">
    <span class="mode-ico">🤝</span>
    <span class="mode-main"><b>${p.title}</b><small>${p.desc}</small><em>成功率约 ${chance}% · 成功协作力↑↑ 朋友好感↑，失败会掉心情</em></span>
    <span class="mode-cost">⚡2</span>
  </button>`).join('');
  return `<div class="skill-panel">
    <div class="modal-topline"><span class="ev-type">🤝 牵头做一件事</span><button class="modal-close-x" data-action="close-modal" aria-label="关闭">✕</button></div>
    <h2 class="pick-title" id="modal-title">这周要张罗点什么吗？</h2>
    <p class="modal-sub">不只是和谁玩，而是把一件没人愿意管的事扛起来。协作力 ${Math.round(s.socialExp || 0)}/100 · 每周一次。</p>
    <div class="mode-list">${rows}</div>
    <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">这周先算了</button></div>
  </div>`;
}

function renderFriendChooser() {
  const canLead = state.leadWeekKey !== weekKey(state) && state.stamina >= 2;
  const leadBanner = `<div class="lead-banner">
    <div><b>🤝 除了找人玩，也可以牵头做一件事</b><small>张罗活动、替人说话、调解矛盾——有风险，但比单纯好感更留下分量。</small></div>
    <button class="btn btn-soft btn-sm" data-action="open-lead" ${canLead ? '' : 'disabled'}>${canLead ? '看看有什么可做 →' : '这周做过了'}</button>
  </div>`;
  const list = state.friends.map(f => {
    const a = archetypeOf(f);
    const rk = riskInfo(friendRisk(f));
    const isBday = isBirthdayWeek(f.birthday, state.week);
    const hint = rk.key === 'high' ? '闹别扭的概率偏高' : rk.key === 'mid' ? '偶尔会有些小摩擦' : '大概率玩得很开心';
    return `<div class="friend-pick">
      <div class="avatar avatar-md" style="--acolor:${a.color}">${f.avatar}</div>
      <div class="friend-pick-main">
        <div class="fp-head"><h3>${f.name}</h3><span class="personality-pill">${f.gender === '女' ? '♀' : '♂'} ${a.icon} ${a.name}</span></div>
        <p>${a.desc} · ${f.metAs}</p>
        <p class="fp-bday${isBday ? ' now' : ''}">🎂 生日 ${birthdayText(f.birthday)} · 每学年第 ${f.birthday.week} 周${isBday ? ' · <b>本周生日！礼物效果 ×2</b>' : ''}</p>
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
        <button class="btn btn-soft btn-sm" data-action="friend-gift" data-id="${f.id}">🎁 送礼物</button>
        <button class="btn btn-ghost btn-sm" data-action="friend-help" data-id="${f.id}" ${f.relation >= 60 ? '' : 'disabled'} title="${f.relation >= 60 ? '请 TA 帮你补课 / 陪你散心 / 介绍新朋友（每周一次）' : '好感到 60 才开得了口请 TA 帮忙'}">🤲 请 TA 帮忙</button>
      </div>
    </div>`;
  }).join('');

  return `<div class="modal-topline">
      <span class="ev-type" style="--ec:#df6a4c;--esoft:#fbe7df">🤝 朋友行动</span>
      <span class="cost-chip">⚡ 消耗 ${ACTION_META.friend.cost} 体力</span>
    </div>
    <h2 class="pick-title" id="modal-title">今天去找谁玩？</h2>
    <p class="modal-sub">每个人都有自己的性格。越合拍、越熟，越容易玩到一块儿；性格不合或关系一般时，更容易闹别扭。好感 ≥60 还可以「请 TA 帮忙」；「送礼物」花零花钱、不耗体力，生日那周效果 ×2。</p>
    ${leadBanner}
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
      : state.stamina < place.cost
        ? `<button class="btn btn-soft btn-sm" disabled>体力不足（需 ${place.cost}）</button>`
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
   信息说明弹窗：属性 / 性格 / 天赋 / 家庭 / 朋友 / 物品 / 生日…… 点一下看完整说明
   ========================================================================== */
const MOD_LABELS = { mood: '心情', stress: '压力', familyRel: '初始亲密', knowledge: '学业' };
const CHAIN_LABELS = { chain_pet: '路边的小猫', chain_newkid: '新来的转学生', chain_sports: '运动会' };

function modSummary(mods) {
  const parts = [];
  for (const k of Object.keys(mods || {})) {
    const v = mods[k];
    if (!v) continue;
    const m = STAT_META[k];
    const label = m ? m.label : (MOD_LABELS[k] || k);
    parts.push(`${label} ${v > 0 ? '+' : ''}${v}`);
  }
  return parts.join(' · ');
}
function infoMe() {
  const s = state;
  const b = pendingBirth;
  return {
    stats: s ? s.stats : (b ? b.stats : null),
    finalCaps: s ? s.finalCaps : (b ? b.finalCaps : null),
    grade: s ? s.grade : 1,
    family: s ? s.family : (b ? b.family : null),
    familyRel: s ? s.familyRel : (b ? b.familyRel : null),
    birthday: s ? s.birthday : (b ? b.birthday : null)
  };
}

function infoStat(key) {
  const m = STAT_META[key];
  if (!m) return null;
  const me = infoMe();
  const rows = [];
  const tips = [];
  const isAbility = ABILITY_KEYS.includes(key);
  if (me.stats) {
    const cur = me.stats[key] != null ? me.stats[key] : 0;
    if (isAbility) {
      const stage = unlockStageFor(key);
      if (me.grade < stage) {
        rows.push(['当前状态', `🔒 未解锁（${STAGE_NAMES[stage]}后开启）`]);
      } else {
        rows.push(['当前 / 本学段上限', `${fmtStat(cur)} / ${statCapFor(me.finalCaps, key, me.grade)}`]);
      }
      rows.push(['解锁规则', `${STAGE_NAMES[stage]}（学段 ${stage}）后解锁，上限随学段提升，最终 ${FINAL_CAP_DYNAMIC}（人人相同，没有天赋上限）`]);
    } else {
      const cap = statCapFor(me.finalCaps, key, me.grade);
      rows.push(['当前 / 本学段上限', `${fmtStat(cur)} / ${cap}`]);
      if (TALENT_STATS.includes(key)) {
        const fc = me.finalCaps ? me.finalCaps[key] : null;
        rows.push(['天赋最终上限', `${fc}（${talentRank(fc)}）· 出生时定下`]);
        rows.push(['上限规则', `天赋型：本学段上限 = 阶段解锁 ${STAGE_CAPS[0]} → 初中 ${STAGE_CAPS[1]} → … 与天赋上限中较低的那个；到顶后要等升学或靠天赋`]);
      } else {
        rows.push(['上限规则', `动态型：没有天赋上限，每阶段上限人人相同（小学 ${STAGE_CAPS[0]} → 最终 ${FINAL_CAP_DYNAMIC}），起跑线看家庭和性格`]);
      }
    }
  }
  if (key === 'intel') {
    tips.push('📚 学习事件、图书馆、动脑的爱好都会涨；离上限越近越难涨（每点都要掷概率）。', '🧠 约 20 岁出头见顶，之后随年龄缓慢回落；小学阶段不会掉。', '🗡️ 影响期末考「脑力」一项，以及部分看发挥选项的成功率。');
  } else if (key === 'body') {
    tips.push('🏃 公园、球场、练球、体育类选择会涨；离上限越近越难涨。', '🤒 体质 <38 学习效率 ×0.78、<52 ×0.9、≥72 ×1.05；一周连学 3 次以上且体质 <45 可能病倒。', '📉 一年运动少于 3 次会回落（一次都没有 -2），兜底 20。巅峰约 24 岁。');
  } else if (key === 'eq') {
    tips.push('🫶 朋友、家人、倾诉、集体活动会涨；离上限越近越难涨。', '💬 影响倾诉成功率（(情商-50)/300）、部分看发挥选项，以及朋友相处风险。', '📉 很晚才回落（约 58 岁），小学阶段不会掉。');
  } else if (key === 'charm') {
    tips.push('✨ 朋友、场所、爱好展示、才艺类选择会涨；离上限越近越难涨。', '📉 一年社交少于 3 次会回落（一次都没有 -2），兜底 28。巅峰约 26 岁。', '🎤 影响「看魅力」的选项成功率，以及新朋友的初始好感。');
  } else if (key === 'will') {
    tips.push('🧗 学习、练习爱好、坚持到底的选择会涨；没有天赋上限。', '📖 影响期末考「毅力」一项，以及「看毅力」的选项成功率。', '📉 约 42 岁后才慢慢回落。');
  } else if (key === 'pro') {
    tips.push('📐 对应需要专业知识的工作：工程、IT、医疗、教育、金融……大学选专业后开始积累。', '📉 约 52 岁后回落。Demo 只到小学，现在显示为锁定。');
  } else if (key === 'create') {
    tips.push('🎨 对应设计、文创、内容、艺术等需要点子和审美的方向。', '📉 约 38 岁后回落。Demo 只到小学，现在显示为锁定。');
  } else if (key === 'craft') {
    tips.push('🔧 对应制造、维修、餐饮、手作等动手实操的方向。', '📉 约 45 岁后回落。Demo 只到小学，现在显示为锁定。');
  } else if (key === 'biz') {
    tips.push('💼 对应摆摊、开店、创业、管理、销售等和「生意」有关的方向。', '📉 约 55 岁后回落。Demo 只到小学，现在显示为锁定。');
  }
  return { icon: m.icon, title: m.label, tag: isAbility ? '能力属性' : '五维属性', color: m.color, soft: m.soft, desc: m.note, rows, tips };
}

function infoPersonality() {
  const p = (state && state.personality) || (pendingBirth && pendingBirth.personality);
  if (!p) return null;
  return {
    icon: p.icon, title: p.name, tag: '性格底色', color: '#d97958', soft: '#fbe7df', desc: p.desc,
    rows: [['初始属性加成', modSummary(p.mods) || '无']],
    tips: ['性格出生时定下，一直生效。', '影响和朋友原型的契合度，也影响在公园、球场、图书馆等场所合不合拍（合拍风险更低）。']
  };
}
function infoTalent() {
  const t = (state && state.talent) || (pendingBirth && pendingBirth.talent);
  if (!t) return null;
  const rows = [];
  if (t.capMods) rows.push(['先天上限加成', modSummary(t.capMods)]);
  return {
    icon: t.icon, title: t.name, tag: '天赋', color: '#c28727', soft: '#f9ecd0', desc: t.desc, rows,
    tips: ['天赋出生时定下，整局游戏一直生效。', '智力 / 体质 / 魅力的最终上限也受天赋卡加成影响（硬顶 132）。']
  };
}
function infoQuirk() {
  const q = (state && state.quirk) || (pendingBirth && pendingBirth.quirk);
  if (!q) return null;
  return {
    icon: q.icon, title: q.name, tag: '小毛病', color: '#b06a8a', soft: '#f6e6ee', desc: q.desc, rows: [],
    tips: ['小毛病出生时定下，不会随时间消失；它只影响对应的那类事件或数值修正。']
  };
}

function infoFamily(part) {
  const me = infoMe();
  const fam = me.family;
  if (!fam) return null;
  const s = state;
  const ps = PARENT_STYLES[(s && s.parentStyle) || fam.parentStyle] || PARENT_STYLES.gentle;
  const allow = s ? weeklyAllowance(s) : (ALLOWANCE_BY_ECONOMY[fam.economy] || 0);
  const rows = [
    ['经济条件', `${ECONOMY_LABELS[fam.economy]} · 每周零花钱约 ¥${allow}`],
    ['家庭氛围', `${fam.harmony} · ${fam.harmony >= 74 ? '氛围和睦' : fam.harmony >= 64 ? '平常人家' : '时常有些小摩擦'}`],
    ['父母期望', `${fam.expectation} · ${fam.expectation >= 80 ? '期望很高' : fam.expectation >= 64 ? '希望中上' : '比较宽松'}`],
    ['亲子亲密', `${me.familyRel}${me.familyRel >= 70 ? ' · 亲近支持' : me.familyRel >= 50 ? ' · 正常' : ' · 有些疏远'}`],
    ['父母风格', `${ps.icon} ${ps.name}（${ps.desc}）`]
  ];
  const tips = [
    '💰 经济条件决定零花钱档位（¥0–9/周）和买不买得起电脑、乐器这类大件。',
    '🏠 家庭氛围、父母期望：影响家庭事件里好事 / 坏事的概率，也决定期末考后家长的反应。',
    '🫶 亲子亲密：越高，零花钱可能多给、倾诉越容易成功、越常遇到家人撑腰的好事，家庭突发事件也越好；太低则相反。'
  ];
  const focus = { economy: '💰 经济条件决定零花钱档位（¥0–9/周）和买不买得起电脑、乐器这类大件。', harmony: '🏠 家庭氛围越低，家庭事件越容易出坏事。', expectation: '🏠 父母期望越高，考砸时家长反应越激烈，家庭事件里的压力也越大。', rel: '🫶 亲子亲密越高，零花钱多给、倾诉更顺、好事更多；太低会克扣零花钱、更容易闹别扭。' }[part];
  return { icon: fam.icon, title: fam.name, tag: '家庭背景', color: '#5c886c', soft: '#e3efe2',
    desc: `${fam.desc} ${fam.parentDesc}。${fam.homeNote}`, rows,
    tips: focus ? [focus].concat(tips.filter(t => !t.startsWith(focus.slice(0, 2)))) : tips };
}

function infoStyle(id) {
  const me = infoMe();
  const sid = id || (state && state.parentStyle) || (me.family && me.family.parentStyle) || 'gentle';
  const ps = PARENT_STYLES[sid] || PARENT_STYLES.gentle;
  const pct = Math.round(ps.talkBonus * 100);
  return {
    icon: ps.icon, title: ps.name, tag: '父母风格', color: '#c28727', soft: '#f9ecd0', desc: ps.desc,
    rows: [['倾诉成功率', pct >= 0 ? `+${pct}%` : `${pct}%`], ['擅长', '家庭风格还会影响家庭事件的口吻，但不改变底层的家庭氛围与父母期望。']],
    tips: ['找家人倾诉时，成功率 = 基础 + 亲密度 + 情商 + 父母风格加成；温和讲理最容易聊开，严厉高要求最难。']
  };
}

function infoAbility() {
  const rows = ABILITY_KEYS.map(k => {
    const m = STAT_META[k];
    return [`${m.icon} ${m.label}`, `${STAGE_NAMES[unlockStageFor(k)]}后解锁 · ${m.note}`];
  });
  rows.push(['🧭 行业经验', 'IT / 医疗 / 教育 / 制造 / 餐饮 / 文创 / 商贸 / 公共事务……工作后按行业积累']);
  return {
    icon: '🧩', title: '能力属性（长大后解锁）', tag: '大学 / 工作', color: '#4f7fa3', soft: '#e3eff6',
    desc: '除去五维，长大后还会解锁四项「做事」的能力属性。它们没有天赋上限，人人最终都能长到 185，但只有到了对应学段才会开启。',
    rows,
    tips: ['🎓 大学：专业力 / 创造力；💼 工作：手艺 / 经营力。', 'Demo 只到小学，所以现在显示为 🔒 锁定；它们会在后续学段真正参与事件和职业选择。', '🧭 行业经验（如 IT 经验）也会在工作后随做的事情积累。']
  };
}

function infoItems() {
  const me = infoMe();
  const s = state;
  const ids = s ? (s.items || []) : (pendingBirth ? (pendingBirth.items || []) : []);
  const rows = [];
  if (!ids.length) rows.push(['拥有的工具', '还没有什么像样的爱好工具']);
  for (const id of ids) {
    const it = itemById(id); if (!it) continue;
    const h = it.hobby ? hobbyById(it.hobby) : null;
    rows.push([`${it.icon} ${it.name}`, h ? `解锁爱好「${h.name}」（${h.gain}，每次 ⚡2 体力）` : it.desc]);
  }
  return {
    icon: '🎒', title: '家里的物品与爱好工具', tag: '小家', color: '#b06a8a', soft: '#f6e6ee',
    desc: '画画工具、运动装备、口风琴、家用电脑这些工具，有的家里出生时就有，有的要攒零花钱买。有了工具，才能做对应的「爱好」行动。',
    rows,
    tips: ['🛍️ 零花钱商店可以买工具；电脑（需经济 ≥3）、口风琴（需经济 ≥2）不是所有家庭都买得起。', '🎨 爱好每次耗 2 体力，有专属事件，能放松心情、涨专长，练球还能顶住体质回落。']
  };
}
function infoItem(id) {
  const it = itemById(id);
  if (!it) return null;
  const h = it.hobby ? hobbyById(it.hobby) : null;
  const rows = [['价格', `¥${it.price}`]];
  if (it.needEconomy) rows.push(['门槛', `家庭经济 ≥ ${it.needEconomy}（${ECONOMY_LABELS[it.needEconomy]}以上）`]);
  if (h) rows.push(['解锁', `${h.icon} 爱好「${h.name}」· ${h.gain} · 每次 ⚡${h.cost} 体力`]);
  return { icon: it.icon, title: it.name, tag: it.kind === 'hobby' ? '爱好工具' : '消耗品', color: '#c28727', soft: '#f9ecd0', desc: it.desc, rows, tips: [] };
}

function infoFriend(id) {
  const s = state;
  if (!s) return null;
  const f = s.friends.find(x => x.id === id);
  if (!f) return null;
  const a = archetypeOf(f);
  const rk = riskInfo(friendRisk(f));
  const bday = friendBirthdayThisWeek(f, s);
  return {
    icon: a.icon, title: `${f.avatar} ${f.name}`, tag: `${f.gender === '女' ? '♀' : '♂'} · ${a.name}`, color: '#df6a4c', soft: '#fbe7df',
    desc: `${a.desc} 认识方式：${f.metAs || '同学'}。`,
    rows: [
      ['好感', `${f.relation} / 100（${f.relation >= 70 ? '很铁' : f.relation >= 50 ? '不错' : f.relation >= 35 ? '一般' : '有点疏远'}）`],
      ['契合度', `${f.compat}%（${compatWord(f.compat)}）· 和你的性格 ${s.personality.icon} ${s.personality.name} 有关`],
      ['相处风险', `${rk.label} · 越低越容易玩得开心`],
      ['生日', `${birthdayText(f.birthday)} · 每学年第 ${f.birthday.week} 周${bday ? ' · 🎂 本周生日！礼物 ×2' : ''}`],
      ['原型特点', `${a.icon} ${a.name}：${modSummary(a.mods)}；倾诉加成 ${Math.round((a.talkBonus || 0) * 100)}%`]
    ],
    tips: [
      '🎈 多找 TA 玩、请 TA 帮忙、送礼物（每周一次，生日那周 ×2）都能涨好感。',
      '💬 好感 ≥60 才能请 TA 帮忙；好感 ≥60 的时候，TA 也会更常主动来找你。',
      '🤝 关系越好，一起玩越容易遇到好事；契合度低 / 好感低时，更容易闹别扭。'
    ]
  };
}

function infoEmotion(type) {
  const d = EMOTIONS[type];
  if (!d) return null;
  const s = state;
  const cur = s ? (s.emotions || []).find(e => e.type === type) : null;
  const rows = [['当前状态', cur ? `身上有这个情绪 · 还剩 ${cur.weeksLeft} 周` : (s ? '目前没有' : '—')]];
  return {
    icon: d.icon, title: d.label, tag: '情绪困扰', color: d.color, soft: '#f6ece4', desc: d.desc, rows,
    tips: ['😢 心情单次下降 ≥4 有 42% 概率触发；坏事件 22%；压力 ≥82 可能憋出焦虑。', '💬 倾诉（每周一次、不耗体力）成功会清空全部情绪；失败也会让情绪少拖一周。', '⏳ 最多同时 2 种，2 周后自然消散。']
  };
}

function infoBirthday() {
  const s = state;
  const rows = [];
  const me = infoMe();
  if (me.birthday) rows.push(['我的生日', `${birthdayText(me.birthday)} · 每学年第 ${me.birthday.week} 周`]);
  if (s) {
    const pb = s.parentBirthdays || {};
    if (pb.mom) rows.push(['妈妈生日', `${birthdayText(pb.mom)} · 每学年第 ${pb.mom.week} 周${isBirthdayWeek(pb.mom, s.week) ? ' · 🎂 本周生日！' : ''}`]);
    if (!s.family.singleParent && pb.dad) rows.push(['爸爸生日', `${birthdayText(pb.dad)} · 每学年第 ${pb.dad.week} 周${isBirthdayWeek(pb.dad, s.week) ? ' · 🎂 本周生日！' : ''}`]);
    if (s.friends.length) rows.push(['朋友生日', s.friends.map(f => `${f.name} ${birthdayText(f.birthday)}（第 ${f.birthday.week} 周）${friendBirthdayThisWeek(f, s) ? '🎂' : ''}`).join(' · ')]);
  }
  return {
    icon: BIRTHDAY_INFO.icon, title: BIRTHDAY_INFO.title, tag: '生活', color: '#b0567a', soft: '#f7e3ec',
    desc: BIRTHDAY_INFO.desc, rows, tips: BIRTHDAY_INFO.tips
  };
}

function infoAllowance() {
  const s = state;
  const me = infoMe();
  const fam = me.family;
  const rows = [];
  if (fam) {
    rows.push(['当前家庭经济', `${ECONOMY_LABELS[fam.economy]} · 基础零花钱 ¥${ALLOWANCE_BY_ECONOMY[fam.economy] || 0}/周`]);
    if (s) rows.push(['这周实际到账', `¥${weeklyAllowance(s)}/周 · 手头 ¥${s.pocket}`]);
  }
  rows.push(['商店', ITEMS.map(i => `${i.icon}${i.name} ¥${i.price}`).join(' · ')]);
  rows.push(['礼物', GIFTS.map(g => `${g.icon}${g.name} ¥${g.price}`).join(' · ')]);
  return {
    icon: '🪙', title: '零花钱与商店', tag: '小家', color: '#c28727', soft: '#f9ecd0',
    desc: '零花钱按家庭经济每周自动到账，是家庭给你的最直接的支持。可以买零食、买爱好工具，也可以攒下来给朋友 / 家人买礼物。',
    rows,
    tips: ['💰 每周到账：基础（0/1/2/4/6/9）+ 亲密度 ≥80 多 ¥1、<45 少 ¥1。', '🛍️ 买工具解锁爱好；口风琴需经济 ≥2、电脑需经济 ≥3。', '🎁 礼物每周每人只能送一次，生日当周送效果 ×2。']
  };
}

function infoWish() {
  const s = state;
  const rows = [];
  if (s && s.wish) {
    rows.push(['当前状态', '未完成（进行中）']);
    rows.push(['当前心愿', `${s.wish.icon} ${s.wish.title} · 还剩 ${s.wish.weeksLeft} 周`]);
    rows.push(['完成方式', s.wish.how]);
  } else if (s && s.wishDoneInfo && s.wishCooldown > 0) {
    rows.push(['当前状态', '✅ 已完成']);
    rows.push(['已完成心愿', `${s.wishDoneInfo.icon} ${s.wishDoneInfo.title} · 下一个还在路上`]);
  }
  return {
    icon: '💭', title: '心愿（角色自己的欲望）', tag: '生活', color: '#c28727', soft: '#f9ecd0',
    desc: '角色每两周左右会冒出一个自己的心愿，不受你控制。满足了会开心、松一口气；落空了会压力大增、心情大降，还可能留下情绪困扰。',
    rows,
    tips: ['✅ 满足：心情 +9、压力 -8，进入 2 周冷却；持续 2 周。', '💔 落空：心情 -11、压力 +15，55% 概率留下情绪；期末考当周不追究落空。', '🎯 心愿池会过滤掉买不起、没工具、还没开放的选项，不会给你完不成的任务。']
  };
}

function infoKnowledge() {
  const s = state;
  const rows = [];
  if (s) rows.push(['本学期学业', `${Math.round(s.stats.knowledge)} / 100`]);
  if (s && s.mastery) rows.push(['融会贯通', `+${s.mastery} · 期末加分（上限 +8）`]);
  return {
    icon: '📖', title: '本学期学业', tag: '学习', color: '#df6a4c', soft: '#fbe7df',
    desc: '「学业」是这一学期学到的知识，0–100。它和五维不一样：每学期开学清零，但期末考试的「学业底子」直接按它的 50% 折算成分数。',
    rows,
    tips: ['📚 学习行动、图书馆、帮朋友补课、部分爱好都会涨学业；心情差、压力高、体质差时学习效率打折。', '🎯 学业满了还能继续学：溢出会变成「融会贯通」，每学期最多给期末 +8 分。', '📝 期末考后学业清零，进入新学期重新积累。']
  };
}
function infoMastery() {
  return {
    icon: '🎯', title: '融会贯通', tag: '学习', color: '#c28727', soft: '#f9ecd0',
    desc: '学业已经学到 100 之后，继续学习/复习时溢出的一部分会转化为「融会贯通」，每攒 1 点，期末考试 +1 分，每学期最多 +8。',
    rows: state ? [['本学期已积累', `+${state.mastery || 0} / 8`]] : [],
    tips: ['学期末考试后清零，新学期重新攒。', '学业没满之前不会触发融会贯通。']
  };
}

function infoMoodStress(kind) {
  const s = state;
  const mood = kind === 'mood';
  const val = s ? Math.round(s.stats[kind]) : null;
  const rows = val != null ? [['当前值', `${val} / 100`]] : [];
  if (mood) {
    return {
      icon: '😊', title: '心情', tag: '状态', color: '#c28727', soft: '#f9ecd0',
      desc: '心情好，学习效率更高（≥70 ×1.08），考试发挥也更稳；心情低（≤30）学习效率 ×0.8，还会拖累周末恢复。',
      rows,
      tips: ['😊 心情好时，再往上涨会变难（边际递减）；降到 0 也不会出事，但会很吃力。', '🎈 朋友、场所、爱好、零食、心愿达成都能让心情变好；坏事件、心愿落空会让心情大跌。', '😢 心情单次掉 4 点以上，有概率留下难过 / 生气等情绪困扰。']
    };
  }
  return {
    icon: '😮‍💨', title: '压力', tag: '状态', color: '#df6a4c', soft: '#fbe7df',
    desc: '压力低时学习更顺（≤30 ×1.03）；压力 ≥70 学习效率 ×0.8，期末考也要扣分（超过 55 的部分每点 -0.14 分）。',
    rows,
    tips: ['📉 每周结束会自动恢复 2 点；周末休息、散心、倾诉、心愿达成也会降压。', '📈 熬夜、硬学、被批评、心愿落空都会加压；压力 ≥82 还可能憋出焦虑。', '⚖️ 压力长期过高，周末会反过来掉心情。']
  };
}

function infoChance() {
  return {
    icon: '🎲', title: '涨 1 概率', tag: '规则', color: '#4f7fa3', soft: '#e3eff6',
    desc: '属性永远是整数。选项下面的「智力 30%」= 这次行动让该属性 +1 的概率，不是必涨。',
    rows: [['计算', '原始点数 × 学段系数（小学 0.3）× 距上限衰减（离上限 12 点内线性下降）× 周数系数'], ['显示', '只显示 0 < p < 1 的属性；已到上限显示「已满」；必涨（期望 ≥1）不标']],
    tips: ['离上限越近，涨得越难；升学解锁新上限后会重新好涨。', '带 🎲 看发挥的选项只标总体成功率，成败由对应属性决定（大心脏 / 小锦鲤有加成）。']
  };
}

function infoSudden() {
  const s = state;
  const rows = [];
  if (s && s.chain) rows.push(['进行中的连续事件', `${CHAIN_LABELS[s.chain.id] || '一条线索'} · 第 ${s.chain.step} 步（下周继续）`]);
  if (s) rows.push(['本周已触发', s.lastSuddenGrade === s.grade && s.lastSuddenWeek === s.week ? '是' : '否']);
  return {
    icon: '⚡', title: '突发事件', tag: '生活', color: '#c25e33', soft: '#fbe6d8',
    desc: '每周开始时，除了你主动安排的行动，生活里还可能突然发生一些事：朋友来敲门、家人突然来接你、学校临时通知、路上捡到东西……不耗体力，但都有代价也有收获。',
    rows,
    tips: ['📅 每周约 1/3 概率触发（朋友越亲、家庭越暖、小锦鲤天赋都会提高）；太累时略低。', '🔗 连续事件：遇到「路边的小猫」「新来的转学生」「运动会」这类线索，下一周会强制接上后续，直到走完。', '🎂 自己生日那周必触发「生日」事件；朋友 / 爸妈生日会在周提示里提醒，别忘了送礼物。', '💞 关系与家庭氛围越好，好事型突发事件越多；疏远时更容易遇到糟心事。']
  };
}

function infoForeshadow() {
  const s = state;
  const list = (s && s.foreshadows) || [];
  const now = s ? absTurn(s) : 0;
  const rows = list.map(f => {
    const left = Math.max(0, (f.dueTurn || now) - now);
    return [f.title, left <= 0 ? '快有下文了' : `大约再过 ${left} 周`];
  });
  return {
    icon: '🔖', title: '伏笔与回响', tag: '故事', color: '#7a5a7d', soft: '#efe6f0',
    desc: '有些选择的后果不会立刻出现：先埋下一件「记在心里的事」，过三到五周，它会以一件新事件的形式回来找你。',
    rows,
    tips: ['🔖 同时最多记着 2 条伏笔，同一条只留一次。', '⚡ 回响在周初自动发生，不耗体力，也有自己的选择和得失。', '🧵 回响里再做的选择，还可能继续埋下下一段伏笔。']
  };
}

function infoGrowth(key) {
  if (!key) {
    return {
      icon: '🌱', title: '成长素养', tag: '面向未来', color: '#5c886c', soft: '#e3efe2',
      desc: '五维是底色，这五项是「你把时间真正花在了哪儿」。它们都能练、都会退，并在学年画像、小升初分流与毕业去向里留下痕迹。',
      rows: growthProfile(state).map(g => [`${g.meta.icon} ${g.meta.label}`, `${g.value}/100 · ${g.label} · ${g.meta.impact}`]),
      tips: ['📚 学业力看语数英真实掌握度，不练会遗忘', '🏅 技艺力靠连击和瓶颈突破，每学年一次展演', '🪙 财商力管收支与风险，🫶 协作力靠牵头担责，💪 身心力决定精力上限']
    };
  }
  const m = GROWTH_META[key];
  if (!m) return null;
  const g = growthLevel(state, key);
  const rows = [[g.meta.icon + ' 当前水平', `${g.value}/100 · ${g.label}`], ['对以后的影响', g.meta.impact]];
  if (key === 'academic') for (const x of SUBJECTS) rows.push([`${x.icon} ${x.name}`, `${Math.round((state.subjects || {})[x.id] || 0)}/100`]);
  if (key === 'skill') {
    const sk = state.skill || {};
    const h = currentSkill(state);
    rows.push(['当前手艺', h ? `${h.icon} ${h.name} · ${skillLevel(state).label}` : '还没有工具']);
    rows.push(['连击 / 瓶颈', `${sk.streak || 0} 周 · ${sk.bottleneck ? '卡瓶颈，需 ¥10 找人点拨' : '顺畅'}`]);
    rows.push(['留下的作品', `${(sk.works || []).length} 件`]);
  }
  if (key === 'finance') {
    const f = state.finance || {};
    rows.push(['现金 / 储蓄 / 欠债', `¥${state.pocket || 0} / ¥${f.saved || 0} / ¥${f.debt || 0}`]);
    rows.push(['累计赚到 / 亏掉', `¥${f.earned || 0} / ¥${f.lost || 0}`]);
  }
  if (key === 'social') rows.push(['牵头次数', `${state.totals.lead || 0} 次`]);
  if (key === 'wellness') rows.push(['精力上限', `${state.maxStamina || 10} 点 / 周`]);
  return { icon: m.icon, title: m.label, tag: '成长素养', color: m.color, soft: m.soft, desc: m.desc, rows, tips: m.tips };
}

function buildInfoTopic(spec) {
  const parts = String(spec || '').split(':');
  const kind = parts[0], id = parts[1];
  switch (kind) {
    case 'stat': return infoStat(id);
    case 'personality': return infoPersonality();
    case 'talent': return infoTalent();
    case 'quirk': return infoQuirk();
    case 'family': return infoFamily(id);
    case 'style': return infoStyle(id);
    case 'ability': return infoAbility();
    case 'items': return infoItems();
    case 'item': return infoItem(id);
    case 'friend': return infoFriend(id);
    case 'emotion': return infoEmotion(id);
    case 'birthday': return infoBirthday();
    case 'allowance': case 'shop': return infoAllowance();
    case 'wish': return infoWish();
    case 'knowledge': return infoKnowledge();
    case 'mastery': return infoMastery();
    case 'mood': return infoMoodStress('mood');
    case 'stress': return infoMoodStress('stress');
    case 'chance': return infoChance();
    case 'sudden': return infoSudden();
    case 'foreshadow': return infoForeshadow();
    case 'dilemma': return (typeof DILEMMA_INFO !== 'undefined') ? DILEMMA_INFO : null;
    case 'growth': return infoGrowth(id);
    default: return null;
  }
}

function infoModalHtml(t) {
  const rows = (t.rows || []).filter(r => r && r[1]);
  const tips = (t.tips || []).filter(Boolean);
  return `<div style="--ec:${t.color || '#c28727'};--esoft:${t.soft || '#f9ecd0'}" class="info-modal">
    <div class="modal-topline">
      <span class="ev-type">${t.icon} 说明</span>
      <button class="modal-close-x" data-action="close-modal" aria-label="关闭说明">✕</button>
    </div>
    <div class="info-head">
      <span class="info-icon">${t.icon}</span>
      <div><h2 class="info-title" id="modal-title">${t.title}</h2>${t.tag ? `<span class="info-tag">${t.tag}</span>` : ''}</div>
    </div>
    <p class="info-desc">${t.desc || ''}</p>
    ${rows.length ? `<div class="info-rows">${rows.map(r => `<div class="info-row"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')}</div>` : ''}
    ${tips.length ? `<ul class="info-tips">${tips.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
    <div class="modal-actions"><button class="btn btn-primary" data-action="close-modal" data-autofocus>知道了</button></div>
  </div>`;
}

function openInfo(spec) {
  if (pending && pending.kind !== 'info') return;
  const topic = buildInfoTopic(spec);
  if (!topic) return;
  pending = { kind: 'info', spec };
  setModal(infoModalHtml(topic), { narrow: true });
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

/* ---------- 送礼物（朋友 / 家人；生日当周效果 ×2） ---------- */
function renderGiftModal(target) {
  const s = state;
  let title, sub, whoHtml, doubled;
  if (target.type === 'friend') {
    const f = s.friends.find(x => x.id === target.friendId);
    if (!f) return '';
    const a = archetypeOf(f);
    doubled = isBirthdayWeek(f.birthday, s.week);
    title = `给 ${f.name} 送什么？`;
    sub = doubled
      ? `🎂 这周正好是${f.name}的生日（${birthdayText(f.birthday)}），礼物效果 ×2！每周只能送一次，零花钱要省着花。`
      : `${f.name}的生日是 ${birthdayText(f.birthday)}（每学年第 ${f.birthday.week} 周）。生日那周送出的礼物，好感和心情 ×2；每周只能送一次。`;
    whoHtml = `<div class="gift-who">
      <div class="avatar avatar-md" style="--acolor:${a.color}">${f.avatar}</div>
      <div class="gift-who-main">
        <b>${f.name} <small>${f.gender === '女' ? '♀' : '♂'} ${a.icon} ${a.name}</small></b>
        <span>好感 ${f.relation} · 契合 ${f.compat}% · 生日 ${birthdayText(f.birthday)}（第 ${f.birthday.week} 周）${doubled ? ' · <em>本周生日！</em>' : ''}</span>
      </div>
    </div>`;
  } else {
    const bday = familyBirthdayThisWeek(s);
    doubled = bday.length > 0;
    const pb = s.parentBirthdays || {};
    const parts = [];
    if (pb.mom) parts.push(`妈妈 ${birthdayText(pb.mom)}（第 ${pb.mom.week} 周）`);
    if (!s.family.singleParent && pb.dad) parts.push(`爸爸 ${birthdayText(pb.dad)}（第 ${pb.dad.week} 周）`);
    const ps = PARENT_STYLES[s.parentStyle] || PARENT_STYLES.gentle;
    title = '给家人送什么？';
    sub = doubled
      ? `🎂 这周是${bday[0].name}的生日，礼物效果 ×2！家人每周只能送一次礼物。`
      : `爸妈的生日：${parts.join(' · ')}。生日那周送出的礼物，亲密和心情 ×2；每周只能送一次。`;
    whoHtml = `<div class="gift-who">
      <div class="avatar avatar-md" style="--acolor:${s.family.soft}">${s.family.icon}</div>
      <div class="gift-who-main">
        <b>家人 <small>${ps.icon} ${ps.name}</small></b>
        <span>亲子亲密 ${s.familyRel} · ${parts.join(' · ')}${doubled ? ' · <em>本周生日！</em>' : ''}</span>
      </div>
    </div>`;
  }
  const rows = GIFTS.map(g => {
    const block = giftBlockReason(s, g, target);
    const value = doubled ? `+${g.rel} ×2` : `+${g.rel}`;
    const btn = block
      ? `<button class="btn btn-soft btn-sm" disabled>${block.startsWith('零花钱') ? `还差 ¥${g.price - (s.pocket || 0)}` : '这周送过了'}</button>`
      : `<button class="btn btn-primary btn-sm" data-action="give-gift" data-id="${g.id}">送这个 ¥${g.price}</button>`;
    return `<div class="gift-item${doubled ? ' bday' : ''}${block ? ' locked' : ''}">
      <div class="shop-ico">${g.icon}</div>
      <div class="shop-main">
        <div class="shop-head"><b>${g.name}</b><span class="shop-price">¥${g.price}</span></div>
        <p>${g.desc}</p>
        <small class="gift-eff">${target.type === 'friend' ? '好感' : '亲密'} ${value}${doubled ? ' · 生日加成 ×2' : ''}</small>
      </div>
      ${btn}
    </div>`;
  }).join('');
  return `<div class="modal-topline">
      <span class="ev-type" style="--ec:#b0567a;--esoft:#f7e3ec">🎁 送礼物</span>
      <span class="cost-chip">🪙 手头 ¥${s.pocket}</span>
    </div>
    <h2 class="pick-title" id="modal-title">${title}</h2>
    <p class="modal-sub">${sub}</p>
    ${whoHtml}
    <div class="shop-list gift-list">${rows}</div>
    <div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">先不送了</button></div>`;
}

function openGiftModal(type, friendId) {
  if (!state) return;
  if (pending && !['chooser-friend', 'chooser-gift', 'chooser-help'].includes(pending.kind)) return;
  let target;
  if (type === 'friend') {
    const f = state.friends.find(x => x.id === friendId);
    if (!f) return;
    target = { type: 'friend', friendId };
  } else {
    target = { type: 'family' };
  }
  pending = { kind: 'chooser-gift', target };
  setModal(renderGiftModal(target), { friend: true });
}

function giftResultHtml(res) {
  return resultModalHtml({
    kicker: '🎁 送礼物', color: '#b0567a', soft: '#f7e3ec',
    chip: `<span class="cost-chip">🪙 花了 ¥${res.gift.price}</span>`,
    icon: res.gift.icon,
    title: res.doubled ? '生日礼物送到心坎里了！' : '礼物送出去了',
    sub: `送给 ${res.whoName}`,
    label: res.doubled ? '🎂 生日加成 ×2' : '🎁 心意送到',
    text: res.text,
    diffs: res.diffs,
    note: res.doubled
      ? '赶上对方的生日周，好感和心情收益翻倍。每人每周只能送一次礼物。'
      : '每人每周只能送一次礼物——零花钱有限，送给谁要想想。生日那周送，效果 ×2。',
    doneAction: 'gift-done', doneLabel: '收下这份心意，继续'
  });
}

function onGiveGift(id) {
  if (!state || !pending || pending.kind !== 'chooser-gift') return;
  const res = giveGift(id, pending.target);
  if (!res.ok) { showToast(res.reason || '送不了'); return; }
  pending = { kind: 'gift-result', res };
  setModal(giftResultHtml(res), { friend: true });
  renderGame();
  saveGame();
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
  const parts = [['基础分', b.base == null ? 26 : b.base], ['三科掌握度', b.kPart], ['融会贯通', b.masteryPart || 0], ['脑力', b.iPart], ['毅力', b.wPart], ['心态', b.mPart], ['压力', b.stPart], ['天赋', b.tPart], ['临场运气', b.luckPart]];
  const subjRows = SUBJECTS.map(x => `<span class="exam-sub" style="--sc:${x.color}">${x.icon} ${x.name} <b>${Math.round((ex.subjects || s.subjects || {})[x.id] || 0)}</b></span>`).join('');
  const report = ex.yearReport;
  const growthHtml = report ? `<div class="year-report">
      <div class="yr-head"><b>第 ${r.grade} 学年 · 成长画像</b><small>这六年真正攒下来的本事</small></div>
      <div class="yr-grid">${report.levels.map(g => `<div class="yr-cell"><span>${g.meta.icon} ${g.meta.label}</span><div class="yr-bar"><i style="width:${g.value}%;background:${g.meta.color}"></i></div><b>${g.value} · ${g.label}</b></div>`).join('')}</div>
    </div>` : '';
  const trackHtml = ex.gradTrack ? `<div class="grad-track-box">
      <span>${ex.gradTrack.icon}</span>
      <div><b>小升初分流：${ex.gradTrack.name}</b><p>${ex.gradTrack.desc}</p><small>${ex.gradTrack.future}</small></div>
    </div>` : '';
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
    <div class="exam-subjects">${subjRows}</div>
    <div class="exam-breakdown">${breakdownHtml}</div>
    ${growthHtml}
    ${trackHtml}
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
  const growthRows = (g.levels || growthProfile(s)).map(x => `<div class="grad-core-row"><span>${x.meta.icon} ${x.meta.label}</span><div class="bar"><i style="width:${x.value}%;background:${x.meta.color}"></i></div><b>${x.value}<small class="cap-of"> · ${x.label}</small></b></div>`).join('');
  const track = g.track || s.gradTrack || pickGradTrack(s);
  const trackBox = `<div class="grad-track-final"><span>${track.icon}</span><div><small>小升初去向</small><b>${track.name}</b><p>${track.future}</p></div></div>`;
  const workHtml = (g.works || []).length ? `<div class="grad-works"><b>🏅 留下的作品与奖状</b>${g.works.map(w => `<span class="work-chip">${w.icon} ${w.name}</span>`).join('')}</div>` : '';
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
      ${trackBox}

      <div class="grad-stats-grid">
        <div class="grad-stat"><small>六年平均分</small><b>${g.avg}<span>分</span></b><em>综合评级 · ${ratingInfo(g.avg).label}</em></div>
        <div class="grad-stat"><small>最高光时刻</small><b>${best ? best.score : '—'}<span>分</span></b><em>${best ? GRADE_NAMES[best.grade] + '期末 · ' + best.rating : '暂无考试'}</em></div>
        <div class="grad-stat"><small>家人亲密度</small><b>${s.familyRel}<span>/100</span></b><em>${s.family.icon} ${s.family.name}</em></div>
        <div class="grad-stat"><small>朋友平均好感</small><b>${g.avgRel}<span>/100</span></b><em>${s.friends.length} 位朋友 · 最高 ${g.topFriend ? g.topFriend.relation : 0}</em></div>
      </div>

      <div class="grad-two-col">
        <div>
          <div class="grad-section-title">核心成长 <small>截止六年级毕业 · 数值 / 天赋最终上限</small></div>
          <div class="grad-section-title">成长素养 <small>面向社会的五项积累</small></div>
          <div class="grad-core-list">${growthRows}</div>
          ${workHtml}
          <div class="grad-section-title" style="margin-top:14px">核心成长 <small>截止六年级毕业 · 数值 / 天赋最终上限</small></div>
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
      <li><b>角色有自己的心愿</b>每两周冒出一个，卡片上标着「未完成 / 已完成」；满足会心情↑压力↓，到周数没满足就压力大增、心情大降，还可能闹情绪。</li>
      <li><b>家庭和朋友是后盾</b>零花钱看家里经济；闹情绪可以找家人 / 朋友倾诉（看关系和对方性格）；零花钱能买零食和爱好工具。</li>
      <li><b>突发与生日</b>每周都可能突然冒出事件（⚡ 不耗体力）；大家都有生日，生日当周送礼效果翻倍。看不懂的地方点一下就有说明。</li>
      <li><b>五条成长素养 🌱</b>学习排语数英三科（会遗忘、有错题本）、技艺练连击和瓶颈（每学年展演）、钱袋子管收支与风险，还能牵头做事、好好休息。它们都会影响小升初分流和毕业去向。</li>
      <li><b>两难与伏笔 ⚖️🔖</b>每周还有一件「只能选一样」的两难；有些选择会埋下伏笔，三到五周后以回响的形式回来找你。</li>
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
      <li><b>心愿 💭</b>角色每两周冒出一个心愿（想要什么、想去哪、想找谁玩），不受你控制，卡片上标着「未完成 / 已完成」。两周内满足 → 心情↑ 压力↓；落空 → 压力大增、心情大降，还可能留下情绪困扰。</li>
      <li><b>情绪 💢</b>心情大跌或倒霉事件可能让人难过 / 生气 / 焦虑：学习效率打折、更容易起摩擦、每周加压。找家人或朋友聊聊（每周一次，不耗体力），成功率看亲密度 / 好感 + 对方性格（父母风格、朋友原型）+ 情商。</li>
      <li><b>小家与零花钱 🪙</b>零花钱每周按家庭经济到账（亲密高多给，关系差会少给）。商店可买零食、小玩具，或画画工具 / 运动装备 / 乐器 / 电脑解锁「爱好」行动；电脑、乐器等大件要看家里经济撑不撑得起。</li>
      <li><b>朋友 👥</b>好感 ≥60 可「请 TA 帮忙」：补课、陪你散心、介绍新朋友（最多 4 位）；越合拍越不容易闹别扭，家人关系好也会遇事撑腰。</li>
      <li><b>突发事件 ⚡</b>每周都有约三成概率意外发生：朋友来敲门、家人说走就走、路上捡到钱包……不耗体力；还有三步连续故事（流浪猫 / 转学生 / 运动会），这次的选择会影响下一次。关系越好，好事越容易找上门，坏事越不容易发生。</li>
      <li><b>生日与送礼 🎂</b>自己、爸妈、朋友都有生日。每周可给同一个人送一次礼物（花零花钱）；生日当周送出的礼物，好感 / 亲密和心情翻倍。朋友卡片和小家里都能送。</li>
      <li><b>学习 📚</b>不再是点一下就涨数字：语 / 数 / 英三科掌握度会遗忘；可选日常练一科、专攻错题、三科复习防退步，第 7 周起还能考前冲刺。期末分数按三科真实掌握度算，年级越高要求越严。</li>
      <li><b>技艺 🏅</b>画画 / 练球 / 练琴 / 电脑靠熟练度和连击积累，断档会生疏；练到瓶颈光重复没用，得花 ¥10 找老师点拨。每学年第 8 周可报名展演，留下作品与奖状，通向特长班。</li>
      <li><b>财商 🪙</b>「我的钱袋子」可存钱吃利息、攒够换大件、周末接小活，或接每周一个有机会也有坑的买卖；亏钱和欠债都是真的，欠债每周扣心情加压。</li>
      <li><b>协作与身心 🤝💪</b>朋友面板里可「牵头做一件事」（张罗活动、替人说话、调解争执），成功长协作力、失败也有代价；体力条上的「💤 好好休息」花 2 体力换心情与身心力，身心力攒够会涨每周精力上限。</li>
      <li><b>学年画像与小升初分流 🌱</b>每学年末出一份五项素养画像，六年级末按学业、技艺、协作 / 财商 / 身心的真实积累分流到重点班、特长班、综合实验班或普通班，并写进毕业去向。</li>
      <li><b>两难与伏笔 ⚖️🔖</b>每周会出现一件「只能选一样」的两难（两边都有好处和代价，拖到周末不选会两头落空）。有些选择还会埋下伏笔：过三到五周，它会在周初以一件回响事件回来，不耗体力，并有新的选择与后果——当初的选法真的会在后来生效。</li>
      <li><b>点击看说明</b>带虚线下划线或小 ⓘ 的属性、性格、天赋、家庭、物品、朋友、生日，点一下会弹出完整说明。</li>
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
    case 'dilemma-choose': onDilemmaChoose(Number(el.dataset.idx)); break;
    case 'open-study': openStudyPanel(); break;
    case 'pick-study-sub': if (pending && pending.kind === 'chooser-study') { pending.sub = el.dataset.sub; setModal(renderStudyPanel(), { friend: true }); } break;
    case 'study-choose': onStudyChoose(el.dataset.mode, pending && pending.sub); break;
    case 'open-skill': openSkillPanel(); break;
    case 'pick-skill': pickSkill(el.dataset.id); break;
    case 'skill-choose': onSkillChoose(el.dataset.mode); break;
    case 'open-finance': openFinancePanel(); break;
    case 'finance-action': onFinanceAction(el.dataset.kind, el.dataset.arg); break;
    case 'open-lead': openLeadChooser(); break;
    case 'lead-choose': onLeadChoose(Number(el.dataset.idx)); break;
    case 'do-rest': onRest(); break;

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
    case 'show-info': openInfo(el.dataset.info); break;
    case 'friend-gift': openGiftModal('friend', el.dataset.id); break;
    case 'family-gift': openGiftModal('family'); break;
    case 'give-gift': onGiveGift(el.dataset.id); break;
    case 'gift-done': closeResultModal(); break;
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
  PARENT_STYLES, ITEMS, HOBBIES, WISH_TEMPLATES, ALLOWANCE_BY_ECONOMY, INDUSTRIES, ensureSystems,
  // 生活系统 2.1
  GIFTS, BIRTHDAY_INFO, SUDDEN_EVENTS, CHAIN_LABELS,
  rollBirthday, birthdayText, isBirthdayWeek, giftById,
  familyBirthdayThisWeek, friendBirthdayThisWeek, isPlayerBirthdayWeek,
  giftBlockReason, giveGift, bondFactors, suddenPool, suddenChance, suddenBond,
  pickFriendForSudden, pickSudden, chainStepEvent, maybeTriggerWeekStart, openSuddenModal,
  buildInfoTopic, openInfo, openGiftModal, onGiveGift,
  // 伏笔与每周两难（v13）
  FORESHADOW_META, ECHO_EVENTS, DILEMMA_TEMPLATES, DILEMMA_INFO,
  absTurn, foreshadowMeta, echoEventFor, plantForeshadow, echoDue, openEchoModal,
  pickDilemma, newDilemma, settleDilemmaTimeout, onDilemmaChoose,
  dilemmaCardHtml, foreshadowBarHtml, renderGame,
  // 成长素养（v14）
  GROWTH_KEYS, GROWTH_META, GROWTH_TIERS, SUBJECTS, STUDY_MODES, SKILL_LEVELS, SKILL_BOTTLENECKS,
  SKILL_SHOWCASE_WEEK, SKILL_MODES, FINANCE_GOALS, FINANCE_JOBS, FINANCE_DEALS, GRADE_TRACKS,
  LEAD_PROJECTS, growthValue, growthTier, growthLevel, growthProfile, subjectAvg, subjectById,
  subjectCap, weakestSubject, gainSubject, refreshWrongBook, skillLevel, currentSkill, computeMaxStamina,
  studyModeBlocked, openStudyPanel, onStudyChoose, skillModeBlocked, openSkillPanel, pickSkill,
  onSkillChoose, financeGoal, generateFinanceDeal, currentFinanceDeal, openFinancePanel,
  onFinanceAction, openLeadChooser, onLeadChoose, onRest, settleGrowthWeek, pickGradTrack,
  renderStudyPanel, renderSkillPanel, renderFinancePanel, renderLeadChooser, growthStripHtml, financeStripHtml
};
