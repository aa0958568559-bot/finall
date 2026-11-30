// 中央地科順起來：主程式（畫面、路由、互動）
import * as store from './store.js';
import { COURSES, PROGRAMS, TYPE_LABEL, INTERESTS, DAY_LABEL, EVENT_TYPES, courseById, programById } from './data.js';
import {
  conflictsFor, equivalentHits, programsOf, sumCredits, graduationProgress, programProgress,
  semesterNow, semesterLabel, nextSemester, courseTime, slotText, ratingAvg, toMin, buildIcs
} from './logic.js';

// ---------- 狀態 ----------
const S = {
  user: null,
  profile: null,
  events: [],
  ob: null,                                  // 新手設定暫存
  filter: { type: 'all', mine: false, q: '' } // 選課助手篩選
};

const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2600);
}

async function save(patch) {
  S.profile = { ...S.profile, ...patch };
  try { await store.saveProfile(patch); }
  catch (e) { console.error(e); toast('儲存失敗，請檢查網路後再試一次'); }
}

// ---------- 圖示 ----------
const ICON = {
  home: '<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
  select: '<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M4 17a3 3 0 0 1 3-3h11"/>',
  ai: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/>',
  timetable: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  exams: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  progress: '<path d="M4 20V11M10 20V5M16 20v-6M2 20h20"/>',
  ranking: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/>',
  me: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'
};
const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

const NAV = [
  { key: 'home', label: '首頁' },
  { key: 'select', label: '選課助手' },
  { key: 'ai', label: 'AI 選課', soon: true },
  { key: 'timetable', label: '我的課表' },
  { key: 'exams', label: '考古題庫', soon: true },
  { key: 'progress', label: '學分進度' },
  { key: 'ranking', label: '貢獻排行榜', soon: true },
  { key: 'me', label: '我的' }
];
const BOTTOM = ['home', 'select', 'timetable', 'exams', 'me'];

// ---------- 路由 ----------
const route = () => (location.hash.replace(/^#\/?/, '') || 'home').split('?')[0];
window.addEventListener('hashchange', render);

function render() {
  if (!S.user) return renderLogin();
  if (!S.profile || !S.profile.onboarded) return renderOnboard();
  const r = NAV.some(n => n.key === route()) ? route() : 'home';
  const views = { home: viewHome, select: viewSelect, ai: viewAi, timetable: viewTimetable, exams: viewExams, progress: viewProgress, ranking: viewRanking, me: viewMe };
  app.innerHTML = shell(r, views[r]());
  window.scrollTo(0, 0);
}

function shell(active, content) {
  const p = S.profile;
  const now = semesterNow();
  const pill = p.mode === 'semester'
    ? `<span class="status-pill semester">${esc(p.semester || semesterLabel(now))} 學期中</span>`
    : `<span class="status-pill">${esc(semesterLabel(nextSemester(now)))} 選課中</span>`;
  const initial = (S.user.name || '同').slice(0, 1);
  return `
  <div class="shell">
    <aside class="sidebar">
      <div class="brand"><div class="brand-logo"><span></span><span></span><span></span><span></span></div>中央地科順起來</div>
      ${NAV.map(n => `<a class="nav-item ${n.key === active ? 'active' : ''}" href="#/${n.key}">${icon(n.key)}${n.label}${n.soon ? '<span class="soon">12/11</span>' : ''}</a>`).join('')}
      <div class="sidebar-foot">初版 v0.1・示範課程資料</div>
    </aside>
    <main class="main">
      <div class="topbar">
        <form class="search" data-form="search"><input name="q" placeholder="搜尋課程或考古題" value="${esc(S.filter.q)}" aria-label="搜尋課程"></form>
        ${pill}
        <div class="avatar" title="${esc(S.user.name)}">${S.user.photo ? `<img src="${esc(S.user.photo)}" alt="">` : esc(initial)}</div>
      </div>
      ${store.isDemo ? '<div class="demo-banner">目前是示範模式：資料只存在這台電腦的瀏覽器。設定 Firebase 後即可用 Google 帳號登入並同步到雲端。</div>' : ''}
      ${content}
    </main>
    <nav class="bottom-nav">
      ${BOTTOM.map(k => { const n = NAV.find(x => x.key === k); return `<a class="${k === active ? 'active' : ''}" href="#/${k}">${icon(k)}${n.label.replace('選課助手', '選課').replace('我的課表', '課表').replace('考古題庫', '考古')}</a>`; }).join('')}
    </nav>
    <button class="fab" data-action="report">回報問題</button>
  </div>`;
}

// ---------- 登入頁 ----------
function renderLogin() {
  app.innerHTML = `
  <div class="login">
    <div class="login-art">
      <div class="quote">選課不迷路，考前不慌張。<br><span class="muted small" style="font-weight:400">把學長姐的經驗，留給下一屆。</span></div>
      <svg class="strata" viewBox="0 0 600 300" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 60 C150 20 300 90 600 40 V300 H0z" fill="#F7C9A1"/>
        <path d="M0 120 C180 80 360 150 600 100 V300 H0z" fill="#D9B97E"/>
        <path d="M0 180 C200 140 380 210 600 160 V300 H0z" fill="#B07A4F"/>
        <path d="M0 240 C220 200 400 260 600 220 V300 H0z" fill="#8FA89B"/>
      </svg>
    </div>
    <div class="login-side">
      <div class="login-card">
        <div class="brand-logo" style="width:56px;height:56px;margin:0 auto;border-radius:14px"><span></span><span></span><span></span><span></span></div>
        <h1>中央地科順起來</h1>
        <p class="muted">選課、修課、考古題，一個地方就夠了</p>
        <button class="google-btn" data-action="login">
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z"/></svg>
          ${store.isDemo ? '以示範模式進入' : '使用 Google 帳號登入'}
        </button>
        <p class="muted small" style="margin-top:12px">專為中央大學地球科學學系學生設計</p>
        ${store.isDemo ? '<p class="small" style="color:#8A6413">尚未設定 Firebase，資料只會存在這台電腦。</p>' : ''}
        <div class="features"><span>學分對照</span><span>AI 選課</span><span>考古題庫</span></div>
      </div>
    </div>
  </div>`;
}

// ---------- 新手設定 ----------
function renderOnboard() {
  if (!S.ob) {
    const now = semesterNow();
    S.ob = { step: 1, entryYear: now.year - 1, grade: 2, programs: [], interests: [], completed: [] };
  }
  const o = S.ob;
  const now = semesterNow();
  const years = [0, 1, 2, 3, 4, 5].map(i => now.year - i);
  const stepName = ['基本資料', '目標學程', '已修課程'];
  let body = '';
  if (o.step === 1) {
    body = `
      <h2>先認識一下你</h2>
      <p class="muted small">入學年度決定要套用哪一年的畢業規定。</p>
      <div class="row" style="margin-top:16px">
        <div class="field"><label for="ob-year">入學學年度</label>
          <select id="ob-year" class="input" data-ob="entryYear">${years.map(y => `<option value="${y}" ${y === o.entryYear ? 'selected' : ''}>${y} 學年度入學</option>`).join('')}</select></div>
        <div class="field"><label for="ob-grade">目前年級</label>
          <select id="ob-grade" class="input" data-ob="grade">${[1, 2, 3, 4].map(g => `<option value="${g}" ${g === o.grade ? 'selected' : ''}>大${'一二三四'[g - 1]}</option>`).join('')}</select></div>
      </div>
      <h3 style="margin-top:20px">你對哪些領域有興趣？</h3>
      <div class="chips" style="margin-top:10px">${INTERESTS.map(t => `<button class="chip ${o.interests.includes(t) ? 'on' : ''}" data-action="ob-interest" data-v="${t}">${t}</button>`).join('')}</div>`;
  } else if (o.step === 2) {
    body = `
      <h2>你想修哪些學程或領域專長？</h2>
      <p class="muted small">可以複選，之後隨時能改。</p>
      <div class="option-grid" style="margin-top:16px">
        ${PROGRAMS.map(p => `<button class="option ${o.programs.includes(p.id) ? 'on' : ''}" data-action="ob-program" data-v="${p.id}"><b>${esc(p.name)}</b><span class="muted small">${p.kind}・需 ${p.need} 學分</span></button>`).join('')}
      </div>`;
  } else {
    body = `
      <h2>你已經修過哪些課？</h2>
      <p class="muted small">勾選已經修完並及格的課，系統才算得出你還差多少學分。</p>
      <div class="option-grid" style="margin-top:16px">
        ${COURSES.map(c => `<button class="option ${o.completed.includes(c.id) ? 'on' : ''}" data-action="ob-course" data-v="${c.id}"><b>${esc(c.name)}</b><span class="muted small">${TYPE_LABEL[c.type]}・${c.credits} 學分</span></button>`).join('')}
      </div>`;
  }
  app.innerHTML = `
  <div class="onboard"><div class="onboard-card">
    <h1>嗨，歡迎加入！</h1>
    <p class="muted">花 30 秒設定一下吧</p>
    ${o.step > 1 ? `<p class="small" style="color:#4F7A3C;margin:8px 0 0">${o.entryYear} 學年入學・大${'一二三四'[o.grade - 1]}，將套用 ${o.entryYear} 學年度畢業規定</p>` : ''}
    <div class="steps">${stepName.map((n, i) => `<div class="step ${i + 1 === o.step ? 'on' : i + 1 < o.step ? 'done' : ''}">${i + 1 < o.step ? '✓' : '①②③'[i]} ${n}</div>`).join('')}</div>
    ${body}
    <div class="onboard-foot">
      ${o.step > 1 ? '<button class="btn ghost" data-action="ob-prev">上一步</button>' : '<span></span>'}
      <button class="btn" data-action="ob-next">${o.step < 3 ? '下一步' : '完成設定'}</button>
    </div>
  </div></div>`;
}

// ---------- 共用片段 ----------
function progressBar(done, doing, need, big) {
  const a = Math.min(100, (done / need) * 100);
  const b = Math.min(100 - a, (doing / need) * 100);
  return `<div class="progress ${big ? 'big' : ''}" role="img" aria-label="已修 ${done}、修課中 ${doing}、共需 ${need} 學分"><div class="done" style="width:${a}%"></div><div class="doing" style="width:${b}%"></div></div>`;
}

function timetable(planIds, unavailable, hourH = 36) {
  const startH = 8, endH = 21;
  const H = hourH;
  const colors = {};
  planIds.forEach((id, i) => { colors[id] = i % 5; });
  const hours = [];
  for (let h = startH; h <= endH; h++) hours.push(h);
  const top = t => ((toMin(t) - startH * 60) / 60) * H;
  const cols = [1, 2, 3, 4, 5].map(d => {
    const blocks = [];
    planIds.map(courseById).filter(Boolean).forEach(c => c.slots.filter(s => s.day === d).forEach(s => {
      blocks.push(`<div class="tt-block c${colors[c.id]}" style="top:${top(s.start)}px;height:${top(s.end) - top(s.start) - 2}px"><b>${esc(c.name)}</b>${s.start}-${s.end}</div>`);
    }));
    unavailable.filter(u => u.day === d).forEach(u => {
      blocks.push(`<div class="tt-block blocked" style="top:${top(u.start)}px;height:${Math.max(16, top(u.end) - top(u.start) - 2)}px"><b>${esc(u.label || '不可上課')}</b>不可上課</div>`);
    });
    return `<div class="tt-col" style="--h:${H}px;height:${(endH - startH) * H}px">${blocks.join('')}</div>`;
  });
  return `<div class="tt">
    <div></div>${[1, 2, 3, 4, 5].map(d => `<div class="tt-head">${DAY_LABEL[d]}</div>`).join('')}
    <div class="tt-hours" style="height:${(endH - startH) * H}px">${hours.map(h => `<div style="top:${(h - startH) * H}px">${h}:00</div>`).join('')}</div>
    ${cols.join('')}
  </div>`;
}

const daysUntil = dateStr => {
  const [Y, M, D] = dateStr.split('-').map(Number);
  const t = new Date(); t.setHours(0, 0, 0, 0);
  return Math.round((new Date(Y, M - 1, D) - t) / 864e5);
};
const whenText = n => (n === 0 ? '今天' : n === 1 ? '明天' : n === 2 ? '後天' : n < 0 ? `${-n} 天前` : `${n} 天後`);

// ---------- 首頁 ----------
function viewHome() {
  const p = S.profile;
  const g = graduationProgress(p);
  const hour = new Date().getHours();
  const hi = hour < 11 ? '早安' : hour < 18 ? '午安' : '晚安';
  const progCards = (p.programs || []).map(programById).filter(Boolean).slice(0, 3).map(pr => {
    const pp = programProgress(pr, p);
    const left = Math.max(0, pr.need - pp.done - pp.doing);
    return `<div style="margin-top:12px"><div class="row" style="justify-content:space-between"><span class="small">${esc(pr.name)}</span><span class="small muted">${pp.done + pp.doing} / ${pr.need}</span></div>${progressBar(pp.done, pp.doing, pr.need)}${left ? `<div class="small muted">還差 ${left} 學分就達標囉</div>` : '<div class="small" style="color:#4F7A3C">已達標，記得申請認證</div>'}</div>`;
  }).join('');
  const progressCard = `
    <div class="card">
      <div class="card-head"><h2>我的學分進度</h2><a class="btn ghost small" href="#/progress">看全部</a></div>
      <div class="row" style="justify-content:space-between"><span>畢業學分</span><b>${g.total.done + g.total.doing} / ${g.total.need}</b></div>
      ${progressBar(g.total.done, g.total.doing, g.total.need, true)}
      <div class="legend"><span><i style="background:var(--green)"></i>已修 ${g.total.done}</span><span><i style="background:#C6DBB9"></i>修課中 ${g.total.doing}</span></div>
      ${progCards || '<p class="muted small">還沒選擇目標學程，可以到「我的」設定。</p>'}
    </div>`;

  if (p.mode !== 'semester') {
    const planCredits = sumCredits(p.plan || []);
    const next = semesterLabel(nextSemester(semesterNow()));
    return `
      <div class="page-head"><div><div class="hello">${hi}，${esc(S.user.name)}！</div><p class="muted">${next} 學期的選課開始了，一起把課排好吧</p></div></div>
      <div class="grid grid-2">
        <div class="card hero">
          <h2>選課助手</h2>
          <p>目前已排 <b>${(p.plan || []).length}</b> 門課、<b>${planCredits}</b> 學分。系統會幫你檢查衝堂、可互相抵用的課，以及每門課能同時滿足幾個學程。</p>
          <div class="row" style="margin-top:12px"><a class="btn" href="#/select">開始選課</a><a class="btn secondary" href="#/timetable">看預覽課表</a></div>
        </div>
        ${progressCard}
      </div>`;
  }

  const today = new Date().getDay();
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const todayClasses = [];
  (p.plan || []).map(courseById).filter(Boolean).forEach(c => c.slots.filter(s => s.day === today).forEach(s => todayClasses.push({ c, s })));
  todayClasses.sort((a, b) => toMin(a.s.start) - toMin(b.s.start));
  const upcoming = S.events.map(e => ({ ...e, n: daysUntil(e.date) })).filter(e => e.n >= 0 && e.n <= 7).sort((a, b) => a.n - b.n || (a.time || '').localeCompare(b.time || ''));
  const nextExam = upcoming.find(e => ['小考', '期中考', '期末考'].includes(e.type));

  return `
    <div class="page-head"><div><div class="hello">${hi}，${esc(S.user.name)}！${todayClasses.length ? `今天有 ${todayClasses.length} 堂課` : '今天沒有課'}</div><p class="muted">${esc(p.semester)} 學期中・加油，你一定可以順順的</p></div></div>
    <div class="grid grid-2">
      <div class="card">
        <div class="card-head"><h2>今天的課</h2><a class="btn ghost small" href="#/timetable">完整課表</a></div>
        ${todayClasses.length ? `<ul class="timeline">${todayClasses.map(({ c, s }) => `<li class="${nowMin >= toMin(s.start) && nowMin < toMin(s.end) ? 'now' : ''}"><span class="time">${s.start}</span><span><b>${esc(c.name)}</b><br><span class="small muted">${esc(c.teacher)}・到 ${s.end}</span></span></li>`).join('')}</ul>` : '<div class="empty">今天沒課，好好休息一下吧</div>'}
      </div>
      <div class="card">
        <div class="card-head"><h2>未來 7 天</h2><a class="btn ghost small" href="#/timetable">新增考試或作業</a></div>
        ${upcoming.length ? `<ul class="list">${upcoming.slice(0, 5).map(e => { const c = courseById(e.courseId); return `<li class="list-item"><div class="grow"><b>${whenText(e.n)}・${esc(c ? c.name : '')}${esc(e.type)}</b><div class="small muted">${esc(e.date)} ${esc(e.time || '')}${e.title ? '・' + esc(e.title) : ''}</div></div>${e.n <= 1 ? '<span class="tag amber">快到囉</span>' : ''}${e.remind ? '<span class="tag green" title="已開啟提醒">提醒</span>' : ''}</li>`; }).join('')}</ul>` : '<div class="empty">未來 7 天沒有考試或作業，可以到課表頁新增</div>'}
      </div>
      ${progressCard}
      <div class="card hero">
        <h2>考前衝刺</h2>
        ${nextExam ? `<p><b>${esc(courseById(nextExam.courseId)?.name || '')}${esc(nextExam.type)}</b>${nextExam.n === 0 ? '就是今天，加油！' : `還有 ${nextExam.n} 天`}</p>` : '<p>最近 7 天沒有考試，可以先翻翻考古題，平常就打好底。</p>'}
        <div class="row"><a class="btn" href="#/exams">開始臨時抱佛腳</a><a class="btn ghost" href="#/exams">看歷年考古題</a></div>
        <p class="small muted" style="margin-top:8px">考古題庫與 AI 抱佛腳將在 12/11 版本開放。</p>
      </div>
    </div>`;
}

// ---------- 選課助手 ----------
function viewSelect() {
  const p = S.profile;
  const plan = p.plan || [];
  const completed = p.completed || [];
  const unavailable = p.unavailable || [];
  const f = S.filter;
  const q = f.q.trim();
  const myProgramCourses = new Set((p.programs || []).flatMap(id => programById(id)?.courses || []));
  const list = COURSES.filter(c =>
    (f.type === 'all' || c.type === f.type) &&
    (!f.mine || myProgramCourses.has(c.id)) &&
    (!q || c.name.includes(q) || c.teacher.includes(q)));

  const cards = list.map(c => {
    const inPlan = plan.includes(c.id);
    const done = completed.includes(c.id);
    const progs = programsOf(c.id);
    const mine = progs.filter(pr => (p.programs || []).includes(pr.id));
    const cf = conflictsFor(c, plan, unavailable);
    const eqDone = equivalentHits(c, completed);
    const eqPlan = equivalentHits(c, plan.filter(id => id !== c.id));
    const warns = [];
    if (!inPlan && cf.courses.length) warns.push(`與 ${cf.courses.map(x => x.name).join('、')} 衝堂`);
    if (cf.blocked.length) warns.push(`撞到不能上課的時段：${cf.blocked.map(b => b.label || slotText(b)).join('、')}`);
    if (eqDone.length) warns.push(`已修過可互相抵用的 ${eqDone.map(x => x.name).join('、')}，這門可能無法採計`);
    if (eqPlan.length) warns.push(`與已排的 ${eqPlan.map(x => x.name).join('、')} 可互相抵用，只能採計一門`);
    const eqText = (c.equivalents || []).map(courseById).filter(Boolean).map(x => x.name).join('、');
    return `
      <div class="course ${inPlan ? 'in-plan' : ''} ${done ? 'done' : ''}">
        <div class="grow">
          <h3 data-action="detail" data-id="${c.id}">${esc(c.name)}</h3>
          <div class="meta">${c.credits} 學分・${TYPE_LABEL[c.type]}・${esc(c.teacher)}・${courseTime(c)}・★ ${ratingAvg(c.rating)}</div>
          <div class="tags">
            ${progs.length ? `<span class="tag green">可同時滿足 ${progs.length} 個學程</span>` : ''}
            ${mine.map((pr, i) => `<span class="tag p${i % 3}">${esc(pr.name)}</span>`).join('')}
            ${eqText ? `<span class="tag">可與 ${esc(eqText)} 互相抵用</span>` : ''}
            <span class="tag">建議 ${esc(c.grade)}</span>
          </div>
          ${warns.map(w => `<div class="warn">⚠ ${esc(w)}</div>`).join('')}
        </div>
        ${done ? '<span class="tag green">已修過</span>' : `<button class="btn small ${inPlan ? 'secondary' : ''}" data-action="toggle-plan" data-id="${c.id}">${inPlan ? '移出課表' : '加入課表'}</button>`}
      </div>`;
  }).join('');

  const confirmed = p.mode === 'semester';
  return `
    <div class="page-head"><div><h1>選課助手</h1><p class="muted">點課名可以看詳細資訊。課程資料目前是示範資料，正式版會換成系上公告。</p></div></div>
    <div class="split">
      <div>
        <div class="chips" style="margin-bottom:16px">
          ${[['all', '全部'], ['required', '必修'], ['elective', '選修'], ['general', '通識']].map(([k, l]) => `<button class="chip ${f.type === k ? 'on' : ''}" data-action="filter-type" data-v="${k}">${l}</button>`).join('')}
          <button class="chip ${f.mine ? 'on' : ''}" data-action="filter-mine">只看我的學程</button>
          ${q ? `<button class="chip on" data-action="clear-q">搜尋：${esc(q)} ✕</button>` : ''}
        </div>
        ${cards || '<div class="card empty">找不到符合的課程</div>'}
      </div>
      <div class="grid">
        <div class="card">
          <div class="card-head"><h2>預覽課表</h2><span class="muted small">${plan.length} 門・${sumCredits(plan)} 學分</span></div>
          ${timetable(plan, unavailable, 28)}
          <div style="margin-top:16px">
            ${confirmed
              ? `<p class="small" style="color:#4F7A3C">已確定 ${esc(p.semester)} 學期課程。加退選時可以回到選課模式調整。</p><button class="btn secondary block" data-action="back-to-select">回到選課模式（加退選）</button>`
              : `<button class="btn block" data-action="confirm-plan">確定本學期課程</button>`}
            <a class="btn ghost block" href="#/ai" style="margin-top:6px">請 AI 幫我排（12/11 開放）</a>
          </div>
        </div>
        <div class="card">
          <h2>不能上課的時段</h2>
          <p class="small muted" style="margin-top:-6px">社團、球隊、打工……排課時會自動避開。</p>
          ${unavailable.length ? `<ul class="list" style="margin-bottom:12px">${unavailable.map((u, i) => `<li class="list-item"><div class="grow"><b>${esc(u.label || '不可上課')}</b><div class="small muted">${slotText(u)}</div></div><button class="btn ghost small" data-action="del-unavail" data-i="${i}">刪除</button></li>`).join('')}</ul>` : ''}
          <form data-form="unavail">
            <div class="row">
              <div class="field"><label for="u-day">星期</label><select id="u-day" name="day" class="input">${[1, 2, 3, 4, 5].map(d => `<option value="${d}">${DAY_LABEL[d]}</option>`).join('')}</select></div>
              <div class="field"><label for="u-start">開始</label><input id="u-start" name="start" type="time" class="input" value="18:00" required></div>
              <div class="field"><label for="u-end">結束</label><input id="u-end" name="end" type="time" class="input" value="21:00" required></div>
            </div>
            <div class="row" style="margin-top:10px">
              <div class="field"><label for="u-label">名稱</label><input id="u-label" name="label" class="input" placeholder="例如：球隊練習" maxlength="20"></div>
              <button class="btn secondary" style="align-self:flex-end">新增</button>
            </div>
          </form>
        </div>
      </div>
    </div>`;
}

function courseDetail(id) {
  const c = courseById(id);
  if (!c) return;
  const progs = programsOf(c.id);
  const eq = (c.equivalents || []).map(courseById).filter(Boolean).map(x => x.name).join('、') || '無';
  const r = c.rating;
  openModal(`
    <div class="modal-head"><h2>${esc(c.name)}</h2><button class="btn ghost small" data-action="close-modal">關閉</button></div>
    <p class="muted" style="margin-top:-8px">${c.credits} 學分・${TYPE_LABEL[c.type]}・${esc(c.teacher)}・${courseTime(c)}</p>
    <div class="tags row">${progs.map((pr, i) => `<span class="tag p${i % 3}">${esc(pr.name)}</span>`).join('') || '<span class="tag">不屬於任何學程</span>'}</div>
    <h3 style="margin-top:16px">學長姐怎麼說</h3>
    <div class="stars">
      <div class="star-row"><span>難易度</span><span>${r.difficulty}</span></div>
      <div class="star-row"><span>收穫度</span><span>${r.gain}</span></div>
      <div class="star-row"><span>給分甜度</span><span>${r.sweet}</span></div>
      <div class="star-row"><span>作業負擔</span><span>${r.load}</span></div>
    </div>
    <h3>修課建議</h3>
    <ul class="small" style="padding-left:20px;margin:8px 0">
      <li>建議年級：${esc(c.grade)}</li>
      <li>先備能力：${esc(c.prereq)}</li>
      <li>可互相抵用：${esc(eq)}</li>
    </ul>
    <p class="small muted">文字評價、考古題與 AI 年度變化提醒將在 12/11 版本開放。目前星級為示範數字。</p>
    <div class="row" style="margin-top:12px">
      ${(S.profile.completed || []).includes(c.id) ? '<span class="tag green">你已修過</span>' : `<button class="btn" data-action="toggle-plan" data-id="${c.id}" data-close="1">${(S.profile.plan || []).includes(c.id) ? '移出課表' : '加入課表'}</button>`}
    </div>`);
}

// ---------- 我的課表 ----------
function viewTimetable() {
  const p = S.profile;
  const plan = p.plan || [];
  const events = [...S.events].sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''));
  const planCourses = plan.map(courseById).filter(Boolean);
  const todayStr = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  return `
    <div class="page-head">
      <div><h1>我的課表</h1><p class="muted">${p.mode === 'semester' ? `${esc(p.semester)} 學期中` : '選課模式：這是預覽課表，確定課程後就會進入學期中模式'}</p></div>
      <div class="row">
        <button class="btn secondary" data-action="export-ics">匯出到手機行事曆</button>
        ${p.mode === 'semester' ? '<button class="btn ghost" data-action="back-to-select">回到選課模式</button>' : '<a class="btn" href="#/select">去選課</a>'}
      </div>
    </div>
    <div class="split">
      <div class="card">${plan.length || (p.unavailable || []).length ? timetable(plan, p.unavailable || [], 40) : '<div class="empty">還沒有排課，先到選課助手加入課程吧</div>'}</div>
      <div class="grid">
        <div class="card">
          <h2>新增考試或作業</h2>
          ${planCourses.length ? `
          <form data-form="event">
            <div class="row">
              <div class="field"><label for="e-course">課程</label><select id="e-course" name="courseId" class="input">${planCourses.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
              <div class="field"><label for="e-type">類型</label><select id="e-type" name="type" class="input">${EVENT_TYPES.map(t => `<option>${t}</option>`).join('')}</select></div>
            </div>
            <div class="row" style="margin-top:10px">
              <div class="field"><label for="e-date">日期</label><input id="e-date" name="date" type="date" class="input" value="${todayStr}" required></div>
              <div class="field"><label for="e-time">時間</label><input id="e-time" name="time" type="time" class="input" value="10:00"></div>
            </div>
            <div class="field" style="margin-top:10px"><label for="e-title">說明（選填）</label><input id="e-title" name="title" class="input" maxlength="40" placeholder="例如：範圍第 1～3 章"></div>
            <label class="row small" style="margin-bottom:12px"><input type="checkbox" name="remind" checked> 前一天提醒我（匯出到行事曆時生效）</label>
            <button class="btn block">新增</button>
          </form>` : '<p class="muted small">先排好課，才能為課程新增考試或作業。</p>'}
        </div>
        <div class="card">
          <h2>考試與作業</h2>
          ${events.length ? `<ul class="list">${events.map(e => { const c = courseById(e.courseId); const n = daysUntil(e.date); return `<li class="list-item"><div class="grow"><b>${esc(c ? c.name : '')}・${esc(e.type)}</b><div class="small muted">${esc(e.date)} ${esc(e.time || '')}・${whenText(n)}${e.title ? '・' + esc(e.title) : ''}</div></div>${n >= 0 && n <= 1 ? '<span class="tag amber">快到囉</span>' : ''}<button class="btn ghost small" data-action="del-event" data-id="${esc(e.id)}">刪除</button></li>`; }).join('')}</ul>` : '<div class="empty">還沒有考試或作業</div>'}
          <p class="small muted" style="margin-top:12px">「匯出到手機行事曆」會下載 .ics 檔，用 Google 日曆的「設定 → 匯入」或直接在手機開啟就能加入。LINE 提醒將在 12/11 版本開放。</p>
        </div>
      </div>
    </div>`;
}

// ---------- 學分進度 ----------
function viewProgress() {
  const p = S.profile;
  const g = graduationProgress(p);
  const names = { required: '系必修', elective: '系選修', general: '通識' };
  const progs = (p.programs || []).map(programById).filter(Boolean);
  return `
    <div class="page-head"><div><h1>我的學分進度</h1><p class="muted">套用 ${esc(p.entryYear)} 學年度入學畢業規定（示範數字）</p></div><a class="btn secondary" href="#/me">修改已修課程</a></div>
    <div class="card" style="margin-bottom:20px">
      <div class="row" style="justify-content:space-between"><h2>畢業學分</h2><b>${g.total.done + g.total.doing} / ${g.total.need}</b></div>
      ${progressBar(g.total.done, g.total.doing, g.total.need, true)}
      <div class="legend"><span><i style="background:var(--green)"></i>已修 ${g.total.done}</span><span><i style="background:#C6DBB9"></i>修課中 ${g.total.doing}</span><span>還差 ${Math.max(0, g.total.need - g.total.done - g.total.doing)}</span></div>
      <div class="grid grid-3" style="margin-top:16px">
        ${g.groups.map(x => `<div><div class="row" style="justify-content:space-between"><span class="small">${names[x.type]}</span><span class="small muted">${x.done + x.doing} / ${x.need}</span></div>${progressBar(x.done, x.doing, x.need)}</div>`).join('')}
      </div>
    </div>
    ${progs.length ? `<div class="grid grid-3">${progs.map(pr => {
      const pp = programProgress(pr, p);
      const pct = Math.min(100, (pp.done / pr.need) * 100);
      const pct2 = Math.min(100 - pct, (pp.doing / pr.need) * 100);
      const left = Math.max(0, pr.need - pp.done - pp.doing);
      return `<div class="card">
        <h3>${esc(pr.name)}</h3><p class="small muted" style="margin:2px 0 0">${pr.kind}</p>
        <div class="ring" style="--p:${pct};--q:${pct2}"><div><b>${pp.done + pp.doing}/${pr.need}</b><span class="small muted">學分</span></div></div>
        <p class="small" style="text-align:center;${left ? '' : 'color:#4F7A3C'}">${left ? `還差 ${left} 學分就達標囉` : '已達標，記得申請認證'}</p>
        <p class="small"><b>已修</b>：${pp.doneCourses.map(c => esc(c.name)).join('、') || '無'}</p>
        ${pp.doingCourses.length ? `<p class="small"><b>修課中</b>：${pp.doingCourses.map(c => esc(c.name)).join('、')}</p>` : ''}
        <p class="small"><b>建議下一門</b>：${pp.next.slice(0, 3).map(c => esc(c.name)).join('、') || '無'}</p>
        <a class="btn ghost small" href="#/select" data-action="filter-mine-go">看哪些課可以補</a>
      </div>`;
    }).join('')}</div>` : '<div class="card empty">還沒選擇目標學程，可以到「我的」設定</div>'}`;
}

// ---------- 我的 ----------
function viewMe() {
  const p = S.profile;
  const now = semesterNow();
  const years = [0, 1, 2, 3, 4, 5].map(i => now.year - i);
  return `
    <div class="page-head"><div><h1>我的</h1><p class="muted">${esc(S.user.email || '')}</p></div></div>
    <div class="grid grid-2">
      <div class="card">
        <h2>基本資料</h2>
        <form data-form="basic">
          <div class="row">
            <div class="field"><label for="m-year">入學學年度</label><select id="m-year" name="entryYear" class="input">${years.map(y => `<option value="${y}" ${y === Number(p.entryYear) ? 'selected' : ''}>${y} 學年度</option>`).join('')}</select></div>
            <div class="field"><label for="m-grade">年級</label><select id="m-grade" name="grade" class="input">${[1, 2, 3, 4].map(g => `<option value="${g}" ${g === Number(p.grade) ? 'selected' : ''}>大${'一二三四'[g - 1]}</option>`).join('')}</select></div>
          </div>
          <h3 style="margin-top:16px">興趣</h3>
          <div class="chips" style="margin:8px 0 16px">${INTERESTS.map(t => `<label class="chip ${(p.interests || []).includes(t) ? 'on' : ''}"><input type="checkbox" name="interests" value="${t}" ${(p.interests || []).includes(t) ? 'checked' : ''} hidden>${t}</label>`).join('')}</div>
          <h3>目標學程</h3>
          <div style="margin:8px 0 16px">${PROGRAMS.map(pr => `<label class="row small" style="margin-bottom:6px"><input type="checkbox" name="programs" value="${pr.id}" ${(p.programs || []).includes(pr.id) ? 'checked' : ''}> ${esc(pr.name)}（${pr.kind}・${pr.need} 學分）</label>`).join('')}</div>
          <button class="btn">儲存</button>
        </form>
      </div>
      <div class="card">
        <h2>已修課程</h2>
        <form data-form="completed">
          <div style="margin:8px 0 16px">${COURSES.map(c => `<label class="row small" style="margin-bottom:6px"><input type="checkbox" name="completed" value="${c.id}" ${(p.completed || []).includes(c.id) ? 'checked' : ''}> ${esc(c.name)}（${TYPE_LABEL[c.type]}・${c.credits} 學分）</label>`).join('')}</div>
          <button class="btn">儲存</button>
        </form>
      </div>
      <div class="card">
        <h2>學期狀態</h2>
        <p class="small">${p.mode === 'semester' ? `目前是 <b>${esc(p.semester)} 學期中模式</b>，首頁顯示課表與考試提醒。` : '目前是 <b>選課模式</b>，首頁顯示選課助手。'}</p>
        ${p.mode === 'semester' ? '<button class="btn secondary" data-action="back-to-select">回到選課模式（加退選）</button>' : '<a class="btn secondary" href="#/select">去確定本學期課程</a>'}
      </div>
      <div class="card">
        <h2>帳號</h2>
        <p class="small muted">${store.isDemo ? '示範模式：資料只存在這台電腦的瀏覽器。' : '資料已同步到雲端，換手機或電腦登入同一個 Google 帳號就能看到。'}</p>
        <div class="row">
          <button class="btn secondary" data-action="logout">登出</button>
          ${store.isDemo ? '<button class="btn ghost" data-action="reset-demo">清除示範資料</button>' : ''}
        </div>
      </div>
    </div>`;
}

// ---------- 12/11 版本預留頁 ----------
function soonPage(key, title, desc, items) {
  return `<div class="card soon-page">
    <div class="big-icon">${icon(key)}</div>
    <h1>${title}</h1>
    <p class="muted">${desc}</p>
    <ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>
    <p><span class="tag orange">預計 12/11 版本開放</span></p>
  </div>`;
}
const viewAi = () => soonPage('ai', 'AI 選課建議', '由 Gemini AI 依你的條件排出不衝堂的選課組合。', [
  '設定「一定要修」「一定不修」與不能上課的時段', '依已修課程、目標學程、興趣與想要的負擔，排出 2～3 套組合',
  '自動檢查衝堂，可一鍵加入課表', '用對話繼續調整，例如「不要早八」']);
const viewExams = () => soonPage('exams', '考古題庫與臨時抱佛腳', '依課程與年份整理的考古題，加上 AI 幫你抓重點。', [
  '上傳照片、PDF 或文字檔，AI 自動判斷課程、年份、教授與考試類型', '依年份排列，附學長姐整理的重點，可設定分享對象',
  '一頁必考清單、重點速記卡、快問快答']);
const viewRanking = () => soonPage('ranking', '貢獻排行榜', '謝謝願意分享的學長姐。', [
  '考古榜：依考古題被使用次數排名（同一人重複開啟只算一次）', '評價榜：依通過審核的評價筆數排名']);

// ---------- 彈窗 ----------
function openModal(html) {
  closeModal();
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.dataset.action = 'backdrop';
  back.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(back);
}
function closeModal() { document.querySelectorAll('.modal-back').forEach(m => m.remove()); }

function reportModal() {
  openModal(`
    <div class="modal-head"><h2>回報問題</h2><button class="btn ghost small" data-action="close-modal">關閉</button></div>
    <form data-form="report">
      <div class="field"><label>類型</label>
        <div class="chips">${['資料錯誤', '不當內容', '系統問題'].map((t, i) => `<label class="chip"><input type="radio" name="type" value="${t}" ${i === 0 ? 'checked' : ''}> ${t}</label>`).join('')}</div>
      </div>
      <div class="field"><label for="r-text">說明</label><textarea id="r-text" name="text" class="input" rows="4" maxlength="500" required placeholder="例如：地震學的上課時間應該是週二 10:00"></textarea></div>
      <p class="small muted">會一併附上你目前所在的頁面。回報內容只有你和管理員看得到。</p>
      <button class="btn block">送出</button>
    </form>`);
}

// ---------- 互動 ----------
const actions = {
  async login() {
    try { await store.signIn(); }
    catch (e) { console.error(e); toast('登入失敗：' + (e.code || e.message)); }
  },
  async logout() { await store.signOut(); location.hash = ''; },
  'reset-demo'() {
    if (!confirm('確定要清除這台電腦上的示範資料嗎？')) return;
    store.resetDemo(); S.profile = null; S.events = []; S.ob = null; render();
  },
  'ob-interest'(el) { toggleIn(S.ob.interests, el.dataset.v); renderOnboard(); },
  'ob-program'(el) { toggleIn(S.ob.programs, el.dataset.v); renderOnboard(); },
  'ob-course'(el) { toggleIn(S.ob.completed, el.dataset.v); renderOnboard(); },
  'ob-prev'() { S.ob.step--; renderOnboard(); },
  async 'ob-next'() {
    if (S.ob.step < 3) { S.ob.step++; renderOnboard(); return; }
    const o = S.ob;
    await save({ entryYear: o.entryYear, grade: o.grade, interests: o.interests, programs: o.programs, completed: o.completed,
      name: S.user.name, mode: 'select', plan: [], unavailable: [], onboarded: true });
    S.ob = null;
    toast('設定完成！開始選課吧');
    location.hash = '#/home';
    render();
  },
  'filter-type'(el) { S.filter.type = el.dataset.v; render(); },
  'filter-mine'() { S.filter.mine = !S.filter.mine; render(); },
  'filter-mine-go'() { S.filter.mine = true; S.filter.type = 'all'; },
  'clear-q'() { S.filter.q = ''; render(); },
  detail(el) { courseDetail(el.dataset.id); },
  async 'toggle-plan'(el) {
    const id = el.dataset.id;
    const c = courseById(id);
    const plan = [...(S.profile.plan || [])];
    if (plan.includes(id)) {
      await save({ plan: plan.filter(x => x !== id) });
      toast(`已移出 ${c.name}`);
    } else {
      const cf = conflictsFor(c, plan, S.profile.unavailable || []);
      if (cf.courses.length) { toast(`與 ${cf.courses.map(x => x.name).join('、')} 衝堂，無法加入`); return; }
      if (cf.blocked.length) { toast(`撞到「${cf.blocked[0].label || '不能上課的時段'}」，無法加入`); return; }
      await save({ plan: [...plan, id] });
      const eq = equivalentHits(c, [...(S.profile.completed || []), ...plan]);
      toast(eq.length ? `已加入 ${c.name}，但與 ${eq[0].name} 可互相抵用，只能採計一門` : `已加入 ${c.name}`);
    }
    if (el.dataset.close) closeModal();
    render();
  },
  async 'confirm-plan'() {
    const plan = S.profile.plan || [];
    if (!plan.length) { toast('還沒有加入任何課程喔'); return; }
    if (!confirm(`確定本學期要修這 ${plan.length} 門課（${sumCredits(plan)} 學分）嗎？之後加退選仍可回來修改。`)) return;
    await save({ mode: 'semester', semester: semesterLabel(nextSemester(semesterNow())) });
    toast('已確定課程，進入學期中模式');
    location.hash = '#/home';
    render();
  },
  async 'back-to-select'() {
    await save({ mode: 'select' });
    toast('已回到選課模式');
    location.hash = '#/select';
    render();
  },
  async 'del-unavail'(el) {
    const list = [...(S.profile.unavailable || [])];
    list.splice(Number(el.dataset.i), 1);
    await save({ unavailable: list });
    render();
  },
  async 'del-event'(el) {
    if (!confirm('確定刪除這筆考試或作業？')) return;
    await store.deleteEvent(el.dataset.id);
    S.events = S.events.filter(e => e.id !== el.dataset.id);
    render();
  },
  'export-ics'() {
    const plan = S.profile.plan || [];
    if (!plan.length && !S.events.length) { toast('還沒有課程或事件可以匯出'); return; }
    const blob = new Blob([buildIcs(plan, S.events)], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '中央地科順起來-課表.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('已下載行事曆檔，打開它就能加入手機行事曆');
  },
  report() { reportModal(); },
  'close-modal'() { closeModal(); },
  backdrop(el, e) { if (e.target === el) closeModal(); }
};

function toggleIn(arr, v) { const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); }

const forms = {
  search(fd) { S.filter.q = (fd.get('q') || '').toString(); location.hash = '#/select'; render(); },
  async unavail(fd) {
    const start = fd.get('start'), end = fd.get('end');
    if (toMin(end) <= toMin(start)) { toast('結束時間要晚於開始時間'); return; }
    const item = { day: Number(fd.get('day')), start, end, label: (fd.get('label') || '').toString().trim() || '不可上課' };
    const clash = (S.profile.plan || []).map(courseById).filter(c => conflictsFor(c, [], [item]).blocked.length);
    await save({ unavailable: [...(S.profile.unavailable || []), item] });
    toast(clash.length ? `已新增。注意：已排的 ${clash.map(c => c.name).join('、')} 撞到這個時段` : '已新增不能上課的時段');
    render();
  },
  async event(fd) {
    const ev = { courseId: fd.get('courseId'), type: fd.get('type'), date: fd.get('date'), time: fd.get('time') || '',
      title: (fd.get('title') || '').toString().trim(), remind: fd.get('remind') === 'on' };
    const saved = await store.addEvent(ev);
    S.events.push(saved);
    toast('已新增');
    render();
  },
  async basic(fd) {
    await save({ entryYear: Number(fd.get('entryYear')), grade: Number(fd.get('grade')),
      interests: fd.getAll('interests'), programs: fd.getAll('programs') });
    toast('已儲存');
    render();
  },
  async completed(fd) {
    await save({ completed: fd.getAll('completed') });
    toast('已儲存已修課程');
    render();
  },
  async report(fd) {
    try {
      await store.addReport({ type: fd.get('type'), text: (fd.get('text') || '').toString().trim(), page: route() });
      closeModal();
      toast('已送出，管理員會盡快處理，謝謝你');
    } catch (e) { console.error(e); toast('送出失敗，請稍後再試'); }
  }
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el || !actions[el.dataset.action]) return;
  if (el.dataset.action === 'filter-mine-go') { actions['filter-mine-go'](); return; }
  if (el.tagName === 'BUTTON') e.preventDefault();
  actions[el.dataset.action](el, e);
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset && el.dataset.ob && S.ob) S.ob[el.dataset.ob] = Number(el.value);
  if (el.name === 'interests' && el.closest('.chip')) el.closest('.chip').classList.toggle('on', el.checked);
});

document.addEventListener('submit', e => {
  const form = e.target.closest('[data-form]');
  if (!form || !forms[form.dataset.form]) return;
  e.preventDefault();
  forms[form.dataset.form](new FormData(form));
});

// ---------- 啟動 ----------
store.init(async user => {
  S.user = user;
  if (!user) { S.profile = null; S.events = []; render(); return; }
  app.innerHTML = '<div class="boot">載入你的資料…</div>';
  try {
    S.profile = await store.getProfile();
    S.events = await store.listEvents();
  } catch (e) {
    console.error(e);
    toast('讀取資料失敗：' + (e.code || e.message));
  }
  render();
}).catch(e => {
  console.error(e);
  app.innerHTML = `<div class="boot">無法連線到 Firebase，請檢查 js/firebase-config.js 的設定。<br><span class="small">${esc(e.message)}</span></div>`;
});
