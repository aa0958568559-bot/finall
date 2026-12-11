// 服務層入口：畫面層只從這裡取用登入、資料、AI 服務。
// 預設使用 Firebase 版（Google 登入、Firestore、Gemini）。
// 網址加上 ?mock（例如 https://…/finall/?mock）會改用模擬版與模擬資料，方便離線展示與測試。
export const MOCK = new URLSearchParams(location.search).has('mock');
const dir = MOCK ? './mock/' : './firebase/';
export const auth = await import(dir + 'auth.js');
export const db = await import(dir + 'db.js');
export const ai = await import(dir + 'ai.js');
