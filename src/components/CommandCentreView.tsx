import React from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronRight,
  Clock,
  Plus,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  ActiveTab,
  FinanceState,
  LedgerDrilldownFilter,
  PeriodFilter,
  PlanSubTab,
  ScopeFilter,
  Transaction,
} from '../types/finance';
import {
  calculateBudgetStatuses,
  calculateCategoryBreakdown,
  calculateDashboardSummary,
  calculateMonthlyTrend,
  formatINR,
  formatShortDate,
  getPeriodBounds,
  isDateInPeriod,
  PAYMENT_METHOD_LABELS,
  SCOPE_META,
} from '../lib/financeEngine';
import {CategoryDonutChart, SpendingTrendChart} from './Charts';

interface CommandCentreViewProps {
  state: FinanceState;
  scopeFilter: ScopeFilter;
  periodFilter: PeriodFilter;
  onChangeScope: (scope: ScopeFilter) => void;
  onChangePeriod: (period: PeriodFilter) => void;
  onOpenQuickAdd: (defaultType?: Transaction['type']) => void;
  onEditTransaction: (tx: Transaction) => void;
  onDrilldownLedger: (filter: LedgerDrilldownFilter) => void;
  onNavigateTab: (tab: ActiveTab, planSubTab?: PlanSubTab) => void;
}

const SCOPE_OPTIONS: {id: ScopeFilter; label: string}[] = [
  {id: 'all', label: 'All'},
  {id: 'personal', label: 'Personal'},
  {id: 'business', label: 'Business'},
  {id: 'family', label: 'Family'},
];

const PERIOD_OPTIONS: {id: PeriodFilter; label: string}[] = [
  {id: 'this_month', label: 'This Month'},
  {id: 'last_month', label: 'Last Month'},
  {id: 'last_3_months', label: '3 Months'},
  {id: 'all_time', label: 'All Time'},
];

export const CommandCentreView: React.FC<CommandCentreViewProps> = ({
  state,
  scopeFilter,
  periodFilter,
  onChangeScope,
  onChangePeriod,
  onOpenQuickAdd,
  onEditTransaction,
  onDrilldownLedger,
  onNavigateTab,
}) => {
  const summary = calculateDashboardSummary(state, scopeFilter, periodFilter);
  const categoryBreakdown = calculateCategoryBreakdown(state, scopeFilter, periodFilter);
  const monthlyTrend = calculateMonthlyTrend(state, scopeFilter);
  const periodBounds = getPeriodBounds(periodFilter);
  const budgetStatuses = calculateBudgetStatuses(state, scopeFilter, periodBounds.activeMonthKey);

  const accountMap = new Map(state.accounts.map((a) => [a.id, a]));
  const categoryMap = new Map(state.categories.map((c) => [c.id, c]));

  const recentTransactions = state.transactions
    .filter((tx) => {
      if (tx.status === 'cancelled') return false;
      if (scopeFilter !== 'all' && tx.scopeId !== scopeFilter) return false;
      return isDateInPeriod(tx.date, periodBounds);
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Scope & Period Control Strip */}
      <section aria-label="Scope and date range controls" className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Financial scope"
            className="grid grid-cols-4 gap-1 rounded-xl border border-[#2A3038] bg-[#1B1F24] p-1 sm:inline-flex"
          >
            {SCOPE_OPTIONS.map((opt) => {
              const active = scopeFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeScope(opt.id)}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:px-4 ${
                    active
                      ? 'bg-[#2B323C] text-[#F3F5F7] shadow-xs'
                      : 'text-[#9AA3AE] hover:text-[#F3F5F7]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="period-select" className="sr-only">
              Reporting period
            </label>
            <select
              id="period-select"
              value={periodFilter}
              onChange={(e) => onChangePeriod(e.target.value as PeriodFilter)}
              className="min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#1B1F24] px-3.5 py-2 text-sm font-medium text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none sm:w-auto"
            >
              {PERIOD_OPTIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Explicit Date Range, Scope & Calculation Basis (Blueprint Page 4 mandate) */}
        <p className="text-xs text-[#9AA3AE]">
          <span className="font-medium text-[#D1D7DF]">{summary.scopeLabel}</span>
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span className="font-medium text-[#D1D7DF]">{summary.dateRangeText}</span>
          <span className="mx-1.5 hidden sm:inline" aria-hidden="true">·</span>
          <span className="block sm:inline">{summary.calculationBasis}</span>
        </p>
      </section>

      {/* Mobile-First Unified Hero Wallet Card (< lg) */}
      <section
        aria-label="Financial summary"
        className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-4 lg:hidden"
      >
        <button
          type="button"
          onClick={() => onNavigateTab('accounts')}
          className="flex w-full items-start justify-between text-left"
        >
          <div>
            <p className="text-xs text-[#9AA3AE]">
              Available Balance ·{' '}
              {summary.scopeFilter === 'all' ? 'All Accounts' : `${summary.scopeLabel}`}
            </p>
            <p className="num mt-1 text-3xl font-bold tracking-tight text-[#F3F5F7]">
              {formatINR(summary.availableBalance)}
            </p>
          </div>
          <span className="mt-1 flex h-8 w-8 items-center justify-center rounded-lg bg-[#22272E] text-[#9AA3AE]">
            <ChevronRight className="h-4 w-4" />
          </span>
        </button>

        <div className="mt-4 grid grid-cols-3 divide-x divide-[#252B33] border-t border-[#252B33] pt-3.5">
          <button
            type="button"
            onClick={() => onDrilldownLedger({type: 'income', status: 'cleared'})}
            className="pr-2 text-left"
          >
            <span className="block text-[11px] text-[#9AA3AE]">Income</span>
            <span className="num mt-0.5 block text-sm font-semibold text-emerald-400">
              {formatINR(summary.income, {compact: summary.income >= 100000})}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onDrilldownLedger({type: 'spending', status: 'cleared'})}
            className="px-2.5 text-left"
          >
            <span className="block text-[11px] text-[#9AA3AE]">Net Spend</span>
            <span className="num mt-0.5 block text-sm font-semibold text-[#F3F5F7]">
              {formatINR(summary.netSpending, {compact: summary.netSpending >= 100000})}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onDrilldownLedger({type: 'all', status: 'cleared'})}
            className="pl-2.5 text-left"
          >
            <span className="block text-[11px] text-[#9AA3AE]">
              {summary.savingsRate === null ? 'Cash Flow' : `Saved ${summary.savingsRate.toFixed(0)}%`}
            </span>
            <span
              className={`num mt-0.5 block text-sm font-semibold ${
                summary.netCashFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatINR(summary.netCashFlow, {
                showSign: true,
                compact: Math.abs(summary.netCashFlow) >= 100000,
              })}
            </span>
          </button>
        </div>
      </section>

      {/* Desktop 4-Column KPI Grid (lg+) */}
      <section aria-label="Financial summary overview" className="hidden lg:grid lg:grid-cols-4 lg:gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('accounts')}
          className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-5 text-left transition-colors hover:border-[#3A424E]"
        >
          <div className="flex items-center justify-between text-xs text-[#9AA3AE]">
            <span>Available Balance</span>
            <ChevronRight className="h-4 w-4 text-[#6B7480]" />
          </div>
          <p className="num mt-2 text-[26px] font-bold tracking-tight text-[#F3F5F7]">
            {formatINR(summary.availableBalance)}
          </p>
          <p className="mt-1.5 text-xs text-[#9AA3AE]">
            {summary.scopeFilter === 'all' ? 'Across active accounts' : `${summary.scopeLabel} accounts`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onDrilldownLedger({type: 'income', status: 'cleared'})}
          className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-5 text-left transition-colors hover:border-[#3A424E]"
        >
          <div className="flex items-center justify-between text-xs text-[#9AA3AE]">
            <span>Total Income</span>
            <ArrowDownLeft className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="num mt-2 text-[26px] font-bold tracking-tight text-emerald-400">
            {formatINR(summary.income)}
          </p>
          <p className="mt-1.5 text-xs text-[#9AA3AE]">{summary.periodLabel}</p>
        </button>

        <button
          type="button"
          onClick={() => onDrilldownLedger({type: 'spending', status: 'cleared'})}
          className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-5 text-left transition-colors hover:border-[#3A424E]"
        >
          <div className="flex items-center justify-between text-xs text-[#9AA3AE]">
            <span>Net Spending</span>
            <ArrowUpRight className="h-4 w-4 text-rose-400" />
          </div>
          <p className="num mt-2 text-[26px] font-bold tracking-tight text-[#F3F5F7]">
            {formatINR(summary.netSpending)}
          </p>
          <p className="mt-1.5 text-xs text-[#9AA3AE]">
            {summary.refunds > 0
              ? `After ${formatINR(summary.refunds)} refund`
              : `${summary.periodLabel}`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onDrilldownLedger({type: 'all', status: 'cleared'})}
          className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-5 text-left transition-colors hover:border-[#3A424E]"
        >
          <div className="flex items-center justify-between text-xs text-[#9AA3AE]">
            <span>Net Cash Flow</span>
            <span className="num text-xs font-medium text-[#D1D7DF]">
              {summary.savingsRate === null ? 'N/A' : `${summary.savingsRate.toFixed(0)}% saved`}
            </span>
          </div>
          <p
            className={`num mt-2 text-[26px] font-bold tracking-tight ${
              summary.netCashFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatINR(summary.netCashFlow, {showSign: true})}
          </p>
          <p className="mt-1.5 text-xs text-[#9AA3AE]">Income minus net spending</p>
        </button>
      </section>

      {/* Pending Items Alert (Blueprint Page 6: Pending shown separately from cleared) */}
      {summary.pendingCount > 0 && (
        <button
          type="button"
          onClick={() => onDrilldownLedger({status: 'pending'})}
          className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-[#1B1F24] px-4 py-3 text-left transition-colors hover:border-amber-500/50"
        >
          <div className="flex items-center gap-3">
            <Clock className="h-4 w-4 shrink-0 text-amber-400" />
            <div className="text-sm">
              <span className="font-medium text-[#F3F5F7]">
                {summary.pendingCount} pending {summary.pendingCount === 1 ? 'item' : 'items'}
              </span>
              <span className="ml-2 text-xs text-[#9AA3AE]">
                {summary.pendingInflow > 0 && `+${formatINR(summary.pendingInflow)} incoming`}
                {summary.pendingInflow > 0 && summary.pendingOutflow > 0 && ' · '}
                {summary.pendingOutflow > 0 && `-${formatINR(summary.pendingOutflow)} outgoing`}
                {' · '}excluded from cleared totals
              </span>
            </div>
          </div>
          <span className="text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0">
            Review
          </span>
        </button>
      )}

      {/* Quick Actions Bar (Simple one-tap phone workflows) */}
      <section aria-label="Quick actions" className="grid grid-cols-3 gap-2.5 sm:flex sm:flex-wrap">
        <button
          type="button"
          onClick={() => onOpenQuickAdd('expense')}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#2A3038] bg-[#1B1F24] px-3 py-2 text-xs font-semibold text-[#F3F5F7] transition-colors hover:border-[#FF7417]/60 hover:bg-[#22272E] whitespace-nowrap sm:px-4 sm:text-sm"
        >
          <ArrowUpRight className="h-4 w-4 shrink-0 text-[#FF7417]" />
          <span>Add Expense</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenQuickAdd('income')}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#2A3038] bg-[#1B1F24] px-3 py-2 text-xs font-semibold text-[#F3F5F7] transition-colors hover:bg-[#22272E] whitespace-nowrap sm:px-4 sm:text-sm"
        >
          <ArrowDownLeft className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>Add Income</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenQuickAdd('transfer')}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#2A3038] bg-[#1B1F24] px-3 py-2 text-xs font-semibold text-[#F3F5F7] transition-colors hover:bg-[#22272E] whitespace-nowrap sm:px-4 sm:text-sm"
        >
          <ArrowLeftRight className="h-4 w-4 shrink-0 text-sky-400" />
          <span>Transfer</span>
        </button>
      </section>

      {/* Charts Row: Trend + Top Categories */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-4 sm:p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#F3F5F7]">6-Month Cash Flow Trend</h2>
            <span className="text-xs text-[#9AA3AE]">{summary.scopeLabel}</span>
          </div>
          <SpendingTrendChart data={monthlyTrend} />
        </div>

        <div className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-4 sm:p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#F3F5F7]">Top Categories</h2>
            <span className="text-xs text-[#9AA3AE]">Tap to drill down</span>
          </div>
          <CategoryDonutChart
            items={categoryBreakdown}
            totalSpending={summary.netSpending}
            onSelectCategory={(categoryId) =>
              onDrilldownLedger({type: 'spending', categoryId, status: 'cleared'})
            }
          />
        </div>
      </section>

      {/* Bottom Operational Row: Recent Activity + Monthly Budgets */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Recent Activity */}
        <div className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-4 sm:p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#F3F5F7]">Recent Activity</h2>
            <button
              type="button"
              onClick={() => onDrilldownLedger({type: 'all', status: 'all'})}
              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[#FF7417] hover:text-[#FF8838]"
            >
              <span>Full ledger</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[#D1D7DF]">No transactions in this scope and period.</p>
              <button
                type="button"
                onClick={() => onOpenQuickAdd('expense')}
                className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#FF7417] px-4 py-2 text-sm font-semibold text-[#111316]"
              >
                <Plus className="h-4 w-4" />
                <span>Log first entry</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#252B33]">
              {recentTransactions.map((tx) => {
                const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
                const acc = accountMap.get(tx.fromAccountId ?? tx.accountId);
                const toAcc = tx.toAccountId ? accountMap.get(tx.toAccountId) : undefined;
                const scopeInfo = SCOPE_META[tx.scopeId];

                const title =
                  tx.type === 'transfer'
                    ? `${acc?.name ?? 'Account'} → ${toAcc?.name ?? 'Account'}`
                    : tx.counterparty || cat?.name || 'Transaction';

                const isPositive =
                  tx.type === 'income' ||
                  tx.type === 'refund' ||
                  (tx.type === 'adjustment' && tx.adjustmentDirection !== 'debit');

                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    className="flex min-h-[60px] w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-[#22272E]/60 -mx-2 px-2 rounded-lg"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#22272E] text-[#D1D7DF]">
                        {tx.type === 'income' && (
                          <ArrowDownLeft className="h-4 w-4 text-emerald-400" />
                        )}
                        {tx.type === 'expense' && (
                          <ArrowUpRight className="h-4 w-4 text-rose-400" />
                        )}
                        {tx.type === 'transfer' && (
                          <ArrowLeftRight className="h-4 w-4 text-sky-400" />
                        )}
                        {tx.type === 'refund' && (
                          <RotateCcw className="h-4 w-4 text-emerald-400" />
                        )}
                        {tx.type === 'adjustment' && (
                          <SlidersHorizontal className="h-4 w-4 text-amber-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#F3F5F7]">{title}</p>
                        <p className="mt-0.5 truncate text-xs text-[#9AA3AE]">
                          <span>{formatShortDate(tx.date)}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>{cat?.name ?? (tx.type === 'transfer' ? 'Transfer' : 'Adjustment')}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span style={{color: scopeInfo.color}}>{scopeInfo.short}</span>
                          {tx.status !== 'cleared' && (
                            <>
                              <span className="mx-1.5" aria-hidden="true">·</span>
                              <span className="text-amber-300 capitalize">{tx.status}</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p
                        className={`num text-sm font-semibold ${
                          tx.type === 'transfer'
                            ? 'text-sky-400'
                            : isPositive
                              ? 'text-emerald-400'
                              : 'text-[#F3F5F7]'
                        }`}
                      >
                        {tx.type === 'transfer'
                          ? formatINR(tx.amount)
                          : `${isPositive ? '+' : '-'}${formatINR(tx.amount)}`}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#7D8794]">
                        {PAYMENT_METHOD_LABELS[tx.paymentMethod]}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Monthly Budget Health */}
        <div className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-4 sm:p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#F3F5F7]">Budget Health</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('plan', 'budgets')}
              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[#FF7417] hover:text-[#FF8838]"
            >
              <span>Manage</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {budgetStatuses.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[#D1D7DF]">No budgets set for this scope.</p>
              <button
                type="button"
                onClick={() => onNavigateTab('plan', 'budgets')}
                className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#2A3038] bg-[#22272E] px-4 py-2 text-sm font-medium text-[#F3F5F7] hover:bg-[#2B313A]"
              >
                Create monthly limit
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {budgetStatuses.map((b) => {
                const barWidth = Math.min(100, b.percentUsed);
                const barColor =
                  b.health === 'over'
                    ? '#EF4444'
                    : b.health === 'warning'
                      ? '#F59E0B'
                      : '#22C55E';

                return (
                  <button
                    key={b.budget.id}
                    type="button"
                    onClick={() =>
                      onDrilldownLedger({
                        type: 'spending',
                        categoryId: b.budget.categoryId,
                        status: 'cleared',
                      })
                    }
                    className="block w-full rounded-lg p-1.5 text-left transition-colors hover:bg-[#22272E]/60"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-medium text-[#F3F5F7]">
                        {b.categoryName}
                      </span>
                      <span className="num shrink-0 text-xs text-[#9AA3AE]">
                        <strong className="text-[#F3F5F7]">{formatINR(b.spent)}</strong> /{' '}
                        {formatINR(b.budget.limitAmount)}
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#22272E]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{width: `${barWidth}%`, backgroundColor: barColor}}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-[#9AA3AE]">
                      <span>{SCOPE_META[b.budget.scopeId].label}</span>
                      <span
                        className={`num font-medium ${
                          b.health === 'over'
                            ? 'text-rose-400'
                            : b.health === 'warning'
                              ? 'text-amber-300'
                              : 'text-emerald-400'
                        }`}
                      >
                        {b.remaining >= 0
                          ? `${formatINR(b.remaining)} left`
                          : `${formatINR(Math.abs(b.remaining))} over`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
