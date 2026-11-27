import React, {useRef, useState} from 'react';
import {
  BookOpen,
  Download,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  Budget,
  Category,
  FinanceState,
  Goal,
  LedgerDrilldownFilter,
  PlanSubTab,
  ScopeFilter,
  ScopeId,
} from '../types/finance';
import {
  calculateBudgetStatuses,
  exportTransactionsToCSV,
  formatINR,
  formatMonthLabel,
  formatShortDate,
  getMonthKey,
  getTodayISO,
  parseImportedState,
  SCOPE_META,
} from '../lib/financeEngine';
import {downloadTextFile} from '../lib/storage';
import {BudgetComparisonChart} from './BudgetComparisonChart';
import {PWAInstallButton} from './PWAInstallButton';

interface PlanViewProps {
  state: FinanceState;
  scopeFilter: ScopeFilter;
  subTab: PlanSubTab;
  onChangeSubTab: (tab: PlanSubTab) => void;
  onSaveBudget: (budget: Omit<Budget, 'id'>) => void;
  onDeleteBudget: (budgetId: string) => void;
  onCreateGoal: (goal: Omit<Goal, 'id' | 'contributions' | 'status'>) => void;
  onContributeGoal: (goalId: string, amount: number, note?: string) => void;
  onToggleGoalStatus: (goalId: string) => void;
  onAddCategory: (cat: Omit<Category, 'id' | 'active'>) => void;
  onImportState: (newState: FinanceState) => void;
  onClearAllData: () => void;
  onDrilldownLedger: (filter: LedgerDrilldownFilter) => void;
  onOpenGuide: () => void;
  onNotify: (msg: string) => void;
}

export const PlanView: React.FC<PlanViewProps> = ({
  state,
  scopeFilter,
  subTab,
  onChangeSubTab,
  onSaveBudget,
  onDeleteBudget,
  onCreateGoal,
  onContributeGoal,
  onToggleGoalStatus,
  onAddCategory,
  onImportState,
  onClearAllData,
  onDrilldownLedger,
  onOpenGuide,
  onNotify,
}) => {
  const currentMonth = getMonthKey(new Date());
  const budgetStatuses = calculateBudgetStatuses(state, scopeFilter, currentMonth);
  const expenseCategories = state.categories.filter((c) => c.active && c.direction === 'expense');

  // Budget form state
  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [budScope, setBudScope] = useState<ScopeId>(
    scopeFilter === 'all' ? 'personal' : scopeFilter,
  );
  const [budCategoryId, setBudCategoryId] = useState(expenseCategories[0]?.id ?? '');
  const [budLimit, setBudLimit] = useState('5000');
  const [budError, setBudError] = useState('');

  // Goal form state
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalScope, setGoalScope] = useState<ScopeId>(
    scopeFilter === 'all' ? 'personal' : scopeFilter,
  );
  const [goalTarget, setGoalTarget] = useState('');
  const [goalSaved, setGoalSaved] = useState('0');
  const [goalDate, setGoalDate] = useState(`${new Date().getFullYear() + 1}-06-30`);
  const [goalError, setGoalError] = useState('');

  // Contribute modal state
  const [contributingGoal, setContributingGoal] = useState<Goal | null>(null);
  const [contribAmount, setContribAmount] = useState('');
  const [contribNote, setContribNote] = useState('');
  const [contribError, setContribError] = useState('');

  // Category quick add state
  const [catName, setCatName] = useState('');
  const [catDirection, setCatDirection] = useState<'expense' | 'income'>('expense');
  const [confirmReset, setConfirmReset] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredGoals = state.goals.filter(
    (g) => scopeFilter === 'all' || g.scopeId === scopeFilter,
  );

  const handleBudgetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const limit = Number(budLimit.replace(/,/g, '').trim());
    if (!Number.isFinite(limit) || limit <= 0) {
      setBudError('Enter a monthly budget limit greater than ₹0.');
      return;
    }
    if (!budCategoryId) {
      setBudError('Select a category.');
      return;
    }
    onSaveBudget({
      scopeId: budScope,
      period: currentMonth,
      categoryId: budCategoryId,
      limitAmount: limit,
    });
    setBudError('');
    setShowBudgetForm(false);
  };

  const handleGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(goalTarget.replace(/,/g, '').trim());
    const saved = Number(goalSaved.replace(/,/g, '').trim() || '0');
    if (!goalName.trim()) {
      setGoalError('Give your savings goal a clear name.');
      return;
    }
    if (!Number.isFinite(target) || target <= 0) {
      setGoalError('Enter a target amount greater than ₹0.');
      return;
    }
    onCreateGoal({
      name: goalName.trim(),
      scopeId: goalScope,
      targetAmount: target,
      savedAmount: Math.max(0, Number.isFinite(saved) ? saved : 0),
      targetDate: goalDate,
    });
    setGoalName('');
    setGoalTarget('');
    setGoalSaved('0');
    setGoalError('');
    setShowGoalForm(false);
  };

  const handleContribSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contributingGoal) return;
    const amt = Number(contribAmount.replace(/,/g, '').trim());
    if (!Number.isFinite(amt) || amt <= 0) {
      setContribError('Enter a positive contribution amount.');
      return;
    }
    onContributeGoal(contributingGoal.id, amt, contribNote.trim() || undefined);
    setContributingGoal(null);
    setContribAmount('');
    setContribNote('');
    setContribError('');
  };

  const handleAddCat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    onAddCategory({
      name: catName.trim(),
      direction: catDirection,
      applicableScopes: ['personal', 'business', 'family'],
      color: catDirection === 'income' ? '#22C55E' : '#FF7417',
    });
    setCatName('');
  };

  const handleExportJSON = () => {
    downloadTextFile(
      `finance-os-backup-${getTodayISO()}.json`,
      JSON.stringify(state, null, 2),
      'application/json',
    );
    onNotify('Downloaded full JSON backup');
  };

  const handleExportCSV = () => {
    const csv = exportTransactionsToCSV(state.transactions, state.accounts, state.categories);
    downloadTextFile(`finance-os-all-ledger-${getTodayISO()}.csv`, csv, 'text/csv;charset=utf-8;');
    onNotify(`Exported all ${state.transactions.length} transactions to CSV`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const {state: imported, error} = parseImportedState(text);
    if (error || !imported) {
      onNotify(error ?? 'Invalid backup file');
      return;
    }
    onImportState(imported);
    onNotify('Backup restored successfully');
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Sub-tab Switcher (mobile & tablet; desktop uses left sidebar directly) */}
      <div
        role="tablist"
        aria-label="Planning sections"
        className="grid grid-cols-3 gap-1 rounded-xl border border-[#2A3038] bg-[#1B1F24] p-1 lg:hidden"
      >
        {(
          [
            {id: 'budgets', label: 'Budgets'},
            {id: 'goals', label: 'Goals'},
            {id: 'settings', label: 'Data & App'},
          ] as {id: PlanSubTab; label: string}[]
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeSubTab(tab.id)}
              className={`min-h-[42px] rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap sm:text-sm ${
                active ? 'bg-[#2B323C] text-[#F3F5F7]' : 'text-[#9AA3AE] hover:text-[#F3F5F7]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* BUDGETS TAB */}
      {subTab === 'budgets' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#F3F5F7]">
                Monthly Budgets · {formatMonthLabel(currentMonth)}
              </h2>
              <p className="text-xs text-[#9AA3AE]">
                Net spending (expenses minus refunds) tracked against each category limit.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowBudgetForm((v) => !v)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#FF7417] px-4 py-2 text-xs font-semibold text-[#111316] hover:bg-[#FF8838] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Set Budget</span>
            </button>
          </div>

          {showBudgetForm && (
            <form
              onSubmit={handleBudgetSubmit}
              className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-4 space-y-3"
            >
              {budError && (
                <p role="alert" className="text-xs text-rose-400">
                  {budError}
                </p>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="bud-scope" className="block text-xs font-medium text-[#9AA3AE]">
                    Scope
                  </label>
                  <select
                    id="bud-scope"
                    value={budScope}
                    onChange={(e) => setBudScope(e.target.value as ScopeId)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3 py-2 text-sm text-[#F3F5F7]"
                  >
                    <option value="personal">Personal</option>
                    <option value="business">Business</option>
                    <option value="family">Family</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="bud-cat" className="block text-xs font-medium text-[#9AA3AE]">
                    Category
                  </label>
                  <select
                    id="bud-cat"
                    value={budCategoryId}
                    onChange={(e) => setBudCategoryId(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3 py-2 text-sm text-[#F3F5F7]"
                  >
                    {expenseCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="bud-limit" className="block text-xs font-medium text-[#9AA3AE]">
                    Monthly Limit (₹)
                  </label>
                  <input
                    id="bud-limit"
                    type="number"
                    min="1"
                    inputMode="decimal"
                    value={budLimit}
                    onChange={(e) => setBudLimit(e.target.value)}
                    className="num mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3.5 py-2 text-sm text-[#F3F5F7]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBudgetForm(false)}
                  className="min-h-[40px] rounded-lg border border-[#2A3038] bg-[#22272E] px-3.5 text-xs font-medium text-[#D1D7DF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-lg bg-[#FF7417] px-4 text-xs font-semibold text-[#111316]"
                >
                  Save Limit
                </button>
              </div>
            </form>
          )}

          {/* Recharts Bar Chart: Monthly Spending vs Defined Budget Limits */}
          <BudgetComparisonChart
            statuses={budgetStatuses}
            monthLabel={formatMonthLabel(currentMonth)}
            onSelectCategory={(categoryId) =>
              onDrilldownLedger({
                type: 'spending',
                categoryId,
                status: 'cleared',
              })
            }
          />

          {budgetStatuses.length === 0 ? (
            <div className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-10 text-center">
              <p className="text-sm font-medium text-[#F3F5F7]">No budgets set for this month</p>
              <p className="mt-1 text-xs text-[#9AA3AE]">
                Create a category cap to track how much room is left in your spending plan.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {budgetStatuses.map((b) => {
                const barWidth = Math.min(100, b.percentUsed);
                const barColor =
                  b.health === 'over'
                    ? '#EF4444'
                    : b.health === 'warning'
                      ? '#F59E0B'
                      : '#22C55E';

                return (
                  <div
                    key={b.budget.id}
                    className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-4 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-[#F3F5F7]">{b.categoryName}</h3>
                        <p className="mt-0.5 text-xs text-[#9AA3AE]">
                          <span style={{color: SCOPE_META[b.budget.scopeId].color}}>
                            {SCOPE_META[b.budget.scopeId].label}
                          </span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="num">{b.percentUsed.toFixed(0)}% used</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setBudScope(b.budget.scopeId);
                            setBudCategoryId(b.budget.categoryId);
                            setBudLimit(String(b.budget.limitAmount));
                            setBudError('');
                            setShowBudgetForm(true);
                          }}
                          aria-label={`Edit ${b.categoryName} budget limit`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#9AA3AE] hover:bg-[#22272E] hover:text-[#F3F5F7]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteBudget(b.budget.id)}
                          aria-label={`Remove ${b.categoryName} budget`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#7D8794] hover:bg-[#22272E] hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 flex items-baseline justify-between">
                      <span className="num text-xl font-bold text-[#F3F5F7]">
                        {formatINR(b.spent)}
                      </span>
                      <span className="num text-xs text-[#9AA3AE]">
                        of {formatINR(b.budget.limitAmount)}
                      </span>
                    </div>

                    <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#22272E]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{width: `${barWidth}%`, backgroundColor: barColor}}
                      />
                    </div>

                    <div className="mt-3 flex items-center justify-between text-xs">
                      <span
                        className={`num font-semibold ${
                          b.health === 'over'
                            ? 'text-rose-400'
                            : b.health === 'warning'
                              ? 'text-amber-300'
                              : 'text-emerald-400'
                        }`}
                      >
                        {b.remaining >= 0
                          ? `${formatINR(b.remaining)} remaining`
                          : `${formatINR(Math.abs(b.remaining))} over limit`}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onDrilldownLedger({
                            type: 'spending',
                            categoryId: b.budget.categoryId,
                            status: 'cleared',
                          })
                        }
                        className="font-medium text-[#D1D7DF] hover:text-[#FF7417]"
                      >
                        Inspect spend
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* GOALS TAB */}
      {subTab === 'goals' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#F3F5F7]">Savings Goals</h2>
              <p className="text-xs text-[#9AA3AE]">
                Set targets across Personal, Business, and Family scopes and log progress.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGoalForm((v) => !v)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#FF7417] px-4 py-2 text-xs font-semibold text-[#111316] hover:bg-[#FF8838] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Create Goal</span>
            </button>
          </div>

          {showGoalForm && (
            <form
              onSubmit={handleGoalSubmit}
              className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-4 space-y-3"
            >
              {goalError && (
                <p role="alert" className="text-xs text-rose-400">
                  {goalError}
                </p>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="goal-name" className="block text-xs font-medium text-[#9AA3AE]">
                    Goal Name
                  </label>
                  <input
                    id="goal-name"
                    type="text"
                    placeholder="e.g. Emergency Fund, New Bike"
                    value={goalName}
                    onChange={(e) => setGoalName(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3.5 py-2 text-sm text-[#F3F5F7]"
                  />
                </div>
                <div>
                  <label htmlFor="goal-scope" className="block text-xs font-medium text-[#9AA3AE]">
                    Scope
                  </label>
                  <select
                    id="goal-scope"
                    value={goalScope}
                    onChange={(e) => setGoalScope(e.target.value as ScopeId)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3 py-2 text-sm text-[#F3F5F7]"
                  >
                    <option value="personal">Personal</option>
                    <option value="business">Business</option>
                    <option value="family">Family</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="goal-target" className="block text-xs font-medium text-[#9AA3AE]">
                    Target Amount (₹)
                  </label>
                  <input
                    id="goal-target"
                    type="number"
                    min="1"
                    inputMode="decimal"
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                    className="num mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3.5 py-2 text-sm text-[#F3F5F7]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="goal-saved" className="block text-xs font-medium text-[#9AA3AE]">
                      Saved So Far (₹)
                    </label>
                    <input
                      id="goal-saved"
                      type="number"
                      min="0"
                      inputMode="decimal"
                      value={goalSaved}
                      onChange={(e) => setGoalSaved(e.target.value)}
                      className="num mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3 py-2 text-sm text-[#F3F5F7]"
                    />
                  </div>
                  <div>
                    <label htmlFor="goal-date" className="block text-xs font-medium text-[#9AA3AE]">
                      Target Date
                    </label>
                    <input
                      id="goal-date"
                      type="date"
                      value={goalDate}
                      onChange={(e) => setGoalDate(e.target.value)}
                      className="num mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-2.5 py-2 text-xs text-[#F3F5F7]"
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGoalForm(false)}
                  className="min-h-[40px] rounded-lg border border-[#2A3038] bg-[#22272E] px-3.5 text-xs font-medium text-[#D1D7DF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-lg bg-[#FF7417] px-4 text-xs font-semibold text-[#111316]"
                >
                  Save Goal
                </button>
              </div>
            </form>
          )}

          {filteredGoals.length === 0 ? (
            <div className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] px-4 py-12 text-center">
              <p className="text-sm font-medium text-[#D1D7DF]">No savings goals yet</p>
              <p className="mt-1 text-xs text-[#9AA3AE]">
                Set a target for an emergency fund, gadget, or trip and track contributions here.
              </p>
            </div>
          ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredGoals.map((goal) => {
              const pct =
                goal.targetAmount > 0
                  ? Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100))
                  : 0;
              const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);

              return (
                <div
                  key={goal.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-[#F3F5F7]">{goal.name}</h3>
                        <p className="mt-0.5 text-xs text-[#9AA3AE]">
                          <span style={{color: SCOPE_META[goal.scopeId].color}}>
                            {SCOPE_META[goal.scopeId].label}
                          </span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span>Target {formatShortDate(goal.targetDate)}</span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="capitalize text-[#D1D7DF]">{goal.status}</span>
                        </p>
                      </div>
                      <span className="num text-sm font-semibold text-[#FF7417]">{pct}%</span>
                    </div>

                    <div className="mt-4 flex items-baseline justify-between">
                      <span className="num text-xl font-bold text-[#F3F5F7]">
                        {formatINR(goal.savedAmount)}
                      </span>
                      <span className="num text-xs text-[#9AA3AE]">
                        of {formatINR(goal.targetAmount)}
                      </span>
                    </div>

                    <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#22272E]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: goal.status === 'completed' ? '#22C55E' : '#FF7417',
                        }}
                      />
                    </div>
                    <p className="mt-2 text-xs text-[#9AA3AE]">
                      {remaining === 0
                        ? 'Target reached'
                        : `${formatINR(remaining)} to go`}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-[#252B33] pt-3.5">
                    <button
                      type="button"
                      disabled={goal.status === 'paused'}
                      onClick={() => {
                        setContributingGoal(goal);
                        setContribAmount('');
                        setContribNote('');
                        setContribError('');
                      }}
                      className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#22272E] px-3 py-2 text-xs font-semibold text-[#F3F5F7] transition-colors hover:bg-[#2B313A] disabled:opacity-45"
                    >
                      <Plus className="h-3.5 w-3.5 text-[#FF7417]" />
                      <span>Add Contribution</span>
                    </button>
                    {goal.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => onToggleGoalStatus(goal.id)}
                        aria-label={goal.status === 'paused' ? `Resume ${goal.name}` : `Pause ${goal.name}`}
                        className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-[#2A3038] bg-[#111316] text-[#9AA3AE] hover:text-white"
                      >
                        {goal.status === 'paused' ? (
                          <Play className="h-4 w-4" />
                        ) : (
                          <Pause className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </section>
      )}

      {/* SETTINGS / DATA & APP TAB */}
      {subTab === 'settings' && (
        <section className="space-y-5">
          {/* Phone Install Card */}
          <PWAInstallButton variant="card" />

          {/* Quick Playbook Card */}
          <div className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#22272E] text-[#FF7417]">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#F3F5F7]">How to use FINANCE OS</h3>
                  <p className="mt-0.5 text-xs text-[#9AA3AE]">
                    Simple 4-step daily and Sunday routine to keep your money clear.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenGuide}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#2A3038] bg-[#22272E] px-4 py-2 text-xs font-semibold text-[#F3F5F7] hover:border-[#FF7417]/60 whitespace-nowrap shrink-0"
              >
                Open Quick Guide
              </button>
            </div>
          </div>

          {/* Custom Categories */}
          <div className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-5">
            <h2 className="text-base font-semibold text-[#F3F5F7]">Categories</h2>
            <p className="mt-0.5 text-xs text-[#9AA3AE]">
              Add your own income or expense categories for quick mobile logging.
            </p>

            <form onSubmit={handleAddCat} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                aria-label="New category name"
                placeholder="Category name (e.g. Gym, Rent)"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                className="min-h-[44px] flex-1 rounded-xl border border-[#2A3038] bg-[#111316] px-3.5 py-2 text-sm text-[#F3F5F7] placeholder:text-[#5B6472] focus:border-[#FF7417] focus:outline-none"
              />
              <select
                aria-label="Category direction"
                value={catDirection}
                onChange={(e) => setCatDirection(e.target.value as 'expense' | 'income')}
                className="min-h-[44px] rounded-xl border border-[#2A3038] bg-[#111316] px-3 py-2 text-sm text-[#F3F5F7]"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-[#FF7417] px-4 py-2 text-sm font-semibold text-[#111316] hover:bg-[#FF8838] whitespace-nowrap"
              >
                Add Category
              </button>
            </form>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold text-[#9AA3AE]">Expense Categories</p>
                <ul className="mt-2 divide-y divide-[#252B33] text-sm text-[#D1D7DF]">
                  {state.categories
                    .filter((c) => c.direction === 'expense' && c.active)
                    .map((c) => (
                      <li key={c.id} className="flex items-center gap-2.5 py-2">
                        <span
                          className="h-2.5 w-2.5 rounded-xs"
                          style={{backgroundColor: c.color}}
                          aria-hidden="true"
                        />
                        <span>{c.name}</span>
                      </li>
                    ))}
                </ul>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#9AA3AE]">Income Categories</p>
                <ul className="mt-2 divide-y divide-[#252B33] text-sm text-[#D1D7DF]">
                  {state.categories
                    .filter((c) => c.direction === 'income' && c.active)
                    .map((c) => (
                      <li key={c.id} className="flex items-center gap-2.5 py-2">
                        <span
                          className="h-2.5 w-2.5 rounded-xs"
                          style={{backgroundColor: c.color}}
                          aria-hidden="true"
                        />
                        <span>{c.name}</span>
                      </li>
                    ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Data Portability & Backup */}
          <div className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-5">
            <h2 className="text-base font-semibold text-[#F3F5F7]">Backup & Export</h2>
            <p className="mt-0.5 text-xs text-[#9AA3AE]">
              Your ledger lives privately on your device. Export anytime for spreadsheets or device
              transfers.
            </p>

            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleExportCSV}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2A3038] bg-[#22272E] px-4 py-2 text-xs font-semibold text-[#F3F5F7] hover:bg-[#2B313A]"
              >
                <Download className="h-4 w-4 text-[#FF7417]" />
                <span>Export CSV Ledger</span>
              </button>

              <button
                type="button"
                onClick={handleExportJSON}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2A3038] bg-[#22272E] px-4 py-2 text-xs font-semibold text-[#F3F5F7] hover:bg-[#2B313A]"
              >
                <Download className="h-4 w-4 text-sky-400" />
                <span>Backup JSON</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#2A3038] bg-[#111316] px-4 py-2 text-xs font-semibold text-[#D1D7DF] hover:text-white"
              >
                <Upload className="h-4 w-4 text-emerald-400" />
                <span>Restore JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Clear All Data</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllData();
                      setConfirmReset(false);
                    }}
                    className="min-h-[44px] rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[44px] rounded-xl border border-[#2A3038] bg-[#22272E] px-3 py-2 text-xs text-[#D1D7DF]"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Privacy & Financial Disclaimer (Blueprint Page 10) */}
          <div className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <p className="text-xs leading-relaxed text-[#9AA3AE]">
                <strong className="text-[#D1D7DF]">Privacy by design:</strong> FINANCE OS is a
                manual-first personal ledger. It never asks for bank passwords, UPI PINs, card CVVs,
                or OTPs. Displayed values are manually recorded and are not bank statements or
                regulated financial advice.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Goal Contribution Modal */}
      {contributingGoal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contrib-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 id="contrib-title" className="text-base font-semibold text-[#F3F5F7]">
                Contribute to {contributingGoal.name}
              </h3>
              <button
                type="button"
                onClick={() => setContributingGoal(null)}
                aria-label="Close contribution dialog"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#9AA3AE] hover:bg-[#22272E] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleContribSubmit} className="mt-4 space-y-3.5">
              {contribError && (
                <p role="alert" className="text-xs text-rose-400">
                  {contribError}
                </p>
              )}
              <div>
                <label htmlFor="contrib-amount" className="block text-xs font-medium text-[#9AA3AE]">
                  Amount (INR)
                </label>
                <input
                  id="contrib-amount"
                  type="number"
                  min="1"
                  step="0.01"
                  inputMode="decimal"
                  placeholder="1000"
                  value={contribAmount}
                  onChange={(e) => setContribAmount(e.target.value)}
                  className="num mt-1.5 min-h-[46px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3.5 py-2 text-lg font-semibold text-[#F3F5F7] focus:border-[#FF7417] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="contrib-note" className="block text-xs font-medium text-[#9AA3AE]">
                  Note (optional)
                </label>
                <input
                  id="contrib-note"
                  type="text"
                  placeholder="e.g. Monthly savings transfer"
                  value={contribNote}
                  onChange={(e) => setContribNote(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#2A3038] bg-[#111316] px-3.5 py-2 text-sm text-[#F3F5F7] placeholder:text-[#5B6472] focus:border-[#FF7417] focus:outline-none"
                />
              </div>
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setContributingGoal(null)}
                  className="min-h-[44px] flex-1 rounded-xl border border-[#2A3038] bg-[#22272E] text-sm font-medium text-[#D1D7DF]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] flex-[2] rounded-xl bg-[#FF7417] text-sm font-semibold text-[#111316] hover:bg-[#FF8838]"
                >
                  Record Contribution
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
