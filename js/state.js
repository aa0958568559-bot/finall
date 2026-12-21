import { applyGeRule } from './services/data/official.js';
// 全域狀態：目前帳號、使用者資料與從服務層讀進來的資料
import { db } from './services/index.js';
import { ratingSummary } from './logic/credits.js';
import { semesterOf, nextSemester, semYear } from './logic/schedule.js';

export const S = {
  account: null,       // 登入的 Google 帳號
  user: null,          // users/{uid}
  catalog: null,       // { courses, offerings, programs, graduation }
  courseMap: {},
  events: [],
  reviews: [],
  exams: [],
  notes: [],
  people: [],          // 已核可使用者（分享名單用）
  announcements: [],   // 管理員發布的公告
  ui: {}               // 各頁面暫存的畫面狀態
};

export async function loadUser() {
  S.user = S.account ? await db.getUser(S.account.uid) : null;
  return S.user;
}

export async function loadData() {
  const uid = S.account.uid;
  const [catalog, events, reviews, exams, notes, people, announcements] = await Promise.all([
    db.getCatalog(), db.listEvents(uid), db.listReviews(uid), db.listExams(uid), db.listNotes(uid), db.listApprovedUsers(uid),
    db.listAnnouncements().catch(() => [])
  ]);
  Object.assign(S, { catalog, events, reviews, exams, notes, people, announcements });
  applyCustomCourses();
}

// 使用者自己新增的課（選課系統有、網站還沒收錄的課）：存在自己的 users 文件，只加進自己看到的課程清單
// 依年級排序：本年級的課最前面，再來是較低年級、較高年級，不限年級與研究所課程最後（同組內保持原本順序）
const GRADE_NO = { 大一: 1, 大二: 2, 大三: 3, 大四: 4 };
export function gradeRank(c, grade) {
  const g = GRADE_NO[c.grade], me = Number(grade) || 0;
  if (!g || !me) return 3;
  return g === me ? 0 : g < me ? 1 : 2;
}
export const byGrade = (list, grade, pick = x => x) =>
  list.map((x, i) => [x, i]).sort((a, b) => gradeRank(pick(a[0]), grade) - gradeRank(pick(b[0]), grade) || a[1] - b[1]).map(([x]) => x);

// 群組收合狀態：使用者手動開關過就照他的，否則用預設值
export const openOf = (key, dflt) => (S.ui.openG && key in S.ui.openG) ? S.ui.openG[key] : dflt;

// 比對課名用：去掉空白、括號、符號，大小寫一致
export const normName = t => String(t || '').toLowerCase().replace(/[\s　（）()［］\[\]・·\-－_]/g, '');

export function applyCustomCourses() {
  if (!S.catalog) return;
  S.catalog.courses = S.catalog.courses.filter(c => !c.custom).map(applyGeRule);
  S.catalog.offerings = S.catalog.offerings.filter(o => !o.custom);
  (S.user?.customCourses || []).forEach(cc => {
    S.catalog.courses.push({ id: cc.id, name: cc.name, code: cc.code || '', dept: cc.dept || '', credits: Number(cc.credits) || 0, type: cc.type || 'elective',
      category: '自訂課程', grade: '不限', terms: [], coreGroup: '', tags: [], equivalents: [], prereq: '', custom: true, order: 9999 });
    if (cc.semester) S.catalog.offerings.push({ id: `${cc.id}@${cc.semester}`, courseId: cc.id, semester: cc.semester, teacher: cc.teacher || '（自訂）',
      room: cc.room || '', slots: cc.slots || [], demo: false, custom: true });
  });
  S.courseMap = Object.fromEntries(S.catalog.courses.map(c => [c.id, c]));
}

export const refresh = {
  async reviews() { S.reviews = await db.listReviews(S.account.uid); },
  async exams() { [S.exams, S.notes] = await Promise.all([db.listExams(S.account.uid), db.listNotes(S.account.uid)]); },
  async catalog() { S.catalog = await db.getCatalog(); applyCustomCourses(); }
};

export async function saveUser(patch) {
  S.user = await db.saveProfile(S.account.uid, patch);
  if ('customCourses' in patch) applyCustomCourses();
}

// ---------- 衍生資料 ----------
export const nowSemester = () => semesterOf();
export const selectSemester = () => nextSemester(semesterOf());
export const activeSemester = () => S.user.semester || selectSemester();
export const offeringsOf = sem => S.catalog.offerings.filter(o => o.semester === sem);
export const courseName = id => S.courseMap[id]?.name || '';
export const isAdmin = () => S.user && S.user.role === 'admin';

export function publicReviews(courseId) {
  return S.reviews.filter(r => r.courseId === courseId && r.status === 'approved');
}
export function ratingsMap() {
  const out = {};
  S.catalog.courses.forEach(c => { const r = ratingSummary(publicReviews(c.id)); if (r) out[c.id] = r; });
  return out;
}
export function teacherHistory(courseId) {
  return S.catalog.offerings.filter(o => o.courseId === courseId)
    .sort((a, b) => b.semester.localeCompare(a.semester));
}

export function latestTeacherHistory(courseId) {
  const latest = new Map();
  teacherHistory(courseId).forEach(o => {
    const year = semYear(o.semester);
    if (!latest.has(year)) latest.set(year, o);
  });
  return [...latest.values()];
}
