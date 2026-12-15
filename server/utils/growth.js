const DAY = 86400000;
const list = (type, values, name) => values.map((n) => ({ id: `${type}-${n}`, type, target: n, name: name(n) }));
const ACHIEVEMENTS = [
  { id: 'days-1', type: 'days', target: 1, name: 'First study session' },
  ...list('days', [3, 7, 10, 14, 30, 60], (n) => `${n} study days`),
  ...list('sessions', [5, 10, 25, 50], (n) => `${n} focus sessions`),
  ...list('hours', [10], (n) => `${n} study hours`),
  ...list('streak', [3, 7], (n) => `${n}-day streak`),
];

// Replays completed focus sessions to find when each threshold was first met.
function evaluate(sessions, timeZone) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone });
  const stats = { days: 0, sessions: 0, hours: 0, streak: 0 };
  const earned = {};
  let previous;
  let run = 0;
  for (const s of [...sessions].sort((a, b) => new Date(a.endTime) - new Date(b.endTime))) {
    const day = fmt.format(new Date(s.endTime));
    if (day !== previous) {
      run = previous && Date.parse(day) - Date.parse(previous) === DAY ? run + 1 : 1;
      previous = day;
      stats.days += 1;
      stats.streak = Math.max(stats.streak, run);
    }
    stats.sessions += 1;
    stats.hours += s.duration / 60;
    for (const a of ACHIEVEMENTS) if (!earned[a.id] && stats[a.type] >= a.target) earned[a.id] = new Date(s.endTime);
  }
  return { stats, earned };
}

const REWARDS = { seed: 'days-1', sprout: 'days-3', flower: 'days-7', rare: 'days-10', grove: 'days-14', fountain: 'days-30', blossom: 'days-60' };
// Mountain checkpoints: a visit, then (for most) a separate "-done" activity.
for (const [id, need] of [['meadow', null], ['forest', 'days-3'], ['camp', 'days-7'], ['bridge', 'days-10'], ['snow', 'days-14'], ['view', 'days-30'], ['summit', 'days-60']]) {
  REWARDS[`m-${id}`] = need;
  REWARDS[`m-${id}-done`] = need;
}
module.exports = { ACHIEVEMENTS, REWARDS, evaluate };
