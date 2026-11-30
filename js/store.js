// 資料存取層：有 Firebase 設定時用 Firebase Auth + Firestore，
// 沒有設定時用瀏覽器 localStorage 的「示範模式」。
import { firebaseConfig } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
export const isDemo = !firebaseConfig || !firebaseConfig.apiKey;

let fb = null;          // { auth, db, A: auth 模組, F: firestore 模組 }
let user = null;        // { uid, name, email, photo }
let listener = () => {};

const LS = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* 無法儲存時忽略 */ }
  },
  del(key) { try { localStorage.removeItem(key); } catch { /* 忽略 */ } }
};

export async function init(onUserChange) {
  listener = onUserChange;
  if (isDemo) {
    user = LS.get('dike-demo-auth', null);
    listener(user);
    return;
  }
  const [appMod, A, F] = await Promise.all([
    import(SDK + 'firebase-app.js'),
    import(SDK + 'firebase-auth.js'),
    import(SDK + 'firebase-firestore.js')
  ]);
  const app = appMod.initializeApp(firebaseConfig);
  fb = { auth: A.getAuth(app), db: F.getFirestore(app), A, F };
  A.onAuthStateChanged(fb.auth, u => {
    user = u ? { uid: u.uid, name: u.displayName || '同學', email: u.email, photo: u.photoURL } : null;
    listener(user);
  });
}

export function currentUser() { return user; }

export async function signIn() {
  if (isDemo) {
    user = { uid: 'demo', name: '示範同學', email: 'demo@example.com', photo: null };
    LS.set('dike-demo-auth', user);
    listener(user);
    return;
  }
  const provider = new fb.A.GoogleAuthProvider();
  await fb.A.signInWithPopup(fb.auth, provider);
}

export async function signOut() {
  if (isDemo) {
    user = null;
    LS.del('dike-demo-auth');
    listener(null);
    return;
  }
  await fb.A.signOut(fb.auth);
}

// ---------- 使用者資料（users/{uid}） ----------
export async function getProfile() {
  if (isDemo) return LS.get('dike-demo-profile', null);
  const snap = await fb.F.getDoc(fb.F.doc(fb.db, 'users', user.uid));
  return snap.exists() ? snap.data() : null;
}

export async function saveProfile(patch) {
  if (isDemo) {
    const cur = LS.get('dike-demo-profile', {}) || {};
    LS.set('dike-demo-profile', { ...cur, ...patch });
    return;
  }
  await fb.F.setDoc(fb.F.doc(fb.db, 'users', user.uid),
    { ...patch, updatedAt: fb.F.serverTimestamp() }, { merge: true });
}

// ---------- 考試與作業事件（users/{uid}/events） ----------
export async function listEvents() {
  if (isDemo) return LS.get('dike-demo-events', []);
  const snap = await fb.F.getDocs(fb.F.collection(fb.db, 'users', user.uid, 'events'));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

export async function addEvent(ev) {
  if (isDemo) {
    const list = LS.get('dike-demo-events', []);
    const item = { ...ev, id: 'e' + Date.now() };
    list.push(item);
    LS.set('dike-demo-events', list);
    return item;
  }
  const ref = await fb.F.addDoc(fb.F.collection(fb.db, 'users', user.uid, 'events'),
    { ...ev, createdAt: fb.F.serverTimestamp() });
  return { ...ev, id: ref.id };
}

export async function deleteEvent(id) {
  if (isDemo) {
    LS.set('dike-demo-events', LS.get('dike-demo-events', []).filter(e => e.id !== id));
    return;
  }
  await fb.F.deleteDoc(fb.F.doc(fb.db, 'users', user.uid, 'events', id));
}

// ---------- 問題回報（reports） ----------
export async function addReport(report) {
  const data = { ...report, uid: user ? user.uid : null, status: '待處理' };
  if (isDemo) {
    const list = LS.get('dike-demo-reports', []);
    list.push({ ...data, id: 'r' + Date.now(), createdAt: new Date().toISOString() });
    LS.set('dike-demo-reports', list);
    return;
  }
  await fb.F.addDoc(fb.F.collection(fb.db, 'reports'),
    { ...data, createdAt: fb.F.serverTimestamp() });
}

// 示範模式：清除本機資料
export function resetDemo() {
  ['dike-demo-profile', 'dike-demo-events', 'dike-demo-reports'].forEach(LS.del);
}
