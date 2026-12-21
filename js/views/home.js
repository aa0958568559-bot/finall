// 首頁：依模式切換（F08、F10、F11、F15）
import { S, saveUser, offeringsOf, courseName } from '../state.js';
import { esc, progressBar, empty, openModal, closeModal, modalHead } from '../ui.js';
import { graduationProgress, programProgress, sumCredits } from '../logic/credits.js';
import { toMin, daysUntil, whenText, feedbackDue, offeringOf, eventOccurrences, ymd, parseYmd } from '../logic/schedule.js';
import { core } from '../core.js';

function progressCard() {
  const p = S.user;
  const g = graduationProgress(p, S.courseMap, S.catalog.graduation);
  const progs = (p.programs || []).map(id => S.catalog.programs.find(x => x.id === id)).filter(Boolean).slice(0, 3);
  return `<div class="card">
    <div class="card-head"><h2>我的學分進度</h2><a class="btn ghost small" href="#/progress">看全部</a></div>
    <div class="row between"><span>畢業學分</span><b>${g.total.done + g.total.doing} / ${g.total.need}</b></div>
    ${progressBar(g.total.done, g.total.doing, g.total.need, true)}
    <div class="legend"><span><i class="lg-done"></i>已修 ${g.total.done}</span><span><i class="lg-doing"></i>修課中 ${g.total.doing}</span></div>
    ${progs.map(pr => {
      const pp = programProgress(pr, p, S.courseMap);
      const left = Math.max(0, pr.need - pp.done - pp.doing);
      return `<div style="margin-top:12px"><div class="row between"><span class="small">${esc(pr.name)}</span><span class="small muted">${pp.done + pp.doing} / ${pr.need}</span></div>${progressBar(pp.done, pp.doing, pr.need)}<div class="small ${left ? 'muted' : 'ok'}">${left ? `還差 ${left} 學分就達標囉` : '已達標，記得申請認證'}</div></div>`;
    }).join('') || '<p class="muted small">還沒選擇目標學程，可以到「我的」設定。</p>'}
  </div>`;
}

// ---------- 公告 ----------
const SEEN_KEY = 'dike-ann-seen';
const seenTs = () => { try { return Number(localStorage.getItem(SEEN_KEY)) || 0; } catch { return 0; } };
const markSeen = () => { try { localStorage.setItem(SEEN_KEY, String(Math.max(0, ...S.announcements.map(a => a.ts || 0)))); } catch { /* 忽略 */ } };
const annBody = t => esc(t).replace(/\n/g, '<br>');
const annItem = (a, full) => `<div class="ann-item">
  <div class="row between"><b>${a.pinned ? '📌 ' : ''}${esc(a.title)}</b><span class="small muted">${esc(a.createdAt || '')}</span></div>
  <div class="small ${full ? '' : 'ann-clip'}">${annBody(a.body)}</div></div>`;
function announcementCard() {
  const list = S.announcements || [];
  if (!list.length) return '';
  const fresh = list.filter(a => (a.ts || 0) > seenTs()).length;
  return `<div class="card ann-card">
    <div class="card-head"><h2>📢 公告${fresh ? ` <span class="badge">${fresh} 則新的</span>` : ''}</h2>${list.length > 2 || list.some(a => (a.body || '').length > 80) ? '<button class="btn ghost small" data-action="ann-all">看全部</button>' : ''}</div>
    ${list.slice(0, 2).map(a => annItem(a, false)).join('')}
  </div>`;
}
// 有新公告時，打開網站先跳出來一次
export function popupAnnouncements() {
  const fresh = (S.announcements || []).filter(a => (a.ts || 0) > seenTs());
  if (!fresh.length) return;
  openModal(`${modalHead('📢 新公告')}${fresh.map(a => annItem(a, true)).join('')}<button class="btn block" style="margin-top:12px" data-action="ann-ok">知道了</button>`);
}

function feedbackCard() {
  const p = S.user;
  return `<div class="card hero span-2">
    <div class="row between"><h2>這學期辛苦了！</h2><button class="btn ghost small" data-action="feedback-later">下學期再說</button></div>
    <p>要不要幫學弟妹留下一點經驗？為這學期修的課寫評價、上傳考古題，都會幫到下一屆。</p>
    <div class="chips">${(p.plan || []).map(id => `<button class="chip" data-action="detail" data-id="${id}" data-tab="review">評價 ${esc(courseName(id))}</button>`).join('')}</div>
    <div class="row" style="margin-top:12px"><a class="btn" href="#/exams?upload=1">上傳考古題</a></div>
  </div>`;
}

export function render() {
  const p = S.user;
  const hour = new Date().getHours();
  const hi = hour < 11 ? '早安' : hour < 18 ? '午安' : '晚安';

  if (p.mode !== 'semester') {
    const credits = sumCredits(p.plan || [], S.courseMap);
    return `
      <div class="page-head"><div><div class="hello">${hi}，${esc(p.name)}！</div><p class="muted">${esc(p.semester)} 學期的選課開始了，一起把課排好吧</p></div></div>
      ${announcementCard()}
      <div class="mascot-tip home-tip"><span aria-hidden="true">🐼</span><span>熊貓和小海龜陪你慢慢排課，先完成必修就很棒了。</span><span aria-hidden="true">🐢</span></div>
      <div class="grid grid-2">
        <div class="card hero">
          <h2>選課助手</h2>
          <p>目前已排 <b>${(p.plan || []).length}</b> 門課、<b>${credits}</b> 學分。系統會幫你檢查衝堂、可互相抵用的課，以及每門課能同時滿足幾個學程。</p>
          <div class="row" style="margin-top:12px"><a class="btn" href="#/select">開始選課</a><a class="btn secondary" href="#/ai">請 AI 幫我排</a></div>
        </div>
        ${progressCard()}
      </div>`;
  }

  const offerings = offeringsOf(p.semester);
  const today = new Date().getDay();
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const todays = [];
  (p.plan || []).forEach(id => { const o = offeringOf(offerings, id); if (o) o.slots.filter(s => s.day === today).forEach(s => todays.push({ id, o, s })); });
  todays.sort((a, b) => toMin(a.s.start) - toMin(b.s.start));
  const todayText = ymd(new Date());
  const weekEnd = parseYmd(todayText); weekEnd.setDate(weekEnd.getDate() + 6);
  const upcoming = S.events.flatMap(e => eventOccurrences(e, todayText, ymd(weekEnd)).map(occurrence => ({ ...occurrence, n: daysUntil(occurrence.date) })))
    .sort((a, b) => a.n - b.n || (a.time || '').localeCompare(b.time || ''));
  const nextExam = upcoming.find(e => ['小考', '期中考', '期末考'].includes(e.type));
  const nextCourse = nextExam ? encodeURIComponent(nextExam.courseId) : '';
  const cramHref = nextExam ? `#/exams?course=${nextCourse}&cram=1` : '#/exams';
  const courseExamsHref = nextExam ? `#/exams?course=${nextCourse}` : '#/exams';

  return `
    <div class="page-head"><div><div class="hello">${hi}，${esc(p.name)}！${todays.length ? `今天有 ${todays.length} 堂課` : '今天沒有課'}</div><p class="muted">${esc(p.semester)} 學期中・加油，你一定可以順順的</p></div></div>
    ${announcementCard()}
    <div class="mascot-tip home-tip"><span aria-hidden="true">🐢</span><span>今天也照自己的步調來；小海龜和熊貓都在幫你加油。</span><span aria-hidden="true">🐼</span></div>
    <div class="grid grid-2">
      ${feedbackDue(p) ? feedbackCard() : ''}
      <div class="card">
        <div class="card-head"><h2>今天的課</h2><a class="btn ghost small" href="#/timetable">完整課表</a></div>
        ${todays.length ? `<ul class="timeline">${todays.map(({ id, o, s }) => { const now = nowMin >= toMin(s.start) && nowMin < toMin(s.end); return `<li class="${now ? 'now' : ''}"><span class="time">${s.start}</span><span class="grow"><b>${esc(courseName(id))}</b><br><span class="small muted">${esc(o.teacher)}${o.room ? '・' + esc(o.room) : ''}・到 ${s.end}</span></span>${now ? '<span class="tag orange">進行中</span>' : ''}</li>`; }).join('')}</ul>` : empty('今天沒課，好好休息一下吧')}
      </div>
      <div class="card">
        <div class="card-head"><h2>未來 7 天</h2><a class="btn ghost small" href="#/timetable">新增考試或作業</a></div>
        ${upcoming.length ? `<ul class="list">${upcoming.slice(0, 5).map(e => `<li class="list-item"><div class="grow"><b>${whenText(e.n)}・${esc(courseName(e.courseId))}${esc(e.type)}</b><div class="small muted">${esc(e.date)} ${esc(e.time || '')}${e.title ? '・' + esc(e.title) : ''}</div></div>${e.n <= 1 ? '<span class="tag amber">快到囉</span>' : ''}${e.remind ? '<span class="tag green" title="匯出行事曆時會前一天提醒">提醒</span>' : ''}</li>`).join('')}</ul>` : empty('未來 7 天沒有考試或作業', '<a class="btn secondary small" href="#/timetable">新增一筆</a>')}
      </div>
      ${progressCard()}
      <div class="card hero">
        <h2>考前衝刺</h2>
        ${nextExam ? `<p><b>${esc(courseName(nextExam.courseId))}${esc(nextExam.type)}</b>${nextExam.n === 0 ? '就是今天，加油！' : `還有 <b class="big-num">${nextExam.n}</b> 天`}</p>` : '<p>最近 7 天沒有考試，可以先翻翻考古題，平常就打好底。</p>'}
        <div class="row"><a class="btn" href="${cramHref}">${nextExam ? '開始這門課的複習' : '選課開始複習'}</a><a class="btn ghost" href="${courseExamsHref}">${nextExam ? '看這門課的歷年考古題' : '瀏覽考古題'}</a></div>
      </div>
    </div>`;
}

export const actions = {
  'ann-all'() { openModal(`${modalHead('📢 全部公告')}${(S.announcements || []).map(a => annItem(a, true)).join('')}`); markSeen(); },
  'ann-ok'() { markSeen(); closeModal(); core.render(); },
  async 'feedback-later'() { await saveUser({ feedbackDismissed: S.user.semester }); core.render(); }
};
