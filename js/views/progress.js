// F11 學分進度
import { S, courseName } from '../state.js';
import { esc, progressBar, empty } from '../ui.js';
import { graduationProgress, programProgress } from '../logic/credits.js';

const NAMES = { required: '系必修', elective: '系選修', general: '通識' };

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
    ${progs.length ? `<div class="grid grid-3">${progs.map(pr => {
      const pp = programProgress(pr, p, S.courseMap);
      const a = Math.min(100, (pp.done / pr.need) * 100), b = Math.min(100 - a, (pp.doing / pr.need) * 100);
      const lack = Math.max(0, pr.need - pp.done - pp.doing);
      return `<div class="card">
        <h3>${esc(pr.name)}</h3><p class="small muted" style="margin:2px 0 0">${pr.kind}</p>
        <div class="ring" style="--p:${a};--q:${b}"><div><b>${pp.done + pp.doing}/${pr.need}</b><span class="small muted">學分</span></div></div>
        <p class="small center ${lack ? '' : 'ok'}">${lack ? `還差 ${lack} 學分就達標囉` : '已達標，記得申請認證'}</p>
        <p class="small"><b>已修</b>：${pp.doneCourses.map(c => esc(c.name)).join('、') || '無'}</p>
        ${pp.doingCourses.length ? `<p class="small"><b>修課中</b>：${pp.doingCourses.map(c => esc(c.name)).join('、')}</p>` : ''}
        <p class="small"><b>建議下一門</b>：${pp.next.slice(0, 3).map(c => `<button class="linklike" data-action="detail" data-id="${c.id}">${esc(c.name)}</button>`).join('、') || '無'}</p>
      </div>`;
    }).join('')}</div>` : `<div class="card">${empty('還沒選擇目標學程', '<a class="btn secondary small" href="#/me">到「我的」設定</a>')}</div>`}`;
}

export const actions = {};
export { courseName };
