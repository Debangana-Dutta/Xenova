import { Link } from 'react-router-dom';
import { STOPS, locationName } from '../worlds/MountainWorld';
import { useGrowth, ITEMS, Portrait } from '../pages/Growth';
import { DESIGNS, characterOrDefault } from '../characters/designs';
import { useStudyRoom } from '../study/StudyRoom';

// Dashboard summary of the Growth World, with the user's live companion.
export default function Garden() {
  const { data, error } = useGrowth();
  const { prefs } = useStudyRoom();
  if (!data) return <p className="text-mute">{error ? 'Couldn’t load your world.' : 'Loading…'}</p>;
  const unlocked = ITEMS.filter((i) => data.earned[data.rewards[i.id]]);
  const next = ITEMS.find((i) => !data.earned[data.rewards[i.id]]);
  const mountain = data.world === 'mountain';
  const locked = STOPS.find((s) => s.need && !data.earned[s.need]);
  const visited = STOPS.filter((s) => data.discovered[s.id]).length;
  const id = characterOrDefault(data.character);
  return (
    <div className="glass flex items-center gap-5 p-5 text-ink">
      <Portrait id={id} size={150} still={!prefs.animate} interactive />
      <div className="text-sm">
        <h2 className="font-display text-lg font-semibold">My Growth World</h2>
        <p className="text-mute">{DESIGNS[id].name} is in the {mountain ? `Mountain Journey, at the ${locationName(data.position).toLowerCase()}` : 'Bloom Garden'}.</p>
        <p className="mt-1">{mountain ? `${visited} of ${STOPS.length} checkpoints visited.` : `${unlocked.length} of ${ITEMS.length} plants unlocked.`}</p>
        {mountain ? locked && <p className="text-mute">Next: {locked.name} at {locked.need.split('-')[1]} study days.</p>
          : next && <p className="text-mute">Next: {next.name}.</p>}
        <Link to="/growth" className="btn-primary mt-3">Enter world</Link>
      </div>
    </div>
  );
}
