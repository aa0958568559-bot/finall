// Firebase 版資料服務：Cloud Firestore（Spark 免費方案）
// 函式名稱、參數與回傳格式和模擬版（services/mock/db.js）相同，畫面層不用改。
// 權限由 firestore.rules 在後端強制執行；這裡的檢查只是為了給使用者清楚的錯誤訊息。
import { app, SDK, BOOTSTRAP_ADMINS } from './app.js';
import { canSee } from '../../logic/share.js';
import { buildSeed, sampleExamPage } from '../mock/seed.js';
import { buildOfficial } from '../data/official.js';
import { supabaseReady, uploadPage } from '../supabase.js';
const {
  getFirestore, doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc,
  query, where, writeBatch, increment, deleteField
} = await import(`${SDK}/firebase-firestore.js`);
const { getAuth } = await import(`${SDK}/firebase-auth.js`);
const idToken = () => getAuth(app).currentUser.getIdToken();

const fs = getFirestore(app);
const today = () => new Date().toISOString().slice(0, 10);
const list = snap => snap.docs.map(d => ({ ...d.data(), id: d.id }));
const PERM = e => (e && e.code === 'permission-denied' ? new Error('沒有權限進行這個操作') : e);

// 目前登入者的 users 文件（判斷角色與入學年度用）
let ME = null;
async function me(u) {
  if (!ME || ME.uid !== u) ME = await getUser(u);
  return ME;
}
async function mustApproved(u) {
  const v = await me(u);
  if (!v || v.status !== 'approved') throw new Error('尚未通過核可');
  return v;
}
async function mustAdmin(u) {
  const v = await mustApproved(u);
  if (v.role !== 'admin') throw new Error('沒有管理員權限');
  return v;
}

// 訪客：Firebase 匿名登入，只能用 1 小時，時間到自己的資料會被刪除
export const GUEST_MS = 60 * 60 * 1000;
const GUEST_ERR = '訪客不能使用這個功能。想看考古題、上傳或寫評價，請用中央大學學號申請帳號；有問題可以按右下角「回報問題」聯絡管理員。';
async function mustMember(u) {
  const v = await mustApproved(u);
  if (v.role === 'guest') throw new Error(GUEST_ERR);
  return v;
}
const guestYear = () => { const d = new Date(); return d.getFullYear() - 1911 - (d.getMonth() < 7 ? 2 : 1); };
export async function createGuest(u) {
  const data = {
    interests: [], programs: [], completed: [], plan: [], unavailable: [], aiPrefs: { must: [], never: [], load: '適中' },
    uid: u, email: '', name: '訪客', studentId: '', entryYear: guestYear(),
    status: 'approved', role: 'guest', onboarded: false, createdAt: today(), expiresAt: Date.now() + GUEST_MS
  };
  await setDoc(doc(fs, 'users', u), data).catch(e => { throw PERM(e); });
  ME = data;
  return data;
}
async function wipeUser(uid) {
  const ev = await getDocs(collection(fs, 'users', uid, 'events')).catch(() => null);
  if (ev) await Promise.all(ev.docs.map(d => deleteDoc(d.ref).catch(() => {})));
  await deleteDoc(doc(fs, 'users', uid));
}
export async function deleteGuest(u) { await wipeUser(u).catch(() => {}); ME = null; }
// 管理員打開後台時順便清掉已過期的訪客資料（訪客自己關掉網頁時沒辦法自己刪）
export async function adminCleanupGuests(u) {
  await mustAdmin(u);
  const all = list(await getDocs(query(collection(fs, 'users'), where('role', '==', 'guest'))));
  const old = all.filter(x => (x.expiresAt || 0) < Date.now());
  await Promise.all(old.map(x => wipeUser(x.id).catch(() => {})));
  return old.length;
}

export function resetAll() { /* 正式版沒有模擬資料可重設 */ }

// ---------- 使用者 ----------
export async function getUser(u) {
  const s = await getDoc(doc(fs, 'users', u));
  const v = s.exists() ? s.data() : null;
  if (v && v.uid === u) ME = v;
  return v;
}

// 學校信箱就是「學號@g.ncu.edu.tw」；學號第 4～6 碼 602 地科、605 院學士、607 太空
export const autoApprovable = (email, studentId) =>
  /^1\d{2}60[257]\d{3}$/.test(String(studentId || '')) && String(email || '').toLowerCase() === `${studentId}@g.ncu.edu.tw`;
export async function apply(u, account, form) {
  const cur = await getUser(u);
  if (cur && cur.status === 'approved') throw new Error('已經是核可的使用者');
  const boss = !cur && BOOTSTRAP_ADMINS.includes(account.email);
  const auto = !cur && !boss && autoApprovable(account.email, form.studentId);   // 地科同學用學校信箱登入：直接通過
  const data = {
    interests: [], programs: [], completed: [], plan: [], unavailable: [], aiPrefs: { must: [], never: [], load: '適中' },
    ...(cur || {}), uid: u, email: account.email, name: form.name, studentId: form.studentId, entryYear: Number(form.entryYear),
    status: boss || auto ? 'approved' : 'pending', role: boss ? 'admin' : (cur?.role || 'student'), onboarded: false, createdAt: cur?.createdAt || today()
  };
  const b = writeBatch(fs);
  b.set(doc(fs, 'users', u), data);
  if (boss || auto) b.set(doc(fs, 'people', u), { name: data.name, entryYear: data.entryYear });
  await b.commit().catch(e => { throw PERM(e); });
  ME = data;
  return data;
}

// 使用者只能改自己的一般欄位；角色、核可狀態不能自己改（安全規則也會擋）
const PROTECTED = ['role', 'status', 'uid', 'email', 'createdAt'];
export async function saveProfile(u, patch) {
  const v = await mustApproved(u);
  const clean = Object.fromEntries(Object.entries(patch).filter(([k]) => !PROTECTED.includes(k)));
  await updateDoc(doc(fs, 'users', u), clean).catch(e => { throw PERM(e); });
  if ('name' in clean || 'entryYear' in clean) {
    await setDoc(doc(fs, 'people', u), { name: clean.name ?? v.name, entryYear: Number(clean.entryYear ?? v.entryYear) });
  }
  ME = { ...v, ...clean };
  return ME;
}

export async function listApprovedUsers(u) {
  if ((await mustApproved(u)).role === 'guest') return [];
  return (await getDocs(collection(fs, 'people'))).docs.map(d => ({ uid: d.id, ...d.data() }));
}

// ---------- 官方資料 ----------
export async function getCatalog() {
  const [courses, offerings, programs, grad] = await Promise.all(['courses', 'offerings', 'programs', 'graduation'].map(c => getDocs(collection(fs, c))));
  return {
    courses: list(courses).sort((a, b) => (a.order ?? 999) - (b.order ?? 999)),
    offerings: list(offerings),
    programs: list(programs).sort((a, b) => (a.order ?? 999) - (b.order ?? 999)),
    graduation: Object.fromEntries(grad.docs.map(d => [d.id, d.data()]))
  };
}

// ---------- 事件 ----------
const evCol = u => collection(fs, 'users', u, 'events');
export async function listEvents(u) { await mustApproved(u); return list(await getDocs(evCol(u))); }
export async function addEvent(u, ev) {
  await mustApproved(u);
  const ref = await addDoc(evCol(u), ev);
  return { ...ev, id: ref.id };
}
export async function deleteEvent(u, id) { await mustApproved(u); await deleteDoc(doc(fs, 'users', u, 'events', id)); }

// ---------- 考古題 ----------
// 清單資訊：已公開的（status == approved）＋自己上傳的；管理員看全部。分享範圍在畫面再過濾一次，
// 考古題內容（每頁圖片）由安全規則依分享範圍保護。
async function visible(col, u) {
  const v = await mustApproved(u);
  let items;
  if (v.role === 'admin') items = list(await getDocs(collection(fs, col)));
  else {
    const [pub, mine] = await Promise.all([
      getDocs(query(collection(fs, col), where('status', '==', 'approved'))),
      getDocs(query(collection(fs, col), where('uploaderUid', '==', u)))
    ]);
    const map = new Map();
    [...list(pub), ...list(mine)].forEach(x => map.set(x.id, x));
    items = [...map.values()];
  }
  return { v, items: items.filter(x => canSee(x, v)) };
}

export async function listExams(u) { return (await visible('exams', u)).items; }

export async function getExamPages(u, examId) {
  const v = await mustMember(u);
  const s = await getDoc(doc(fs, 'exams', examId)).catch(() => null);
  if (!s || !s.exists() || !canSee({ ...s.data(), id: examId }, v)) throw new Error('沒有權限查看');
  const ex = s.data();
  if (!ex.uploaded) {
    const c = await getDoc(doc(fs, 'courses', ex.courseId));
    return Array.from({ length: ex.pageCount }, (_, i) => sampleExamPage(ex, c.exists() ? c.data().name : '', i));
  }
  const pages = await getDocs(collection(fs, 'exams', examId, 'pages')).catch(e => { throw PERM(e); });
  return pages.docs.map(d => d.data()).sort((a, b) => a.n - b.n).map(p => p.image || p.url);
}

// 同一人重複開啟只算一次（views/{uid} 存在就不再加）；自己的不計
export async function recordView(u, examId) {
  if ((await mustApproved(u)).role === 'guest') return 0;
  const ref = doc(fs, 'exams', examId);
  const s = await getDoc(ref);
  if (!s.exists()) return 0;
  const ex = s.data();
  if (ex.uploaderUid === u) return ex.viewCount;
  const vref = doc(fs, 'exams', examId, 'views', u);
  if ((await getDoc(vref)).exists()) return ex.viewCount;
  const b = writeBatch(fs);
  b.set(vref, { at: today() });
  b.update(ref, { viewCount: increment(1) });
  try { await b.commit(); return ex.viewCount + 1; } catch { return ex.viewCount; }
}

export async function addExam(u, meta, pages, noteText) {
  await mustMember(u);
  const ref = doc(collection(fs, 'exams'));
  const exam = { ...meta, pageCount: pages.length, uploaderUid: u, status: 'pending', viewCount: 0, hasNotes: !!noteText, uploaded: true, createdAt: today() };
  await setDoc(ref, exam).catch(e => { throw PERM(e); });
  // 每頁一筆文件（單筆上限 1 MB）
  for (let i = 0; i < pages.length; i++) await setDoc(doc(fs, 'exams', ref.id, 'pages', String(i)), { n: i, image: pages[i] });
  if (noteText) await addNote(u, { courseId: meta.courseId, year: meta.year, examId: ref.id, text: noteText, share: meta.share });
  return { ...exam, id: ref.id };
}

// ---------- 學長姐重點：清單資訊在 notes，文字內容在 notes/{id}/content/main（依分享範圍保護） ----------
async function withText(items) {
  if (ME?.role === 'guest') return items.map(n => ({ ...n, text: '' }));
  return Promise.all(items.map(async n => {
    try { const c = await getDoc(doc(fs, 'notes', n.id, 'content', 'main')); return { ...n, text: c.exists() ? c.data().text : '' }; }
    catch { return { ...n, text: '' }; }
  }));
}
export async function listNotes(u) { return withText((await visible('notes', u)).items); }
export async function addNote(u, note) {
  await mustMember(u);
  const { text, ...meta } = note;
  const ref = doc(collection(fs, 'notes'));
  const item = { ...meta, examId: meta.examId || null, uploaderUid: u, status: 'pending', createdAt: today() };
  const b = writeBatch(fs);
  b.set(ref, item);
  b.set(doc(fs, 'notes', ref.id, 'content', 'main'), { text });
  await b.commit().catch(e => { throw PERM(e); });
  return { ...item, text, id: ref.id };
}

// ---------- 評價：內容公開，評價者身分存在 reviewOwners（只有管理員與本人讀得到） ----------
export async function listReviews(u) {
  const v = await mustApproved(u);
  const pub = v.role === 'admin' ? list(await getDocs(collection(fs, 'reviews')))
    : list(await getDocs(query(collection(fs, 'reviews'), where('status', '==', 'approved'))));
  const mine = (await getDocs(query(collection(fs, 'reviewOwners'), where('uid', '==', u)))).docs.map(d => d.id);
  const have = new Set(pub.map(r => r.id));
  const extra = await Promise.all(mine.filter(id => !have.has(id)).map(async id => {
    const s = await getDoc(doc(fs, 'reviews', id)).catch(() => null);
    return s && s.exists() ? { ...s.data(), id } : null;
  }));
  const mineSet = new Set(mine);
  return [...pub, ...extra.filter(Boolean)].map(r => ({ ...r, mine: mineSet.has(r.id) }));
}
export async function addReview(u, review) {
  await mustMember(u);
  const ref = doc(collection(fs, 'reviews'));
  const b = writeBatch(fs);
  b.set(ref, { ...review, status: 'pending', createdAt: today() });
  b.set(doc(fs, 'reviewOwners', ref.id), { uid: u });
  await b.commit().catch(e => { throw PERM(e); });
}

// ---------- 回報 ----------
export async function addReport(u, report) {
  await mustApproved(u);
  await addDoc(collection(fs, 'reports'), { ...report, uid: u, status: '待處理', reply: '', createdAt: today(), ts: Date.now() }).catch(e => { throw PERM(e); });
}
export async function listMyReports(u) {
  await mustApproved(u);
  return list(await getDocs(query(collection(fs, 'reports'), where('uid', '==', u)))).sort((a, b) => (b.ts || 0) - (a.ts || 0));
}

// ---------- AI 結果快取 ----------
export async function getAiCache(u, courseId) {
  await mustApproved(u);
  const s = await getDoc(doc(fs, 'aiCache', courseId));
  return s.exists() ? JSON.parse(s.data().json) : null;
}
export async function saveAiCache(u, courseId, data) {
  await mustApproved(u);
  // Firestore 不能存「陣列裡的陣列」（速記卡、快問快答），整份轉成 JSON 文字存
  await setDoc(doc(fs, 'aiCache', courseId), { json: JSON.stringify(data), updatedAt: today() });
}

// ---------- 管理員 ----------
export async function adminOverview(u) {
  await mustAdmin(u);
  const [users, exams, notes, reviews, reports] = await Promise.all(['users', 'exams', 'notes', 'reviews', 'reports'].map(c => getDocs(collection(fs, c))));
  const U = list(users);
  const pending = s => list(s).filter(x => x.status === 'pending').length;
  return {
    pendingUsers: U.filter(x => x.status === 'pending').length,
    pendingContent: pending(exams) + pending(notes) + pending(reviews),
    openReports: list(reports).filter(x => x.status !== '已解決').length,
    admins: U.filter(x => x.role === 'admin' && x.status === 'approved').length,
    catalogEmpty: (await getDocs(collection(fs, 'courses'))).empty
  };
}
export async function adminListUsers(u) { await mustAdmin(u); return list(await getDocs(collection(fs, 'users'))).map(x => ({ ...x, uid: x.uid || x.id })); }
export async function adminSetStatus(u, target, status) {
  await mustAdmin(u);
  const s = await getDoc(doc(fs, 'users', target));
  const t = s.data();
  const b = writeBatch(fs);
  b.update(doc(fs, 'users', target), { status });
  if (status === 'approved') b.set(doc(fs, 'people', target), { name: t.name, entryYear: Number(t.entryYear) });
  else b.delete(doc(fs, 'people', target));
  await b.commit().catch(e => { throw PERM(e); });
}
async function adminCount() {
  return list(await getDocs(collection(fs, 'users'))).filter(x => x.role === 'admin' && x.status === 'approved');
}
export async function adminSetRole(u, target, role) {
  await mustAdmin(u);
  const t = (await getDoc(doc(fs, 'users', target))).data();
  if (t.role === 'admin' && role !== 'admin' && (await adminCount()).length <= 2) throw new Error('系統至少要保留 2 位管理員');
  await updateDoc(doc(fs, 'users', target), { role }).catch(e => { throw PERM(e); });
  if (target === u) ME = null;
}
// 移交：對方成為管理員、自己改為學生，管理員人數不變
export async function adminTransfer(u, target) {
  await mustAdmin(u);
  if (target === u) throw new Error('不能移交給自己');
  const t = (await getDoc(doc(fs, 'users', target))).data();
  if (t.status !== 'approved') throw new Error('只能移交給已核可的使用者');
  if (t.role === 'admin') throw new Error('對方已經是管理員');
  const b = writeBatch(fs);
  b.update(doc(fs, 'users', target), { role: 'admin' });
  b.update(doc(fs, 'users', u), { role: 'student' });
  await b.commit().catch(e => { throw PERM(e); });
  ME = null;
}
export async function adminPending(u) {
  await mustAdmin(u);
  const q = c => getDocs(query(collection(fs, c), where('status', '==', 'pending'))).then(list);
  const [exams, notes, reviews] = await Promise.all([q('exams'), q('notes'), q('reviews')]);
  const owners = await Promise.all(reviews.map(r => getDoc(doc(fs, 'reviewOwners', r.id)).then(s => (s.exists() ? s.data().uid : null))));
  return { exams, notes: await withText(notes), reviews: reviews.map((r, i) => ({ ...r, ownerUid: owners[i] })) };
}
export async function adminReviewOwner(u, reviewId) {
  await mustAdmin(u);
  const s = await getDoc(doc(fs, 'reviewOwners', reviewId));
  return s.exists() ? s.data().uid : null;
}
export async function adminSetContent(u, kind, id, patch) {
  await mustAdmin(u);
  const col = { exam: 'exams', note: 'notes', review: 'reviews' }[kind];
  const ref = doc(fs, col, id);
  const item = (await getDoc(ref)).data();
  const b = writeBatch(fs);
  b.update(ref, patch);
  if (kind === 'exam' && patch.status === 'approved') b.delete(doc(fs, 'aiCache', patch.courseId || item.courseId)); // 有新考古題，抱佛腳內容需重新產生
  if (kind === 'exam' && patch.status) {
    const ns = await getDocs(query(collection(fs, 'notes'), where('examId', '==', id)));
    ns.docs.filter(d => d.data().status === 'pending').forEach(d => b.update(d.ref, { status: patch.status }));
  }
  await b.commit().catch(e => { throw PERM(e); });
}
export async function adminListReports(u) { await mustAdmin(u); return list(await getDocs(collection(fs, 'reports'))).sort((a, b) => (b.ts || 0) - (a.ts || 0)); }
export async function adminUpdateReport(u, id, patch) { await mustAdmin(u); await updateDoc(doc(fs, 'reports', id), patch); }
export async function adminSaveCourse(u, course) { await mustAdmin(u); await setDoc(doc(fs, 'courses', course.id), course, { merge: true }); }
export async function adminSaveOffering(u, off) {
  await mustAdmin(u);
  const id = `${off.courseId}@${off.semester}`;
  await setDoc(doc(fs, 'offerings', id), { ...off, id });
}
export async function adminDeleteOffering(u, id) { await mustAdmin(u); await deleteDoc(doc(fs, 'offerings', id)); }
export async function adminSaveProgram(u, prog) { await mustAdmin(u); await setDoc(doc(fs, 'programs', prog.id), prog); }
export async function adminSaveGraduation(u, year, rule) { await mustAdmin(u); await setDoc(doc(fs, 'graduation', String(year)), rule); }

// 匯入地科系應修科目表（111～115 學年度）：課程、學程、各入學年度畢業門檻，以及本學年度的示範開課時段
export async function adminImportOfficial(u) {
  await mustAdmin(u);
  const y = Number(String(new Date().getFullYear() - 1911 - (new Date().getMonth() < 7 ? 1 : 0)));
  const data = buildOfficial([y]);
  const writes = [];
  data.courses.forEach(c => writes.push([doc(fs, 'courses', c.id), c]));
  data.offerings.forEach(o => writes.push([doc(fs, 'offerings', o.id), o]));
  data.programs.forEach(p => writes.push([doc(fs, 'programs', p.id), p]));
  Object.entries(data.graduation).forEach(([yr, r]) => writes.push([doc(fs, 'graduation', yr), r]));
  // 舊的示範開課時段（這次清單裡沒有的）一併刪除；管理員自己建立的開課資料不動
  const keep = new Set(data.offerings.map(o => o.id));
  const stale = (await getDocs(collection(fs, 'offerings'))).docs.filter(d => d.data().demo && !keep.has(d.id));
  stale.forEach(d => writes.push([d.ref, null]));
  for (let i = 0; i < writes.length; i += 400) {
    const b = writeBatch(fs);
    writes.slice(i, i + 400).forEach(([ref, d]) => (d === null ? b.delete(ref) : b.set(ref, d)));
    await b.commit().catch(e => { throw PERM(e); });
  }
  return writes.length;
}

// 批次匯入考古題（管理員）：manifest.json 描述每份考古題，圖片檔已整理成每頁一張 JPEG
// 直接設為已公開、分享給所有已核可的人；同一個 key 重複匯入會覆蓋，不會變成兩份
export async function adminImportExams(u, manifest, readPage, onProgress = () => {}) {
  await mustAdmin(u);
  const list = manifest.exams || [];
  const st = { added: 0, skipped: 0, failed: [] };
  let done = 0;
  for (const m of list) {
    const id = 'batch-' + m.key;
    const ref = doc(fs, 'exams', id);
    try {
      const old = await getDoc(ref);
      if (old.exists() && old.data().complete && old.data().pageCount === m.pages.length) { st.skipped++; onProgress(++done, list.length, st); continue; }
      // 代號撞到別批已匯入的另一份考卷（課程或標題不同）：不覆蓋，記在失敗清單
      if (old.exists() && old.data().complete && (old.data().courseId !== m.courseId || (old.data().title || '') !== (m.title || ''))) {
        st.failed.push(m.key + '（代號和已匯入的另一份重複，未覆蓋）'); onProgress(++done, list.length, st); continue;
      }
      await setDoc(ref, {
        courseId: m.courseId, year: m.year ?? null, teacher: m.teacher || '', examType: m.examType, title: m.title || '',
        share: { mode: 'all' }, pageCount: m.pages.length, uploaderUid: u, status: 'approved', viewCount: old.exists() ? (old.data().viewCount || 0) : 0,
        hasNotes: false, uploaded: true, source: 'batch', complete: false, createdAt: old.exists() ? (old.data().createdAt || today()) : today()
      }).catch(e => { throw PERM(e); });
      for (let i = 0; i < m.pages.length; i++) {
        const image = await readPage(m.pages[i]);
        // Supabase 設定好時，圖片放 Supabase，Firestore 只存網址（省 Firebase 1 GB 空間）
        const data = supabaseReady() ? { n: i, url: await uploadPage('batch', id, i, image, await idToken()) } : { n: i, image };
        await setDoc(doc(fs, 'exams', id, 'pages', String(i)), data);
      }
      const extra = await getDocs(collection(fs, 'exams', id, 'pages'));
      for (const d of extra.docs) if (Number(d.id) >= m.pages.length) await deleteDoc(d.ref);
      await setDoc(ref, { complete: true }, { merge: true });
      await deleteDoc(doc(fs, 'aiCache', m.courseId)).catch(() => {});
      st.added++;
    } catch (e) {
      if (/權限|permission/i.test(e.message)) throw e;
      st.failed.push(m.key);
    }
    onProgress(++done, list.length, st);
  }
  return st;
}

// 批次匯入時，清單裡附的新課程直接寫進課程資料
export async function adminUpsertCourses(u, courses) {
  await mustAdmin(u);
  const b = writeBatch(fs);
  courses.forEach(c => b.set(doc(fs, 'courses', c.id), c, { merge: true }));
  await b.commit().catch(e => { throw PERM(e); });
  return courses.length;
}

// 匯入示範資料（官方資料尚未建立時使用）：課程、開課、學程、畢業門檻，以及示範考古題、重點、評價
export async function adminImportSeed(u) {
  await mustAdmin(u);
  const seed = buildSeed();
  const writes = [];
  seed.courses.forEach((c, i) => writes.push([doc(fs, 'courses', c.id), { ...c, order: i }]));
  seed.offerings.forEach(o => writes.push([doc(fs, 'offerings', o.id), o]));
  seed.programs.forEach((p, i) => writes.push([doc(fs, 'programs', p.id), { ...p, order: i }]));
  Object.entries(seed.graduation).forEach(([y, r]) => writes.push([doc(fs, 'graduation', y), r]));
  seed.exams.forEach(({ id, views, ...e }) => writes.push([doc(fs, 'exams', 'demo-' + id), { ...e, uploaded: false, demo: true }]));
  seed.notes.forEach(({ id, text, ...n }) => {
    writes.push([doc(fs, 'notes', 'demo-' + id), { ...n, examId: n.examId ? 'demo-' + n.examId : null, demo: true }]);
    writes.push([doc(fs, 'notes', 'demo-' + id, 'content', 'main'), { text }]);
  });
  seed.reviews.forEach(({ id, ...r }) => {
    writes.push([doc(fs, 'reviews', 'demo-' + id), { ...r, demo: true }]);
    writes.push([doc(fs, 'reviewOwners', 'demo-' + id), { uid: seed.reviewOwners[id], demo: true }]);
  });
  Object.entries(seed.aiCache).forEach(([c, k]) => writes.push([doc(fs, 'aiCache', c), { json: JSON.stringify(k), updatedAt: today() }]));
  for (let i = 0; i < writes.length; i += 400) {
    const b = writeBatch(fs);
    writes.slice(i, i + 400).forEach(([ref, data]) => b.set(ref, data));
    await b.commit().catch(e => { throw PERM(e); });
  }
  return writes.length;
}

// ---------- 公告：所有登入者（含訪客）都看得到，只有管理員能發布與刪除 ----------
export async function listAnnouncements() {
  const s = await getDocs(collection(fs, 'announcements'));
  return list(s).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.ts || 0) - (a.ts || 0));
}
export async function adminAddAnnouncement(u, a) {
  const v = await mustAdmin(u);
  const item = { title: a.title, body: a.body, pinned: !!a.pinned, author: v.name || '管理員', createdAt: today(), ts: Date.now() };
  const ref = await addDoc(collection(fs, 'announcements'), item).catch(e => { throw PERM(e); });
  return { ...item, id: ref.id };
}
export async function adminDeleteAnnouncement(u, id) {
  await mustAdmin(u);
  await deleteDoc(doc(fs, 'announcements', id)).catch(e => { throw PERM(e); });
}

// ---------- 使用情形（管理員看最近誰在用、用多久、看了幾份考古題） ----------
// usage/{uid}：minutes 累計分鐘、exams 累計開啟考古題次數、last 最後使用時間（毫秒）、
// d.{YYYY-MM-DD} = { m: 分鐘, e: 開考古題次數 }，只留最近 60 天
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export async function addUsage(u, { minutes = 0, exams = 0, examTitle = '' }) {
  if (!minutes && !exams) return;
  const v = await me(u);
  if (!v || v.status !== 'approved' || v.role === 'guest') return;   // 訪客不記錄
  const day = localDay(), ref = doc(fs, 'usage', u);
  const inc = { minutes: increment(minutes), exams: increment(exams), last: Date.now(), name: v.name || '', entryYear: v.entryYear || null,
    [`d.${day}.m`]: increment(minutes), [`d.${day}.e`]: increment(exams) };
  if (examTitle) inc.lastExam = examTitle.slice(0, 60);
  try { await updateDoc(ref, inc); }
  catch {
    // 第一次：先建立文件
    await setDoc(ref, { uid: u, minutes, exams, last: Date.now(), name: v.name || '', entryYear: v.entryYear || null, lastExam: examTitle.slice(0, 60), d: { [day]: { m: minutes, e: exams } } }, { merge: true });
  }
  // 偶爾清掉 60 天前的每日紀錄，文件不會越長越大
  if (Math.random() < 0.05) {
    const s = await getDoc(ref); const old = Object.keys(s.data()?.d || {}).filter(k => k < new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10));
    if (old.length) await updateDoc(ref, Object.fromEntries(old.map(k => [`d.${k}`, deleteField()]))).catch(() => {});
  }
}
export async function adminListUsage(u) { await mustAdmin(u); return list(await getDocs(collection(fs, 'usage'))).map(x => ({ ...x, uid: x.uid || x.id })); }
