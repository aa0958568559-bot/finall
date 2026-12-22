import { peBlock, peStatus, peKind } from '../logic/pe.js';
// F04 選課助手、F05 不能上課的時段、F08 確定課程與模式切換
import { S, normName, gradeRank, openOf, saveUser, offeringsOf, courseName, ratingsMap } from '../state.js';
import { esc, toast, timetable, empty, openModal, closeModal, modalHead, ask } from '../ui.js';
import { conflictsFor, equivalentCourseIds, equivalentHits, offeringOf, slotText, slotsText, toMin, TYPE_LABEL, DAY_LABEL } from '../logic/schedule.js';
import { programsOf, sumCredits } from '../logic/credits.js';
import { gradeRequiredIds, isGradeRequired, prefillRequiredPlan } from '../logic/requirements.js';
import { core } from '../core.js';
import { weeklyPeriods } from '../logic/periods.js';
import { sourceNote } from '../logic/sources.js';
import { kindOf, gradeKeyOf, KINDS, KIND_LABEL, GRADES, DAYS_OPT } from '../logic/catalog.js';

const NEW_F = () => ({ q: '', k: [], g: [], d: [], mine: false, noClash: false, hideDone: false });
const F = () => (S.ui.selFilter && Array.isArray(S.ui.selFilter.k)) ? S.ui.selFilter : (S.ui.selFilter = { ...NEW_F(), q: S.ui.selFilter?.q || '' });
const FLAGS = [['mine', '只看我的學程'], ['noClash', '只看不衝堂'], ['hideDone', '隱藏已修過']];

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
  return planIds.map((id, i) => { const o = offeringOf(offs, id); return o ? { id, name: courseName(id), sub: o.room, slots: o.slots, color: i } : null; }).filter(Boolean);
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
  const active = !!q || f.k.length + f.g.length + f.d.length > 0 || f.mine || f.noClash || f.hideDone;
  const list = offerings.map(o => ({ o, c: S.courseMap[o.courseId] })).filter(({ o, c }) => c &&
    !(Number(p.grade) >= 2 && peKind(c) === 'pe1' && !q) &&
    (f.k.length ? f.k.includes(kindOf(c)) : (q || kindOf(c) !== 'pe')) &&
    (!f.g.length || f.g.includes(gradeKeyOf(c))) &&
    (!f.d.length || o.slots.some(x => f.d.includes(String(x.day)))) &&
    (!f.mine || mine.has(c.id)) && (!f.hideDone || !completed.includes(c.id)) &&
    (!f.noClash || plan.includes(c.id) || !(cf => cf.courses.length || cf.blocked.length)(conflictsFor(c.id, plan, offerings, unavailable))) &&
    (!q || c.name.toLocaleLowerCase().includes(query) || String(c.code || c.id).toLocaleLowerCase().includes(query) || o.teacher.includes(q)))
    .map((x, i) => [x, i]).sort(([a, i], [b, j]) => Number(isGradeRequired(b.c, p.grade)) - Number(isGradeRequired(a.c, p.grade)) || gradeRank(a.c, p.grade) - gradeRank(b.c, p.grade) || i - j).map(([x]) => x);

  const compact = (() => { try { return localStorage.getItem('dike-sel-compact') === '1'; } catch { return false; } })();
  const card = ({ o, c }) => {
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
    const peWhy = !inPlan && !done ? peBlock(c, p, S.courseMap) : '';
    if (peWhy) warns.push(peWhy);
    if (cf.blocked.length) warns.push(`撞到不能上課的時段：${cf.blocked.map(b => b.label).join('、')}`);
    if (!done && eqDone.length) warns.push(`已修過可互相抵用的 ${eqDone.map(courseName).join('、')}，只能採計一門`);
    if (eqPlan.length) warns.push(`與已排的 ${eqPlan.map(courseName).join('、')} 可互相抵用，只能採計一門`);
    const eq = equivalentCourseIds(c, S.courseMap).map(courseName).filter(Boolean).join('、');
    const r = ratings[c.id];
    // 精簡清單：一門課一行，只留課名、學分、時間和按鈕；有警告才多一行
    if (compact) return `<div class="course compact ${inPlan ? 'in-plan' : ''} ${done ? 'done' : ''}">
      <div class="grow"><div class="compact-line">${c.custom ? `<b>${esc(c.name)}</b>` : `<button class="linklike" data-action="detail" data-id="${c.id}"><b>${esc(c.name)}</b></button>`}
        ${gradeRequired ? '<span class="tag required-tag">必修</span>' : ''}<span class="small muted">${c.creditsUnknown ? '?' : c.credits} 學分・${slotsText(o.slots)}</span></div>
        ${warns.length ? `<div class="warn small">⚠ ${esc(warns[0])}</div>` : ''}</div>
      ${done ? '<span class="tag green">已修過</span>' : `<button class="btn small ${inPlan ? 'secondary' : 'outline'}" data-action="toggle-plan" data-id="${c.id}">${inPlan ? '移出' : '加入'}</button>`}
    </div>`;
    return `<div class="course ${inPlan ? 'in-plan' : ''} ${done ? 'done' : ''}">
      <div class="grow">
        <div class="row between"><h3>${c.custom ? esc(c.name) : `<button class="linklike" data-action="detail" data-id="${c.id}">${esc(c.name)}</button>`}</h3>${c.custom ? '<span class="tag">自訂課程</span>' : r ? `<span class="rating">★ ${r.overall}</span>` : '<span class="small muted">評價未滿 3 筆</span>'}</div>
        <div class="meta">${c.creditsUnknown ? '學分待確認' : c.credits + ' 學分'}・${TYPE_LABEL[c.type]}・${esc(o.teacher)}・${slotsText(o.slots)}・每週 ${weeklyPeriods(o.slots)} 節</div>
        <div class="tags">
          ${gradeRequired ? '<span class="tag required-tag">本年級必修</span>' : ''}
          ${progs.length ? `<span class="tag green">可同時滿足 ${progs.length} 個學程</span>` : ''}
          ${myProgs.map((pr, i) => `<span class="tag p${i % 3}">${esc(pr.name)}</span>`).join('')}
          ${eq ? `<span class="tag">與 ${esc(eq)} 可互相抵用</span>` : ''}
          ${c.custom ? `<button class="btn ghost small" data-action="del-custom" data-id="${c.id}">刪除這門自訂課程</button>` : `<span class="tag">建議 ${esc(c.grade)}</span>`}
        </div>
        ${warns.map(w => `<div class="warn">⚠ ${esc(w)}</div>`).join('')}
      </div>
      ${done ? '<span class="tag green">已修過</span>' : `<button class="btn small ${inPlan ? 'secondary' : 'outline'}" data-action="toggle-plan" data-id="${c.id}">${inPlan ? '移出課表' : '加入課表'}</button>`}
    </div>`;
  };
  // 分組收合：本年級必修在最前面，其他依類別；有搜尋或篩選時全部展開
  const top = list.filter(x => isGradeRequired(x.c, p.grade));
  const groups = [['top', '本年級必修', top], ...KINDS.map(([k, l]) => [k, l, list.filter(x => kindOf(x.c) === k && !top.includes(x))])].filter(g => g[2].length);
  const cards = groups.map(([k, l, items]) => {
    const open = active || openOf('sel-' + k, k === 'top' || items.length <= 8);
    return `<details class="fold course-group" data-gkey="sel-${k}" ${open ? 'open' : ''}><summary><b>${l}</b> <span class="small muted">${items.length} 門</span></summary>${items.map(card).join('')}</details>`;
  }).join('');
  const fchip = (g, v, l) => { const on = g === 'flag' ? f[v] : f[g].includes(v); return `<button type="button" class="chip ${on ? 'on' : ''}" data-action="sel-f" data-g="${g}" data-v="${v}" aria-pressed="${on}">${l}</button>`; };
  const nSel = f.k.length + f.g.length + f.d.length + FLAGS.filter(([v]) => f[v]).length;
  const panel = `<details class="filter-panel" data-gkey="sel-panel" ${openOf('sel-panel', nSel > 0) ? 'open' : ''}><summary>篩選條件<span class="small muted">${nSel ? `（已選 ${nSel} 項）` : '（可複選）'}</span></summary>
    <div class="ff-group"><span class="ff-label">類別</span><div class="chips">${KINDS.map(([v, l]) => fchip('k', v, l)).join('')}</div></div>
    <div class="ff-group"><span class="ff-label">年級</span><div class="chips">${GRADES.map(([v, l]) => fchip('g', v, l)).join('')}</div></div>
    <div class="ff-group"><span class="ff-label">星期</span><div class="chips">${DAYS_OPT.map(([v, l]) => fchip('d', v, l)).join('')}</div></div>
    <div class="ff-group"><span class="ff-label">其他</span><div class="chips">${FLAGS.map(([v, l]) => fchip('flag', v, l)).join('')}</div></div>
    ${nSel ? '<button type="button" class="btn ghost small" data-action="sel-reset">清除條件</button>' : ''}
  </details>`;

  const confirmed = p.mode === 'semester';
  return `
    <div class="page-head"><div><h1>選課助手</h1><p class="muted">${esc(p.semester)} 學期開課・點課名可以看詳細資訊與評價</p></div></div>
    ${sourceNote('開課時段')}
    ${required.length ? `<div class="required-note"><span aria-hidden="true">📚</span><div><b>本年級必修已先幫你排好</b><span>${selectedRequired.length} / ${required.length} 門已在課表中；已修過的課會略過。你仍可自行調整。</span>${requiredPreview.blocked.length ? `<span class="warn">有課程和目前課表或不能上課時段衝突，尚未加入：${requiredPreview.blocked.map(id => esc(courseName(id))).join('、')}</span>` : ''}</div></div>` : ''}
    <form data-form="sel-search" class="search-big select-search" role="search"><input name="q" class="input" value="${esc(q)}" placeholder="搜尋課名、課號或老師" aria-label="搜尋課名、課號或老師"><button class="btn">搜尋</button></form>
    <div class="split select-layout">
      <div>
        <div class="row between view-switch"><span class="small muted">課程顯示方式</span><div class="seg" role="group" aria-label="顯示方式"><button class="${compact ? '' : 'on'}" data-action="sel-view" data-v="0" aria-pressed="${!compact}">詳細</button><button class="${compact ? 'on' : ''}" data-action="sel-view" data-v="1" aria-pressed="${compact}">精簡清單</button></div></div>
        ${panel}
        ${q ? `<div class="chips" style="margin-bottom:12px"><button class="chip on" data-action="sel-clear">搜尋：${esc(q)} ✕</button></div>` : ''}
        ${f.k.includes('pe') ? (st => `<div class="card small">🏸 體育規定：大一體育修上下兩學期（已修 ${st.pe1Done}/2），大四以前再修三門不同的興趣選課（已修 ${st.pe2Done}/3）。都修完後才能選 1 學分的體育選修（不算畢業學分）。</div>`)(peStatus(p, S.courseMap)) : ''}
        ${cards || `<div class="card">${empty('找不到符合的課程，換個篩選條件試試看', '<button class="btn secondary small" data-action="sel-reset">清除篩選</button>')}</div>`}
      </div>
      <div class="grid select-side">
        <div class="card">
          <details class="fold preview-fold" ${openOf('sel-preview', window.innerWidth > 760) ? 'open' : ''} data-gkey="sel-preview"><summary class="card-head"><h2>預覽課表</h2><span class="muted small">${plan.length} 門・${sumCredits(plan, S.courseMap)} 學分</span></summary>
          ${timetable(planItems(plan, p.semester), unavailable, 28)}</details>
          <div class="credit-sum">本學期預計 <b>${sumCredits(plan, S.courseMap)}</b> 學分</div>
          ${confirmed
            ? `<p class="small ok">已確定 ${esc(p.semester)} 學期課程。加退選時可以回到選課模式調整。</p><button class="btn secondary block" data-action="back-to-select">回到選課模式（加退選）</button>`
            : `<div class="row"><button class="btn grow" data-action="confirm-plan">確定本學期課程</button><a class="btn outline grow" href="#/ai">請 AI 幫我排</a></div>`}
        </div>
        ${customCourseCard()}
        ${unavailableCard()}
      </div>
    </div>`;
}

// 自訂課程：選課系統有、網站清單找不到的課，可以自己新增（重複的課會被擋下）
// 一門課可以有好幾個時段（例如週二 10:00–11:50 加週四 13:00–13:50），新增後也能修改或刪除
const slotRow = (sl = { day: 1, start: '13:00', end: '14:50' }) => `<div class="row cc-slot">
  <div class="field"><label>星期</label><select name="day" class="input">${[1, 2, 3, 4, 5, 6, 7].map(d => `<option value="${d}" ${d === Number(sl.day) ? 'selected' : ''}>${DAY_LABEL[d]}</option>`).join('')}</select></div>
  <div class="field"><label>開始</label><input name="start" type="time" class="input" value="${sl.start}" required></div>
  <div class="field"><label>結束</label><input name="end" type="time" class="input" value="${sl.end}" required></div>
  <button type="button" class="btn ghost small cc-del-slot" data-action="cc-del-slot" aria-label="刪除這個時段" title="刪除這個時段">✕</button>
</div>`;
const ccFields = (c = {}) => `
  <div class="field"><label>課名</label><input name="name" class="input" required maxlength="40" placeholder="例如：資料庫管理" value="${esc(c.name || '')}"></div>
  <div class="row">
    <div class="field"><label>開課系所（外系課必填）</label><input name="dept" class="input" maxlength="12" placeholder="例如：太空系" value="${esc(c.dept || '')}"></div>
    <div class="field"><label>課號（選填）</label><input name="code" class="input" maxlength="12" placeholder="例如：SS2001" value="${esc(c.code || '')}"></div>
  </div>
  <div class="row">
    <div class="field"><label>學分</label><input name="credits" type="number" min="0" max="9" value="${c.credits ?? 3}" class="input" required></div>
    <div class="field"><label>類別</label><select name="type" class="input">${[['elective', '選修'], ['required', '必修'], ['general', '通識']].map(([v, l]) => `<option value="${v}" ${c.type === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
  </div>
  <div class="small muted" style="margin-top:6px">上課時段（分兩天上的課，按「＋ 再加一個時段」）</div>
  <div class="cc-slots">${(c.slots?.length ? c.slots : [undefined]).map(slotRow).join('')}</div>
  <button type="button" class="btn ghost small" data-action="cc-add-slot">＋ 再加一個時段</button>
  <div class="row">
    <div class="field"><label>老師（選填）</label><input name="teacher" class="input" maxlength="20" value="${esc(c.teacher || '')}"></div>
    <div class="field"><label>教室（選填）</label><input name="room" class="input" maxlength="20" value="${esc(c.room || '')}"></div>
  </div>`;
function customCourseCard() {
  const mine = (S.user.customCourses || []).filter(c => !c.semester || c.semester === S.user.semester);
  return `<details class="card custom-course" ${mine.length ? 'open' : ''}>
    <summary><b>＋ 找不到的課？自己新增</b><span class="small muted">　例如外系課、新開的課</span></summary>
    ${mine.length ? `<h3 style="margin-top:12px">我新增的課</h3>${mine.map(c => `<div class="row between cc-item">
      <div><b>${esc(c.name)}</b><div class="small muted">${c.credits} 學分・${slotsText(c.slots || [])}${c.teacher ? '・' + esc(c.teacher) : ''}</div></div>
      <div class="row" style="gap:6px"><button type="button" class="btn ghost small" data-action="edit-custom" data-id="${c.id}">修改</button><button type="button" class="btn ghost small" data-action="del-custom" data-id="${c.id}">刪除</button></div>
    </div>`).join('')}<h3 style="margin-top:16px">新增一門</h3>` : ''}
    <p class="small muted">先用上方搜尋找找看；網站已經有的課、或你已經新增過的課，會被擋下來。</p>
    <form data-form="custom-course">${ccFields()}
      <button class="btn secondary block" style="margin-top:10px">新增並加入課表</button>
    </form>
  </details>`;
}

// 檢查自訂課程會不會和網站上的課重複。外系同名課（例如太空系電磁學）填了開課系所就可以新增，
// 課名會自動加上系名；但課號相同、或時間和地科系那門完全一樣，就是同一門課，擋下來。
const isGeo = d => !d || /地科|地球科學|地球/.test(d);
const sameSlots = (a = [], b = []) => a.length === b.length && a.every(x => b.some(y => y.day === x.day && y.start === x.start && y.end === x.end));
function checkCustom(fd, slots, excludeId = null) {
  const p = S.user;
  let name = fd.get('name').trim();
  const dept = (fd.get('dept') || '').trim(), code = (fd.get('code') || '').trim().toUpperCase();
  if (!name) return { err: '請填課名' };
  const others = S.catalog.courses.filter(c => c.id !== excludeId);
  if (code) {
    const byCode = others.find(c => (c.code || '').toUpperCase().split(/[\/／、,\s]+/).includes(code));
    if (byCode) return { err: `課號 ${code} 就是網站上的「${byCode.name}」，請用上方搜尋直接加入`, search: byCode };
  }
  const base = others.filter(c => !c.custom && norm(c.name) === norm(name));
  if (base.length) {
    const c0 = base[0];
    if (isGeo(dept)) return { err: `網站已經有「${c0.name}」${c0.code ? `（${c0.code}）` : ''}。如果你要加的是別系的同名課，請在「開課系所」填系名，例如：太空系`, search: c0 };
    const offs = offeringsOf(p.semester);
    const twin = base.find(c => sameSlots(offeringOf(offs, c.id)?.slots, slots));
    if (twin) return { err: `時間和網站上的「${twin.name}」完全一樣，應該是同一門課，請用上方搜尋直接加入`, search: twin };
    if (!name.includes(dept)) name = `${name}（${dept}）`;
  }
  const mine = others.find(c => c.custom && norm(c.name) === norm(name));
  if (mine) return { err: `你已經新增過「${mine.name}」了，可以在上面的「我新增的課」修改` };
  return { name, dept, code };
}

// 讀表單裡的時段；有錯就回傳錯誤訊息
function readSlots(fd) {
  const days = fd.getAll('day'), starts = fd.getAll('start'), ends = fd.getAll('end');
  const slots = days.map((d, i) => ({ day: Number(d), start: starts[i], end: ends[i] }));
  if (!slots.length) return { err: '至少要有一個上課時段' };
  for (const sl of slots) if (!sl.start || !sl.end || toMin(sl.end) <= toMin(sl.start)) return { err: `${DAY_LABEL[sl.day]}的結束時間要晚於開始時間` };
  for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
    const a = slots[i], b = slots[j];
    if (a.day === b.day && toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end)) return { err: `${DAY_LABEL[a.day]}的兩個時段重疊了` };
  }
  return { slots };
}

// 比對課名用：去掉空白、括號與大小寫差異
const norm = normName;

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
  const peWhy = peBlock(c, p, S.courseMap);
  if (peWhy) { toast(peWhy); return false; }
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
  'sel-view'(el) { try { localStorage.setItem('dike-sel-compact', el.dataset.v); } catch { /* 忽略 */ } core.render(); },
  'sel-f'(el) {
    const f = F(), { g, v } = el.dataset;
    if (g === 'flag') f[v] = !f[v];
    else f[g] = f[g].includes(v) ? f[g].filter(x => x !== v) : [...f[g], v];
    core.render();
  },
  'sel-clear'() { F().q = ''; core.render(); },
  'sel-reset'() { S.ui.selFilter = { ...NEW_F(), q: F().q }; core.render(); },
  async 'toggle-plan'(el) { await togglePlan(el.dataset.id); core.render(); },
  async 'confirm-plan'() {
    const plan = S.user.plan || [];
    if (!plan.length) { toast('還沒有加入任何課程喔'); return; }
    if (!await ask(`確定 ${S.user.semester} 學期要修這 ${plan.length} 門課（${sumCredits(plan, S.courseMap)} 學分）嗎？加退選時仍可回來修改。`)) return;
    await saveUser({ mode: 'semester' });
    toast('已確定課程，進入學期中模式');
    core.go('home');
  },
  async 'back-to-select'() {
    await saveUser({ mode: 'select' });
    toast('已回到選課模式，改完記得再按一次確定');
    core.go('select');
  },
  // 課表上的課：點一下看資料；右鍵（或資料視窗裡的按鈕）移出課表
  'tt-course'(el) {
    const id = el.dataset.id, c = S.courseMap[id];
    if (!c) return;
    const o = offeringOf(offeringsOf(S.user.semester), id) || {};
    const r = ratingsMap()[id];
    const row = (k, v) => v ? `<div class="row between tt-info"><span class="muted">${k}</span><b>${v}</b></div>` : '';
    openModal(`${modalHead(c.name)}
      ${row('課號', esc(c.code || (c.custom ? '自訂課程' : '')))}
      ${row('學分', c.creditsUnknown ? '待確認' : c.credits + ' 學分')}
      ${row('類別', KIND_LABEL[kindOf(c)] + (c.category ? `・${esc(c.category)}` : ''))}
      ${row('時間', esc(slotsText(o.slots || [])))}
      ${row('老師', esc(o.teacher || c.teacher || ''))}
      ${row('教室', esc(o.room || c.room || ''))}
      ${row('評價', r ? `★ ${r.overall}` : '')}
      <div class="row" style="gap:8px;margin-top:16px;flex-wrap:wrap">
        ${c.custom ? `<button type="button" class="btn secondary" data-action="edit-custom" data-id="${id}">修改這門自訂課程</button>` : `<button type="button" class="btn secondary" data-action="detail" data-id="${id}">課程詳情・考古・評價</button>`}
        <button type="button" class="btn ghost" data-action="tt-drop" data-id="${id}">移出課表（退選）</button>
      </div>
      <p class="small muted" style="margin-top:10px">小提醒：電腦上也可以在課表的課上按右鍵，直接移出課表。這裡只改網站上的課表，學校選課系統要另外退選。</p>`);
  },
  async 'tt-drop'(el) {
    const id = el.dataset.id, c = S.courseMap[id];
    if (!c || !await ask(`把「${c.name}」移出課表？`)) return;
    closeModal();
    await togglePlan(id);
    core.render();
  },
  'cc-add-slot'(el) {
    const box = el.closest('form').querySelector('.cc-slots');
    const last = [...box.querySelectorAll('.cc-slot')].pop();
    box.insertAdjacentHTML('beforeend', slotRow(last ? { day: Math.min(7, Number(last.querySelector('[name=day]').value) + 2), start: last.querySelector('[name=start]').value, end: last.querySelector('[name=end]').value } : undefined));
  },
  'cc-del-slot'(el) {
    const box = el.closest('.cc-slots');
    if (box.querySelectorAll('.cc-slot').length <= 1) { toast('至少要留一個上課時段'); return; }
    el.closest('.cc-slot').remove();
  },
  'edit-custom'(el) {
    const c = (S.user.customCourses || []).find(x => x.id === el.dataset.id);
    if (!c) return;
    openModal(`${modalHead('修改自訂課程')}<form data-form="custom-edit"><input type="hidden" name="id" value="${c.id}">${ccFields(c)}
      <button class="btn block" style="margin-top:10px">儲存修改</button></form>`);
  },
  async 'del-custom'(el) {
    const id = el.dataset.id;
    const c = S.courseMap[id];
    if (!await ask(`刪除自訂課程「${c?.name || ''}」？會一併從課表移除。`)) return;
    await saveUser({ customCourses: (S.user.customCourses || []).filter(x => x.id !== id),
      plan: (S.user.plan || []).filter(x => x !== id), completed: (S.user.completed || []).filter(x => x !== id) });
    toast('已刪除自訂課程');
    core.render();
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
  async 'custom-course'(fd) {
    const p = S.user;
    const { slots, err } = readSlots(fd);
    if (err) { toast(err); return; }
    const chk = checkCustom(fd, slots);
    if (chk.err) {
      toast(chk.err);
      if (chk.search && offeringOf(offeringsOf(p.semester), chk.search.id)) { F().q = chk.search.name; core.render(); }
      return;
    }
    const { name, dept, code } = chk;
    const id = `my-${Date.now().toString(36)}`;
    const offerings = [...offeringsOf(p.semester), { courseId: id, semester: p.semester, slots }];
    const cf = conflictsFor(id, p.plan || [], offerings, p.unavailable || []);
    if (cf.courses.length) { toast(`與 ${cf.courses.map(courseName).join('、')} 衝堂，無法新增`); return; }
    if (cf.blocked.length) { toast(`撞到「${cf.blocked[0].label}」，無法新增`); return; }
    const cc = { id, name, dept, code, credits: Number(fd.get('credits')) || 0, type: /^(CC|GS)/i.test(code) ? 'general' : fd.get('type'), semester: p.semester, slots,
      teacher: fd.get('teacher').trim(), room: fd.get('room').trim() };
    await saveUser({ customCourses: [...(p.customCourses || []), cc], plan: [...(p.plan || []), id] });
    toast(`已新增「${name}」並加入課表`);
    core.render();
  },
  async 'custom-edit'(fd) {
    const p = S.user, id = fd.get('id');
    const { slots, err } = readSlots(fd);
    if (err) { toast(err); return; }
    const chk = checkCustom(fd, slots, id);
    if (chk.err) { toast(chk.err); return; }
    const { name, dept, code } = chk;
    const offerings = [...offeringsOf(p.semester).filter(o => o.courseId !== id), { courseId: id, semester: p.semester, slots }];
    if ((p.plan || []).includes(id)) {
      const cf = conflictsFor(id, (p.plan || []).filter(x => x !== id), offerings, p.unavailable || []);
      if (cf.courses.length) { toast(`與 ${cf.courses.map(courseName).join('、')} 衝堂，請改時段`); return; }
      if (cf.blocked.length) { toast(`撞到「${cf.blocked[0].label}」，請改時段`); return; }
    }
    const list = (p.customCourses || []).map(c => c.id === id ? { ...c, name, dept, code, credits: Number(fd.get('credits')) || 0, type: /^(CC|GS)/i.test(code) ? 'general' : fd.get('type'), slots,
      teacher: fd.get('teacher').trim(), room: fd.get('room').trim() } : c);
    await saveUser({ customCourses: list });
    closeModal();
    toast(`已更新「${name}」`);
    core.render();
  },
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
