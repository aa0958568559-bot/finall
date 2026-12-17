// Firebase 版登入：Google 帳號（Firebase Authentication）
import { app, SDK } from './app.js';
const { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut: fbSignOut } = await import(`${SDK}/firebase-auth.js`);

const auth = getAuth(app);
auth.languageCode = 'zh-TW';

export const isMock = false;
export const accounts = () => [];

const toAccount = u => (u ? { uid: u.uid, name: u.displayName || '', email: u.email || '', photo: u.photoURL || '' } : null);

export function init(onChange) {
  onAuthStateChanged(auth, u => onChange(toAccount(u)));
}

// 每次都跳出「選擇帳戶」，所以同一個函式也用來切換帳號
export async function signIn() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try { await signInWithPopup(auth, provider); }
  catch (e) {
    if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return;
    // 網站在 github.io、登入頁在 firebaseapp.com，改用整頁跳轉在新版瀏覽器會登不進來，所以直接請使用者允許彈出視窗
    if (e.code === 'auth/popup-blocked') throw new Error('瀏覽器擋住了 Google 登入視窗。請允許這個網站開啟彈出式視窗（網址列右邊的圖示），再按一次登入。');
    if (['auth/web-storage-unsupported', 'auth/operation-not-supported-in-this-environment', 'auth/internal-error', 'auth/missing-initial-state'].includes(e.code))
      throw new Error('這個瀏覽器擋住了 Google 登入需要的資料。請改用手機的 Chrome（iPhone 用 Safari）直接打開網站再登入，不要從 LINE、IG 裡點連結。');
    if (e.code === 'auth/network-request-failed') throw new Error('網路連線不穩，請確認網路後再按一次登入。');
    throw new Error('登入失敗：' + (e.code || e.message) + '。可以改用 Chrome／Safari 直接打開網站再試一次。');
  }
}

export async function signOut() { await fbSignOut(auth); }

export const currentAccount = () => toAccount(auth.currentUser);
