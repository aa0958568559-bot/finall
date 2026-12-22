// F06 課程詳情、F14 課程評價（彈出視窗）
import { notifyAdmin } from '../services/notify.js';
import { db } from '../services/index.js';
import { S, refresh, offeringsOf, courseName, publicReviews, teacherHistory, latestTeacherHistory, isAdmin } from '../state.js';
import { esc, toast, openModal, closeModal, modalHead, stars } from '../ui.js';
import { equivalentCourseIds, offeringOf, slotsText, TYPE_LABEL, GRADES, semYear } from '../logic/schedule.js';
import { programsOf, ratingSummary } from '../logic/credits.js';
import { togglePlan } from './select.js';
import { core } from '../core.js';
import { weeklyPeriods } from '../logic/periods.js';
import { sourceNote } from '../logic/sources.js';

const gradeName = g => `大${'一二三四'[g - 1] || g}`;
const RATING_LABEL = { difficulty: '難易度', gain: '收穫度', sweet: '給分甜度', load: '作業負擔' };

function reviewLine(r) {
  return `<li class="review">
    <div class="small muted">${r.reviewerEntryYear} 級・${esc(r.reviewerGrade)}修課・${r.year} 學年度・${esc(r.teacher)}・成績 ${esc(r.gradeLetter)}${r.status !== 'approved' ? ' <span class="tag amber">審核中</span>' : ''}</div>
    <div class="small">${Object.keys(RATING_LABEL).map(k => `${RATING_LABEL[k]} ${r.ratings[k]}`).join('・')}・建議 ${esc(r.suggestGrade)}</div>
    <p>${esc(r.text)}</p>
  </li>`;
}

export function openCourse(id, tab = 'info') {
  const c = S.courseMap[id];
  if (!c) return;
  const p = S.user;
  const off = offeringOf(offeringsOf(p.semester), id);
  const progs = programsOf(S.catalog.programs, id);
  const pub = publicReviews(id);
  const mine = S.reviews.filter(r => r.courseId === id && r.mine && r.status !== 'approved');
  const sum = ratingSummary(pub);
  const history = teacherHistory(id);
  const examCount = S.exams.filter(e => e.courseId === id && e.status === 'approved').length;
  const latest = S.exams.filter(e => e.courseId === id && e.status === 'approved').reduce((m, e) => Math.max(m, e.year), 0);
  const eq = equivalentCourseIds(c, S.courseMap).map(courseName).join('、') || '無';
  const inPlan = (p.plan || []).includes(id);
  const done = (p.completed || []).includes(id);

  let body;
  if (tab === 'review') body = reviewForm(c, history);
  else body = `
    <div class="tags row">${progs.map((pr, i) => `<span class="tag p${i % 3}">${esc(pr.name)}</span>`).join('') || '<span class="tag">不屬於任何學程</span>'}</div>
    <div class="grid grid-2" style="margin-top:16px">
      <div>
        <h3>修課建議</h3>
        <ul class="plain small">
          <li>建議年級：${esc(c.grade)}</li>
          <li>先備能力：${esc(c.prereq)}</li>
          <li>可互相抵用：${esc(eq)}</li>
        </ul>
        <h3 style="margin-top:12px">歷年授課教授</h3>
        <ul class="plain small">${latestTeacherHistory(c.id).map(o => `<li>${semYear(o.semester)} 學年度：${esc(o.teacher)}</li>`).join('') || '<li class="muted">目前沒有歷年授課資料</li>'}</ul>
      </div>
      <div>
        <h3>學長姐怎麼說</h3>
        ${sum ? `<div class="stars">${Object.keys(RATING_LABEL).map(k => `<div class="star-row"><span>${RATING_LABEL[k]}</span><span>${stars(sum[k])} ${sum[k]}</span></div>`).join('')}</div><p class="small muted">共 ${sum.count} 筆公開評價</p>`
          : `<p class="small muted">公開評價 ${pub.length} 筆，滿 3 筆才顯示平均星級。</p>`}
        <div class="card soft" style="margin-top:12px"><b>這門課的考古題</b><p class="small" style="margin:4px 0 8px">${examCount ? `共 ${examCount} 份・最新 ${latest} 學年度` : '目前還沒有你看得到的考古題'}</p><a class="btn secondary small" href="#/exams?course=${id}" data-action="close-modal-link">前往考古題庫</a></div>
      </div>
    </div>
    <div class="row between" style="margin-top:16px"><h3>評價（依學年度新到舊）</h3><button class="btn secondary small" data-action="detail" data-id="${id}" data-tab="review">寫評價</button></div>
    ${pub.length || mine.length ? `<ul class="plain">${[...mine, ...pub].sort((a, b) => b.year - a.year).map(reviewLine).join('')}</ul>` : '<p class="small muted">還沒有評價，修過的話來寫第一筆吧。</p>'}`;

  openModal(`${modalHead(c.name)}
    <p class="muted" style="margin-top:-8px">${c.creditsUnknown ? '學分待確認' : c.credits + ' 學分'}・${TYPE_LABEL[c.type]}${off ? `・${p.semester} ${esc(off.teacher)}・${slotsText(off.slots)}・每週 ${weeklyPeriods(off.slots)} 節${off.room ? '・' + esc(off.room) : ''}` : `・${p.semester} 未開課`}
      <button class="btn ghost small" data-action="time-wrong" data-id="${id}">時間有誤？</button></p>
    ${sourceNote('課程資料')}
    <form data-form="time-wrong" data-id="${id}" class="card soft time-wrong" hidden>
      <b>回報這門課的時間錯誤</b>
      <p class="small muted" style="margin:4px 0 8px">目前顯示：${off ? esc(slotsText(off.slots)) : '本學期未開課'}。送出後管理員會核對並更新。</p>
      <div class="row"><input name="right" class="input grow" maxlength="80" required placeholder="正確時間，例如：週一 13:00–15:50"><button class="btn small">送出</button></div>
    </form>
    <div class="tabs"><button class="tab ${tab === 'info' ? 'on' : ''}" data-action="detail" data-id="${id}" data-tab="info">課程資訊</button><button class="tab ${tab === 'review' ? 'on' : ''}" data-action="detail" data-id="${id}" data-tab="review">寫評價</button></div>
    ${body}
    ${tab === 'info' ? `<div class="row" style="margin-top:16px">${done ? '<span class="tag green">你已修過</span>' : off ? `<button class="btn" data-action="detail-toggle" data-id="${id}">${inPlan ? '移出課表' : '加入課表'}</button>` : ''}</div>` : ''}`, true);
}

function reviewForm(c, history) {
  const p = S.user;
  const years = [...new Set(history.map(o => semYear(o.semester)))];
  const teachers = [...new Set(history.map(o => o.teacher))];
  const sel = (name, opts, label) => `<div class="field"><label for="rv-${name}">${label}</label><select id="rv-${name}" name="${name}" class="input" required><option value="">請選擇</option>${opts.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join('')}</select></div>`;
  return `<form data-form="review" data-id="${c.id}">
    <p class="small muted">評價會顯示你的入學年度（${p.entryYear} 級）、修課年級與成績，不顯示姓名；管理員審核通過後公開。</p>
    <div class="row">${sel('year', years, '修課學年度')}${sel('teacher', teachers, '授課教授')}</div>
    <div class="row">${sel('reviewerGrade', ['大一', '大二', '大三', '大四', '研究所'], '修課時年級')}${sel('gradeLetter', GRADES, '你的成績等第')}</div>
    <div class="row">${Object.entries(RATING_LABEL).map(([k, l]) => `<div class="field"><label for="rv-${k}">${l}（1～5）</label><select id="rv-${k}" name="${k}" class="input">${[1, 2, 3, 4, 5].map(n => `<option ${n === 3 ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`).join('')}</div>
    ${sel('suggestGrade', ['大一', '大二', '大三', '大四', '不限'], '建議幾年級修')}
    <div class="field"><label for="rv-text">心得</label><textarea id="rv-text" name="text" class="input" rows="4" maxlength="400" required placeholder="例如：先把微積分複習好，期末報告很重要"></textarea></div>
    <button class="btn block">送出評價</button>
  </form>`;
}

export const actions = {
  detail(el) { openCourse(el.dataset.id, el.dataset.tab || 'info'); },
  async 'detail-toggle'(el) { if (await togglePlan(el.dataset.id)) { closeModal(); core.render(); } },
  'close-modal-link'() { closeModal(); },
  'time-wrong'(el) { const f = document.querySelector(`form[data-form="time-wrong"][data-id="${el.dataset.id}"]`); if (f) { f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input').focus(); } }
};

export const forms = {
  async 'time-wrong'(fd, form) {
    const id = form.dataset.id, c = S.courseMap[id], off = offeringOf(offeringsOf(S.user.semester), id);
    const text = `【課程時間有誤】${c?.name || id}（${c?.code || id}）${S.user.semester}：網站顯示「${off ? slotsText(off.slots) : '未開課'}」，回報者說正確是「${fd.get('right').trim()}」`;
    await db.addReport(S.account.uid, { type: '資料錯誤', text, page: 'course', courseId: id });
    notifyAdmin('report', { name: S.user?.name || '', type: '資料錯誤', text, page: 'course' });
    form.hidden = true; form.reset();
    toast('已回報，謝謝！管理員核對後會更新');
  },
  async review(fd, form) {
    const r = { courseId: form.dataset.id, year: Number(fd.get('year')), teacher: fd.get('teacher'),
      ratings: { difficulty: +fd.get('difficulty'), gain: +fd.get('gain'), sweet: +fd.get('sweet'), load: +fd.get('load') },
      text: fd.get('text').trim(), suggestGrade: fd.get('suggestGrade'), reviewerEntryYear: S.user.entryYear,
      reviewerGrade: fd.get('reviewerGrade'), gradeLetter: fd.get('gradeLetter') };
    if (!r.gradeLetter) { toast('請選擇你的成績等第'); return; }
    await db.addReview(S.account.uid, r);
    if (!isAdmin()) notifyAdmin('review', { name: S.user.name, course: courseName(r.courseId) });
    await refresh.reviews();
    toast('已送出評價，管理員審核後公開');
    openCourse(form.dataset.id, 'info');
  }
};
export { gradeName };
