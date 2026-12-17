// 課程分類用的共用小工具：類別、年級（篩選欄位與收合分組都用這裡）
export const kindOf = c => /^PE/i.test(c?.code || '') ? 'pe'
  : /^MN/i.test(c?.code || '') ? 'mn'
  : (c?.type === 'required' || c?.category === '共同必修') ? 'req'
  : c?.type === 'general' ? 'gen' : 'ele';
export const KINDS = [['req', '必修'], ['ele', '選修'], ['gen', '通識'], ['pe', '體育'], ['mn', '全民國防']];
export const KIND_LABEL = Object.fromEntries(KINDS);
const G = { 大一: '1', 大二: '2', 大三: '3', 大四: '4' };
export const gradeKeyOf = c => G[c?.grade] || 'x';
export const GRADES = [['1', '大一'], ['2', '大二'], ['3', '大三'], ['4', '大四'], ['x', '不限・研究所']];
export const DAYS_OPT = [['1', '週一'], ['2', '週二'], ['3', '週三'], ['4', '週四'], ['5', '週五'], ['6', '週六']];
// 給 data-f 用的標籤字串
export const fTags = (c, extra = []) => [`k:${kindOf(c)}`, `g:${gradeKeyOf(c)}`, ...extra].join(' ');
