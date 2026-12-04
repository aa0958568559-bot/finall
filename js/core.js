// 畫面層之間共用的導覽函式（由 main.js 設定實際內容）
export const core = {
  render: () => {},
  go(path) { if (location.hash === '#/' + path) core.render(); else location.hash = '#/' + path; }
};
