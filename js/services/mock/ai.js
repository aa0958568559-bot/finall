// 模擬 AI 服務：用固定規則模擬 Gemini 的回覆
// 12/11 換成 Firebase AI Logic（Gemini），對外的函式與回傳格式不變。
import { conflictsFor, equivalentCourseIds, offeringOf, overlap, toMin } from '../../logic/schedule.js';

const wait = (ms = 700) => new Promise(r => setTimeout(r, ms));

// ---------- 上傳考古題：判斷課程、學年度、教授、考試類型 ----------
export async function classifyUpload(fileName, catalog) {
  await wait(500);
  const name = fileName.replace(/\.[^.]+$/, '');
  const course = [...catalog.courses].sort((a, b) => b.name.length - a.name.length)
    .find(c => name.includes(c.name) || name.toLowerCase().includes(c.id));
  const yearMatch = name.match(/(1[01]\d)/);
  const year = yearMatch ? Number(yearMatch[1]) : null;
  const examType = /期中|mid/i.test(name) ? '期中考' : /期末|final/i.test(name) ? '期末考' : /小考|quiz/i.test(name) ? '小考' : null;
  let teacher = null;
  if (course && year) {
    const off = catalog.offerings.find(o => o.courseId === course.id && o.semester.startsWith(String(year)));
    teacher = off ? off.teacher : null;
  }
  const found = [course, year, examType, teacher].filter(Boolean).length;
  return { courseId: course ? course.id : '', year: year || '', teacher: teacher || '', examType: examType || '', confidence: found / 4 };
}

// ---------- AI 選課：從對話內容調整條件 ----------
export async function interpret(text, prefs, catalog) {
  await wait(400);
  const p = { ...prefs, must: [...prefs.must], never: [...prefs.never], avoidDays: [...(prefs.avoidDays || [])] };
  const notes = [];
  if (/早八|早上|太早/.test(text)) { p.avoidEarly = true; notes.push('避開早上 9 點前開始的課'); }
  if (/輕鬆|少一點|不要太重/.test(text)) { p.load = '輕鬆'; notes.push('負擔改為輕鬆'); }
  if (/衝刺|多修|多一點/.test(text)) { p.load = '衝刺'; notes.push('負擔改為衝刺'); }
  ['一', '二', '三', '四', '五'].forEach((d, i) => {
    if (new RegExp(`(不要|避開|空出)週${d}`).test(text)) { if (!p.avoidDays.includes(i + 1)) p.avoidDays.push(i + 1); notes.push(`空出週${d}`); }
  });
  catalog.courses.forEach(c => {
    if (!text.includes(c.name)) return;
    if (new RegExp(`(不要|換掉|拿掉|不修)[^，。]*${c.name}`).test(text)) {
      p.must = p.must.filter(x => x !== c.id);
      if (!p.never.includes(c.id)) p.never.push(c.id);
      notes.push(`不排 ${c.name}`);
    } else if (new RegExp(`(要|加|想修)[^，。]*${c.name}`).test(text)) {
      p.never = p.never.filter(x => x !== c.id);
      if (!p.must.includes(c.id)) p.must.push(c.id);
      notes.push(`一定排入 ${c.name}`);
    }
  });
  return { prefs: p, reply: notes.length ? `好的，我已經${notes.join('、')}，重新幫你排了組合。` : '我沒有完全理解，可以試試「不要早八」「輕鬆一點」「換掉某門課」「空出週五」這類說法。', understood: notes.length > 0 };
}

// ---------- AI 選課：產生 2～3 套組合 ----------
const LOAD_RANGE = { 輕鬆: [12, 15], 適中: [16, 19], 衝刺: [20, 24] };

const gradeNo = g => ({ 大一: 1, 大二: 2, 大三: 3, 大四: 4 }[g] || 0);
export async function suggestPlans({ semester, catalog, profile, prefs, ratings }) {
  await wait();
  const courseMap = Object.fromEntries(catalog.courses.map(c => [c.id, c]));
  const offerings = catalog.offerings.filter(o => o.semester === semester);
  const completed = new Set(profile.completed || []);
  const targets = new Set(profile.programs || []);
  const interests = new Set(profile.interests || []);
  const unavailable = profile.unavailable || [];
  const avoidDays = prefs.avoidDays || [];
  const [minC, maxC] = LOAD_RANGE[prefs.load] || LOAD_RANGE['適中'];
  const okSlot = o => !o.slots.some(s => avoidDays.includes(s.day) || (prefs.avoidEarly && toMin(s.start) < 540));

  // 一定要修的課先檢查
  const must = prefs.must.filter(id => !completed.has(id) && !equivalentCourseIds(courseMap[id], courseMap).some(other => completed.has(other)));
  const notOffered = must.filter(id => !offeringOf(offerings, id));
  if (notOffered.length) return { error: `${notOffered.map(id => courseMap[id]?.name).join('、')} 本學期沒有開課。` };
  for (let i = 0; i < must.length; i++) {
    const duplicate = must.slice(i + 1).find(id => equivalentCourseIds(courseMap[must[i]], courseMap).includes(id));
    if (duplicate) return { error: `「一定要修」的 ${courseMap[must[i]].name} 和 ${courseMap[duplicate].name} 可互相抵用，請保留其中一門。` };
  }
  for (let i = 0; i < must.length; i++) for (let j = i + 1; j < must.length; j++) {
    if (conflictsFor(must[i], [must[j]], offerings).courses.length)
      return { error: `「一定要修」的 ${courseMap[must[i]].name} 和 ${courseMap[must[j]].name} 衝堂，請先拿掉其中一門。` };
  }
  const mustBlocked = must.filter(id => conflictsFor(id, [], offerings, unavailable).blocked.length || !okSlot(offeringOf(offerings, id)));
  if (mustBlocked.length) return { error: `「一定要修」的 ${mustBlocked.map(id => courseMap[id].name).join('、')} 撞到你不能上課的時段。` };

  const candidates = offerings.map(o => courseMap[o.courseId]).filter(c => c &&
    !c.creditsUnknown && !/^GP[5-9]/i.test(c.code || '') && !/^PE/i.test(c.code || '') &&   // 研究所課程與學分待確認的課不主動推薦
    !(c.type === 'required' && gradeNo(c.grade) > Number(profile.grade || 4)) &&   // 高年級的必修先不排
    !completed.has(c.id) && !prefs.never.includes(c.id) && !must.includes(c.id) &&
    !equivalentCourseIds(c, courseMap).some(e => completed.has(e) || must.includes(e)) &&
    !conflictsFor(c.id, [], offerings, unavailable).blocked.length && okSlot(offeringOf(offerings, c.id)));

  const progCount = id => catalog.programs.filter(p => p.courses.includes(id)).length;
  const targetCount = id => catalog.programs.filter(p => targets.has(p.id) && p.courses.includes(id)).length;
  const diff = id => (ratings[id] ? ratings[id].difficulty : 3);
  const load = id => (ratings[id] ? ratings[id].load : 3);
  const tagHit = id => (courseMap[id].tags || []).filter(t => interests.has(t)).length;
  const req = id => (courseMap[id].type === 'required' ? 1 : 0);

  const strategies = [
    { title: '學程衝刺', score: id => targetCount(id) * 4 + progCount(id) + req(id) * 3, why: '優先排能累積你目標學程學分的課' },
    { title: '平衡穩健', score: id => (6 - diff(id)) * 2 + (6 - load(id)) + targetCount(id) * 1.5 + req(id) * 3, why: '挑學長姐評價較好上手、作業負擔較輕的課' },
    { title: '興趣探索', score: id => tagHit(id) * 4 + targetCount(id) * 1.5 + req(id) * 2, why: '依你勾選的興趣領域挑課' }
  ];

  const greedy = (st, exclude) => {
    const chosen = [...must];
    let credits = must.reduce((s, id) => s + courseMap[id].credits, 0);
    [...candidates].filter(c => !exclude.includes(c.id)).sort((a, b) => st.score(b.id) - st.score(a.id)).forEach(c => {
      if (credits + c.credits > maxC) return;
      if (conflictsFor(c.id, chosen, offerings).courses.length) return;
      if (equivalentCourseIds(c, courseMap).some(e => chosen.includes(e))) return;
      chosen.push(c.id);
      credits += c.credits;
    });
    return { chosen, credits };
  };

  const plans = [];
  const seen = new Set();
  strategies.forEach(st => {
    // 與前面的組合重複時，依序排除一門非必修的課再試，讓每套組合都不一樣
    let { chosen, credits } = greedy(st, []);
    let key = [...chosen].sort().join(',');
    const swaps = chosen.filter(id => !must.includes(id)).reverse();
    for (let i = 0; seen.has(key) && i < swaps.length; i++) {
      ({ chosen, credits } = greedy(st, [swaps[i]]));
      key = [...chosen].sort().join(',');
    }
    if (!chosen.length || seen.has(key)) return;
    seen.add(key);
    const progs = catalog.programs.filter(p => p.courses.some(id => chosen.includes(id)));
    const avgDiff = chosen.reduce((s, id) => s + diff(id) * courseMap[id].credits, 0) / Math.max(1, credits);
    plans.push({
      title: st.title, courses: chosen, credits,
      programs: progs.map(p => p.id),
      level: credits >= 20 || avgDiff >= 4 ? '偏重' : credits <= 15 && avgDiff < 3.5 ? '輕鬆' : '適中',
      reason: `${st.why}。${credits < minC ? `符合條件的課不多，目前只排到 ${credits} 學分。` : ''}`,
      clashFree: true
    });
  });
  // 顯示前再檢查一次衝堂與不能上課時段，不合格的不顯示
  const valid = plans.filter(p => p.courses.every(id => !conflictsFor(id, p.courses, offerings, unavailable).courses.length &&
    !conflictsFor(id, [], offerings, unavailable).blocked.length));
  if (!valid.length) return { error: '目前條件下排不出組合，可以放寬「一定不修」或不能上課的時段。' };
  return { plans: valid.slice(0, 3) };
}

// ---------- 臨時抱佛腳 ----------
export async function cramKit(courseName, exams, notes, options = {}) {
  await wait(900);
  // 模擬：依考古題與重點的數量產生通用內容（正式版由 Gemini 讀取考卷圖片後產生）
  const examType = options.examType || '期中考';
  const matched = exams.filter(e => e.examType === examType);
  const byType = matched.length
    ? [{ topic: `${examType}歷年常見題型`, count: matched.length, total: matched.length, examIds: matched.slice(0, 6).map(e => e.id) }]
    : [{ topic: `依課程重點準備${examType}`, count: 0, total: 0 }];
  const noteLines = notes.flatMap(n => n.text.split(/[。！？]/).filter(Boolean)).slice(0, 6);
  const latestHint = [...(options.messages || [])].reverse().find(m => m.role === 'user')?.text || '';
  if (latestHint) byType.unshift({ topic: `依你補充的線索：${latestHint.slice(0, 70)}`, count: 0, total: 0 });
  const reply = latestHint ? `收到你提供的今年考試線索。我會優先依照「${examType}」和這些補充來安排複習；線索會標示為你提供的資訊，不會算成歷年統計。` : `已依照「${examType}」整理考古題。你可以再告訴我今年老師的範圍或題型變化。`;
  return {
    basedOn: matched.length,
    historyCount: exams.length,
    examType,
    reply,
    must: byType,
    cards: latestHint ? [[`${courseName}・${examType}今年線索`, latestHint], ...noteLines.map((l, i) => [`${courseName} 重點 ${i + 1}`, l])] : noteLines.length ? noteLines.map((l, i) => [`${courseName} 重點 ${i + 1}`, l]) : [[`${courseName} 怎麼準備？`, '目前資料還不夠，等更多學長姐上傳考古題與重點後會自動更新。']],
    quiz: [],
    generic: true
  };
}

export { overlap };
