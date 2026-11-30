// 純計算：衝堂、抵用、學分與學程進度、學期、行事曆匯出
import { COURSES, PROGRAMS, GRADUATION, courseById, DAY_LABEL } from './data.js';

export const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const overlap = (a, b) =>
  a.day === b.day && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);

export const slotText = s => `${DAY_LABEL[s.day]} ${s.start}-${s.end}`;
export const courseTime = c => c.slots.map(slotText).join('、');

// 這門課和已排的課、不能上課的時段有沒有衝突
export function conflictsFor(course, planIds, unavailable = []) {
  const clashCourses = planIds
    .filter(id => id !== course.id)
    .map(courseById)
    .filter(Boolean)
    .filter(p => p.slots.some(a => course.slots.some(b => overlap(a, b))));
  const blocked = unavailable.filter(u => course.slots.some(s => overlap(s, u)));
  return { courses: clashCourses, blocked };
}

// 和已修或已排的課互相抵用的課程
export function equivalentHits(course, ids) {
  return (course.equivalents || []).filter(id => ids.includes(id)).map(courseById).filter(Boolean);
}

export const programsOf = courseId => PROGRAMS.filter(p => p.courses.includes(courseId));

// 互相抵用的課只採計一門（取學分高的）
function countable(ids) {
  const seen = new Set();
  const out = [];
  ids.map(courseById).filter(Boolean)
    .sort((a, b) => b.credits - a.credits)
    .forEach(c => {
      if (seen.has(c.id)) return;
      out.push(c);
      seen.add(c.id);
      (c.equivalents || []).forEach(e => seen.add(e));
    });
  return out;
}

export const sumCredits = ids => countable(ids).reduce((s, c) => s + c.credits, 0);

export function graduationRule(entryYear) {
  return GRADUATION[entryYear] || GRADUATION[Math.max(...Object.keys(GRADUATION).map(Number))];
}

// 畢業學分進度：done 已修、doing 本學期修課中
export function graduationProgress(profile) {
  const rule = graduationRule(profile.entryYear);
  const done = countable(profile.completed || []);
  const doing = profile.mode === 'semester'
    ? countable((profile.plan || []).filter(id => !(profile.completed || []).includes(id)))
    : [];
  const sum = (list, type) => list.filter(c => !type || c.type === type).reduce((s, c) => s + c.credits, 0);
  return {
    total: { need: rule.total, done: sum(done), doing: sum(doing) },
    groups: ['required', 'elective', 'general'].map(type => ({
      type, need: rule.groups[type], done: sum(done, type), doing: sum(doing, type)
    }))
  };
}

export function programProgress(program, profile) {
  const completed = profile.completed || [];
  const doingIds = profile.mode === 'semester' ? (profile.plan || []) : [];
  const done = countable(completed.filter(id => program.courses.includes(id)));
  const doing = countable(doingIds.filter(id => program.courses.includes(id) && !completed.includes(id)));
  const doneC = done.reduce((s, c) => s + c.credits, 0);
  const doingC = doing.reduce((s, c) => s + c.credits, 0);
  const next = program.courses
    .filter(id => !completed.includes(id) && !doingIds.includes(id))
    .map(courseById).filter(Boolean);
  return { need: program.need, done: doneC, doing: doingC, doneCourses: done, doingCourses: doing, next };
}

// 學期：8 月起為上學期，2～7 月為下學期（民國紀年）
export function semesterNow(d = new Date()) {
  const y = d.getFullYear() - 1911, m = d.getMonth() + 1;
  if (m >= 8) return { year: y, term: 1 };
  if (m === 1) return { year: y - 1, term: 1 };
  return { year: y - 1, term: 2 };
}
export const semesterLabel = s => `${s.year}-${s.term}`;
export const nextSemester = s => (s.term === 1 ? { year: s.year, term: 2 } : { year: s.year + 1, term: 1 });

// 星級轉成文字
export const ratingAvg = r => ((r.difficulty + r.gain + r.sweet + r.load) / 4).toFixed(1);

// ---------- 匯出 .ics 給 Google 日曆或手機行事曆 ----------
const pad = n => String(n).padStart(2, '0');
const icsDate = (d, t) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${t.replace(':', '')}00`;
const icsEsc = s => String(s).replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');

export function buildIcs(planIds, events, weeks = 18) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NCU Dike//Shun Qi Lai//ZH', 'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:中央地科順起來', 'X-WR-TIMEZONE:Asia/Taipei'];
  const stamp = icsDate(new Date(), '00:00') + 'Z';
  const today = new Date(); today.setHours(0, 0, 0, 0);
  planIds.map(courseById).filter(Boolean).forEach(c => {
    c.slots.forEach((s, i) => {
      const first = new Date(today);
      const diff = (s.day - (today.getDay() || 7) + 7) % 7;
      first.setDate(today.getDate() + diff);
      lines.push('BEGIN:VEVENT', `UID:${c.id}-${i}-${stamp}@dike`, `DTSTAMP:${stamp}`,
        `DTSTART;TZID=Asia/Taipei:${icsDate(first, s.start)}`, `DTEND;TZID=Asia/Taipei:${icsDate(first, s.end)}`,
        `RRULE:FREQ=WEEKLY;COUNT=${weeks}`, `SUMMARY:${icsEsc(c.name)}`, `DESCRIPTION:${icsEsc(c.teacher)}`,
        'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:準備上課', 'TRIGGER:-PT15M', 'END:VALARM', 'END:VEVENT');
    });
  });
  events.forEach(e => {
    const [Y, M, D] = e.date.split('-').map(Number);
    const day = new Date(Y, M - 1, D);
    const start = e.time || '09:00';
    const endMin = Math.min(toMin(start) + 60, 23 * 60 + 59);
    const end = `${pad(Math.floor(endMin / 60))}:${pad(endMin % 60)}`;
    const course = courseById(e.courseId);
    lines.push('BEGIN:VEVENT', `UID:${e.id}@dike`, `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Asia/Taipei:${icsDate(day, start)}`, `DTEND;TZID=Asia/Taipei:${icsDate(day, end)}`,
      `SUMMARY:${icsEsc((course ? course.name + ' ' : '') + e.type + (e.title ? '：' + e.title : ''))}`);
    if (e.remind) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:明天要注意', 'TRIGGER:-P1D', 'END:VALARM');
    lines.push('END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export { COURSES };
