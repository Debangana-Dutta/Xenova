import { useEffect, useState } from 'react';
import { productivityApi } from '../services/api';
import { Card } from './ui';

const level = (m) => (!m ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4);
// Cell colours live in index.css (.hm-0 … .hm-4) so light and dark themes each
// get a ramp with enough contrast against their own glass background.
const LEVEL_NAMES = ['No study', 'Under 30 min', '30–59 min', '1–2 h', '2 h or more'];
const hours = (m) => `${(m / 60).toFixed(1)} h`;

export default function StudyHeatmap() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [picked, setPicked] = useState(null);

  useEffect(() => {
    let live = true;
    setData(null); setError(false); setPicked(null);
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    productivityApi.getHeatmap({ year, tz })
      .then((r) => live && setData(r.data))
      .catch(() => live && setError(true));
    return () => { live = false; };
  }, [year]);

  const first = new Date(Date.UTC(year, 0, 1));
  const length = (Date.UTC(year + 1, 0, 1) - first) / 86400000;
  const keys = Array.from({ length }, (_, i) => new Date(+first + i * 86400000).toISOString().slice(0, 10));
  const describe = (k) => {
    const d = data.days[k];
    return d ? `${k}: ${d.minutes} min in ${d.sessions} session(s)` : `${k}: no study logged`;
  };

  return (
    <Card className="p-5" as="section" aria-label="Study activity" data-heatmap>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-ink">Study activity</h2>
        <select aria-label="Year" value={year} onChange={(e) => setYear(+e.target.value)} className="input w-auto py-1.5 pl-3 pr-8 text-sm">
          {(data?.years || [year]).map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-bad">Couldn’t load study activity. Reload the page to try again.</p>}
      {!error && !data && <p className="mt-2 text-sm text-mute">Loading…</p>}
      {data && (
        <>
          <p className="mb-3 mt-1 text-xs text-mute">
            {hours(data.totalMinutes)} over {data.activeDays} active days. Current streak: {data.currentStreak}. Longest: {data.longestStreak}.
          </p>
          <div className="overflow-x-auto pb-1">
            <div className="hm-grid">
              {Array.from({ length: first.getUTCDay() }, (_, i) => <span key={i} />)}
              {keys.map((k) => (
                <button key={k} type="button" title={describe(k)} aria-label={describe(k)} aria-pressed={picked === k}
                  onClick={() => setPicked(k)} className={`hm-cell hm-${level(data.days[k]?.minutes)}`} />
              ))}
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
            <p className="text-xs text-mute" aria-live="polite">{picked ? describe(picked) : 'Select a day for details.'}</p>
            <div className="flex items-center gap-1 text-[11px] text-mute" aria-label="Colour scale from no study to 2 hours or more">
              <span className="mr-1">Less</span>
              {LEVEL_NAMES.map((n, i) => <span key={n} title={n} className={`hm-cell hm-${i}`} />)}
              <span className="ml-1">More</span>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}
