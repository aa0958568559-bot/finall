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
  ui: {}               // 各頁面暫存的畫面狀態
};

export async function loadUser() {
  S.user = S.account ? await db.getUser(S.account.uid) : null;
  return S.user;
}

export async function loadData() {
  const uid = S.account.uid;
  const [catalog, events, reviews, exams, notes, people] = await Promise.all([
    db.getCatalog(), db.listEvents(uid), db.listReviews(uid), db.listExams(uid), db.listNotes(uid), db.listApprovedUsers(uid)
  ]);
  Object.assign(S, { catalog, events, reviews, exams, notes, people });
  S.courseMap = Object.fromEntries(catalog.courses.map(c => [c.id, c]));
}

export const refresh = {
  async reviews() { S.reviews = await db.listReviews(S.account.uid); },
  async exams() { [S.exams, S.notes] = await Promise.all([db.listExams(S.account.uid), db.listNotes(S.account.uid)]); },
  async catalog() { S.catalog = await db.getCatalog(); S.courseMap = Object.fromEntries(S.catalog.courses.map(c => [c.id, c])); }
};

export async function saveUser(patch) {
  S.user = await db.saveProfile(S.account.uid, patch);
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
