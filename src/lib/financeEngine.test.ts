import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAccountReconciliation,
  buildBudgetChartData,
  calculateAccountBalance,
  calculateBudgetStatuses,
  calculateCategoryBreakdown,
  calculateDashboardSummary,
  exportTransactionsToCSV,
  formatINR,
  parseImportedState,
  validateTransactionInput,
} from './financeEngine';
import {createCleanState} from './seedData';
import type {FinanceState, Transaction} from '../types/finance';

function makeBaseState(): FinanceState {
  return {
    version: 1,
    currency: 'INR',
    accounts: [
      {
        id: 'a1',
        name: 'HDFC Savings',
        type: 'bank',
        institution: 'HDFC',
        openingBalance: 10000,
        currency: 'INR',
        ownerScope: 'personal',
        active: true,
        reconciliations: [],
      },
      {
        id: 'a2',
        name: 'Paytm Wallet',
        type: 'wallet',
        institution: 'Paytm',
        openingBalance: 1000,
        currency: 'INR',
        ownerScope: 'personal',
        active: true,
        reconciliations: [],
      },
      {
        id: 'a3',
        name: 'Business Bank',
        type: 'bank',
        institution: 'ICICI',
        openingBalance: 5000,
        currency: 'INR',
        ownerScope: 'business',
        active: true,
        reconciliations: [],
      },
    ],
    categories: [
      {
        id: 'c_inc',
        name: 'Freelance',
        direction: 'income',
        applicableScopes: ['personal', 'business'],
        color: '#22C55E',
        active: true,
      },
      {
        id: 'c_food',
        name: 'Food',
        direction: 'expense',
        applicableScopes: ['personal'],
        color: '#FF7417',
        active: true,
      },
      {
        id: 'c_biz',
        name: 'Hosting',
        direction: 'expense',
        applicableScopes: ['business'],
        color: '#3B82F6',
        active: true,
      },
    ],
    transactions: [],
    budgets: [
      {
        id: 'b1',
        scopeId: 'personal',
        period: '2026-11',
        categoryId: 'c_food',
        limitAmount: 5000,
      },
    ],
    goals: [],
    auditLog: [],
  };
}

const REF_DATE = new Date(2026, 10, 15); // 2026-11-15

test('INR formatting uses Indian numbering system and handles negatives', () => {
  assert.equal(formatINR(125400), '₹1,25,400');
  assert.equal(formatINR(-850.5), '-₹850.50');
  assert.equal(formatINR(0), '₹0');
});

test('validation rejects non-positive amounts and identical transfer accounts', () => {
  const badAmt = validateTransactionInput({
    amount: -50,
    date: '2026-11-10',
    type: 'expense',
    scopeId: 'personal',
    categoryId: 'c_food',
    accountId: 'a1',
  });
  assert.equal(badAmt.valid, false);

  const sameTransfer = validateTransactionInput({
    amount: 500,
    date: '2026-11-10',
    type: 'transfer',
    scopeId: 'personal',
    accountId: 'a1',
    fromAccountId: 'a1',
    toAccountId: 'a1',
  });
  assert.equal(sameTransfer.valid, false);
});

test('MVP Rule 1: Transfer between two owned accounts never changes income or expenses', () => {
  const state = makeBaseState();
  state.transactions = [
    {
      id: 't1',
      date: '2026-11-05',
      amount: 2500,
      currency: 'INR',
      type: 'transfer',
      scopeId: 'personal',
      accountId: 'a1',
      fromAccountId: 'a1',
      toAccountId: 'a2',
      paymentMethod: 'upi',
      status: 'cleared',
      createdAt: '2026-11-05T10:00:00.000Z',
    },
  ];

  const summary = calculateDashboardSummary(state, 'personal', 'this_month', REF_DATE);
  assert.equal(summary.income, 0);
  assert.equal(summary.grossExpenses, 0);
  assert.equal(summary.netSpending, 0);
  assert.equal(summary.savingsRate, null); // N/A when income is zero

  // Balances moved accurately and total cash unchanged (10000+1000 = 11000)
  assert.equal(calculateAccountBalance(state.accounts[0], state.transactions), 7500);
  assert.equal(calculateAccountBalance(state.accounts[1], state.transactions), 3500);
  assert.equal(summary.availableBalance, 11000);
});

test('MVP Rule 2: Refund reduces net spending and does not inflate ordinary income', () => {
  const state = makeBaseState();
  state.transactions = [
    {
      id: 't_inc',
      date: '2026-11-02',
      amount: 10000,
      currency: 'INR',
      type: 'income',
      scopeId: 'personal',
      categoryId: 'c_inc',
      accountId: 'a1',
      paymentMethod: 'bank_transfer',
      status: 'cleared',
      createdAt: '2026-11-02T10:00:00.000Z',
    },
    {
      id: 't_exp',
      date: '2026-11-04',
      amount: 2400.5,
      currency: 'INR',
      type: 'expense',
      scopeId: 'personal',
      categoryId: 'c_food',
      accountId: 'a1',
      paymentMethod: 'upi',
      status: 'cleared',
      createdAt: '2026-11-04T10:00:00.000Z',
    },
    {
      id: 't_ref',
      date: '2026-11-06',
      amount: 400.5,
      currency: 'INR',
      type: 'refund',
      scopeId: 'personal',
      categoryId: 'c_food',
      accountId: 'a1',
      paymentMethod: 'upi',
      status: 'cleared',
      linkedExpenseId: 't_exp',
      createdAt: '2026-11-06T10:00:00.000Z',
    },
  ];

  const summary = calculateDashboardSummary(state, 'personal', 'this_month', REF_DATE);
  assert.equal(summary.income, 10000);
  assert.equal(summary.grossExpenses, 2400.5);
  assert.equal(summary.refunds, 400.5);
  assert.equal(summary.netSpending, 2000);
  assert.equal(summary.netCashFlow, 8000);
  assert.equal(summary.savingsRate, 80);

  // Budget reflects net spending (2000 spent, 3000 remaining)
  const budgets = calculateBudgetStatuses(state, 'personal', '2026-11');
  assert.equal(budgets[0].spent, 2000);
  assert.equal(budgets[0].remaining, 3000);

  // Category breakdown reflects net spending
  const breakdown = calculateCategoryBreakdown(state, 'personal', 'this_month', REF_DATE);
  assert.equal(breakdown[0].netAmount, 2000);
});

test('MVP Rule 3: Planned, cancelled, and pending items are treated consistently', () => {
  const state = makeBaseState();
  state.transactions = [
    {
      id: 't_cleared',
      date: '2026-11-03',
      amount: 1000,
      currency: 'INR',
      type: 'expense',
      scopeId: 'personal',
      categoryId: 'c_food',
      accountId: 'a1',
      paymentMethod: 'upi',
      status: 'cleared',
      createdAt: '2026-11-03T10:00:00.000Z',
    },
    {
      id: 't_pending',
      date: '2026-11-04',
      amount: 750,
      currency: 'INR',
      type: 'expense',
      scopeId: 'personal',
      categoryId: 'c_food',
      accountId: 'a1',
      paymentMethod: 'upi',
      status: 'pending',
      createdAt: '2026-11-04T10:00:00.000Z',
    },
    {
      id: 't_planned',
      date: '2026-11-05',
      amount: 3000,
      currency: 'INR',
      type: 'expense',
      scopeId: 'personal',
      categoryId: 'c_food',
      accountId: 'a1',
      paymentMethod: 'upi',
      status: 'planned',
      createdAt: '2026-11-05T10:00:00.000Z',
    },
    {
      id: 't_cancelled',
      date: '2026-11-06',
      amount: 9999,
      currency: 'INR',
      type: 'expense',
      scopeId: 'personal',
      categoryId: 'c_food',
      accountId: 'a1',
      paymentMethod: 'upi',
      status: 'cancelled',
      createdAt: '2026-11-06T10:00:00.000Z',
    },
  ];

  const summary = calculateDashboardSummary(state, 'personal', 'this_month', REF_DATE);
  assert.equal(summary.netSpending, 1000);
  assert.equal(summary.pendingCount, 1);
  assert.equal(summary.pendingOutflow, 750);
  // Balance only deducted cleared 1000 from 10000
  assert.equal(calculateAccountBalance(state.accounts[0], state.transactions), 9000);
});

test('MVP Rule 4: Personal and Business scopes do not leak records across views', () => {
  const state = makeBaseState();
  state.transactions = [
    {
      id: 't_p',
      date: '2026-11-05',
      amount: 500,
      currency: 'INR',
      type: 'expense',
      scopeId: 'personal',
      categoryId: 'c_food',
      accountId: 'a1',
      paymentMethod: 'upi',
      status: 'cleared',
      createdAt: '2026-11-05T10:00:00.000Z',
    },
    {
      id: 't_b',
      date: '2026-11-06',
      amount: 20000,
      currency: 'INR',
      type: 'income',
      scopeId: 'business',
      categoryId: 'c_inc',
      accountId: 'a3',
      paymentMethod: 'bank_transfer',
      status: 'cleared',
      createdAt: '2026-11-06T10:00:00.000Z',
    },
  ];

  const personal = calculateDashboardSummary(state, 'personal', 'this_month', REF_DATE);
  const business = calculateDashboardSummary(state, 'business', 'this_month', REF_DATE);

  assert.equal(personal.income, 0);
  assert.equal(personal.netSpending, 500);
  assert.equal(business.income, 20000);
  assert.equal(business.netSpending, 0);
});

test('MVP Rule 5: Account reconciliation creates auditable snapshot and avoids double counting', () => {
  const state = makeBaseState();
  const initialTx: Transaction = {
    id: 't1',
    date: '2026-11-02',
    amount: 1000,
    currency: 'INR',
    type: 'expense',
    scopeId: 'personal',
    categoryId: 'c_food',
    accountId: 'a1',
    paymentMethod: 'upi',
    status: 'cleared',
    createdAt: '2026-11-02T10:00:00.000Z',
  };
  state.transactions = [initialTx];

  // Expected balance is 10000 - 1000 = 9000. Statement says 9250 (+250 adjustment).
  const rec = buildAccountReconciliation({
    account: state.accounts[0],
    statementBalance: 9250,
    date: '2026-11-10',
    note: 'Bank interest missed',
    transactions: state.transactions,
    nowIso: '2026-11-10T12:00:00.000Z',
  });

  assert.equal(rec.snapshot.calculatedBalance, 9000);
  assert.equal(rec.snapshot.adjustmentAmount, 250);
  assert.ok(rec.adjustmentTx);
  assert.equal(rec.adjustmentTx?.type, 'adjustment');
  assert.equal(rec.adjustmentTx?.amount, 250);
  assert.equal(rec.adjustmentTx?.adjustmentDirection, 'credit');

  const allTxAfterRec: Transaction[] = [
    ...state.transactions,
    rec.adjustmentTx!,
    {
      id: 't2',
      date: '2026-11-12',
      amount: 250,
      currency: 'INR',
      type: 'expense',
      scopeId: 'personal',
      categoryId: 'c_food',
      accountId: 'a1',
      paymentMethod: 'upi',
      status: 'cleared',
      createdAt: '2026-11-12T10:00:00.000Z',
    },
  ];

  // Balance should be 9250 (reconciled) - 250 (subsequent expense) = 9000, never double-counting openingBalance or adj!
  assert.equal(calculateAccountBalance(rec.updatedAccount, allTxAfterRec), 9000);
});

test('MVP Rule 7: CSV export and JSON backup round-trip reconcile with ledger data', () => {
  const state = makeBaseState();
  state.transactions = [
    {
      id: 't_csv',
      date: '2026-11-08',
      amount: 1234.5,
      currency: 'INR',
      type: 'expense',
      scopeId: 'personal',
      categoryId: 'c_food',
      accountId: 'a1',
      paymentMethod: 'upi',
      status: 'cleared',
      counterparty: 'Cafe, Main St',
      notes: 'Coffee "special"',
      createdAt: '2026-11-08T09:00:00.000Z',
    },
  ];

  const csv = exportTransactionsToCSV(state.transactions, state.accounts, state.categories);
  assert.ok(csv.includes('1234.50'));
  assert.ok(csv.includes('"Cafe, Main St"'));
  assert.ok(csv.includes('"Coffee ""special"""'));

  const imported = parseImportedState(JSON.stringify(state));
  assert.ok(imported.state);
  assert.equal(imported.state?.transactions.length, 1);
  assert.equal(imported.state?.transactions[0].amount, 1234.5);
});

test('Budget chart data aggregates totals and marks over-limit categories accurately', () => {
  const state = makeBaseState();
  state.budgets.push({
    id: 'b2',
    scopeId: 'business',
    period: '2026-11',
    categoryId: 'c_biz',
    limitAmount: 3000,
  });
  state.transactions = [
    {
      id: 't_food',
      date: '2026-11-05',
      amount: 2500,
      currency: 'INR',
      type: 'expense',
      scopeId: 'personal',
      categoryId: 'c_food',
      accountId: 'a1',
      paymentMethod: 'upi',
      status: 'cleared',
      createdAt: '2026-11-05T10:00:00.000Z',
    },
    {
      id: 't_biz_over',
      date: '2026-11-06',
      amount: 3600,
      currency: 'INR',
      type: 'expense',
      scopeId: 'business',
      categoryId: 'c_biz',
      accountId: 'a3',
      paymentMethod: 'debit_card',
      status: 'cleared',
      createdAt: '2026-11-06T10:00:00.000Z',
    },
  ];

  const statuses = calculateBudgetStatuses(state, 'all', '2026-11');
  const chart = buildBudgetChartData(statuses);
  assert.equal(chart.totalLimit, 8000);
  assert.equal(chart.totalSpent, 6100);
  assert.equal(chart.totalRemaining, 1900);
  assert.equal(chart.rows.length, 2);
  assert.equal(chart.rows[0].health, 'healthy');
  assert.equal(chart.rows[1].health, 'over');
  assert.equal(chart.rows[1].remaining, -600);
});

test('Clean initial state starts at ₹0 with zero sample transactions, budgets, or goals', () => {
  const clean = createCleanState();
  assert.equal(clean.transactions.length, 0);
  assert.equal(clean.budgets.length, 0);
  assert.equal(clean.goals.length, 0);
  assert.equal(clean.auditLog.length, 0);
  assert.equal(clean.accounts.length, 2);
  assert.ok(clean.accounts.every((a) => a.openingBalance === 0));
  assert.ok(clean.categories.some((c) => c.direction === 'expense'));
  assert.ok(clean.categories.some((c) => c.direction === 'income'));

  const summary = calculateDashboardSummary(clean, 'all', 'this_month', REF_DATE);
  assert.equal(summary.availableBalance, 0);
  assert.equal(summary.income, 0);
  assert.equal(summary.netSpending, 0);
  assert.equal(summary.netCashFlow, 0);
  assert.equal(summary.pendingCount, 0);
  assert.equal(summary.savingsRate, null);
});
