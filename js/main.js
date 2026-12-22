// 主程式：路由、版面外框、事件分派
import { notifyAdmin } from './services/notify.js';
import { keepAlive } from './services/supabase.js';
import { startUsage } from './services/usage.js';
keepAlive();   // 每次有人打開網站（包括登入頁）都去查一下 Supabase，免費專案就不會因為一週沒動靜被暫停
import { auth, db } from './services/index.js';
import { S, loadUser, loadData, isAdmin } from './state.js';
import { esc, toast, openModal, closeModal, modalHead, icon, applyFilter, applyAllFilters } from './ui.js';
import { core } from './core.js';
import * as gate from './views/gate.js';
import * as home from './views/home.js';
import * as select from './views/select.js';
import * as course from './views/course.js';
import * as aiView from './views/ai.js';
import * as timetable from './views/timetable.js';
import * as progress from './views/progress.js';
import * as exams from './views/exams.js';
import * as me from './views/me.js';
import * as guide from './views/guide.js';
import * as admin from './views/admin.js';
import * as tour from './views/tour.js';

const PAGES = { home, select, ai: aiView, timetable, exams, progress, me, guide, admin };
const NAV = [['home', '首頁'], ['select', '選課助手'], ['ai', 'AI 選課'], ['timetable', '我的課表'], ['exams', '考古題庫'], ['progress', '學分進度'], ['me', '我的'], ['guide', '使用說明']];
const BOTTOM = [['home', '首頁'], ['select', '選課'], ['timetable', '課表'], ['exams', '考古'], ['progress', '學分'], ['me', '我的']];
const app = document.getElementById('app');
// 外觀主題：預設／柔和／深色，記在這台瀏覽器
try { const t = localStorage.getItem('dike-theme'); if (t) document.documentElement.dataset.theme = t; } catch { /* 忽略 */ }

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query] = raw.split('?');
  return { path: path || 'home', params: new URLSearchParams(query || '') };
}

let renderSeq = 0;
let annPopupDone = false;   // 有新公告時，登入後跳出一次
let routeChangePending = true;
async function render() {
  const seq = ++renderSeq;
  const routeChanged = routeChangePending;
  routeChangePending = false;
  if (!S.account) { app.innerHTML = gate.login(); return; }
  if (!S.user || S.user.status === 'rejected') { app.innerHTML = gate.apply(); return; }
  if (S.user.status === 'pending') { app.innerHTML = gate.waiting(); return; }
  if (!S.catalog) {
    try { await loadData(); }
    catch (e) {
      console.error(e);
      if (seq !== renderSeq) return;
      app.innerHTML = `<div class="onboard"><div class="onboard-card narrow" role="alert"><h1>資料暫時無法載入</h1><p class="muted">目前讀不到課程與考古題資料，請確認網路連線後重試。</p><button class="btn" data-action="retry">重新載入</button></div></div>`;
      return;
    }
  }
  if (seq !== renderSeq) return;
  if (!S.user.onboarded) { app.innerHTML = gate.onboard(); applyAllFilters(); return; }

  let { path, params } = parseHash();
  if (!PAGES[path]) path = 'home';
  if (S.user.mode === 'semester' && ['select', 'ai'].includes(path)) path = 'home';
  const page = PAGES[path];
  let content;
  if (path === 'admin' && !isAdmin()) content = `<div class="card">${'<div class="empty"><p>這一頁只有管理員可以查看。</p><a class="btn secondary small" href="#/home">回首頁</a></div>'}</div>`;
  else {
    try {
      if (path === 'exams') exams.setParams(params, routeChanged);
      if (page.preload) await page.preload(params);
      if (seq !== renderSeq) return;
      content = page.render();
    } catch (e) { console.error(e); content = `<div class="card"><div class="empty" role="alert"><p>這一頁暫時無法載入，請確認網路連線後重試。</p><button class="btn secondary small" data-action="retry">再試一次</button></div></div>`; }
  }
  if (seq !== renderSeq) return;
  const y = window.scrollY;
  app.innerHTML = shell(path, content);
  applyAllFilters();
  startUsage();   // 記錄使用時間（只有正式成員，訪客不記）
  if (!annPopupDone) { annPopupDone = true; if (!tour.maybeStart()) home.popupAnnouncements(); }   // 第一次來先看功能導覽，公告下次再跳
  window.scrollTo(0, core.keepScroll ? y : 0);
  core.keepScroll = true;
}
core.render = render;
window.addEventListener('hashchange', () => { routeChangePending = true; core.keepScroll = false; render(); });

// 左側選單收合（只影響電腦版），記在這台瀏覽器
const NAV_KEY = 'dike-nav-collapsed';
function navCollapsed() { try { return localStorage.getItem(NAV_KEY) === '1'; } catch { return false; } }
function toggleNav() {
  const shellEl = document.querySelector('.shell');
  if (!shellEl) return;
  const on = shellEl.classList.toggle('nav-collapsed');
  try { localStorage.setItem(NAV_KEY, on ? '1' : '0'); } catch { /* 忽略 */ }
  const btn = shellEl.querySelector('.nav-toggle');
  const label = on ? '展開左側選單' : '收合左側選單';
  btn.setAttribute('aria-label', label); btn.title = label;
}

function shell(active, content) {
  const u = S.user;
  const pill = u.mode === 'semester'
    ? `<span class="status-pill semester">${esc(u.semester)} 學期中</span>`
    : `<span class="status-pill">${esc(u.semester)} 選課中</span>`;
  const planningNav = u.mode === 'semester' ? NAV.filter(([k]) => !['select', 'ai'].includes(k)) : NAV;
  const nav = isAdmin() ? [...planningNav, ['admin', '管理後台']] : planningNav;
  const baseBottom = u.mode === 'semester' ? BOTTOM.filter(([k]) => k !== 'select') : BOTTOM;
  const bottom = isAdmin() ? [...baseBottom, ['admin', '管理']] : baseBottom;
  return `<div class="shell ${navCollapsed() ? 'nav-collapsed' : ''}">
    <aside class="sidebar">
      <a class="brand" href="#/home"><div class="brand-logo"><span></span><span></span><span></span><span></span></div>中央地科順起來</a>
      <nav aria-label="主選單">${nav.map(([k, l]) => `<a class="nav-item ${k === active ? 'active' : ''}" href="#/${k}" ${k === active ? 'aria-current="page"' : ''}>${icon(k)}${l}</a>`).join('')}</nav>
      <div class="sidebar-foot">${auth.isMock ? '前端版本・使用模擬資料與模擬服務' : ''}</div>
    </aside>
    <main class="main">
      ${new URLSearchParams(location.search).has('demo') ? `<div class="guest-bar demo-bar" role="status">🧪 體驗模式・全部是假資料，不會影響真正的網站<a class="btn ghost small" href="${location.pathname}">離開體驗模式</a></div>` : ''}
      ${u.role === 'guest' ? `<div class="guest-bar" role="status">👋 訪客模式・剩 <b data-guest-left>${gate.guestLeftMin()}</b> 分鐘，時間到會自動登出並刪除訪客資料。有問題請按右下角「回報問題」聯絡管理員。<button type="button" class="btn ghost small" data-action="logout">結束訪客</button></div>` : ''}
      <div class="topbar">
        <button type="button" class="nav-toggle" data-action="toggle-nav" aria-label="${navCollapsed() ? '展開左側選單' : '收合左側選單'}" title="${navCollapsed() ? '展開左側選單' : '收合左側選單'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
        <span class="topbar-gap"></span>
        ${pill}
        <div class="user-menu">
          <button type="button" class="me-chip" data-action="user-menu" aria-haspopup="menu" aria-expanded="false" title="帳號選單"><span class="avatar">${esc((u.name || '同').slice(0, 1))}</span><span class="hide-sm">${esc(u.name)}</span><span class="caret" aria-hidden="true">▾</span></button>
          <div class="menu-pop" role="menu" hidden>
            <div class="menu-who"><b>${esc(u.name)}</b><span class="small muted">${esc(S.account.email || '')}</span></div>
            <a class="menu-item" role="menuitem" href="#/me">我的資料</a>
            <a class="menu-item" role="menuitem" href="#/guide">使用說明</a>
            <button type="button" class="menu-item" role="menuitem" data-action="switch-account">切換帳號</button>
            <button type="button" class="menu-item" role="menuitem" data-action="logout">登出</button>
          </div>
        </div>
      </div>
      ${content}
    </main>
    <nav class="bottom-nav" aria-label="主選單">${bottom.map(([k, l]) => `<a class="${k === active ? 'active' : ''}" href="#/${k}" ${k === active ? 'aria-current="page"' : ''}>${icon(k)}${l}</a>`).join('')}</nav>
    <button class="fab" data-action="report" aria-label="回報問題" title="回報問題">💬<span class="fab-text"> 回報問題</span></button>
  </div>`;
}

// ---------- F16 回報問題 ----------
function reportModal() {
  openModal(`${modalHead('回報問題')}
    <form data-form="report">
      <fieldset class="field"><legend>類型</legend>
        <div class="chips">${['資料錯誤', '不當內容', '系統問題'].map((t, i) => `<label class="chip"><input type="radio" name="type" value="${t}" ${i === 0 ? 'checked' : ''}> ${t}</label>`).join('')}</div>
      </fieldset>
      <div class="field"><label for="r-text">說明</label><textarea id="r-text" name="text" class="input" rows="4" maxlength="500" required placeholder="例如：地震學的上課時間應該是週二 10:00"></textarea></div>
      <p class="small muted">會一併附上你目前所在的頁面。回報內容只有你和管理員看得到，處理狀態可以在「我的」查看。</p>
      <button class="btn block">送出</button>
    </form>`);
}

// ---------- 事件分派 ----------
const actions = Object.assign({}, tour.actions, gate.actions, home.actions, select.actions, course.actions, aiView.actions, timetable.actions, exams.actions, me.actions, admin.actions, {
  report: reportModal,
  'toggle-nav': toggleNav,
  'user-menu'(el) { toggleUserMenu(el.closest('.user-menu')); },
  'close-modal': closeModal,
  backdrop(el, e) { if (e.target === el) closeModal(); },
  retry: () => render(),
  'filter-go'(el) { const b = el.closest('[data-fscope]'); if (b) applyFilter(b); },
  'filter-clear'(el) {
    const b = el.closest('[data-fscope]'); if (!b) return;
    b.querySelectorAll('[data-ff]').forEach(i => { i.checked = false; i.closest('.chip')?.classList.remove('on'); });
    const q = b.querySelector('[data-filter]'); if (q) q.value = '';
    applyFilter(b);
  }
});
const forms = Object.assign({}, gate.forms, select.forms, course.forms, aiView.forms, timetable.forms, exams.forms, me.forms, admin.forms, {
  search(fd) {
    const q = fd.get('q').trim();
    if (parseHash().path === 'exams') { exams.search(q); core.go('exams'); return; }
    S.ui.selFilter = { ...(S.ui.selFilter || {}), q };
    core.go('select');
  },
  async report(fd) {
    await db.addReport(S.account.uid, { type: fd.get('type'), text: fd.get('text').trim(), page: parseHash().path });
    notifyAdmin('report', { name: S.user?.name || '', type: fd.get('type'), text: fd.get('text').trim(), page: parseHash().path });
    closeModal();
    toast('已送出，管理員會盡快處理，謝謝你');
    if (parseHash().path === 'me') render();
  }
});

// ---------- 右上角帳號選單 ----------
function toggleUserMenu(box, open) {
  if (!box) return;
  const pop = box.querySelector('.menu-pop');
  const btn = box.querySelector('.me-chip');
  const show = open ?? pop.hidden;
  pop.hidden = !show;
  btn.setAttribute('aria-expanded', String(show));
}
const closeUserMenus = () => document.querySelectorAll('.user-menu').forEach(b => toggleUserMenu(b, false));

document.addEventListener('click', async e => {
  if (!e.target.closest('.user-menu') || e.target.closest('.menu-item')) closeUserMenus();
  const el = e.target.closest('[data-action]');
  if (!el || !actions[el.dataset.action]) return;
  if (el.tagName === 'BUTTON') e.preventDefault();
  try { await actions[el.dataset.action](el, e); }
  catch (err) { console.error(err); toast(err.message || '發生錯誤，請再試一次'); }
});

document.addEventListener('submit', async e => {
  const form = e.target.closest('form[data-form]');
  if (!form || !forms[form.dataset.form]) return;
  e.preventDefault();
  const btn = form.querySelector('button:not([type=button])');
  if (btn) btn.disabled = true;
  try { await forms[form.dataset.form](new FormData(form), form); }
  catch (err) { console.error(err); toast(err.message || '儲存失敗，請再試一次'); }
  finally { if (btn && document.contains(btn)) btn.disabled = false; }
});

// 課表上的課：右鍵直接問要不要移出課表；鍵盤 Enter 等同點一下
document.addEventListener('contextmenu', e => {
  const b = e.target.closest('.tt-block[data-id]');
  if (!b) return;
  e.preventDefault();
  actions['tt-drop'](b).catch(err => toast(err.message || '發生錯誤，請再試一次'));
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches?.('.tt-block[data-action]')) actions['tt-course'](e.target);
});

// 記住使用者自己打開／收起的群組（data-gkey），重畫畫面後維持原狀
document.addEventListener('click', e => {
  const sum = e.target.closest('summary'); const d = sum?.parentElement;
  if (d?.dataset?.gkey) (S.ui.openG || (S.ui.openG = {}))[d.dataset.gkey] = !d.open;
}, true);

// 清單搜尋＋多選篩選（ui.js 的 filterBar）：打字即時篩選，也可以按「搜尋」或 Enter
const fbar = el => el.closest('[data-fscope]');
document.addEventListener('input', e => { const b = fbar(e.target); if (b && e.target.matches('[data-filter]')) applyFilter(b); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || !e.target.matches('[data-filter]')) return;
  e.preventDefault(); const b = fbar(e.target); if (b) applyFilter(b);
});
document.addEventListener('change', e => {
  if (!e.target.matches('[data-ff]')) return;
  e.target.closest('.chip')?.classList.toggle('on', e.target.checked);
  const b = fbar(e.target); if (b) applyFilter(b);
});

document.addEventListener('change', async e => {
  const el = e.target;
  try {
    if (el.dataset.ob !== undefined) gate.change.ob(el);
    else if (el.dataset.aiAdd !== undefined) await aiView.change['ai-add'](el);
    else if (el.dataset.weeklyRepeat !== undefined) {
      const form = el.closest('form[data-form="event"]');
      const end = form?.querySelector('[name="repeatUntil"]');
      if (end) { end.disabled = !el.checked; end.required = el.checked; end.min = form.querySelector('[name="date"]')?.value || ''; }
    }
    else if (el.name === 'date' && el.closest('form[data-form="event"]')) {
      const form = el.closest('form[data-form="event"]');
      const end = form.querySelector('[name="repeatUntil"]');
      const weekly = form.querySelector('[name="weekly"]');
      if (end && weekly?.checked) end.min = el.value;
    }
    else if (el.dataset.uploadFiles !== undefined) exams.change['upload-files'](el);
    else if (el.dataset.exTeacher !== undefined) exams.change['ex-teacher'](el);
    else if (el.dataset.adRole !== undefined) await admin.change['ad-role'](el);
    else if (el.dataset.adSem !== undefined) admin.change['ad-sem'](el);
    else if (el.dataset.adBatch !== undefined) await admin.change['ad-batch'](el);
    else if (el.name === 'interests' && el.closest('.chip')) me.change.interests(el);
  } catch (err) { console.error(err); toast(err.message); }
});

document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); closeUserMenus(); } });

// ---------- 啟動 ----------
auth.init(async account => {
  S.account = account;
  S.user = null; S.catalog = null; S.ui = {};
  if (!account) { render(); return; }
  app.innerHTML = '<div class="boot">載入你的資料…</div>';
  annPopupDone = false;
  try {
    await loadUser();
    if (account.guest) {
      if (!S.user) S.user = await db.createGuest(account.uid);
      if ((S.user.expiresAt || 0) <= Date.now()) { await gate.endGuest(true); return; }
      gate.startGuestTimer();
    }
  }
  catch (e) { console.error(e); toast(e.message || '讀取資料失敗'); }
  render();
});
