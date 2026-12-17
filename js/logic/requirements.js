// 依使用者年級找出本學期開課的必修，並在第一次進入選課時預先加入。
import { conflictsFor, equivalentCourseIds, offeringOf } from './schedule.js';

const gradeLabel = grade => `大${'一二三四'[Number(grade) - 1] || ''}`;
export const isGradeRequired = (course, grade) =>
  !!course && course.grade === gradeLabel(grade) && (course.type === 'required' || course.category === '共同必修' || !!course.deptPE);

export function gradeRequiredIds(profile, catalog, semester) {
  const courses = catalog?.courses || [];
  const offerings = (catalog?.offerings || []).filter(o => o.semester === semester);
  const courseMap = Object.fromEntries(courses.map(c => [c.id, c]));
  const completed = new Set(profile?.completed || []);
  const exclusionKey = `${semester}:${profile?.grade}`;
  const excluded = profile?.requiredExcluded?.key === exclusionKey ? new Set(profile.requiredExcluded.ids || []) : new Set();
  const ids = courses.filter(c => isGradeRequired(c, profile?.grade) && offeringOf(offerings, c.id))
    .filter(c => !excluded.has(c.id) && !completed.has(c.id) && !equivalentCourseIds(c, courseMap).some(id => completed.has(id)))
    // 大一體育：同一學期的大一體育已經修過（別班也算）就不再排
    .filter(c => !c.deptPE || ![...completed].some(id => String(courseMap[id]?.code || '').slice(0, 6) === String(c.code).slice(0, 6)))
    .map(c => c.id);

  // 互相抵用的必修是擇一，避免預選或 AI 條件同時放入兩個版本。
  return ids.filter((id, i) => !ids.slice(0, i).some(prev =>
    equivalentCourseIds(courseMap[id], courseMap).includes(prev) || equivalentCourseIds(courseMap[prev], courseMap).includes(id)
  ));
}

export function requiredMustIds(profile, catalog, semester) {
  const courses = catalog?.courses || [];
  const courseMap = Object.fromEntries(courses.map(c => [c.id, c]));
  const plan = new Set(profile?.plan || []);
  return gradeRequiredIds(profile, catalog, semester).map(id => {
    if (plan.has(id)) return id;
    return equivalentCourseIds(courseMap[id], courseMap).find(other => plan.has(other)) || id;
  });
}

export function prefillRequiredPlan(profile, catalog, semester) {
  const courses = catalog?.courses || [];
  const courseMap = Object.fromEntries(courses.map(c => [c.id, c]));
  const offerings = (catalog?.offerings || []).filter(o => o.semester === semester);
  const unavailable = profile?.unavailable || [];
  const plan = [...new Set(profile?.plan || [])];
  const added = [];
  const blocked = [];

  for (const id of gradeRequiredIds(profile, catalog, semester)) {
    const alternatives = equivalentCourseIds(courseMap[id], courseMap);
    if (plan.includes(id) || alternatives.some(other => plan.includes(other))) continue;
    const clash = conflictsFor(id, plan, offerings, unavailable);
    if (clash.courses.length || clash.blocked.length) {
      blocked.push(id);
      continue;
    }
    plan.push(id);
    added.push(id);
  }
  return { plan, added, blocked };
}
