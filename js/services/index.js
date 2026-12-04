// 服務層入口：畫面層只從這裡取用登入、資料、AI 服務。
// 目前使用模擬版；12/11 串接時新增 services/firebase/ 下的同名檔案，改這裡的匯入即可，畫面層不用動。
export * as auth from './mock/auth.js';
export * as db from './mock/db.js';
export * as ai from './mock/ai.js';
