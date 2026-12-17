// 管理員 Email 通知：有人申請帳號、回報問題、上傳考古題／重點、寫評價時，寄 Gmail 給管理員。
// 免費做法：Google Apps Script 網頁應用程式（docs/通知/notify.gs），用管理員自己的 Gmail 寄信，每天上限約 100 封。
// 部署後把網址貼到 NOTIFY_URL；空字串表示還沒設定，就不寄。模擬版（?mock）不寄。
import { MOCK } from './index.js';
export const NOTIFY_URL = 'https://script.google.com/macros/s/AKfycbwqG04_B4x2XsUUFi-ypanVB6Xmia5eqXEOW6mfJDBoJy7u85M5RdmjavE0zGxDXfjlwA/exec';

export function notifyAdmin(kind, data = {}) {
  if (MOCK || !NOTIFY_URL) return;
  try {
    // text/plain＋no-cors：不用預檢，Apps Script 收得到；寄信失敗也不影響使用者操作
    fetch(NOTIFY_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ kind, ...data, site: location.origin + location.pathname, at: new Date().toLocaleString('zh-TW', { hour12: false }) }) })
      .catch(() => {});
  } catch { /* 忽略 */ }
}
