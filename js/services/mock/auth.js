// 模擬 Google 登入：用預設的幾個示範帳號代替真正的 Google 帳號
// 12/11 換成 Firebase Authentication，對外的函式不變。
import { MOCK_ACCOUNTS } from './seed.js';

const KEY = 'dike-mock-auth';
let listener = () => {};
let current = null;

export const isMock = true;
export const accounts = () => MOCK_ACCOUNTS;

export function init(onChange) {
  listener = onChange;
  try { current = JSON.parse(localStorage.getItem(KEY)); } catch { current = null; }
  listener(current);
}

// account：從模擬帳號清單選一個（真正版本會跳出 Google 登入視窗）
export async function signIn(account) {
  current = { uid: account.uid, name: account.name, email: account.email };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* 忽略 */ }
  listener(current);
}

export async function signOut() {
  current = null;
  try { localStorage.removeItem(KEY); } catch { /* 忽略 */ }
  listener(null);
}

export const currentAccount = () => current;

export async function signInGuest() {
  current = { uid: 'guest-' + Date.now().toString(36), name: '訪客', email: '', guest: true };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* 忽略 */ }
  listener(current);
}
export async function deleteGuestAccount() { await signOut(); }
