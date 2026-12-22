// F09 個人課表與事件、F10 匯出手機行事曆
import { db } from '../services/index.js';
import { S, offeringsOf, courseName } from '../state.js';
import { esc, toast, timetable, empty, download, ask } from '../ui.js';
import { EVENT_TYPES, daysUntil, whenText, ymd, offeringOf, nextEventDate } from '../logic/schedule.js';
import { buildIcs } from '../logic/ics.js';
import { planItems } from './select.js';
import { core } from '../core.js';

export function render() {
  const p = S.user;
  const plan = p.plan || [];
  const today = ymd(new Date());
  const events = [...S.events].map(e => {
    const nextDate = nextEventDate(e, today);
    return { ...e, nextDate, nextDays: nextDate ? daysUntil(nextDate) : daysUntil(e.repeatUntil || e.date) };
  }).sort((a, b) => (a.nextDate || a.date).localeCompare(b.nextDate || b.date) || (a.time || '').localeCompare(b.time || ''));
  return `
    <div class="page-head">
      <div><h1>我的課表</h1><p class="muted">${p.mode === 'semester' ? `${esc(p.semester)} 學期中` : `${esc(p.semester)} 選課中：這是預覽課表，確定課程後進入學期中模式`}</p></div>
      <div class="row"><button class="btn secondary" data-action="export-ics">匯出到手機行事曆</button>${p.mode === 'semester' ? '' : '<a class="btn" href="#/select">去選課</a>'}</div>
    </div>
    <div class="split">
      <div class="card">${plan.length || (p.unavailable || []).length ? timetable(planItems(plan, p.semester), p.unavailable || [], 40) : empty('還沒有排課，先到選課助手加入課程吧', '<a class="btn secondary small" href="#/select">去選課助手</a>')}</div>
      <div class="grid">
        <div class="card">
          <h2>新增考試或作業</h2>
          ${plan.length ? `<form data-form="event">
            <div class="row">
              <div class="field"><label for="e-course">課程</label><select id="e-course" name="courseId" class="input">${plan.map(id => `<option value="${id}">${esc(courseName(id))}</option>`).join('')}</select></div>
              <div class="field"><label for="e-type">類型</label><select id="e-type" name="type" class="input">${EVENT_TYPES.map(t => `<option>${t}</option>`).join('')}</select></div>
            </div>
            <div class="row" style="margin-top:10px">
              <div class="field"><label for="e-date">日期</label><input id="e-date" name="date" type="date" class="input" value="${ymd(new Date())}" required></div>
              <div class="field"><label for="e-time">時間</label><input id="e-time" name="time" type="time" class="input" value="10:00"></div>
            </div>
            <div class="field" style="margin-top:10px"><label for="e-title">說明（選填）</label><input id="e-title" name="title" class="input" maxlength="40" placeholder="例如：範圍第 1～3 章"></div>
            <label class="row small" style="margin-bottom:8px"><input type="checkbox" name="weekly" data-weekly-repeat> 每週固定重複</label>
            <div class="field weekly-end-field"><label for="e-repeat-until">重複到</label><input id="e-repeat-until" name="repeatUntil" type="date" class="input" disabled><span class="small muted">例如每週小考或固定報告時段。</span></div>
            <label class="row small" style="margin-bottom:12px"><input type="checkbox" name="remind" checked> 前一天提醒我（匯出到行事曆時生效）</label>
            <button class="btn block">新增</button>
          </form>` : '<p class="muted small">先排好課，才能為課程新增考試或作業。</p>'}
        </div>
        <div class="card">
          <h2>考試與作業</h2>
          ${events.length ? `<ul class="list">${events.map(e => { const n = e.nextDays; const when = e.repeatUntil ? (e.nextDate ? `每週固定・下次 ${e.nextDate}・至 ${e.repeatUntil}` : `每週固定・已結束（${e.repeatUntil}）`) : `${esc(e.date)} ${esc(e.time || '')}・${whenText(n)}`; return `<li class="list-item ${n < 0 ? 'past' : ''}"><div class="grow"><b>${esc(courseName(e.courseId))}・${esc(e.type)}</b><div class="small muted">${when}${e.repeatUntil && e.time ? `・${esc(e.time)}` : ''}${e.title ? '・' + esc(e.title) : ''}</div></div>${n >= 0 && n <= 1 ? '<span class="tag amber">快到囉</span>' : ''}<button class="btn ghost small" data-action="del-event" data-id="${esc(e.id)}" aria-label="刪除 ${esc(courseName(e.courseId))}${esc(e.type)}">${e.repeatUntil ? '刪除整組' : '刪除'}</button></li>`; }).join('')}</ul>` : empty('還沒有考試或作業')}
          <p class="small muted" style="margin-top:12px">「匯出到手機行事曆」會下載 .ics 檔：手機直接開啟，或在 Google 日曆的「設定 → 匯入」加入。每週上課前 15 分鐘提醒，勾選提醒的考試與作業前一天提醒。</p>
        </div>
      </div>
    </div>`;
}

export const actions = {
  async 'del-event'(el) {
    const event = S.events.find(e => e.id === el.dataset.id);
    if (!await ask(event?.repeatUntil ? '這是每週固定事件，刪除會移除整組重複安排。確定嗎？' : '確定刪除這筆考試或作業？')) return;
    await db.deleteEvent(S.account.uid, el.dataset.id);
    S.events = S.events.filter(e => e.id !== el.dataset.id);
    toast('已刪除');
    core.render();
  },
  'export-ics'() {
    const p = S.user;
    const offs = offeringsOf(p.semester);
    const classes = (p.plan || []).map(id => { const o = offeringOf(offs, id); return o ? { name: courseName(id), teacher: o.teacher, slots: o.slots } : null; }).filter(Boolean);
    if (!classes.length && !S.events.length) { toast('還沒有課程或事件可以匯出'); return; }
    const events = S.events.map(e => ({ ...e, label: `${courseName(e.courseId)} ${e.type}${e.title ? '：' + e.title : ''}` }));
    download(`中央地科順起來-${p.semester}.ics`, buildIcs(classes, events), 'text/calendar;charset=utf-8');
    toast('已下載行事曆檔，打開它就能加入手機行事曆');
  }
};

export const forms = {
  async event(fd) {
    const date = fd.get('date');
    const weekly = fd.get('weekly') === 'on';
    const repeatUntil = weekly ? fd.get('repeatUntil') : '';
    if (weekly && !repeatUntil) { toast('請選擇每週重複的結束日期'); return; }
    if (weekly && repeatUntil < date) { toast('重複結束日期不能早於第一次日期'); return; }
    const ev = { courseId: fd.get('courseId'), type: fd.get('type'), date, time: fd.get('time') || '',
      title: fd.get('title').trim(), remind: fd.get('remind') === 'on', repeatUntil: repeatUntil || null };
    S.events.push(await db.addEvent(S.account.uid, ev));
    toast('已新增');
    core.render();
  }
};
