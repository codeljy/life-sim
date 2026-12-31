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
  const dismissable = ['chooser-friend', 'chooser-place', 'timeline', 'confirm'].includes(pending.kind);
  if (dismissable) {
    pending = null;
    closeModal();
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

/* 尚未解锁的属性（晶体智力：工作后开启） */
function lockedStatRow(k) {
  const m = STAT_META[k];
  const at = STAGE_NAMES[CRYSTAL_UNLOCK_STAGE] || '工作';
  return `<div class="stat-row locked" style="--c:${m.color};--csoft:${m.soft}" title="${m.note || ''}">
    <div class="stat-row-head"><span><i class="stat-ico">${m.icon}</i>${m.label}</span><small class="lock-tag">🔒 ${at}后解锁</small></div>
    <div class="bar stat-bar"><i style="width:0%"></i></div>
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
  const statRows = CORE_KEYS.map(k => coreStatRow(k, b.stats[k], statCapFor(b.finalCaps, k, 1), b.finalCaps[k])).join('') + lockedStatRow('crystal');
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
          <p class="cap-hint">🌱 每条属性的上限不一样：智力 / 体质 / 魅力 的最终上限出生就定下了（上限越高，天赋越好），小学先解锁到 ${STAGE_CAPS[0]} 与天赋上限中较低的那个；情商 / 毅力没有天赋之说，每阶段上限人人相同，起跑线看家庭和性格。升入初中、高中、大学后上限逐级解锁（${STAGE_CAPS.slice(0, 4).join(' → ')} → ${STAGE_CAPS[4]}）；整条尺子到 ${MAX_STAT}，100 已是很优秀的成年人。</p>
          <p class="talent-cap-line">🧬 天赋最终上限：${talentCaps}<br><small>体质、魅力不保持运动 / 社交会回落（有兜底值）；智力约 20 岁出头见顶后缓慢回落；晶体智力 💎 工作后解锁，中年仍在增长。</small></p>
          <div class="self-state-row">
            <span>😊 初始心情 <b>${Math.round(b.stats.mood)}</b></span>
            <span>😮‍💨 初始压力 <b>${Math.round(b.stats.stress)}</b></span>
            <span>⚡ 每周体力 <b>${maxStamina}</b></span>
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
      <div class="friend-mini-top"><b>${f.name}</b><span>${a.icon} ${a.name}</span></div>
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

function renderGame() {
  if (!state) return;
  const s = state;
  const fam = s.family;
  const p = s.personality;
  const tal = s.talent;
  const qui = s.quirk;
  const coreRows = CORE_KEYS.map(k => coreStatRow(k, s.stats[k])).join('')
    + (statCap('crystal', s.grade) > 0 ? coreStatRow('crystal', s.stats.crystal) : lockedStatRow('crystal'));
  const friendsHtml = s.friends.map(friendMiniHtml).join('');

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
    { action: 'act-place', cls: 'action-place', icon: '🗺️', costLabel: '⚡ 2 起', minCost: 2, title: '场所', desc: '公园、球场、图书馆、小卖部、游戏厅……不同的地方，不同的奇遇。', gain: '体质 / 智力 / 心情', cta: '出门逛逛 →' }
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
        </section>

        <section class="panel-block">
          <div class="panel-title"><h3>我的小家</h3><span class="mini-pill">亲密度 ${s.familyRel}</span></div>
          <p class="home-note">${fam.homeNote}</p>
          <p class="home-meta">家庭氛围 ${fam.harmony} · 父母期望 ${fam.expectation} · 经济${ECONOMY_LABELS[fam.economy]}</p>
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
      <button class="btn btn-primary btn-sm" data-action="pick-friend" data-id="${f.id}" data-autofocus>找 TA 玩 <span class="btn-arrow">→</span></button>
    </div>`;
  }).join('');

  return `<div class="modal-topline">
      <span class="ev-type" style="--ec:#df6a4c;--esoft:#fbe7df">🤝 朋友行动</span>
      <span class="cost-chip">⚡ 消耗 ${ACTION_META.friend.cost} 体力</span>
    </div>
    <h2 class="pick-title" id="modal-title">今天去找谁玩？</h2>
    <p class="modal-sub">每个人都有自己的性格。越合拍、越熟，越容易玩到一块儿；性格不合或关系一般时，更容易闹别扭。选谁，由你决定。</p>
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
    ? `<div class="cap-unlock-note">🌱 小学阶段上限：情商 / 毅力 ${STAGE_CAPS[0]}；智力 / 体质 / 魅力 取「天赋最终上限」与 ${STAGE_CAPS[0]} 中较低的那个。升入初中解锁到 ${STAGE_CAPS[1]}，高中 ${STAGE_CAPS[2]}、大学 ${STAGE_CAPS[3]}，工作后 ${STAGE_CAPS[4]} 并开启晶体智力 💎。尺子一共长 ${MAX_STAT}——100 已是很优秀的成年人；保持运动、多出门，体质和魅力才不会悄悄回落。</div>`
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

    <p class="grad-note">人生模拟器 · 第一章「小学时代」完 · 感谢游玩这个 Demo<br>下一站初中：阶段解锁到 ${STAGE_CAPS[1]}（${STAGE_CAPS.slice(0, 4).join(' → ')} → ${STAGE_CAPS[4]}，满格 ${MAX_STAT}）——但天赋型属性最终只能长到各自的天赋上限<br>工作后还会开启第六项「晶体智力」：中年仍在增长，晚年才回落；流体智力约 20 岁出头见顶。职高 / 普高、大学、研究生、博士…… 我们下一章见。</p>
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
    <h2 class="modal-title" id="modal-title">第一次来？三句话说清</h2>
    <ul class="help-list">
      <li><b>每周 10 点体力</b>做行动（学习 3 · 朋友 2 · 家人 2 · 场所 2–3），用完就结束本周；每 10 周期末考。</li>
      <li><b>五维不是必涨</b>选项旁的「30%」是这次 +1 的概率；离上限越近越低，到上限要等升学解锁。</li>
      <li><b>身体和状态要顾</b>体质差学习打折、连学易病倒；一年运动、社交太少，体质 / 魅力会掉。</li>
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
      <li><b>回合</b>一周一回合，每周 10 点体力：学习 3 · 朋友 2 · 家人 2 · 场所 2–3，用完就结束本周。每学年 10 周，第 10 周末期末考；六年读完毕业。</li>
      <li><b>属性</b>智力 / 体质 / 情商 / 魅力 / 毅力 五个维度 + 学业。智力、体质、魅力上限看天赋，情商、毅力人人相同；升学解锁上限（85 → 105 → 125 → 145 → 160 → 200）。</li>
      <li><b>概率成长</b>选项旁的「智力 30%」是这次该属性 +1 的概率，不是必涨：小学阶段原始点数约折算 30%，离上限越近概率越低，到上限显示「已满」。</li>
      <li><b>看发挥 🎲</b>按对应属性算成功率，成了收益高、砸了有代价；成功率已标在选项上。</li>
      <li><b>状态与身体</b>心情好、压力低，学习和考试更稳；体质差学习效率打折，一周连学 3 次以上可能病倒；一年运动少于 3 次掉体质、社交少于 3 次掉魅力（有兜底值）。</li>
      <li><b>取舍与风险</b>每个选项都有得有失；朋友 / 家人 / 场所可能触发纯负面事件，越不合拍越容易。</li>
      <li><b>存档</b>自动保存；顶栏「📖 成长记录」可回看；页面底部的版本号变了，就说明更新了。</li>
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
    case 'end-week': onEndWeek(); break;

    case 'pick-friend': pickFriend(el.dataset.id); break;
    case 'pick-place': pickPlace(el.dataset.id); break;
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
  CORE_KEYS, STAT_KEYS, TALENT_STATS, CRYSTAL_UNLOCK_STAGE, FINAL_CAP_DYNAMIC, examParts,
  buildReaction, buildGraduation, saveGame, loadSave, clearSave,
  statGainChance, openHelp, maybeShowOnboarding
};
