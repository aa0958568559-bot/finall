// ============================================================
// 課程、學程與畢業門檻資料
// ⚠ 目前是「示範資料」：課名參考地科系常見課程，但教授、時間、學分、
//   學程內容都是虛構的。正式使用前，請依系網與學程網頁的公告替換。
//   之後版本會改成由管理員從後台上傳到 Firestore。
// ============================================================

// 星期：1=週一 … 5=週五
// type：required 系必修、elective 系選修、general 通識
// rating：學長姐評價平均（難易度、收穫度、給分甜度、作業負擔，1～5）
export const COURSES = [
  { id: 'calculus', name: '微積分', credits: 4, type: 'required', teacher: '何老師', grade: '大一',
    slots: [{ day: 1, start: '08:00', end: '10:00' }, { day: 3, start: '08:00', end: '10:00' }],
    prereq: '高中數學', equivalents: [], tags: [], rating: { difficulty: 3.9, gain: 4.1, sweet: 3.4, load: 3.8 } },
  { id: 'physics', name: '普通物理', credits: 4, type: 'required', teacher: '高老師', grade: '大一',
    slots: [{ day: 2, start: '08:00', end: '10:00' }, { day: 4, start: '08:00', end: '10:00' }],
    prereq: '高中物理', equivalents: [], tags: [], rating: { difficulty: 4.0, gain: 4.0, sweet: 3.3, load: 3.9 } },
  { id: 'geo-general', name: '普通地質學', credits: 3, type: 'required', teacher: '林老師', grade: '大一',
    slots: [{ day: 1, start: '09:00', end: '12:00' }],
    prereq: '無', equivalents: [], tags: ['地質'], rating: { difficulty: 3.0, gain: 4.4, sweet: 3.9, load: 3.0 } },
  { id: 'ode', name: '微分方程', credits: 3, type: 'required', teacher: '周老師', grade: '大二',
    slots: [{ day: 1, start: '14:00', end: '17:00' }],
    prereq: '微積分', equivalents: [], tags: ['地震', '大氣'], rating: { difficulty: 4.3, gain: 4.2, sweet: 3.1, load: 4.0 } },
  { id: 'sed', name: '沉積地質學', credits: 3, type: 'elective', teacher: '吳老師', grade: '大二',
    slots: [{ day: 4, start: '10:00', end: '12:00' }],
    prereq: '普通地質學', equivalents: [], tags: ['地質'], rating: { difficulty: 3.4, gain: 4.3, sweet: 3.7, load: 3.2 } },
  { id: 'seismo', name: '地震學', credits: 3, type: 'elective', teacher: '王老師', grade: '大二下或大三',
    slots: [{ day: 2, start: '10:00', end: '12:00' }],
    prereq: '普通物理、微積分', equivalents: ['seismo-intro'], tags: ['地震'], rating: { difficulty: 4.2, gain: 4.6, sweet: 3.8, load: 3.5 } },
  { id: 'seismo-intro', name: '地震學導論', credits: 2, type: 'elective', teacher: '黃老師', grade: '大二',
    slots: [{ day: 5, start: '13:00', end: '15:00' }],
    prereq: '普通物理', equivalents: ['seismo'], tags: ['地震'], rating: { difficulty: 3.2, gain: 3.9, sweet: 4.1, load: 2.8 } },
  { id: 'geophys', name: '地球物理導論', credits: 3, type: 'elective', teacher: '李老師', grade: '大二',
    slots: [{ day: 2, start: '10:00', end: '12:00' }],
    prereq: '普通物理', equivalents: [], tags: ['地震', '行星'], rating: { difficulty: 3.8, gain: 4.2, sweet: 3.6, load: 3.4 } },
  { id: 'atmos', name: '大氣科學概論', credits: 3, type: 'elective', teacher: '陳老師', grade: '大二',
    slots: [{ day: 3, start: '13:00', end: '16:00' }],
    prereq: '普通物理', equivalents: [], tags: ['大氣'], rating: { difficulty: 3.5, gain: 4.0, sweet: 3.8, load: 3.3 } },
  { id: 'ocean', name: '海洋學概論', credits: 2, type: 'elective', teacher: '張老師', grade: '大二',
    slots: [{ day: 4, start: '15:00', end: '17:00' }],
    prereq: '無', equivalents: ['ocean-sci'], tags: ['海洋'], rating: { difficulty: 2.6, gain: 3.8, sweet: 4.3, load: 2.5 } },
  { id: 'ocean-sci', name: '海洋科學導論', credits: 2, type: 'elective', teacher: '許老師', grade: '大一',
    slots: [{ day: 5, start: '10:00', end: '12:00' }],
    prereq: '無', equivalents: ['ocean'], tags: ['海洋'], rating: { difficulty: 2.8, gain: 3.7, sweet: 4.0, load: 2.7 } },
  { id: 'gis', name: '地理資訊系統導論', credits: 3, type: 'elective', teacher: '蔡老師', grade: '大二',
    slots: [{ day: 2, start: '13:00', end: '16:00' }],
    prereq: '無', equivalents: [], tags: ['GIS'], rating: { difficulty: 3.3, gain: 4.5, sweet: 3.9, load: 3.6 } },
  { id: 'remote', name: '遙測概論', credits: 3, type: 'elective', teacher: '蔡老師', grade: '大三',
    slots: [{ day: 4, start: '13:00', end: '15:00' }],
    prereq: '地理資訊系統導論', equivalents: [], tags: ['GIS', '行星'], rating: { difficulty: 3.6, gain: 4.2, sweet: 3.7, load: 3.4 } },
  { id: 'planet', name: '行星科學', credits: 3, type: 'elective', teacher: '鄭老師', grade: '大三',
    slots: [{ day: 3, start: '18:30', end: '21:00' }],
    prereq: '普通物理', equivalents: [], tags: ['行星'], rating: { difficulty: 3.7, gain: 4.7, sweet: 3.6, load: 3.5 } },
  { id: 'hazard', name: '地質災害與防災', credits: 2, type: 'elective', teacher: '劉老師', grade: '大二',
    slots: [{ day: 5, start: '15:00', end: '17:00' }],
    prereq: '普通地質學', equivalents: [], tags: ['地質', '地震'], rating: { difficulty: 2.9, gain: 4.1, sweet: 4.0, load: 2.9 } },
  { id: 'sci-society', name: '科學與社會', credits: 2, type: 'general', teacher: '羅老師', grade: '不限',
    slots: [{ day: 2, start: '18:00', end: '20:00' }],
    prereq: '無', equivalents: [], tags: [], rating: { difficulty: 2.2, gain: 3.6, sweet: 4.4, load: 2.3 } }
];

// 學程與領域專長：need 為需要的學分數，courses 為可採計的課程
export const PROGRAMS = [
  { id: 'p-seismo', name: '地震與地球物理領域專長', kind: '領域專長', need: 15,
    courses: ['seismo', 'seismo-intro', 'geophys', 'ode', 'hazard'] },
  { id: 'p-atmos', name: '大氣科學領域專長', kind: '領域專長', need: 15,
    courses: ['atmos', 'ode', 'ocean', 'ocean-sci'] },
  { id: 'p-geo', name: '地質與岩石領域專長', kind: '領域專長', need: 15,
    courses: ['geo-general', 'sed', 'hazard', 'remote'] },
  { id: 'p-gis', name: '地理資訊系統微學程', kind: '微學程', need: 9,
    courses: ['gis', 'remote', 'geo-general'] },
  { id: 'p-hazard', name: '防災科學微學程', kind: '微學程', need: 9,
    courses: ['hazard', 'seismo', 'sed', 'atmos'] },
  { id: 'p-planet', name: '行星科學學分學程', kind: '學分學程', need: 12,
    courses: ['planet', 'geophys', 'remote', 'seismo'] }
];

// 畢業門檻：依入學年度分版本，找不到時用最新版本
export const GRADUATION = {
  114: { total: 128, groups: { required: 48, elective: 40, general: 28 } }
};

export const TYPE_LABEL = { required: '系必修', elective: '系選修', general: '通識' };
export const INTERESTS = ['地震', '大氣', '海洋', '地質', '行星', 'GIS'];
export const DAY_LABEL = ['', '週一', '週二', '週三', '週四', '週五'];
export const EVENT_TYPES = ['小考', '作業', '期中考', '期末考', '報告', '其他'];

export const courseById = id => COURSES.find(c => c.id === id);
export const programById = id => PROGRAMS.find(p => p.id === id);
