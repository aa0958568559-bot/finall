// 地科系官方資料：依「地球科學學系應修科目表」111～115 學年度入學新生適用版整理
// ⚠ 課程、學分、類別、畢業門檻來自應修科目表；各學期的上課時段與授課教授學校尚未公告，
//   這裡產生的開課時段是「示範時段」（teacher 標示為「待公告」），請管理員依選課系統公告修改。

// [id, 課名, 課號, 學分, 類別, 分類, 建議年級, 學期, 核心選修領域, 領域標籤, 抵用]
const C = [
  ['chinese', '國文', '', 5, 'general', '共同必修', '大一', [1, 2], '', [], []],
  ['english1', '外文（一）', '', 3, 'general', '共同必修', '大一', [1], '', [], []],
  ['english2', '外文（二）', '', 3, 'general', '共同必修', '大一', [2], '', [], []],
  ['calc1', '微積分（一）', 'MA1003', 3, 'required', '院訂必修', '大一', [1], '', [], []],
  ['calc2', '微積分（二）', 'MA1004', 3, 'required', '院訂必修', '大一', [2], '', [], []],
  ['phys1', '普通物理A（一）', 'PH1031', 3, 'required', '院訂必修', '大一', [1], '', [], []],
  ['phys2', '普通物理A（二）', 'PH1032', 3, 'required', '院訂必修', '大一', [2], '', [], []],
  ['gp1010', '地球系統科學概論', 'GP1010', 2, 'required', '系訂必修', '大一', [1], '', ['大氣', '海洋', '行星'], []],
  ['gp1017', '程式語言與應用', 'GP1017', 2, 'required', '系訂必修', '大一', [1], '', ['GIS'], []],
  ['gp1019', '地球科學通論', 'GP1019', 1, 'required', '系訂必修', '大一', [1], '', [], []],
  ['gp1020', '地球科學的挑戰與機會', 'GP1020', 1, 'required', '系訂必修', '大一', [2], '', [], []],
  ['gp2031', '普通地質學（一）', 'GP2031', 2, 'required', '系訂必修', '大一', [1], '', ['地質'], []],
  ['gp2032', '普通地質學（二）', 'GP2032', 2, 'required', '系訂必修', '大一', [2], '', ['地質'], []],
  ['gp2019', '應用數學（一）', 'GP2019', 3, 'required', '系訂必修', '大二', [1], '', [], []],
  ['gp2020', '應用數學（二）', 'GP2020', 3, 'required', '系訂必修', '大二', [2], '', [], []],
  ['gp2038', '礦物學', 'GP2038', 2, 'required', '系訂必修', '大二', [1], '', ['地質'], []],
  ['gp3087', '沉積地質學', 'GP3087', 2, 'required', '系訂必修', '大二', [1], '', ['地質'], []],
  ['gp2059', '地質材料力學', 'GP2059', 2, 'required', '系訂必修', '大二', [2], '', ['地質'], []],
  ['gp2065', '岩石學', 'GP2065', 2, 'required', '系訂必修', '大二', [2], '', ['地質'], []],
  ['gp3026', '地震學', 'GP3026', 3, 'required', '系訂必修', '大三', [1], '', ['地震'], ['gp3089']],
  ['gp3089', '地球物理學I：地震學', 'GP3089', 3, 'required', '系訂必修', '大三', [1], '', ['地震'], ['gp3026']],
  ['gp3011', '地球物理探勘學（一）', 'GP3011', 3, 'required', '系訂必修', '大三', [1], '', ['地震'], []],
  ['gp3012', '地球物理探勘學（二）', 'GP3012', 3, 'required', '系訂必修', '大三', [2], '', ['地震'], []],
  ['gp3019', '地球物理探勘實習（一）', 'GP3019', 1, 'required', '系訂必修', '大三', [1], '', ['地震'], []],
  ['gp3020', '地球物理探勘實習（二）', 'GP3020', 1, 'required', '系訂必修', '大三', [2], '', ['地震'], []],
  ['gp3034', '地球物理學', 'GP3034', 3, 'required', '系訂必修', '大三', [2], '', ['地震', '行星'], ['gp3090']],
  ['gp3090', '地球物理學II', 'GP3090', 3, 'required', '系訂必修', '大三', [2], '', ['地震', '行星'], ['gp3034']],
  ['gp3024', '構造地質學', 'GP3024', 3, 'required', '系訂必修', '大三', [2], '', ['地質'], []],
  ['gp4031', '台灣地質', 'GP4031／GP3083', 2, 'required', '系訂核心必選', '大四', [1], '', ['地質'], []],
  ['gp4087', '地球科學專題I', 'GP4087／GP4089', 1, 'required', '系訂核心必選', '大三', [1], '', [], []],
  ['gp4088', '地球科學專題II', 'GP4088／GP4090', 1, 'required', '系訂核心必選', '大三', [2], '', [], []],
  // 系訂核心選修：分析數學與物理、地質、水文與海洋三領域各至少一門，合計至少 7 學分
  ['gp2002', '力學', 'GP2002', 3, 'elective', '系訂核心選修', '大二', [1], 'math', [], []],
  ['gp2014', '電磁學', 'GP2014', 3, 'elective', '系訂核心選修', '大二', [2], 'math', [], []],
  ['gp3052', '時序分析', 'GP3052', 3, 'elective', '系訂核心選修', '大三', [1], 'math', ['地震'], []],
  ['gp3053', '數值分析', 'GP3053', 3, 'elective', '系訂核心選修', '大三', [2], 'math', [], []],
  ['gp3072', '統計學', 'GP3072', 3, 'elective', '系訂核心選修', '大三', [2], 'math', [], []],
  ['gp4024', '地球科學資料處理', 'GP4024', 3, 'elective', '系訂核心選修', '大三', [2], 'math', ['GIS'], []],
  ['gp3013', '野外地質學', 'GP3013', 3, 'elective', '系訂核心選修', '大三', [1], 'geo', ['地質'], []],
  ['gp5068', '地形學', 'GP5068', 2, 'elective', '系訂核心選修', '大三', [1], 'geo', ['地質'], []],
  ['gp4065', '工程地質學', 'GP4065', 3, 'elective', '系訂核心選修', '大三', [1], 'geo', ['地質'], []],
  ['gp4008', '地下水及土壤污染控制', 'GP4008', 3, 'elective', '系訂核心選修', '大三', [1], 'geo', ['地質'], []],
  ['gp7048', '層序地層學', 'GP7048', 2, 'elective', '系訂核心選修', '大三', [2], 'geo', ['地質'], []],
  ['gp3085', '基礎大地工程學', 'GP3085', 3, 'elective', '系訂核心選修', '大三', [2], 'geo', ['地質'], []],
  ['gp4010', '水文地質學', 'GP4010', 2, 'elective', '系訂核心選修', '大三', [2], 'geo', ['地質'], []],
  ['gp3039', '海洋學導論', 'GP3039', 2, 'elective', '系訂核心選修', '大三', [1], 'hydro', ['海洋'], []],
  ['gp3086', '地球水循環', 'GP3086', 3, 'elective', '系訂核心選修', '大三', [1], 'hydro', ['大氣', '海洋'], []],
  ['hs6063', '海洋學概論', 'HS6063', 3, 'elective', '系訂核心選修', '大三', [2], 'hydro', ['海洋'], []],
  ['gp3096', '流體力學概論', 'GP3096', 2, 'elective', '系訂核心選修', '大三', [2], 'hydro', ['大氣', '海洋'], []],
  ['gp4070', '水文學', 'GP4070', 3, 'elective', '系訂核心選修', '大三', [2], 'hydro', ['大氣'], []],
  // 不在應修科目表內、但有考古題的課程（外系或研究所開課）
  ['chem', '普通化學', '', 3, 'elective', '外系課程', '大一', [1, 2], '', [], []],
  ['vector', '向量分析', '', 3, 'elective', '外系課程', '大一', [2], '', [], []],
  ['basin', '盆地分析', '', 3, 'elective', '研究所課程', '大四', [1], '', ['地質'], []]
];

export const CORE_GROUP_LABEL = { math: '分析數學與物理', geo: '地質', hydro: '水文與海洋' };

// 各入學年度的差異
const COMMON = {
  total: 128,
  // 系必修＝院訂必修 12＋系訂必修 41＋系訂核心必選 4；共同與通識＝國文 5＋外文 6＋通識 14
  groups: { required: 57, elective: 46, general: 25 },
  coreMin: 7,
  gpElective: 10,
  programs: [
    { name: '地球科學資訊學分學程', need: 15 },
    { name: '氣候與環境變遷學分學程', need: 18 },
    { name: '地科學院、理工學院、資電學院、生醫理工學院、遙測學程開設之課程', need: 16 }
  ]
};
const MATH = ['gp3052', 'gp3053', 'gp3072', 'gp4024', 'gp2002', 'gp2014'];
const GEO = ['gp3013', 'gp5068', 'gp7048', 'gp4065', 'gp4008', 'gp3085', 'gp4010'];
const VERSIONS = {
  111: { seismo: 'gp3089', geophys: 'gp3090', hydro: ['hs6063', 'gp3086', 'gp3096', 'gp4070'], hydroPick: '四擇一', climate: '氣候變遷或氣候與環境變遷學分學程', label: '111 學年度入學新生適用（修訂版）' },
  112: { seismo: 'gp3089', geophys: 'gp3090', hydro: ['hs6063', 'gp3086', 'gp3096', 'gp4070'], hydroPick: '四擇一', label: '112 學年度入學新生適用（修訂版）' },
  113: { seismo: 'gp3089', geophys: 'gp3090', hydro: ['hs6063', 'gp3096', 'gp4070'], hydroPick: '三擇一', label: '113 學年度入學新生適用' },
  114: { seismo: 'gp3026', geophys: 'gp3034', hydro: ['gp3039', 'hs6063', 'gp3096', 'gp4070'], hydroPick: '四擇一', label: '114 學年度入學新生適用（修訂版）' },
  115: { seismo: 'gp3026', geophys: 'gp3034', hydro: ['gp3039', 'hs6063', 'gp3096', 'gp4070'], hydroPick: '四擇一', label: '115 學年度入學新生適用' }
};

function graduationFor(year) {
  const v = VERSIONS[year];
  const progs = COMMON.programs.map((p, i) => (i === 1 && v.climate ? { ...p, name: v.climate } : p));
  return {
    label: v.label, total: COMMON.total, groups: COMMON.groups,
    core: { min: COMMON.coreMin, groups: { math: MATH, geo: GEO, hydro: v.hydro } },
    gpElective: COMMON.gpElective,
    seismo: v.seismo, geophys: v.geophys,
    notes: [
      '最低畢業學分 128 學分，其中必修科目 78 學分（國文、外文、通識、院訂必修與系訂必修）。',
      `系訂核心選修：分析數學與物理（六擇一）、地質（七擇一）、水文與海洋（${v.hydroPick}）各需修一門並通過，合計至少 7 學分。`,
      '另需選修並通過本系（課號 GP）科目 10 學分。',
      `修業期間另需通過下列三者之一：${progs.map(p => `${p.name} ${p.need} 學分`).join('；')}。`,
      '通識核心必修四大領域中，至少須修習一個領域。',
      '外文可依「大一英文」或其他外文規定修習；「進修英文」取得之學分不列入本系最低畢業學分。',
      '共同科目修習及其他畢業條件，請見學校應修科目表注意事項。'
    ]
  };
}

// 學程：畢業條件三擇一的學程（採計課程由管理員依學程公告補上）
const PROGRAMS = [
  { id: 'p-info', name: '地球科學資訊學分學程', kind: '學分學程', need: 15, courses: [], note: '畢業條件三擇一；採計課程以學程公告為準' },
  { id: 'p-climate', name: '氣候與環境變遷學分學程', kind: '學分學程', need: 18, courses: [], note: '畢業條件三擇一；採計課程以學程公告為準' },
  { id: 'p-rs', name: '遙測相關課程（地科院、理工院、資電院、生醫理工院、遙測學程）', kind: '學分學程', need: 16, courses: [], note: '畢業條件三擇一；採計課程以學程公告為準' }
];

// 示範時段：只為了讓選課助手、衝堂檢查可以操作，正式上線前由管理員依選課系統修改
const STARTS = ['08:00', '10:00', '13:00', '15:00'];
function demoSlots(i, credits) {
  const hours = Math.min(3, Math.max(1, credits));
  const day = (i * 3) % 5 + 1;
  const start = STARTS[(i * 7) % 4];
  const [h] = start.split(':').map(Number);
  return [{ day, start, end: `${String(h + hours).padStart(2, '0')}:00` }];
}

export function buildOfficial(years = [115]) {
  const courses = C.map(([id, name, code, credits, type, category, grade, terms, coreGroup, tags, equivalents], i) =>
    ({ id, name, code, credits, type, category, grade, terms, coreGroup, tags, equivalents, prereq: '', order: i }));
  const offerings = [];
  years.forEach(y => [1, 2].forEach(t => courses.forEach((c, i) => {
    if (!c.terms.includes(t) || c.category === '共同必修') return;
    offerings.push({ id: `${c.id}@${y}-${t}`, courseId: c.id, semester: `${y}-${t}`, teacher: '待公告', room: '', slots: demoSlots(i, c.credits), demo: true });
  })));
  const graduation = Object.fromEntries(Object.keys(VERSIONS).map(y => [y, graduationFor(Number(y))]));
  return { courses, offerings, programs: PROGRAMS.map((p, i) => ({ ...p, order: i })), graduation };
}
