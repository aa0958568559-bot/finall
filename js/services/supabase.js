// Supabase：考古題頁面圖片的第二個存放處（Firebase 免費 1 GB 快用完了）。
// 圖片放在公開的 exam-pages 儲存桶，路徑裡有一段隨機亂碼，只有拿得到 Firestore 頁面資料（核可成員）的人才知道網址。
// 上傳要帶 Firebase 的登入憑證（Supabase 已設定信任本網站的 Firebase 專案）。
export const SUPABASE = {
  url: 'https://ktackuttfkuhnefdkjtv.supabase.co',
  anonKey: 'sb_publishable_wW3k0XJxwt1lXnOJPGIr0g_au8c4xMc',   // 公開金鑰（publishable），可以放在網頁裡
  bucket: 'exam-pages'
};
export const supabaseReady = () => !!(SUPABASE.url && SUPABASE.anonKey);

// 免費專案一週沒有資料庫活動會暫停：每次有人打開網站就查一次小資料表（同一次造訪只查一次）
let pinged = false;
export function keepAlive() {
  if (pinged || !supabaseReady() || /[?&]mock\b/.test(location.search)) return;   // 模擬模式不連線
  pinged = true;
  fetch(`${SUPABASE.url}/rest/v1/keepalive?select=id&limit=1`, { headers: { apikey: SUPABASE.anonKey } }).catch(() => {});
}

const dataUrlToBlob = d => {
  const [head, b64] = d.split(',');
  const bin = atob(b64); const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new Blob([u8], { type: (head.match(/data:([^;]+)/) || [])[1] || 'image/jpeg' });
};
const rand = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '');

// 上傳一頁（dataURL），回傳公開網址；folder 是 'batch' 或使用者的 uid
export async function uploadPage(folder, examId, n, dataUrl, idToken) {
  const path = `${folder}/${examId}/${n}-${rand()}.jpg`;
  const r = await fetch(`${SUPABASE.url}/storage/v1/object/${SUPABASE.bucket}/${path}`, {
    method: 'POST',
    headers: { apikey: SUPABASE.anonKey, Authorization: `Bearer ${idToken}`, 'Content-Type': 'image/jpeg', 'Cache-Control': 'max-age=31536000' },
    body: dataUrlToBlob(dataUrl)
  });
  if (!r.ok) throw new Error(`圖片上傳失敗（${r.status}）：${(await r.text()).slice(0, 120)}`);
  return `${SUPABASE.url}/storage/v1/object/public/${SUPABASE.bucket}/${path}`;
}
