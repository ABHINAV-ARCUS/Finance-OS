import type {
  Account,
  AdjustmentDirection,
  AuditEvent,
  Budget,
  Category,
  FinanceState,
  PaymentMethod,
  PeriodFilter,
  ReconciliationSnapshot,
  ScopeFilter,
  ScopeId,
  Transaction,
  TransactionStatus,
  TransactionType,
} from '../types/finance';

export const SCOPE_META: Record<ScopeId, {label: string; color: string; short: string}> = {
  personal: {label: 'Personal', color: '#22C55E', short: 'Personal'},
  business: {label: 'Business', color: '#3B82F6', short: 'Business'},
  family: {label: 'Family', color: '#A855F7', short: 'Family'},
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  upi: 'UPI',
  bank_transfer: 'Bank Transfer',
  debit_card: 'Debit Card',
  credit_card: 'Credit Card',
  cash: 'Cash',
  other: 'Other',
};

export const ACCOUNT_TYPE_LABELS: Record<Account['type'], string> = {
  bank: 'Bank Account',
  wallet: 'Wallet',
  cash: 'Cash',
  credit_card: 'Credit Card',
  deposit: 'Deposit',
};

/** Convert rupee amount to integer paise to prevent floating-point drift. */
export function toPaise(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

/** Convert integer paise back to rupee decimal. */
export function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

/** Format rupee values cleanly in Indian numbering system (e.g. ₹1,25,400). */
export function formatINR(
  amount: number,
  options?: {compact?: boolean; showSign?: boolean; decimals?: boolean},
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const isNeg = safe < 0;
  const abs = Math.abs(safe);
  const sign = isNeg ? '-' : options?.showSign && safe > 0 ? '+' : '';

  if (options?.compact) {
    if (abs >= 10000000) {
      return `${sign}₹${(abs / 10000000).toFixed(2)}Cr`;
    }
    if (abs >= 100000) {
      return `${sign}₹${(abs / 100000).toFixed(2)}L`;
    }
    if (abs >= 1000) {
      const k = abs / 1000;
      return `${sign}₹${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`;
    }
  }

  const hasFraction = Math.abs(Math.round(abs * 100) % 100) > 0;
  const showDecimals = options?.decimals ?? hasFraction;

  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(abs);

  return `${sign}₹${formatted}`;
}

export function getMonthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getTodayISO(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const d = String(referenceDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const date = new Date(Number(yStr), Number(mStr) - 1 + deltaMonths, 1);
  return getMonthKey(date);
}

export function formatMonthLabel(monthKey: string, short = false): string {
  const [yStr, mStr] = monthKey.split('-');
  const date = new Date(Number(yStr), Number(mStr) - 1, 1);
  return date.toLocaleDateString('en-IN', {
    month: short ? 'short' : 'long',
    year: short ? undefined : 'numeric',
  });
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-IN', {day: 'numeric', month: 'short'});
}

export interface PeriodBounds {
  label: string;
  rangeText: string;
  startDate: string | null; // YYYY-MM-DD inclusive
  endDate: string | null; // YYYY-MM-DD inclusive
  activeMonthKey: string; // YYYY-MM used for monthly budgets
}

export function getPeriodBounds(
  period: PeriodFilter,
  referenceDate: Date = new Date(),
): PeriodBounds {
  const currentMonthKey = getMonthKey(referenceDate);
  const [y, m] = currentMonthKey.split('-').map(Number);

  if (period === 'this_month') {
    const lastDay = new Date(y, m, 0).getDate();
    return {
      label: formatMonthLabel(currentMonthKey),
      rangeText: `1–${lastDay} ${formatMonthLabel(currentMonthKey, true)} ${y}`,
      startDate: `${currentMonthKey}-01`,
      endDate: `${currentMonthKey}-${String(lastDay).padStart(2, '0')}`,
      activeMonthKey: currentMonthKey,
    };
  }

  if (period === 'last_month') {
    const prevKey = shiftMonthKey(currentMonthKey, -1);
    const [py, pm] = prevKey.split('-').map(Number);
    const lastDay = new Date(py, pm, 0).getDate();
    return {
      label: formatMonthLabel(prevKey),
      rangeText: `1–${lastDay} ${formatMonthLabel(prevKey, true)} ${py}`,
      startDate: `${prevKey}-01`,
      endDate: `${prevKey}-${String(lastDay).padStart(2, '0')}`,
      activeMonthKey: prevKey,
    };
  }

  if (period === 'last_3_months') {
    const startKey = shiftMonthKey(currentMonthKey, -2);
    const lastDay = new Date(y, m, 0).getDate();
    return {
      label: 'Last 3 Months',
      rangeText: `${formatMonthLabel(startKey, true)} – ${formatMonthLabel(currentMonthKey, true)} ${y}`,
      startDate: `${startKey}-01`,
      endDate: `${currentMonthKey}-${String(lastDay).padStart(2, '0')}`,
      activeMonthKey: currentMonthKey,
    };
  }

  return {
    label: 'All Time',
    rangeText: 'Full ledger history',
    startDate: null,
    endDate: null,
    activeMonthKey: currentMonthKey,
  };
}

export function isDateInPeriod(date: string, bounds: PeriodBounds): boolean {
  if (bounds.startDate && date < bounds.startDate) return false;
  if (bounds.endDate && date > bounds.endDate) return false;
  return true;
}

export interface TransactionValidationInput {
  amount: number;
  date: string;
  type: TransactionType;
  scopeId: ScopeId;
  categoryId?: string;
  accountId: string;
  fromAccountId?: string;
  toAccountId?: string;
  notes?: string;
}

export function validateTransactionInput(
  input: TransactionValidationInput,
): {valid: boolean; errors: string[]} {
  const errors: string[] = [];

  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    errors.push('Enter a positive amount greater than ₹0.');
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    errors.push('Choose a valid transaction date.');
  }

  if (input.type === 'transfer') {
    if (!input.fromAccountId || !input.toAccountId) {
      errors.push('Select both From and To accounts for a transfer.');
    } else if (input.fromAccountId === input.toAccountId) {
      errors.push('Transfer From and To accounts must be different.');
    }
  } else {
    if (!input.accountId) {
      errors.push('Select an account for this transaction.');
    }
  }

  if (
    (input.type === 'expense' || input.type === 'income' || input.type === 'refund') &&
    !input.categoryId
  ) {
    errors.push('Choose a category so reports and budgets stay accurate.');
  }

  if (input.type === 'adjustment' && (!input.notes || input.notes.trim().length < 3)) {
    errors.push('Adjustments require a brief reason in notes for auditability.');
  }

  return {valid: errors.length === 0, errors};
}

/**
 * Signed cash impact (in paise) of a single cleared transaction on a specific account.
 * Planned, pending, and cancelled transactions never change settled account balances.
 */
export function getTransactionAccountDeltaPaise(tx: Transaction, accountId: string): number {
  if (tx.status !== 'cleared') return 0;
  const amountPaise = toPaise(Math.abs(tx.amount));

  if (tx.type === 'transfer') {
    if (tx.fromAccountId === accountId && tx.toAccountId !== accountId) {
      return -amountPaise;
    }
    if (tx.toAccountId === accountId && tx.fromAccountId !== accountId) {
      return amountPaise;
    }
    return 0;
  }

  if (tx.accountId !== accountId) return 0;

  switch (tx.type) {
    case 'income':
    case 'refund':
      return amountPaise;
    case 'expense':
      return -amountPaise;
    case 'adjustment':
      return tx.adjustmentDirection === 'debit' ? -amountPaise : amountPaise;
    default:
      return 0;
  }
}

/**
 * Account balance calculation per Blueprint Page 8:
 * "Last reconciled balance plus eligible cleared movements since reconciliation;
 *  avoid double-counting opening balance."
 */
export function calculateAccountBalance(account: Account, transactions: Transaction[]): number {
  const sortedSnapshots = [...account.reconciliations].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  );
  const latest = sortedSnapshots[sortedSnapshots.length - 1];

  let balancePaise = toPaise(latest ? latest.statementBalance : account.openingBalance);

  for (const tx of transactions) {
    if (tx.status !== 'cleared') continue;
    if (latest) {
      // Only include movements strictly after the reconciliation snapshot timestamp/date
      const isAfterDate = tx.date > latest.date;
      const isSameDayAfterSnapshot = tx.date === latest.date && tx.createdAt > latest.createdAt;
      if (!isAfterDate && !isSameDayAfterSnapshot) continue;
    }
    balancePaise += getTransactionAccountDeltaPaise(tx, account.id);
  }

  return fromPaise(balancePaise);
}

export function getScopeAccounts(accounts: Account[], scopeFilter: ScopeFilter): Account[] {
  const active = accounts.filter((a) => a.active);
  if (scopeFilter === 'all') return active;
  return active.filter((a) => a.ownerScope === scopeFilter || a.ownerScope === 'shared');
}

export interface DashboardSummary {
  scopeFilter: ScopeFilter;
  scopeLabel: string;
  periodFilter: PeriodFilter;
  periodLabel: string;
  dateRangeText: string;
  calculationBasis: string;
  availableBalance: number;
  income: number;
  grossExpenses: number;
  refunds: number;
  netSpending: number;
  netCashFlow: number;
  savingsRate: number | null;
  pendingInflow: number;
  pendingOutflow: number;
  pendingCount: number;
  clearedCount: number;
  transferCount: number;
}

export function calculateDashboardSummary(
  state: FinanceState,
  scopeFilter: ScopeFilter,
  periodFilter: PeriodFilter,
  referenceDate: Date = new Date(),
): DashboardSummary {
  const bounds = getPeriodBounds(periodFilter, referenceDate);

  const scopeAccounts = getScopeAccounts(state.accounts, scopeFilter);
  const availableBalancePaise = scopeAccounts.reduce(
    (sum, acc) => sum + toPaise(calculateAccountBalance(acc, state.transactions)),
    0,
  );

  let incomePaise = 0;
  let grossExpensePaise = 0;
  let refundsPaise = 0;
  let pendingInflowPaise = 0;
  let pendingOutflowPaise = 0;
  let pendingCount = 0;
  let clearedCount = 0;
  let transferCount = 0;

  for (const tx of state.transactions) {
    if (scopeFilter !== 'all' && tx.scopeId !== scopeFilter) continue;
    if (!isDateInPeriod(tx.date, bounds)) continue;

    // Planned and cancelled items never affect actual cash totals
    if (tx.status === 'planned' || tx.status === 'cancelled') continue;

    const amt = toPaise(Math.abs(tx.amount));

    if (tx.status === 'pending') {
      pendingCount += 1;
      if (tx.type === 'income' || tx.type === 'refund') {
        pendingInflowPaise += amt;
      } else if (tx.type === 'expense') {
        pendingOutflowPaise += amt;
      }
      continue;
    }

    // Cleared transactions only
    clearedCount += 1;
    if (tx.type === 'transfer') {
      // Transfers NEVER change income or expenses
      transferCount += 1;
      continue;
    }
    if (tx.type === 'income') {
      incomePaise += amt;
    } else if (tx.type === 'expense') {
      grossExpensePaise += amt;
    } else if (tx.type === 'refund') {
      // Refunds reduce net spending; never inflate ordinary income
      refundsPaise += amt;
    }
    // Adjustments are shown separately in reconciliation/audit, not counted as ordinary income/expense
  }

  const netSpendingPaise = Math.max(0, grossExpensePaise - refundsPaise);
  const netCashFlowPaise = incomePaise - netSpendingPaise;
  const savingsRate =
    incomePaise > 0
      ? Math.round(((incomePaise - netSpendingPaise) / incomePaise) * 1000) / 10
      : null;

  const scopeLabel = scopeFilter === 'all' ? 'All Scopes' : SCOPE_META[scopeFilter].label;

  return {
    scopeFilter,
    scopeLabel,
    periodFilter,
    periodLabel: bounds.label,
    dateRangeText: bounds.rangeText,
    calculationBasis: 'Cleared ledger only · transfers excluded · refunds net against spending',
    availableBalance: fromPaise(availableBalancePaise),
    income: fromPaise(incomePaise),
    grossExpenses: fromPaise(grossExpensePaise),
    refunds: fromPaise(refundsPaise),
    netSpending: fromPaise(netSpendingPaise),
    netCashFlow: fromPaise(netCashFlowPaise),
    savingsRate,
    pendingInflow: fromPaise(pendingInflowPaise),
    pendingOutflow: fromPaise(pendingOutflowPaise),
    pendingCount,
    clearedCount,
    transferCount,
  };
}

export interface CategorySpendItem {
  categoryId: string;
  name: string;
  color: string;
  grossAmount: number;
  refundAmount: number;
  netAmount: number;
  sharePercent: number;
}

export function calculateCategoryBreakdown(
  state: FinanceState,
  scopeFilter: ScopeFilter,
  periodFilter: PeriodFilter,
  referenceDate: Date = new Date(),
): CategorySpendItem[] {
  const bounds = getPeriodBounds(periodFilter, referenceDate);
  const categoryMap = new Map(state.categories.map((c) => [c.id, c]));
  const bucket = new Map<string, {gross: number; refund: number}>();

  for (const tx of state.transactions) {
    if (tx.status !== 'cleared') continue;
    if (scopeFilter !== 'all' && tx.scopeId !== scopeFilter) continue;
    if (!isDateInPeriod(tx.date, bounds)) continue;
    if (tx.type !== 'expense' && tx.type !== 'refund') continue;

    const catId = tx.categoryId || 'uncategorized';
    const current = bucket.get(catId) ?? {gross: 0, refund: 0};
    const amt = toPaise(Math.abs(tx.amount));
    if (tx.type === 'expense') current.gross += amt;
    if (tx.type === 'refund') current.refund += amt;
    bucket.set(catId, current);
  }

  const rows: CategorySpendItem[] = [];
  let totalNetPaise = 0;

  for (const [catId, vals] of bucket.entries()) {
    const netPaise = Math.max(0, vals.gross - vals.refund);
    if (netPaise === 0) continue;
    totalNetPaise += netPaise;
    const cat = categoryMap.get(catId);
    rows.push({
      categoryId: catId,
      name: cat?.name ?? 'Uncategorized',
      color: cat?.color ?? '#64748B',
      grossAmount: fromPaise(vals.gross),
      refundAmount: fromPaise(vals.refund),
      netAmount: fromPaise(netPaise),
      sharePercent: 0,
    });
  }

  rows.sort((a, b) => b.netAmount - a.netAmount);
  for (const row of rows) {
    row.sharePercent =
      totalNetPaise > 0 ? Math.round((toPaise(row.netAmount) / totalNetPaise) * 1000) / 10 : 0;
  }

  return rows;
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  income: number;
  netSpending: number;
  netCashFlow: number;
}

export function calculateMonthlyTrend(
  state: FinanceState,
  scopeFilter: ScopeFilter,
  referenceDate: Date = new Date(),
  monthsCount = 6,
): MonthlyTrendPoint[] {
  const currentMonth = getMonthKey(referenceDate);
  const points: MonthlyTrendPoint[] = [];

  for (let i = monthsCount - 1; i >= 0; i--) {
    const key = shiftMonthKey(currentMonth, -i);
    let incomePaise = 0;
    let expensePaise = 0;
    let refundPaise = 0;

    for (const tx of state.transactions) {
      if (tx.status !== 'cleared') continue;
      if (scopeFilter !== 'all' && tx.scopeId !== scopeFilter) continue;
      if (!tx.date.startsWith(key)) continue;

      const amt = toPaise(Math.abs(tx.amount));
      if (tx.type === 'income') incomePaise += amt;
      else if (tx.type === 'expense') expensePaise += amt;
      else if (tx.type === 'refund') refundPaise += amt;
    }

    const netSpendPaise = Math.max(0, expensePaise - refundPaise);
    points.push({
      monthKey: key,
      label: formatMonthLabel(key, true),
      income: fromPaise(incomePaise),
      netSpending: fromPaise(netSpendPaise),
      netCashFlow: fromPaise(incomePaise - netSpendPaise),
    });
  }

  return points;
}

export interface BudgetStatusItem {
  budget: Budget;
  categoryName: string;
  categoryColor: string;
  spent: number;
  remaining: number;
  percentUsed: number;
  health: 'healthy' | 'warning' | 'over';
}

export function calculateBudgetStatuses(
  state: FinanceState,
  scopeFilter: ScopeFilter,
  monthKey: string,
): BudgetStatusItem[] {
  const catMap = new Map(state.categories.map((c) => [c.id, c]));
  const matchingBudgets = state.budgets.filter(
    (b) => b.period === monthKey && (scopeFilter === 'all' || b.scopeId === scopeFilter),
  );

  return matchingBudgets.map((budget) => {
    let grossPaise = 0;
    let refundPaise = 0;

    for (const tx of state.transactions) {
      if (tx.status !== 'cleared') continue;
      if (tx.scopeId !== budget.scopeId) continue;
      if (tx.categoryId !== budget.categoryId) continue;
      if (!tx.date.startsWith(budget.period)) continue;

      const amt = toPaise(Math.abs(tx.amount));
      if (tx.type === 'expense') grossPaise += amt;
      if (tx.type === 'refund') refundPaise += amt;
    }

    const spentPaise = Math.max(0, grossPaise - refundPaise);
    const limitPaise = toPaise(budget.limitAmount);
    const remainingPaise = limitPaise - spentPaise;
    const percentUsed =
      limitPaise > 0 ? Math.round((spentPaise / limitPaise) * 1000) / 10 : 0;

    let health: BudgetStatusItem['health'] = 'healthy';
    if (spentPaise > limitPaise) health = 'over';
    else if (percentUsed >= 80) health = 'warning';

    const cat = catMap.get(budget.categoryId);
    return {
      budget,
      categoryName: cat?.name ?? 'Category',
      categoryColor: cat?.color ?? '#FF7417',
      spent: fromPaise(spentPaise),
      remaining: fromPaise(remainingPaise),
      percentUsed,
      health,
    };
  });
}

export interface BudgetChartRow {
  budgetId: string;
  categoryId: string;
  categoryName: string;
  shortName: string;
  scopeLabel: string;
  limit: number;
  spent: number;
  remaining: number;
  percentUsed: number;
  health: 'healthy' | 'warning' | 'over';
}

export interface BudgetChartSummary {
  rows: BudgetChartRow[];
  totalLimit: number;
  totalSpent: number;
  totalRemaining: number;
  overallPercent: number;
}

export function buildBudgetChartData(statuses: BudgetStatusItem[]): BudgetChartSummary {
  let totalLimitPaise = 0;
  let totalSpentPaise = 0;

  const rows: BudgetChartRow[] = statuses.map((item) => {
    totalLimitPaise += toPaise(item.budget.limitAmount);
    totalSpentPaise += toPaise(item.spent);

    const words = item.categoryName.split(/\s+/);
    const shortName =
      item.categoryName.length <= 12
        ? item.categoryName
        : words[0].length <= 11
          ? words[0]
          : `${item.categoryName.slice(0, 10)}…`;

    return {
      budgetId: item.budget.id,
      categoryId: item.budget.categoryId,
      categoryName: item.categoryName,
      shortName,
      scopeLabel: SCOPE_META[item.budget.scopeId].label,
      limit: item.budget.limitAmount,
      spent: item.spent,
      remaining: item.remaining,
      percentUsed: item.percentUsed,
      health: item.health,
    };
  });

  const totalRemainingPaise = totalLimitPaise - totalSpentPaise;
  const overallPercent =
    totalLimitPaise > 0 ? Math.round((totalSpentPaise / totalLimitPaise) * 1000) / 10 : 0;

  return {
    rows,
    totalLimit: fromPaise(totalLimitPaise),
    totalSpent: fromPaise(totalSpentPaise),
    totalRemaining: fromPaise(totalRemainingPaise),
    overallPercent,
  };
}

export interface ReconciliationResult {
  updatedAccount: Account;
  snapshot: ReconciliationSnapshot;
  adjustmentTx: Transaction | null;
  auditEvent: AuditEvent;
}

export function buildAccountReconciliation(params: {
  account: Account;
  statementBalance: number;
  date: string;
  note?: string;
  transactions: Transaction[];
  nowIso?: string;
  idGenerator?: (prefix: string) => string;
}): ReconciliationResult {
  const {account, statementBalance, date, note, transactions} = params;
  const nowIso = params.nowIso ?? new Date().toISOString();
  const makeId =
    params.idGenerator ?? ((prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);

  const calculatedBalance = calculateAccountBalance(account, transactions);
  const diffPaise = toPaise(statementBalance) - toPaise(calculatedBalance);
  const diffRupees = fromPaise(diffPaise);

  let adjustmentTx: Transaction | null = null;
  if (diffPaise !== 0) {
    const direction: AdjustmentDirection = diffPaise > 0 ? 'credit' : 'debit';
    const scopeId: ScopeId = account.ownerScope === 'shared' ? 'family' : account.ownerScope;
    // Place adjustment timestamp strictly before snapshot so snapshot anchors the reconciled state cleanly
    const adjCreatedAt = new Date(new Date(nowIso).getTime() - 1000).toISOString();
    adjustmentTx = {
      id: makeId('tx'),
      date,
      amount: Math.abs(diffRupees),
      currency: 'INR',
      type: 'adjustment',
      scopeId,
      accountId: account.id,
      paymentMethod: 'other',
      status: 'cleared',
      counterparty: 'Balance Reconciliation',
      notes: note?.trim()
        ? `Reconciliation adjustment: ${note.trim()}`
        : `Reconciliation adjustment to match statement (${formatINR(statementBalance)})`,
      adjustmentDirection: direction,
      createdAt: adjCreatedAt,
    };
  }

  const snapshot: ReconciliationSnapshot = {
    id: makeId('rec'),
    date,
    statementBalance: fromPaise(toPaise(statementBalance)),
    calculatedBalance,
    adjustmentAmount: diffRupees,
    note: note?.trim() || undefined,
    createdAt: nowIso,
  };

  const updatedAccount: Account = {
    ...account,
    reconciliations: [...account.reconciliations, snapshot],
  };

  const auditEvent: AuditEvent = {
    id: makeId('aud'),
    entity: 'account',
    entityId: account.id,
    action: 'reconcile',
    summary:
      diffPaise === 0
        ? `Reconciled ${account.name} at ${formatINR(statementBalance)} (matched)`
        : `Reconciled ${account.name} to ${formatINR(statementBalance)} (adjustment ${formatINR(diffRupees, {showSign: true})})`,
    timestamp: nowIso,
  };

  return {updatedAccount, snapshot, adjustmentTx, auditEvent};
}

function escapeCSVCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportTransactionsToCSV(
  transactions: Transaction[],
  accounts: Account[],
  categories: Category[],
): string {
  const accountMap = new Map(accounts.map((a) => [a.id, a.name]));
  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  const headers = [
    'ID',
    'Date',
    'Type',
    'Scope',
    'Amount (INR)',
    'Currency',
    'Category',
    'Account',
    'To Account',
    'Payment Method',
    'Status',
    'Counterparty',
    'Notes',
  ];

  const rows = transactions.map((tx) => [
    tx.id,
    tx.date,
    tx.type,
    tx.scopeId,
    fromPaise(toPaise(tx.amount)).toFixed(2),
    tx.currency,
    tx.categoryId ? categoryMap.get(tx.categoryId) ?? '' : '',
    accountMap.get(tx.fromAccountId ?? tx.accountId) ?? '',
    tx.toAccountId ? accountMap.get(tx.toAccountId) ?? '' : '',
    PAYMENT_METHOD_LABELS[tx.paymentMethod],
    tx.status,
    tx.counterparty ?? '',
    tx.notes ?? '',
  ]);

  return [headers, ...rows]
    .map((row) => row.map((cell) => escapeCSVCell(String(cell))).join(','))
    .join('\n');
}

export function parseImportedState(rawJson: string): {state: FinanceState | null; error?: string} {
  try {
    const parsed = JSON.parse(rawJson) as Partial<FinanceState>;
    if (
      !parsed ||
      !Array.isArray(parsed.accounts) ||
      !Array.isArray(parsed.categories) ||
      !Array.isArray(parsed.transactions) ||
      !Array.isArray(parsed.budgets) ||
      !Array.isArray(parsed.goals)
    ) {
      return {state: null, error: 'Backup file is missing required FINANCE OS collections.'};
    }

    return {
      state: {
        version: typeof parsed.version === 'number' ? parsed.version : 1,
        currency: 'INR',
        accounts: parsed.accounts,
        categories: parsed.categories,
        transactions: parsed.transactions,
        budgets: parsed.budgets,
        goals: parsed.goals,
        auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
      },
    };
  } catch {
    return {state: null, error: 'Could not read JSON file. Please choose a valid backup.'};
  }
}
