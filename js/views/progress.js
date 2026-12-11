// F11 學分進度
import { S, courseName } from '../state.js';
import { esc, progressBar, empty } from '../ui.js';
import { graduationProgress, programProgress, extraRules } from '../logic/credits.js';
import { CORE_GROUP_LABEL } from '../services/data/official.js';

const NAMES = { required: '必修（院訂・系訂・核心必選）', elective: '選修', general: '共同必修與通識' };

export function render() {
  const p = S.user;
  const g = graduationProgress(p, S.courseMap, S.catalog.graduation);
  const progs = (p.programs || []).map(id => S.catalog.programs.find(x => x.id === id)).filter(Boolean);
  const left = Math.max(0, g.total.need - g.total.done - g.total.doing);
  return `
    <div class="page-head"><div><h1>我的學分進度</h1><p class="muted">套用 ${esc(p.entryYear)} 學年度入學畢業規定・互相抵用的課只採計一門</p></div><a class="btn secondary" href="#/me">修改已修課程</a></div>
    <div class="card" style="margin-bottom:20px">
      <div class="row between"><h2>畢業學分</h2><b class="big-num">${g.total.done + g.total.doing} <span class="muted small">/ ${g.total.need}</span></b></div>
      ${progressBar(g.total.done, g.total.doing, g.total.need, true)}
      <div class="legend"><span><i class="lg-done"></i>已修 ${g.total.done}</span><span><i class="lg-doing"></i>修課中 ${g.total.doing}</span><span>還差 ${left}</span></div>
      <div class="grid grid-3" style="margin-top:16px">${g.groups.map(x => `<div><div class="row between"><span class="small">${NAMES[x.type]}</span><span class="small muted">${x.done + x.doing} / ${x.need}</span></div>${progressBar(x.done, x.doing, x.need)}</div>`).join('')}</div>
    </div>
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
        <p class="small"><b>建議下一門</b>：${pp.next.slice(0, 3).map(c => `<button class="linklike" data-action="detail" data-id="${c.id}">${esc(c.name)}</button>`).join('、') || '無'}</p>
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
