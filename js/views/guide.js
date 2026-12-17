// 全站使用說明
import { S, isAdmin } from '../state.js';
import { esc } from '../ui.js';

const pageLink = (path, title, description) => `<a class="guide-link" href="#/${path}"><b>${title}</b><span class="small muted">${description}</span></a>`;

export function render() {
  const selecting = S.user.mode !== 'semester';
  const semester = esc(S.user.semester);
  return `<div class="page-head"><div><h1>使用說明</h1><p class="muted">從選課到考前複習，各項功能都整理在這裡。</p></div></div>
    <div class="card guide-intro">
      <h2>先從這裡開始</h2>
      <p>目前是<strong>${selecting ? `${semester} 學期選課模式` : `${semester} 學期中模式`}</strong>。可用功能會依模式調整；選課模式可使用「選課助手」與「AI 選課」，確定課程後進入學期中模式。</p>
      <div class="guide-links">
        ${pageLink('home', '首頁', '查看目前最重要的資訊')}
        ${selecting ? pageLink('select', '選課助手', '排課、避開衝堂並確認課程') : ''}
        ${selecting ? pageLink('ai', 'AI 選課', '依條件產生選課組合') : ''}
        ${pageLink('timetable', '我的課表', '查看課表並安排考試或作業')}
        ${pageLink('exams', '考古題庫', '找考古題、上傳資料或開始複習')}
        ${pageLink('progress', '學分進度', '查看畢業門檻與學程進度')}
        ${pageLink('me', '我的', '修改資料、已修課程與學期模式')}
        ${isAdmin() ? pageLink('admin', '管理後台', '管理資料、申請與回報') : ''}
      </div>
    </div>

    <details class="guide-section">
      <summary>登入與第一次設定</summary>
      <ul>
        <li>使用 Google 帳號登入，填寫姓名、9 位數學號與入學學年度後送出申請；管理員核可後即可開始使用。</li>
        <li>第一次設定會詢問目前年級、興趣、目標學程，以及已修完並及格的課程。這些資料會用在必修預排、AI 建議與學分進度。</li>
        <li>資料之後可以在「我的」修改；已修課程或年級有變動時，記得儲存更新。</li>
      </ul>
    </details>

    <details class="guide-section" open>
      <summary>1. 首頁與學期模式</summary>
      <ul>
        <li><b>選課模式：</b>首頁顯示已排課程與學分概況，可前往選課助手或請 AI 協助。</li>
        <li><b>學期中模式：</b>首頁會顯示今天的課、未來一週的考試與作業，以及考前複習入口。</li>
        <li>確定課程後，左側或底部選單會收起選課功能。要加退選時，到「我的」按「回到選課模式（加退選）」。</li>
      </ul>
    </details>

    ${selecting ? `<details class="guide-section">
      <summary>2. 選課助手</summary>
      <ul>
        <li>系統會先排入本年級、本學期有開課的必修；已修過的必修會略過。若必修與課表或不能上課時段衝突，畫面會列出提醒。</li>
        <li>用課程類別、「只看我的學程」或搜尋縮小清單；搜尋可輸入課名、課號或老師。</li>
        <li>加入課程時，系統會檢查衝堂、不能上課時段，以及是否和已修或已排課程互相抵用。</li>
        <li>右側（手機版在課程清單上方）可預覽課表、設定固定不能上課的時段，並按「確定本學期課程」完成選課。</li>
        <li><b>找不到的課：</b>按「＋ 找不到的課？自己新增」，填課名、學分、時間後加入課表。網站已經有的課或你新增過的課會被擋下，請改用搜尋加入。</li>
      </ul>
    </details>
    <details class="guide-section">
      <summary>3. AI 選課</summary>
      <ul>
        <li>本年級必修會自動納入建議；也可以設定一定要修、一定不修、不能上課時段、興趣與課程負擔。</li>
        <li>按「產生建議」後，可在對話框補充條件，例如避開早上的課或空出某一天，再請 AI 調整。</li>
        <li>按「一鍵加入課表」會以該組合取代目前已排課程；若已有排課，系統會先詢問是否確定。</li>
        <li>送出前請核對開課資料；AI 建議依網站目前的課程與時段資料產生。</li>
      </ul>
    </details>` : ''}

    <details class="guide-section">
      <summary>${selecting ? '4' : '2'}. 我的課表、考試與作業</summary>
      <ul>
        <li>課表會顯示已排課程與不能上課時段；手機上可左右滑動查看完整星期。</li>
        <li>排好課後，可新增小考、期中考、期末考、作業或報告。勾選「每週固定重複」並設定結束日期，可建立每週固定事件。</li>
        <li>按「匯出到手機行事曆」下載行事曆檔。課程提醒為上課前 15 分鐘；勾選提醒的考試或作業會在前一天提醒。</li>
      </ul>
    </details>

    <details class="guide-section">
      <summary>${selecting ? '5' : '3'}. 考古題庫與臨時抱佛腳</summary>
      <ul>
        <li>搜尋課名或課號；可切換只看已修課、必修或選修／通識。進入課程後，可依考試類型與教授篩選。</li>
        <li>上方按鈕可篩選課程：「只看正在修的課」是本學期課表裡有考古題的課（有的話一進來就預設這個）；還沒有考古題的課不會列出，也能只看已修、必修或選修／通識；再按一次就取消篩選。</li>
        <li>上傳考古題可選照片或 PDF，也可一次選多個檔案。請檢查 AI 判斷的課程、學年度、教授與類型，再選擇分享對象並送出審核。</li>
        <li>分享範圍可設為所有已核可同學、指定入學年度或指定同學。管理員審核通過後，其他同學才看得到。</li>
        <li>上傳學長姐重點可整理出題範圍、題型或準備方法，也需要選擇分享範圍並送審。</li>
        <li>「臨時抱佛腳」可選小考、期中考或期末考。若今年老師或考試形式有變，可以先告訴 AI，之後也能在對話中補充；這些線索會用於本次複習，不會算成歷年統計。</li>
      </ul>
    </details>

    <details class="guide-section">
      <summary>${selecting ? '6' : '4'}. 學分進度</summary>
      <ul>
        <li>上方顯示畢業總學分與必修、選修、共同必修／通識的進度；規定依你的入學年度套用。</li>
        <li><b>體育：</b>大一體育修上下兩學期，大四以前再修三門不同運動的興趣選課；學分進度的「🏸 體育」卡會顯示進度。選課時已修滿、同一種運動重複、或這學期已排一門的體育課會被擋下。</li>
        <li><b>我的必修課表：</b>依大一到大四、上下學期列出所有必修，標示已修、修課中（或本學期已排）、未修。</li>
        <li>領域專長與學分學程的課程清單可按標題旁的小箭頭展開或收起；點課名可查看課程詳情。</li>
        <li>若進度和實際修課不一致，請到「我的」更新已修課程。</li>
        <li><b>已修課程：</b>「我的 → 已修課程」上方可搜尋課名或課號；網站沒有的課（例如體育）按「＋ 找不到的課？自己新增」，網站已有或新增過的課會被擋下。</li>
      </ul>
    </details>

    <details class="guide-section">
      <summary>${selecting ? '7' : '5'}. 我的資料與已修課程</summary>
      <ul>
        <li>可修改目前年級、興趣與目標學程，儲存後會影響推薦與進度顯示。</li>
        <li>已修課程分成必修、選修與通識。新增或更正勾選後，按「儲存」才會套用；已確認的課收在「已勾選（已修）」區，可展開修改。</li>
        <li>學期中若要加退選，按「回到選課模式（加退選）」。開始下學期選課前，先確認本學期修完的課已列入已修課程。</li>
        <li>你送出的問題回報與管理員回覆可在此查看。</li>
      </ul>
    </details>

    <details class="guide-section">
      <summary>${selecting ? '8' : '6'}. 課程詳情、評價與問題回報</summary>
      <ul>
        <li>在選課助手點課名可查看課程資訊、歷年教授、考古題數量與學長姐評價。</li>
        <li><b>寫評價：</b>到「我的 → ⭐ 寫課程評價」點課名，或在考古題庫打開一門課按「寫這門課的評價」。</li>
        <li>評價不顯示姓名；管理員審核通過後公開。平均星級在公開評價累積至少 3 筆後顯示。</li>
        <li>遇到資料錯誤或操作問題，按右下角「回報問題」描述情況。內容只有你和管理員看得到。</li>
      </ul>
    </details>

    ${isAdmin() ? `<details class="guide-section">
      <summary>管理員：管理後台</summary>
      <ul>
        <li><b>註冊申請：</b>核可或拒絕新申請。</li>
        <li><b>內容審核：</b>檢查考古題、學長姐重點與評價；通過後才會依分享設定公開。</li>
        <li><b>官方資料：</b>維護課程、開課、學程與畢業門檻。重新匯入會更新同名課程與學程；新增畢業門檻年度前，先確認清單沒有同年度版本。</li>
        <li><b>批次匯入：</b>可一次選取同一批的多個 zip 或整個資料夾。匯入內容會提供給已核可同學，請先確認資料適合分享。</li>
        <li><b>問題回報與使用者管理：</b>更新處理狀態、回覆同學，並管理角色或移交管理員權限；系統需至少保留 2 位管理員。</li>
      </ul>
    </details>` : ''}

    <div class="card guide-help"><b>還有問題？</b><p class="small muted">按畫面右下角的「回報問題」，附上所在頁面和遇到的情況，方便管理員協助。</p><a class="btn secondary small" href="#/home">回首頁</a></div>`;
}
