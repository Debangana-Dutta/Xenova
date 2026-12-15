// When the server saw this timer reach its full length, or null if it has not.
function completedAt(run, now = Date.now()) {
  if (!run) return null;
  const need = run.minutes * 60000 - 3000; // allow for network delay
  const since = run.runningSince ? new Date(run.runningSince).getTime() : null;
  if (run.activeMs >= need) return new Date(run.updatedAt).getTime();
  if (since === null || run.activeMs + (now - since) < need) return null;
  return since + (need - run.activeMs) + 3000;
}

// Applies a start, pause or resume event using the server clock.
function apply(run, action, now = Date.now()) {
  const since = run.runningSince ? new Date(run.runningSince).getTime() : null;
  if (action === 'pause' && since !== null) return { activeMs: run.activeMs + now - since, runningSince: null };
  if (action === 'resume' && since === null) return { activeMs: run.activeMs, runningSince: new Date(now) };
  return null;
}

module.exports = { completedAt, apply };
