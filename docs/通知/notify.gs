/**
 * 中央地科順起來：管理員 Gmail 通知（Google Apps Script）
 * 有人申請帳號、回報問題、上傳考古題或重點、寫課程評價時，網站會把通知送到這裡，再用部署者自己的 Gmail 寄信。
 *
 * 部署方式（只要做一次）：
 * 1. 用管理員的 Google 帳號打開 https://script.google.com ，按「新專案」，把這整個檔案貼進去取代原本的內容，存檔。
 * 2. 右上角「部署」→「新增部署作業」→ 類型選「網頁應用程式」
 *    執行身分：我　／　誰可以存取：所有人　→ 按「部署」，照指示授權寄信權限。
 * 3. 複製「網頁應用程式網址」（https://script.google.com/macros/s/……/exec），交給負責改網站的人貼到 js/services/notify.js 的 NOTIFY_URL。
 *
 * 管理員交接：新管理員自己重做一次上面的步驟，或在下面 EXTRA_EMAILS 加上他的 Gmail 後「管理部署作業」→ 編輯 → 新版本。
 */
const EXTRA_EMAILS = [];          // 其他也要收通知的管理員 Gmail，例如 ['abc@gmail.com']
const MAX_PER_HOUR = 30;          // 防止被亂送：每小時最多寄幾封
const ADMIN_PAGE = 'https://aa0958568559-bot.github.io/finall/#/admin';

const KIND = {
  apply:  ['🙋 新的帳號申請', d => `${d.name}（學號 ${d.studentId}，${d.entryYear} 級）申請使用網站。<br>Google 帳號：${d.email}<br><br>請到管理後台「註冊申請」核可或駁回。`],
  report: ['🐞 新的問題回報', d => `${d.name || '使用者'} 回報了「${d.type}」（在 ${d.page || '未知'} 頁面）：<br><blockquote>${d.text}</blockquote>請到管理後台「問題回報」處理。`],
  exam:   ['📄 新的考古題待審核', d => `${d.name} 上傳了 ${d.count} 份考古題（${d.course} 等）。<br>請到管理後台「內容審核」查看。`],
  note:   ['📝 新的學長姐重點待審核', d => `${d.name} 上傳了「${d.course}」的重點。<br>請到管理後台「內容審核」查看。`],
  review: ['⭐ 新的課程評價待審核', d => `${d.name} 寫了「${d.course}」的課程評價。<br>請到管理後台「內容審核」查看。`]
};

function esc_(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])).slice(0, 2000); }

function doPost(e) {
  try {
    const raw = JSON.parse(e.postData.contents || '{}');
    const k = KIND[raw.kind];
    if (!k) return ContentService.createTextOutput('ignored');
    const cache = CacheService.getScriptCache();
    const n = Number(cache.get('count') || 0);
    if (n >= MAX_PER_HOUR) return ContentService.createTextOutput('rate-limited');
    cache.put('count', String(n + 1), 3600);
    const d = {}; Object.keys(raw).forEach(key => d[key] = esc_(raw[key]));
    const to = [Session.getEffectiveUser().getEmail()].concat(EXTRA_EMAILS).filter(String).join(',');
    MailApp.sendEmail({
      to: to,
      subject: `【中央地科順起來】${k[0]}`,
      htmlBody: `<div style="font-family:sans-serif;line-height:1.7">${k[1](d)}<br><br><a href="${ADMIN_PAGE}">打開管理後台</a><br><span style="color:#888;font-size:12px">${d.at}・這封信由網站自動寄出</span></div>`
    });
    return ContentService.createTextOutput('ok');
  } catch (err) {
    return ContentService.createTextOutput('error');
  }
}

// 在編輯器裡選這個函式按「執行」，可以先寄一封測試信給自己（第一次會要求授權）
function testMail() {
  doPost({ postData: { contents: JSON.stringify({ kind: 'report', name: '測試', type: '系統問題', text: '這是一封測試通知', page: 'admin', at: new Date().toLocaleString() }) } });
}
