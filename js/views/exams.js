// F12 考古題庫（瀏覽、檢視、上傳、學長姐重點）、F13 臨時抱佛腳
import { notifyAdmin } from '../services/notify.js';
import { db, ai } from '../services/index.js';
import { S, refresh, courseName, teacherHistory, latestTeacherHistory, nowSemester, openOf, isAdmin } from '../state.js';
import { kindOf, gradeKeyOf, KINDS, GRADES } from '../logic/catalog.js';
import { esc, toast, openModal, closeModal, modalHead, empty } from '../ui.js';
import { EXAM_TYPES, semYear } from '../logic/schedule.js';
import { shareText, STATUS_LABEL } from '../logic/share.js';
import { fileToPages } from '../logic/media.js';
import { core } from '../core.js';
import { examOpened } from '../services/usage.js';

const st = () => S.ui.ex || (S.ui.ex = { course: '', type: '全部', teacher: '', q: '', courseFilter: 'completed', cram: false, cramStarted: false, cramType: '期中考', cramMessages: [], cramBusy: false, tab: 'must', kit: null, kitFor: '', card: 0, flip: false, answers: {}, routeHash: null });
const usersById = () => Object.fromEntries(S.people.map(u => [u.uid, u]));
const yearsList = () => { const y = semYear(nowSemester()); return [y, y - 1, y - 2, y - 3, y - 4]; };

export function setParams(params, routeChanged = false) {
  const s = st();
  if (routeChanged || s.routeHash === null) {
    const c = params.get('course') || '';
    if (c !== s.course) {
      s.course = c; s.kit = null; s.kitFor = ''; s.cram = false; s.cramStarted = false;
      s.cramType = '期中考'; s.cramMessages = []; s.cramBusy = false;
    }
    s.cram = params.get('cram') === '1' && !!c;
    s.routeHash = location.hash;
  }
  if (params.get('upload') === '1') {
    const cleanParams = new URLSearchParams(params);
    cleanParams.delete('upload');
    const cleanHash = `#/exams${cleanParams.toString() ? `?${cleanParams}` : ''}`;
    history.replaceState(null, '', `${location.pathname}${location.search}${cleanHash}`);
    s.routeHash = cleanHash;
    setTimeout(() => { if (location.hash === cleanHash) openUpload(); }, 0);
  }
}

export function render() {
  const s = st();
  const visible = S.exams.filter(e => e.status === 'approved' || e.uploaderUid === S.account.uid);
  const head = `<div class="page-head"><div><h1>考古題庫</h1><p class="muted">依學年度整理，請注意授課教授與年份，舊經驗不一定適用</p></div>
    <div class="row"><button class="btn secondary" data-action="note-open">上傳重點</button><button class="btn" data-action="upload-open">上傳考古題</button></div></div>`;

  if (!s.course) {
    const query = s.q.trim().toLocaleLowerCase();
    const byCourse = S.catalog.courses.map(c => ({ c, list: visible.filter(e => e.courseId === c.id) }))
      .filter(({ c }) => (!query || c.name.toLocaleLowerCase().includes(query) || String(c.code || c.id).toLocaleLowerCase().includes(query)));
    const allWithExams = byCourse.filter(x => x.list.length)
      .sort((a, b) => Number((S.user.completed || []).includes(b.c.id)) - Number((S.user.completed || []).includes(a.c.id)));
    const completed = new Set(S.user.completed || []);
    // 預設先看已修課程；還沒有任何已修課程有考古題時，自動改成顯示全部，避免一進來就是空白頁
    // 正在修的課：本學期課表裡、而且有考古題的課
    const current = new Set(S.user.plan || []);
    const currentList = allWithExams.filter(x => current.has(x.c.id));
    // 篩選（可複選）：範圍（正在修／已修）、類別、年級。預設有正在修的課就先看這些；否則看已修；都沒有就顯示全部
    const ef = s.ef || (s.ef = { scope: [], k: [], g: [] });
    if (!s.filterTouched) ef.scope = currentList.length ? ['current'] : allWithExams.some(x => completed.has(x.c.id)) ? ['completed'] : [];
    const has = allWithExams.filter(({ c }) =>
      (!ef.scope.length || (ef.scope.includes('current') && current.has(c.id)) || (ef.scope.includes('completed') && completed.has(c.id))) &&
      (!ef.k.length || ef.k.includes(kindOf(c))) && (!ef.g.length || ef.g.includes(gradeKeyOf(c))));
    const nSel = ef.scope.length + ef.k.length + ef.g.length;
    const active = !!s.q || nSel > 0;
    const fchip = (g, v, l) => { const on = ef[g].includes(v); return `<button type="button" class="chip ${on ? 'on' : ''}" data-action="ex-f" data-g="${g}" data-v="${v}" aria-pressed="${on}">${l}</button>`; };
    const panel = `<details class="filter-panel" data-gkey="ex-panel" ${openOf('ex-panel', true) ? 'open' : ''}><summary>篩選條件<span class="small muted">${nSel ? `（已選 ${nSel} 項）` : '（可複選）'}</span></summary>
      <div class="ff-group"><span class="ff-label">範圍</span><div class="chips">${fchip('scope', 'current', `正在修的課（${currentList.length}）`)}${fchip('scope', 'completed', `已修過的課（${allWithExams.filter(x => completed.has(x.c.id)).length}）`)}</div></div>
      <div class="ff-group"><span class="ff-label">類別</span><div class="chips">${KINDS.map(([v, l]) => fchip('k', v, l)).join('')}</div></div>
      <div class="ff-group"><span class="ff-label">年級</span><div class="chips">${GRADES.map(([v, l]) => fchip('g', v, l)).join('')}</div></div>
      ${nSel ? '<button type="button" class="btn ghost small" data-action="ex-filter-reset">清除條件，顯示全部</button>' : ''}
    </details>`;
    const tile = ({ c, list }) => `<button class="card course-tile" data-action="ex-course" data-id="${c.id}"><b>${esc(c.name)}</b><span class="small muted">${list.length} 份${list.some(e => e.year) ? `・最新 ${Math.max(...list.filter(e => e.year).map(e => e.year))} 學年度` : ''}</span></button>`;
    const groups = KINDS.map(([k, l]) => [k, l, has.filter(x => kindOf(x.c) === k)]).filter(g => g[2].length);
    return `${head}
      <form data-form="exam-search" class="search-big"><input name="q" class="input" placeholder="輸入課名或課號，例如：微分方程" value="${esc(s.q)}" aria-label="搜尋課名或課號"><button class="btn">搜尋</button></form>
      ${panel}
      ${has.length ? groups.map(([k, l, items]) => `<details class="fold course-group" data-gkey="ex-${k}" ${active || openOf('ex-' + k, items.length <= 9) ? 'open' : ''}><summary><b>${l}</b> <span class="small muted">${items.length} 門課</span></summary><div class="grid grid-3">${items.map(tile).join('')}</div></details>`).join('')
        : `<div class="card exam-empty">${empty(nSel ? '這個篩選條件下沒有考古題' : s.q ? `找不到「${esc(s.q)}」的考古題` : '還沒有你看得到的考古題', nSel ? '<button class="btn secondary small" data-action="ex-filter-reset">清除條件，顯示全部</button>' : '<button class="btn secondary small" data-action="upload-open">上傳第一份</button>')}</div>`}
      ${s.q && byCourse.some(x => !x.list.length) ? `<p class="small muted" style="margin-top:12px">${byCourse.filter(x => !x.list.length).map(x => esc(x.c.name)).join('、')} 目前沒有考古題。</p>` : ''}`;
  }

  const c = S.courseMap[s.course];
  if (!c) return `${head}<div class="card">${empty('找不到這門課程，課程資料可能已更新。', '<button class="btn secondary small" data-action="ex-back">返回全部課程</button>')}</div>`;
  const teachersByYear = latestTeacherHistory(c.id);
  let list = visible.filter(e => e.courseId === s.course);
  const teachers = [...new Set(list.map(e => e.teacher))];
  if (s.type !== '全部') list = list.filter(e => e.examType === s.type);
  if (s.teacher) list = list.filter(e => e.teacher === s.teacher);
  const years = [...new Set(list.map(e => e.year ?? null))].sort((a, b) => (b ?? -1) - (a ?? -1));   // 年份不詳的排最後
  const notes = S.notes.filter(n => n.courseId === s.course && !n.examId);
  const people = usersById();

  const left = `<div>
    <div class="chips" style="margin-bottom:12px">
      ${['全部', ...EXAM_TYPES].map(t => `<button class="chip ${s.type === t ? 'on' : ''}" data-action="ex-type" data-v="${t}" aria-pressed="${s.type === t}">${t}</button>`).join('')}
      <select class="input small-input" data-ex-teacher aria-label="篩選教授"><option value="">教授：全部</option>${teachers.map(t => `<option ${s.teacher === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
    </div>
    ${years.length ? years.map(y => `<h3 class="year-head">${y ? `${y} 學年度` : '年份不詳'}</h3>${list.filter(e => (e.year ?? null) === y).map(e => `
      <button class="exam-card" data-action="ex-view" data-id="${e.id}">
        <span class="exam-thumb" aria-hidden="true">${e.pageCount}<small>頁</small></span>
        <span class="grow"><b>${esc(e.examType)}${e.teacher ? `・${esc(e.teacher)}` : ''}${e.title ? `・${esc(e.title)}` : ''}</b><span class="small muted">已被 ${e.viewCount} 人使用${e.uploaderUid === S.account.uid ? `・${shareText(e.share, people)}` : ''}</span></span>
        ${e.hasNotes ? '<span class="tag">含學長姐重點</span>' : ''}${e.status !== 'approved' ? `<span class="tag amber">${STATUS_LABEL[e.status]}</span>` : ''}
      </button>`).join('')}`).join('') : `<div class="card">${empty('這個條件下沒有考古題')}</div>`}
    ${notes.length ? `<h3 class="year-head">學長姐整理的重點</h3>${notes.map(n => `<div class="card soft note"><div class="small muted">${n.year} 學年度${n.status !== 'approved' ? `・<span class="tag amber">${STATUS_LABEL[n.status]}</span>` : ''}</div><p>${esc(n.text)}</p></div>`).join('')}` : ''}
  </div>`;

  return `${head}
    <div class="row" style="margin-bottom:16px"><button class="btn ghost small" data-action="ex-back">← 全部課程</button><h2>${esc(c.name)}</h2>
      <span class="small muted">${teachersByYear.length ? `歷年教授：${teachersByYear.map(o => `${semYear(o.semester)} ${esc(o.teacher)}`).join('、')}` : '目前沒有歷年授課資料'}</span>
      <button class="btn secondary small" style="margin-left:auto" data-action="detail" data-id="${c.id}" data-tab="review">⭐ 寫這門課的評價</button></div>
    <div class="split exam-detail-layout">${left}<div class="exam-cram">${cramCard()}</div></div>`;
}

// ---------- 臨時抱佛腳 ----------
async function loadKit() {
  const s = st();
  const courseId = s.course;
  const examType = s.cramType;
  const previousKit = s.kit && typeof s.kit === 'object' ? s.kit : null;
  s.kitFor = courseId; s.kit = 'loading'; s.cramBusy = true;
  s.card = 0; s.flip = false; s.answers = {};
  core.render();
  try {
    const exams = S.exams.filter(e => e.courseId === courseId && e.status === 'approved');
    const notes = S.notes.filter(n => n.courseId === courseId && n.status === 'approved');
    if (!exams.length && !notes.length && !s.cramMessages.some(m => m.role === 'user')) s.kit = 'none';
    else {
      const hasPersonalHints = s.cramMessages.some(m => m.role === 'user');
      const cacheKey = `${courseId}__${examType}__v3`;   // v3：必考清單多了「出自哪幾份考古題」   // v2：舊版可能存到 AI 失敗時的簡易版，改用新鍵重新整理
      let kit = hasPersonalHints ? null : await db.getAiCache(S.account.uid, cacheKey);
      if (!kit || kit.examType !== examType || kit.generic) {
        // 初次分析最多讀 8 頁；後續對話用已整理內容與文字線索更新，避免反覆讀取大圖片。
        const images = [];
        if (s.cramMessages.length <= 1) {
          const imageSources = [...exams.filter(e => e.examType === examType), ...exams.filter(e => e.examType !== examType)];
          for (const e of imageSources.filter(x => x.uploaded).slice(0, 3)) {
            try { images.push(...(await Promise.all((await db.getExamPages(S.account.uid, e.id)).slice(0, 2).map(shrink)))); } catch { /* 略過讀不到的 */ }
          }
        }
        kit = await ai.cramKit(courseName(courseId), exams, notes, images.slice(0, 6), {
          examType, messages: s.cramMessages, previousKit
        });
        // 只共用沒有個人對話線索的基礎整理，避免把當年度個人資訊提供給其他使用者。
        if (!hasPersonalHints && !kit.generic) await db.saveAiCache(S.account.uid, cacheKey, kit);   // AI 失敗的簡易版不存，下次會重新請 AI 整理
      }
      if (S.ui.ex !== s || s.course !== courseId || s.cramType !== examType) return;
      s.kit = kit;
      if (kit.reply) s.cramMessages.push({ role: 'ai', text: kit.reply });
    }
  } catch { s.kit = 'error'; }
  finally { s.cramBusy = false; }
  if (S.ui.ex === s && location.hash.startsWith('#/exams')) core.render();
}

function cramConversation(s, interactive = true) {
  return `<div class="card cram-conversation">
    <h3>跟 AI 說明今年的考試變化</h3>
    <p class="small muted">可以補充今年老師會考的主題、範圍或題型；AI 會依照新線索更新必考清單、速記卡和快問快答。</p>
    <div class="chat cram-chat-log" aria-live="polite">${s.cramMessages.map(m => `<div class="bubble ${m.role === 'user' ? 'me' : 'ai'}">${esc(m.text)}</div>`).join('')}${s.cramBusy ? '<div class="bubble ai">我正在依照這些線索更新複習內容…</div>' : ''}</div>
    ${interactive ? `<form data-form="cram-chat" class="row cram-chat-form"><textarea name="message" class="input grow" rows="2" maxlength="500" placeholder="例如：老師說期中考會有兩題剖面圖判讀" aria-label="告訴 AI 今年考試的線索" required ${s.cramBusy ? 'disabled' : ''}></textarea><button class="btn" ${s.cramBusy ? 'disabled' : ''}>送出</button></form>` : ''}
  </div>`;
}

function cramCard() {
  const s = st();
  if (!s.cram) return `<div class="card hero"><h2>🔥 臨時抱佛腳</h2><p>AI 會讀這門課的歷年考古題與學長姐重點，整理成必考清單、速記卡與快問快答。</p><button class="btn" data-action="cram-open">開始臨時抱佛腳</button></div>`;
  if (!s.cramStarted) return `<div class="card hero">
    <div class="row between"><h2>🔥 開始臨時抱佛腳</h2><button class="btn ghost small" data-action="cram-close">收起</button></div>
    <p class="small muted">先選這次要準備的考試。若今年老師、範圍或題型有變動，可以先告訴 AI，之後也能在對話中繼續補充。</p>
    <form data-form="cram-start">
      <div class="field"><label for="cram-type">這次要準備</label><select id="cram-type" name="examType" class="input">${['小考', '期中考', '期末考'].map(t => `<option ${s.cramType === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label for="cram-hint">今年的考試線索（選填）</label><textarea id="cram-hint" name="hint" class="input" rows="3" maxlength="500" placeholder="例如：今年換老師了，期中會考板塊邊界判讀，題型以圖表題和簡答題為主"></textarea></div>
      <button class="btn block">開始分析與對話</button>
    </form>
  </div>`;
  const k = s.kit;
  if (!k || k === 'loading') return `<div class="card hero">${empty('AI 正在分析歷年考題…')}</div>${cramConversation(s, false)}`;
  if (k === 'none') return `<div class="card hero">${empty('這門課還沒有公開考古題或學長姐重點，暫時沒有資料可以分析。', '<button class="btn secondary small" data-action="cram-reset">返回設定</button>')}</div>`;
  if (k === 'error') return `<div class="card hero">${empty('AI 暫時沒有回應', '<button class="btn secondary small" data-action="cram-retry">再試一次</button>')}</div>${cramConversation(s, false)}`;
  const tabs = [['must', '必考清單'], ['cards', '速記卡'], ['quiz', '快問快答']];
  let body = '';
  if (s.tab === 'must') {
    const srcLinks = m => (m.examIds || []).map(id => S.exams.find(e => e.id === id)).filter(Boolean)
      .map(e => `<button class="linklike small" data-action="ex-view" data-id="${e.id}">${e.year || ''} ${esc(e.examType)}${e.title ? '・' + esc(e.title.slice(0, 12)) : ''}</button>`).join('、');
    body = `<ol class="must">${k.must.map(m => `<li><span class="grow">${esc(m.topic)}${srcLinks(m) ? `<span class="must-src small">看原題：${srcLinks(m)}</span>` : ''}</span><span class="small muted">${m.total && m.count ? `${m.total} 份考 ${m.count} 次` : ''}</span>${m.total && m.count ? `<span class="bar"><i style="width:${Math.min(100, (m.count / m.total) * 100)}%"></i></span>` : ''}</li>`).join('')}</ol>
      <button class="btn block" data-action="cram-tab" data-v="cards">開始翻速記卡</button>`;
  } else if (s.tab === 'cards') {
    const [front, back] = k.cards[s.card];
    body = `<button class="flash ${s.flip ? 'flipped' : ''}" data-action="card-flip" aria-label="翻面"><span class="small muted">${s.flip ? '答案' : '題目'}（點一下翻面）</span><b>${esc(s.flip ? back : front)}</b></button>
      <div class="row between"><button class="btn ghost small" data-action="card-move" data-d="-1" ${s.card === 0 ? 'disabled' : ''}>← 上一張</button><span class="small muted">${s.card + 1} / ${k.cards.length}</span><button class="btn ghost small" data-action="card-move" data-d="1" ${s.card === k.cards.length - 1 ? 'disabled' : ''}>下一張 →</button></div>`;
  } else {
    if (!k.quiz.length) body = empty('考古題還不夠多，快問快答會在資料足夠後產生。');
    else {
      const done = Object.keys(s.answers).length;
      const score = k.quiz.filter((q, i) => s.answers[i] === q[2]).length;
      body = `<p class="small muted">共 ${k.quiz.length} 題・已作答 ${done} 題${done === k.quiz.length ? `・答對 ${score} 題` : ''}</p>
        <ol class="quiz">${k.quiz.map(([q, opts, ans, why], i) => {
          const a = s.answers[i];
          return `<li><b>${esc(q)}</b><div class="opts">${opts.map((o, j) => `<button class="opt ${a === undefined ? '' : j === ans ? 'right' : j === a ? 'wrong' : ''}" data-action="quiz-answer" data-q="${i}" data-a="${j}" ${a !== undefined ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div>
            ${a !== undefined ? `<p class="small ${a === ans ? 'ok' : 'warn'}">${a === ans ? '答對了！' : '再想想～'} ${esc(why)}</p>` : ''}</li>`;
        }).join('')}</ol>
        ${done ? '<button class="btn ghost small" data-action="quiz-reset">重新作答</button>' : ''}`;
    }
  }
  return `<div class="card hero">
    <div class="row between"><h2>🔥 臨時抱佛腳・${esc(s.cramType)}</h2><div class="row"><button class="btn ghost small" data-action="cram-reset" ${s.cramBusy ? 'disabled' : ''}>重新設定</button><button class="btn ghost small" data-action="cram-close">收起</button></div></div>
    <p class="small muted">AI 參考 ${k.historyCount ?? k.basedOn} 份歷年考題，其中 ${k.basedOn} 份是${esc(s.cramType)}。同學提供的年度線索會用來調整本次複習，不會當成歷年統計。${k.aiFailed ? '' : k.generic ? '（資料較少，內容較簡略）' : ''}</p>
    ${k.aiFailed ? '<p class="warn small" role="status">AI 這次沒有及時回應，下面只是簡易版。請稍等一下再按「重新設定」重新分析。</p>' : ''}
    <div class="tabs">${tabs.map(([v, l]) => `<button class="tab ${s.tab === v ? 'on' : ''}" data-action="cram-tab" data-v="${v}">${l}</button>`).join('')}</div>
    ${body}
  </div>${cramConversation(s)}`;
}

// ---------- 檢視考古題 ----------
async function viewExam(id) {
  const e = S.exams.find(x => x.id === id);
  openModal(`${modalHead(`${courseName(e.courseId)} ${e.year ? e.year + ' 學年度' : '（年份不詳）'} ${e.examType}`)}${empty('載入中…')}`, true);
  try {
    const pages = await db.getExamPages(S.account.uid, id);
    const count = await db.recordView(S.account.uid, id);
    examOpened(`${courseName(e.courseId)} ${e.year || ''} ${e.examType}${e.title ? '・' + e.title : ''}`);
    e.viewCount = count;
    const notes = S.notes.filter(n => n.examId === id);
    openModal(`${modalHead(`${courseName(e.courseId)} ${e.year ? e.year + ' 學年度' : '（年份不詳）'} ${e.examType}`)}
      <p class="muted small" style="margin-top:-8px">${e.title ? esc(e.title) + '・' : ''}${e.teacher ? esc(e.teacher) + '・' : ''}${e.pageCount} 頁・已被 ${count} 人使用</p>
      ${notes.length ? notes.map(n => `<div class="card soft note"><b>學長姐重點</b><p>${esc(n.text)}</p></div>`).join('') : ''}
      ${pages.length > 1 ? `<div class="page-nav" role="toolbar" aria-label="翻頁"><button class="btn ghost small" data-action="pg-move" data-d="-1">← 上一頁</button><span class="small muted" data-page-label>第 1 / ${pages.length} 頁</span><button class="btn ghost small" data-action="pg-move" data-d="1">下一頁 →</button></div>` : ''}
      <div class="pages">${pages.map((src, i) => `<img src="${src}" alt="第 ${i + 1} 頁" data-page="${i}" loading="lazy">`).join('')}</div>`, true);
    trackPage();
    core.render();
  } catch (err) { closeModal(); toast(err.message); }
}

// 送給 AI 前先把考卷縮小（長邊 1200、JPEG 品質 0.7），請求變小，AI 回得比較快
function shrink(src) {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1200 / Math.max(im.width, im.height));
      const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', 0.7));
    };
    im.onerror = () => res(src);
    if (/^https?:/.test(src)) im.crossOrigin = 'anonymous';   // Supabase 的圖片要這樣才能畫到 canvas 再轉檔
    im.src = src;
  });
}

// 考古題檢視：可以往下連續捲動閱讀，也可以用「上一頁／下一頁」逐頁跳
function currentPage(box) {
  const imgs = [...box.querySelectorAll('.pages img')];
  const top = box.getBoundingClientRect().top + 60;
  let cur = 0;
  imgs.forEach((im, i) => { if (im.getBoundingClientRect().top <= top + 4) cur = i; });
  return { imgs, cur };
}
function trackPage() {
  const box = document.querySelector('.modal'); const label = box && box.querySelector('[data-page-label]');
  if (!label) return;
  const upd = () => { const { imgs, cur } = currentPage(box); label.textContent = `第 ${cur + 1} / ${imgs.length} 頁`; };
  box.addEventListener('scroll', upd, { passive: true });
}

// ---------- 上傳考古題 ----------
function shareFields() {
  const years = yearsList();
  const people = S.people.filter(u => u.uid !== S.account.uid);
  return `<fieldset class="share"><legend>分享範圍</legend>
    <label class="row small"><input type="radio" name="shareMode" value="all" checked> 所有已核可的人</label>
    <label class="row small"><input type="radio" name="shareMode" value="years"> 只給指定入學年度：</label>
    <div class="chips indent">${years.map(y => `<label class="chip"><input type="checkbox" name="shareYears" value="${y}"> ${y} 級</label>`).join('')}</div>
    <label class="row small"><input type="radio" name="shareMode" value="users"> 只給指定的人：</label>
    <div class="chips indent">${people.map(u => `<label class="chip"><input type="checkbox" name="shareUsers" value="${u.uid}"> ${esc(u.name)}（${u.entryYear} 級）</label>`).join('')}</div>
  </fieldset>`;
}
function readShare(fd) {
  const mode = fd.get('shareMode');
  if (mode === 'years') { const years = fd.getAll('shareYears').map(Number); return years.length ? { mode, years } : null; }
  if (mode === 'users') { const users = fd.getAll('shareUsers'); return users.length ? { mode, users } : null; }
  return { mode: 'all' };
}

function openUpload() {
  S.ui.up = { items: [] };
  renderUpload();
}
function renderUpload() {
  const up = S.ui.up;
  const courses = S.catalog.courses;
  const years = yearsList();
  const teacherOpts = id => [...new Set(teacherHistory(id).map(o => o.teacher))];
  openModal(`${modalHead('上傳考古題')}
    <p class="small muted" style="margin-top:-8px">可以一次選多個照片或 PDF。PDF 會在你的瀏覽器裡逐頁轉成圖片，所有圖片都會壓縮後再上傳。只上傳允許分享的內容。</p>
    <label class="dropzone"><input type="file" accept="image/*,application/pdf" multiple data-upload-files> 選擇檔案（照片或 PDF，可多選）</label>
    <form data-form="upload">
      ${up.items.map((it, i) => `<div class="up-item">
        <div class="up-thumb">${it.pages ? `<img src="${it.pages[0]}" alt="">` : '<span class="small muted">處理中…</span>'}</div>
        <div class="grow">
          <b class="small">${esc(it.name)}</b> <span class="small muted">${it.pages ? `${it.pages.length} 頁` : ''}</span>
          ${it.error ? `<p class="warn">⚠ ${esc(it.error)}</p>` : it.meta ? `
          <p class="small ${it.meta.confidence >= 0.75 ? 'ok' : 'warn'}">${it.meta.confidence >= 0.75 ? '✓ AI 已自動判斷，請確認' : 'AI 無法完全判斷，請補上空白欄位'}</p>
          <div class="row">
            <div class="field"><label>課程</label><select class="input" name="course-${i}" required><option value="">請選擇</option>${courses.map(c => `<option value="${c.id}" ${it.meta.courseId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
            <div class="field"><label>學年度</label><select class="input" name="year-${i}" required><option value="">請選擇</option>${years.map(y => `<option ${Number(it.meta.year) === y ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
          </div>
          <div class="row">
            <div class="field"><label>授課教授</label><input class="input" name="teacher-${i}" required maxlength="10" value="${esc(it.meta.teacher)}" list="tlist-${i}"><datalist id="tlist-${i}">${(it.meta.courseId ? teacherOpts(it.meta.courseId) : []).map(t => `<option value="${esc(t)}">`).join('')}</datalist></div>
            <div class="field"><label>考試類型</label><select class="input" name="type-${i}" required><option value="">請選擇</option>${EXAM_TYPES.map(t => `<option ${it.meta.examType === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
          </div>
          <div class="field"><label>學長姐重點（選填）</label><textarea class="input" name="note-${i}" rows="2" maxlength="400" placeholder="例如：第 3 題是課本例題改數字"></textarea></div>` : '<p class="small muted">AI 判斷中…</p>'}
        </div>
        <button type="button" class="btn ghost small" data-action="up-remove" data-i="${i}">移除</button>
      </div>`).join('')}
      ${up.items.length ? `${shareFields()}<button class="btn block" ${up.items.some(it => !it.meta && !it.error) ? 'disabled' : ''}>送出審核</button>` : '<p class="warn small" role="status">請先選擇至少一個照片或 PDF 檔案，才能送出審核。</p><button class="btn block" disabled>送出審核</button>'}
    </form>`, true);
}

async function handleFiles(files) {
  const up = S.ui.up;
  const start = up.items.length;
  [...files].forEach(f => up.items.push({ name: f.name, file: f }));
  renderUpload();
  // 全部處理完才重畫一次，避免使用者正在修改的欄位被覆蓋
  await Promise.all(up.items.slice(start).map(async it => {
    try {
      const pages = await fileToPages(it.file);
      const meta = await ai.classifyUpload(it.file.name, S.catalog, pages[0]);   // AI 讀檔名與第一頁判斷分類
      it.pages = pages; it.meta = meta;
    } catch (e) { it.error = /import|fetch|module/i.test(e.message) ? 'PDF 轉換工具載入失敗，請確認網路連線' : e.message; }
  }));
  if (S.ui.up === up) renderUpload();
}

// ---------- 上傳重點 ----------
function openNote() {
  const s = st();
  openModal(`${modalHead('上傳學長姐重點')}
    <form data-form="note">
      <div class="row">
        <div class="field"><label for="nt-c">課程</label><select id="nt-c" name="courseId" class="input" required><option value="">請選擇</option>${S.catalog.courses.map(c => `<option value="${c.id}" ${s.course === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="nt-y">學年度</label><select id="nt-y" name="year" class="input">${yearsList().map(y => `<option>${y}</option>`).join('')}</select></div>
      </div>
      <div class="field"><label for="nt-t">重點內容</label><textarea id="nt-t" name="text" class="input" rows="5" maxlength="800" required placeholder="這一年考試的重點、老師的出題習慣……"></textarea></div>
      ${shareFields()}
      <button class="btn block">送出審核</button>
    </form>`);
}

export const actions = {
  'ex-course'(el) { location.hash = `#/exams?course=${el.dataset.id}`; },
  'ex-back'() { S.ui.ex = { ...st(), course: '', cram: false }; location.hash = '#/exams'; },
  'ex-type'(el) { st().type = el.dataset.v; core.render(); },
  'ex-f'(el) {
    const s = st(), { g, v } = el.dataset; s.filterTouched = true;
    s.ef[g] = s.ef[g].includes(v) ? s.ef[g].filter(x => x !== v) : [...s.ef[g], v];
    core.render();
  },
  'ex-filter-reset'() { const s = st(); s.filterTouched = true; s.ef = { scope: [], k: [], g: [] }; core.render(); },
  'ex-view'(el) { viewExam(el.dataset.id); },
  'pg-move'(el) {
    const box = el.closest('.modal'); const { imgs, cur } = currentPage(box);
    const next = imgs[Math.min(imgs.length - 1, Math.max(0, cur + Number(el.dataset.d)))];
    if (next) box.scrollTo({ top: box.scrollTop + next.getBoundingClientRect().top - box.getBoundingClientRect().top - 56, behavior: 'smooth' });
  },
  'cram-open'() { st().cram = true; core.render(); },
  'cram-close'() { st().cram = false; core.render(); },
  async 'cram-retry'() { await loadKit(); },
  'cram-reset'() { const s = st(); s.cramStarted = false; s.cramMessages = []; s.kit = null; s.kitFor = ''; core.render(); },
  'cram-tab'(el) { st().tab = el.dataset.v; core.render(); },
  'card-flip'() { st().flip = !st().flip; core.render(); },
  'card-move'(el) { const s = st(); s.card += Number(el.dataset.d); s.flip = false; core.render(); },
  'quiz-answer'(el) { st().answers[Number(el.dataset.q)] = Number(el.dataset.a); core.render(); },
  'quiz-reset'() { st().answers = {}; core.render(); },
  'upload-open': openUpload,
  'note-open': openNote,
  'up-remove'(el) { S.ui.up.items.splice(Number(el.dataset.i), 1); renderUpload(); }
};

export const forms = {
  'exam-search'(fd) { st().q = fd.get('q').trim(); core.render(); },
  async 'cram-start'(fd) {
    const s = st();
    s.cramType = ['小考', '期中考', '期末考'].includes(fd.get('examType')) ? fd.get('examType') : '期中考';
    const hint = fd.get('hint').trim();
    s.cramMessages = hint ? [{ role: 'user', text: `今年的考試線索：${hint}` }] : [];
    s.cramStarted = true;
    await loadKit();
  },
  async 'cram-chat'(fd) {
    const s = st();
    const message = fd.get('message').trim();
    if (!message || s.cramBusy) return;
    s.cramMessages.push({ role: 'user', text: message });
    await loadKit();
  },
  async upload(fd) {
    const share = readShare(fd);
    if (!share) { toast('請勾選要分享的入學年度或對象'); return; }
    const items = S.ui.up.items.filter(it => it.pages && it.meta);
    if (!items.length) { toast('沒有可以送出的檔案'); return; }
    try {
      for (let i = 0; i < S.ui.up.items.length; i++) {
        const it = S.ui.up.items[i];
        if (!it.pages || !it.meta) continue;
        await db.addExam(S.account.uid, { courseId: fd.get(`course-${i}`), year: Number(fd.get(`year-${i}`)), teacher: fd.get(`teacher-${i}`).trim(), examType: fd.get(`type-${i}`), share }, it.pages, fd.get(`note-${i}`).trim());
      }
    } catch (e) { toast('上傳失敗：' + e.message); return; }
    if (!isAdmin()) notifyAdmin('exam', { name: S.user.name, count: items.length, course: courseName(fd.get('course-0')) });
    await refresh.exams();
    closeModal();
    toast(`已送出 ${items.length} 份，管理員審核通過後公開`);
    core.render();
  },
  async note(fd) {
    const share = readShare(fd);
    if (!share) { toast('請勾選要分享的入學年度或對象'); return; }
    await db.addNote(S.account.uid, { courseId: fd.get('courseId'), year: Number(fd.get('year')), examId: null, text: fd.get('text').trim(), share });
    if (!isAdmin()) notifyAdmin('note', { name: S.user.name, course: courseName(fd.get('courseId')) });
    await refresh.exams();
    closeModal();
    toast('已送出重點，管理員審核通過後公開');
    core.render();
  }
};

export const change = {
  'upload-files'(el) { if (el.files.length) handleFiles(el.files); },
  'ex-teacher'(el) { st().teacher = el.value; core.render(); }
};

export const search = q => { st().q = q; st().course = ''; };
