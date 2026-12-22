// 資料來源與更新日期：學分進度、選課助手、課程資訊旁都會顯示，方便同學自己對照學校原始規定
export const DATA_UPDATED = '2026 年 12 月';   // 應修科目表、開課時段最後一次整理的時間（更新資料時記得改）
export const LINKS = {
  rules: 'http://pdc.adm.ncu.edu.tw/dean/rulelist_i.asp',               // 教務處 教務章則（各學年度應修科目表、畢業規定）
  courseNews: 'https://cis.ncu.edu.tw/Course/main/news/announce'        // 課務組 選課公告（選課日程、加退選時間）
};
export const sourceNote = (what = '資料') => `<p class="small muted source-note">${what}更新於 ${DATA_UPDATED}，以學校公告為準：<a href="${LINKS.rules}" target="_blank" rel="noopener">應修科目表（教務章則）</a>・<a href="${LINKS.courseNews}" target="_blank" rel="noopener">選課公告與選課日程</a></p>`;
