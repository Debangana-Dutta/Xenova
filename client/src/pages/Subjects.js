import { useCallback, useEffect, useState } from 'react';
import { BookOpen, CalendarClock, Check, Clock3, Pencil, Plus, Target, Trash2, X } from 'lucide-react';
import { productivityApi as api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { Card, EmptyState, PageHeader, Skeleton } from '../components/ui';
import ConfirmDialog from '../components/ConfirmDialog';

const blank = { name: '', priority: 'medium', targetHours: 0, examDate: '' };
const NEXT = { not_started: 'in_progress', in_progress: 'completed', completed: 'not_started' };
const LABEL = { not_started: 'Not started', in_progress: 'In progress', completed: 'Completed' };
const PRIORITY = { low: 'Low', medium: 'Medium', high: 'High' };
const daysUntil = (iso) => Math.round((new Date(`${iso}T00:00:00`) - new Date(new Date().toDateString())) / 86400000);

export default function Subjects() {
  const toast = useToast();
  const [subjects, setSubjects] = useState(null);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);

  const load = useCallback(() => api.getSubjects()
    .then((r) => setSubjects(r.data.subjects))
    .catch(() => toast.error('Couldn’t load subjects')), [toast]);
  useEffect(() => { load(); }, [load]);

  const run = async (request) => {
    try { await request; await load(); return true; } catch { toast.error('Couldn’t save that change'); return false; }
  };
  const submit = async (e) => {
    e.preventDefault();
    if (await run(editing ? api.updateSubject(editing, form) : api.createSubject(form))) {
      setForm(blank); setEditing(null);
    }
  };
  const saveTarget = (e, s) => {
    e.preventDefault();
    run(api.updateSubject(s._id, { targetHours: Number(e.target.target.value) }));
  };
  const logStudy = async (e, s) => {
    e.preventDefault();
    const el = e.target;
    const minutes = Number(el.minutes.value);
    // noon on the chosen day, or now when that is earlier
    const end = new Date(Math.min(Date.now(), new Date(`${el.day.value}T12:00:00`).getTime()));
    const ok = await run(api.createFocusSession({ subject: s._id, duration: minutes, sessionType: 'focus', completed: true, manual: true,
      startTime: new Date(end - minutes * 60000).toISOString(), endTime: end.toISOString(), clientId: `manual-${Date.now()}` }));
    if (ok) { el.reset(); toast.success('Study time logged'); }
  };
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const setTopics = (s, topics) => run(api.updateSubject(s._id, { topics }));
  const field = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }), className: 'input' });

  return (
    <div className="space-y-6">
      <PageHeader title="Subjects" description="Track your syllabus, topics and study hours." />

      <Card className="p-5">
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto] lg:items-end">
          <label className="label !mb-0 grid gap-1.5">Subject<input required maxLength={80} placeholder="e.g. Data structures" {...field('name')} /></label>
          <label className="label !mb-0 grid gap-1.5">Priority
            <select {...field('priority')}>{Object.entries(PRIORITY).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </label>
          <label className="label !mb-0 grid gap-1.5">Target hours<input type="number" min="0" {...field('targetHours')} /></label>
          <label className="label !mb-0 grid gap-1.5">Exam date<input type="date" {...field('examDate')} /></label>
          <div className="flex gap-2">
            <button className="btn-primary whitespace-nowrap">{editing ? <><Check size={16} />Save changes</> : <><Plus size={16} />Add subject</>}</button>
            {editing && <button type="button" className="btn-secondary" onClick={() => { setEditing(null); setForm(blank); }}>Cancel</button>}
          </div>
        </form>
      </Card>

      {!subjects && <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>}
      {subjects?.length === 0 && (
        <Card className="p-2"><EmptyState icon={BookOpen} title="No subjects yet" message="Add your first subject above to track its topics and study hours." /></Card>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {subjects?.map((s) => {
          const done = s.topics.filter((t) => t.status === 'completed').length;
          const hours = s.minutes / 60;
          const pctHours = s.targetHours > 0 ? Math.min(100, (s.minutes / (s.targetHours * 60)) * 100) : 0;
          const pctTopics = s.topics.length ? Math.round((done / s.topics.length) * 100) : 0;
          const days = s.examDate ? daysUntil(s.examDate) : null;
          return (
            <Card key={s._id} className="subject-card min-w-0 space-y-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-semibold text-ink">{s.name}</h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                    <span className={`prio prio-${s.priority}`}>{PRIORITY[s.priority] || s.priority} priority</span>
                    {s.examDate && (
                      <span className="inline-flex items-center gap-1 text-mute"><CalendarClock size={13} />
                        Exam {new Date(`${s.examDate}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                        {days !== null && <strong className={`font-semibold ${days < 0 ? 'text-mute' : days <= 7 ? 'text-bad' : 'text-ink'}`}>{days < 0 ? ' · done' : days === 0 ? ' · today' : ` · in ${days} day${days === 1 ? '' : 's'}`}</strong>}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button type="button" className="icon-btn" aria-label={`Edit ${s.name}`} title="Edit" onClick={() => { setEditing(s._id); setForm({ name: s.name, priority: s.priority, targetHours: s.targetHours, examDate: s.examDate || '' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Pencil size={15} /></button>
                  <button type="button" className="icon-btn icon-btn-bad" aria-label={`Delete ${s.name}`} title="Delete" onClick={() => setRemoving(s)}><Trash2 size={15} /></button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <div className="flex items-baseline justify-between text-sm"><span className="text-mute">Study time</span><span className="font-semibold text-ink">{hours.toFixed(1)}{s.targetHours > 0 ? ` / ${s.targetHours} h` : ' h'}</span></div>
                  <div className="meter mt-1.5" role="progressbar" aria-label={`${s.name} study hours`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pctHours)}><span style={{ width: `${s.targetHours > 0 ? pctHours : 0}%` }} /></div>
                </div>
                <div>
                  <div className="flex items-baseline justify-between text-sm"><span className="text-mute">Topics done</span><span className="font-semibold text-ink">{done} / {s.topics.length}</span></div>
                  <div className="meter meter-aqua mt-1.5" role="progressbar" aria-label={`${s.name} topics done`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pctTopics}><span style={{ width: `${pctTopics}%` }} /></div>
                </div>
              </div>

              <div className="grid gap-2">
                <form key={s.targetHours} onSubmit={(e) => saveTarget(e, s)} className="subject-row">
                  <Target size={15} className="shrink-0 text-mute" aria-hidden="true" />
                  <input name="target" type="number" min="0" max="10000" step="0.5" required defaultValue={s.targetHours || ''} placeholder="Target hours" aria-label={`Target hours for ${s.name}`} className="input !py-1.5" />
                  <button className="btn-secondary !px-3 !py-1.5 text-sm">Set target</button>
                </form>
                <form onSubmit={(e) => logStudy(e, s)} className="subject-row">
                  <Clock3 size={15} className="shrink-0 text-mute" aria-hidden="true" />
                  <input name="minutes" type="number" min="1" max="720" required placeholder="Minutes" aria-label={`Minutes studied for ${s.name}`} className="input !w-28 !flex-none !py-1.5" />
                  <input name="day" type="date" required max={today} defaultValue={today} aria-label="Study date" className="input !py-1.5" />
                  <button className="btn-secondary whitespace-nowrap !px-3 !py-1.5 text-sm">Log study</button>
                </form>
              </div>

              <div>
                <h3 className="mb-2 text-sm font-semibold text-ink">Topics</h3>
                {s.topics.length === 0 && <p className="mb-2 text-sm text-mute">No topics yet. Add the chapters or units you need to cover.</p>}
                <ul className="space-y-1.5">
                  {s.topics.map((t) => (
                    <li key={t._id} className="topic-row">
                      <span className={`min-w-0 flex-1 truncate text-sm ${t.status === 'completed' ? 'text-mute line-through decoration-1' : 'text-ink'}`}>{t.title}</span>
                      <button type="button" className={`status status-${t.status}`} title="Change status"
                        aria-label={`${t.title}: ${LABEL[t.status]}. Change status`}
                        onClick={() => setTopics(s, s.topics.map((x) => (x._id === t._id ? { ...x, status: NEXT[x.status] } : x)))}>{LABEL[t.status]}</button>
                      <button type="button" className="icon-btn !h-8 !w-8" aria-label={`Remove ${t.title}`} title="Remove topic"
                        onClick={() => setTopics(s, s.topics.filter((x) => x._id !== t._id))}><X size={14} /></button>
                    </li>
                  ))}
                </ul>
                <form onSubmit={async (e) => {
                  e.preventDefault();
                  const el = e.target;
                  if (await setTopics(s, [...s.topics, { title: el.topic.value }])) el.reset();
                }} className="mt-2 flex gap-2">
                  <input name="topic" required maxLength={120} aria-label="New topic" placeholder="Add a topic" className="input min-w-0 flex-1 !py-1.5" />
                  <button className="btn-secondary !px-3 !py-1.5 text-sm"><Plus size={14} />Add topic</button>
                </form>
              </div>
            </Card>
          );
        })}
      </div>
      <ConfirmDialog open={!!removing} title={`Delete ${removing?.name || 'subject'}?`}
        message="Its topics and target are removed. Study time you already logged stays in your history."
        onCancel={() => setRemoving(null)}
        onConfirm={async () => { const s = removing; setRemoving(null); if (s) await run(api.deleteSubject(s._id)); }} />
    </div>
  );
}
