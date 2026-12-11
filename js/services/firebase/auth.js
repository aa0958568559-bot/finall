// Firebase 版登入：Google 帳號（Firebase Authentication）
import { app, SDK } from './app.js';
const { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, signOut: fbSignOut } = await import(`${SDK}/firebase-auth.js`);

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
    if (e.code === 'auth/popup-blocked') { await signInWithRedirect(auth, provider); return; }
    throw new Error('登入失敗：' + (e.code || e.message));
  }
}

export async function signOut() { await fbSignOut(auth); }

export const currentAccount = () => toAccount(auth.currentUser);
