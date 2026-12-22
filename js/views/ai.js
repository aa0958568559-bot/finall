// F07 AI 選課建議
import { ai } from '../services/index.js';
import { S, saveUser, offeringsOf, courseName, ratingsMap, byGrade } from '../state.js';
import { esc, toast, empty, ask } from '../ui.js';
import { equivalentCourseIds, offeringOf, slotsText, slotText, DAY_LABEL } from '../logic/schedule.js';
import { requiredMustIds, prefillRequiredPlan } from '../logic/requirements.js';
import { core } from '../core.js';

const LOADS = ['輕鬆', '適中', '衝刺'];
const st = () => S.ui.ai || (S.ui.ai = { plans: null, error: '', chat: [], busy: false });
const required = () => requiredMustIds(S.user, S.catalog, S.user.semester);
const manualPrefs = () => {
  const base = { must: [], never: [], load: '適中', avoidDays: [], avoidEarly: false, ...(S.user.aiPrefs || {}) };
  const requiredIds = required();
  return { ...base, must: base.must.filter(id => !requiredIds.includes(id)), never: base.never.filter(id => !requiredIds.includes(id)) };
};
const prefs = () => {
  const base = manualPrefs();
  const requiredIds = required();
  return { ...base, must: [...new Set([...requiredIds, ...base.must.filter(id => !base.never.includes(id))])], never: base.never.filter(id => !requiredIds.includes(id)) };
};

export async function preload() {
  const p = S.user;
  if (!p || p.mode !== 'select' || !S.catalog) return;
  const result = prefillRequiredPlan(p, S.catalog, p.semester);
  const current = p.plan || [];
  if (result.plan.length !== current.length || result.plan.some((id, index) => id !== current[index]))
    await saveUser({ plan: result.plan });
}

export function render() {
  const p = S.user;
  const s = st();
  const pr = prefs();
  const offs = offeringsOf(p.semester);
  const requiredIds = required();
  const options = byGrade(offs.map(o => o.courseId).filter(id => !(p.completed || []).includes(id) && !equivalentCourseIds(S.courseMap[id], S.courseMap).some(o => (p.completed || []).includes(o)) && !requiredIds.includes(id)), p.grade, id => S.courseMap[id] || {});
  const chips = (key) => pr[key].length
    ? manualPrefs()[key].map(id => `<button class="chip on" data-action="ai-remove" data-k="${key}" data-v="${id}" aria-label="移除 ${esc(courseName(id))}">${esc(courseName(id))} ✕</button>`).join('') || '<span class="small muted">（未設定）</span>'
    : '<span class="small muted">（未設定）</span>';
  const addSel = key => `<select class="input small-input" data-ai-add="${key}" aria-label="新增${key === 'must' ? '一定要修' : '一定不修'}的課"><option value="">＋ 新增課程</option>${options.filter(id => !pr.must.includes(id) && !pr.never.includes(id) && !equivalentCourseIds(S.courseMap[id], S.courseMap).some(other => pr.must.includes(other) || pr.never.includes(other))).map(id => `<option value="${id}">${esc(courseName(id))}</option>`).join('')}</select>`;
  const extra = [...(pr.avoidEarly ? ['避開早上 9 點前的課'] : []), ...pr.avoidDays.map(d => `空出${DAY_LABEL[d]}`)];

  const left = `<div class="card">
    <div class="card-head"><h2>我的條件</h2><span class="mascot-panda" aria-hidden="true">🐼</span></div>
    <div class="mascot-tip"><span aria-hidden="true">🐢</span><span>先把必修排穩，再慢慢挑喜歡的課。</span></div>
    ${requiredIds.length ? `<div class="cond"><b>大${'一二三四'[Number(p.grade) - 1] || ''}必修（自動加入建議）</b><div class="chips">${requiredIds.map(id => `<span class="chip required-chip">${esc(courseName(id))} ✓</span>`).join('')}</div><span class="small muted">已修過的課會略過；必修會保留在 AI 的排課條件中。</span></div>` : ''}
    <div class="cond"><b>一定要修</b><div class="chips">${chips('must')}</div>${addSel('must')}</div>
    <div class="cond"><b>一定不修</b><div class="chips">${chips('never')}</div>${addSel('never')}</div>
    <div class="cond"><b>不能上課的時段</b>${(p.unavailable || []).length ? `<ul class="plain small">${p.unavailable.map(u => `<li>${esc(u.label)}・${slotText(u)}</li>`).join('')}</ul>` : '<span class="small muted">（未設定）</span>'}<a class="small" href="#/select">到選課助手修改</a></div>
    ${extra.length ? `<div class="cond"><b>對話中加入的條件</b><div class="chips">${extra.map(t => `<span class="chip">${t}</span>`).join('')}</div><button class="btn ghost small" data-action="ai-clear-extra">清除</button></div>` : ''}
    <div class="cond"><b>興趣</b><div class="chips">${(p.interests || []).map(t => `<span class="chip">${t}</span>`).join('') || '<span class="small muted">到「我的」設定</span>'}</div></div>
    <div class="cond"><b>這學期想要</b><div class="seg" role="group" aria-label="負擔">${LOADS.map(l => `<button class="${pr.load === l ? 'on' : ''}" data-action="ai-load" data-v="${l}" aria-pressed="${pr.load === l}">${l}</button>`).join('')}</div></div>
    <button class="btn block" data-action="ai-run" ${s.busy ? 'disabled' : ''}>${s.busy ? 'AI 排課中…' : s.plans ? '重新產生建議' : '產生建議'}</button>
  </div>`;

  let right;
  if (s.busy && !s.plans) right = `<div class="card">${empty('AI 正在幫你排課，請稍候…')}</div>`;
  else if (s.error) right = `<div class="card"><div class="warn big">⚠ ${esc(s.error)}</div></div>`;
  else if (!s.plans) right = `<div class="card">${empty('設定好左邊的條件後，按「產生建議」，AI 會排出 2～3 套不衝堂的組合。')}</div>`;
  else right = `<h2 style="margin-bottom:12px">AI 幫你排好了 ${s.plans.length} 套組合</h2>
    <div class="plans">${s.plans.map((pl, i) => `<div class="card plan">
      <h3>組合 ${'ABC'[i]}：${esc(pl.title)}</h3>
      <div class="row small"><span class="tag orange">${pl.credits} 學分</span><span class="tag green">可累積 ${pl.programs.length} 個學程</span><span class="tag">負擔${pl.level}</span></div>
      <ul class="plain small">${pl.courses.map(id => { const o = offeringOf(offeringsOf(p.semester), id); return `<li><b>${esc(courseName(id))}</b> <span class="muted">${o ? slotsText(o.slots) : ''}</span></li>`; }).join('')}</ul>
      <p class="small">${esc(pl.reason)}</p>
      <p class="small ok">✓ 已檢查：無衝堂、未撞到不能上課的時段</p>
      <button class="btn block" data-action="ai-apply" data-i="${i}">一鍵加入課表</button>
    </div>`).join('')}</div>`;

  const chat = `<div class="card" style="margin-top:20px">
    <h2>跟 AI 說你想怎麼調整</h2>
    <div class="chat">${s.chat.map(m => `<div class="bubble ${m.role}">${esc(m.text)}</div>`).join('') || '<p class="small muted">例如：「不要早八」「輕鬆一點」「換掉大氣科學概論」「空出週五」</p>'}</div>
    <form data-form="ai-chat" class="row"><input name="text" class="input grow" placeholder="繼續跟 AI 說你想怎麼調整" maxlength="100" aria-label="調整要求" required><button class="btn" ${s.busy ? 'disabled' : ''}>送出</button></form>
  </div>`;

  return `<div class="page-head"><div><h1>AI 選課建議</h1><p class="muted">${esc(p.semester)} 學期</p></div></div>
    <div class="split ai-split"><div>${left}</div><div>${right}${chat}</div></div>`;
}

async function run() {
  const s = st();
  s.busy = true; s.error = ''; core.render();
  try {
    const res = await ai.suggestPlans({ semester: S.user.semester, catalog: S.catalog, profile: S.user, prefs: prefs(), ratings: ratingsMap() });
    s.plans = res.plans || null;
    s.error = res.error || '';
  } catch (e) { s.error = 'AI 暫時沒有回應，請稍後再試。'; }
  s.busy = false;
  core.render();
}

async function setPrefs(patch) {
  const requiredIds = required();
  const next = { ...manualPrefs(), ...patch };
  next.must = [...new Set((next.must || []).filter(id => !requiredIds.includes(id)))];
  next.never = [...new Set((next.never || []).filter(id => !requiredIds.includes(id)))];
  await saveUser({ aiPrefs: next });
}

export const actions = {
  async 'ai-remove'(el) { const pr = prefs(); await setPrefs({ [el.dataset.k]: pr[el.dataset.k].filter(x => x !== el.dataset.v) }); core.render(); },
  async 'ai-load'(el) { await setPrefs({ load: el.dataset.v }); core.render(); },
  async 'ai-clear-extra'() { await setPrefs({ avoidDays: [], avoidEarly: false }); core.render(); },
  'ai-run': run,
  async 'ai-apply'(el) {
    const pl = st().plans[Number(el.dataset.i)];
    const cur = S.user.plan || [];
    if (cur.length && !await ask(`會用這套組合取代目前已排的 ${cur.length} 門課，確定嗎？`)) return;
    await saveUser({ plan: [...pl.courses] });
    toast(`已把 ${pl.courses.length} 門課排進課表`);
    core.go('timetable');
  }
};

export const forms = {
  async 'ai-chat'(fd, form) {
    const text = fd.get('text').trim();
    if (!text) return;
    const s = st();
    s.chat.push({ role: 'me', text });
    s.busy = true; core.render();
    try {
      const res = await ai.interpret(text, prefs(), S.catalog);
      s.chat.push({ role: 'ai', text: res.reply });
      if (res.understood) { await setPrefs(res.prefs); s.busy = false; await run(); }
      else { s.busy = false; core.render(); }
    } catch {
      s.chat.push({ role: 'ai', text: 'AI 暫時沒有回應，請再試一次；也可以直接修改左邊的條件。' });
      s.busy = false;
      core.render();
    }
  }
};

export const change = {
  async 'ai-add'(el) {
    if (!el.value) return;
    const key = el.dataset.aiAdd;
    const pr = prefs();
    const other = key === 'must' ? 'never' : 'must';
    await setPrefs({ [key]: [...pr[key], el.value], [other]: pr[other].filter(x => x !== el.value) });
    core.render();
  }
};
