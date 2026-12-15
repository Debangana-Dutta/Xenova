import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Plus,
  FileText,
  Pencil,
  Trash2,
  Upload,
  Loader2,
  CalendarDays,
  CalendarClock,
  Wrench,
  Terminal,
  Award,
  Dumbbell,
  HeartHandshake,
  Medal,
  Shapes,
  Flame,
  X,
  ExternalLink,
  SearchX,
} from 'lucide-react';
import { productivityApi, getFileUrl } from '../services/api';
import { useToast } from '../context/ToastContext';
import { ACTIVITY_TYPES, ACTIVITY_STATUSES } from '../utils/constants';
import { formatDate } from '../utils/currency';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import Select from '../components/Select';
import { Card, EmptyState, FieldError, IconTile, PageHeader, Skeleton } from '../components/ui';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ['pdf', 'png', 'jpg', 'jpeg', 'webp'];

const TYPE_ICONS = {
  Workshop: Wrench,
  Hackathon: Terminal,
  Certification: Award,
  Sports: Dumbbell,
  Volunteering: HeartHandshake,
  Competition: Medal,
  Other: Shapes,
};

const STATUS_STYLES = {
  planned: 'border-warn/30 bg-warn/10 text-warn',
  ongoing: 'border-aqua/30 bg-aqua/10 text-aqua',
  completed: 'border-brand/30 bg-brand/10 text-accent',
};

const STATUS_LABELS = Object.fromEntries(ACTIVITY_STATUSES.map((s) => [s.value, s.label]));
const TYPE_OPTIONS = ACTIVITY_TYPES.map((t) => ({ value: t, label: t }));
const TYPE_FILTER_OPTIONS = [{ value: '', label: 'All types' }, ...TYPE_OPTIONS];
const STATUS_FILTERS = [{ value: '', label: 'All' }, ...ACTIVITY_STATUSES];

const todayString = () => new Date().toISOString().slice(0, 10);

const emptyForm = () => ({
  title: '',
  description: '',
  activityType: 'Workshop',
  date: todayString(),
  status: 'planned',
  notes: '',
});

const isImage = (path) => /\.(png|jpe?g|webp)$/i.test(path || '');

const StatusBadge = ({ status }) => (
  <span className={`badge border ${STATUS_STYLES[status] || STATUS_STYLES.planned}`}>
    {STATUS_LABELS[status] || status}
  </span>
);

// Thumbnail for an attached certificate: the image itself, or a PDF tile.
const CertificatePreview = ({ path, large = false }) => {
  const url = getFileUrl(path);
  if (!url) return null;
  if (isImage(path)) {
    return (
      <img
        src={url}
        alt="Certificate preview"
        loading="lazy"
        className={`w-full rounded-xl border border-line/10 bg-line/5 object-cover ${large ? 'max-h-80 object-contain' : 'h-28'}`}
      />
    );
  }
  return (
    <div className={`flex w-full items-center gap-3 rounded-xl border border-line/10 bg-line/5 px-4 ${large ? 'py-5' : 'h-16'}`}>
      <IconTile icon={FileText} tone="bad" />
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-ink">Certificate (PDF)</p>
        <p className="text-xs text-mute">Opens in a new tab</p>
      </div>
    </div>
  );
};

const Activities = () => {
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [activities, setActivities] = useState([]);
  const [streak, setStreak] = useState(null);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [fileError, setFileError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [detail, setDetail] = useState(null);
  const lastDetail = useRef(null);
  if (detail) lastDetail.current = detail;
  const shownDetail = detail || lastDetail.current;
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    try {
      const [actRes, sumRes] = await Promise.allSettled([
        productivityApi.getActivities(),
        productivityApi.getSummary(),
      ]);
      if (actRes.status === 'rejected') throw actRes.reason;
      setActivities(actRes.value.data.activities);
      if (sumRes.status === 'fulfilled') setStreak(sumRes.value.data.currentStreak);
    } catch (error) {
      toast.error('Could not load your activities');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  // Revoke object URLs created for image previews.
  useEffect(() => {
    if (!file || !file.type.startsWith('image/')) {
      setFilePreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setFilePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const resetFile = () => {
    setFile(null);
    setFileError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openAddModal = useCallback(() => {
    setEditing(null);
    setForm(emptyForm());
    setErrors({});
    setFile(null);
    setFileError('');
    setModalOpen(true);
  }, []);

  // The dashboard's "Add activity" button links here with { openAdd: true }.
  useEffect(() => {
    if (location.state?.openAdd) {
      openAddModal();
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, navigate, openAddModal]);

  const openEditModal = (activity) => {
    setDetail(null);
    setEditing(activity);
    setForm({
      title: activity.title,
      description: activity.description || '',
      activityType: activity.activityType,
      date: new Date(activity.date).toISOString().slice(0, 10),
      status: activity.status,
      notes: activity.notes || '',
    });
    setErrors({});
    setFile(null);
    setFileError('');
    setModalOpen(true);
  };

  const closeModal = useCallback(() => setModalOpen(false), []);

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };
  const handleChange = (e) => setField(e.target.name, e.target.value);

  const acceptFile = (candidate) => {
    if (!candidate) return;
    const ext = candidate.name.split('.').pop().toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setFile(null);
      setFileError('Only PDF, PNG, JPG and WEBP files are accepted.');
      return;
    }
    if (candidate.size > MAX_FILE_BYTES) {
      setFile(null);
      setFileError('That file is over 5MB. Choose a smaller one.');
      return;
    }
    setFileError('');
    setFile(candidate);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    acceptFile(e.dataTransfer.files?.[0]);
  };

  const validate = () => {
    const next = {};
    if (!form.title.trim()) next.title = 'Enter a title';
    if (!form.activityType) next.activityType = 'Choose a type';
    if (!form.date) next.date = 'Pick a date';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !validate()) return;

    const formData = new FormData();
    Object.entries({ ...form, title: form.title.trim() }).forEach(([key, value]) => formData.append(key, value));
    if (file) formData.append('certificate', file);

    setSubmitting(true);
    try {
      if (editing) {
        const { data } = await productivityApi.updateActivity(editing._id, formData);
        setActivities((prev) => prev.map((a) => (a._id === editing._id ? data.activity : a)));
        toast.success('Activity updated');
      } else {
        const { data } = await productivityApi.createActivity(formData);
        setActivities((prev) => [data.activity, ...prev]);
        toast.success('Activity added');
      }
      setModalOpen(false);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await productivityApi.deleteActivity(deleteTarget._id);
      setActivities((prev) => prev.filter((a) => a._id !== deleteTarget._id));
      toast.success('Activity deleted');
    } catch (error) {
      toast.error('Could not delete activity');
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const filtered = useMemo(
    () =>
      activities.filter(
        (a) => (!typeFilter || a.activityType === typeFilter) && (!statusFilter || a.status === statusFilter)
      ),
    [activities, typeFilter, statusFilter]
  );

  const counts = useMemo(() => {
    const c = { '': activities.length, planned: 0, ongoing: 0, completed: 0 };
    activities.forEach((a) => {
      if (c[a.status] !== undefined) c[a.status] += 1;
    });
    return c;
  }, [activities]);

  const upcoming = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return activities
      .filter((a) => a.status !== 'completed' && new Date(a.date) >= start)
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .slice(0, 3);
  }, [activities]);

  const filtersActive = Boolean(typeFilter || statusFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activities"
        description="Keep a record of everything outside the classroom."
        actions={
          <>
            {streak !== null && (
              <span
                className="chip-on-scene inline-flex items-center gap-2 rounded-xl border border-warn/30 px-3.5 py-2.5 text-sm font-semibold text-warn"
                title="Consecutive days with a focus session or an activity"
              >
                <Flame size={16} />
                <span className="num">{streak}</span> day streak
              </span>
            )}
            <button onClick={openAddModal} className="btn-primary">
              <Plus size={16} /> Add activity
            </button>
          </>
        }
      />

      {/* Coming up */}
      {!loading && upcoming.length > 0 && (
        <Card className="p-5">
          <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-ink">
            <CalendarClock size={17} className="text-accent" /> Coming up
          </h2>
          <ul className="grid gap-3 sm:grid-cols-3">
            {upcoming.map((a) => {
              const Icon = TYPE_ICONS[a.activityType] || Shapes;
              return (
                <li key={a._id}>
                  <button
                    onClick={() => setDetail(a)}
                    className="flex w-full items-center gap-3 rounded-xl border border-line/10 bg-line/5 p-3 text-left transition hover:border-brand/30 hover:bg-line/10"
                  >
                    <IconTile icon={Icon} tone="brand" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-ink">{a.title}</span>
                      <span className="num block text-xs text-mute">{formatDate(a.date)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {STATUS_FILTERS.map((s) => {
            const active = statusFilter === s.value;
            return (
              <button
                key={s.value || 'all'}
                onClick={() => setStatusFilter(s.value)}
                aria-pressed={active}
                className={`rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition ${
                  active
                    ? 'chip-on-scene border-brand/50 !bg-brand/20 text-ink'
                    : 'chip-on-scene border-line/15 text-mute hover:border-line/25 hover:text-ink'
                }`}
              >
                {s.label} <span className="num ml-1 opacity-70">{counts[s.value]}</span>
              </button>
            );
          })}
        </div>
        <Select
          size="sm"
          ariaLabel="Filter by type"
          value={typeFilter}
          onChange={setTypeFilter}
          options={TYPE_FILTER_OPTIONS}
          className="sm:w-48"
        />
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-60 rounded-2xl" />
          ))}
        </div>
      ) : activities.length === 0 ? (
        <Card>
          <EmptyState
            icon={CalendarDays}
            title="No activities yet"
            message="Log a workshop, hackathon or achievement, and attach the certificate that goes with it."
            action={
              <button onClick={openAddModal} className="btn-primary">
                <Plus size={16} /> Add your first activity
              </button>
            }
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={SearchX}
            title="No matches"
            message="No activities fit those filters."
            action={
              filtersActive && (
                <button
                  onClick={() => {
                    setTypeFilter('');
                    setStatusFilter('');
                  }}
                  className="btn-secondary"
                >
                  Clear filters
                </button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((a) => {
            const Icon = TYPE_ICONS[a.activityType] || Shapes;
            return (
              <div
                key={a._id}
                role="button"
                tabIndex={0}
                onClick={() => setDetail(a)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setDetail(a);
                  }
                }}
                aria-label={`View details for ${a.title}`}
                className="glass glass-lift flex flex-col p-5"
              >
                <div className="mb-4 flex items-start justify-between gap-2">
                  <IconTile icon={Icon} tone="brand" size={19} className="!h-10 !w-10" />
                  <div className="flex items-center gap-1">
                    <StatusBadge status={a.status} />
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditModal(a);
                      }}
                      className="icon-btn h-8 w-8"
                      aria-label={`Edit ${a.title}`}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(a);
                      }}
                      className="icon-btn h-8 w-8 hover:bg-bad/10 hover:text-bad"
                      aria-label={`Delete ${a.title}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <h3 className="text-base font-bold leading-snug text-ink">{a.title}</h3>
                <p className="num mt-1 text-xs text-mute">
                  {a.activityType}, {formatDate(a.date)}
                </p>
                {a.description && <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-mute">{a.description}</p>}

                <div className="mt-auto pt-4">
                  {a.certificatePath ? (
                    isImage(a.certificatePath) ? (
                      <CertificatePreview path={a.certificatePath} />
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent">
                        <FileText size={14} /> PDF certificate attached
                      </span>
                    )
                  ) : (
                    <span className="text-xs text-mute">No certificate attached</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Details */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={shownDetail?.title || 'Activity'} maxWidth="max-w-xl">
        {shownDetail && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={shownDetail.status} />
              <span className="badge border border-line/10 bg-line/5 text-ink/90">{shownDetail.activityType}</span>
              <span className="num text-sm text-mute">{formatDate(shownDetail.date)}</span>
            </div>

            {shownDetail.description && (
              <div>
                <h3 className="label">Description</h3>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{shownDetail.description}</p>
              </div>
            )}
            {shownDetail.notes && (
              <div>
                <h3 className="label">Notes</h3>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink/90">{shownDetail.notes}</p>
              </div>
            )}

            <div>
              <h3 className="label">Certificate</h3>
              {shownDetail.certificatePath ? (
                <div className="space-y-3">
                  <CertificatePreview path={shownDetail.certificatePath} large />
                  <a
                    href={getFileUrl(shownDetail.certificatePath)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary w-full"
                  >
                    <ExternalLink size={15} /> Open certificate
                  </a>
                </div>
              ) : (
                <p className="text-sm text-mute">No certificate attached.</p>
              )}
            </div>

            <div className="flex gap-2.5 pt-1">
              <button onClick={() => setDetail(null)} className="btn-secondary">
                Close
              </button>
              <button onClick={() => openEditModal(shownDetail)} className="btn-primary flex-1">
                <Pencil size={15} /> Edit activity
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add / edit */}
      <Modal open={modalOpen} onClose={closeModal} title={editing ? 'Edit activity' : 'Add activity'} maxWidth="max-w-xl">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label className="label" htmlFor="act-title">
              Title
            </label>
            <input
              id="act-title"
              name="title"
              value={form.title}
              onChange={handleChange}
              className="input"
              placeholder="e.g. Regional Hackathon"
              maxLength={120}
              aria-invalid={Boolean(errors.title)}
            />
            <FieldError message={errors.title} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="act-type">
                Type
              </label>
              <Select id="act-type" value={form.activityType} onChange={(v) => setField('activityType', v)} options={TYPE_OPTIONS} />
              <FieldError message={errors.activityType} />
            </div>
            <div>
              <label className="label" htmlFor="act-date">
                Date
              </label>
              <input
                id="act-date"
                name="date"
                type="date"
                value={form.date}
                onChange={handleChange}
                className="input"
                aria-invalid={Boolean(errors.date)}
              />
              <FieldError message={errors.date} />
            </div>
          </div>

          <div>
            <span className="label">Status</span>
            <div role="radiogroup" aria-label="Status" className="grid grid-cols-3 gap-1.5 rounded-xl border border-line/10 bg-line/5 p-1">
              {ACTIVITY_STATUSES.map((s) => {
                const active = form.status === s.value;
                return (
                  <button
                    key={s.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setField('status', s.value)}
                    className={`rounded-lg py-2 text-[13px] font-semibold transition ${
                      active ? `border ${STATUS_STYLES[s.value]}` : 'border border-transparent text-mute hover:text-ink'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="label" htmlFor="act-description">
              Description
            </label>
            <textarea
              id="act-description"
              name="description"
              value={form.description}
              onChange={handleChange}
              rows={2}
              maxLength={1000}
              className="input resize-none"
              placeholder="What did this involve?"
            />
          </div>

          <div>
            <label className="label" htmlFor="act-notes">
              Notes <span className="font-normal text-mute/70">(private)</span>
            </label>
            <textarea
              id="act-notes"
              name="notes"
              value={form.notes}
              onChange={handleChange}
              rows={2}
              maxLength={1000}
              className="input resize-none"
              placeholder="Anything to remember"
            />
          </div>

          {/* Certificate upload */}
          <div>
            <span className="label">
              Certificate <span className="font-normal text-mute/70">(optional)</span>
            </span>

            {editing?.certificatePath && !file && (
              <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-line/10 bg-line/5 px-3.5 py-2.5">
                <span className="flex min-w-0 items-center gap-2 text-sm text-ink">
                  <FileText size={16} className="shrink-0 text-accent" />
                  <span className="truncate">Current certificate attached</span>
                </span>
                <a
                  href={getFileUrl(editing.certificatePath)}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 text-xs font-semibold text-accent hover:underline"
                >
                  View
                </a>
              </div>
            )}

            {file ? (
              <div className="flex items-center gap-3 rounded-xl border border-brand/30 bg-brand/10 p-3">
                {filePreview ? (
                  <img src={filePreview} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                ) : (
                  <IconTile icon={FileText} tone="bad" className="!h-14 !w-14 !rounded-lg" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{file.name}</p>
                  <p className="num text-xs text-mute">{(file.size / 1024).toFixed(0)} KB</p>
                </div>
                <button type="button" onClick={resetFile} className="icon-btn" aria-label="Remove selected file">
                  <X size={16} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`flex w-full flex-col items-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
                  dragging
                    ? 'border-brand/70 bg-brand/10'
                    : 'border-line/15 bg-line/[0.03] hover:border-brand/50 hover:bg-line/5'
                }`}
              >
                <Upload size={22} className={dragging ? 'text-accent' : 'text-mute'} />
                <span className="text-sm font-semibold text-ink">
                  {editing?.certificatePath ? 'Drop a new file to replace it' : 'Drop a file here, or browse'}
                </span>
                <span className="text-xs text-mute">PDF, PNG, JPG or WEBP, up to 5MB</span>
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => acceptFile(e.target.files?.[0])}
              aria-label="Certificate file"
            />
            <FieldError message={fileError} />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button type="button" className="btn-secondary" onClick={closeModal}>
              Cancel
            </button>
            <button type="submit" className="btn-primary flex-1" disabled={submitting}>
              {submitting && <Loader2 size={16} className="animate-spin" />}
              {editing ? 'Save changes' : 'Add activity'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete activity?"
        message={`This will permanently remove "${deleteTarget?.title}" and its certificate, if any.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
      />
    </div>
  );
};

export default Activities;
