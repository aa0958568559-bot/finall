// F01 登入、申請、等待核可、F03 新手設定
import { notifyAdmin } from '../services/notify.js';
import { auth, db } from '../services/index.js';
import { S, loadUser, loadData, saveUser, selectSemester, nowSemester, byGrade } from '../state.js';
import { esc, toast, openModal, closeModal, modalHead, filterBar, ask } from '../ui.js';
import { fTags, KINDS, GRADES, kindOf, uniqByName } from '../logic/catalog.js';
import { INTERESTS, TYPE_LABEL, semYear, equivalentCourseIds } from '../logic/schedule.js';
import { core } from '../core.js';

const logo = size => `<div class="brand-logo" style="width:${size}px;height:${size}px"><span></span><span></span><span></span><span></span></div>`;
const gradeName = g => `大${'一二三四'[g - 1] || g}`;

export function login() {
  return `
  <div class="login">
    <div class="login-art">
      <div class="quote"><span style="color:var(--primary-dark)">探索地球</span>・規劃未來<br><span class="muted small" style="font-weight:400">讓學習更有方向，讓大學生活更從容。</span></div>
      <svg class="strata" viewBox="0 0 600 300" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 60 C150 20 300 90 600 40 V300 H0z" fill="#F7C9A1"/>
        <path d="M0 120 C180 80 360 150 600 100 V300 H0z" fill="#D9B97E"/>
        <path d="M0 180 C200 140 380 210 600 160 V300 H0z" fill="#B07A4F"/>
        <path d="M0 240 C220 200 400 260 600 220 V300 H0z" fill="#8FA89B"/>
      </svg>
    </div>
    <div class="login-side">
      <div class="login-card">
        ${logo(56)}
        <h1>中央地科順起來</h1>
        <p class="muted">選課、修課、考古題，一個地方就夠了</p>
        <button class="google-btn" data-action="login-open">
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.2-.1-2.3-.4-3.5z"/></svg>
          使用 Google 帳號登入
        </button>
        <button class="btn ghost block guest-btn" data-action="login-guest">先用訪客身分看看（限 1 小時）</button>
        <a class="btn ghost block guest-btn" href="${location.pathname}?mock&demo">體驗模式：用假資料完整試用（含考古題）</a>
        <p class="small muted" style="margin-top:4px">體驗模式給外系同學、老師試用，所有資料都是假的。訪客不用申請，可以試用選課、課表、學分進度；不能看考古題內容、上傳或寫評價。1 小時後會自動登出並刪除訪客資料。</p>
        ${guestNotice ? `<div class="warn-box" role="status">${esc(guestNotice)}</div>` : ''}
        ${inAppNotice()}
        <details class="login-help"><summary>登入後跳出英文錯誤畫面？</summary>
          <p class="small">如果看到「Unable to process request due to missing initial state」之類的英文畫面：</p>
          <ol class="small"><li>把那個錯誤分頁關掉。</li><li>不要從 LINE、IG、FB 裡直接點連結，改用手機的 <b>Chrome</b>（iPhone 用 <b>Safari</b>）打開網址：<br><code>${esc(location.origin + location.pathname)}</code></li><li>再按一次「使用 Google 帳號登入」。若還是不行，到瀏覽器設定允許這個網站的彈出式視窗與 Cookie。</li></ol>
        </details>
        <p class="muted small" style="margin-top:12px">專為中央大學地球科學學系學生設計</p>
        <div class="features"><div><b>學分對照</b><span>掌握門檻與進度</span></div><div><b>AI 選課</b><span>推薦不衝堂課程</span></div><div><b>考古題庫</b><span>歷屆考題輕鬆找</span></div></div>
      </div>
    </div>
  </div>`;
}

// LINE、IG、FB 等 App 裡的內建瀏覽器常常登不進 Google，提醒改用 Chrome／Safari
const IN_APP = /FBAN|FBAV|Instagram|\bLine\/|MicroMessenger|KAKAOTALK|; wv\)/i;
function inAppNotice() {
  if (!IN_APP.test(navigator.userAgent || '')) return '';
  return `<div class="warn-box" role="alert"><b>你正在 App 的內建瀏覽器裡</b><br>Google 登入在這裡常常會失敗。請按右上角「⋯」選「用瀏覽器開啟」，或複製網址貼到 Chrome／Safari。
    <button type="button" class="btn secondary small" style="margin-top:8px" data-action="copy-site">複製網址</button></div>`;
}

// ---------- 訪客（1 小時） ----------
let guestNotice = '', guestTimer = null, guestTick = null;
export function guestLeftMin() { return Math.max(0, Math.ceil(((S.user?.expiresAt || 0) - Date.now()) / 60000)); }
export function startGuestTimer() {
  clearTimeout(guestTimer); clearInterval(guestTick);
  const left = (S.user?.expiresAt || 0) - Date.now();
  guestTimer = setTimeout(() => endGuest(true), Math.max(0, left));
  // 每 30 秒更新畫面上的剩餘分鐘
  guestTick = setInterval(() => document.querySelectorAll('[data-guest-left]').forEach(e => { e.textContent = guestLeftMin(); }), 30000);
}
// 結束訪客：刪掉訪客的資料與匿名帳號，回到登入頁
export async function endGuest(expired = false) {
  clearTimeout(guestTimer); clearInterval(guestTick);
  const uid = S.account?.uid;
  guestNotice = expired ? '訪客的 1 小時已經到了，訪客資料已刪除。想繼續使用，請用中央大學學號申請帳號，或再用訪客身分進來一次。' : '';
  closeModal();
  if (uid) await db.deleteGuest(uid).catch(() => {});
  S.ui = {};
  history.replaceState(null, '', location.pathname + location.search);
  await auth.deleteGuestAccount();
}

function accountPicker() {
  openModal(`${modalHead('選擇帳號（模擬 Google 登入）')}
    <p class="small muted" style="margin-top:-8px">前端開發階段使用模擬帳號，串接 Firebase 後會改為真正的 Google 登入視窗。</p>
    <ul class="list">${auth.accounts().map(a => `<li><button class="account" data-action="login-as" data-uid="${a.uid}"><span class="avatar">${esc(a.name.slice(0, 1))}</span><span class="grow"><b>${esc(a.name)}</b><span class="small muted">${esc(a.email)}</span></span><span class="tag">${esc(a.note)}</span></button></li>`).join('')}</ul>`);
}

export function apply() {
  const u = S.user;
  const rejected = u && u.status === 'rejected';
  const years = Array.from({ length: 6 }, (_, i) => semYear(nowSemester()) - i);
  // 用學校信箱登入：學號和入學年度直接從信箱帶出來
  const sm = String(S.account.email || '').toLowerCase().match(/^(\d{9})@g\.ncu\.edu\.tw$/);
  const sid = u?.studentId || (sm ? sm[1] : '');
  const sy = Number(u?.entryYear) || (sm ? Number(sm[1].slice(0, 3)) : 0);
  const auto = !rejected && sm && /^\d{3}60[257]/.test(sm[1]);
  return `<div class="onboard"><div class="onboard-card narrow">
    ${logo(48)}
    <h1 style="margin-top:16px">${rejected ? '申請未通過' : '申請加入'}</h1>
    <p class="muted">${rejected ? '管理員沒有通過這次申請，請確認資料正確後重新送出。' : auto ? '你是用學校信箱登入的地科院同學，確認姓名後送出就能直接開始使用，不用等管理員核可。' : '這個系統只開放給地科系同學使用，送出後由管理員核可。用學校信箱（學號@g.ncu.edu.tw）登入的地科、院學士、太空同學會自動通過。'}</p>
    <form data-form="apply" style="margin-top:20px">
      <div class="field"><label for="a-name">姓名</label><input id="a-name" name="name" class="input" required maxlength="20" value="${esc(u?.name || S.account.name)}"></div>
      <div class="row">
        <div class="field"><label for="a-sid">學號</label><input id="a-sid" name="studentId" class="input" required pattern="\\d{9}" title="9 位數字" maxlength="9" value="${esc(sid)}" ${auto ? 'readonly' : ''} placeholder="例如 114602001"></div>
        <div class="field"><label for="a-year">入學學年度</label><select id="a-year" name="entryYear" class="input">${years.map(y => `<option value="${y}" ${sy === y ? 'selected' : ''}>${y} 學年度</option>`).join('')}</select></div>
      </div>
      <p class="small muted">登入帳號：${esc(S.account.email)}</p>
      <div class="onboard-foot"><button type="button" class="btn ghost" data-action="logout">登出</button><button class="btn">${rejected ? '重新送出' : auto ? '開始使用' : '送出申請'}</button></div>
    </form>
  </div></div>`;
}

export function waiting() {
  return `<div class="onboard"><div class="onboard-card narrow" style="text-align:center">
    ${logo(48)}
    <h1 style="margin-top:16px">等待管理員核可</h1>
    <p class="muted">已收到 ${esc(S.user.name)} 的申請（學號 ${esc(S.user.studentId)}）。核可後重新進入就可以開始使用。</p>
    <div class="row" style="justify-content:center;margin-top:20px"><button class="btn secondary" data-action="recheck">重新檢查</button><button class="btn ghost" data-action="logout">登出</button></div>
  </div></div>`;
}

// ---------- 新手設定 ----------
export function onboard() {
  const o = S.ui.ob || (S.ui.ob = { step: 1, grade: Math.min(4, Math.max(1, semYear(nowSemester()) - S.user.entryYear + 1)), interests: [], programs: [], completed: [] });
  const names = ['基本資料', '目標學程', '已修課程'];
  let body = '';
  if (o.step === 1) {
    body = `<h2>先認識一下你</h2>
      <div class="field" style="margin-top:16px;max-width:240px"><label for="ob-grade">目前年級</label>
        <select id="ob-grade" class="input" data-ob="grade">${[1, 2, 3, 4].map(g => `<option value="${g}" ${g === o.grade ? 'selected' : ''}>${gradeName(g)}</option>`).join('')}</select></div>
      <h3 style="margin-top:8px">你對哪些領域有興趣？</h3>
      <div class="chips" style="margin-top:10px">${INTERESTS.map(t => `<button class="chip ${o.interests.includes(t) ? 'on' : ''}" data-action="ob-toggle" data-k="interests" data-v="${t}" aria-pressed="${o.interests.includes(t)}">${t}</button>`).join('')}</div>`;
  } else if (o.step === 2) {
    body = `<h2>你想修哪些學程或領域專長？</h2><p class="muted small">可以複選，之後隨時能改。</p>
      <div class="option-grid">${S.catalog.programs.map(p => `<button class="option ${o.programs.includes(p.id) ? 'on' : ''}" data-action="ob-toggle" data-k="programs" data-v="${p.id}" aria-pressed="${o.programs.includes(p.id)}"><b>${esc(p.name)}</b><span class="muted small">${p.kind}・需 ${p.need} 學分</span></button>`).join('')}</div>`;
  } else {
    body = `<h2>你已經修過哪些課？</h2><p class="muted small">勾選已經修完並及格的課，系統才算得出你還差多少學分。找不到的課，設定完可以到「我的 → 已修課程」自己新增。</p>
      ${filterBar('ob-done', [['g', '年級', GRADES], ['k', '類別', KINDS]], '搜尋課名或課號')}
      ${KINDS.map(([k, l]) => [l, c => kindOf(c) === k]).map(([label, match]) => {
        const list = uniqByName(byGrade(S.catalog.courses.filter(match), o.grade));
        return `<details class="completed-group fold"><summary><b>${label}</b> <span class="small muted" data-gcount="${list.length} 門">${list.length} 門</span></summary><div class="option-grid">${list.map(c => `<button class="option ${o.completed.includes(c.id) ? 'on' : ''}" data-filter-item="${esc([c.name, ...c._codes].join(' '))}" data-f="${fTags(c)}" data-action="ob-toggle" data-k="completed" data-v="${c.id}" aria-pressed="${o.completed.includes(c.id)}"><b>${esc(c.name)}</b><span class="muted small">${TYPE_LABEL[c.type]}・${c.creditsUnknown ? '學分待確認' : c.credits + ' 學分'}</span></button>`).join('')}</div></details>`;
      }).join('')}`;
  }
  return `<div class="onboard"><div class="onboard-card">
    <h1>嗨，歡迎加入！花 30 秒設定一下吧</h1>
    <div class="steps">${names.map((n, i) => `<div class="step ${i + 1 === o.step ? 'on' : i + 1 < o.step ? 'done' : ''}">${i + 1 < o.step ? '✓' : i + 1} ${n}</div>`).join('')}</div>
    <p class="ob-note">${S.user.entryYear} 學年入學・${gradeName(o.grade)}，將套用 ${S.user.entryYear} 學年度畢業規定</p>
    ${body}
    <div class="onboard-foot">${o.step > 1 ? '<button class="btn ghost" data-action="ob-prev">← 上一步</button>' : '<span></span>'}<button class="btn" data-action="ob-next">${o.step < 3 ? '下一步 →' : '完成設定'}</button></div>
  </div></div>`;
}

export const actions = {
  // 模擬版跳出示範帳號清單；正式版跳出 Google 的「選擇帳戶」視窗
  'login-open'() { if (auth.isMock) accountPicker(); else return auth.signIn(); },
  async 'copy-site'() {
    const url = location.origin + location.pathname;
    try { await navigator.clipboard.writeText(url); toast('已複製網址，貼到 Chrome／Safari 打開'); }
    catch { prompt('複製這個網址，貼到 Chrome／Safari 打開：', url); }
  },
  // 切換帳號：選了新帳號就取代目前登入
  async 'switch-account'() {
    if (S.account?.guest) { await endGuest(false); return; }
    if (auth.isMock) { accountPicker(); return; }
    history.replaceState(null, '', location.pathname + location.search);
    await auth.signIn();
  },
  async 'login-as'(el) {
    const a = auth.accounts().find(x => x.uid === el.dataset.uid);
    closeModal();
    history.replaceState(null, '', location.pathname + location.search); // 換帳號後從首頁開始
    await auth.signIn(a);
  },
  async logout() {
    if (S.account?.guest) { if (await ask('離開訪客模式？訪客資料會一起刪除。')) await endGuest(false); return; }
    S.ui = {}; await auth.signOut(); location.hash = '';
  },
  async 'login-guest'(el) {
    el.disabled = true; guestNotice = '';
    try { await auth.signInGuest(); } finally { el.disabled = false; }
  },
  async recheck() {
    await loadUser();
    if (S.user.status === 'approved') { await loadData(); toast('已通過核可，歡迎！'); }
    else toast('還在等待核可，請稍後再試');
    core.render();
  },
  'ob-toggle'(el) {
    const arr = S.ui.ob[el.dataset.k];
    const i = arr.indexOf(el.dataset.v);
    if (i < 0 && el.dataset.k === 'completed') {
      const same = equivalentCourseIds(S.courseMap[el.dataset.v], S.courseMap).find(id => arr.includes(id));
      if (same) { toast(`已經勾了「${S.courseMap[same]?.name || ''}」，這是同一門課，學分只算一次`); return; }
    }
    if (i >= 0) arr.splice(i, 1); else arr.push(el.dataset.v);
    el.classList.toggle('on', i < 0); el.setAttribute('aria-pressed', String(i < 0));
  },
  'ob-prev'() { S.ui.ob.step--; core.render(); },
  async 'ob-next'() {
    const o = S.ui.ob;
    if (o.step < 3) { o.step++; core.render(); return; }
    await saveUser({ grade: o.grade, interests: o.interests, programs: o.programs, completed: o.completed,
      mode: 'select', semester: selectSemester(), plan: [], unavailable: [], onboarded: true });
    S.ui.ob = null;
    toast('設定完成！開始選課吧');
    core.go('home');
  }
};

export const forms = {
  async apply(fd) {
    const r = await db.apply(S.account.uid, S.account, { name: fd.get('name').trim(), studentId: fd.get('studentId').trim(), entryYear: fd.get('entryYear') });
    if (r?.status !== 'approved') notifyAdmin('apply', { name: fd.get('name').trim(), studentId: fd.get('studentId').trim(), entryYear: fd.get('entryYear'), email: S.account.email || '' });
    await loadUser();
    if (r?.status === 'approved') { await loadData(); toast('歡迎加入！'); } else toast('已送出申請');
    core.render();
  }
};

export const change = {
  ob(el) { S.ui.ob[el.dataset.ob] = Number(el.value); core.render(); }
};
