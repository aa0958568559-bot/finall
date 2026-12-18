// Firebase 版登入：Google 帳號（Firebase Authentication）
import { app, SDK } from './app.js';
const { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithCredential, signInAnonymously, deleteUser, signOut: fbSignOut } = await import(`${SDK}/firebase-auth.js`);

const auth = getAuth(app);
auth.languageCode = 'zh-TW';

export const isMock = false;
export const accounts = () => [];

const toAccount = u => (u ? { uid: u.uid, name: u.isAnonymous ? '訪客' : (u.displayName || ''), email: u.email || '', photo: u.photoURL || '', guest: !!u.isAnonymous } : null);

export function init(onChange) {
  onAuthStateChanged(auth, u => onChange(toAccount(u)));
}

// ── Google 登入 ──
// 舊做法 signInWithPopup 要經過 zhongyang-dike.firebaseapp.com 的登入頁，
// 網站卻在 github.io，新版手機瀏覽器會把兩個網站的資料隔開，常出現
// 「missing initial state」錯誤。所以改用 Google 官方的 Identity Services
// 直接在本網站跟 Google 拿登入憑證，再交給 Firebase；失敗時才退回舊做法。
const GOOGLE_CLIENT_ID = '229481338972-e9e00b3c1oirs7p9q11hc6oh9s41ksfe.apps.googleusercontent.com';
let tokenClient = null, pending = null;

// 網頁一載入就先準備好，按下登入時才能立刻開視窗（不會被瀏覽器當成廣告擋掉）
(function loadGis() {
  if (window.google?.accounts?.oauth2) return setupGis();
  const sc = document.createElement('script');
  sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true; sc.defer = true;
  sc.onload = setupGis;
  document.head.appendChild(sc);
})();
function setupGis() {
  try {
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: 'openid email profile',
      callback: r => { const p = pending; pending = null; if (!p) return; r?.access_token ? p.ok(r.access_token) : p.fail({ type: r?.error || 'no_token' }); },
      error_callback: e => { const p = pending; pending = null; p?.fail(e || {}); },
    });
  } catch { tokenClient = null; }
}

async function popupFallback() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try { await signInWithPopup(auth, provider); }
  catch (e) {
    if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return;
    if (e.code === 'auth/popup-blocked') throw new Error('瀏覽器擋住了 Google 登入視窗。請允許這個網站開啟彈出式視窗（網址列右邊的圖示），再按一次登入。');
    if (['auth/web-storage-unsupported', 'auth/operation-not-supported-in-this-environment', 'auth/internal-error', 'auth/missing-initial-state'].includes(e.code))
      throw new Error('這個瀏覽器擋住了 Google 登入需要的資料。請改用手機的 Chrome（iPhone 用 Safari）直接打開網站再登入，不要從 LINE、IG 裡點連結。');
    if (e.code === 'auth/network-request-failed') throw new Error('網路連線不穩，請確認網路後再按一次登入。');
    throw new Error('登入失敗：' + (e.code || e.message) + '。可以改用 Chrome／Safari 直接打開網站再試一次。');
  }
}

// 每次都跳出「選擇帳戶」，所以同一個函式也用來切換帳號
export async function signIn() {
  if (!tokenClient) return popupFallback();          // Google 登入元件還沒載入：用舊做法
  let token;
  try {
    token = await new Promise((ok, fail) => { pending = { ok, fail }; tokenClient.requestAccessToken({ prompt: 'select_account' }); });
  } catch (e) {
    if (e.type === 'popup_closed' || e.type === 'access_denied') return;  // 使用者自己關掉或按取消
    if (e.type === 'popup_failed_to_open') throw new Error('瀏覽器擋住了 Google 登入視窗。請允許這個網站開啟彈出式視窗（網址列右邊的圖示），再按一次登入。');
    return popupFallback();                          // 其他狀況退回舊做法
  }
  try { await signInWithCredential(auth, GoogleAuthProvider.credential(null, token)); }
  catch (e) {
    if (e.code === 'auth/network-request-failed') throw new Error('網路連線不穩，請確認網路後再按一次登入。');
    return popupFallback();
  }
}

export async function signOut() { await fbSignOut(auth); }

export const currentAccount = () => toAccount(auth.currentUser);

// 訪客登入（Firebase 匿名登入）
export async function signInGuest() {
  try { await signInAnonymously(auth); }
  catch (e) {
    if (e.code === 'auth/operation-not-allowed' || e.code === 'auth/admin-restricted-operation') throw new Error('訪客登入目前沒有開放，請聯絡管理員。');
    if (e.code === 'auth/network-request-failed') throw new Error('網路連線不穩，請確認網路後再試一次。');
    throw new Error('訪客登入失敗：' + (e.code || e.message));
  }
}
// 訪客時間到：刪掉這個匿名帳號（刪不掉就登出）
export async function deleteGuestAccount() {
  const u = auth.currentUser;
  if (u?.isAnonymous) { try { await deleteUser(u); return; } catch { /* 改用登出 */ } }
  await fbSignOut(auth);
}
