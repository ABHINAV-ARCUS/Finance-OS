import React, {useMemo, useState} from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Download,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  FinanceState,
  LedgerDrilldownFilter,
  PeriodFilter,
  ScopeFilter,
  Transaction,
  TransactionStatus,
  TransactionType,
} from '../types/finance';
import {
  exportTransactionsToCSV,
  formatINR,
  formatShortDate,
  fromPaise,
  getPeriodBounds,
  isDateInPeriod,
  PAYMENT_METHOD_LABELS,
  SCOPE_META,
  toPaise,
} from '../lib/financeEngine';
import {downloadTextFile} from '../lib/storage';

interface LedgerViewProps {
  state: FinanceState;
  scopeFilter: ScopeFilter;
  periodFilter: PeriodFilter;
  activeFilter: LedgerDrilldownFilter;
  onChangeScope: (scope: ScopeFilter) => void;
  onChangePeriod: (period: PeriodFilter) => void;
  onChangeFilter: (filter: LedgerDrilldownFilter) => void;
  onOpenQuickAdd: (defaultType?: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onMarkCleared: (txId: string) => void;
  onNotify: (msg: string) => void;
}

export const LedgerView: React.FC<LedgerViewProps> = ({
  state,
  scopeFilter,
  periodFilter,
  activeFilter,
  onChangeScope,
  onChangePeriod,
  onChangeFilter,
  onOpenQuickAdd,
  onEditTransaction,
  onMarkCleared,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const accountMap = useMemo(
    () => new Map(state.accounts.map((a) => [a.id, a])),
    [state.accounts],
  );
  const categoryMap = useMemo(
    () => new Map(state.categories.map((c) => [c.id, c])),
    [state.categories],
  );

  const periodBounds = getPeriodBounds(periodFilter);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.transactions
      .filter((tx) => {
        if (scopeFilter !== 'all' && tx.scopeId !== scopeFilter) return false;
        if (!isDateInPeriod(tx.date, periodBounds)) return false;

        if (activeFilter.type && activeFilter.type !== 'all') {
          if (activeFilter.type === 'spending') {
            if (tx.type !== 'expense' && tx.type !== 'refund') return false;
          } else if (tx.type !== activeFilter.type) {
            return false;
          }
        }

        if (activeFilter.status && activeFilter.status !== 'all') {
          if (tx.status !== activeFilter.status) return false;
        }

        if (activeFilter.categoryId && tx.categoryId !== activeFilter.categoryId) {
          return false;
        }

        if (activeFilter.accountId) {
          const matchesAcc =
            tx.accountId === activeFilter.accountId ||
            tx.fromAccountId === activeFilter.accountId ||
            tx.toAccountId === activeFilter.accountId;
          if (!matchesAcc) return false;
        }

        if (q) {
          const catName = tx.categoryId ? categoryMap.get(tx.categoryId)?.name ?? '' : '';
          const accName = accountMap.get(tx.accountId)?.name ?? '';
          const haystack = `${tx.counterparty ?? ''} ${tx.notes ?? ''} ${catName} ${accName} ${tx.type} ${tx.paymentMethod}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }

        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [state.transactions, scopeFilter, periodBounds, activeFilter, searchQuery, categoryMap, accountMap]);

  const filteredTotals = useMemo(() => {
    let inPaise = 0;
    let outPaise = 0;
    for (const tx of filteredTransactions) {
      if (tx.status !== 'cleared') continue;
      if (tx.type === 'transfer') continue;
      const amt = toPaise(tx.amount);
      if (tx.type === 'income') inPaise += amt;
      else if (tx.type === 'expense') outPaise += amt;
      else if (tx.type === 'refund') outPaise -= amt;
    }
    return {
      income: fromPaise(inPaise),
      netSpending: fromPaise(Math.max(0, outPaise)),
    };
  }, [filteredTransactions]);

  const hasExtraFilter = Boolean(
    (activeFilter.type && activeFilter.type !== 'all') ||
      (activeFilter.status && activeFilter.status !== 'all') ||
      activeFilter.categoryId ||
      activeFilter.accountId ||
      searchQuery.trim(),
  );

  const handleExportCSV = () => {
    const csv = exportTransactionsToCSV(filteredTransactions, state.accounts, state.categories);
    downloadTextFile(`finance-os-ledger-${periodBounds.activeMonthKey}.csv`, csv, 'text/csv;charset=utf-8;');
    onNotify(`Exported ${filteredTransactions.length} transactions to CSV`);
  };

  return (
    <div className="space-y-4">
      {/* Search + Primary Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7D8794]" />
          <input
            type="search"
            aria-label="Search transactions"
            placeholder="Search merchant, note, category, or UPI..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#1B1F24] pl-10 pr-4 text-sm text-[#F3F5F7] placeholder:text-[#7D8794] focus:border-[#FF7417] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2A3038] bg-[#1B1F24] px-3.5 py-2 text-xs font-semibold text-[#D1D7DF] transition-colors hover:bg-[#22272E] hover:text-white whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4 text-[#FF7417]" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Row */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <select
          aria-label="Filter by scope"
          value={scopeFilter}
          onChange={(e) => onChangeScope(e.target.value as ScopeFilter)}
          className="min-h-[42px] rounded-xl border border-[#2A3038] bg-[#1B1F24] px-3 py-1.5 text-xs font-medium text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
        >
          <option value="all">All Scopes</option>
          <option value="personal">Personal</option>
          <option value="business">Business</option>
          <option value="family">Family</option>
        </select>

        <select
          aria-label="Filter by period"
          value={periodFilter}
          onChange={(e) => onChangePeriod(e.target.value as PeriodFilter)}
          className="min-h-[42px] rounded-xl border border-[#2A3038] bg-[#1B1F24] px-3 py-1.5 text-xs font-medium text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
        >
          <option value="this_month">This Month</option>
          <option value="last_month">Last Month</option>
          <option value="last_3_months">Last 3 Months</option>
          <option value="all_time">All Time</option>
        </select>

        <select
          aria-label="Filter by transaction type"
          value={activeFilter.type ?? 'all'}
          onChange={(e) =>
            onChangeFilter({
              ...activeFilter,
              type: e.target.value as LedgerDrilldownFilter['type'],
            })
          }
          className="min-h-[42px] rounded-xl border border-[#2A3038] bg-[#1B1F24] px-3 py-1.5 text-xs font-medium text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
        >
          <option value="all">All Types</option>
          <option value="spending">Net Spending (Exp + Ref)</option>
          <option value="expense">Expenses</option>
          <option value="income">Income</option>
          <option value="transfer">Transfers</option>
          <option value="refund">Refunds</option>
          <option value="adjustment">Adjustments</option>
        </select>

        <select
          aria-label="Filter by status"
          value={activeFilter.status ?? 'all'}
          onChange={(e) =>
            onChangeFilter({
              ...activeFilter,
              status: e.target.value as TransactionStatus | 'all',
            })
          }
          className="min-h-[42px] rounded-xl border border-[#2A3038] bg-[#1B1F24] px-3 py-1.5 text-xs font-medium text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="cleared">Cleared</option>
          <option value="pending">Pending</option>
          <option value="planned">Planned</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <select
          aria-label="Filter by account"
          value={activeFilter.accountId ?? ''}
          onChange={(e) =>
            onChangeFilter({
              ...activeFilter,
              accountId: e.target.value || undefined,
            })
          }
          className="min-h-[42px] rounded-xl border border-[#2A3038] bg-[#1B1F24] px-3 py-1.5 text-xs font-medium text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
        >
          <option value="">All Accounts</option>
          {state.accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>

        {hasExtraFilter && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              onChangeFilter({type: 'all', status: 'all'});
            }}
            className="inline-flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-[#2A3038] bg-[#22272E] px-3 py-1.5 text-xs font-medium text-[#D1D7DF] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
            <span>Clear filters</span>
          </button>
        )}
      </div>

      {/* Active Category Indicator (if drilled down) & Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2A3038] bg-[#1B1F24] px-4 py-2.5 text-xs text-[#9AA3AE]">
        <div>
          <span className="num font-semibold text-[#F3F5F7]">{filteredTransactions.length}</span>{' '}
          {filteredTransactions.length === 1 ? 'record' : 'records'}
          <span className="mx-1.5" aria-hidden="true">·</span>
          <span>{periodBounds.rangeText}</span>
          {activeFilter.categoryId && (
            <>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="font-medium text-[#FF7417]">
                Category: {categoryMap.get(activeFilter.categoryId)?.name ?? 'Selected'}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span>
            Cleared In:{' '}
            <strong className="num text-emerald-400">{formatINR(filteredTotals.income)}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Net Out:{' '}
            <strong className="num text-[#F3F5F7]">{formatINR(filteredTotals.netSpending)}</strong>
          </span>
        </div>
      </div>

      {/* Ledger List / Table */}
      <div className="overflow-hidden rounded-2xl border border-[#2A3038] bg-[#1B1F24]">
        {filteredTransactions.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#F3F5F7]">No matching transactions</p>
            <p className="mt-1 text-xs text-[#9AA3AE]">
              Try widening the date range, clearing filters, or adding a new entry.
            </p>
            <button
              type="button"
              onClick={() => onOpenQuickAdd('expense')}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF7417] px-4 py-2 text-sm font-semibold text-[#111316]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Transaction</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#252B33]">
            {filteredTransactions.map((tx) => {
              const cat = tx.categoryId ? categoryMap.get(tx.categoryId) : undefined;
              const acc = accountMap.get(tx.fromAccountId ?? tx.accountId);
              const toAcc = tx.toAccountId ? accountMap.get(tx.toAccountId) : undefined;
              const scopeInfo = SCOPE_META[tx.scopeId];

              const isPositive =
                tx.type === 'income' ||
                tx.type === 'refund' ||
                (tx.type === 'adjustment' && tx.adjustmentDirection !== 'debit');

              const title =
                tx.type === 'transfer'
                  ? `${acc?.name ?? 'Account'} → ${toAcc?.name ?? 'Account'}`
                  : tx.counterparty || cat?.name || 'Transaction';

              return (
                <div
                  key={tx.id}
                  className={`flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[#22272E]/60 ${
                    tx.status === 'cancelled' ? 'opacity-55' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#22272E]">
                      {tx.type === 'income' && (
                        <ArrowDownLeft className="h-4 w-4 text-emerald-400" />
                      )}
                      {tx.type === 'expense' && <ArrowUpRight className="h-4 w-4 text-rose-400" />}
                      {tx.type === 'transfer' && (
                        <ArrowLeftRight className="h-4 w-4 text-sky-400" />
                      )}
                      {tx.type === 'refund' && <RotateCcw className="h-4 w-4 text-emerald-400" />}
                      {tx.type === 'adjustment' && (
                        <SlidersHorizontal className="h-4 w-4 text-amber-400" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <p className="truncate text-sm font-medium text-[#F3F5F7]">{title}</p>
                        {tx.notes && (
                          <span className="hidden truncate text-xs text-[#7D8794] md:inline">
                            — {tx.notes}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#9AA3AE]">
                        <span className="num">{formatShortDate(tx.date)}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>
                          {cat?.name ?? (tx.type === 'transfer' ? 'Transfer' : 'Adjustment')}
                        </span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span style={{color: scopeInfo.color}}>{scopeInfo.short}</span>
                        <span className="mx-1.5 hidden sm:inline" aria-hidden="true">·</span>
                        <span className="hidden sm:inline">
                          {acc?.name ?? 'Account'} ({PAYMENT_METHOD_LABELS[tx.paymentMethod]})
                        </span>
                        {tx.status !== 'cleared' && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span className="font-medium text-amber-300 capitalize">
                              {tx.status}
                            </span>
                          </>
                        )}
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-2.5">
                    {tx.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => onMarkCleared(tx.id)}
                        aria-label={`Mark ${title} as cleared`}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Clear</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      className="text-right"
                    >
                      <p
                        className={`num text-sm font-semibold ${
                          tx.status === 'cancelled'
                            ? 'line-through text-[#7D8794]'
                            : tx.type === 'transfer'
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
                      <p className="mt-0.5 text-[11px] text-[#7D8794] capitalize">{tx.type}</p>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
