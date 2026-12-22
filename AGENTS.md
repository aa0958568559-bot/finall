# 交接摘要（給接手的 AI 助理，例如 Codex）

最後更新：2026-12-12，由 Claude 撰寫。接手前請先讀完這份文件。

## 一、使用者與工作習慣（最重要）

- 使用者是宇浩，中央大學地球科學系二年級，**看不懂英文**。所有回覆、commit 訊息、程式註解、畫面文字一律用**繁體中文**。
- 使用者用 **Windows**。他不是工程師，請用白話一步一步說明，每步寫清楚要點哪裡、按什麼鍵。不要叫他自己打指令、裝套件或改程式。
- **改完任何東西都直接 commit 並 push 到 GitHub 的 `main`**，不用先問他。這是他明確交代的長期指示。
- 他討厭繁瑣、容易出錯的流程（說過「太難用了」）。能做成「按一個鈕、選一個檔」就這樣做，錯誤訊息要具體說明下一步怎麼辦。
- 他很重視**完整與正確**：
  - 不能只看檔名判斷兩份資料重複，要看過內容。內容完全一樣（同一張照片、同一份掃描）才刪；同一份考卷的不同照片、不同人的答卷都要保留。
  - 他希望資料「全部都放上去」。真的不能放的東西（見下面的版權與隱私原則），要清楚告訴他原因與清單。
- 他常直接貼「選課系統截圖」而不附文字，意思是請你把截圖裡的課程資料（時段、老師、教室、學分）更新到網站。
- 回報結果時講重點就好：做了什麼、他要做哪一步、還有什麼沒做。不要長篇解釋技術細節。
- 不確定要不要做某件事時，先說明選項再請他決定，尤其是會刪資料、花錢、改權限的事。

## 二、專案目標

「中央地科順起來」是課程「設計思考與行動APP程式設計應用」的期末 Project B，整合中央大學地科系**選課、修課、考古題**的網頁 APP，主要功能如下：
- 選課助手：衝堂檢查、不能上課的時段、學程進度。
- AI 選課建議：Gemini。
- 個人課表與考試行事曆，可匯出 .ics。
- 學分與畢業門檻進度。
- 考古題庫：上傳、審核、分享範圍、臨時抱佛腳。
- 課程評價。
- 管理後台。

規格文件在 `docs/`，包括系統開發需求定義書與系統規劃書。

## 三、程式碼位置與部署

- GitHub：`aa0958568559-bot/finall`，分支 **`main`**，沒有其他分支。
- 線上網址：https://aa0958568559-bot.github.io/finall/
  - 由 GitHub Pages 從 `main` 根目錄直接發佈，沒有建置步驟，push 後約 1～10 分鐘生效。
  - 瀏覽器會快取舊的 JS，請使用者按 **Ctrl+F5**。
- 網址加上 `?mock` 會改用模擬資料（存在瀏覽器裡），方便離線測試，例如 `…/finall/?mock`。
- 技術：純 HTML、CSS 和 ES modules，**沒有框架、沒有 npm、沒有打包工具**。Firebase SDK 從 gstatic CDN 載入，版本寫在 `js/services/firebase/app.js` 的 `SDK`。

主要目錄：
- `index.html`、`css/style.css`：頁面外框與樣式。
- `js/main.js`、`js/core.js`、`js/state.js`、`js/ui.js`：路由、狀態、共用元件。課表格線是 `ui.js` 的 `timetable()`。
- `js/views/*.js`：各頁面。
  - 首頁 `home`、選課助手 `select`、AI 選課 `ai`、我的課表 `timetable`、考古題庫 `exams`、學分進度 `progress`、課程詳情 `course`、我的 `me`、登入與申請 `gate`。
  - 管理後台 `admin`，裡面有「批次匯入考古題、作業與筆記」。
- `js/logic/`：純邏輯，包括 `schedule.js`（時段、衝堂、`DAY_LABEL`、`EXAM_TYPES`）、`credits.js`、`ics.js`、`zip.js`（自寫的 zip 讀取器，因為 CDN 上的 JSZip 不能用）、`media.js`、`share.js`。
- `js/services/index.js`：決定用 `firebase/` 或 `mock/`。
- `js/services/firebase/`：`app.js`（設定、App Check）、`auth.js`、`db.js`（Firestore 讀寫）、`ai.js`（Gemini）。
- `js/services/mock/`：模擬版。
- `js/services/data/official.js`：**官方課程資料的主檔**，內容如下：
  - 111～115 學年度應修科目表與畢業門檻。
  - 領域專長模組。
  - `EXTRA_OTHER`：考古題庫用到的外系、大氣系與通識課程。學分未知，不會出現在一般開課清單。
  - `OPEN_1152`：115-2 開課清單。
  - `REAL_1152`：115-2 實際上課時段。
  - `INFO_1152`：115-2 授課教師與教室，目前只有選課系統第 2 頁那 17 門。
  - `GE_1152`：115-2 通識課程，共 89 門，有課號、老師、時段、教室與備註。
  - 時段寫法是 `'星期:節次'`，節次有 1～9、Z、A、B、C，星期 6 代表週六。
  - 修改後**要請使用者到管理後台按「重新匯入」**，Firestore 才會更新。
- `firestore.rules`：Firestore 安全規則。
- `testing/`：W14 測試檢核表 CSV，包括學生操作 36 項與 AI 技術 21 項。

## 四、Firebase 設定（不含任何密鑰）

- 專案 ID：`zhongyang-dike`，方案是 **Spark（免費）**。到 Firebase Console（console.firebase.google.com）選這個專案即可操作。
- 已啟用的服務：
  - **Authentication**：Google 登入。第一位管理員信箱寫在 `app.js` 的 `BOOTSTRAP_ADMINS`，`firestore.rules` 裡也有同一個信箱。
  - **Firestore**：位置與設定在 Console → Firestore Database。安全規則以 repo 的 `firestore.rules` 為準。改了規則要到 Console → Firestore → 規則，貼上並發佈。規則不會隨 push 自動部署，因為沒有 Firebase CLI。
  - **AI Logic（Gemini）**：給 AI 選課與考古題自動分類使用。
  - **App Check**：使用 reCAPTCHA，保護 Gemini 額度。網站金鑰是公開值，寫在 `app.js`；密鑰在 Console 和 Google Cloud。
- `firebaseConfig` 是前端公開設定，不是密碼，權限由安全規則控管。**不要把任何服務帳戶金鑰或 secret 放進 repo。**
- Firestore 的考古題資料結構：
  - 每份考古題是 `exams/<id>`，`complete` 欄位表示頁面是否寫完。
  - 每一頁是 `exams/<id>/pages/<n>`，內容為 `{n, image}`，`image` 是 JPEG 的 dataURL，最大 680KB。
- **免費額度限制：Firestore 1 GiB、每天 2 萬次寫入。** 考古題圖片都存在 Firestore 裡，第四到第六批全部匯入後，預估用掉約 85～90%。之後如果要放更多，需要討論刪減，或改用其他存放方式，例如 Firebase Storage（要升級方案）或 Google 雲端連結。

## 五、最新狀態

- 最新提交：`cbab061`（115-2 通識：加入 89 門通識課程與週六課表）。
- 寫這份文件時**沒有尚未推送的修改**，工作目錄是乾淨的。這份 AGENTS.md 本身會在下一個 commit 推上去。

最近完成並驗證過的項目：
1. **批次匯入**（管理後台）：可以一次選多個 zip（不用解壓縮），也可以選整個資料夾。
   - 會自動跳過已匯入的；缺圖的份會略過並告訴使用者；遇到新課程會先更新官方資料，再建立課程。
   - 已用模擬版和 Playwright 測過真實的第四、五、六批 zip：第一次匯入正常，重複匯入會跳過，沒有錯誤。
2. **考古題資料整理**：全部在 Claude 的雲端環境處理，來源是使用者 `D:\宇浩\大學\大二\APP期末\網頁資料庫\考古` 底下的資料夾與壓縮檔。成品放在使用者電腦：
   - `網頁資料庫\考古題_第三批`：第三批，**已匯入**，Firestore 裡已有 168 份（第一到第三批）。
   - `網頁資料庫\考古題_第四批壓縮檔\`：第四批，7 個 zip，173 份。
   - `網頁資料庫\考古題_第五批壓縮檔\`：第五批，7 個 zip，124 份。
   - `網頁資料庫\考古題_第六批壓縮檔\`：第六批，11 個 zip，520 份，主要是大氣系考古和各科作業、筆記。
   - zip 格式：每批第 1 個 zip 裡有 `manifest.json`，內容為 `{version, note, exams:[{key, courseId, year, examType, teacher, title, pages:[…]}], courses:[…]}`，圖片檔名是 `<key>_pNN.jpg`。
   - 去重方法：先比對檔案雜湊，再用 dhash 比對每一頁的畫面，最後人工看比對圖確認。
3. 課程資料新增：外系、大氣系、通識 27 門；115-2 研究所課程老師與教室 17 門；通識 89 門。課表會在有週六課時自動多出週六一欄。

**版權與隱私原則（使用者已同意）：**
- 出版社課本、解答本（例如 Kreyszig 工數解答、Thornton 力學解答、礦物學課本章節掃描、原文書）**不上傳**。
- 封面或檔名有學長姐姓名、學號的報告與作業**不上傳**。
- 老師講義、學長姐筆記、考卷照片可以上傳。

## Google 登入（2026-12-17 修改）

- 手機常出現「missing initial state」錯誤，原因是舊做法要經過 firebaseapp.com 的登入頁，與 github.io 的資料被瀏覽器隔開。
- 現在 `auth.js` 改用 Google Identity Services（`accounts.google.com/gsi/client`）在本網站取得 access token，再用 `signInWithCredential` 交給 Firebase；失敗才退回 `signInWithPopup`。
- 需要的設定（已完成）：Google Cloud Console → zhongyang-dike → 憑證 → 「Web client (auto created by Google Service)」的「已授權的 JavaScript 來源」加入 `https://aa0958568559-bot.github.io`。換網址時要一起改。
- 另外：LINE 內建瀏覽器會自動加 `openExternalBrowser=1` 改用手機瀏覽器；IG、FB 等內建瀏覽器在登入頁顯示提醒。

## 訪客登入與踢出帳號（2026-12-18）

- 登入頁「先用訪客身分看看（限 1 小時）」：Firebase 匿名登入（Console → Authentication 已啟用「匿名」），建立 `users/<uid>`，`role: 'guest'`、`status: 'approved'`、`expiresAt` = 建立時間 + 1 小時。
- 訪客可用選課、課表、學分進度、AI；不能看考古題內容與重點、上傳、寫評價（`db.js` 的 `mustMember` 與規則的 `isMember()` 擋下）。可用「回報問題」聯絡管理員。
- 時間到：前端 `gate.endGuest()` 刪除訪客的 events 與 users 文件，再刪掉匿名帳號。訪客關掉網頁沒刪到的，管理員打開管理後台時 `adminCleanupGuests` 會清掉。規則在 `isApproved()` 也檢查 `expiresAt`，過期就沒有權限。
- 管理後台「使用者管理」每位學生旁有「踢出」：把 status 改成 `rejected`，對方馬上不能用，資料保留，重新申請會再通知管理員。
- `firestore.rules` 已在 2026-12-18 發布到 Console。

## 公告（2026-12-21）

- Firestore `announcements/{id}`：`{title, body, pinned, author, createdAt, ts}`。登入者（含訪客）可讀，只有管理員可寫；規則已發布。
- 管理後台「公告」分頁發布與刪除；首頁顯示公告卡片；有新公告時（比對瀏覽器 localStorage `dike-ann-seen`）登入後跳出一次。

## 管理員 Gmail 通知

- 有人申請帳號、回報問題、上傳考古題或重點、寫課程評價時，網站呼叫 `js/services/notify.js` 的 `notifyAdmin()`，POST 到 Google Apps Script 網頁應用程式，用管理員的 Gmail 寄信（每小時上限 30 封）。
- 腳本原始碼在 `docs/通知/notify.gs`，部署在 aa0958568559@gmail.com 的 Apps Script 專案「中央地科順起來 管理員通知」。網址寫在 `NOTIFY_URL`。
- 管理員交接：新管理員依 `notify.gs` 開頭的步驟自己部署一份，把新網址換到 `NOTIFY_URL`；或在原專案的 `EXTRA_EMAILS` 加上新管理員 Gmail 再部署新版本。

## 六、目前問題與下一步

1. **等使用者操作**：
   - 到網站按 Ctrl+F5。
   - 到管理後台「應修科目表與領域專長」按「重新匯入」，套用新的課程、老師、教室與通識資料。
   - （已完成）第四到第七批 zip 都已匯入。
   - 如果他回報錯誤，請他截圖。
2. 匯入後檢查容量：Firestore 用量可在 Console → Firestore → 使用量查看。接近上限時要先跟使用者討論。
3. 115-2 選課系統第 1 頁的課程還沒有老師與教室，`INFO_1152` 只有第 2 頁。等使用者貼截圖再補。
4. （已解決）`考古` 資料夾裡 4 個大壓縮檔使用者早已解壓縮，內容已包含在第四到第六批。2026-12-17 另上傳第七批（19 份、138 頁，學長姐作業與報告，姓名學號已用黑框遮蔽），Firestore 共 1005 份、5020 頁，圖片約 940 MB，剩約 80 MB。
5. **W14 測試**（使用者說「先等一下」）：
   - 他填完 `testing/` 的兩份檢核表後，依結果修正、重測。
   - 最後寫 `testing/acceptance-report.md`。
   - 也要在線上版實測「臨時抱佛腳」功能。
6. 已知的小問題：模擬版（`?mock`）不會套用 `official.js` 的新資料，因為模擬資料是自己的種子資料。所以新課程要用線上版確認。
7. 整理考古題用的 Python 腳本存在 Claude 的雲端環境，沒有放進 repo。之後如果要再整理新的考古題，需要重寫，流程如下：
   - 讀資料夾。
   - 依路徑判斷課程、學年度、類型（小考、期中考、期末考、作業、筆記）。
   - HEIC、Word、PDF 轉成 JPEG（單頁最大 680KB）。
   - 去除重複。
   - 打包成 `manifest.json` 加圖片的 zip，每個 zip 不超過 23MB。
   - 學年度的算法：上學期在 1 月考的試，學年度 = 西元年 − 1912。

## Supabase 圖片存放（2026-12-21）
- Firebase 免費 1 GB 快滿（約 940 MB），所以新的考古題圖片改放 Supabase（免費 1 GB 儲存空間，不用綁卡）。
- 專案：組織 `zhongyang-dike`，專案 `dike-exams`（東京），網址 `https://ktackuttfkuhnefdkjtv.supabase.co`；使用者用 GitHub 帳號登入 Supabase。
- 設定在 `js/services/supabase.js`：公開金鑰（publishable）、儲存桶 `exam-pages`（公開讀取，路徑含隨機亂碼，沒有列出檔案的權限）。
- 上傳權限：Supabase「Third-Party Auth」已連 Firebase 專案 `zhongyang-dike`；`storage.objects` 的 insert 規則只允許 iss 是本專案、email 是管理員（aa0958568559@gmail.com 或 114602537@g.ncu.edu.tw）的 Firebase 憑證；這兩個帳號也能列出、刪除檔案，其他人（含未登入）都不能列出。新增管理員要到 Supabase SQL Editor 改這三條 policy。
- 批次匯入（`adminImportExams`）在 Supabase 設定好時：圖片上傳 Supabase，Firestore `exams/{id}/pages/{n}` 只存 `{n, url}`；`getExamPages` 會回傳 `image || url`。舊資料不變。使用者自己上傳的考卷目前仍存 Firestore。
- 防止免費專案一週沒活動被暫停：`main.js` 一載入就 `keepAlive()` 查一次 `public.keepalive` 資料表（anon 可讀）；另有 GitHub Actions `.github/workflows/supabase-keepalive.yml` 每 3 天查一次。
- 第八批考古題（74 份、313 頁，已去重、遮姓名學號）放在使用者電腦 `網頁資料庫\考古題_第八批壓縮檔\`。「地震機率預報.zip」已在第九批處理。
- 2026-12-22 事故紀錄：第八批原本用 h001–h074 當代號，和第四批撞號，匯入時覆蓋了第四批 61 份。已用第四批原始圖片重新匯入修復，並逐份核對過；第八批改用 `p8-001`～`p8-074`。之後新批次的代號前綴不要和已用過的重複（已用：f、g、h、i、j、k、p8-、q9-）。批次匯入現在遇到代號相同但課程或標題不同的考卷會跳過，不會覆蓋。
- 第九批：「地震機率預報.zip」8 份、62 頁（課程 gp5083），學長姐姓名學號已遮，放在 `網頁資料庫\考古題_第九批壓縮檔\`。

## 2026-12-22 同學回饋優化
- 確認視窗：全部改用 `ui.js` 的 `ask()`（自製視窗）取代瀏覽器的 `confirm()`；LINE、IG 內建瀏覽器會把 confirm 擋掉，造成「AI 選課一鍵加入課表沒反應」。不要再用 `confirm()`。AI 組合套用後直接跳到「我的課表」。
- 同一門課：`equivalentCourseIds` 除了資料裡的互抵，也把「只差系所括號」的同名課當成同一門（向量分析＝向量分析（大氣系）、電磁學＝電磁學（太空系））；「普通物理（一）（二）」這種不算。已修清單儲存時用 `dedupeEquivalent` 只留一門並提示；新手設定勾到同一門會擋下；AI 排課會排除已修的同一門課。
- 課程資訊：顯示「每週 N 節」（`logic/periods.js`）、「時間有誤？」快速回報（存成「資料錯誤」回報）；選課助手、學分進度、課程資訊旁有資料更新日期與學校原始規定連結（`logic/sources.js`，更新資料時改 `DATA_UPDATED`）。
- 自己新增課程：課號 CC、GS 開頭自動算通識（「我的」新增已修課程也有課號欄）。
- 管理後台「官方資料」→「貼上學校開課資料」：貼表格（Tab／兩個空白／逗號分隔）→ 預覽 → 套用；解析在 `logic/offeringParse.js`，時間可寫「1:56 3:5」「一567」「週五5,6」。
- 自動核准：學校信箱 `學號@g.ncu.edu.tw` 且學號第 4～6 碼 602／605／607 的新申請直接通過（`autoApprovable`；`firestore.rules` 的 `isDikeSchoolAccount()` 也要允許）。被踢出（rejected）的人不會自動通過。
- 體驗模式：`?mock&demo` 自動用示範學生登入、全部假資料，登入頁有按鈕；功能導覽 `views/tour.js`（每個帳號第一次進來跳一次，使用說明可重看）。
- 外觀：「我的 → 外觀」預設／柔和／深色（存在 localStorage `dike-theme`）；選課助手可切換「精簡清單」；手機的回報按鈕縮成圓形圖示、預覽課表可收合。
- AI 抱佛腳的必考清單會附「看原題」連結（AI 回傳 `from` 考古題編號，快取鍵改成 `__v3`）。
- 使用情形（2026-12-23）：`services/usage.js` 記錄正式成員的使用分鐘（畫面開著且 5 分鐘內有操作，每分鐘累積、攢 5 分鐘或離開頁面才寫入）與開啟考古題次數；存在 Firestore `usage/{uid}`（`d.{日期}.m/e` 只留 60 天）。規則：本人只能累加自己的（每次最多 +30 分鐘），只有管理員和本人讀得到。管理後台「使用情形」分頁可看最近 7／30 天。使用說明有告知同學。
