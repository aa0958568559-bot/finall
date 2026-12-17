// 體育規則：大一體育修兩學期（上 PE1011、下 PE1022）；大四以前再修三門不同的體育興趣選課（PE2／PE3 開頭，0 學分必修）；
// 都修完後才能選 1 學分的體育選修（PE4 開頭，不列入畢業學分）
export const PE1_NEED = 2, PE2_NEED = 3;
export const peKind = c => {
  const code = String(c?.code || '').toUpperCase();
  if (/^PE10/.test(code)) return 'pe1';
  if (/^PE[23]/.test(code)) return 'pe2';
  if (/^PE4/.test(code)) return 'pe4';
  return null;
};
// 同一種運動的 key（不分班別、不分 0／1 學分、不分上下學期）
export const peSport = c => {
  const k = String(c.code || '').toUpperCase().slice(3, 5);
  return k === '32' ? '31' : k;
};
const peName = c => String(c.name).replace(/（[A-Z0-9]班）|（1 學分選修）/g, '');

export function peStatus(p, courseMap) {
  const done = (p.completed || []).map(id => courseMap[id]).filter(c => c && peKind(c));
  const plan = (p.plan || []).filter(id => !(p.completed || []).includes(id)).map(id => courseMap[id]).filter(c => c && peKind(c));
  const terms = list => new Set(list.filter(c => peKind(c) === 'pe1').map(c => String(c.code).slice(4, 6)));
  const sports = list => { const m = new Map(); list.filter(c => peKind(c) !== 'pe1').forEach(c => m.has(peSport(c)) || m.set(peSport(c), c)); return m; };
  const doneSports = sports(done.filter(c => peKind(c) === 'pe2'));
  return {
    pe1Done: Math.min(PE1_NEED, terms(done).size), pe1Terms: terms(done),
    pe1Doing: plan.filter(c => peKind(c) === 'pe1'),
    pe2Done: doneSports.size, pe2List: [...doneSports.values()].map(peName),
    pe2Doing: plan.filter(c => peKind(c) === 'pe2'),
    allSports: sports(done), planPE: plan
  };
}

// 回傳不能加入的原因；可以加入回傳 ''
export function peBlock(c, p, courseMap) {
  const kind = peKind(c);
  if (!kind) return '';
  const st = peStatus(p, courseMap);
  if (kind === 'pe1') {
    if (st.pe1Done >= PE1_NEED) return '兩學期的大一體育都修過了，不用再修';
    if (st.pe1Terms.has(String(c.code).slice(4, 6))) return `${String(c.code).startsWith('PE1011') ? '上' : '下'}學期的大一體育已經修過了`;
    if (st.planPE.some(x => peKind(x) === 'pe1')) return '這學期已經排了一班大一體育';
    return '';
  }
  const same = st.allSports.get(peSport(c));
  if (same) return `你已經修過「${peName(same)}」，同一種運動不能重複修`;
  if (st.planPE.some(x => peKind(x) !== 'pe1' && peSport(x) === peSport(c))) return '這學期已經排了同一種運動的另一班';
  if (kind === 'pe2') {
    if (Number(p.grade) === 1 && st.pe1Done < PE1_NEED) return '大一先修大一體育，二年級起再選體育興趣選課';
    if (st.pe2Done >= PE2_NEED) return '三門體育興趣選課已經修滿了；想再修請選 1 學分的體育選修（PE4 開頭）';
    if (st.planPE.some(x => peKind(x) === 'pe2')) return '這學期已經排了一門體育興趣選課';
    return '';
  }
  if (st.pe1Done < PE1_NEED || st.pe2Done < PE2_NEED) return `1 學分的體育選修要先修完兩學期大一體育和三門興趣選課（目前 ${st.pe1Done}/2、${st.pe2Done}/3）`;
  return '';
}
