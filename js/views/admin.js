// F02 註冊核可、F17 管理後台（內容審核、官方資料、問題回報、使用者與管理員傳承）
import { db } from '../services/index.js';
import { S, refresh, loadUser, courseName, nowSemester, selectSemester } from '../state.js';
import { esc, toast, openModal, closeModal, modalHead, empty } from '../ui.js';
import { TYPE_LABEL, EXAM_TYPES, slotsText, semYear } from '../logic/schedule.js';
import { shareText, ROLE_LABEL, REPORT_STATUS } from '../logic/share.js';
import { core } from '../core.js';

const TABS = [['overview', '總覽'], ['apply', '註冊申請'], ['content', '內容審核'], ['data', '官方資料'], ['reports', '問題回報'], ['users', '使用者管理']];
const A = () => S.ui.admin || (S.ui.admin = { tab: 'overview', sem: selectSemester() });
const uid = () => S.account.uid;

export async function preload(params) {
  const a = A();
  if (params.get('tab')) a.tab = params.get('tab');
  const [ov, users, pending, reports] = await Promise.all([db.adminOverview(uid()), db.adminListUsers(uid()), db.adminPending(uid()), db.adminListReports(uid())]);
  Object.assign(a, { ov, users, pending, reports });
}

const userName = id => A().users.find(u => u.uid === id)?.name || '（未知）';

export function render() {
  const a = A();
  const tabs = `<div class="tabs admin-tabs">${TABS.map(([k, l]) => `<a class="tab ${a.tab === k ? 'on' : ''}" href="#/admin?tab=${k}">${l}${k === 'apply' && a.ov.pendingUsers ? ` <span class="badge">${a.ov.pendingUsers}</span>` : ''}${k === 'content' && a.ov.pendingContent ? ` <span class="badge">${a.ov.pendingContent}</span>` : ''}${k === 'reports' && a.ov.openReports ? ` <span class="badge">${a.ov.openReports}</span>` : ''}</a>`).join('')}</div>`;
  const body = { overview, apply, content, data, reports, users }[a.tab]();
  return `<div class="page-head"><div><h1>管理後台</h1><p class="muted">只有管理員看得到這一頁</p></div></div>${tabs}${body}`;
}

function overview() {
  const o = A().ov;
  const tile = (n, l, tab) => `<a class="card stat" href="#/admin?tab=${tab}"><b>${n}</b><span>${l}</span></a>`;
  const canImport = !!db.adminImportOfficial;
  const seed = !canImport ? '' : !o.catalogEmpty ? `<div class="card" style="margin-bottom:20px"><div class="row between"><div><h2>應修科目表與領域專長</h2><p class="small muted">已匯入。科目表或領域專長模組有更新時，可以重新匯入（會覆蓋同名課程與學程，不影響考古題、評價與使用者資料）。</p></div><button class="btn secondary" data-action="ad-official">重新匯入</button></div></div>` : `<div class="card hero" style="margin-bottom:20px"><h2>還沒有官方資料</h2><p>匯入地科系 111～115 學年度入學適用的應修科目表：課程、學分、必選修類別、核心選修領域、各入學年度畢業門檻與學程。各學期上課時段學校尚未公告，會先放示範時段（教授標示「待公告」），之後到「官方資料」修改。</p><button class="btn" data-action="ad-official">匯入應修科目表</button></div>`;
  const batch = canImport ? `<div class="card" style="margin-bottom:20px"><h2>批次匯入考古題</h2><p class="small muted">選擇整理好的資料夾裡「全部」檔案（manifest.json 與所有圖片，可用 Ctrl＋A 全選）。匯入的考古題會直接公開給所有已核可的同學；同一份重複匯入會覆蓋，不會重複。</p>
      <label class="btn secondary">選擇檔案<input type="file" multiple accept=".json,.jpg,.jpeg,image/jpeg,application/json" data-ad-batch hidden></label>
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
    <div class="card"><div class="card-head"><h2>課程</h2><button class="btn secondary small" data-action="ad-course-edit" data-id="">新增課程</button></div>
      <ul class="list">${S.catalog.courses.map(c => `<li class="list-item"><div class="grow"><b>${esc(c.name)}</b><div class="small muted">${c.creditsUnknown ? '學分待確認' : c.credits + ' 學分'}・${TYPE_LABEL[c.type]}・建議 ${esc(c.grade)}${c.equivalents.length ? '・可抵用 ' + c.equivalents.map(courseName).join('、') : ''}</div></div><button class="btn ghost small" data-action="ad-course-edit" data-id="${c.id}">編輯</button></li>`).join('')}</ul></div>
    <div class="card"><div class="card-head"><h2>各學期開課</h2><select class="input small-input" data-ad-sem aria-label="選擇學期">${sems.map(s => `<option ${s === a.sem ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <ul class="list">${offs.map(o => `<li class="list-item"><div class="grow"><b>${esc(courseName(o.courseId))}</b><div class="small muted">${esc(o.teacher)}・${slotsText(o.slots)}${o.room ? '・' + esc(o.room) : ''}</div></div><button class="btn ghost small" data-action="ad-off-edit" data-id="${o.id}">編輯</button><button class="btn ghost small" data-action="ad-off-del" data-id="${o.id}">刪除</button></li>`).join('') || '<li class="empty">這學期還沒有開課資料</li>'}</ul>
      <button class="btn secondary small" style="margin-top:12px" data-action="ad-off-edit" data-id="">新增 ${a.sem} 開課</button></div>
    <div class="card"><h2>學程與領域專長</h2><ul class="list">${S.catalog.programs.map(p => `<li class="list-item"><div class="grow"><b>${esc(p.name)}</b><div class="small muted">${p.kind}・需 ${p.need} 學分・${p.courses.map(courseName).join('、')}</div></div><button class="btn ghost small" data-action="ad-prog-edit" data-id="${p.id}">編輯</button></li>`).join('')}</ul></div>
    <div class="card"><div class="card-head"><h2>畢業門檻（依入學年度分版本）</h2><button class="btn secondary small" data-action="ad-grad-edit" data-y="">新增版本</button></div>
      <ul class="list">${Object.entries(S.catalog.graduation).sort((x, y) => y[0] - x[0]).map(([y, r]) => `<li class="list-item"><div class="grow"><b>${y} 學年度起入學</b><div class="small muted">總學分 ${r.total}・系必修 ${r.groups.required}・系選修 ${r.groups.elective}・通識 ${r.groups.general}</div></div><button class="btn ghost small" data-action="ad-grad-edit" data-y="${y}">編輯</button></li>`).join('')}</ul>
      <p class="small muted">系所修改規定時請新增新年度版本，不要覆蓋舊版本。</p></div>
  </div>`;
}

function reports() {
  const list = A().reports;
  return `<div class="card">${list.length ? `<ul class="list">${list.map(r => `<li class="list-item col">
    <div class="row between"><span><span class="tag">${esc(r.type)}</span> <span class="small muted">${esc(userName(r.uid))}・頁面 ${esc(r.page)}・${esc(r.createdAt)}</span></span></div>
    <p>${esc(r.text)}</p>
    <form data-form="ad-report" data-id="${r.id}" class="row"><div class="field"><label>狀態</label><select name="status" class="input">${REPORT_STATUS.map(s => `<option ${s === r.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div><div class="field grow"><label>回覆</label><input name="reply" class="input" value="${esc(r.reply)}" maxlength="200"></div><button class="btn small" style="align-self:flex-end">更新</button></form>
  </li>`).join('')}</ul>` : empty('目前沒有回報')}</div>`;
}

function users() {
  const list = A().users.filter(u => u.status === 'approved');
  const admins = list.filter(u => u.role === 'admin').length;
  return `<div class="card">
    <p class="small muted">目前 ${admins} 位管理員。系統至少要保留 2 位管理員，只剩 2 位時無法移除任何一位的管理員身分；要卸任請用「移交我的權限」。</p>
    <ul class="list">${list.map(u => `<li class="list-item"><div class="grow"><b>${esc(u.name)}${u.uid === uid() ? '（我）' : ''}</b><div class="small muted">${u.entryYear} 級・${esc(u.studentId)}・${esc(u.email)}</div></div>
      <select class="input small-input" data-ad-role="${u.uid}" aria-label="${esc(u.name)} 的角色">${Object.entries(ROLE_LABEL).map(([k, l]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      ${u.uid !== uid() && u.role !== 'admin' ? `<button class="btn ghost small" data-action="ad-transfer" data-uid="${u.uid}">移交我的權限</button>` : ''}</li>`).join('')}</ul>
  </div>`;
}

// ---------- 編輯視窗 ----------
const DAYS = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5 };
function parseSlots(text) {
  const out = [];
  const re = /週([一二三四五])\s*(\d{1,2}:\d{2})\s*[-~～]\s*(\d{1,2}:\d{2})/g;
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
      <div class="field"><label>可互相抵用的課程</label><div class="chips">${S.catalog.courses.filter(x => x.id !== c.id).map(x => `<label class="chip"><input type="checkbox" name="equivalents" value="${x.id}" ${c.equivalents.includes(x.id) ? 'checked' : ''}> ${esc(x.name)}</label>`).join('')}</div></div>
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
      <div class="field"><label>可採計課程</label><div class="chips">${S.catalog.courses.map(c => `<label class="chip"><input type="checkbox" name="courses" value="${c.id}" ${p.courses.includes(c.id) ? 'checked' : ''}> ${esc(c.name)}</label>`).join('')}</div></div>
      <button class="btn block">儲存</button>
    </form>`, true);
}

function gradEdit(y) {
  const r = S.catalog.graduation[y] || { total: 128, groups: { required: 48, elective: 40, general: 28 } };
  openModal(`${modalHead(y ? `編輯 ${y} 學年度版本` : '新增畢業門檻版本')}
    <form data-form="ad-grad">
      <div class="field"><label>適用入學學年度（含之後）</label><input name="year" type="number" class="input" value="${y || semYear(nowSemester())}" ${y ? 'readonly' : ''} required></div>
      <div class="row"><div class="field"><label>總學分</label><input name="total" type="number" class="input" value="${r.total}"></div><div class="field"><label>系必修</label><input name="required" type="number" class="input" value="${r.groups.required}"></div><div class="field"><label>系選修</label><input name="elective" type="number" class="input" value="${r.groups.elective}"></div><div class="field"><label>通識</label><input name="general" type="number" class="input" value="${r.groups.general}"></div></div>
      <button class="btn block">儲存</button>
    </form>`);
}

async function reload() { await preload(new URLSearchParams()); await refresh.catalog(); await refresh.exams(); await refresh.reviews(); core.render(); }

export const actions = {
  async 'ad-official'(el) {
    if (!confirm('要匯入（或更新）地科系 111～115 學年度應修科目表與領域專長模組嗎？（課程、畢業門檻、學程，以及示範開課時段）')) return;
    el.disabled = true; el.textContent = '匯入中…';
    const n = await db.adminImportOfficial(uid());
    await refresh.catalog();
    toast(`已匯入 ${n} 筆官方資料`);
    await reload();
  },
  async 'ad-seed'(el) {
    if (!db.adminImportSeed) return;
    if (!confirm('要匯入示範資料嗎？（課程、開課時段、學程、畢業門檻、示範考古題與評價）')) return;
    el.disabled = true; el.textContent = '匯入中…';
    const n = await db.adminImportSeed(uid());
    await refresh.catalog(); await refresh.exams(); await refresh.reviews();
    toast(`已匯入 ${n} 筆示範資料`);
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
  async 'ad-off-del'(el) { if (!confirm('確定刪除這筆開課資料？')) return; await db.adminDeleteOffering(uid(), el.dataset.id); toast('已刪除'); await reload(); },
  'ad-prog-edit'(el) { programEdit(el.dataset.id); },
  'ad-grad-edit'(el) { gradEdit(el.dataset.y); },
  async 'ad-transfer'(el) {
    const name = userName(el.dataset.uid);
    if (!confirm(`確定把管理員權限移交給 ${name}？移交後你會變成一般學生，無法再進入管理後台。`)) return;
    try { await db.adminTransfer(uid(), el.dataset.uid); } catch (e) { toast(e.message); return; }
    await loadUser();
    toast(`已移交給 ${name}`);
    core.go('home');
  }
};

export const forms = {
  async 'ad-course'(fd, form) {
    const id = form.dataset.id || fd.get('id').trim();
    if (!form.dataset.id && S.courseMap[id]) { toast('課程代碼已存在'); return; }
    await db.adminSaveCourse(uid(), { ...(S.courseMap[id] || { tags: [], terms: [1, 2] }), id, name: fd.get('name').trim(), credits: Number(fd.get('credits')), creditsUnknown: false, type: fd.get('type'), grade: fd.get('grade').trim(), prereq: fd.get('prereq').trim(), equivalents: fd.getAll('equivalents') });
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
  async 'ad-grad'(fd) {
    await db.adminSaveGraduation(uid(), Number(fd.get('year')), { total: Number(fd.get('total')), groups: { required: Number(fd.get('required')), elective: Number(fd.get('elective')), general: Number(fd.get('general')) } });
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
  // 批次匯入考古題：讀 manifest.json，再依序把每頁圖片寫進資料庫
  async 'ad-batch'(el) {
    const files = [...el.files];
    const out = document.getElementById('batch-progress');
    const say = t => { if (out) out.textContent = t; };
    const mf = files.find(f => f.name === 'manifest.json');
    if (!mf) { toast('沒有找到 manifest.json，請選擇資料夾裡的全部檔案'); return; }
    const manifest = JSON.parse(await mf.text());
    const byName = Object.fromEntries(files.map(f => [f.name, f]));
    const missing = manifest.exams.flatMap(m => m.pages).filter(n => !byName[n]);
    if (missing.length) { toast(`少了 ${missing.length} 張圖片（例如 ${missing[0]}），請全選資料夾裡的檔案`); return; }
    let unknown = [...new Set(manifest.exams.map(m => m.courseId))].filter(id => !S.courseMap[id]);
    if (unknown.length && db.adminImportOfficial) {
      // 資料庫裡的應修科目表是舊版：先自動更新（只覆蓋課程、學程、畢業門檻）
      say('課程資料是舊版，先更新應修科目表…');
      await db.adminImportOfficial(uid());
      await refresh.catalog();
      unknown = unknown.filter(id => !S.courseMap[id]);
    }
    if (unknown.length) { toast(`課程資料裡沒有：${unknown.join('、')}，請先到「官方資料」新增這些課程`); say(''); return; }
    if (!confirm(`要匯入 ${manifest.exams.length} 份考古題（共 ${manifest.exams.reduce((s, m) => s + m.pages.length, 0)} 頁）嗎？匯入後會直接公開給所有已核可的同學。`)) return;
    el.disabled = true;
    const readPage = name => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(byName[name]); });
    say('匯入中…');
    try {
      const n = await db.adminImportExams(uid(), manifest, readPage, (d, t) => say(`匯入中… ${d} / ${t} 份`));
      await refresh.exams();
      toast(`已匯入 ${n} 份考古題`);
      say(`完成：已匯入 ${n} 份考古題`);
    } catch (e) { say('匯入中斷：' + e.message + '（可以再選一次，已匯入的會覆蓋不會重複）'); }
    el.disabled = false;
  }
};
