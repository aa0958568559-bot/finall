// 邏輯層：學分、學程、評價平均
import { equivalentCourseIds } from './schedule.js';

// 互相抵用的課只採計一門（取學分高者）
export function countable(ids, courseMap) {
  const seen = new Set();
  const out = [];
  ids.map(id => courseMap[id]).filter(Boolean)
    .sort((a, b) => b.credits - a.credits)
    .forEach(c => {
      if (seen.has(c.id)) return;
      out.push(c);
      seen.add(c.id);
      equivalentCourseIds(c, courseMap).forEach(e => seen.add(e));
    });
  return out;
}
export const sumCredits = (ids, courseMap) => countable(ids, courseMap).reduce((s, c) => s + c.credits, 0);

export function graduationRule(graduation, entryYear) {
  if (graduation[entryYear]) return graduation[entryYear];
  const years = Object.keys(graduation).map(Number).sort((a, b) => a - b);
  const older = years.filter(y => y <= entryYear);
  return graduation[older.length ? older[older.length - 1] : years[0]];
}

// 修課中：學期中模式且尚未列入已修的已排課程
const doingIds = p => (p.mode === 'semester' ? (p.plan || []).filter(id => !(p.completed || []).includes(id)) : []);

export function graduationProgress(profile, courseMap, graduation) {
  // 管理員還沒建立畢業門檻時，以 0 顯示，畫面不會壞掉
  const rule = graduationRule(graduation, profile.entryYear) || { total: 0, groups: { required: 0, elective: 0, general: 0 } };
  // noGrad（例如全民國防）不算畢業學分
  const done = countable(profile.completed || [], courseMap).filter(c => !c.noGrad);
  const doneIds = new Set(done.flatMap(c => [c.id, ...equivalentCourseIds(c, courseMap)]));
  const doing = countable(doingIds(profile), courseMap).filter(c => !doneIds.has(c.id) && !c.noGrad);
  const sum = (list, type) => list.filter(c => !type || c.type === type).reduce((s, c) => s + c.credits, 0);
  return {
    total: { need: rule.total, done: sum(done), doing: sum(doing) },
    groups: ['required', 'elective', 'general'].map(type => ({ type, need: rule.groups[type], done: sum(done, type), doing: sum(doing, type) }))
  };
}

// 應修科目表的其他畢業條件：核心選修三領域、本系（GP）選修學分
export function extraRules(profile, courseMap, graduation) {
  const rule = graduationRule(graduation, profile.entryYear);
  if (!rule || !rule.core) return null;
  const done = new Set(profile.completed || []);
  const doing = new Set(doingIds(profile));
  const state = id => (done.has(id) ? 'done' : doing.has(id) ? 'doing' : '');
  const groups = Object.entries(rule.core.groups).map(([g, ids]) => {
    const taken = ids.filter(id => state(id) && courseMap[id]);
    return { group: g, ids, taken: taken.map(id => ({ course: courseMap[id], state: state(id) })) };
  });
  const coreIds = new Set(Object.values(rule.core.groups).flat());
  const coreCredits = [...coreIds].filter(id => state(id) && courseMap[id]).reduce((s, id) => s + courseMap[id].credits, 0);
  const gp = Object.values(courseMap).filter(c => c.type === 'elective' && /^GP/.test(c.code || '') && !coreIds.has(c.id) && state(c.id))
    .reduce((s, c) => s + c.credits, 0);
  return { label: rule.label, notes: rule.notes || [], coreMin: rule.core.min, coreCredits, groups, gpNeed: rule.gpElective || 0, gpCredits: gp };
}

export function programProgress(program, profile, courseMap) {
  const completed = profile.completed || [];
  const doing = doingIds(profile);
  const done = countable(completed.filter(id => program.courses.includes(id)), courseMap);
  const doneIds = new Set(done.flatMap(c => [c.id, ...equivalentCourseIds(c, courseMap)]));
  const doingC = countable(doing.filter(id => program.courses.includes(id) && !doneIds.has(id)), courseMap);
  const planned = new Set([...completed, ...(profile.plan || [])]);
  return {
    need: program.need,
    done: done.reduce((s, c) => s + c.credits, 0),
    doing: doingC.reduce((s, c) => s + c.credits, 0),
    doneCourses: done,
    doingCourses: doingC,
    next: program.courses.filter(id => !planned.has(id) && !doneIds.has(id)).map(id => courseMap[id]).filter(c => c && !c.noOffer)
  };
}

export const programsOf = (programs, courseId) => programs.filter(p => p.courses.includes(courseId));

// 公開評價滿 3 筆才顯示平均
export function ratingSummary(reviews) {
  if (reviews.length < 3) return null;
  const avg = k => +(reviews.reduce((s, r) => s + r.ratings[k], 0) / reviews.length).toFixed(1);
  const r = { difficulty: avg('difficulty'), gain: avg('gain'), sweet: avg('sweet'), load: avg('load') };
  r.overall = +((r.gain + r.sweet + (6 - r.difficulty) + (6 - r.load)) / 4).toFixed(1);
  r.count = reviews.length;
  return r;
}
