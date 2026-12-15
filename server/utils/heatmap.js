const DAY = 86400000;
const next = (k, n = 1) => new Date(Date.parse(k) + n * DAY).toISOString().slice(0, 10);

function buildHeatmap(sessions, year, timeZone, now = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const all = {};
  for (const s of sessions) {
    const k = fmt.format(new Date(s.endTime));
    const d = (all[k] = all[k] || { minutes: 0, sessions: 0 });
    d.minutes += s.duration;
    d.sessions += 1;
  }
  let longest = 0, run = 0, prev;
  for (const k of Object.keys(all).sort()) {
    run = prev && next(prev) === k ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = k;
  }
  let cursor = fmt.format(now);
  if (!all[cursor]) cursor = next(cursor, -1); // today not studied yet
  let current = 0;
  while (all[cursor]) { current++; cursor = next(cursor, -1); }

  const days = Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith(`${year}-`)));
  const list = Object.values(days);
  return {
    year, days, totalStudyDays: Object.keys(all).length, currentStreak: current, longestStreak: longest,
    totalMinutes: list.reduce((t, d) => t + d.minutes, 0), activeDays: list.length,
    years: [...new Set([...Object.keys(all).map((k) => +k.slice(0, 4)), +fmt.format(now).slice(0, 4)])].sort((a, b) => b - a),
  };
}
module.exports = buildHeatmap;
