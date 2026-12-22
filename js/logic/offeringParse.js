// 管理後台「貼上開課資料」：把從學校課程查詢系統、Excel 複製下來的表格文字，轉成開課時段
// 每行一門課，欄位用 Tab（從網頁表格或 Excel 複製時就是 Tab）、兩個以上空白或逗號分開都可以。
// 認得的欄位：課號（GP3026）、課名、學分、必／選、上課時間、老師、教室；順序不拘。
// 上課時間可以寫成「1:56 3:5」「一56 三5」「週一5,6 週三5」「二34Z」等（節次 1–9、Z 中午、A–C 晚上）。
const PERIOD = { 1: '08:00', 2: '09:00', 3: '10:00', 4: '11:00', Z: '12:00', 5: '13:00', 6: '14:00', 7: '15:00', 8: '16:00', 9: '17:00', A: '18:00', B: '19:00', C: '20:00' };
const ORDER = '1234Z56789ABC';
const DAYN = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 7, 天: 7 };
const CODE = /^[A-Z]{2,3}\d{3,4}[A-Z]?$/;
const ROOM = /^[A-Z]{1,2}\d?-?[A-Z]?\d{2,4}[A-Z]?$|^[A-Z]\d?-\S+$/;

function toSlot(day, ps) {
  let list = [...ps.toUpperCase().replace(/[,，、\s]/g, '')];
  // 「5-7」這種範圍
  const expanded = [];
  for (let i = 0; i < list.length; i++) {
    if ((list[i] === '-' || list[i] === '–' || list[i] === '~') && expanded.length && list[i + 1]) {
      const a = ORDER.indexOf(expanded[expanded.length - 1]), b = ORDER.indexOf(list[i + 1]);
      for (let k = a + 1; k <= b; k++) expanded.push(ORDER[k]);
      i++;
    } else if (PERIOD[list[i]]) expanded.push(list[i]);
  }
  const sorted = [...new Set(expanded)].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  if (!sorted.length) return [];
  // 不連續的節次拆成兩段（例如 5 和 7）
  const groups = [[sorted[0]]];
  for (const p of sorted.slice(1)) {
    const g = groups[groups.length - 1];
    if (ORDER.indexOf(p) === ORDER.indexOf(g[g.length - 1]) + 1) g.push(p); else groups.push([p]);
  }
  return groups.map(g => {
    const [h] = PERIOD[g[g.length - 1]].split(':').map(Number);
    return { day, start: PERIOD[g[0]], end: `${String(h).padStart(2, '0')}:50` };
  });
}

export function parseTime(text) {
  const slots = [];
  let day = 0, buf = '';
  const flush = () => { if (day && buf) slots.push(...toSlot(day, buf)); buf = ''; };
  for (const tok of String(text || '').trim().split(/[\s、;；]+/).filter(Boolean)) {
    const m = tok.match(/^(?:週|星期)?([一二三四五六日天])[:：]?(.*)$/) || tok.match(/^([1-7])[:：](.*)$/);
    if (m) { flush(); day = DAYN[m[1]] || Number(m[1]); buf = m[2]; }
    else buf += tok;   // 「週一 5,6」這種把節次分開寫的
  }
  flush();
  return slots;
}
const looksTime = s => /^(?:(?:週|星期)?[一二三四五六日天][1-9ZABC,，、\-\s]+|[1-7]\s*[:：]\s*[1-9ZABC]+)(\s+.*)?$/i.test(s.trim());

export function parseOfferingLines(text) {
  const rows = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    let cells = line.includes('\t') ? line.split('\t') : /\s{2,}/.test(line) ? line.split(/\s{2,}/) : line.split(/[,，](?![^（(]*[)）])/);
    cells = cells.map(c => c.trim()).filter(Boolean);
    const row = { raw: line, code: '', name: '', credits: null, kind: '', slots: [], teacher: '', room: '', error: '' };
    const rest = [];
    for (const c of cells) {
      const up = c.toUpperCase().replace(/\s/g, '');
      if (!row.code && CODE.test(up)) row.code = up;
      else if (row.credits === null && /^\d(\.\d)?$/.test(c)) row.credits = Number(c);
      else if (!row.kind && /^(必|選|必修|選修|通|通識)$/.test(c)) row.kind = c[0];
      else if (!row.slots.length && looksTime(c)) row.slots = parseTime(c);
      else if (!row.room && ROOM.test(up)) row.room = c;
      else rest.push(c);
    }
    // 剩下的：第一個是課名，第二個是老師（課名通常在老師前面）
    const words = rest.filter(c => !/^\d+$/.test(c));
    row.name = words[0] || '';
    row.teacher = words[1] || '';
    if (!row.code && !row.name) row.error = '看不出課號或課名';
    else if (!row.slots.length) row.error = '看不出上課時間';
    rows.push(row);
  }
  return rows;
}
