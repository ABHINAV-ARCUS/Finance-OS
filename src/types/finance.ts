export type ScopeId = 'personal' | 'business' | 'family';
export type ScopeFilter = 'all' | ScopeId;

export type PeriodFilter = 'this_month' | 'last_month' | 'last_3_months' | 'all_time';

export type TransactionType = 'expense' | 'income' | 'transfer' | 'refund' | 'adjustment';
export type TransactionStatus = 'cleared' | 'pending' | 'planned' | 'cancelled';
export type AdjustmentDirection = 'credit' | 'debit';

export type PaymentMethod =
  | 'upi'
  | 'bank_transfer'
  | 'debit_card'
  | 'credit_card'
  | 'cash'
  | 'other';

export type AccountType = 'bank' | 'wallet' | 'cash' | 'credit_card' | 'deposit';
export type AccountOwnerScope = ScopeId | 'shared';

export interface ReconciliationSnapshot {
  id: string;
  date: string; // YYYY-MM-DD
  statementBalance: number;
  calculatedBalance: number;
  adjustmentAmount: number;
  note?: string;
  createdAt: string;
}

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  institution: string;
  openingBalance: number;
  currency: 'INR';
  ownerScope: AccountOwnerScope;
  active: boolean;
  reconciliations: ReconciliationSnapshot[];
}

export interface Category {
  id: string;
  name: string;
  direction: 'income' | 'expense';
  parentId?: string;
  applicableScopes: ScopeId[];
  color: string;
  active: boolean;
}

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  amount: number; // Strictly positive decimal (INR)
  currency: 'INR';
  type: TransactionType;
  scopeId: ScopeId;
  categoryId?: string;
  accountId: string; // Primary account (for transfer, matches fromAccountId)
  fromAccountId?: string;
  toAccountId?: string;
  paymentMethod: PaymentMethod;
  status: TransactionStatus;
  counterparty?: string;
  notes?: string;
  linkedExpenseId?: string;
  adjustmentDirection?: AdjustmentDirection;
  createdAt: string;
  updatedAt?: string;
}

export interface Budget {
  id: string;
  scopeId: ScopeId;
  period: string; // YYYY-MM
  categoryId: string;
  limitAmount: number;
}

export interface GoalContribution {
  id: string;
  date: string;
  amount: number;
  note?: string;
}

export interface Goal {
  id: string;
  scopeId: ScopeId;
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string; // YYYY-MM-DD
  status: 'active' | 'paused' | 'completed';
  contributions: GoalContribution[];
}

export interface AuditEvent {
  id: string;
  entity: 'transaction' | 'account' | 'budget' | 'goal' | 'category';
  entityId: string;
  action: string;
  summary: string;
  timestamp: string;
}

export interface FinanceState {
  version: number;
  currency: 'INR';
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: Goal[];
  auditLog: AuditEvent[];
}

export type ActiveTab = 'home' | 'ledger' | 'accounts' | 'plan';
export type PlanSubTab = 'budgets' | 'goals' | 'settings';

export interface LedgerDrilldownFilter {
  type?: TransactionType | 'all' | 'spending';
  categoryId?: string;
  accountId?: string;
  status?: TransactionStatus | 'all';
}
