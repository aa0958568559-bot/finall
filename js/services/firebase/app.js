// Firebase 共用設定：專案設定、App Check、SDK 版本
// firebaseConfig 是前端公開設定（不是密碼），真正的權限由 firestore.rules 控管。
export const SDK = 'https://www.gstatic.com/firebasejs/12.15.0';
const { initializeApp } = await import(`${SDK}/firebase-app.js`);

export const firebaseConfig = {
  apiKey: 'AIzaSyBvikycs7koKIU9MiXnY-RExEQn6J9N_ak',
  authDomain: 'zhongyang-dike.firebaseapp.com',
  projectId: 'zhongyang-dike',
  storageBucket: 'zhongyang-dike.firebasestorage.app',
  messagingSenderId: '229481338972',
  appId: '1:229481338972:web:d051b890d22a0df77dae99'
};

// 第一位管理員：用這個 Gmail 第一次登入時自動成為管理員（安全規則裡也寫了同一個信箱）
export const BOOTSTRAP_ADMINS = ['aa0958568559@gmail.com'];

// App Check（reCAPTCHA／Fraud Defense 網站金鑰，公開值）：保護 Gemini 額度不被盜用
export const RECAPTCHA_SITE_KEY = '6Lc1zkQuAAAAAAivaBrx6RgTB4YRlx9V_tQNEn9n';

export const app = initializeApp(firebaseConfig);

if (RECAPTCHA_SITE_KEY) {
  const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await import(`${SDK}/firebase-app-check.js`);
  initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true });
}
