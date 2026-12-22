// 我的：基本資料、興趣、目標學程、已修課程、學期狀態、我的回報（F03 修改、F08、F16）
import { db, auth } from '../services/index.js';
import { S, saveUser, selectSemester, courseName, normName, byGrade } from '../state.js';
import { esc, toast, filterBar, ask } from '../ui.js';
import { fTags, KINDS, GRADES, kindOf, uniqByName, dedupeEquivalent } from '../logic/catalog.js';
import { INTERESTS, equivalentCourseIds } from '../logic/schedule.js';
import { ROLE_LABEL } from '../logic/share.js';
import { core } from '../core.js';

export async function preload() { S.ui.myReports = await db.listMyReports(S.account.uid); }

export function render() {
  const p = S.user;
  const reports = S.ui.myReports || [];
  const next = selectSemester();
  const canStartNext = p.mode === 'semester' && p.semester < next;
  const completed = new Set(p.completed || []);
  const reviewable = [...new Set([...(p.plan || []), ...(p.completed || [])])].filter(id => S.courseMap[id]);
  const reviewed = new Set((S.reviews || []).filter(r => r.mine).map(r => r.courseId));
  const courseGroups = KINDS.map(([k, label]) => [k, label, c => kindOf(c) === k]);
  const courseLabel = c => `${esc(c.name)}（${c.creditsUnknown ? '學分待確認' : c.credits + ' 學分'}）${c.custom ? ' <span class="tag">自訂</span>' : ''}`;
  const item = (c, on) => `<label class="row small check" data-filter-item="${esc([c.name, ...(c._codes || [c.code])].join(' '))}" data-f="${fTags(c)}"><input type="checkbox" name="completed" value="${c.id}" ${on ? 'checked' : ''}> ${courseLabel(c)}${c.custom ? ` <button type="button" class="btn ghost" style="padding:2px 8px;font-size:12px" data-action="del-custom" data-id="${c.id}">刪除</button>` : ''}</label>`;
  const uncheckedCourses = courseGroups.map(([, label, matches]) => {
    const courses = uniqByName(byGrade(S.catalog.courses.filter(matches), p.grade), completed)
      .filter(c => !equivalentCourseIds(c, S.courseMap).some(id => completed.has(id)));   // 修過的同一門課（例如外系的向量分析）不再列出
    return `<details class="completed-group fold"><summary><b>${label}</b> <span class="small muted" data-gcount="${courses.length} 門可勾選">${courses.length} 門可勾選</span></summary>${courses.length ? `<div class="two-col">${courses.map(c => item(c, false)).join('')}</div>` : '<p class="small muted">目前沒有可勾選的課程。</p>'}</details>`;
  }).join('');
  const checkedCourses = courseGroups.map(([, label, matches]) => {
    const courses = byGrade(S.catalog.courses.filter(c => matches(c) && completed.has(c.id)), p.grade);
    return courses.length ? `<section class="completed-group"><h3>${label}</h3><div class="two-col">${courses.map(c => item(c, true)).join('')}</div></section>` : '';
  }).join('');
  return `
    <div class="page-head"><div><h1>我的</h1><p class="muted">${esc(p.name)}・${esc(p.studentId)}・${p.entryYear} 級・${ROLE_LABEL[p.role]}・${esc(p.email)}</p></div></div>
    <div class="grid grid-2">
      <div class="card">
        <h2>基本資料與目標</h2>
        <form data-form="basic">
          <div class="field" style="max-width:200px"><label for="m-grade">年級</label><select id="m-grade" name="grade" class="input">${[1, 2, 3, 4].map(g => `<option value="${g}" ${g === Number(p.grade) ? 'selected' : ''}>大${'一二三四'[g - 1]}</option>`).join('')}</select></div>
          <h3>興趣</h3>
          <div class="chips" style="margin:8px 0 16px">${INTERESTS.map(t => `<label class="chip ${(p.interests || []).includes(t) ? 'on' : ''}"><input type="checkbox" name="interests" value="${t}" ${(p.interests || []).includes(t) ? 'checked' : ''} class="sr-only">${t}</label>`).join('')}</div>
          <h3>目標學程</h3>
          <div style="margin:8px 0 16px">${S.catalog.programs.map(pr => `<label class="row small check"><input type="checkbox" name="programs" value="${pr.id}" ${(p.programs || []).includes(pr.id) ? 'checked' : ''}> ${esc(pr.name)}（${pr.kind}・${pr.need} 學分）</label>`).join('')}</div>
          <button class="btn">儲存</button>
        </form>
      </div>
      <div class="card">
        <div class="card-head"><h2>已修課程</h2><span class="small muted">分必修、選修、通識整理</span></div>
        <form data-form="completed">
          <p class="small muted">勾選這學期以前修完的課。課程依必修、選修、通識收合，點標題展開；也可以直接搜尋。已勾選的課收在最下方。</p>
          ${filterBar('me-done', [['g', '年級', GRADES], ['k', '類別', KINDS]], '搜尋課名或課號，例如：岩石學、GP2065')}
          ${uncheckedCourses}
          <details class="completed-archive" style="margin:14px 0">
            <summary>已勾選（已修）・${completed.size} 門</summary>
            ${checkedCourses || '<p class="small muted">目前還沒有已修課程。</p>'}
          </details>
          <button class="btn">儲存</button>
        </form>
        <details class="custom-course" style="margin-top:14px">
          <summary>＋ 找不到的課？自己新增</summary>
          <form data-form="custom-done" class="row" style="flex-wrap:wrap;gap:8px;margin-top:10px;align-items:flex-end">
            <div class="field" style="flex:2 1 180px"><label for="cd-name">課名</label><input id="cd-name" name="name" class="input" required maxlength="40" placeholder="例如：羽球入門"></div>
            <div class="field" style="flex:1 1 110px"><label for="cd-code">課號（選填）</label><input id="cd-code" name="code" class="input" maxlength="12" placeholder="例如：CC1234"></div>
            <div class="field" style="flex:0 1 90px"><label for="cd-credits">學分</label><input id="cd-credits" name="credits" class="input" type="number" min="0" max="10" value="2" required></div>
            <div class="field" style="flex:0 1 120px"><label for="cd-type">類別</label><select id="cd-type" name="type" class="input"><option value="elective">選修</option><option value="required">必修</option><option value="general">通識</option></select></div>
            <button class="btn">新增為已修</button>
          </form>
          <p class="small muted">網站已經有的課、或你新增過的課會被擋下，請直接在上方搜尋勾選。找不到的通識課直接在這裡新增；課號是 CC 或 GS 開頭的會自動算成通識。</p>
        </details>
      </div>
      <div class="card">
        <div class="card-head"><h2>⭐ 寫課程評價</h2><span class="small muted">不顯示姓名，審核後公開</span></div>
        <p class="small muted">修過或正在修的課都可以評價，點課名就會打開評價表單。</p>
        ${reviewable.length ? `<div class="chips">${reviewable.map(id => `<button class="chip ${reviewed.has(id) ? 'on' : ''}" data-action="detail" data-id="${id}" data-tab="review">${esc(courseName(id))}${reviewed.has(id) ? ' ✓' : ''}</button>`).join('')}</div>
          ${reviewed.size ? '<p class="small muted" style="margin-top:8px">打勾的是你已經評價過的課，可以再點進去修改或補充。</p>' : ''}`
          : '<p class="small muted">先在上方「已修課程」勾選修過的課，或在選課助手排好這學期的課，就能在這裡寫評價。</p>'}
      </div>
      <div class="card">
        <h2>學期狀態</h2>
        <p class="small">${p.mode === 'semester' ? `目前是 <b>${esc(p.semester)} 學期中模式</b>，首頁顯示課表與考試提醒。` : `目前是 <b>${esc(p.semester)} 選課模式</b>，首頁顯示選課助手。`}</p>
        <div class="row">
          ${p.mode === 'semester' ? '<button class="btn secondary" data-action="back-to-select">回到選課模式（加退選）</button>' : '<a class="btn secondary" href="#/select">去確定本學期課程</a>'}
          ${canStartNext ? `<button class="btn" data-action="start-next">開始 ${next} 學期選課</button>` : ''}
        </div>
        ${canStartNext ? '<p class="small muted">開始下學期選課前，記得先把這學期修完的課勾進「已修課程」。</p>' : ''}
      </div>
      <div class="card"><h2>外觀</h2><p class="small muted">覺得顏色刺眼可以換成「柔和」；晚上看可以用「深色」。只影響這台裝置。</p>
        <div class="theme-pick" role="group" aria-label="外觀主題">${[['', '預設'], ['soft', '柔和'], ['dark', '深色']].map(([v, l]) => `<button type="button" class="${(document.documentElement.dataset.theme || '') === v ? 'on' : ''}" data-action="set-theme" data-v="${v}" aria-pressed="${(document.documentElement.dataset.theme || '') === v}">${l}</button>`).join('')}</div></div>
      <div class="card">
        <h2>我的回報</h2>
        ${reports.length ? `<ul class="list">${reports.map(r => `<li class="list-item col"><div class="row between"><b class="small">${esc(r.type)}</b><span class="tag ${r.status === '已解決' ? 'green' : r.status === '處理中' ? '' : 'amber'}">${r.status}</span></div><div class="small">${esc(r.text)}</div>${r.reply ? `<div class="small reply">管理員回覆：${esc(r.reply)}</div>` : ''}<div class="small muted">${esc(r.createdAt)}</div></li>`).join('')}</ul>` : '<p class="small muted">還沒有回報。發現問題可以按右下角的「回報問題」。</p>'}
      </div>
      <div class="card">
        <h2>帳號</h2>
        <div class="row"><button class="btn secondary" data-action="logout">登出</button>${auth.isMock ? '<button class="btn ghost" data-action="reset-mock">重設模擬資料</button>' : ''}</div>
        ${auth.isMock ? '<p class="small muted">目前使用模擬資料，重設會把所有示範帳號的資料恢復成初始狀態。</p>' : ''}
      </div>
    </div>`;
}

export const actions = {
  async 'start-next'() {
    const next = selectSemester();
    if (!await ask(`開始 ${next} 學期選課後，課表會清空重新排。這學期修完的課已經勾進「已修課程」了嗎？`)) return;
    await saveUser({ mode: 'select', semester: next, plan: [], feedbackDismissed: null });
    toast(`開始 ${next} 學期選課`);
    core.go('select');
  },
  'set-theme'(el) {
    const v = el.dataset.v;
    if (v) document.documentElement.dataset.theme = v; else delete document.documentElement.dataset.theme;
    try { v ? localStorage.setItem('dike-theme', v) : localStorage.removeItem('dike-theme'); } catch { /* 忽略 */ }
    core.render();
  },
  async 'reset-mock'() {
    if (!await ask('確定要把模擬資料恢復成初始狀態嗎？')) return;
    db.resetAll(); S.ui = {};
    await auth.signOut();
    location.hash = '';
  }
};

export const forms = {
  async basic(fd) {
    await saveUser({ grade: Number(fd.get('grade')), interests: fd.getAll('interests'), programs: fd.getAll('programs') });
    toast('已儲存'); core.render();
  },
  async 'custom-done'(fd) {
    const p = S.user;
    const name = fd.get('name').trim();
    if (!name) { toast('請填課名'); return; }
    const same = S.catalog.courses.find(c => normName(c.name) === normName(name) || (c.code && normName(c.code) === normName(name)));
    if (same) {
      const done = (p.completed || []).includes(same.id);
      toast(same.custom ? `你已經新增過「${same.name}」了` : done ? `「${same.name}」已經勾成已修了` : `網站已經有「${same.name}」，請在上方搜尋後勾選`);
      const box = document.querySelector('[data-filter]');
      if (box && !same.custom && !done) { box.value = same.name; box.dispatchEvent(new Event('input', { bubbles: true })); box.focus(); }
      return;
    }
    const id = `my-${Date.now().toString(36)}`;
    const code = String(fd.get('code') || '').trim().toUpperCase();
    const cc = { id, name, code, credits: Number(fd.get('credits')) || 0, type: /^(CC|GS)/.test(code) ? 'general' : fd.get('type') };   // CC、GS 一定是通識
    await saveUser({ customCourses: [...(p.customCourses || []), cc], completed: [...(p.completed || []), id] });
    toast(`已新增「${name}」為已修課程`); core.render();
  },
  async completed(fd) {
    const { ids, dropped } = dedupeEquivalent(fd.getAll('completed'), S.courseMap, equivalentCourseIds);
    await saveUser({ completed: ids });
    toast(dropped.length ? `「${courseName(dropped[0][1])}」和「${courseName(dropped[0][0])}」是同一門課，學分只算一次，已只保留一門` : '已儲存已修課程');
    core.render();
  }
};

export const change = {
  interests(el) { el.closest('.chip').classList.toggle('on', el.checked); }
};
export { courseName };
