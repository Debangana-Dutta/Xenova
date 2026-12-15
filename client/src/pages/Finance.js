import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  Pencil,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  Loader2,
  Plus,
  Receipt,
  SearchX,
  Settings2,
} from 'lucide-react';
import { financeApi } from '../services/api';
import { useToast } from '../context/ToastContext';
import { TRANSACTION_CATEGORIES, CATEGORY_COLORS } from '../utils/constants';
import { formatCurrency, formatDate, validateAmount } from '../utils/currency';
import ConfirmDialog from '../components/ConfirmDialog';
import Modal from '../components/Modal';
import Select from '../components/Select';
import { Card, CardHeader, EmptyState, FieldError, IconTile, PageHeader, Skeleton } from '../components/ui';

const PAGE_SIZE = 25;

const todayString = () => new Date().toISOString().slice(0, 10);

const emptyForm = () => ({
  title: '',
  amount: '',
  type: 'expense',
  category: 'Food',
  date: todayString(),
  description: '',
});

const CATEGORY_OPTIONS = TRANSACTION_CATEGORIES.map((c) => ({ value: c, label: c }));
const CATEGORY_FILTER_OPTIONS = [{ value: '', label: 'All categories' }, ...CATEGORY_OPTIONS];
const TYPE_FILTER_OPTIONS = [
  { value: '', label: 'All types' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expense' },
];

const CategoryBadge = ({ category }) => (
  <span className="inline-flex items-center gap-1.5 rounded-full border border-line/10 bg-line/5 px-2.5 py-1 text-xs font-medium text-ink/90">
    <span className="h-2 w-2 rounded-full" style={{ background: CATEGORY_COLORS[category] || CATEGORY_COLORS.Other }} />
    {category}
  </span>
);

const Finance = () => {
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [summary, setSummary] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [summaryRes, txRes] = await Promise.all([financeApi.getSummary(), financeApi.getTransactions()]);
      setSummary(summaryRes.data);
      setTransactions(txRes.data.transactions);
    } catch (error) {
      toast.error('Could not load your finance data');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openAdd = useCallback(() => {
    setEditingId(null);
    setForm(emptyForm());
    setErrors({});
    setModalOpen(true);
  }, []);

  // The dashboard's "Add transaction" button links here with { openAdd: true }.
  useEffect(() => {
    if (location.state?.openAdd) {
      openAdd();
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, navigate, openAdd]);

  const startEdit = (t) => {
    setEditingId(t._id);
    setForm({
      title: t.title,
      amount: String(t.amount),
      type: t.type,
      category: t.category,
      date: new Date(t.date).toISOString().slice(0, 10),
      description: t.description || '',
    });
    setErrors({});
    setModalOpen(true);
  };

  const closeModal = useCallback(() => setModalOpen(false), []);

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };
  const handleChange = (e) => setField(e.target.name, e.target.value);

  const validate = () => {
    const next = {};
    if (!form.title.trim()) next.title = 'Enter a title';
    const amountError = validateAmount(form.amount);
    if (amountError) next.amount = amountError;
    if (!form.date) next.date = 'Pick a date';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !validate()) return;

    setSubmitting(true);
    try {
      const payload = { ...form, title: form.title.trim(), amount: parseFloat(form.amount) };
      if (editingId) {
        const { data } = await financeApi.updateTransaction(editingId, payload);
        setTransactions((prev) => prev.map((t) => (t._id === editingId ? data.transaction : t)));
        toast.success('Transaction updated');
      } else {
        const { data } = await financeApi.createTransaction(payload);
        setTransactions((prev) => [data.transaction, ...prev]);
        toast.success('Transaction added');
      }
      setModalOpen(false);
      const { data: summaryData } = await financeApi.getSummary();
      setSummary(summaryData);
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
      await financeApi.deleteTransaction(deleteTarget._id);
      setTransactions((prev) => prev.filter((t) => t._id !== deleteTarget._id));
      toast.success('Transaction deleted');
      const { data: summaryData } = await financeApi.getSummary();
      setSummary(summaryData);
    } catch (error) {
      toast.error('Could not delete transaction');
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const filteredTransactions = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (typeFilter && t.type !== typeFilter) return false;
      if (categoryFilter && t.category !== categoryFilter) return false;
      if (needle && !t.title.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [transactions, typeFilter, categoryFilter, search]);

  const monthlyBudget = summary?.monthlyBudget || 0;
  const monthExpenses = summary?.monthExpenses || 0;
  const monthIncome = summary?.monthIncome || 0;
  const hasBudget = monthlyBudget > 0;
  const usedPercent = hasBudget ? (monthExpenses / monthlyBudget) * 100 : 0;
  const remaining = summary?.remainingBudget || 0;
  const barColor = usedPercent >= 90 ? 'bg-bad' : usedPercent >= 70 ? 'bg-warn' : 'bg-brand';

  const categories = useMemo(() => {
    const list = [...(summary?.spendingByCategory || [])].sort((a, b) => b.total - a.total);
    const max = list.length ? list[0].total : 0;
    return { list, max };
  }, [summary]);

  // Reset pagination whenever the filters change.
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [search, typeFilter, categoryFilter]);

  const visibleTransactions = filteredTransactions.slice(0, visibleCount);
  const filtersActive = Boolean(search || typeFilter || categoryFilter);
  const clearFilters = () => {
    setSearch('');
    setTypeFilter('');
    setCategoryFilter('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance"
        description="Track every rupee coming in and going out."
        actions={
          <button onClick={openAdd} className="btn-primary">
            <Plus size={16} /> Add transaction
          </button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Budget overview */}
        <Card className="p-6 lg:col-span-2">
          <CardHeader
            title="Budget overview"
            subtitle="This month"
            action={
              <Link to="/settings" className="icon-btn -mr-2 -mt-1" aria-label="Edit monthly budget" title="Edit monthly budget">
                <Settings2 size={17} />
              </Link>
            }
          />
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
            {[
              ['Budget', hasBudget ? formatCurrency(monthlyBudget) : 'Not set', 'text-ink'],
              ['Spent', formatCurrency(monthExpenses), 'text-ink'],
              ['Income', formatCurrency(monthIncome), 'text-accent'],
              [
                remaining < 0 ? 'Over budget' : 'Remaining',
                hasBudget ? formatCurrency(Math.abs(remaining)) : 'None',
                remaining < 0 ? 'text-bad' : 'text-accent',
              ],
            ].map(([label, value, color]) => (
              <div key={label}>
                <p className="text-xs font-medium text-mute">{label}</p>
                {loading ? (
                  <Skeleton className="mt-2 h-7 w-24" />
                ) : (
                  <p className={`num mt-1 text-xl font-bold ${color}`}>{value}</p>
                )}
              </div>
            ))}
          </div>

          <div className="mt-6">
            {hasBudget ? (
              <>
                <div className="mb-2 flex justify-between text-xs text-mute">
                  <span className="num font-semibold text-ink">{Math.round(usedPercent)}% used</span>
                  <span className="num">
                    {formatCurrency(monthExpenses)} of {formatCurrency(monthlyBudget)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-line/10">
                  <div
                    className={`h-full rounded-full ${barColor} transition-[width] duration-1000 ease-out`}
                    style={{ width: `${loading ? 0 : Math.min(100, usedPercent)}%` }}
                    role="progressbar"
                    aria-valuenow={Math.round(usedPercent)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Budget used"
                  />
                </div>
              </>
            ) : (
              !loading && (
                <p className="rounded-xl border border-line/10 bg-line/5 px-4 py-3 text-sm text-mute">
                  Set a monthly budget in{' '}
                  <Link to="/settings" className="font-semibold text-accent hover:underline">
                    Settings
                  </Link>{' '}
                  to track how much you have left.
                </p>
              )
            )}
          </div>
        </Card>

        {/* Category breakdown */}
        <Card className="p-6">
          <CardHeader title="Where it went" subtitle="Expenses by category, this month" />
          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : categories.list.length === 0 ? (
            <EmptyState compact icon={Receipt} title="No spending yet" message="This month's expenses will show here." />
          ) : (
            <ul className="space-y-3.5">
              {categories.list.slice(0, 6).map((c) => (
                <li key={c.category}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-ink">{c.category}</span>
                    <span className="num text-mute">{formatCurrency(c.total)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-line/10">
                    <div
                      className="h-full rounded-full transition-[width] duration-1000 ease-out"
                      style={{
                        width: `${(c.total / categories.max) * 100}%`,
                        background: CATEGORY_COLORS[c.category] || CATEGORY_COLORS.Other,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Transactions */}
      <Card className="p-6">
        <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-ink">Transactions</h2>
            <p className="num mt-0.5 text-xs text-mute">
              {filtersActive
                ? `${filteredTransactions.length} of ${transactions.length} shown`
                : `${transactions.length} total`}
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative sm:w-56">
              <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by title"
                aria-label="Search transactions"
                className="input py-2 pl-10 text-[13px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Select
                size="sm"
                ariaLabel="Filter by type"
                value={typeFilter}
                onChange={setTypeFilter}
                options={TYPE_FILTER_OPTIONS}
                className="sm:w-36"
              />
              <Select
                size="sm"
                ariaLabel="Filter by category"
                value={categoryFilter}
                onChange={setCategoryFilter}
                options={CATEGORY_FILTER_OPTIONS}
                className="sm:w-44"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="space-y-2.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={Receipt}
            title="No transactions yet"
            message="Add your first income or expense to start tracking your budget."
            action={
              <button onClick={openAdd} className="btn-primary">
                <Plus size={16} /> Add transaction
              </button>
            }
          />
        ) : filteredTransactions.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="No matches"
            message="No transactions fit those filters."
            action={
              <button onClick={clearFilters} className="btn-secondary">
                Clear filters
              </button>
            }
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line/10 text-left text-xs text-mute">
                    <th className="pb-3 font-medium">Transaction</th>
                    <th className="pb-3 font-medium">Category</th>
                    <th className="pb-3 font-medium">Date</th>
                    <th className="pb-3 text-right font-medium">Amount</th>
                    <th className="pb-3 text-right font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/[0.07]">
                  {visibleTransactions.map((t) => (
                    <tr key={t._id} className="group transition-colors hover:bg-line/[0.04]">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          <IconTile
                            icon={t.type === 'income' ? ArrowDownLeft : ArrowUpRight}
                            tone={t.type === 'income' ? 'brand' : 'mute'}
                            size={17}
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink">{t.title}</p>
                            {t.description && <p className="max-w-[260px] truncate text-xs text-mute">{t.description}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <CategoryBadge category={t.category} />
                      </td>
                      <td className="num py-3 pr-3 text-mute">{formatDate(t.date)}</td>
                      <td
                        className={`num py-3 pr-3 text-right font-bold ${
                          t.type === 'income' ? 'text-accent' : 'text-ink'
                        }`}
                      >
                        {t.type === 'income' ? '+' : '-'}
                        {formatCurrency(t.amount)}
                      </td>
                      <td className="py-3">
                        <div className="flex justify-end gap-0.5">
                          <button onClick={() => startEdit(t)} className="icon-btn" aria-label={`Edit ${t.title}`}>
                            <Pencil size={15} />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(t)}
                            className="icon-btn hover:bg-bad/10 hover:text-bad"
                            aria-label={`Delete ${t.title}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile list */}
            <ul className="space-y-2.5 md:hidden">
              {visibleTransactions.map((t) => (
                <li key={t._id} className="rounded-xl border border-line/10 bg-line/5 p-3.5">
                  <div className="flex items-start gap-3">
                    <IconTile
                      icon={t.type === 'income' ? ArrowDownLeft : ArrowUpRight}
                      tone={t.type === 'income' ? 'brand' : 'mute'}
                      size={17}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-ink">{t.title}</p>
                        <p className={`num shrink-0 text-sm font-bold ${t.type === 'income' ? 'text-accent' : 'text-ink'}`}>
                          {t.type === 'income' ? '+' : '-'}
                          {formatCurrency(t.amount)}
                        </p>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <CategoryBadge category={t.category} />
                          <span className="num text-xs text-mute">{formatDate(t.date)}</span>
                        </div>
                        <div className="flex">
                          <button onClick={() => startEdit(t)} className="icon-btn h-8 w-8" aria-label={`Edit ${t.title}`}>
                            <Pencil size={15} />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(t)}
                            className="icon-btn h-8 w-8 hover:text-bad"
                            aria-label={`Delete ${t.title}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {filteredTransactions.length > visibleCount && (
              <div className="mt-5 flex justify-center">
                <button onClick={() => setVisibleCount((c) => c + PAGE_SIZE)} className="btn-secondary">
                  Show more ({filteredTransactions.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Add / edit modal */}
      <Modal open={modalOpen} onClose={closeModal} title={editingId ? 'Edit transaction' : 'Add transaction'}>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div role="radiogroup" aria-label="Transaction type" className="grid grid-cols-2 gap-1.5 rounded-xl border border-line/10 bg-line/5 p-1">
            {[
              ['expense', 'Expense', ArrowUpRight],
              ['income', 'Income', ArrowDownLeft],
            ].map(([value, label, Icon]) => {
              const active = form.type === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setField('type', value)}
                  className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition ${
                    active
                      ? value === 'income'
                        ? 'bg-brand/20 text-accent shadow-[inset_0_0_0_1px_rgb(var(--brand)/0.35)]'
                        : 'bg-warn/15 text-warn shadow-[inset_0_0_0_1px_rgb(var(--warn)/0.35)]'
                      : 'text-mute hover:text-ink'
                  }`}
                >
                  <Icon size={15} /> {label}
                </button>
              );
            })}
          </div>

          <div>
            <label className="label" htmlFor="tx-title">
              Title
            </label>
            <input
              id="tx-title"
              name="title"
              value={form.title}
              onChange={handleChange}
              className="input"
              placeholder="e.g. Grocery run"
              aria-invalid={Boolean(errors.title)}
              maxLength={80}
            />
            <FieldError message={errors.title} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="tx-amount">
                Amount
              </label>
              <input
                id="tx-amount"
                name="amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={form.amount}
                onChange={handleChange}
                className="input"
                placeholder="0.00"
                aria-invalid={Boolean(errors.amount)}
              />
              <FieldError message={errors.amount} />
            </div>
            <div>
              <label className="label" htmlFor="tx-date">
                Date
              </label>
              <input
                id="tx-date"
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
            <label className="label" htmlFor="tx-category">
              Category
            </label>
            <Select
              id="tx-category"
              value={form.category}
              onChange={(v) => setField('category', v)}
              options={CATEGORY_OPTIONS}
            />
          </div>

          <div>
            <label className="label" htmlFor="tx-description">
              Note <span className="font-normal text-mute/70">(optional)</span>
            </label>
            <textarea
              id="tx-description"
              name="description"
              value={form.description}
              onChange={handleChange}
              rows={2}
              className="input resize-none"
              placeholder="Add a note"
            />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button type="button" className="btn-secondary" onClick={closeModal}>
              Cancel
            </button>
            <button type="submit" className="btn-primary flex-1" disabled={submitting}>
              {submitting && <Loader2 size={16} className="animate-spin" />}
              {editingId ? 'Save changes' : 'Add transaction'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete transaction?"
        message={`This will permanently remove "${deleteTarget?.title}". This can't be undone.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
      />
    </div>
  );
};

export default Finance;
