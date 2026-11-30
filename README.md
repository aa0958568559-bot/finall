# 中央地科順起來

整合中央大學地球科學學系選課、修課與考古題的網頁 APP（設計思考與行動APP程式設計應用 Project B）。

- 線上版（開啟 GitHub Pages 後）：https://aa0958568559-bot.github.io/finall/
- 技術：HTML／CSS／JavaScript（不需要建置工具）、GitHub Pages、Firebase Authentication（Google 登入）、Cloud Firestore

## 初版 v0.1（12/04）完成的功能

- Google 登入、登出（未設定 Firebase 時自動進入「示範模式」，資料存在瀏覽器）
- 新手設定三步驟：入學年度與年級、目標學程、已修課程
- 選課助手：課程篩選與搜尋、「可同時滿足幾個學程」、衝堂檢查、不能上課的時段（社團、球隊）、互相抵用提醒、預覽課表
- 「確定本學期課程」按鈕：切換到學期中模式，加退選時可以回到選課模式
- 首頁儀表板：依模式切換，學期中顯示今天的課、未來 7 天的考試與作業、學分進度
- 我的課表：週課表、新增與刪除考試或作業、匯出 .ics 到手機行事曆／Google 日曆
- 學分進度：畢業學分、必修／選修／通識、各學程進度與建議下一門課
- 回報問題按鈕（每頁右下角）
- Firestore 安全規則（`firestore.rules`）

預計 12/11 版本：Gemini AI 選課建議、考古題庫與臨時抱佛腳、課程評價、LINE 提醒、貢獻排行榜、管理後台。

> ⚠ `js/data.js` 裡的課程、教授、時間與學程內容都是示範資料，正式使用前要依系網公告替換。

## 檔案結構

```
index.html            入口頁面
css/style.css         樣式（溫暖明亮配色）
js/app.js             畫面、路由與互動
js/store.js           資料存取（Firebase 或示範模式）
js/logic.js           衝堂、抵用、學分計算、行事曆匯出
js/data.js            課程、學程、畢業門檻（示範資料）
js/firebase-config.js Firebase 設定（要自己貼上）
firestore.rules       Firestore 安全規則
docs/                 W12 專案規劃文件
```

## 設定步驟

### 1. 開啟 GitHub Pages

1. 到 repo 的 **Settings → Pages**。
2. Source 選 **Deploy from a branch**，Branch 選 **main**、資料夾選 **/ (root)**，按 Save。
3. 等 1～2 分鐘，網站會出現在 `https://aa0958568559-bot.github.io/finall/`。此時是示範模式，已經可以操作。

### 2. 建立 Firebase 專案

1. 到 https://console.firebase.google.com 用學校或個人 Google 帳號登入，按「新增專案」。
2. 專案建立後，在「專案總覽」按網頁圖示 `</>` 新增網頁應用程式，名稱隨意。
3. 畫面會顯示一段 `firebaseConfig = { ... }`，複製起來。
4. 打開 `js/firebase-config.js`，把 `export const firebaseConfig = null;` 換成剛剛複製的內容，例如：
   ```js
   export const firebaseConfig = {
     apiKey: "AIza...",
     authDomain: "xxx.firebaseapp.com",
     projectId: "xxx",
     storageBucket: "xxx.appspot.com",
     messagingSenderId: "123",
     appId: "1:123:web:abc"
   };
   ```

### 3. 開啟 Google 登入

1. Firebase 主控台左側 **Authentication → 開始使用 → Sign-in method**，啟用 **Google**。
2. 到 **Authentication → 設定 → 已授權的網域**，新增 `aa0958568559-bot.github.io`。

### 4. 建立 Firestore 資料庫

1. 左側 **Firestore Database → 建立資料庫**，地區可選 `asia-east1`（台灣）。
2. 建立後到 **規則** 分頁，把本 repo 的 `firestore.rules` 內容整段貼上，按「發布」。

### 5. 測試

重新整理網站，登入按鈕會變成「使用 Google 帳號登入」。登入並完成新手設定後，到 Firebase 的 Firestore 頁面應該會看到 `users` 集合出現你的資料。

### 指派管理員（之後版本使用）

在 Firestore 的 `users/{你的 uid}` 文件手動新增欄位 `role`，值填 `admin`。一般使用者無法自己修改這個欄位。

## 在自己電腦上測試

因為使用 ES 模組，不能直接雙擊 `index.html`，要用本機伺服器開啟：

```
python -m http.server 8000
```

再打開 http://localhost:8000 。用本機測 Google 登入時，`localhost` 預設已在 Firebase 的授權網域內。

## W12 專案規劃文件（docs/）

- 系統開發需求定義書（.docx／.md）
- 系統規劃書（產品需求文件，.docx）
- 系統模擬 UI 圖提示詞（.docx／.md）
