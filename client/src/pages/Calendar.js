import { useCallback, useEffect, useState } from 'react';
import { productivityApi as api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageHeader } from '../components/ui';

const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const input = 'input py-2';
const button = 'btn-secondary py-2';

export default function Calendar() {
  const toast = useToast();
  const today = key(new Date());
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(today);
  const [blocks, setBlocks] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [studied, setStudied] = useState({});
  const blank = { title: '', subject: '', time: '18:00', minutes: 60, date: selected };
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const year = month.getFullYear();

  const load = useCallback(async () => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const [b, s, h] = await Promise.all([api.getBlocks(), api.getSubjects(), api.getHeatmap({ year, tz })]);
      setBlocks(b.data.blocks); setSubjects(s.data.subjects); setStudied(h.data.days);
    } catch { toast.error('Couldn’t load your calendar'); }
  }, [year, toast]);
  useEffect(() => { load(); }, [load]);

  const select = (d) => { setSelected(d); setEditing(null); setForm({ ...blank, date: d }); };
  const run = async (request) => {
    try { await request; await load(); return true; } catch { toast.error('Couldn’t save that change'); return false; }
  };
  const submit = async (e) => {
    e.preventDefault();
    if (await run(editing ? api.updateBlock(editing, form) : api.createBlock(form))) select(form.date);
  };
  const field = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }), className: input });
  const name = (id) => subjects.find((s) => s._id === id)?.name;
  const status = (b) => (b.done ? 'Done' : b.date < today ? 'Missed' : 'Planned');

  const days = new Date(year, month.getMonth() + 1, 0).getDate();
  const cells = [
    ...Array(month.getDay()).fill(null),
    ...Array.from({ length: days }, (_, i) => key(new Date(year, month.getMonth(), i + 1))),
  ];
  const move = (n) => setMonth(new Date(year, month.getMonth() + n, 1));

  return (
    <div className="space-y-6 text-ink">
      <PageHeader title="Calendar" description="Plan study blocks and see what you studied." />
      <section className="glass p-4 sm:p-5">
      <div className="mb-4 flex items-center gap-3">
        <button type="button" className={button} onClick={() => move(-1)}>Previous</button>
        <h2 className="flex-1 text-center font-display text-xl font-semibold">{month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</h2>
        <button type="button" className={button} onClick={() => move(1)}>Next</button>
      </div>
      <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <span key={d} className="text-mute">{d}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={`x${i}`} />;
          const list = blocks.filter((b) => b.date === d);
          const exam = subjects.some((s) => s.examDate === d);
          return (
            <button key={d} type="button" onClick={() => select(d)} aria-pressed={d === selected}
              className={`cal-day ${d === selected ? 'is-selected' : ''} ${d === today ? 'is-today' : ''}`}>
              <span className="cal-num">{+d.slice(8)}</span>
              {exam && <span className="cal-tag cal-exam">Exam</span>}
              {list.length > 0 && <span className="cal-tag">{list.length} plan{list.length > 1 ? 's' : ''}</span>}
              {studied[d] && <span className="cal-studied">{studied[d].minutes}m studied</span>}
            </button>
          );
        })}
      </div>
      </section>

      <section className="glass space-y-3 p-5">
        <h2 className="font-display text-lg font-semibold">{new Date(`${selected}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
        {subjects.filter((s) => s.examDate === selected).map((s) => <p key={s._id}>Exam: {s.name}</p>)}
        {studied[selected] && <p>Studied {studied[selected].minutes} min in {studied[selected].sessions} focus session(s).</p>}
        {blocks.filter((b) => b.date === selected).map((b) => (
          <div key={b._id} className={`flex flex-wrap items-center gap-2 rounded-xl border border-line/10 bg-line/[0.03] p-3 ${b.done ? 'opacity-80' : ''}`}>
            <span className="flex-1">{b.time} {b.title}{name(b.subject) && `, ${name(b.subject)}`} ({b.minutes} min). {status(b)}</span>
            <button type="button" className={button} onClick={() => run(api.updateBlock(b._id, { done: !b.done }))}>{b.done ? 'Mark not done' : 'Mark done'}</button>
            <button type="button" className={button} onClick={() => { setEditing(b._id); setForm({ title: b.title, subject: b.subject || '', time: b.time, minutes: b.minutes, date: b.date }); }}>Edit or reschedule</button>
            <button type="button" className={button} onClick={() => window.confirm('Delete this study block?') && run(api.deleteBlock(b._id))}>Delete</button>
          </div>
        ))}
        <form onSubmit={submit} className="flex flex-wrap items-end gap-3 text-sm">
          <label className="grid gap-1 text-xs text-mute">Title<input required maxLength={120} {...field('title')} /></label>
          <label className="grid gap-1 text-xs text-mute">Subject
            <select {...field('subject')}>
              <option value="" className="text-black">No subject</option>
              {subjects.map((s) => <option key={s._id} value={s._id} className="text-black">{s.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-xs text-mute">Date<input type="date" required {...field('date')} /></label>
          <label className="grid gap-1 text-xs text-mute">Time<input type="time" required {...field('time')} /></label>
          <label className="grid gap-1 text-xs text-mute">Minutes<input type="number" min="5" max="720" required {...field('minutes')} /></label>
          <button className="btn-primary py-2">{editing ? 'Save changes' : 'Add study block'}</button>
          {editing && <button type="button" className={button} onClick={() => select(selected)}>Cancel</button>}
        </form>
      </section>
    </div>
  );
}
