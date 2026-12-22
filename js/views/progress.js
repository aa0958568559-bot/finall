import { peStatus, PE1_NEED, PE2_NEED } from '../logic/pe.js';
// F11 學分進度
import { S, courseName, byGrade } from '../state.js';
import { esc, progressBar, empty } from '../ui.js';
import { graduationProgress, programProgress, extraRules, graduationRule } from '../logic/credits.js';
import { equivalentCourseIds } from '../logic/schedule.js';
import { sourceNote } from '../logic/sources.js';
import { CORE_GROUP_LABEL } from '../services/data/official.js';

const NAMES = { required: '必修（院訂・系訂・核心必選）', elective: '選修', general: '共同必修與通識' };

export function render() {
  const p = S.user;
  const g = graduationProgress(p, S.courseMap, S.catalog.graduation);
  const progs = (p.programs || []).map(id => S.catalog.programs.find(x => x.id === id)).filter(Boolean);
  const left = Math.max(0, g.total.need - g.total.done - g.total.doing);
  return `
    <div class="page-head"><div><h1>我的學分進度</h1><p class="muted">套用 ${esc(p.entryYear)} 學年度入學畢業規定・互相抵用的課只採計一門</p></div><a class="btn secondary" href="#/me">修改已修課程</a></div>
    ${sourceNote('畢業規定')}
    <div class="card" style="margin-bottom:20px">
      <div class="row between"><h2>畢業學分</h2><b class="big-num">${g.total.done + g.total.doing} <span class="muted small">/ ${g.total.need}</span></b></div>
      ${progressBar(g.total.done, g.total.doing, g.total.need, true)}
      <div class="legend"><span><i class="lg-done"></i>已修 ${g.total.done}</span><span><i class="lg-doing"></i>修課中 ${g.total.doing}</span><span>還差 ${left}</span></div>
      <div class="grid grid-3" style="margin-top:16px">${g.groups.map(x => `<div><div class="row between"><span class="small">${NAMES[x.type]}</span><span class="small muted">${x.done + x.doing} / ${x.need}</span></div>${progressBar(x.done, x.doing, x.need)}</div>`).join('')}</div>
    </div>
    ${peCard()}
    ${requiredTable()}
    ${extraCard()}
    ${progs.length ? `<div class="grid grid-3">${progs.map(pr => {
      const pp = programProgress(pr, p, S.courseMap);
      const a = Math.min(100, (pp.done / pr.need) * 100), b = Math.min(100 - a, (pp.doing / pr.need) * 100);
      const lack = Math.max(0, pr.need - pp.done - pp.doing);
      const courseState = id => (p.completed || []).includes(id) ? '已修' : (p.plan || []).includes(id) ? '修課中' : '未修';
      const courseLine = id => `<li><button class="linklike" data-action="detail" data-id="${id}">${esc(S.courseMap[id]?.name || id)}</button><span class="tag ${courseState(id) === '已修' ? 'green' : courseState(id) === '修課中' ? 'orange' : ''}">${courseState(id)}</span></li>`;
      const courseDetails = pr.tiers
        ? pr.tiers.map(t => `<section class="program-tier"><b>${esc(t.name)}</b><span class="small muted">${esc(t.rule)}</span><ul class="plain small">${t.courses.map(courseLine).join('')}</ul></section>`).join('')
        : `<ul class="plain small">${pr.courses.map(courseLine).join('')}</ul>`;
      return `<div class="card">
        <h3>${esc(pr.name)}</h3><p class="small muted" style="margin:2px 0 0">${pr.kind}</p>
        <div class="ring" style="--p:${a};--q:${b}"><div><b>${pp.done + pp.doing}/${pr.need}</b><span class="small muted">學分</span></div></div>
        <p class="small center ${lack ? '' : 'ok'}">${lack ? `還差 ${lack} 學分就達標囉` : '已達標，記得申請認證'}</p>
        <p class="small"><b>已修</b>：${pp.doneCourses.map(c => esc(c.name)).join('、') || '無'}</p>
        ${pp.doingCourses.length ? `<p class="small"><b>修課中</b>：${pp.doingCourses.map(c => esc(c.name)).join('、')}</p>` : ''}
        <details class="program-courses"><summary>課程清單・${pr.courses.length} 門</summary>${courseDetails}${pr.note ? `<p class="small muted">${esc(pr.note)}</p>` : ''}</details>
        <p class="small"><b>建議下一門</b>：${byGrade(pp.next, S.user.grade).slice(0, 3).map(c => `<button class="linklike" data-action="detail" data-id="${c.id}">${esc(c.name)}</button>`).join('、') || '無'}</p>
      </div>`;
    }).join('')}</div>` : `<div class="card">${empty('還沒選擇目標學程', '<a class="btn secondary small" href="#/me">到「我的」設定</a>')}</div>`}`;
}

// 應修科目表的其他畢業條件
function extraCard() {
  const x = extraRules(S.user, S.courseMap, S.catalog.graduation);
  if (!x) return '';
  const mark = t => t.state === 'done' ? `${esc(t.course.name)}` : `${esc(t.course.name)}（修課中）`;
  const okGroups = x.groups.filter(g => g.taken.length).length;
  const coreLack = Math.max(0, x.coreMin - x.coreCredits);
  return `<div class="card" style="margin-bottom:20px">
    <div class="row between"><h2>其他畢業條件</h2><span class="small muted">${esc(x.label || '')}</span></div>
    <div class="grid grid-2" style="margin-top:8px">
      <div><h3>系訂核心選修</h3>
        <p class="small ${okGroups === 3 && !coreLack ? 'ok' : ''}">三領域已完成 ${okGroups} / 3・合計 ${x.coreCredits} / ${x.coreMin} 學分${okGroups === 3 && !coreLack ? '・已達標' : ''}</p>
        <ul class="plain small">${x.groups.map(g => `<li><b>${CORE_GROUP_LABEL[g.group] || g.group}</b>：${g.taken.length ? g.taken.map(mark).join('、') : `<span class="muted">還沒修，可選 ${g.ids.map(id => S.courseMap[id]?.name).filter(Boolean).join('、')}</span>`}</li>`).join('')}</ul>
      </div>
      <div><h3>本系（GP）選修</h3>
        <p class="small">核心選修以外的 GP 課程：${x.gpCredits} / ${x.gpNeed} 學分${x.gpCredits >= x.gpNeed ? '・已達標' : `・還差 ${x.gpNeed - x.gpCredits} 學分`}</p>
        ${progressBar(Math.min(x.gpCredits, x.gpNeed), 0, x.gpNeed)}
      </div>
    </div>
    <details style="margin-top:12px"><summary class="small">應修科目表備註</summary><ul class="small">${x.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></details>
  </div>`;
}

export const actions = {};
export { courseName };

// 我的必修課表：依年級、上下學期列出本系必修與共同必修，標出已修、修課中、本學期已排、未修
function peCard() {
  const p = S.user;
  const st = peStatus(p, S.courseMap);
  const doing = p.mode === 'semester' ? '修課中' : '本學期已排';
  const row = (label, done, need, detail, doingList) => `<div class="row between small" style="margin:6px 0"><span><b>${label}</b> ${detail}</span>
    <span class="tag ${done >= need ? 'green' : doingList.length ? 'orange' : ''}">${done}/${need}${doingList.length ? `・${doing} ${doingList.length}` : ''}</span></div>`;
  const all = st.pe1Done >= PE1_NEED && st.pe2Done >= PE2_NEED;
  return `<details class="card"${all ? '' : ' open'}><summary><h2 style="display:inline">🏸 體育</h2> <span class="small muted">${all ? '已修滿' : '0 學分必修，不算畢業學分，但要修完才能畢業'}</span></summary>
    ${row('大一體育', st.pe1Done, PE1_NEED, '（上、下學期各一班）', st.pe1Doing)}
    ${row('體育興趣選課', st.pe2Done, PE2_NEED, `（大四以前修三門不同運動）${st.pe2List.length ? '：' + esc(st.pe2List.join('、')) : ''}`, st.pe2Doing)}
    <p class="small muted">${all ? '想再運動可以選 1 學分的體育選修（PE4 開頭，不算畢業學分）。' : st.pe1Done < PE1_NEED ? '兩學期大一體育修完後，二年級起再選興趣選課。' : `還差 ${PE2_NEED - st.pe2Done} 門興趣選課，選課助手篩選「體育」就找得到。`}已修的體育課到「我的 → 已修課程 → 體育」勾選。</p>
  </details>`;
}

function requiredTable() {
  const p = S.user;
  const rule = graduationRule(S.catalog.graduation, p.entryYear) || {};
  // 地震學／地球物理學I、地球物理學／地球物理學II 這類擇一的必修，依入學年度的規定只列一門
  const pick = new Set([rule.seismo, rule.geophys].filter(Boolean));
  const req = S.catalog.courses.filter(c => !c.custom && (c.type === 'required' || c.category === '共同必修'))
    .filter(c => !pick.size || !equivalentCourseIds(c, S.courseMap).some(id => pick.has(id)) || pick.has(c.id));
  const completed = new Set(p.completed || []);
  const plan = new Set(p.plan || []);
  const has = (set, c) => set.has(c.id) || equivalentCourseIds(c, S.courseMap).some(id => set.has(id));
  const state = c => has(completed, c) ? ['已修', 'green'] : has(plan, c) ? [p.mode === 'semester' ? '修課中' : '本學期已排', 'orange'] : ['未修', ''];
  const grades = ['大一', '大二', '大三', '大四'];
  const done = req.filter(c => has(completed, c));
  const col = (g, term) => {
    const list = req.filter(c => c.grade === g && (c.terms || []).includes(term));
    return list.length ? `<ul class="plain small req-list">${list.map(c => { const [t, cls] = state(c);
      return `<li class="${cls === 'green' ? 'is-done' : ''}"><span>${esc(c.name)}<span class="muted">・${c.credits} 學分</span></span><span class="tag ${cls}">${t}</span></li>`; }).join('')}</ul>` : '<p class="small muted">—</p>';
  };
  return `<details class="card" style="margin-bottom:20px" open>
    <summary class="row between"><h2 style="margin:0">📋 我的必修課表</h2><span class="small muted">已修 ${done.length} / ${req.length} 門・${done.reduce((s, c) => s + c.credits, 0)} / ${req.reduce((s, c) => s + c.credits, 0)} 學分</span></summary>
    <p class="small muted" style="margin-top:8px">依 ${esc(p.entryYear)} 學年度入學規定；國文、外文、微積分、普物等共同必修也列在內。已修的課到「我的」勾選。</p>
    <div class="req-grid">${grades.map(g => `<div class="req-col"><h3>${g}</h3><div class="small muted req-term">上學期</div>${col(g, 1)}<div class="small muted req-term">下學期</div>${col(g, 2)}</div>`).join('')}</div>
  </details>`;
}

