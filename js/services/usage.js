// 使用時間紀錄：畫面開著、而且最近 5 分鐘內有操作（點、捲動、打字）才算在使用
// 每分鐘累積一次，攢滿 5 分鐘或離開頁面時才寫進資料庫，省免費額度
import { db } from './index.js';
import { S } from '../state.js';

let pending = 0, timer = null, lastInput = Date.now(), started = false;
const IDLE = 5 * 60 * 1000;
const active = () => document.visibilityState === 'visible' && Date.now() - lastInput < IDLE;
const counted = () => S.account && S.user?.status === 'approved' && S.user?.role !== 'guest';

function flush() {
  if (!pending || !counted()) return;
  const m = pending; pending = 0;
  db.addUsage(S.account.uid, { minutes: m }).catch(() => { pending += m; });
}
export function startUsage() {
  if (started) return;
  started = true;
  ['pointerdown', 'keydown', 'scroll', 'touchstart', 'wheel'].forEach(t => addEventListener(t, () => { lastInput = Date.now(); }, { passive: true, capture: true }));
  timer = setInterval(() => {
    if (!counted() || !active()) return;
    pending++;
    if (pending >= 5) flush();
  }, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  addEventListener('pagehide', flush);
}
// 開啟一份考古題
export function examOpened(title) {
  if (!counted()) return;
  db.addUsage(S.account.uid, { exams: 1, examTitle: title }).catch(() => {});
}
