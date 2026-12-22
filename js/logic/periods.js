// 每週上課節數（中央一節 50 分鐘＋下課 10 分鐘，例如 13:00–15:50 是 3 節）
import { toMin } from './schedule.js';
export const weeklyPeriods = slots => (slots || []).reduce((n, s) => n + Math.max(1, Math.round((toMin(s.end) - toMin(s.start) + 10) / 60)), 0);
