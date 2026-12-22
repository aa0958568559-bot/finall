import { applyGeRule } from '../services/data/official.js';
// F02 註冊核可、F17 管理後台（內容審核、官方資料、問題回報、使用者與管理員傳承）
import { db } from '../services/index.js';
import { S, refresh, loadUser, courseName, nowSemester, selectSemester } from '../state.js';
import { esc, toast, openModal, closeModal, modalHead, empty, filterBar, ask } from '../ui.js';
import { kindOf, fTags, KINDS, KIND_LABEL, GRADES, DAYS_OPT } from '../logic/catalog.js';
import { equivalentCourseIds, TYPE_LABEL, EXAM_TYPES, slotsText, semYear } from '../logic/schedule.js';
import { shareText, ROLE_LABEL, REPORT_STATUS } from '../logic/share.js';
import { core } from '../core.js';
import { readZip } from '../logic/zip.js';
import { parseOfferingLines } from '../logic/offeringParse.js';

const TABS = [['overview', '總覽'], ['apply', '註冊申請'], ['content', '內容審核'], ['data', '官方資料'], ['reports', '問題回報'], ['users', '使用者管理'], ['usage', '使用情形'], ['news', '公告']];
const PAGE_LABELS = { home: '首頁', select: '選課助手', ai: 'AI 選課', timetable: '我的課表', exams: '考古題庫', progress: '學分進度', me: '我的', admin: '管理後台' };
const A = () => S.ui.admin || (S.ui.admin = { tab: 'overview', sem: selectSemester() });
const uid = () => S.account.uid;

export async function preload(params) {
  const a = A();
  if (params.get('tab')) a.tab = params.get('tab');
  await db.adminCleanupGuests(uid()).catch(() => 0);   // 順便刪掉已過期的訪客
  const [ov, users, pending, reports] = await Promise.all([db.adminOverview(uid()), db.adminListUsers(uid()), db.adminPending(uid()), db.adminListReports(uid())]);
  Object.assign(a, { ov, users, pending, reports });
  if (a.tab === 'usage') a.usage = await db.adminListUsage(uid()).catch(() => []);
}

const userName = id => A().users.find(u => u.uid === id)?.name || '（未知）';

export function render() {
  const a = A();
  const tabs = `<div class="tabs admin-tabs">${TABS.map(([k, l]) => `<a class="tab ${a.tab === k ? 'on' : ''}" href="#/admin?tab=${k}">${l}${k === 'apply' && a.ov.pendingUsers ? ` <span class="badge">${a.ov.pendingUsers}</span>` : ''}${k === 'content' && a.ov.pendingContent ? ` <span class="badge">${a.ov.pendingContent}</span>` : ''}${k === 'reports' && a.ov.openReports ? ` <span class="badge">${a.ov.openReports}</span>` : ''}</a>`).join('')}</div>`;
  const body = ({ overview, apply, content, data, reports, users, usage, news }[a.tab] || overview)();
  return `<div class="page-head"><div><h1>管理後台</h1><p class="muted">只有管理員看得到這一頁</p></div></div>${tabs}${body}`;
}

// ---------- 公告 ----------
function news() {
  const list = S.announcements || [];
  return `<div class="card">
    <h2>發布新公告</h2>
    <p class="small muted">發布後所有人（包括訪客）都會在首頁看到；有新公告時，大家打開網站會先跳出來一次。</p>
    <form data-form="ad-news">
      <div class="field"><label>標題</label><input name="title" class="input" required maxlength="60" placeholder="例如：期末考週考古題更新"></div>
      <div class="field"><label>內容</label><textarea name="body" class="input" rows="5" required maxlength="2000" placeholder="可以分段，按 Enter 換行"></textarea></div>
      <label class="row small check"><input type="checkbox" name="pinned"> 置頂（一直排在最上面）</label>
      <button class="btn" style="margin-top:10px">發布公告</button>
    </form>
  </div>
  <div class="card">
    <h2>已發布的公告（${list.length}）</h2>
    ${list.length ? list.map(n => `<div class="ann-item">
      <div class="row between"><b>${n.pinned ? '📌 ' : ''}${esc(n.title)}</b><button class="btn ghost small danger-text" data-action="ad-news-del" data-id="${n.id}">刪除</button></div>
      <div class="small muted">${esc(n.createdAt || '')}・${esc(n.author || '')}</div>
      <div class="small">${esc(n.body).replace(/\n/g, '<br>')}</div></div>`).join('') : '<p class="muted small">還沒有公告。</p>'}
  </div>`;
}

function overview() {
  const o = A().ov;
  const tile = (n, l, tab) => `<a class="card stat" href="#/admin?tab=${tab}"><b>${n}</b><span>${l}</span></a>`;
  const canImport = !!db.adminImportOfficial;
  const seed = !canImport ? '' : !o.catalogEmpty ? `<div class="card" style="margin-bottom:20px"><div class="row between"><div><h2>應修科目表與領域專長</h2><p class="small muted">已匯入。科目表或領域專長模組有更新時，可以重新匯入（會覆蓋同名課程與學程，不影響考古題、評價與使用者資料）。</p></div><button class="btn secondary" data-action="ad-official">重新匯入</button></div></div>` : `<div class="card hero" style="margin-bottom:20px"><h2>還沒有官方資料</h2><p>匯入地科系 111～115 學年度入學適用的應修科目表：課程、學分、必選修類別、核心選修領域、各入學年度畢業門檻與學程。各學期上課時段學校尚未公告，會先放示範時段（教授標示「待公告」），之後到「官方資料」修改。</p><button class="btn" data-action="ad-official">匯入應修科目表</button></div>`;
  const batch = db.adminImportExams ? `<div class="card" style="margin-bottom:20px"><h2>批次匯入考古題、作業與筆記</h2><p class="small muted">直接選 Claude 打包好的 <b>zip 檔</b>（可以一次選好幾個，不用解壓縮）；也可以選整個資料夾。不認得的課程會自動新增、已經匯入過的會自動跳過，中途斷掉再選一次就會接著做。匯入的內容會直接公開給所有已核可的同學。</p>
      <div class="row"><label class="btn">選擇 zip 檔<input type="file" multiple accept=".zip,application/zip" data-ad-batch hidden></label>
      <label class="btn secondary">選擇資料夾<input type="file" webkitdirectory multiple data-ad-batch hidden></label></div>
      <p class="small" id="batch-progress" aria-live="polite"></p></div>` : '';
  return `${seed}${batch}<div class="grid grid-4">${tile(o.pendingUsers, '待核可申請', 'apply')}${tile(o.pendingContent, '待審核內容', 'content')}${tile(o.openReports, '待處理回報', 'reports')}${tile(o.admins + ' 位', '管理員', 'users')}</div>
    <p class="small muted" style="margin-top:16px">系統隨時至少保留 2 位管理員。畢業前記得到「使用者管理」指派或移交管理員。</p>`;
}

function apply() {
  const list = A().users.filter(u => u.status === 'pending');
  return `<div class="card">${list.length ? `<ul class="list">${list.map(u => `<li class="list-item"><div class="grow"><b>${esc(u.name)}</b><div class="small muted">學號 ${esc(u.studentId)}・${u.entryYear} 學年度入學・${esc(u.email)}・申請於 ${esc(u.createdAt)}</div></div><button class="btn small" data-action="ad-status" data-uid="${u.uid}" data-v="approved">允許</button><button class="btn ghost small" data-action="ad-status" data-uid="${u.uid}" data-v="rejected">拒絕</button></li>`).join('')}</ul>` : empty('目前沒有待核可的申請')}</div>`;
}

function content() {
  const { exams, notes, reviews } = A().pending;
  const years = Array.from({ length: 5 }, (_, i) => semYear(nowSemester()) - i);
  const ex = exams.map(e => `<li class="list-item col">
    <form data-form="ad-exam" data-id="${e.id}" class="row">
      <button type="button" class="exam-thumb" data-action="ad-view-exam" data-id="${e.id}" title="檢視考卷">${e.pageCount}<small>頁</small></button>
      <div class="field"><label>課程</label><select name="courseId" class="input">${S.catalog.courses.map(c => `<option value="${c.id}" ${c.id === e.courseId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div class="field"><label>學年度</label><select name="year" class="input">${years.map(y => `<option ${y === e.year ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
      <div class="field"><label>教授</label><input name="teacher" class="input" value="${esc(e.teacher)}" maxlength="10"></div>
      <div class="field"><label>類型</label><select name="examType" class="input">${EXAM_TYPES.map(t => `<option ${t === e.examType ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    </form>
    <div class="row between"><span class="small muted">上傳者 ${esc(userName(e.uploaderUid))}・${shareText(e.share, Object.fromEntries(A().users.map(u => [u.uid, u])))}${e.hasNotes ? '・附重點' : ''}</span>
      <span class="row"><button class="btn small" data-action="ad-exam" data-id="${e.id}" data-v="approved">通過</button><button class="btn ghost small" data-action="ad-exam" data-id="${e.id}" data-v="rejected">退回</button></span></div>
  </li>`).join('');
  const nt = notes.filter(n => !n.examId || !exams.some(e => e.id === n.examId)).map(n => `<li class="list-item col"><div class="small muted">${esc(courseName(n.courseId))}・${n.year} 學年度・上傳者 ${esc(userName(n.uploaderUid))}</div><p>${esc(n.text)}</p>
    <div class="row"><button class="btn small" data-action="ad-content" data-k="note" data-id="${n.id}" data-v="approved">通過</button><button class="btn ghost small" data-action="ad-content" data-k="note" data-id="${n.id}" data-v="rejected">退回</button></div></li>`).join('');
  const rv = reviews.map(r => `<li class="list-item col"><div class="small muted">${esc(courseName(r.courseId))}・${r.year} 學年度・${esc(r.teacher)}・評價者：<b>${esc(userName(r.ownerUid))}</b>（${r.reviewerEntryYear} 級・${esc(r.reviewerGrade)}・成績 ${esc(r.gradeLetter)}）</div>
    <div class="small">難易 ${r.ratings.difficulty}・收穫 ${r.ratings.gain}・甜度 ${r.ratings.sweet}・負擔 ${r.ratings.load}・建議 ${esc(r.suggestGrade)}</div><p>${esc(r.text)}</p>
    <div class="row"><button class="btn small" data-action="ad-content" data-k="review" data-id="${r.id}" data-v="approved">通過</button><button class="btn ghost small" data-action="ad-content" data-k="review" data-id="${r.id}" data-v="rejected">退回</button></div></li>`).join('');
  return `<div class="grid">
    <div class="card"><h2>考古題（${exams.length}）</h2>${ex ? `<ul class="list">${ex}</ul>` : empty('沒有待審核的考古題')}</div>
    <div class="card"><h2>學長姐重點（${notes.length}）</h2>${nt ? `<ul class="list">${nt}</ul>` : empty(notes.length ? '附在考古題上的重點會跟著考古題一起審核' : '沒有待審核的重點')}</div>
    <div class="card"><h2>課程評價（${reviews.length}）</h2>${rv ? `<ul class="list">${rv}</ul>` : empty('沒有待審核的評價')}</div>
  </div>`;
}

function data() {
  const a = A();
  const sems = [...new Set(S.catalog.offerings.map(o => o.semester))].sort().reverse();
  const offs = S.catalog.offerings.filter(o => o.semester === a.sem);
  return `<div class="grid">
    <div class="card"><h2>貼上學校開課資料（每學期更新用）</h2>
      <p class="small muted">到學校課程查詢系統或 Excel，把開課表格整個複製貼到下面（每行一門課：課號、課名、學分、必／選、上課時間、老師、教室，順序不拘）。上課時間可以寫「1:56 3:5」「一567」「週五5,6」。先按「預覽」核對，沒問題再按「套用」。同一門課同一學期會覆蓋舊的時段；網站沒有的課會自動新增。</p>
      <form data-form="ad-paste" class="stack">
        <div class="row"><div class="field"><label for="ad-paste-sem">學期</label><input id="ad-paste-sem" name="semester" class="input" value="${esc(a.sem)}" pattern="\\d{3}-[12]" required placeholder="115-2"></div></div>
        <textarea name="text" class="input" rows="6" required placeholder="GP3026	地震學	3	必	1:56 3:5	林彥宇	S-114"></textarea>
        <button class="btn">預覽</button>
      </form></div>
    <div class="card"><div class="card-head"><h2>課程</h2><button class="btn secondary small" data-action="ad-course-edit" data-id="">新增課程</button></div>
      ${filterBar('ad-courses', [['k', '類別', KINDS], ['g', '年級', GRADES]], '搜尋課名或課號')}
      ${byKind(S.catalog.courses, c => c, (c) => { const equivalents = equivalentCourseIds(c, S.courseMap); return `<li class="list-item" data-filter-item="${esc(c.name + ' ' + (c.code || '') + ' ' + c.id)}" data-f="${fTags(c)}"><div class="grow"><b>${esc(c.name)}</b><div class="small muted">${c.creditsUnknown ? '學分待確認' : c.credits + ' 學分'}・${TYPE_LABEL[c.type]}・建議 ${esc(c.grade)}${equivalents.length ? '・可抵用 ' + equivalents.map(courseName).join('、') : ''}</div></div><button class="btn ghost small" data-action="ad-course-edit" data-id="${c.id}">編輯</button></li>`; })}</div>
    <div class="card"><div class="card-head"><h2>各學期開課</h2><select class="input small-input" data-ad-sem aria-label="選擇學期">${sems.map(s => `<option ${s === a.sem ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      ${filterBar('ad-offs', [['k', '類別', KINDS], ['d', '星期', DAYS_OPT]], '搜尋課名、課號或老師')}
      ${offs.length ? byKind(offs, o => S.courseMap[o.courseId], o => `<li class="list-item" data-filter-item="${esc(courseName(o.courseId) + ' ' + (S.courseMap[o.courseId]?.code || '') + ' ' + o.teacher)}" data-f="${fTags(S.courseMap[o.courseId], o.slots.map(x => 'd:' + x.day))}"><div class="grow"><b>${esc(courseName(o.courseId))}</b><div class="small muted">${esc(o.teacher)}・${slotsText(o.slots)}${o.room ? '・' + esc(o.room) : ''}</div></div><button class="btn ghost small" data-action="ad-off-edit" data-id="${o.id}">編輯</button><button class="btn ghost small" data-action="ad-off-del" data-id="${o.id}">刪除</button></li>`) : '<p class="empty">這學期還沒有開課資料</p>'}
      <button class="btn secondary small" style="margin-top:12px" data-action="ad-off-edit" data-id="">新增 ${a.sem} 開課</button></div>
    <div class="card"><h2>學程與領域專長</h2><ul class="list">${S.catalog.programs.map(p => `<li class="list-item"><div class="grow"><b>${esc(p.name)}</b><div class="small muted">${p.kind}・需 ${p.need} 學分・${p.courses.map(courseName).join('、')}</div></div><button class="btn ghost small" data-action="ad-prog-edit" data-id="${p.id}">編輯</button></li>`).join('')}</ul></div>
    <div class="card"><div class="card-head"><h2>畢業門檻（依入學年度分版本）</h2><button class="btn secondary small" data-action="ad-grad-edit" data-y="">新增版本</button></div>
      <ul class="list">${Object.entries(S.catalog.graduation).sort((x, y) => y[0] - x[0]).map(([y, r]) => `<li class="list-item"><div class="grow"><b>${y} 學年度起入學</b><div class="small muted">總學分 ${r.total}・系必修 ${r.groups.required}・系選修 ${r.groups.elective}・通識 ${r.groups.general}</div></div><button class="btn ghost small" data-action="ad-grad-edit" data-y="${y}">編輯</button></li>`).join('')}</ul>
      <p class="small muted">系所修改規定時請新增新年度版本，不要覆蓋舊版本。</p></div>
  </div>`;
}

// 依類別分成可收合的群組（預設收起；搜尋或篩選時自動展開有結果的群組）
function byKind(items, courseOf, row) {
  return KINDS.map(([k, label]) => {
    const list = items.filter(x => kindOf(courseOf(x)) === k);
    return list.length ? `<details class="fold fgroup"><summary><b>${label}</b> <span class="small muted" data-gcount="${list.length} 門">${list.length} 門</span></summary><ul class="list">${list.map(row).join('')}</ul></details>` : '';
  }).join('');
}
// 勾選很多課程用：已勾的放最上面，其他依類別收合，可搜尋、可篩選
function chipPicker(key, name, courses, selected) {
  const chip = c => `<label class="chip" data-filter-item="${esc(c.name + ' ' + (c.code || '') + ' ' + c.id)}" data-f="${fTags(c)}"><input type="checkbox" name="${name}" value="${c.id}" ${selected.includes(c.id) ? 'checked' : ''}> ${esc(c.name)}</label>`;
  const on = courses.filter(c => selected.includes(c.id));
  return `<div data-froot>${filterBar(key, [['k', '類別', KINDS], ['g', '年級', GRADES]], '搜尋課名或課號')}
    <details class="fold fgroup" open><summary><b>已勾選</b> <span class="small muted" data-gcount="${on.length} 門">${on.length} 門</span></summary><div class="chips">${on.map(chip).join('') || '<span class="small muted">還沒有勾選</span>'}</div></details>
    ${KINDS.map(([k, label]) => { const list = courses.filter(c => kindOf(c) === k && !selected.includes(c.id)); return list.length ? `<details class="fold fgroup"><summary><b>${label}</b> <span class="small muted" data-gcount="${list.length} 門">${list.length} 門</span></summary><div class="chips">${list.map(chip).join('')}</div></details>` : ''; }).join('')}</div>`;
}

function reports() {
  const list = A().reports;
  return `<div class="card">${list.length ? `<ul class="list">${list.map(r => `<li class="list-item col">
    <div class="row between"><span><span class="tag">${esc(r.type)}</span> <span class="small muted">${esc(userName(r.uid))}・${PAGE_LABELS[r.page] || '其他頁面'}・${esc(r.createdAt)}</span></span></div>
    <p>${esc(r.text)}</p>
    <form data-form="ad-report" data-id="${r.id}" class="row"><div class="field"><label>狀態</label><select name="status" class="input">${REPORT_STATUS.map(s => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div><div class="field grow"><label>回覆</label><input name="reply" class="input" value="${esc(r.reply)}" maxlength="200"></div><button class="btn small" style="align-self:flex-end">更新</button></form>
  </li>`).join('')}</ul>` : empty('目前沒有回報')}</div>`;
}

// ---------- 使用情形 ----------
const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const lastDays = n => Array.from({ length: n }, (_, i) => dayKey(new Date(Date.now() - (n - 1 - i) * 864e5)));
const hm = m => m >= 60 ? `${Math.floor(m / 60)} 小時${m % 60 ? ` ${m % 60} 分` : ''}` : `${m} 分`;
const ago = ms => {
  if (!ms) return '從未使用';
  const m = Math.floor((Date.now() - ms) / 60000);
  return m < 5 ? '剛剛' : m < 60 ? `${m} 分鐘前` : m < 1440 ? `${Math.floor(m / 60)} 小時前` : `${Math.floor(m / 1440)} 天前`;
};
function usage() {
  const a = A(); const n = a.usageDays || 7; const days = lastDays(n); const spark = lastDays(14);
  const people = a.users.filter(u => u.status === 'approved' && u.role !== 'guest');
  const recs = new Map((a.usage || []).map(r => [r.uid, r]));
  const rows = people.map(u => {
    const r = recs.get(u.uid) || {}; const d = r.d || {};
    const m = days.reduce((s, k) => s + (d[k]?.m || 0), 0), e = days.reduce((s, k) => s + (d[k]?.e || 0), 0);
    const activeDays = days.filter(k => d[k]?.m || d[k]?.e).length;
    return { u, r, m, e, activeDays, bars: spark.map(k => d[k]?.m || 0) };
  }).sort((x, y) => y.m - x.m || y.e - x.e || (y.r.last || 0) - (x.r.last || 0));
  const act = rows.filter(x => x.m || x.e);
  const tot = act.reduce((s, x) => s + x.m, 0), totE = act.reduce((s, x) => s + x.e, 0);
  const max = Math.max(1, ...rows.flatMap(x => x.bars));
  return `<div class="card">
    <div class="row between"><p class="small muted" style="margin:0">從 2026/12/23 開始記錄。畫面開著、而且 5 分鐘內有操作才算使用時間；訪客不記錄。只有管理員看得到。</p>
      <div class="seg" role="group" aria-label="期間">${[7, 30].map(k => `<button class="${n === k ? 'on' : ''}" data-action="ad-usage-days" data-v="${k}" aria-pressed="${n === k}">最近 ${k} 天</button>`).join('')}</div></div>
    <div class="usage-sum">
      <div><b>${act.length}</b><span>位有使用（共 ${people.length} 位）</span></div>
      <div><b>${hm(tot)}</b><span>總使用時間</span></div>
      <div><b>${totE}</b><span>次開啟考古題</span></div>
    </div>
    <ul class="list usage-list">${rows.map(({ u, r, m, e, activeDays, bars }) => `<li class="list-item ${m || e ? '' : 'idle'}">
      <div class="grow"><b>${esc(u.name || '（未填姓名）')}</b> <span class="small muted">${esc(u.studentId || '')}${u.entryYear ? `・${u.entryYear} 級` : ''}</span>
        <div class="small">${m || e ? `使用 ${hm(m)}・看考古題 ${e} 次・${activeDays} 天有來` : '這段期間沒有使用'}</div>
        <div class="small muted">累計 ${hm(r.minutes || 0)}・考古題 ${r.exams || 0} 次・最後使用：${ago(r.last)}${r.lastExam ? `・最近看：${esc(r.lastExam)}` : ''}</div></div>
      <div class="spark" title="最近 14 天每天的使用分鐘" aria-label="最近 14 天使用分鐘：${bars.join('、')}">${bars.map(v => `<i style="height:${v ? Math.max(8, Math.round(v / max * 100)) : 2}%"></i>`).join('')}</div>
    </li>`).join('')}</ul>
  </div>`;
}

function users() {
  const list = A().users.filter(u => u.status === 'approved' && u.role !== 'guest');
  const guests = A().users.filter(u => u.role === 'guest').length;
  const admins = list.filter(u => u.role === 'admin').length;
  return `<div class="card">
    <p class="small muted">共 ${list.length} 位使用者${guests ? `，另有 ${guests} 位訪客正在使用（1 小時後自動刪除）` : ''}。「踢出」會讓對方馬上不能使用網站，資料保留；對方重新申請時你會收到通知。</p>
    <p class="small muted">目前 ${admins} 位管理員。系統至少要保留 2 位管理員，只剩 2 位時無法移除任何一位的管理員身分；要卸任請用「移交我的權限」。</p>
    <ul class="list">${list.map(u => `<li class="list-item"><div class="grow"><b>${esc(u.name)}${u.uid === uid() ? '（我）' : ''}</b><div class="small muted">${u.entryYear} 級・${esc(u.studentId)}・${esc(u.email)}</div></div>
      <select class="input small-input" data-ad-role="${u.uid}" aria-label="${esc(u.name)} 的角色">${Object.entries(ROLE_LABEL).map(([k, l]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      ${u.uid !== uid() && u.role !== 'admin' ? `<button class="btn ghost small" data-action="ad-transfer" data-uid="${u.uid}">移交我的權限</button><button class="btn ghost small danger-text" data-action="ad-kick" data-uid="${u.uid}">踢出</button>` : ''}</li>`).join('')}</ul>
  </div>`;
}

// ---------- 編輯視窗 ----------
const DAYS = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 7 };
function parseSlots(text) {
  const out = [];
  const re = /週([一二三四五六日])\s*(\d{1,2}:\d{2})\s*[-~～]\s*(\d{1,2}:\d{2})/g;
  let m;
  while ((m = re.exec(text))) out.push({ day: DAYS[m[1]], start: m[2].padStart(5, '0'), end: m[3].padStart(5, '0') });
  return out;
}

function courseEdit(id) {
  const c = S.courseMap[id] || { id: '', name: '', credits: 3, type: 'elective', grade: '', prereq: '', equivalents: [], tags: [], terms: [1, 2] };
  openModal(`${modalHead(id ? `編輯 ${c.name}` : '新增課程')}
    <form data-form="ad-course" data-id="${esc(id)}">
      <div class="row"><div class="field"><label>課程代碼（英文）</label><input name="id" class="input" value="${esc(c.id)}" ${id ? 'readonly' : 'required pattern="[a-z0-9-]+"'}></div><div class="field"><label>課名</label><input name="name" class="input" value="${esc(c.name)}" required></div></div>
      <div class="row"><div class="field"><label>學分</label><input name="credits" type="number" min="0" max="6" class="input" value="${c.credits}"></div><div class="field"><label>類別</label><select name="type" class="input">${Object.entries(TYPE_LABEL).map(([k, l]) => `<option value="${k}" ${c.type === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div><div class="field"><label>建議年級</label><input name="grade" class="input" value="${esc(c.grade)}"></div></div>
      <div class="field"><label>先備能力</label><input name="prereq" class="input" value="${esc(c.prereq)}"></div>
      <div class="field"><label>可互相抵用的課程</label>${chipPicker('ad-eq', 'equivalents', S.catalog.courses.filter(x => x.id !== c.id), c.equivalents)}</div>
      <button class="btn block">儲存</button>
    </form>`, true);
}

function offeringEdit(id) {
  const a = A();
  const o = S.catalog.offerings.find(x => x.id === id) || { courseId: '', semester: a.sem, teacher: '', slots: [], room: '' };
  openModal(`${modalHead(id ? `編輯 ${o.semester} ${courseName(o.courseId)}` : `新增 ${a.sem} 開課`)}
    <form data-form="ad-offering">
      <input type="hidden" name="semester" value="${esc(o.semester)}">
      <div class="field"><label>課程</label><select name="courseId" class="input" ${id ? 'disabled' : ''} required>${S.catalog.courses.map(c => `<option value="${c.id}" ${c.id === o.courseId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>${id ? `<input type="hidden" name="courseId" value="${esc(o.courseId)}">` : ''}</div>
      <div class="row"><div class="field"><label>授課教授</label><input name="teacher" class="input" value="${esc(o.teacher)}" required></div><div class="field"><label>教室</label><input name="room" class="input" value="${esc(o.room)}"></div></div>
      <div class="field"><label>上課時段</label><input name="slots" class="input" value="${esc(slotsText(o.slots))}" placeholder="例如：週一 14:00-17:00、週三 08:00-10:00" required></div>
      <button class="btn block">儲存</button>
    </form>`);
}

function programEdit(id) {
  const p = S.catalog.programs.find(x => x.id === id);
  openModal(`${modalHead(`編輯 ${p.name}`)}
    <form data-form="ad-program" data-id="${p.id}">
      <div class="row"><div class="field"><label>名稱</label><input name="name" class="input" value="${esc(p.name)}" required></div><div class="field"><label>需要學分</label><input name="need" type="number" min="1" class="input" value="${p.need}"></div></div>
      <div class="field"><label>可採計課程</label>${chipPicker('ad-prog', 'courses', S.catalog.courses, p.courses)}</div>
      <button class="btn block">儲存</button>
    </form>`, true);
}

function gradEdit(y) {
  const r = S.catalog.graduation[y] || { total: 128, groups: { required: 48, elective: 40, general: 28 } };
  openModal(`${modalHead(y ? `編輯 ${y} 學年度版本` : '新增畢業門檻版本')}
    <form data-form="ad-grad" data-edit-year="${esc(y || '')}">
      <div class="field"><label>適用入學學年度（含之後）</label><input name="year" type="number" class="input" value="${y || semYear(nowSemester())}" ${y ? 'readonly' : ''} required></div>
      <div class="row"><div class="field"><label>總學分</label><input name="total" type="number" class="input" value="${r.total}"></div><div class="field"><label>系必修</label><input name="required" type="number" class="input" value="${r.groups.required}"></div><div class="field"><label>系選修</label><input name="elective" type="number" class="input" value="${r.groups.elective}"></div><div class="field"><label>通識</label><input name="general" type="number" class="input" value="${r.groups.general}"></div></div>
      <button class="btn block">儲存</button>
    </form>`);
}

async function reload() { await preload(new URLSearchParams()); await refresh.catalog(); await refresh.exams(); await refresh.reviews(); core.render(); }

export const actions = {
  'ad-usage-days'(el) { A().usageDays = Number(el.dataset.v); core.render(); },
  async 'ad-paste-apply'(el) {
    const { sem, rows } = A().paste || {};
    const ok = (rows || []).filter(r => !r.error);
    if (!ok.length) return;
    el.disabled = true;
    let added = 0;
    for (const r of ok) {
      let id = r.courseId;
      if (!id) {
        id = (r.code || ('c-' + Date.now().toString(36) + added)).toLowerCase();
        const type = /^(CC|GS)/.test(r.code) ? 'general' : r.kind === '必' ? 'required' : r.kind === '通' ? 'general' : 'elective';
        await db.adminSaveCourse(uid(), applyGeRule({ id, name: r.name, code: r.code, credits: r.credits ?? 0, creditsUnknown: r.credits === null, type, category: '系選修', grade: '不限', terms: [Number(sem.slice(-1))], coreGroup: '', tags: [], equivalents: [], prereq: '' }));
        added++;
      }
      await db.adminSaveOffering(uid(), { courseId: id, semester: sem, teacher: r.teacher || '待公告', room: r.room || '', slots: r.slots });
    }
    closeModal(); toast(`已更新 ${sem} 的 ${ok.length} 門課${added ? `（新增 ${added} 門課程）` : ''}`);
    A().sem = sem; await reload();
  },
  async 'ad-official'(el) {
    if (!await ask('要匯入（或更新）地科系 111～115 學年度應修科目表與領域專長模組嗎？（課程、畢業門檻、學程，以及示範開課時段）')) return;
    const label = el.textContent;
    el.disabled = true; el.textContent = '匯入中…';
    try {
      const n = await db.adminImportOfficial(uid());
      toast(`已匯入 ${n} 筆官方資料`);
      await reload();
    } finally { el.disabled = false; el.textContent = label; }
  },
  async 'ad-seed'(el) {
    if (!db.adminImportSeed) return;
    if (!await ask('要匯入示範資料嗎？（課程、開課時段、學程、畢業門檻、示範考古題與評價）')) return;
    const label = el.textContent;
    el.disabled = true; el.textContent = '匯入中…';
    try {
      const n = await db.adminImportSeed(uid());
      toast(`已匯入 ${n} 筆示範資料`);
      await reload();
    } finally { el.disabled = false; el.textContent = label; }
  },
  async 'ad-news-del'(el) {
    const n = (S.announcements || []).find(x => x.id === el.dataset.id);
    if (!n || !await ask(`刪除公告「${n.title}」？刪除後大家都看不到了。`)) return;
    await db.adminDeleteAnnouncement(uid(), n.id);
    S.announcements = await db.listAnnouncements().catch(() => []);
    toast('已刪除公告'); core.render();
  },
  async 'ad-kick'(el) {
    const t = A().users.find(u => u.uid === el.dataset.uid);
    if (!t || !await ask(`把「${t.name}」（${t.studentId}）踢出？對方會馬上不能使用網站。`)) return;
    await db.adminSetStatus(uid(), t.uid, 'rejected');
    toast(`已踢出 ${t.name}`);
    await reload();
  },
  async 'ad-status'(el) {
    await db.adminSetStatus(uid(), el.dataset.uid, el.dataset.v);
    toast(el.dataset.v === 'approved' ? '已允許，對方重新進入後即可開始新手設定' : '已拒絕');
    await reload();
  },
  async 'ad-exam'(el) {
    const form = document.querySelector(`form[data-form="ad-exam"][data-id="${el.dataset.id}"]`);
    const fd = new FormData(form);
    await db.adminSetContent(uid(), 'exam', el.dataset.id, { status: el.dataset.v, courseId: fd.get('courseId'), year: Number(fd.get('year')), teacher: fd.get('teacher').trim(), examType: fd.get('examType') });
    toast(el.dataset.v === 'approved' ? '已通過，考古題已公開' : '已退回');
    await reload();
  },
  async 'ad-content'(el) {
    await db.adminSetContent(uid(), el.dataset.k, el.dataset.id, { status: el.dataset.v });
    toast(el.dataset.v === 'approved' ? '已通過並公開' : '已退回');
    await reload();
  },
  async 'ad-view-exam'(el) {
    const pages = await db.getExamPages(uid(), el.dataset.id);
    openModal(`${modalHead('檢視待審核考卷')}<div class="pages">${pages.map((s, i) => `<img src="${s}" alt="第 ${i + 1} 頁">`).join('')}</div>`, true);
  },
  'ad-course-edit'(el) { courseEdit(el.dataset.id); },
  'ad-off-edit'(el) { offeringEdit(el.dataset.id); },
  async 'ad-off-del'(el) { if (!await ask('確定刪除這筆開課資料？')) return; await db.adminDeleteOffering(uid(), el.dataset.id); toast('已刪除'); await reload(); },
  'ad-prog-edit'(el) { programEdit(el.dataset.id); },
  'ad-grad-edit'(el) { gradEdit(el.dataset.y); },
  async 'ad-transfer'(el) {
    const name = userName(el.dataset.uid);
    if (!await ask(`確定把管理員權限移交給 ${name}？移交後你會變成一般學生，無法再進入管理後台。`)) return;
    try { await db.adminTransfer(uid(), el.dataset.uid); } catch (e) { toast(e.message); return; }
    await loadUser();
    toast(`已移交給 ${name}`);
    core.go('home');
  }
};

// 貼上開課資料：比對課號（沒有課號就比課名），回傳預覽用的列
function matchPasted(rows) {
  const byCode = new Map(S.catalog.courses.filter(c => c.code).map(c => [c.code.toUpperCase(), c]));
  const norm = t => String(t || '').replace(/[\s　]/g, '');
  return rows.map(r => {
    const c = (r.code && byCode.get(r.code)) || S.catalog.courses.find(x => norm(x.name) === norm(r.name));
    return { ...r, courseId: c?.id || '', isNew: !c };
  });
}
export const forms = {
  'ad-paste'(fd) {
    const sem = fd.get('semester').trim();
    const rows = matchPasted(parseOfferingLines(fd.get('text')));
    A().paste = { sem, rows };
    const ok = rows.filter(r => !r.error);
    openModal(`${modalHead(`預覽 ${sem} 開課資料`)}
      <p class="small">看得懂 ${ok.length} 行${rows.length - ok.length ? `，<b class="danger-text">${rows.length - ok.length} 行看不懂（不會套用）</b>` : ''}${ok.filter(r => r.isNew).length ? `；其中 ${ok.filter(r => r.isNew).length} 門是網站沒有的課，會新增` : ''}。</p>
      <ul class="list">${rows.map(r => `<li class="list-item"><div class="grow"><b>${esc(r.isNew ? r.name : courseName(r.courseId))}</b> <span class="small muted">${esc(r.code)}</span>${r.isNew && !r.error ? ' <span class="tag amber">新課程</span>' : ''}
        <div class="small ${r.error ? 'danger-text' : 'muted'}">${r.error ? esc(r.error) + '：' + esc(r.raw) : `${slotsText(r.slots)}${r.teacher ? '・' + esc(r.teacher) : ''}${r.room ? '・' + esc(r.room) : ''}${r.credits !== null ? '・' + r.credits + ' 學分' : ''}`}</div></div></li>`).join('')}</ul>
      <button class="btn block" data-action="ad-paste-apply" ${ok.length ? '' : 'disabled'}>套用這 ${ok.length} 門課</button>`, true);
  },
  async 'ad-news'(fd) {
    const title = fd.get('title').trim(), body = fd.get('body').trim();
    if (!title || !body) { toast('請填標題和內容'); return; }
    await db.adminAddAnnouncement(uid(), { title, body, pinned: fd.get('pinned') === 'on' });
    S.announcements = await db.listAnnouncements().catch(() => []);
    try { localStorage.setItem('dike-ann-seen', String(Date.now())); } catch { /* 自己發的不用再跳出 */ }
    toast('公告已發布'); core.render();
  },
  async 'ad-course'(fd, form) {
    const id = form.dataset.id || fd.get('id').trim();
    if (!form.dataset.id && S.courseMap[id]) { toast('課程代碼已存在'); return; }
    await db.adminSaveCourse(uid(), applyGeRule({ ...(S.courseMap[id] || { tags: [], terms: [1, 2] }), id, name: fd.get('name').trim(), credits: Number(fd.get('credits')), creditsUnknown: false, type: fd.get('type'), grade: fd.get('grade').trim(), prereq: fd.get('prereq').trim(), equivalents: fd.getAll('equivalents') }));
    closeModal(); toast('已儲存課程'); await reload();
  },
  async 'ad-offering'(fd) {
    const slots = parseSlots(fd.get('slots'));
    if (!slots.length) { toast('時段格式：週一 14:00-17:00，多個用頓號分開'); return; }
    await db.adminSaveOffering(uid(), { courseId: fd.get('courseId'), semester: fd.get('semester'), teacher: fd.get('teacher').trim(), room: fd.get('room').trim(), slots });
    closeModal(); toast('已儲存開課資料'); await reload();
  },
  async 'ad-program'(fd, form) {
    const p = S.catalog.programs.find(x => x.id === form.dataset.id);
    await db.adminSaveProgram(uid(), { ...p, name: fd.get('name').trim(), need: Number(fd.get('need')), courses: fd.getAll('courses') });
    closeModal(); toast('已儲存學程'); await reload();
  },
  async 'ad-grad'(fd, form) {
    const year = Number(fd.get('year'));
    if (!Number.isInteger(year) || year < 1) { toast('請輸入有效的入學學年度'); return; }
    if (!form.dataset.editYear && S.catalog.graduation[year]) { toast(`${year} 學年度已經有版本，請回列表編輯原本的版本。`); return; }
    await db.adminSaveGraduation(uid(), year, { total: Number(fd.get('total')), groups: { required: Number(fd.get('required')), elective: Number(fd.get('elective')), general: Number(fd.get('general')) } });
    closeModal(); toast('已儲存畢業門檻'); await reload();
  },
  async 'ad-report'(fd, form) {
    await db.adminUpdateReport(uid(), form.dataset.id, { status: fd.get('status'), reply: fd.get('reply').trim() });
    toast('已更新回報'); await reload();
  }
};

export const change = {
  async 'ad-role'(el) {
    const target = el.dataset.adRole;
    try { await db.adminSetRole(uid(), target, el.value); toast('已更新角色'); }
    catch (e) { toast(e.message); }
    await loadUser();
    if (S.user.role !== 'admin') { core.go('home'); return; }
    await reload();
  },
  'ad-sem'(el) { A().sem = el.value; core.render(); },
  // 批次匯入：zip／資料夾／散檔都可以；可同時含好幾批的 manifest.json
  async 'ad-batch'(el) {
    const files = [...el.files];
    el.value = '';
    const out = document.getElementById('batch-progress');
    const say = t => { if (out) out.textContent = t; };
    if (!files.length) return;
    const pages = {}; const manifests = [];
    try {
      say('讀取檔案中…');
      for (const f of files) {
        if (/\.zip$/i.test(f.name)) {
          for (const entry of await readZip(f)) {
            const base = entry.name.split('/').pop();
            if (base === 'manifest.json') manifests.push(JSON.parse(await entry.text()));
            else if (/\.jpe?g$/i.test(base)) pages[base] = () => entry.blob();
          }
        } else if (f.name === 'manifest.json') manifests.push(JSON.parse(await f.text()));
        else if (/\.jpe?g$/i.test(f.name)) pages[f.name] = () => Promise.resolve(f);
      }
    } catch (e) { say('檔案讀不開：' + e.message); return; }
    if (!manifests.length) { say('這些檔案裡沒有 manifest.json。請選 Claude 打包的 zip（第 1 個 zip 裡有清單），或選整個資料夾。'); return; }
    // 同一批分成好幾個 zip 時，清單只在其中一個；全部合併
    const exams = []; const courses = {};
    manifests.forEach(m => { (m.exams || []).forEach(e => exams.push(e)); (m.courses || []).forEach(c => { courses[c.id] = c; }); });
    const ready = exams.filter(e => e.pages.every(n => pages[n]));
    const lacking = exams.length - ready.length;
    if (!ready.length) { say(`清單有 ${exams.length} 份，但對應的圖片都還沒選到。請把同一批的 zip 全部一起選。`); return; }
    el.disabled = true;
    try {
      // 課程資料：缺的先用新版應修科目表補，再用清單附的課程資料補，最後才用課號當名稱
      let unknown = [...new Set(ready.map(e => e.courseId))].filter(id => !S.courseMap[id]);
      if (unknown.length && db.adminImportOfficial) { say('更新課程資料…'); await db.adminImportOfficial(uid()); await refresh.catalog(); unknown = unknown.filter(id => !S.courseMap[id]); }
      if (unknown.length && db.adminUpsertCourses) {
        await db.adminUpsertCourses(uid(), unknown.map(id => courses[id] || { id, name: id, code: '', credits: 0, creditsUnknown: true, type: 'elective', category: '其他課程', grade: '', terms: [1, 2], coreGroup: '', tags: [], equivalents: [], prereq: '', order: 999 }));
        await refresh.catalog();
      }
      const toDataURL = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
      const readPage = async name => toDataURL(await pages[name]());
      const r = await db.adminImportExams(uid(), { exams: ready }, readPage, (d, t, st) => say(`匯入中… ${d} / ${t} 份（新匯入 ${st.added}、已存在跳過 ${st.skipped}${st.failed.length ? '、失敗 ' + st.failed.length : ''}）`));
      await refresh.exams();
      const msg = `完成：新匯入 ${r.added} 份、已存在跳過 ${r.skipped} 份` + (r.failed.length ? `、失敗 ${r.failed.length} 份（再選一次同樣的檔案就會重試）` : '') + (lacking ? `；另有 ${lacking} 份缺圖片沒匯入，請把同一批的 zip 全部選上` : '');
      say(msg); toast(msg);
    } catch (e) { say('匯入中斷：' + e.message + '（再選一次同樣的檔案，會從斷掉的地方接著做）'); }
    el.disabled = false;
  }
};
