// F04 選課助手、F05 不能上課的時段、F08 確定課程與模式切換
import { S, saveUser, offeringsOf, courseName, ratingsMap } from '../state.js';
import { esc, toast, timetable, empty } from '../ui.js';
import { conflictsFor, equivalentCourseIds, equivalentHits, offeringOf, slotText, slotsText, toMin, TYPE_LABEL, DAY_LABEL } from '../logic/schedule.js';
import { programsOf, sumCredits } from '../logic/credits.js';
import { gradeRequiredIds, isGradeRequired, prefillRequiredPlan } from '../logic/requirements.js';
import { core } from '../core.js';

const F = () => S.ui.selFilter || (S.ui.selFilter = { type: 'all', mine: false, q: '' });

export async function preload() {
  const p = S.user;
  if (!p || p.mode !== 'select' || !S.catalog) return;
  const result = prefillRequiredPlan(p, S.catalog, p.semester);
  const current = p.plan || [];
  if (result.plan.length !== current.length || result.plan.some((id, index) => id !== current[index]))
    await saveUser({ plan: result.plan });
}

export function planItems(planIds, semester) {
  const offs = offeringsOf(semester);
  return planIds.map((id, i) => { const o = offeringOf(offs, id); return o ? { name: courseName(id), sub: o.room, slots: o.slots, color: i } : null; }).filter(Boolean);
}

export function render() {
  const p = S.user;
  const f = F();
  const plan = p.plan || [];
  const completed = p.completed || [];
  const unavailable = p.unavailable || [];
  const offerings = offeringsOf(p.semester);
  const ratings = ratingsMap();
  const required = gradeRequiredIds(p, S.catalog, p.semester);
  const selectedRequired = required.filter(id => plan.includes(id) || equivalentCourseIds(S.courseMap[id], S.courseMap).some(other => plan.includes(other)));
  const requiredPreview = prefillRequiredPlan(p, S.catalog, p.semester);
  const mine = new Set((p.programs || []).flatMap(id => S.catalog.programs.find(x => x.id === id)?.courses || []));
  const q = f.q.trim();
  const query = q.toLocaleLowerCase();
  const list = offerings.map(o => ({ o, c: S.courseMap[o.courseId] })).filter(({ o, c }) => c &&
    (f.type === 'all' || c.type === f.type) && (!f.mine || mine.has(c.id)) &&
    (!q || c.name.toLocaleLowerCase().includes(query) || String(c.code || c.id).toLocaleLowerCase().includes(query) || o.teacher.includes(q)))
    .sort((a, b) => Number(isGradeRequired(b.c, p.grade)) - Number(isGradeRequired(a.c, p.grade)));

  const cards = list.map(({ o, c }) => {
    const inPlan = plan.includes(c.id);
    const done = completed.includes(c.id);
    const gradeRequired = isGradeRequired(c, p.grade);
    const progs = programsOf(S.catalog.programs, c.id);
    const myProgs = progs.filter(pr => (p.programs || []).includes(pr.id));
    const cf = conflictsFor(c.id, plan, offerings, unavailable);
    const eqDone = equivalentHits(c, completed, S.courseMap);
    const eqPlan = equivalentHits(c, plan.filter(id => id !== c.id), S.courseMap);
    const warns = [];
    if (!inPlan && cf.courses.length) warns.push(`與 ${cf.courses.map(courseName).join('、')} 衝堂`);
    if (cf.blocked.length) warns.push(`撞到不能上課的時段：${cf.blocked.map(b => b.label).join('、')}`);
    if (!done && eqDone.length) warns.push(`已修過可互相抵用的 ${eqDone.map(courseName).join('、')}，只能採計一門`);
    if (eqPlan.length) warns.push(`與已排的 ${eqPlan.map(courseName).join('、')} 可互相抵用，只能採計一門`);
    const eq = equivalentCourseIds(c, S.courseMap).map(courseName).filter(Boolean).join('、');
    const r = ratings[c.id];
    return `<div class="course ${inPlan ? 'in-plan' : ''} ${done ? 'done' : ''}">
      <div class="grow">
        <div class="row between"><h3><button class="linklike" data-action="detail" data-id="${c.id}">${esc(c.name)}</button></h3>${r ? `<span class="rating">★ ${r.overall}</span>` : '<span class="small muted">評價未滿 3 筆</span>'}</div>
        <div class="meta">${c.creditsUnknown ? '學分待確認' : c.credits + ' 學分'}・${TYPE_LABEL[c.type]}・${esc(o.teacher)}・${slotsText(o.slots)}</div>
        <div class="tags">
          ${gradeRequired ? '<span class="tag required-tag">本年級必修</span>' : ''}
          ${progs.length ? `<span class="tag green">可同時滿足 ${progs.length} 個學程</span>` : ''}
          ${myProgs.map((pr, i) => `<span class="tag p${i % 3}">${esc(pr.name)}</span>`).join('')}
          ${eq ? `<span class="tag">與 ${esc(eq)} 可互相抵用</span>` : ''}
          <span class="tag">建議 ${esc(c.grade)}</span>
        </div>
        ${warns.map(w => `<div class="warn">⚠ ${esc(w)}</div>`).join('')}
      </div>
      ${done ? '<span class="tag green">已修過</span>' : `<button class="btn small ${inPlan ? 'secondary' : 'outline'}" data-action="toggle-plan" data-id="${c.id}">${inPlan ? '移出課表' : '加入課表'}</button>`}
    </div>`;
  }).join('');

  const confirmed = p.mode === 'semester';
  return `
    <div class="page-head"><div><h1>選課助手</h1><p class="muted">${esc(p.semester)} 學期開課・點課名可以看詳細資訊與評價</p></div></div>
    ${required.length ? `<div class="required-note"><span aria-hidden="true">📚</span><div><b>本年級必修已先幫你排好</b><span>${selectedRequired.length} / ${required.length} 門已在課表中；已修過的課會略過。你仍可自行調整。</span>${requiredPreview.blocked.length ? `<span class="warn">有課程和目前課表或不能上課時段衝突，尚未加入：${requiredPreview.blocked.map(id => esc(courseName(id))).join('、')}</span>` : ''}</div></div>` : ''}
    <form data-form="sel-search" class="search-big select-search" role="search"><input name="q" class="input" value="${esc(q)}" placeholder="搜尋課名、課號或老師" aria-label="搜尋課名、課號或老師"><button class="btn">搜尋</button></form>
    <div class="split select-layout">
      <div>
        <div class="chips" style="margin-bottom:16px">
          ${[['all', '全部'], ['required', '必修'], ['elective', '選修'], ['general', '通識']].map(([k, l]) => `<button class="chip ${f.type === k ? 'on' : ''}" data-action="sel-type" data-v="${k}" aria-pressed="${f.type === k}">${l}</button>`).join('')}
          <button class="chip ${f.mine ? 'on' : ''}" data-action="sel-mine" aria-pressed="${f.mine}">只看我的學程</button>
          ${q ? `<button class="chip on" data-action="sel-clear">搜尋：${esc(q)} ✕</button>` : ''}
        </div>
        ${cards || `<div class="card">${empty('找不到符合的課程，換個篩選條件試試看', '<button class="btn secondary small" data-action="sel-reset">清除篩選</button>')}</div>`}
      </div>
      <div class="grid select-side">
        <div class="card">
          <div class="card-head"><h2>預覽課表</h2><span class="muted small">${plan.length} 門・${sumCredits(plan, S.courseMap)} 學分</span></div>
          ${timetable(planItems(plan, p.semester), unavailable, 28)}
          <div class="credit-sum">本學期預計 <b>${sumCredits(plan, S.courseMap)}</b> 學分</div>
          ${confirmed
            ? `<p class="small ok">已確定 ${esc(p.semester)} 學期課程。加退選時可以回到選課模式調整。</p><button class="btn secondary block" data-action="back-to-select">回到選課模式（加退選）</button>`
            : `<div class="row"><button class="btn grow" data-action="confirm-plan">確定本學期課程</button><a class="btn outline grow" href="#/ai">請 AI 幫我排</a></div>`}
        </div>
        ${unavailableCard()}
      </div>
    </div>`;
}

export function unavailableCard() {
  const unavailable = S.user.unavailable || [];
  return `<div class="card">
    <h2>不能上課的時段</h2>
    <p class="small muted" style="margin-top:-6px">社團、球隊、打工……排課時會自動避開。</p>
    ${unavailable.length ? `<ul class="list" style="margin-bottom:12px">${unavailable.map((u, i) => `<li class="list-item"><div class="grow"><b>${esc(u.label)}</b><div class="small muted">${slotText(u)}</div></div><button class="btn ghost small" data-action="del-unavail" data-i="${i}">刪除</button></li>`).join('')}</ul>` : ''}
    <form data-form="unavail">
      <div class="row">
        <div class="field"><label for="u-day">星期</label><select id="u-day" name="day" class="input">${[1, 2, 3, 4, 5, 6, 7].map(d => `<option value="${d}">${DAY_LABEL[d]}</option>`).join('')}</select></div>
        <div class="field"><label for="u-start">開始</label><input id="u-start" name="start" type="time" class="input" value="18:00" required></div>
        <div class="field"><label for="u-end">結束</label><input id="u-end" name="end" type="time" class="input" value="21:00" required></div>
      </div>
      <div class="row" style="margin-top:10px">
        <div class="field"><label for="u-label">名稱</label><input id="u-label" name="label" class="input" placeholder="例如：球隊練習" maxlength="20"></div>
        <button class="btn secondary" style="align-self:flex-end">新增</button>
      </div>
    </form>
  </div>`;
}

// 加入或移出課表（選課助手、課程詳情、AI 組合共用）
export async function togglePlan(id, { silentAdd = false } = {}) {
  const p = S.user;
  const plan = [...(p.plan || [])];
  const c = S.courseMap[id];
  if (plan.includes(id)) {
    const exclusionKey = `${p.semester}:${p.grade}`;
    const currentExcluded = p.requiredExcluded?.key === exclusionKey ? p.requiredExcluded.ids || [] : [];
    const gradeRequired = gradeRequiredIds(p, S.catalog, p.semester);
    const requiredId = gradeRequired.find(requiredId => requiredId === id || equivalentCourseIds(S.courseMap[requiredId], S.courseMap).includes(id));
    const patch = { plan: plan.filter(x => x !== id) };
    if (requiredId) patch.requiredExcluded = { key: exclusionKey, ids: [...new Set([...currentExcluded, requiredId])] };
    await saveUser(patch);
    toast(`已移出 ${c.name}`);
    return true;
  }
  if ((p.completed || []).includes(id)) { toast(`${c.name} 已經修過了`); return false; }
  const offerings = offeringsOf(p.semester);
  if (!offeringOf(offerings, id)) { toast(`${c.name} 本學期沒有開課`); return false; }
  const cf = conflictsFor(id, plan, offerings, p.unavailable || []);
  if (cf.courses.length) { toast(`與 ${cf.courses.map(courseName).join('、')} 衝堂，無法加入`); return false; }
  if (cf.blocked.length) { toast(`撞到「${cf.blocked[0].label}」，無法加入`); return false; }
  const exclusionKey = `${p.semester}:${p.grade}`;
  const currentExcluded = p.requiredExcluded?.key === exclusionKey ? p.requiredExcluded.ids || [] : [];
  const gradeRequired = S.catalog.courses.filter(c => isGradeRequired(c, p.grade)).map(c => c.id);
  const resolvedRequired = gradeRequired.filter(requiredId => requiredId === id || equivalentCourseIds(S.courseMap[requiredId], S.courseMap).includes(id));
  const patch = { plan: [...plan, id] };
  if (resolvedRequired.length) patch.requiredExcluded = { key: exclusionKey, ids: currentExcluded.filter(excluded => !resolvedRequired.includes(excluded)) };
  await saveUser(patch);
  const eq = equivalentHits(c, [...(p.completed || []), ...plan], S.courseMap);
  if (!silentAdd) toast(eq.length ? `已加入 ${c.name}，但與 ${courseName(eq[0])} 可互相抵用，只能採計一門` : `已加入 ${c.name}`);
  return true;
}

export const actions = {
  'sel-type'(el) { F().type = el.dataset.v; core.render(); },
  'sel-mine'() { F().mine = !F().mine; core.render(); },
  'sel-clear'() { F().q = ''; core.render(); },
  'sel-reset'() { S.ui.selFilter = null; core.render(); },
  async 'toggle-plan'(el) { await togglePlan(el.dataset.id); core.render(); },
  async 'confirm-plan'() {
    const plan = S.user.plan || [];
    if (!plan.length) { toast('還沒有加入任何課程喔'); return; }
    if (!confirm(`確定 ${S.user.semester} 學期要修這 ${plan.length} 門課（${sumCredits(plan, S.courseMap)} 學分）嗎？加退選時仍可回來修改。`)) return;
    await saveUser({ mode: 'semester' });
    toast('已確定課程，進入學期中模式');
    core.go('home');
  },
  async 'back-to-select'() {
    await saveUser({ mode: 'select' });
    toast('已回到選課模式，改完記得再按一次確定');
    core.go('select');
  },
  async 'del-unavail'(el) {
    const list = [...(S.user.unavailable || [])];
    list.splice(Number(el.dataset.i), 1);
    await saveUser({ unavailable: list });
    core.render();
  }
};

export const forms = {
  'sel-search'(fd) { F().q = fd.get('q').trim(); core.render(); },
  async unavail(fd) {
    const start = fd.get('start'), end = fd.get('end');
    if (toMin(end) <= toMin(start)) { toast('結束時間要晚於開始時間'); return; }
    const item = { day: Number(fd.get('day')), start, end, label: fd.get('label').trim() || '不可上課' };
    const offerings = offeringsOf(S.user.semester);
    const clash = (S.user.plan || []).filter(id => conflictsFor(id, [], offerings, [item]).blocked.length);
    await saveUser({ unavailable: [...(S.user.unavailable || []), item] });
    toast(clash.length ? `已新增。注意：已排的 ${clash.map(courseName).join('、')} 撞到這個時段` : '已新增不能上課的時段');
    core.render();
  }
};
