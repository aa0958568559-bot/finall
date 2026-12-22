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

// 已修清單裡「同一門課」只留一門（例如 地震學 與 地球物理學I：地震學），回傳 { ids, dropped:[[留下的, 去掉的]] }
export function dedupeEquivalent(ids, courseMap, equivalentCourseIds) {
  const keep = [], dropped = [];
  for (const id of ids) {
    const same = keep.find(k => k === id || equivalentCourseIds(courseMap[id], courseMap).includes(k));
    if (same) { if (same !== id) dropped.push([same, id]); } else keep.push(id);
  }
  return { ids: keep, dropped };
}
// 同名的課（不同課號、上下學期或不同年級的同一支校隊）在勾選清單只列一次；
// taken 裡任何一個課號已勾選，就整組不再列出。回傳的課多一個 _codes（全部課號）
const nameKey = t => String(t || '').toLowerCase().replace(/[\s　（）()［］\[\]・·\-－_]/g, '');
export function uniqByName(list, taken = new Set()) {
  const groups = new Map();
  for (const c of list) { const k = nameKey(c.name); (groups.get(k) || groups.set(k, []).get(k)).push(c); }
  const out = [];
  for (const g of groups.values()) {
    if (g.some(c => taken.has(c.id))) continue;
    out.push({ ...g[0], _codes: g.map(c => c.code).filter(Boolean) });
  }
  return out;
}
