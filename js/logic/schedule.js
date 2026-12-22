// 邏輯層：時間、學期、衝堂、抵用（純計算，不碰畫面與資料庫）

export const DAY_LABEL = ['', '週一', '週二', '週三', '週四', '週五', '週六', '週日'];
export const TYPE_LABEL = { required: '必修', elective: '選修', general: '共同／通識' };
export const INTERESTS = ['地震', '大氣', '海洋', '地質', '行星', 'GIS'];
export const EVENT_TYPES = ['小考', '作業', '期中考', '期末考', '報告', '其他'];
export const EXAM_TYPES = ['小考', '期中考', '期末考', '作業', '筆記'];
export const GRADES = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D', 'E', 'F'];

export const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
export const overlap = (a, b) => a.day === b.day && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);
export const slotText = s => `${DAY_LABEL[s.day]} ${s.start}-${s.end}`;
export const slotsText = slots => (slots || []).map(slotText).join('、');

// ---------- 學期 ----------
// 8 月起為上學期，2～7 月為下學期（民國紀年）
export function semesterOf(d = new Date()) {
  const y = d.getFullYear() - 1911, m = d.getMonth() + 1;
  if (m >= 8) return `${y}-1`;
  if (m === 1) return `${y - 1}-1`;
  return `${y - 1}-2`;
}
export function nextSemester(sem) {
  const [y, t] = sem.split('-').map(Number);
  return t === 1 ? `${y}-2` : `${y + 1}-1`;
}
export const semYear = sem => Number(String(sem).split('-')[0]);

// 期末週結束日：上學期隔年 1/15，下學期 6/30
export function semesterEnd(sem) {
  const [y, t] = sem.split('-').map(Number);
  return t === 1 ? new Date(y + 1912, 0, 15) : new Date(y + 1912, 5, 30);
}
export const feedbackDue = (profile, today = new Date()) =>
  profile.mode === 'semester' && today > semesterEnd(profile.semester) && profile.feedbackDismissed !== profile.semester;

// ---------- 開課與衝堂 ----------
// offerings：某學期的開課清單 [{courseId, teacher, slots, room}]
export const offeringOf = (offerings, courseId) => offerings.find(o => o.courseId === courseId);

export function conflictsFor(courseId, planIds, offerings, unavailable = []) {
  const me = offeringOf(offerings, courseId);
  if (!me) return { courses: [], blocked: [] };
  const courses = planIds.filter(id => id !== courseId).filter(id => {
    const o = offeringOf(offerings, id);
    return o && o.slots.some(a => me.slots.some(b => overlap(a, b)));
  });
  const blocked = unavailable.filter(u => me.slots.some(s => overlap(s, u)));
  return { courses, blocked };
}

// 回傳一組課程中互相衝堂的配對
export function clashPairs(ids, offerings) {
  const pairs = [];
  ids.forEach((a, i) => ids.slice(i + 1).forEach(b => {
    if (conflictsFor(a, [b], offerings).courses.length) pairs.push([a, b]);
  }));
  return pairs;
}

// 「同一門課」：資料裡標明可互抵的（例如 地震學＝地球物理學I：地震學），
// 加上只差在系所括號的同名課（例如 向量分析 與 向量分析（大氣系）、電磁學（太空系））
const DEPT_SUFFIX = /\s*[（(][^（）()]*(系|所|學院|院|學程|中心)[^（）()]*[）)]\s*$/;
export const baseCourseName = name => String(name || '').replace(DEPT_SUFFIX, '').replace(/[\s　]/g, '').toLowerCase();
const nameIndex = new WeakMap();
function sameNameIds(course, courseMap) {
  let idx = nameIndex.get(courseMap);
  if (!idx) {
    idx = new Map();
    Object.values(courseMap).forEach(c => { if (!c?.name) return; const k = baseCourseName(c.name); (idx.get(k) || idx.set(k, []).get(k)).push(c.id); });
    nameIndex.set(courseMap, idx);
  }
  return idx.get(baseCourseName(course.name)) || [];
}
export function equivalentCourseIds(course, courseMap = {}) {
  if (!course) return [];
  const ids = new Set(course.equivalents || []);
  Object.values(courseMap).forEach(other => {
    if (other.id !== course.id && (other.equivalents || []).includes(course.id)) ids.add(other.id);
  });
  // 系所括號不同的同名課也算同一門（只看名字有括號系所的情況，避免「普通物理（一）」「（二）」被當成同一門）
  if (course.name && (DEPT_SUFFIX.test(course.name) || Object.values(courseMap).some(o => o.id !== course.id && DEPT_SUFFIX.test(o.name || '') && baseCourseName(o.name) === baseCourseName(course.name))))
    sameNameIds(course, courseMap).forEach(id => ids.add(id));
  ids.delete(course.id);
  return [...ids];
}

export const equivalentHits = (course, ids, courseMap = {}) => {
  const selected = new Set(ids);
  return equivalentCourseIds(course, courseMap).filter(id => selected.has(id));
};

// ---------- 日期 ----------
const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = s => { const [Y, M, D] = s.split('-').map(Number); return new Date(Y, M - 1, D); };
export function daysUntil(dateStr, today = new Date()) {
  const t = new Date(today); t.setHours(0, 0, 0, 0);
  return Math.round((parseYmd(dateStr) - t) / 864e5);
}
export const whenText = n => (n === 0 ? '今天' : n === 1 ? '明天' : n === 2 ? '後天' : n < 0 ? `${-n} 天前` : `${n} 天後`);

// 將每週固定事件展開成指定日期範圍內的單次發生，用於首頁提醒。
export function eventOccurrences(event, from, through) {
  const start = parseYmd(event.date);
  const end = parseYmd(event.repeatUntil || event.date);
  const lower = from ? parseYmd(from) : start;
  const upper = through ? parseYmd(through) : end;
  const cursor = new Date(start);
  const weekly = !!event.repeatUntil;
  const out = [];
  if (lower > end || upper < start) return out;
  while (cursor < lower) {
    if (!weekly) return out;
    cursor.setDate(cursor.getDate() + 7);
  }
  while (cursor <= end && cursor <= upper) {
    out.push({ ...event, date: ymd(cursor), seriesId: event.id });
    if (!weekly) break;
    cursor.setDate(cursor.getDate() + 7);
  }
  return out;
}

export const nextEventDate = (event, from = ymd(new Date())) =>
  eventOccurrences(event, from, event.repeatUntil || event.date)[0]?.date || null;
