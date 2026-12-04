// 模擬資料：第一次開啟時寫入瀏覽器，之後的操作都改這份資料
// ⚠ 課名參考地科系常見課程，但教授、時段、學分、學程、考古題內容都是虛構的示範資料
import { ymd } from '../../logic/schedule.js';

export const MOCK_ACCOUNTS = [
  { uid: 'u-admin1', name: '樓宇浩', email: 'yuhao@example.com', note: '管理員' },
  { uid: 'u-admin2', name: '系學會', email: 'dike-sa@example.com', note: '管理員' },
  { uid: 'u-lin', name: '林同學', email: 'lin@example.com', note: '已核可・學期中' },
  { uid: 'u-chen', name: '陳學姊', email: 'chen@example.com', note: '貢獻者' },
  { uid: 'u-wang', name: '王同學', email: 'wang@example.com', note: '申請中' },
  { uid: 'u-new', name: '張新生', email: 'chang@example.com', note: '第一次登入' }
];

const COURSES = [
  ['calculus', '微積分', 4, 'required', '大一', '高中數學', [], [], [1]],
  ['physics', '普通物理', 4, 'required', '大一', '高中物理', [], [], [1]],
  ['geo-general', '普通地質學', 3, 'required', '大一', '無', [], ['地質'], [1]],
  ['ode', '微分方程', 3, 'required', '大二', '微積分', [], ['地震', '大氣'], [1, 2]],
  ['sed', '沉積地質學', 3, 'elective', '大二', '普通地質學', [], ['地質'], [1]],
  ['seismo', '地震學', 3, 'elective', '大二下或大三', '普通物理、微積分', ['seismo-intro'], ['地震'], [2]],
  ['seismo-intro', '地震學導論', 2, 'elective', '大二', '普通物理', ['seismo'], ['地震'], [1]],
  ['geophys', '地球物理導論', 3, 'elective', '大二', '普通物理', [], ['地震', '行星'], [2]],
  ['atmos', '大氣科學概論', 3, 'elective', '大二', '普通物理', [], ['大氣'], [2]],
  ['ocean', '海洋學概論', 2, 'elective', '大二', '無', ['ocean-sci'], ['海洋'], [2]],
  ['ocean-sci', '海洋科學導論', 2, 'elective', '大一', '無', ['ocean'], ['海洋'], [1]],
  ['gis', '地理資訊系統導論', 3, 'elective', '大二', '無', [], ['GIS'], [1, 2]],
  ['remote', '遙測概論', 3, 'elective', '大三', '地理資訊系統導論', [], ['GIS', '行星'], [2]],
  ['planet', '行星科學', 3, 'elective', '大三', '普通物理', [], ['行星'], [2]],
  ['hazard', '地質災害與防災', 2, 'elective', '大二', '普通地質學', [], ['地質', '地震'], [2]],
  ['sci-society', '科學與社會', 2, 'general', '不限', '無', [], [], [1, 2]]
].map(([id, name, credits, type, grade, prereq, equivalents, tags, terms]) =>
  ({ id, name, credits, type, grade, prereq, equivalents, tags, terms }));

const SLOTS = {
  calculus: [{ day: 1, start: '08:00', end: '10:00' }, { day: 3, start: '08:00', end: '10:00' }],
  physics: [{ day: 2, start: '08:00', end: '10:00' }, { day: 4, start: '08:00', end: '10:00' }],
  'geo-general': [{ day: 1, start: '09:00', end: '12:00' }],
  ode: [{ day: 1, start: '14:00', end: '17:00' }],
  sed: [{ day: 4, start: '10:00', end: '12:00' }],
  seismo: [{ day: 2, start: '10:00', end: '12:00' }],
  'seismo-intro': [{ day: 5, start: '13:00', end: '15:00' }],
  geophys: [{ day: 2, start: '10:00', end: '12:00' }],
  atmos: [{ day: 3, start: '13:00', end: '16:00' }],
  ocean: [{ day: 4, start: '15:00', end: '17:00' }],
  'ocean-sci': [{ day: 5, start: '10:00', end: '12:00' }],
  gis: [{ day: 2, start: '13:00', end: '16:00' }],
  remote: [{ day: 4, start: '13:00', end: '15:00' }],
  planet: [{ day: 3, start: '18:30', end: '21:00' }],
  hazard: [{ day: 5, start: '15:00', end: '17:00' }],
  'sci-society': [{ day: 2, start: '18:00', end: '20:00' }]
};
const ROOMS = { ode: '科三 205', 'geo-general': '科二 101', sed: '科二 103', gis: '科四 電腦教室', seismo: '科二 101' };
const TEACHER = {
  calculus: '何老師', physics: '高老師', 'geo-general': '林老師', sed: '吳老師', 'seismo-intro': '黃老師',
  geophys: '李老師', atmos: '陳老師', ocean: '張老師', 'ocean-sci': '許老師', gis: '蔡老師', remote: '蔡老師',
  planet: '鄭老師', hazard: '劉老師', 'sci-society': '羅老師'
};
// 換過老師的課：清楚標示學年度，學弟妹自己判斷舊經驗是否適用
const teacherFor = (id, year) =>
  id === 'ode' ? (year >= 115 ? '林老師' : '周老師') :
  id === 'seismo' ? (year >= 114 ? '王老師' : '黃老師') : TEACHER[id];

function buildOfferings() {
  const list = [];
  [112, 113, 114, 115].forEach(y => [1, 2].forEach(t => COURSES.forEach(c => {
    if (!c.terms.includes(t)) return;
    list.push({ id: `${c.id}@${y}-${t}`, courseId: c.id, semester: `${y}-${t}`, teacher: teacherFor(c.id, y), slots: SLOTS[c.id], room: ROOMS[c.id] || '' });
  })));
  return list;
}

const PROGRAMS = [
  { id: 'p-seismo', name: '地震與地球物理領域專長', kind: '領域專長', need: 15, courses: ['seismo', 'seismo-intro', 'geophys', 'ode', 'hazard'] },
  { id: 'p-atmos', name: '大氣科學領域專長', kind: '領域專長', need: 15, courses: ['atmos', 'ode', 'ocean', 'ocean-sci'] },
  { id: 'p-geo', name: '地質與岩石領域專長', kind: '領域專長', need: 15, courses: ['geo-general', 'sed', 'hazard', 'remote'] },
  { id: 'p-gis', name: '地理資訊系統微學程', kind: '微學程', need: 9, courses: ['gis', 'remote', 'geo-general'] },
  { id: 'p-hazard', name: '防災科學微學程', kind: '微學程', need: 9, courses: ['hazard', 'seismo', 'sed', 'atmos'] },
  { id: 'p-planet', name: '行星科學學分學程', kind: '學分學程', need: 12, courses: ['planet', 'geophys', 'remote', 'seismo'] }
];

const GRADUATION = {
  111: { total: 128, groups: { required: 50, elective: 38, general: 28 } },
  114: { total: 128, groups: { required: 48, elective: 40, general: 28 } }
};

function buildUsers(today) {
  const base = { interests: [], programs: [], completed: [], plan: [], unavailable: [], aiPrefs: { must: [], never: [], load: '適中' } };
  return {
    'u-admin1': { ...base, uid: 'u-admin1', name: '樓宇浩', email: 'yuhao@example.com', studentId: '114602001', entryYear: 114, grade: 2,
      status: 'approved', role: 'admin', onboarded: true, interests: ['地震', '行星'], programs: ['p-seismo', 'p-planet'],
      completed: ['calculus', 'physics', 'geo-general', 'ocean-sci'], mode: 'select', semester: '115-2', createdAt: '2026-11-27' },
    'u-admin2': { ...base, uid: 'u-admin2', name: '系學會', email: 'dike-sa@example.com', studentId: '113602010', entryYear: 113, grade: 3,
      status: 'approved', role: 'admin', onboarded: true, mode: 'select', semester: '115-2', createdAt: '2026-11-27' },
    'u-lin': { ...base, uid: 'u-lin', name: '林同學', email: 'lin@example.com', studentId: '114602033', entryYear: 114, grade: 2,
      status: 'approved', role: 'student', onboarded: true, interests: ['地震', 'GIS'], programs: ['p-seismo', 'p-gis'],
      completed: ['calculus', 'physics', 'geo-general'], plan: ['ode', 'sed', 'gis', 'ocean-sci', 'sci-society'],
      unavailable: [{ day: 3, start: '18:00', end: '21:00', label: '球隊練習' }], mode: 'semester', semester: '115-1', createdAt: '2026-11-28' },
    'u-chen': { ...base, uid: 'u-chen', name: '陳學姊', email: 'chen@example.com', studentId: '111602018', entryYear: 111, grade: 4,
      status: 'approved', role: 'contributor', onboarded: true, programs: ['p-seismo'],
      completed: ['calculus', 'physics', 'geo-general', 'ode', 'sed', 'seismo', 'geophys', 'atmos'], mode: 'select', semester: '115-2', createdAt: '2026-11-28' },
    'u-wang': { ...base, uid: 'u-wang', name: '王同學', email: 'wang@example.com', studentId: '115602007', entryYear: 115, grade: 1,
      status: 'pending', role: 'student', onboarded: false, createdAt: ymd(today) }
  };
}

function buildEvents(today) {
  const d = n => { const x = new Date(today); x.setDate(x.getDate() + n); return ymd(x); };
  return {
    'u-lin': [
      { id: 'e1', courseId: 'ode', type: '小考', date: d(1), time: '14:00', title: '範圍：Euler–Cauchy', remind: true },
      { id: 'e2', courseId: 'gis', type: '作業', date: d(3), time: '23:59', title: '隨堂練習三', remind: true },
      { id: 'e3', courseId: 'sed', type: '期中考', date: d(6), time: '10:00', title: 'CH1～CH2', remind: true }
    ]
  };
}

const EXAMS = [
  { id: 'x1', courseId: 'ode', year: 114, teacher: '周老師', examType: '期中考', pageCount: 2, uploaderUid: 'u-chen', share: { mode: 'all' }, status: 'approved', viewCount: 132, hasNotes: true, createdAt: '2026-11-20' },
  { id: 'x2', courseId: 'ode', year: 113, teacher: '周老師', examType: '期末考', pageCount: 2, uploaderUid: 'u-chen', share: { mode: 'all' }, status: 'approved', viewCount: 98, hasNotes: false, createdAt: '2026-11-20' },
  { id: 'x3', courseId: 'ode', year: 113, teacher: '周老師', examType: '小考', pageCount: 1, uploaderUid: 'u-chen', share: { mode: 'years', years: [114] }, status: 'approved', viewCount: 41, hasNotes: false, createdAt: '2026-11-21' },
  { id: 'x4', courseId: 'ode', year: 112, teacher: '周老師', examType: '期中考', pageCount: 1, uploaderUid: 'u-admin2', share: { mode: 'all' }, status: 'approved', viewCount: 75, hasNotes: false, createdAt: '2026-11-21' },
  { id: 'x5', courseId: 'seismo', year: 114, teacher: '王老師', examType: '期中考', pageCount: 1, uploaderUid: 'u-chen', share: { mode: 'all' }, status: 'approved', viewCount: 56, hasNotes: true, createdAt: '2026-11-22' },
  { id: 'x6', courseId: 'seismo', year: 113, teacher: '黃老師', examType: '期末考', pageCount: 1, uploaderUid: 'u-chen', share: { mode: 'all' }, status: 'approved', viewCount: 47, hasNotes: false, createdAt: '2026-11-22' },
  { id: 'x7', courseId: 'sed', year: 113, teacher: '吳老師', examType: '期中考', pageCount: 1, uploaderUid: 'u-chen', share: { mode: 'users', users: ['u-lin'] }, status: 'approved', viewCount: 12, hasNotes: false, createdAt: '2026-11-23' },
  { id: 'x8', courseId: 'ode', year: 114, teacher: '周老師', examType: '期末考', pageCount: 1, uploaderUid: 'u-lin', share: { mode: 'all' }, status: 'pending', viewCount: 0, hasNotes: false, createdAt: '2026-12-02' }
];

const NOTES = [
  { id: 'n1', courseId: 'ode', year: 114, examId: 'x1', text: '期中必考一階線性（積分因子）和 Euler–Cauchy，計算要寫完整步驟才有分。第 3 題是課本例題改數字。', uploaderUid: 'u-chen', share: { mode: 'all' }, status: 'approved', createdAt: '2026-11-20' },
  { id: 'n2', courseId: 'ode', year: 113, examId: null, text: '周老師期末很愛考拉普拉斯轉換解初值問題，公式表考試不會給，要自己背 L{1}、L{e^at}、L{y\'}。', uploaderUid: 'u-chen', share: { mode: 'all' }, status: 'approved', createdAt: '2026-11-21' },
  { id: 'n3', courseId: 'seismo', year: 114, examId: 'x5', text: 'P 波與 S 波到時差定位一定會考，記得畫三個圓求交點。', uploaderUid: 'u-chen', share: { mode: 'all' }, status: 'approved', createdAt: '2026-11-22' }
];

const R = (id, courseId, year, teacher, d, g, s, l, text, suggestGrade, entryYear, grade, gradeLetter, status, owner) =>
  ({ review: { id, courseId, year, teacher, ratings: { difficulty: d, gain: g, sweet: s, load: l }, text, suggestGrade, reviewerEntryYear: entryYear, reviewerGrade: grade, gradeLetter, status, createdAt: '2026-11-25' }, owner });
const REVIEWS = [
  R('r1', 'ode', 114, '周老師', 4, 5, 3, 4, '先把微積分複習好，作業每週都有但很有幫助。', '大二', 113, '大二', 'A', 'approved', 'u-admin2'),
  R('r2', 'ode', 114, '周老師', 5, 4, 3, 4, '考試題量大，一定要練計算速度。', '大二', 112, '大二', 'B+', 'approved', 'u-chen'),
  R('r3', 'ode', 113, '周老師', 4, 4, 4, 3, '上課跟著課本走，考古題很有參考價值。', '大二', 111, '大三', 'A-', 'approved', 'u-chen'),
  R('r4', 'ode', 113, '周老師', 4, 5, 3, 4, '老師很願意回答問題，下課去問收穫很多。', '大二', 112, '大二', 'A', 'approved', 'u-admin1'),
  R('r5', 'seismo', 114, '王老師', 4, 5, 4, 3, '期末報告很重要，要早點找題目。', '大二下或大三', 112, '大三', 'A', 'approved', 'u-chen'),
  R('r6', 'seismo', 114, '王老師', 4, 4, 4, 4, '物理底子要夠，波動方程會用到。', '大三', 111, '大四', 'A-', 'approved', 'u-admin2'),
  R('r7', 'seismo', 113, '黃老師', 3, 4, 4, 3, '黃老師時期比較偏觀測實作。', '大三', 111, '大三', 'B+', 'approved', 'u-admin1'),
  R('r8', 'sed', 114, '吳老師', 3, 5, 4, 3, '野外實察很好玩，筆記要畫圖。', '大二', 113, '大二', 'A', 'approved', 'u-chen'),
  R('r9', 'sed', 113, '吳老師', 4, 4, 4, 3, '沉積構造的照片要多看。', '大二', 112, '大二', 'A-', 'approved', 'u-admin2'),
  R('r10', 'gis', 114, '蔡老師', 3, 5, 4, 4, 'ArcGIS Pro 操作很多，隨堂練習要準時交。', '大二', 113, '大二', 'A', 'approved', 'u-admin2'),
  R('r11', 'gis', 114, '蔡老師', 3, 4, 4, 4, '期末專題可以做自己有興趣的地區。', '大二', 112, '大三', 'A+', 'approved', 'u-chen'),
  R('r12', 'gis', 113, '蔡老師', 3, 5, 3, 4, '電腦教室的電腦有點慢，可以自己帶筆電。', '大二', 112, '大二', 'B+', 'approved', 'u-admin1'),
  R('r13', 'atmos', 114, '陳老師', 3, 4, 4, 3, '天氣圖判讀很實用。', '大二', 112, '大二', 'A', 'approved', 'u-chen'),
  R('r14', 'ode', 115, '林老師', 3, 4, 4, 3, '今年換林老師，作業改成雙週交。', '大二', 114, '大二', 'A-', 'pending', 'u-lin')
];

const REPORTS = [
  { id: 'rp1', uid: 'u-lin', type: '資料錯誤', page: 'select', text: '地理資訊系統導論的教室好像改到科四 302 了。', status: '待處理', reply: '', createdAt: '2026-12-02' },
  { id: 'rp2', uid: 'u-lin', type: '系統問題', page: 'timetable', text: '手機上課表的字有點小。', status: '已解決', reply: '已調整手機版字級，謝謝回報！', createdAt: '2026-11-29' }
];

// 臨時抱佛腳的 AI 結果（模擬 Gemini 產生後存起來的內容）
const AI_CACHE = {
  ode: {
    basedOn: 4,
    must: [
      { topic: '一階線性 ODE（積分因子）', count: 4, total: 4 },
      { topic: 'Euler–Cauchy 方程', count: 3, total: 4 },
      { topic: '分離變數法', count: 3, total: 4 },
      { topic: '拉普拉斯轉換解初值問題', count: 2, total: 4 },
      { topic: '恰當方程', count: 1, total: 4 }
    ],
    cards: [
      ['一階線性 y′ + p(x)y = q(x) 的積分因子？', 'μ(x) = e^(∫p(x)dx)'],
      ['Euler–Cauchy 方程的試解？', 'y = x^m，代入得 m(m−1) + am + b = 0'],
      ['Euler–Cauchy 特徵方程出現重根 m 時的通解？', 'y = (c₁ + c₂ ln x) x^m'],
      ['恰當方程 M dx + N dy = 0 的判別條件？', '∂M/∂y = ∂N/∂x'],
      ['L{e^(at)} = ？', '1 / (s − a)'],
      ['L{y′} = ？', 'sY(s) − y(0)']
    ],
    quiz: [
      ['y′ + p(x)y = q(x) 的積分因子是？', ['e^(∫p dx)', 'e^(∫q dx)', '∫p dx', '1/p(x)'], 0, '乘上 e^(∫p dx) 後左邊恰好是 (μy)′。'],
      ['Euler–Cauchy 方程 x²y″ + axy′ + by = 0 該用哪種試解？', ['y = e^(mx)', 'y = x^m', 'y = sin mx', 'y = mx + b'], 1, '係數是 x 的次方，用 x^m 代入可消去 x。'],
      ['x²y″ − 3xy′ + 4y = 0 的通解是？', ['c₁x² + c₂x⁻²', '(c₁ + c₂ ln x)x²', 'c₁e^(2x) + c₂xe^(2x)', 'c₁x + c₂x³'], 1, '特徵方程 m² − 4m + 4 = 0，重根 m = 2。'],
      ['dy/dx = xy 的通解是？', ['y = Ce^(x²/2)', 'y = Ce^x', 'y = x²/2 + C', 'y = Cx'], 0, '分離變數：dy/y = x dx，積分得 ln|y| = x²/2 + C。'],
      ['L{1} = ？', ['1', 's', '1/s', '1/s²'], 2, '∫₀^∞ e^(−st) dt = 1/s（s > 0）。'],
      ['L{e^(at)} = ？', ['1/(s + a)', '1/(s − a)', 'a/s', 's/(s − a)'], 1, '∫₀^∞ e^(−(s−a)t) dt = 1/(s − a)。'],
      ['y″ + y = 0 的通解是？', ['c₁e^x + c₂e^(−x)', 'c₁cos x + c₂sin x', '(c₁ + c₂x)e^x', 'c₁ + c₂x'], 1, '特徵根 ±i，對應 cos x 與 sin x。'],
      ['M dx + N dy = 0 為恰當方程的條件是？', ['∂M/∂x = ∂N/∂y', '∂M/∂y = ∂N/∂x', 'M = N', 'M + N = 0'], 1, '存在位勢函數 F 使 F_x = M、F_y = N，混合偏導相等。'],
      ['y″ − 4y = 0 的通解是？', ['c₁cos 2x + c₂sin 2x', 'c₁e^(2x) + c₂e^(−2x)', '(c₁ + c₂x)e^(2x)', 'c₁e^(4x) + c₂'], 1, '特徵方程 m² − 4 = 0，m = ±2。'],
      ['L{y′} = ？', ['sY(s)', 'sY(s) − y(0)', 'Y(s) − y(0)', 's²Y(s) − y(0)'], 1, '分部積分可得，是用拉氏轉換解初值問題的關鍵。']
    ]
  },
  seismo: {
    basedOn: 2,
    must: [
      { topic: 'P 波與 S 波的性質', count: 2, total: 2 },
      { topic: 'S−P 到時差定位震央', count: 2, total: 2 },
      { topic: '地球內部構造與不連續面', count: 1, total: 2 },
      { topic: '規模與能量', count: 1, total: 2 }
    ],
    cards: [
      ['P 波是哪一種波？', '縱波（壓縮波），傳播最快'],
      ['為什麼 S 波無法通過外核？', 'S 波是橫波，無法在液體中傳播'],
      ['規模增加 1，能量大約增加多少？', '約 32 倍'],
      ['莫荷不連續面位於？', '地殼與地函的交界'],
      ['古登堡不連續面位於？', '地函與外核的交界'],
      ['定位震央至少需要幾個測站？', '3 個（三個圓的交點）']
    ],
    quiz: [
      ['傳播速度最快的地震波是？', ['S 波', 'P 波', '洛夫波', '雷利波'], 1, 'P 波是壓縮波，在各介質中速度都最快。'],
      ['S 波無法通過的是？', ['地殼', '地函', '外核', '內核'], 2, '外核為液態，橫波無法傳遞。'],
      ['規模每增加 1，釋放能量約為原來的幾倍？', ['2 倍', '10 倍', '約 32 倍', '100 倍'], 2, '能量與規模呈 10^(1.5M) 關係。'],
      ['震央的定義是？', ['斷層破裂最深處', '震源在地表的垂直投影點', '震度最大處', '測站位置'], 1, '震源是地下破裂起點，震央是其正上方的地表點。'],
      ['用哪一個量估計測站到震央的距離？', ['最大振幅', 'S−P 到時差', '震度', '頻率'], 1, '兩波速度不同，到時差隨距離增加。'],
      ['定位震央至少需要幾個測站？', ['1 個', '2 個', '3 個', '5 個'], 2, '三個距離圓的交點即為震央。'],
      ['莫荷不連續面分隔的是？', ['地殼與地函', '地函與外核', '外核與內核', '岩石圈與軟流圈'], 0, '地震波速在此明顯增加。'],
      ['古登堡不連續面分隔的是？', ['地殼與地函', '地函與外核', '外核與內核', '上部與下部地函'], 1, 'S 波在此消失，P 波速度驟降。'],
      ['通常造成地表最大搖晃的是？', ['P 波', 'S 波', '表面波', '體波的反射波'], 2, '表面波振幅大、衰減慢。'],
      ['P 波的質點振動方向與傳播方向？', ['垂直', '平行', '圓周', '無關'], 1, 'P 波為縱波，振動方向與前進方向平行。']
    ]
  }
};

export function buildSeed(today = new Date()) {
  return {
    version: 2,
    users: buildUsers(today),
    events: buildEvents(today),
    courses: COURSES,
    offerings: buildOfferings(),
    programs: PROGRAMS,
    graduation: GRADUATION,
    exams: EXAMS.map(e => ({ ...e, views: [] })),
    notes: NOTES,
    reviews: REVIEWS.map(r => r.review),
    reviewOwners: Object.fromEntries(REVIEWS.map(r => [r.review.id, r.owner])),
    reports: REPORTS,
    aiCache: AI_CACHE
  };
}

// 示範考卷圖（SVG），只用於模擬資料；正式版是使用者上傳的照片
const QUESTIONS = {
  ode: ['求解 y′ + 2y = e^(−x)，y(0) = 1。', '求 x²y″ − 3xy′ + 4y = 0 的通解。', '判斷 (2xy)dx + (x² + 1)dy = 0 是否為恰當方程並求解。', '以拉普拉斯轉換解 y″ + y = 0，y(0) = 0，y′(0) = 1。'],
  seismo: ['說明 P 波與 S 波的差異。', '某測站 S−P 到時差 10 秒，估算震央距離。', '為何 S 波無法通過外核？', '規模 6 與規模 7 的能量差多少倍？'],
  sed: ['說明交錯層理的形成環境。', '比較河流與風成砂的粒徑分選。', '繪圖說明波痕的種類。']
};
export function sampleExamPage(exam, courseName, page) {
  const qs = (QUESTIONS[exam.courseId] || ['（示範題目）']).slice(page * 2, page * 2 + 3);
  const lines = qs.map((q, i) => `<text x="60" y="${230 + i * 150}" font-size="22">${page * 2 + i + 1}. (${20 + i * 5}%) ${q}</text><line x1="60" y1="${270 + i * 150}" x2="740" y2="${270 + i * 150}" stroke="#ddd"/><line x1="60" y1="${310 + i * 150}" x2="740" y2="${310 + i * 150}" stroke="#ddd"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1100" viewBox="0 0 800 1100"><rect width="800" height="1100" fill="#fffdf8"/><g font-family="Noto Sans TC, sans-serif" fill="#3d3530"><text x="400" y="90" font-size="28" text-anchor="middle" font-weight="700">國立中央大學 ${exam.year} 學年度</text><text x="400" y="135" font-size="26" text-anchor="middle">${courseName} ${exam.examType}　${exam.teacher}</text><text x="400" y="175" font-size="16" text-anchor="middle" fill="#8a7f76">（示範考卷・第 ${page + 1} 頁）</text>${lines}</g></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
