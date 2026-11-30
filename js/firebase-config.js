// ============================================================
// Firebase 設定
// 1. 到 Firebase 主控台 → 專案設定 → 一般 → 你的應用程式（網頁 </>）
// 2. 把 firebaseConfig 的內容整段貼到下面，取代 null
// 3. 保持 null 時，網站會以「示範模式」執行：資料只存在這台電腦的瀏覽器
//
// 註：Firebase 的網頁設定值本來就會出現在前端，不是密碼；
//     真正保護資料的是 firestore.rules 安全規則。
// ============================================================

export const firebaseConfig = null;

// 貼上後會長這樣：
// export const firebaseConfig = {
//   apiKey: "AIza...",
//   authDomain: "你的專案.firebaseapp.com",
//   projectId: "你的專案",
//   storageBucket: "你的專案.appspot.com",
//   messagingSenderId: "1234567890",
//   appId: "1:1234567890:web:abcdef"
// };
