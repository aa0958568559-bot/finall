// 邏輯層：匯出 .ics 給手機行事曆（Google 日曆、iPhone 行事曆皆可匯入）
import { toMin } from './schedule.js';

const pad = n => String(n).padStart(2, '0');
const local = (d, t) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${t.replace(':', '')}00`;
const esc = s => String(s).replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');

// classes: [{name, teacher, slots}]；events: [{id, label, date, time, remind}]
export function buildIcs(classes, events, { weeks = 18, today = new Date() } = {}) {
  const now = new Date();
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NCU Dike//Shun Qi Lai//ZH', 'CALSCALE:GREGORIAN',
    'X-WR-CALNAME:中央地科順起來', 'X-WR-TIMEZONE:Asia/Taipei'];
  const base = new Date(today); base.setHours(0, 0, 0, 0);
  classes.forEach((c, ci) => c.slots.forEach((s, si) => {
    const first = new Date(base);
    first.setDate(base.getDate() + ((s.day - (base.getDay() || 7) + 7) % 7));
    lines.push('BEGIN:VEVENT', `UID:class-${ci}-${si}-${stamp}@dike`, `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Asia/Taipei:${local(first, s.start)}`, `DTEND;TZID=Asia/Taipei:${local(first, s.end)}`,
      `RRULE:FREQ=WEEKLY;COUNT=${weeks}`, `SUMMARY:${esc(c.name)}`, `DESCRIPTION:${esc(c.teacher || '')}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:準備上課', 'TRIGGER:-PT15M', 'END:VALARM', 'END:VEVENT');
  }));
  events.forEach(e => {
    const [Y, M, D] = e.date.split('-').map(Number);
    const day = new Date(Y, M - 1, D);
    const start = e.time || '09:00';
    const endDate = new Date(day);
    endDate.setMinutes(toMin(start) + 60);
    const endTime = `${pad(endDate.getHours())}:${pad(endDate.getMinutes())}`;
    lines.push('BEGIN:VEVENT', `UID:event-${e.id}@dike`, `DTSTAMP:${stamp}`,
      `DTSTART;TZID=Asia/Taipei:${local(day, start)}`,
      `DTEND;TZID=Asia/Taipei:${local(endDate, endTime)}`,
      `SUMMARY:${esc(e.label)}`);
    if (e.repeatUntil) lines.push(`RRULE:FREQ=WEEKLY;UNTIL=${e.repeatUntil.replace(/-/g, '')}T155959Z`);
    if (e.remind) lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:明天要注意', 'TRIGGER:-P1D', 'END:VALARM');
    lines.push('END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
