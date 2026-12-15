import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Play,
  Trophy,
  TrendingUp,
  TrendingDown,
  Timer,
  Flame,
  ArrowUpRight,
  ArrowDownLeft,
  CalendarClock,
  Receipt,
  Settings2,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { financeApi, productivityApi } from '../services/api';
import { CATEGORY_COLORS } from '../utils/constants';
import { formatCurrency, formatDate } from '../utils/currency';
import { useChartTheme } from '../utils/chartTheme';
import { Card, CardHeader, EmptyState, IconTile, PageHeader, Skeleton } from '../components/ui';
import GlassTooltip from '../components/GlassTooltip';
import BudgetShield from '../components/BudgetShield';

import Garden from '../components/Garden';
import StudyHeatmap from '../components/StudyHeatmap';
const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 5) return 'Still up';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

const formatMinutes = (minutes) => {
  const m = Math.round(minutes || 0);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h}h ${rest}m` : `${h}h`;
};

// Income vs expenses for the last six calendar months, derived from the
// user's real transactions (the API has no monthly endpoint).
const buildMonthlySeries = (transactions) => {
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      key: `${d.getFullYear()}-${d.getMonth()}`,
      label: d.toLocaleDateString('en-IN', { month: 'short' }),
      Income: 0,
      Expenses: 0,
    });
  }
  const index = Object.fromEntries(months.map((m) => [m.key, m]));
  transactions.forEach((t) => {
    const d = new Date(t.date);
    const bucket = index[`${d.getFullYear()}-${d.getMonth()}`];
    if (!bucket) return;
    if (t.type === 'income') bucket.Income += t.amount;
    else bucket.Expenses += t.amount;
  });
  return months;
};

const StatTile = ({ icon, tone, label, value, sub, loading }) => (
  <Card className="p-4 sm:p-5">
    <div className="flex items-center gap-2.5 sm:gap-3">
      <IconTile icon={icon} tone={tone} />
      <p className="text-[13px] font-medium leading-tight text-mute">{label}</p>
    </div>
    {loading ? (
      <>
        <Skeleton className="mt-4 h-8 w-28" />
        <Skeleton className="mt-2 h-3 w-24" />
      </>
    ) : (
      <>
        <p className="num mt-3 text-2xl font-bold leading-9 text-ink sm:text-[28px]">{value}</p>
        <p className="mt-0.5 text-xs text-mute">{sub}</p>
      </>
    )}
  </Card>
);

const ChartEmpty = ({ icon, title, message }) => (
  <div className="flex h-60 items-center justify-center">
    <EmptyState compact icon={icon} title={title} message={message} />
  </div>
);

const Dashboard = () => {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const chart = useChartTheme();

  const [finance, setFinance] = useState(null);
  const [productivity, setProductivity] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const [financeRes, productivityRes, txRes, actRes] = await Promise.all([
        financeApi.getSummary(),
        productivityApi.getSummary(),
        financeApi.getTransactions(),
        productivityApi.getActivities(),
      ]);
      setFinance(financeRes.data);
      setProductivity(productivityRes.data);
      setTransactions(txRes.data.transactions);
      setActivities(actRes.data.activities);
    } catch (error) {
      setFailed(true);
      toast.error('Could not load your dashboard data');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const firstName = user?.name?.split(' ')[0] || '';
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  const monthlyBudget = finance?.monthlyBudget || 0;
  const monthExpenses = finance?.monthExpenses || 0;
  const hasBudget = monthlyBudget > 0;
  // The API caps budgetUsagePercent at 100; recompute so overspending shows.
  const usedPercent = hasBudget ? (monthExpenses / monthlyBudget) * 100 : 0;
  const remaining = finance?.remainingBudget || 0;

  const monthlySeries = useMemo(() => buildMonthlySeries(transactions), [transactions]);
  const hasMonthlyData = monthlySeries.some((m) => m.Income > 0 || m.Expenses > 0);

  const trend = finance?.dailyTrend || [];
  const hasTrend = trend.some((d) => d.amount > 0);

  const categories = useMemo(() => {
    const list = [...(finance?.spendingByCategory || [])].sort((a, b) => b.total - a.total);
    const total = list.reduce((sum, c) => sum + c.total, 0);
    return { list, total };
  }, [finance]);

  const weekly = productivity?.weeklyStats || [];
  const hasWeekly = weekly.some((d) => d.minutes > 0);

  const activityCounts = useMemo(() => {
    const counts = { planned: 0, ongoing: 0, completed: 0 };
    activities.forEach((a) => {
      if (counts[a.status] !== undefined) counts[a.status] += 1;
    });
    return { ...counts, total: activities.length, certificates: activities.filter((a) => a.certificatePath).length };
  }, [activities]);

  const recent = transactions.slice(0, 5);
  const upcoming = productivity?.upcomingActivities || [];

  const axisTick = { fontSize: 12, fill: chart.axis };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting()}${firstName ? `, ${firstName}` : ''}`}
        description={today}
        actions={
          <>
            {failed && (
              <button onClick={load} className="btn-secondary">
                <RefreshCw size={16} /> Retry
              </button>
            )}
            <button onClick={() => navigate('/finance', { state: { openAdd: true } })} className="btn-secondary">
              <Plus size={16} /> Add transaction
            </button>
            <button onClick={() => navigate('/focus')} className="btn-secondary">
              <Play size={16} /> Start focus
            </button>
            <button onClick={() => navigate('/activities', { state: { openAdd: true } })} className="btn-primary">
              <Trophy size={16} /> Add activity
            </button>
          </>
        }
      />

      {/* Budget shield + headline stats */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,360px)_1fr]">
        <Card className="flex flex-col items-center p-6">
          <div className="mb-1 flex w-full items-start justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-ink">Monthly budget</h2>
              <p className="mt-0.5 text-xs text-mute">
                {new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
              </p>
            </div>
            <Link to="/settings" className="icon-btn -mr-2 -mt-1" aria-label="Edit monthly budget" title="Edit monthly budget">
              <Settings2 size={17} />
            </Link>
          </div>

          {loading ? (
            <Skeleton className="my-4 h-[280px] w-[255px] rounded-[2rem]" />
          ) : (
            <BudgetShield usedPercent={usedPercent} hasBudget={hasBudget} className="my-3 h-[290px] w-[265px]">
              {hasBudget ? (
                remaining >= 0 ? (
                  <>
                    <span className="num text-[28px] font-bold leading-8 text-ink drop-shadow">
                      {formatCurrency(remaining)}
                    </span>
                    <span className="mt-1 text-xs font-medium text-ink/80">left this month</span>
                  </>
                ) : (
                  <>
                    <span className="num text-[26px] font-bold leading-8 text-bad">
                      {formatCurrency(Math.abs(remaining))}
                    </span>
                    <span className="mt-1 text-xs font-medium text-ink/80">over budget</span>
                  </>
                )
              ) : (
                <>
                  <span className="text-sm font-semibold text-ink">No budget yet</span>
                  <Link to="/settings" className="mt-2 text-xs font-semibold text-accent hover:underline">
                    Set a monthly budget
                  </Link>
                </>
              )}
            </BudgetShield>
          )}

          {!loading && hasBudget && (
            <div className="w-full">
              <div className="mb-1.5 flex justify-between text-xs text-mute">
                <span className="num font-semibold text-ink">{Math.round(usedPercent)}% used</span>
                <span className="num">
                  {formatCurrency(monthExpenses)} of {formatCurrency(monthlyBudget)}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-line/10">
                <div
                  className={`h-full rounded-full transition-[width] duration-1000 ${
                    usedPercent >= 90 ? 'bg-bad' : usedPercent >= 70 ? 'bg-warn' : 'bg-brand'
                  }`}
                  style={{ width: `${Math.min(100, usedPercent)}%` }}
                />
              </div>
            </div>
          )}
        </Card>

        <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-rows-2">
          <StatTile
            loading={loading}
            icon={TrendingUp}
            tone="brand"
            label="Income this month"
            value={formatCurrency(finance?.monthIncome)}
            sub={`${formatCurrency(finance?.totalIncome)} all time`}
          />
          <StatTile
            loading={loading}
            icon={TrendingDown}
            tone="warn"
            label="Expenses this month"
            value={formatCurrency(monthExpenses)}
            sub={`${formatCurrency(finance?.totalExpenses)} all time`}
          />
          <StatTile
            loading={loading}
            icon={Timer}
            tone="aqua"
            label="Focus today"
            value={formatMinutes(productivity?.todaysFocusMinutes)}
            sub={`${productivity?.todaysCompletedSessions || 0} completed sessions`}
          />
          <StatTile
            loading={loading}
            icon={Flame}
            tone="warn"
            label="Current streak"
            value={`${productivity?.currentStreak || 0} ${productivity?.currentStreak === 1 ? 'day' : 'days'}`}
            sub={`${productivity?.totalFocusSessions || 0} focus sessions in total`}
          />
        </div>
      </div>

      {/* Income vs expenses + category donut */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <CardHeader
            title="Income vs expenses"
            subtitle="Last six months"
            action={
              <div className="flex items-center gap-4 text-xs text-mute">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: chart.income }} /> Income
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: chart.expense }} /> Expenses
                </span>
              </div>
            }
          />
          {loading ? (
            <Skeleton className="h-60 w-full" />
          ) : !hasMonthlyData ? (
            <ChartEmpty icon={Receipt} title="No transactions yet" message="Add income and expenses to see how they compare." />
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} barGap={6} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 4" vertical={false} stroke={chart.grid} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={axisTick}
                    tickFormatter={(v) => formatCurrency(v, { compact: true })}
                    width={58}
                  />
                  <Tooltip cursor={{ fill: chart.cursor }} content={<GlassTooltip format={(v) => formatCurrency(v)} />} />
                  <Bar dataKey="Income" fill={chart.income} radius={[6, 6, 0, 0]} maxBarSize={22} animationDuration={900} />
                  <Bar dataKey="Expenses" fill={chart.expense} radius={[6, 6, 0, 0]} maxBarSize={22} animationDuration={900} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <CardHeader title="Spending by category" subtitle="This month" />
          {loading ? (
            <Skeleton className="h-60 w-full" />
          ) : categories.list.length === 0 ? (
            <ChartEmpty icon={Receipt} title="No spending yet" message="Expenses you add this month will appear here." />
          ) : (
            <>
              <div className="relative mx-auto h-44 w-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categories.list}
                      dataKey="total"
                      nameKey="category"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={3}
                      cornerRadius={5}
                      stroke="none"
                      animationDuration={900}
                    >
                      {categories.list.map((entry) => (
                        <Cell key={entry.category} fill={CATEGORY_COLORS[entry.category] || CATEGORY_COLORS.Other} />
                      ))}
                    </Pie>
                    <Tooltip content={<GlassTooltip format={(v) => formatCurrency(v)} />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="num text-lg font-bold text-ink">{formatCurrency(categories.total, { compact: true })}</span>
                  <span className="text-[11px] text-mute">spent</span>
                </div>
              </div>
              <ul className="mt-4 space-y-2">
                {categories.list.slice(0, 5).map((c) => (
                  <li key={c.category} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-mute">
                      <span className="h-2 w-2 rounded-full" style={{ background: CATEGORY_COLORS[c.category] || CATEGORY_COLORS.Other }} />
                      {c.category}
                    </span>
                    <span className="num font-semibold text-ink">
                      {formatCurrency(c.total)}
                      <span className="ml-1.5 font-normal text-mute">{Math.round((c.total / categories.total) * 100)}%</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>

      {/* Expense trend + weekly focus */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <CardHeader title="Spending, last 7 days" subtitle="Daily expenses" />
          {loading ? (
            <Skeleton className="h-52 w-full" />
          ) : !hasTrend ? (
            <ChartEmpty icon={TrendingDown} title="No spending this week" message="Daily expenses will chart here." />
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor={chart.expense} stopOpacity="0.4" />
                      <stop offset="1" stopColor={chart.expense} stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 4" vertical={false} stroke={chart.grid} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} />
                  <YAxis tickLine={false} axisLine={false} tick={axisTick} tickFormatter={(v) => formatCurrency(v, { compact: true })} width={58} />
                  <Tooltip cursor={{ stroke: chart.grid }} content={<GlassTooltip format={(v) => formatCurrency(v)} />} />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    name="Spent"
                    stroke={chart.expense}
                    strokeWidth={2.5}
                    fill="url(#trendFill)"
                    dot={false}
                    activeDot={{ r: 5, strokeWidth: 0 }}
                    animationDuration={1000}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-6">
          <CardHeader
            title="Focus time, last 7 days"
            subtitle="Minutes of completed focus sessions"
            action={
              <Link to="/focus" className="text-xs font-semibold text-accent hover:underline">
                Open timer
              </Link>
            }
          />
          {loading ? (
            <Skeleton className="h-52 w-full" />
          ) : !hasWeekly ? (
            <ChartEmpty icon={Timer} title="No focus sessions yet" message="Finish a Pomodoro to start your weekly chart." />
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekly} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 4" vertical={false} stroke={chart.grid} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={axisTick} />
                  <YAxis tickLine={false} axisLine={false} tick={axisTick} width={44} />
                  <Tooltip cursor={{ fill: chart.cursor }} content={<GlassTooltip format={(v) => formatMinutes(v)} />} />
                  <Bar dataKey="minutes" name="Focus" fill={chart.focus} radius={[6, 6, 0, 0]} maxBarSize={30} animationDuration={900} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Recent transactions + activities */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <CardHeader
            title="Recent transactions"
            action={
              <Link to="/finance" className="text-xs font-semibold text-accent hover:underline">
                View all
              </Link>
            }
          />
          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-11 w-full" />
              ))}
            </div>
          ) : recent.length === 0 ? (
            <EmptyState compact icon={Receipt} title="No transactions yet" message="Add your first one to start tracking." />
          ) : (
            <ul className="divide-y divide-line/10">
              {recent.map((t) => (
                <li key={t._id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      t.type === 'income' ? 'bg-brand/15 text-accent' : 'bg-line/10 text-mute'
                    }`}
                  >
                    {t.type === 'income' ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{t.title}</p>
                    <p className="text-xs text-mute">
                      {t.category}, {formatDate(t.date)}
                    </p>
                  </div>
                  <span className={`num text-sm font-bold ${t.type === 'income' ? 'text-accent' : 'text-ink'}`}>
                    {t.type === 'income' ? '+' : '-'}
                    {formatCurrency(t.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-6">
          <CardHeader
            title="Activities"
            action={
              <Link to="/activities" className="text-xs font-semibold text-accent hover:underline">
                View all
              </Link>
            }
          />
          {loading ? (
            <Skeleton className="h-48 w-full" />
          ) : activityCounts.total === 0 ? (
            <EmptyState compact icon={Trophy} title="Nothing logged yet" message="Log a workshop, hackathon or certification." />
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3">
                {[
                  ['Planned', activityCounts.planned, 'text-warn'],
                  ['Ongoing', activityCounts.ongoing, 'text-aqua'],
                  ['Completed', activityCounts.completed, 'text-accent'],
                ].map(([label, count, color]) => (
                  <div key={label} className="rounded-xl border border-line/10 bg-line/5 px-3 py-3">
                    <p className={`num text-2xl font-bold ${color}`}>{count}</p>
                    <p className="text-xs text-mute">{label}</p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-mute">
                {activityCounts.total} logged, {activityCounts.certificates} with certificates attached
              </p>

              <h3 className="mb-2 mt-5 flex items-center gap-2 text-[13px] font-semibold text-ink">
                <CalendarClock size={15} className="text-accent" /> Coming up
              </h3>
              {upcoming.length === 0 ? (
                <p className="text-sm text-mute">Nothing scheduled. Plan your next activity.</p>
              ) : (
                <ul className="space-y-2">
                  {upcoming.slice(0, 3).map((a) => (
                    <li key={a._id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="min-w-0 truncate font-medium text-ink">{a.title}</span>
                      <span className="num shrink-0 text-xs text-mute">{formatDate(a.date)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </Card>
      </div>
      <StudyHeatmap />
      <section className="max-w-xl" aria-label="My garden"><Garden /></section>
    </div>
  );
};

export default Dashboard;
