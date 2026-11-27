import React, {useState} from 'react';
import {
  Archive,
  Building2,
  CheckCircle2,
  CreditCard,
  History,
  Landmark,
  Plus,
  Scale,
  Wallet,
  X,
} from 'lucide-react';
import type {
  Account,
  AccountOwnerScope,
  AccountType,
  FinanceState,
  LedgerDrilldownFilter,
  ScopeFilter,
} from '../types/finance';
import {
  ACCOUNT_TYPE_LABELS,
  calculateAccountBalance,
  formatINR,
  formatShortDate,
  fromPaise,
  getTodayISO,
  SCOPE_META,
  toPaise,
} from '../lib/financeEngine';

interface AccountsViewProps {
  state: FinanceState;
  scopeFilter: ScopeFilter;
  onAddAccount: (acc: Omit<Account, 'id' | 'reconciliations' | 'active'>) => void;
  onArchiveAccount: (accountId: string) => void;
  onReconcileAccount: (params: {
    accountId: string;
    statementBalance: number;
    date: string;
    note?: string;
  }) => void;
  onViewAccountLedger: (filter: LedgerDrilldownFilter) => void;
}

export const AccountsView: React.FC<AccountsViewProps> = ({
  state,
  scopeFilter,
  onAddAccount,
  onArchiveAccount,
  onReconcileAccount,
  onViewAccountLedger,
}) => {
  const [reconcilingAccount, setReconcilingAccount] = useState<Account | null>(null);
  const [statementBalStr, setStatementBalStr] = useState('');
  const [reconcileDate, setReconcileDate] = useState(getTodayISO());
  const [reconcileNote, setReconcileNote] = useState('');
  const [reconcileError, setReconcileError] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newInstitution, setNewInstitution] = useState('');
  const [newType, setNewType] = useState<AccountType>('bank');
  const [newOwnerScope, setNewOwnerScope] = useState<AccountOwnerScope>('personal');
  const [newOpeningBal, setNewOpeningBal] = useState('0');
  const [addError, setAddError] = useState('');

  const activeAccounts = state.accounts.filter((a) => {
    if (!a.active) return false;
    if (scopeFilter === 'all') return true;
    return a.ownerScope === scopeFilter || a.ownerScope === 'shared';
  });

  const totalBalance = fromPaise(
    activeAccounts.reduce(
      (sum, acc) => sum + toPaise(calculateAccountBalance(acc, state.transactions)),
      0,
    ),
  );

  const openReconcile = (acc: Account) => {
    const current = calculateAccountBalance(acc, state.transactions);
    setReconcilingAccount(acc);
    setStatementBalStr(String(current));
    setReconcileDate(getTodayISO());
    setReconcileNote('');
    setReconcileError('');
  };

  const handleReconcileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reconcilingAccount) return;
    const parsed = Number(statementBalStr.replace(/,/g, '').trim());
    if (!Number.isFinite(parsed)) {
      setReconcileError('Enter a valid statement balance.');
      return;
    }
    onReconcileAccount({
      accountId: reconcilingAccount.id,
      statementBalance: parsed,
      date: reconcileDate,
      note: reconcileNote,
    });
    setReconcilingAccount(null);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setAddError('Account name is required.');
      return;
    }
    const opening = Number(newOpeningBal.replace(/,/g, '').trim() || '0');
    if (!Number.isFinite(opening)) {
      setAddError('Opening balance must be a valid number.');
      return;
    }
    onAddAccount({
      name: newName.trim(),
      institution: newInstitution.trim() || 'Manual Account',
      type: newType,
      ownerScope: newOwnerScope,
      openingBalance: opening,
      currency: 'INR',
    });
    setNewName('');
    setNewInstitution('');
    setNewOpeningBal('0');
    setAddError('');
    setShowAddModal(false);
  };

  const accountIcon = (type: AccountType) => {
    if (type === 'bank' || type === 'deposit') return <Landmark className="h-4 w-4 text-[#FF7417]" />;
    if (type === 'credit_card') return <CreditCard className="h-4 w-4 text-sky-400" />;
    if (type === 'wallet') return <Wallet className="h-4 w-4 text-emerald-400" />;
    return <Building2 className="h-4 w-4 text-amber-400" />;
  };

  const recentAudit = state.auditLog.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Header Summary Strip */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#9AA3AE]">
            Total Balance · {scopeFilter === 'all' ? 'All Active Accounts' : `${SCOPE_META[scopeFilter].label} & Shared`}
          </p>
          <p className="num mt-1 text-3xl font-bold tracking-tight text-[#F3F5F7]">
            {formatINR(totalBalance)}
          </p>
          <p className="mt-1 text-xs text-[#9AA3AE]">
            UPI is tracked as a payment method; balances belong to bank accounts, wallets, and cash.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#FF7417] px-4 py-2 text-sm font-semibold text-[#111316] transition-colors hover:bg-[#FF8838] whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add Account</span>
        </button>
      </div>

      {/* Account Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {activeAccounts.map((acc) => {
          const balance = calculateAccountBalance(acc, state.transactions);
          const latestRec = acc.reconciliations[acc.reconciliations.length - 1];
          const ownerLabel =
            acc.ownerScope === 'shared' ? 'Shared' : SCOPE_META[acc.ownerScope].label;
          const ownerColor =
            acc.ownerScope === 'shared' ? '#9AA3AE' : SCOPE_META[acc.ownerScope].color;

          return (
            <div
              key={acc.id}
              className="flex flex-col justify-between rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#22272E]">
                      {accountIcon(acc.type)}
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-[#F3F5F7]">{acc.name}</h3>
                      <p className="text-xs text-[#9AA3AE]">
                        <span>{acc.institution}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{ACCOUNT_TYPE_LABELS[acc.type]}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span style={{color: ownerColor}}>{ownerLabel}</span>
                      </p>
                    </div>
                  </div>
                </div>

                <p className="num mt-4 text-2xl font-bold text-[#F3F5F7]">{formatINR(balance)}</p>

                <p className="mt-1.5 text-xs text-[#9AA3AE]">
                  {latestRec ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Reconciled {formatShortDate(latestRec.date)} at{' '}
                      <span className="num">{formatINR(latestRec.statementBalance)}</span>
                    </span>
                  ) : (
                    <span>Opening balance {formatINR(acc.openingBalance)} · Not yet reconciled</span>
                  )}
                </p>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-[#252B33] pt-3.5">
                <button
                  type="button"
                  onClick={() => openReconcile(acc)}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#2A3038] bg-[#22272E] px-3 py-2 text-xs font-semibold text-[#F3F5F7] transition-colors hover:border-[#FF7417]/60"
                >
                  <Scale className="h-3.5 w-3.5 text-[#FF7417]" />
                  <span>Reconcile</span>
                </button>
                <button
                  type="button"
                  onClick={() => onViewAccountLedger({accountId: acc.id, status: 'all'})}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-xl border border-[#2A3038] bg-[#111316] px-3 py-2 text-xs font-medium text-[#D1D7DF] transition-colors hover:text-white"
                >
                  View Activity
                </button>
                {state.accounts.filter((a) => a.active).length > 1 && (
                  <button
                    type="button"
                    onClick={() => onArchiveAccount(acc.id)}
                    aria-label={`Archive ${acc.name}`}
                    className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-[#2A3038] bg-[#111316] text-[#7D8794] transition-colors hover:border-rose-500/40 hover:text-rose-400"
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Audit & Reconciliation Log */}
      {recentAudit.length > 0 && (
        <section className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-5">
          <div className="mb-3 flex items-center gap-2">
            <History className="h-4 w-4 text-[#9AA3AE]" />
            <h2 className="text-sm font-semibold text-[#F3F5F7]">Recent Audit Trail</h2>
          </div>
          <div className="divide-y divide-[#252B33]">
            {recentAudit.map((ev) => (
              <div key={ev.id} className="flex items-baseline justify-between gap-3 py-2.5 text-xs">
                <p className="text-[#D1D7DF]">{ev.summary}</p>
                <span className="num shrink-0 text-[#7D8794]">
                  {formatShortDate(ev.timestamp.slice(0, 10))}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Reconcile Account Modal */}
      {reconcilingAccount && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reconcile-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 id="reconcile-title" className="text-base font-semibold text-[#F3F5F7]">
                Reconcile {reconcilingAccount.name}
              </h3>
              <button
                type="button"
                onClick={() => setReconcilingAccount(null)}
                aria-label="Close reconciliation dialog"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#9AA3AE] hover:bg-[#22272E] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {(() => {
              const expected = calculateAccountBalance(reconcilingAccount, state.transactions);
              const entered = Number(statementBalStr.replace(/,/g, '').trim());
              const delta = Number.isFinite(entered) ? fromPaise(toPaise(entered) - toPaise(expected)) : 0;

              return (
                <form onSubmit={handleReconcileSubmit} className="mt-4 space-y-4">
                  <div className="rounded-xl border border-[#2A3038] bg-[#111316] p-3.5 text-xs">
                    <div className="flex items-center justify-between text-[#9AA3AE]">
                      <span>Expected ledger balance</span>
                      <span className="num font-semibold text-[#F3F5F7]">{formatINR(expected)}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[#9AA3AE]">
                      <span>Difference (adjustment)</span>
                      <span
                        className={`num font-semibold ${
                          delta === 0
                            ? 'text-emerald-400'
                            : delta > 0
                              ? 'text-sky-400'
                              : 'text-amber-300'
                        }`}
                      >
                        {delta === 0 ? 'Matched (₹0)' : formatINR(delta, {showSign: true})}
                      </span>
                    </div>
                  </div>

                  {reconcileError && (
                    <p role="alert" className="text-xs text-rose-400">
                      {reconcileError}
                    </p>
                  )}

                  <div>
                    <label htmlFor="rec-statement" className="block text-xs font-medium text-[#9AA3AE]">
                      Actual Bank / Wallet Statement Balance (INR)
                    </label>
                    <input
                      id="rec-statement"
                      type="number"
                      step="0.01"
                      inputMode="decimal"
                      value={statementBalStr}
                      onChange={(e) => setStatementBalStr(e.target.value)}
                      className="num mt-1.5 min-h-[46px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3.5 py-2 text-lg font-semibold text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="rec-date" className="block text-xs font-medium text-[#9AA3AE]">
                      Statement Date
                    </label>
                    <input
                      id="rec-date"
                      type="date"
                      value={reconcileDate}
                      onChange={(e) => setReconcileDate(e.target.value)}
                      className="num mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3.5 py-2 text-sm text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="rec-note" className="block text-xs font-medium text-[#9AA3AE]">
                      Reconciliation Note (optional)
                    </label>
                    <input
                      id="rec-note"
                      type="text"
                      placeholder="e.g. Checked passbook / UPI balance"
                      value={reconcileNote}
                      onChange={(e) => setReconcileNote(e.target.value)}
                      className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3.5 py-2 text-sm text-[#F3F5F7] placeholder:text-[#5B6472] focus:border-[#FF7417] focus:outline-none"
                    />
                  </div>

                  <div className="flex gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setReconcilingAccount(null)}
                      className="min-h-[44px] flex-1 rounded-xl border border-[#2A3038] bg-[#22272E] text-sm font-medium text-[#D1D7DF]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="min-h-[44px] flex-[2] rounded-xl bg-[#FF7417] text-sm font-semibold text-[#111316] hover:bg-[#FF8838]"
                    >
                      Save Reconciliation
                    </button>
                  </div>
                </form>
              );
            })()}
          </div>
        </div>
      )}

      {/* Add Account Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-acc-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 id="add-acc-title" className="text-base font-semibold text-[#F3F5F7]">
                Add Account
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                aria-label="Close add account dialog"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#9AA3AE] hover:bg-[#22272E] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="mt-4 space-y-3.5">
              {addError && (
                <p role="alert" className="text-xs text-rose-400">
                  {addError}
                </p>
              )}

              <div>
                <label htmlFor="acc-name" className="block text-xs font-medium text-[#9AA3AE]">
                  Account Name
                </label>
                <input
                  id="acc-name"
                  type="text"
                  placeholder="e.g. Axis Savings, PhonePe Wallet"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3.5 py-2 text-sm text-[#F3F5F7] placeholder:text-[#5B6472] focus:border-[#FF7417] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="acc-type" className="block text-xs font-medium text-[#9AA3AE]">
                    Account Type
                  </label>
                  <select
                    id="acc-type"
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as AccountType)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3 py-2 text-sm text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
                  >
                    {(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map((t) => (
                      <option key={t} value={t}>
                        {ACCOUNT_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="acc-owner" className="block text-xs font-medium text-[#9AA3AE]">
                    Owner Scope
                  </label>
                  <select
                    id="acc-owner"
                    value={newOwnerScope}
                    onChange={(e) => setNewOwnerScope(e.target.value as AccountOwnerScope)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3 py-2 text-sm text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
                  >
                    <option value="personal">Personal</option>
                    <option value="business">Business</option>
                    <option value="family">Family</option>
                    <option value="shared">Shared</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="acc-inst" className="block text-xs font-medium text-[#9AA3AE]">
                    Bank / Institution
                  </label>
                  <input
                    id="acc-inst"
                    type="text"
                    placeholder="e.g. SBI, HDFC"
                    value={newInstitution}
                    onChange={(e) => setNewInstitution(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3.5 py-2 text-sm text-[#F3F5F7] placeholder:text-[#5B6472] focus:border-[#FF7417] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="acc-opening" className="block text-xs font-medium text-[#9AA3AE]">
                    Opening Balance (₹)
                  </label>
                  <input
                    id="acc-opening"
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    value={newOpeningBal}
                    onChange={(e) => setNewOpeningBal(e.target.value)}
                    className="num mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3.5 py-2 text-sm text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="min-h-[44px] flex-1 rounded-xl border border-[#2A3038] bg-[#22272E] text-sm font-medium text-[#D1D7DF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] flex-[2] rounded-xl bg-[#FF7417] text-sm font-semibold text-[#111316] hover:bg-[#FF8838]"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
