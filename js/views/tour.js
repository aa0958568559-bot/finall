// 功能導覽：第一次進來時跳出幾頁簡短介紹，之後可在「使用說明」重看
import { S } from '../state.js';
import { openModal, closeModal } from '../ui.js';
import { core } from '../core.js';

const STEPS = [
  ['👋', '歡迎來到中央地科順起來', '這裡把選課、課表、學分和考古題放在一起。花 30 秒看一下各頁在做什麼，之後在「使用說明」可以重看。'],
  ['🧭', '選課助手', '列出這學期開的課，自動先放好你這個年級的必修；加課時會幫你檢查衝堂、修過的同一門課。找不到的課可以自己新增。'],
  ['🤖', 'AI 選課', '設定想修、不想修的課和負擔輕重，AI 會排出 2～3 套不衝堂的組合，按一下就排進課表。'],
  ['📅', '我的課表', '看一週的課表，也可以加考試、作業提醒，還能匯出到手機行事曆。點課表上的課可以看資料或移出。'],
  ['📚', '考古題庫', '依課程找學長姐留下的考古題與重點，還有 AI 幫你整理考前重點。你也可以上傳考古題幫學弟妹。'],
  ['🎓', '學分進度', '依你的入學年度畢業規定，算出必修、選修、通識還差多少。同一門課（例如外系修過的）只算一次。'],
  ['🙋', '有問題就回報', '資料有錯（例如上課時間不對）可以在課程資訊按「時間有誤？」，或按右下角「回報問題」，管理員會處理。']
];
const key = () => `dike-tour-${S.account?.uid || 'x'}`;
const done = () => { try { return localStorage.getItem(key()) === '1'; } catch { return true; } };
const markDone = () => { try { localStorage.setItem(key(), '1'); } catch { /* 忽略 */ } };
let i = 0;

function show() {
  const [emoji, title, text] = STEPS[i];
  openModal(`<div class="tour">
    <div class="tour-emoji" aria-hidden="true">${emoji}</div>
    <h2>${title}</h2><p>${text}</p>
    <div class="tour-dots" aria-label="第 ${i + 1} 頁，共 ${STEPS.length} 頁">${STEPS.map((_, k) => `<span class="${k === i ? 'on' : ''}"></span>`).join('')}</div>
    <div class="row tour-btns">
      <button class="btn ghost" data-action="tour-skip">${i === STEPS.length - 1 ? '' : '略過'}</button>
      <span class="grow"></span>
      ${i ? '<button class="btn outline" data-action="tour-prev">上一步</button>' : ''}
      <button class="btn" data-action="tour-next">${i === STEPS.length - 1 ? '開始使用' : '下一步'}</button>
    </div></div>`);
}
export function start() { i = 0; show(); }
// 第一次登入、完成新手設定後跳一次（有其他視窗開著就先不跳）
export function maybeStart() {
  if (!S.user?.onboarded || done() || document.querySelector('.modal-back')) return false;
  start(); return true;
}
export const actions = {
  'tour-next'() { if (i < STEPS.length - 1) { i++; show(); } else { markDone(); closeModal(); core.render(); } },
  'tour-prev'() { if (i > 0) { i--; show(); } },
  'tour-skip'() { markDone(); closeModal(); },
  'tour-start'() { start(); }
};
