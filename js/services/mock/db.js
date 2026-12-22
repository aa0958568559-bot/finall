// 模擬資料服務：用瀏覽器 localStorage 模擬 Firestore 的資料與權限，
// 上傳的考古題圖片存在 IndexedDB（localStorage 空間太小）。
// 12/11 會換成 Firebase 版，畫面層呼叫的函式名稱與參數不變。
import { buildSeed, sampleExamPage } from './seed.js';
import { canSee } from '../../logic/share.js';

const KEY = 'dike-mock-db';
const wait = (ms = 120) => new Promise(r => setTimeout(r, ms));
const clone = v => JSON.parse(JSON.stringify(v));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => new Date().toISOString().slice(0, 10);

let DB = null;
function load() {
  if (DB) return DB;
  try { DB = JSON.parse(localStorage.getItem(KEY)); } catch { DB = null; }
  if (!DB || DB.version !== 2) { DB = buildSeed(); persist(); }
  return DB;
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(DB)); }
  catch { throw new Error('瀏覽器儲存空間不足'); }
}
export function resetAll() { DB = buildSeed(); persist(); idbClear(); }

// ---------- IndexedDB：考古題頁面圖片 ----------
let idbP = null;
function idb() {
  if (!idbP) idbP = new Promise((res, rej) => {
    const r = indexedDB.open('dike-mock-pages', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('pages');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return idbP;
}
async function idbPut(key, value) {
  const d = await idb();
  return new Promise((res, rej) => { const t = d.transaction('pages', 'readwrite'); t.objectStore('pages').put(value, key); t.oncomplete = res; t.onerror = () => rej(t.error); });
}
async function idbGet(key) {
  const d = await idb();
  return new Promise((res, rej) => { const q = d.transaction('pages').objectStore('pages').get(key); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
}
async function idbClear() {
  try { const d = await idb(); d.transaction('pages', 'readwrite').objectStore('pages').clear(); } catch { /* 忽略 */ }
}

// ---------- 權限檢查（模擬 Firestore 安全規則） ----------
const me = u => DB.users[u];
function mustApproved(viewerUid) {
  const v = me(viewerUid);
  if (!v || v.status !== 'approved') throw new Error('尚未通過核可');
  return v;
}
export const GUEST_MS = 60 * 60 * 1000;
function mustMember(viewerUid) {
  const v = mustApproved(viewerUid);
  if (v.role === 'guest') throw new Error('訪客不能使用這個功能。想看考古題、上傳或寫評價，請用中央大學學號申請帳號；有問題可以按右下角「回報問題」聯絡管理員。');
  return v;
}
export async function createGuest(u) {
  load();
  DB.users[u] = { interests: [], programs: [], completed: [], plan: [], unavailable: [], aiPrefs: { must: [], never: [], load: '適中' },
    uid: u, email: '', name: '訪客', studentId: '', entryYear: 114, status: 'approved', role: 'guest', onboarded: false, createdAt: new Date().toISOString().slice(0, 10), expiresAt: Date.now() + GUEST_MS };
  persist(); return clone(DB.users[u]);
}
export async function deleteGuest(u) { load(); delete DB.users[u]; delete DB.events[u]; persist(); }
export async function adminCleanupGuests(u) {
  load(); mustAdmin(u);
  const old = Object.values(DB.users).filter(x => x.role === 'guest' && (x.expiresAt || 0) < Date.now());
  old.forEach(x => { delete DB.users[x.uid]; delete DB.events[x.uid]; }); persist();
  return old.length;
}
function mustAdmin(viewerUid) {
  const v = mustApproved(viewerUid);
  if (v.role !== 'admin') throw new Error('沒有管理員權限');
  return v;
}

// ---------- 使用者 ----------
export async function getUser(u) { load(); await wait(); return DB.users[u] ? clone(DB.users[u]) : null; }

export async function apply(u, account, form) {
  load(); await wait();
  const cur = DB.users[u];
  if (cur && cur.status === 'approved') throw new Error('已經是核可的使用者');
  DB.users[u] = {
    interests: [], programs: [], completed: [], plan: [], unavailable: [], aiPrefs: { must: [], never: [], load: '適中' },
    ...(cur || {}), uid: u, email: account.email, name: form.name, studentId: form.studentId, entryYear: Number(form.entryYear),
    status: !cur && /^1\d{2}60[257]\d{3}$/.test(form.studentId) && String(account.email || '').toLowerCase() === `${form.studentId}@g.ncu.edu.tw` ? 'approved' : 'pending',
    role: 'student', onboarded: false, createdAt: today()
  };
  persist();
  return clone(DB.users[u]);
}

// 使用者只能改自己的一般欄位；角色、核可狀態不能自己改
const PROTECTED = ['role', 'status', 'uid', 'email', 'createdAt'];
export async function saveProfile(u, patch) {
  load(); mustApproved(u); await wait(60);
  const clean = Object.fromEntries(Object.entries(patch).filter(([k]) => !PROTECTED.includes(k)));
  DB.users[u] = { ...DB.users[u], ...clean };
  persist();
  return clone(DB.users[u]);
}

export async function listApprovedUsers(u) {
  load(); if (mustApproved(u).role === 'guest') return []; await wait();
  return Object.values(DB.users).filter(x => x.status === 'approved').map(x => ({ uid: x.uid, name: x.name, entryYear: x.entryYear }));
}

// ---------- 官方資料 ----------
export async function getCatalog() {
  load(); await wait();
  return clone({ courses: DB.courses, offerings: DB.offerings, programs: DB.programs, graduation: DB.graduation });
}

// ---------- 事件 ----------
export async function listEvents(u) { load(); mustApproved(u); await wait(); return clone(DB.events[u] || []); }
export async function addEvent(u, ev) {
  load(); mustApproved(u); await wait();
  const item = { ...ev, id: uid('e') };
  (DB.events[u] = DB.events[u] || []).push(item);
  persist();
  return clone(item);
}
export async function deleteEvent(u, id) {
  load(); mustApproved(u); await wait();
  DB.events[u] = (DB.events[u] || []).filter(e => e.id !== id);
  persist();
}

// ---------- 考古題 ----------
export async function listExams(u) {
  load(); const v = mustApproved(u); await wait();
  return clone(DB.exams.filter(e => canSee(e, v)).map(({ views, ...e }) => e));
}
export async function getExamPages(u, examId) {
  load(); const v = mustMember(u);
  const ex = DB.exams.find(e => e.id === examId);
  if (!ex || !canSee(ex, v)) throw new Error('沒有權限查看');
  if (!ex.uploaded) {
    const name = DB.courses.find(c => c.id === ex.courseId)?.name || '';
    return Array.from({ length: ex.pageCount }, (_, i) => sampleExamPage(ex, name, i));
  }
  const pages = [];
  for (let i = 0; i < ex.pageCount; i++) pages.push(await idbGet(`${examId}:${i}`));
  return pages;
}
// 同一人重複開啟只算一次
export async function recordView(u, examId) {
  load(); mustApproved(u);
  const ex = DB.exams.find(e => e.id === examId);
  if (!ex || ex.uploaderUid === u || ex.views.includes(u)) return ex ? ex.viewCount : 0;
  ex.views.push(u);
  ex.viewCount += 1;
  persist();
  return ex.viewCount;
}
export async function addExam(u, meta, pages, noteText) {
  load(); mustMember(u); await wait(200);
  const id = uid('x');
  for (let i = 0; i < pages.length; i++) await idbPut(`${id}:${i}`, pages[i]);
  const exam = { ...meta, id, pageCount: pages.length, uploaderUid: u, status: 'pending', viewCount: 0, views: [], hasNotes: !!noteText, uploaded: true, createdAt: today() };
  DB.exams.push(exam);
  if (noteText) DB.notes.push({ id: uid('n'), courseId: meta.courseId, year: meta.year, examId: id, text: noteText, uploaderUid: u, share: meta.share, status: 'pending', createdAt: today() });
  persist();
  return clone(exam);
}

// ---------- 學長姐重點 ----------
export async function listNotes(u) { load(); const v = mustApproved(u); await wait(); return clone(DB.notes.filter(n => canSee(n, v))); }
export async function addNote(u, note) {
  load(); mustMember(u); await wait();
  const item = { ...note, id: uid('n'), uploaderUid: u, status: 'pending', createdAt: today() };
  DB.notes.push(item);
  persist();
  return clone(item);
}

// ---------- 評價 ----------
export async function listReviews(u) {
  load(); const v = mustApproved(u); await wait();
  return clone(DB.reviews.filter(r => r.status === 'approved' || v.role === 'admin' || DB.reviewOwners[r.id] === u)
    .map(r => ({ ...r, mine: DB.reviewOwners[r.id] === u })));
}
export async function addReview(u, review) {
  load(); mustMember(u); await wait();
  const id = uid('r');
  DB.reviews.push({ ...review, id, status: 'pending', createdAt: today() });
  DB.reviewOwners[id] = u;   // 評價者身分另存，只有管理員看得到
  persist();
}

// ---------- 回報 ----------
export async function addReport(u, report) {
  load(); mustApproved(u); await wait();
  DB.reports.push({ ...report, id: uid('rp'), uid: u, status: '待處理', reply: '', createdAt: today() });
  persist();
}
export async function listMyReports(u) { load(); mustApproved(u); await wait(); return clone(DB.reports.filter(r => r.uid === u).reverse()); }

// ---------- AI 結果快取 ----------
export async function getAiCache(u, courseId) { load(); mustApproved(u); await wait(); return clone(DB.aiCache[courseId] || null); }
export async function saveAiCache(u, courseId, data) { load(); mustApproved(u); DB.aiCache[courseId] = data; persist(); }

// ---------- 管理員 ----------
export async function adminOverview(u) {
  load(); mustAdmin(u); await wait();
  const users = Object.values(DB.users);
  return {
    pendingUsers: users.filter(x => x.status === 'pending').length,
    pendingContent: DB.exams.filter(x => x.status === 'pending').length + DB.notes.filter(x => x.status === 'pending').length + DB.reviews.filter(x => x.status === 'pending').length,
    openReports: DB.reports.filter(x => x.status !== '已解決').length,
    admins: users.filter(x => x.role === 'admin' && x.status === 'approved').length
  };
}
export async function adminListUsers(u) { load(); mustAdmin(u); await wait(); return clone(Object.values(DB.users)); }
export async function adminSetStatus(u, target, status) {
  load(); mustAdmin(u); await wait();
  DB.users[target].status = status;
  persist();
}
export async function adminSetRole(u, target, role) {
  load(); mustAdmin(u); await wait();
  const admins = Object.values(DB.users).filter(x => x.role === 'admin' && x.status === 'approved');
  if (DB.users[target].role === 'admin' && role !== 'admin' && admins.length <= 2) throw new Error('系統至少要保留 2 位管理員');
  DB.users[target].role = role;
  persist();
}
// 移交：對方成為管理員、自己改為學生，管理員人數不變
export async function adminTransfer(u, target) {
  load(); mustAdmin(u); await wait();
  if (target === u) throw new Error('不能移交給自己');
  if (DB.users[target].status !== 'approved') throw new Error('只能移交給已核可的使用者');
  if (DB.users[target].role === 'admin') throw new Error('對方已經是管理員');
  DB.users[target].role = 'admin';
  DB.users[u].role = 'student';
  persist();
}
export async function adminPending(u) {
  load(); mustAdmin(u); await wait();
  return clone({
    exams: DB.exams.filter(x => x.status === 'pending').map(({ views, ...e }) => e),
    notes: DB.notes.filter(x => x.status === 'pending'),
    reviews: DB.reviews.filter(x => x.status === 'pending').map(r => ({ ...r, ownerUid: DB.reviewOwners[r.id] }))
  });
}
export async function adminReviewOwner(u, reviewId) { load(); mustAdmin(u); return DB.reviewOwners[reviewId] || null; }
export async function adminSetContent(u, kind, id, patch) {
  load(); mustAdmin(u); await wait();
  const list = { exam: DB.exams, note: DB.notes, review: DB.reviews }[kind];
  const item = list.find(x => x.id === id);
  Object.assign(item, patch);
  if (kind === 'exam' && patch.status === 'approved') delete DB.aiCache[item.courseId]; // 有新考古題，抱佛腳內容需重新產生
  if (kind === 'exam' && patch.status) DB.notes.filter(n => n.examId === id && n.status === 'pending').forEach(n => { n.status = patch.status; });
  persist();
}
export async function adminListReports(u) { load(); mustAdmin(u); await wait(); return clone([...DB.reports].reverse()); }
export async function adminUpdateReport(u, id, patch) {
  load(); mustAdmin(u); await wait();
  Object.assign(DB.reports.find(r => r.id === id), patch);
  persist();
}
export async function adminSaveCourse(u, course) {
  load(); mustAdmin(u); await wait();
  const i = DB.courses.findIndex(c => c.id === course.id);
  if (i >= 0) DB.courses[i] = { ...DB.courses[i], ...course }; else DB.courses.push(course);
  persist();
}
export async function adminSaveOffering(u, off) {
  load(); mustAdmin(u); await wait();
  const id = `${off.courseId}@${off.semester}`;
  const i = DB.offerings.findIndex(o => o.id === id);
  const item = { ...off, id };
  if (i >= 0) DB.offerings[i] = item; else DB.offerings.push(item);
  persist();
}
export async function adminDeleteOffering(u, id) {
  load(); mustAdmin(u); await wait();
  DB.offerings = DB.offerings.filter(o => o.id !== id);
  persist();
}
export async function adminSaveProgram(u, prog) {
  load(); mustAdmin(u); await wait();
  const i = DB.programs.findIndex(p => p.id === prog.id);
  if (i >= 0) DB.programs[i] = prog; else DB.programs.push(prog);
  persist();
}
export async function adminSaveGraduation(u, year, rule) {
  load(); mustAdmin(u); await wait();
  DB.graduation[year] = rule;
  persist();
}

// ---------- 批次匯入（示範模式：圖片存在瀏覽器 IndexedDB） ----------
export async function adminUpsertCourses(u, courses) {
  load(); mustAdmin(u);
  courses.forEach(c => { const i = DB.courses.findIndex(x => x.id === c.id); if (i >= 0) DB.courses[i] = { ...DB.courses[i], ...c }; else DB.courses.push(c); });
  persist(); return courses.length;
}
export async function adminImportExams(u, manifest, readPage, onProgress = () => {}) {
  load(); mustAdmin(u);
  const st = { added: 0, skipped: 0, failed: [] }; let done = 0;
  for (const m of manifest.exams || []) {
    const id = 'batch-' + m.key;
    const old = DB.exams.find(e => e.id === id);
    if (old && old.complete && old.pageCount === m.pages.length) { st.skipped++; onProgress(++done, manifest.exams.length, st); continue; }
    if (old && old.complete && (old.courseId !== m.courseId || (old.title || '') !== (m.title || ''))) { st.failed.push(m.key + '（代號和已匯入的另一份重複，未覆蓋）'); onProgress(++done, manifest.exams.length, st); continue; }
    try {
      for (let i = 0; i < m.pages.length; i++) await idbPut(`${id}:${i}`, await readPage(m.pages[i]));
      DB.exams = DB.exams.filter(e => e.id !== id);
      DB.exams.push({ id, courseId: m.courseId, year: m.year ?? null, teacher: m.teacher || '', examType: m.examType, title: m.title || '', share: { mode: 'all' }, pageCount: m.pages.length, uploaderUid: u, status: 'approved', viewCount: 0, views: [], hasNotes: false, uploaded: true, complete: true, createdAt: today() });
      persist(); st.added++;
    } catch { st.failed.push(m.key); }
    onProgress(++done, manifest.exams.length, st);
  }
  return st;
}

// ---------- 公告 ----------
export async function listAnnouncements() { load(); await wait(); return clone((DB.announcements || []).slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.ts - a.ts)); }
export async function adminAddAnnouncement(u, a) {
  load(); const v = mustAdmin(u);
  const item = { id: 'an-' + Date.now().toString(36), title: a.title, body: a.body, pinned: !!a.pinned, author: v.name || '管理員', createdAt: new Date().toISOString().slice(0, 10), ts: Date.now() };
  (DB.announcements ||= []).push(item); persist(); return clone(item);
}
export async function adminDeleteAnnouncement(u, id) { load(); mustAdmin(u); DB.announcements = (DB.announcements || []).filter(x => x.id !== id); persist(); }

// ---------- 使用情形 ----------
export async function addUsage(u, { minutes = 0, exams = 0, examTitle = '' }) {
  load();
  const v = DB.users[u];
  if (!v || v.status !== 'approved' || v.role === 'guest' || (!minutes && !exams)) return;
  const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const r = ((DB.usage ||= {})[u] ||= { uid: u, minutes: 0, exams: 0, d: {} });
  Object.assign(r, { minutes: r.minutes + minutes, exams: r.exams + exams, last: Date.now(), name: v.name, entryYear: v.entryYear });
  if (examTitle) r.lastExam = examTitle;
  const t = (r.d[day] ||= { m: 0, e: 0 }); t.m += minutes; t.e += exams;
  persist();
}
export async function adminListUsage(u) { load(); mustAdmin(u); await wait(); return clone(Object.values(DB.usage || {})); }
