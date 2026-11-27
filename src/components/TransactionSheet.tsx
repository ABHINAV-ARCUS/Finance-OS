import React, {useEffect, useMemo, useState} from 'react';
import {CheckCircle2, Copy, Trash2, X} from 'lucide-react';
import type {
  Account,
  AdjustmentDirection,
  Category,
  PaymentMethod,
  ScopeId,
  Transaction,
  TransactionStatus,
  TransactionType,
} from '../types/finance';
import {
  formatINR,
  formatShortDate,
  getTodayISO,
  PAYMENT_METHOD_LABELS,
  validateTransactionInput,
} from '../lib/financeEngine';

interface TransactionSheetProps {
  open: boolean;
  accounts: Account[];
  categories: Category[];
  recentExpenses: Transaction[];
  defaultScope: ScopeId;
  defaultType: TransactionType;
  editingTx: Transaction | null;
  onClose: () => void;
  onSave: (tx: Omit<Transaction, 'id' | 'createdAt'>, editingId?: string) => void;
  onDelete?: (txId: string) => void;
  onDuplicate?: (tx: Transaction) => void;
}

const TX_TYPES: {id: TransactionType; label: string}[] = [
  {id: 'expense', label: 'Expense'},
  {id: 'income', label: 'Income'},
  {id: 'transfer', label: 'Transfer'},
  {id: 'refund', label: 'Refund'},
  {id: 'adjustment', label: 'Adjust'},
];

const SCOPES: {id: ScopeId; label: string}[] = [
  {id: 'personal', label: 'Personal'},
  {id: 'business', label: 'Business'},
  {id: 'family', label: 'Family'},
];

const STATUSES: {id: TransactionStatus; label: string}[] = [
  {id: 'cleared', label: 'Cleared'},
  {id: 'pending', label: 'Pending'},
  {id: 'planned', label: 'Planned'},
  {id: 'cancelled', label: 'Cancelled'},
];

export const TransactionSheet: React.FC<TransactionSheetProps> = ({
  open,
  accounts,
  categories,
  recentExpenses,
  defaultScope,
  defaultType,
  editingTx,
  onClose,
  onSave,
  onDelete,
  onDuplicate,
}) => {
  const activeAccounts = useMemo(() => accounts.filter((a) => a.active), [accounts]);

  const [type, setType] = useState<TransactionType>(defaultType);
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [scopeId, setScopeId] = useState<ScopeId>(defaultScope);
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState(activeAccounts[0]?.id ?? '');
  const [fromAccountId, setFromAccountId] = useState(activeAccounts[0]?.id ?? '');
  const [toAccountId, setToAccountId] = useState(activeAccounts[1]?.id ?? activeAccounts[0]?.id ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [status, setStatus] = useState<TransactionStatus>('cleared');
  const [counterparty, setCounterparty] = useState('');
  const [notes, setNotes] = useState('');
  const [linkedExpenseId, setLinkedExpenseId] = useState('');
  const [adjustmentDirection, setAdjustmentDirection] = useState<AdjustmentDirection>('credit');
  const [errors, setErrors] = useState<string[]>([]);

  const eligibleCategories = useMemo(() => {
    const dir = type === 'income' ? 'income' : 'expense';
    return categories.filter((c) => c.active && c.direction === dir);
  }, [categories, type]);

  useEffect(() => {
    if (!open) return;
    setErrors([]);
    if (editingTx) {
      setType(editingTx.type);
      setAmountStr(String(editingTx.amount));
      setDate(editingTx.date);
      setScopeId(editingTx.scopeId);
      setCategoryId(editingTx.categoryId ?? '');
      setAccountId(editingTx.accountId);
      setFromAccountId(editingTx.fromAccountId ?? editingTx.accountId);
      setToAccountId(editingTx.toAccountId ?? activeAccounts[1]?.id ?? '');
      setPaymentMethod(editingTx.paymentMethod);
      setStatus(editingTx.status);
      setCounterparty(editingTx.counterparty ?? '');
      setNotes(editingTx.notes ?? '');
      setLinkedExpenseId(editingTx.linkedExpenseId ?? '');
      setAdjustmentDirection(editingTx.adjustmentDirection ?? 'credit');
    } else {
      const initialDir = defaultType === 'income' ? 'income' : 'expense';
      const firstCat = categories.find(
        (c) => c.active && c.direction === initialDir && c.applicableScopes.includes(defaultScope),
      ) ?? categories.find((c) => c.active && c.direction === initialDir);
      const preferredAcc =
        activeAccounts.find((a) => a.ownerScope === defaultScope) ?? activeAccounts[0];
      const secondAcc =
        activeAccounts.find((a) => a.id !== preferredAcc?.id) ?? activeAccounts[0];

      setType(defaultType);
      setAmountStr('');
      setDate(getTodayISO());
      setScopeId(defaultScope);
      setCategoryId(firstCat?.id ?? '');
      setAccountId(preferredAcc?.id ?? '');
      setFromAccountId(preferredAcc?.id ?? '');
      setToAccountId(secondAcc?.id ?? '');
      setPaymentMethod('upi');
      setStatus('cleared');
      setCounterparty('');
      setNotes('');
      setLinkedExpenseId('');
      setAdjustmentDirection('credit');
    }
  }, [open, editingTx, defaultScope, defaultType, activeAccounts, categories]);

  // Keep category synced with direction when switching type
  useEffect(() => {
    if (!open) return;
    if (type === 'transfer' || type === 'adjustment') return;
    const stillValid = eligibleCategories.some((c) => c.id === categoryId);
    if (!stillValid) {
      const preferred =
        eligibleCategories.find((c) => c.applicableScopes.includes(scopeId)) ??
        eligibleCategories[0];
      setCategoryId(preferred?.id ?? '');
    }
  }, [type, eligibleCategories, categoryId, scopeId, open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = Number(amountStr.replace(/,/g, '').trim());
    const validation = validateTransactionInput({
      amount: parsedAmount,
      date,
      type,
      scopeId,
      categoryId: type === 'transfer' || type === 'adjustment' ? undefined : categoryId,
      accountId: type === 'transfer' ? fromAccountId : accountId,
      fromAccountId: type === 'transfer' ? fromAccountId : undefined,
      toAccountId: type === 'transfer' ? toAccountId : undefined,
      notes,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    onSave(
      {
        date,
        amount: Math.round(parsedAmount * 100) / 100,
        currency: 'INR',
        type,
        scopeId,
        categoryId: type === 'transfer' || type === 'adjustment' ? undefined : categoryId,
        accountId: type === 'transfer' ? fromAccountId : accountId,
        fromAccountId: type === 'transfer' ? fromAccountId : undefined,
        toAccountId: type === 'transfer' ? toAccountId : undefined,
        paymentMethod,
        status,
        counterparty: counterparty.trim() || undefined,
        notes: notes.trim() || undefined,
        linkedExpenseId: type === 'refund' && linkedExpenseId ? linkedExpenseId : undefined,
        adjustmentDirection: type === 'adjustment' ? adjustmentDirection : undefined,
      },
      editingTx?.id,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-sheet-title"
    >
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl border border-[#2A3038] bg-[#1B1F24] shadow-2xl sm:rounded-2xl">
        {/* Mobile drag handle */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-[#3B434E]" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-center justify-between border-b border-[#252B33] px-5 py-4">
          <div>
            <h2 id="tx-sheet-title" className="text-base font-semibold text-[#F3F5F7]">
              {editingTx ? 'Edit Transaction' : 'Quick Add Transaction'}
            </h2>
            <p className="text-xs text-[#9AA3AE]">Positive INR amount · type controls direction</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction form"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#9AA3AE] hover:bg-[#22272E] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form id="tx-form" onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Type Switcher */}
          <div className="grid grid-cols-5 gap-1 rounded-xl border border-[#2A3038] bg-[#111316] p-1">
            {TX_TYPES.map((t) => {
              const active = type === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setType(t.id)}
                  className={`min-h-[38px] rounded-lg px-1.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#FF7417] text-[#111316]'
                      : 'text-[#9AA3AE] hover:text-[#F3F5F7]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Errors */}
          {errors.length > 0 && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300"
            >
              {errors.map((err) => (
                <p key={err}>{err}</p>
              ))}
            </div>
          )}

          {/* Amount + Date */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-amount" className="block text-xs font-medium text-[#9AA3AE]">
                Amount (INR)
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-lg font-semibold text-[#9AA3AE]">
                  ₹
                </span>
                <input
                  id="tx-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  inputMode="decimal"
                  placeholder="0"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  className="num min-h-[48px] w-full rounded-xl border border-[#2A3038] bg-[#111316] py-2 pl-9 pr-3.5 text-xl font-semibold text-[#F3F5F7] placeholder:text-[#4B5563] focus:border-[#FF7417] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="tx-date" className="block text-xs font-medium text-[#9AA3AE]">
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="num mt-1.5 min-h-[48px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3.5 py-2 text-sm text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
              />
            </div>
          </div>

          {/* Scope */}
          <div>
            <span className="block text-xs font-medium text-[#9AA3AE]">Scope</span>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {SCOPES.map((s) => {
                const active = scopeId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setScopeId(s.id)}
                    className={`min-h-[42px] rounded-xl border text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[#FF7417] bg-[#FF7417]/15 text-[#FF7417]'
                        : 'border-[#2A3038] bg-[#111316] text-[#9AA3AE] hover:text-[#F3F5F7]'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Transfer vs Standard Account/Category Fields */}
          {type === 'transfer' ? (
            <div className="space-y-3 rounded-xl border border-[#2A3038] bg-[#111316] p-3.5">
              <p className="text-xs text-sky-400">
                Transfers move money between your own accounts and never affect income or spending.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="tx-from-acc" className="block text-xs font-medium text-[#9AA3AE]">
                    From Account
                  </label>
                  <select
                    id="tx-from-acc"
                    value={fromAccountId}
                    onChange={(e) => setFromAccountId(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#1B1F24] px-3 py-2 text-sm text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
                  >
                    {activeAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tx-to-acc" className="block text-xs font-medium text-[#9AA3AE]">
                    To Account
                  </label>
                  <select
                    id="tx-to-acc"
                    value={toAccountId}
                    onChange={(e) => setToAccountId(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#1B1F24] px-3 py-2 text-sm text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
                  >
                    {activeAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {type !== 'adjustment' ? (
                <div>
                  <label htmlFor="tx-category" className="block text-xs font-medium text-[#9AA3AE]">
                    Category
                  </label>
                  <select
                    id="tx-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3 py-2 text-sm text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
                  >
                    {eligibleCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label htmlFor="tx-adj-dir" className="block text-xs font-medium text-[#9AA3AE]">
                    Adjustment Direction
                  </label>
                  <select
                    id="tx-adj-dir"
                    value={adjustmentDirection}
                    onChange={(e) => setAdjustmentDirection(e.target.value as AdjustmentDirection)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3 py-2 text-sm text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
                  >
                    <option value="credit">Add to balance (+)</option>
                    <option value="debit">Subtract from balance (-)</option>
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="tx-account" className="block text-xs font-medium text-[#9AA3AE]">
                  Account
                </label>
                <select
                  id="tx-account"
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3 py-2 text-sm text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
                >
                  {activeAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Optional linked expense for Refunds */}
          {type === 'refund' && (
            <div>
              <label htmlFor="tx-linked-expense" className="block text-xs font-medium text-[#9AA3AE]">
                Linked Original Expense (optional)
              </label>
              <select
                id="tx-linked-expense"
                value={linkedExpenseId}
                onChange={(e) => setLinkedExpenseId(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3 py-2 text-sm text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
              >
                <option value="">None — apply to selected category</option>
                {recentExpenses.map((exp) => (
                  <option key={exp.id} value={exp.id}>
                    {formatShortDate(exp.date)} · {exp.counterparty || 'Expense'} ({formatINR(exp.amount)})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-[#9AA3AE]">
                Refunds reduce net spending on the date received instead of inflating income.
              </p>
            </div>
          )}

          {/* Payment Method + Status */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-payment" className="block text-xs font-medium text-[#9AA3AE]">
                Payment Method
              </label>
              <select
                id="tx-payment"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3 py-2 text-sm text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
              >
                {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((method) => (
                  <option key={method} value={method}>
                    {PAYMENT_METHOD_LABELS[method]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="tx-status" className="block text-xs font-medium text-[#9AA3AE]">
                Status
              </label>
              <select
                id="tx-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TransactionStatus)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3 py-2 text-sm text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
              >
                {STATUSES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Counterparty & Notes */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="tx-counterparty" className="block text-xs font-medium text-[#9AA3AE]">
                Merchant / Person / Project
              </label>
              <input
                id="tx-counterparty"
                type="text"
                placeholder="e.g. Blinkit, Metro, Client"
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3.5 py-2 text-sm text-[#F3F5F7] placeholder:text-[#5B6472] focus:border-[#FF7417] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="tx-notes" className="block text-xs font-medium text-[#9AA3AE]">
                {type === 'adjustment' ? 'Reason (required)' : 'Note (optional)'}
              </label>
              <input
                id="tx-notes"
                type="text"
                placeholder={type === 'adjustment' ? 'Why this balance changed' : 'Receipt ref or detail'}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3.5 py-2 text-sm text-[#F3F5F7] placeholder:text-[#5B6472] focus:border-[#FF7417] focus:outline-none"
              />
            </div>
          </div>

          {/* Secondary edit utilities */}
          {editingTx && (
            <div className="flex flex-wrap items-center gap-2 border-t border-[#252B33] pt-3">
              {status !== 'cleared' && (
                <button
                  type="button"
                  onClick={() => setStatus('cleared')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Mark Cleared</span>
                </button>
              )}
              {onDuplicate && (
                <button
                  type="button"
                  onClick={() => {
                    onDuplicate(editingTx);
                    onClose();
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#2A3038] bg-[#22272E] px-3 py-1.5 text-xs font-medium text-[#D1D7DF] hover:text-white"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Duplicate</span>
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(editingTx.id);
                    onClose();
                  }}
                  className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          )}
        </form>

        {/* Pinned Footer Actions */}
        <div className="flex items-center gap-3 border-t border-[#252B33] px-5 py-3.5 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] flex-1 rounded-xl border border-[#2A3038] bg-[#22272E] px-4 py-2 text-sm font-medium text-[#D1D7DF] hover:text-white"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="tx-form"
            className="min-h-[46px] flex-[2] rounded-xl bg-[#FF7417] px-4 py-2 text-sm font-semibold text-[#111316] transition-colors hover:bg-[#FF8838]"
          >
            {editingTx ? 'Save Changes' : 'Save Transaction'}
          </button>
        </div>
      </div>
    </div>
  );
};
