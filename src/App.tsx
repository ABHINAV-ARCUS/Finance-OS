/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowLeftRight,
  HelpCircle,
  LayoutDashboard,
  PieChart,
  Plus,
  Settings,
  Target,
  Wallet,
} from 'lucide-react';
import type {
  Account,
  ActiveTab,
  Budget,
  Category,
  FinanceState,
  Goal,
  LedgerDrilldownFilter,
  PeriodFilter,
  PlanSubTab,
  ScopeFilter,
  ScopeId,
  Transaction,
  TransactionType,
} from './types/finance';
import {
  buildAccountReconciliation,
  formatINR,
  fromPaise,
  getTodayISO,
  toPaise,
} from './lib/financeEngine';
import {loadFinanceState, resetFinanceStateToSeed, saveFinanceState} from './lib/storage';
import {CommandCentreView} from './components/CommandCentreView';
import {LedgerView} from './components/LedgerView';
import {AccountsView} from './components/AccountsView';
import {PlanView} from './components/PlanView';
import {TransactionSheet} from './components/TransactionSheet';
import {QuickGuideModal} from './components/QuickGuideModal';
import {PWAInstallButton} from './components/PWAInstallButton';
import {OfflineIndicator} from './components/OfflineIndicator';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [state, setState] = useState<FinanceState>(() => loadFinanceState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [planSubTab, setPlanSubTab] = useState<PlanSubTab>('budgets');
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('this_month');
  const [ledgerFilter, setLedgerFilter] = useState<LedgerDrilldownFilter>({
    type: 'all',
    status: 'all',
  });

  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetDefaultType, setSheetDefaultType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    saveFinanceState(state);
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = (msg: string) => setToast(msg);

  const recentExpenses = useMemo(
    () =>
      state.transactions
        .filter((t) => t.type === 'expense' && t.status === 'cleared')
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 15),
    [state.transactions],
  );

  const openQuickAdd = (defaultType: TransactionType = 'expense') => {
    setEditingTx(null);
    setSheetDefaultType(defaultType);
    setSheetOpen(true);
  };

  const openEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setSheetDefaultType(tx.type);
    setSheetOpen(true);
  };

  const handleSaveTransaction = (
    txData: Omit<Transaction, 'id' | 'createdAt'>,
    editingId?: string,
  ) => {
    const nowIso = new Date().toISOString();

    if (editingId) {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) =>
          tx.id === editingId ? {...tx, ...txData, updatedAt: nowIso} : tx,
        ),
        auditLog: [
          {
            id: makeId('aud'),
            entity: 'transaction',
            entityId: editingId,
            action: 'update',
            summary: `Updated ${txData.type} (${formatINR(txData.amount)})`,
            timestamp: nowIso,
          },
          ...prev.auditLog.slice(0, 49),
        ],
      }));
      notify('Transaction updated');
    } else {
      const created: Transaction = {
        ...txData,
        id: makeId('tx'),
        createdAt: nowIso,
      };
      setState((prev) => ({
        ...prev,
        transactions: [created, ...prev.transactions],
        auditLog: [
          {
            id: makeId('aud'),
            entity: 'transaction',
            entityId: created.id,
            action: 'create',
            summary: `Recorded ${created.type} of ${formatINR(created.amount)}`,
            timestamp: nowIso,
          },
          ...prev.auditLog.slice(0, 49),
        ],
      }));
      notify(`Saved ${txData.type} · ${formatINR(txData.amount)}`);
    }
  };

  const handleDeleteTransaction = (txId: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const target = prev.transactions.find((t) => t.id === txId);
      return {
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== txId),
        auditLog: [
          {
            id: makeId('aud'),
            entity: 'transaction',
            entityId: txId,
            action: 'delete',
            summary: target
              ? `Deleted ${target.type} (${formatINR(target.amount)})`
              : 'Deleted transaction',
            timestamp: nowIso,
          },
          ...prev.auditLog.slice(0, 49),
        ],
      };
    });
    notify('Transaction deleted');
  };

  const handleDuplicateTransaction = (tx: Transaction) => {
    const nowIso = new Date().toISOString();
    const copy: Transaction = {
      ...tx,
      id: makeId('tx'),
      date: getTodayISO(),
      createdAt: nowIso,
      updatedAt: undefined,
    };
    setState((prev) => ({
      ...prev,
      transactions: [copy, ...prev.transactions],
    }));
    notify('Duplicated transaction for today');
  };

  const handleMarkCleared = (txId: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) =>
        t.id === txId ? {...t, status: 'cleared', updatedAt: nowIso} : t,
      ),
      auditLog: [
        {
          id: makeId('aud'),
          entity: 'transaction',
          entityId: txId,
          action: 'clear',
          summary: 'Marked pending transaction as cleared',
          timestamp: nowIso,
        },
        ...prev.auditLog.slice(0, 49),
      ],
    }));
    notify('Marked as cleared');
  };

  const handleAddAccount = (accData: Omit<Account, 'id' | 'reconciliations' | 'active'>) => {
    const nowIso = new Date().toISOString();
    const created: Account = {
      ...accData,
      id: makeId('acc'),
      active: true,
      reconciliations: [],
    };
    setState((prev) => ({
      ...prev,
      accounts: [...prev.accounts, created],
      auditLog: [
        {
          id: makeId('aud'),
          entity: 'account',
          entityId: created.id,
          action: 'create',
          summary: `Added account ${created.name}`,
          timestamp: nowIso,
        },
        ...prev.auditLog.slice(0, 49),
      ],
    }));
    notify(`Added ${created.name}`);
  };

  const handleArchiveAccount = (accountId: string) => {
    const nowIso = new Date().toISOString();
    setState((prev) => {
      const target = prev.accounts.find((a) => a.id === accountId);
      return {
        ...prev,
        accounts: prev.accounts.map((a) => (a.id === accountId ? {...a, active: false} : a)),
        auditLog: [
          {
            id: makeId('aud'),
            entity: 'account',
            entityId: accountId,
            action: 'archive',
            summary: `Archived account ${target?.name ?? ''}`,
            timestamp: nowIso,
          },
          ...prev.auditLog.slice(0, 49),
        ],
      };
    });
    notify('Account archived');
  };

  const handleReconcileAccount = (params: {
    accountId: string;
    statementBalance: number;
    date: string;
    note?: string;
  }) => {
    setState((prev) => {
      const acc = prev.accounts.find((a) => a.id === params.accountId);
      if (!acc) return prev;
      const result = buildAccountReconciliation({
        account: acc,
        statementBalance: params.statementBalance,
        date: params.date,
        note: params.note,
        transactions: prev.transactions,
        idGenerator: makeId,
      });

      return {
        ...prev,
        accounts: prev.accounts.map((a) => (a.id === acc.id ? result.updatedAccount : a)),
        transactions: result.adjustmentTx
          ? [result.adjustmentTx, ...prev.transactions]
          : prev.transactions,
        auditLog: [result.auditEvent, ...prev.auditLog.slice(0, 49)],
      };
    });
    notify('Account reconciled');
  };

  const handleSaveBudget = (budData: Omit<Budget, 'id'>) => {
    setState((prev) => {
      const existing = prev.budgets.find(
        (b) =>
          b.scopeId === budData.scopeId &&
          b.period === budData.period &&
          b.categoryId === budData.categoryId,
      );
      if (existing) {
        return {
          ...prev,
          budgets: prev.budgets.map((b) =>
            b.id === existing.id ? {...b, limitAmount: budData.limitAmount} : b,
          ),
        };
      }
      return {
        ...prev,
        budgets: [...prev.budgets, {...budData, id: makeId('bud')}],
      };
    });
    notify('Monthly budget saved');
  };

  const handleDeleteBudget = (budgetId: string) => {
    setState((prev) => ({
      ...prev,
      budgets: prev.budgets.filter((b) => b.id !== budgetId),
    }));
    notify('Budget removed');
  };

  const handleCreateGoal = (goalData: Omit<Goal, 'id' | 'contributions' | 'status'>) => {
    const status: Goal['status'] =
      goalData.savedAmount >= goalData.targetAmount ? 'completed' : 'active';
    const created: Goal = {
      ...goalData,
      id: makeId('goal'),
      status,
      contributions: [],
    };
    setState((prev) => ({
      ...prev,
      goals: [created, ...prev.goals],
    }));
    notify(`Goal "${created.name}" created`);
  };

  const handleContributeGoal = (goalId: string, amount: number, note?: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const nextSaved = fromPaise(toPaise(g.savedAmount) + toPaise(amount));
        return {
          ...g,
          savedAmount: nextSaved,
          status: nextSaved >= g.targetAmount ? 'completed' : g.status,
          contributions: [
            {id: makeId('gc'), date: getTodayISO(), amount, note},
            ...g.contributions,
          ],
        };
      }),
    }));
    notify(`Added ${formatINR(amount)} to goal`);
  };

  const handleToggleGoalStatus = (goalId: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId ? {...g, status: g.status === 'paused' ? 'active' : 'paused'} : g,
      ),
    }));
  };

  const handleAddCategory = (catData: Omit<Category, 'id' | 'active'>) => {
    const created: Category = {
      ...catData,
      id: makeId('cat'),
      active: true,
    };
    setState((prev) => ({
      ...prev,
      categories: [...prev.categories, created],
    }));
    notify(`Added category "${created.name}"`);
  };

  const handleDrilldownLedger = (filter: LedgerDrilldownFilter) => {
    setLedgerFilter(filter);
    setActiveTab('ledger');
  };

  const handleNavigateTab = (tab: ActiveTab, sub?: PlanSubTab) => {
    setActiveTab(tab);
    if (sub) setPlanSubTab(sub);
  };

  const pageTitle =
    activeTab === 'home'
      ? 'Command Centre'
      : activeTab === 'ledger'
        ? 'Transactions'
        : activeTab === 'accounts'
          ? 'Accounts'
          : planSubTab === 'budgets'
            ? 'Budgets'
            : planSubTab === 'goals'
              ? 'Goals'
              : 'Data & App';

  const defaultScopeForSheet: ScopeId = scopeFilter === 'all' ? 'personal' : scopeFilter;

  return (
    <div className="min-h-dvh bg-[#111316] text-[#F3F5F7] lg:flex">
      {/* Desktop Left Sidebar (240px) */}
      <aside className="hidden lg:flex lg:w-[244px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[#232830] lg:bg-[#15181C]">
        <div className="flex h-16 items-center gap-2.5 border-b border-[#232830] px-5">
          <img
            src="/icon.svg"
            alt=""
            className="h-7 w-7 rounded-md"
            width={28}
            height={28}
          />
          <span className="text-base font-bold tracking-tight text-[#F3F5F7] whitespace-nowrap">
            FINANCE <span className="text-[#FF7417]">OS</span>
          </span>
        </div>

        <nav aria-label="Main navigation" className="flex-1 space-y-1 px-3 py-4">
          <SidebarButton
            active={activeTab === 'home'}
            icon={<LayoutDashboard className="h-4 w-4" />}
            label="Command Centre"
            onClick={() => setActiveTab('home')}
          />
          <SidebarButton
            active={activeTab === 'ledger'}
            icon={<ArrowLeftRight className="h-4 w-4" />}
            label="Transactions"
            onClick={() => setActiveTab('ledger')}
          />
          <SidebarButton
            active={activeTab === 'accounts'}
            icon={<Wallet className="h-4 w-4" />}
            label="Accounts"
            onClick={() => setActiveTab('accounts')}
          />
          <SidebarButton
            active={activeTab === 'plan' && planSubTab === 'budgets'}
            icon={<PieChart className="h-4 w-4" />}
            label="Budgets"
            onClick={() => handleNavigateTab('plan', 'budgets')}
          />
          <SidebarButton
            active={activeTab === 'plan' && planSubTab === 'goals'}
            icon={<Target className="h-4 w-4" />}
            label="Goals"
            onClick={() => handleNavigateTab('plan', 'goals')}
          />
          <SidebarButton
            active={activeTab === 'plan' && planSubTab === 'settings'}
            icon={<Settings className="h-4 w-4" />}
            label="Data & App"
            onClick={() => handleNavigateTab('plan', 'settings')}
          />
        </nav>

        <div className="border-t border-[#232830] p-4 space-y-3">
          <PWAInstallButton variant="compact" />
          <p className="text-[11px] leading-relaxed text-[#7D8794]">
            INR (₹) · Local-first ledger. Works offline on phone and desktop.
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact Top Header (52px mobile / 64px desktop) */}
        <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between gap-4 border-b border-[#232830] bg-[#111316]/90 px-4 backdrop-blur-md lg:h-16 lg:px-8">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/icon.svg"
              alt=""
              className="h-6 w-6 rounded-md lg:hidden"
              width={24}
              height={24}
            />
            <h1 className="truncate text-base font-bold tracking-tight text-[#F3F5F7] lg:text-lg">
              <span className="lg:hidden">
                FINANCE <span className="text-[#FF7417]">OS</span>
              </span>
              <span className="hidden lg:inline">{pageTitle}</span>
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="lg:hidden">
              <PWAInstallButton variant="compact" />
            </div>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              aria-label="How to use FINANCE OS"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[#9AA3AE] transition-colors hover:bg-[#1B1F24] hover:text-[#F3F5F7]"
            >
              <HelpCircle className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => openQuickAdd('expense')}
              className="hidden lg:inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#FF7417] px-4 py-2 text-sm font-semibold text-[#111316] transition-colors hover:bg-[#FF8838] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add Transaction</span>
            </button>
          </div>
        </header>

        {/* Scrollable Content Viewport */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-4 sm:px-6 lg:px-8 lg:pb-10 lg:pt-6">
          {activeTab === 'home' && (
            <CommandCentreView
              state={state}
              scopeFilter={scopeFilter}
              periodFilter={periodFilter}
              onChangeScope={setScopeFilter}
              onChangePeriod={setPeriodFilter}
              onOpenQuickAdd={openQuickAdd}
              onEditTransaction={openEditTransaction}
              onDrilldownLedger={handleDrilldownLedger}
              onNavigateTab={handleNavigateTab}
            />
          )}

          {activeTab === 'ledger' && (
            <LedgerView
              state={state}
              scopeFilter={scopeFilter}
              periodFilter={periodFilter}
              activeFilter={ledgerFilter}
              onChangeScope={setScopeFilter}
              onChangePeriod={setPeriodFilter}
              onChangeFilter={setLedgerFilter}
              onOpenQuickAdd={openQuickAdd}
              onEditTransaction={openEditTransaction}
              onMarkCleared={handleMarkCleared}
              onNotify={notify}
            />
          )}

          {activeTab === 'accounts' && (
            <AccountsView
              state={state}
              scopeFilter={scopeFilter}
              onAddAccount={handleAddAccount}
              onArchiveAccount={handleArchiveAccount}
              onReconcileAccount={handleReconcileAccount}
              onViewAccountLedger={handleDrilldownLedger}
            />
          )}

          {activeTab === 'plan' && (
            <PlanView
              state={state}
              scopeFilter={scopeFilter}
              subTab={planSubTab}
              onChangeSubTab={setPlanSubTab}
              onSaveBudget={handleSaveBudget}
              onDeleteBudget={handleDeleteBudget}
              onCreateGoal={handleCreateGoal}
              onContributeGoal={handleContributeGoal}
              onToggleGoalStatus={handleToggleGoalStatus}
              onAddCategory={handleAddCategory}
              onImportState={(newState) => setState(newState)}
              onResetDemoData={() => {
                setState(resetFinanceStateToSeed());
                notify('Sample data restored');
              }}
              onDrilldownLedger={handleDrilldownLedger}
              onOpenGuide={() => setGuideOpen(true)}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Thumb Navigation Bar (64px — keeps total sticky height <= 15% of 844px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#232830] bg-[#15181C]/95 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1">
          <MobileTabButton
            active={activeTab === 'home'}
            icon={<LayoutDashboard className="h-5 w-5" />}
            label="Home"
            onClick={() => setActiveTab('home')}
          />
          <MobileTabButton
            active={activeTab === 'ledger'}
            icon={<ArrowLeftRight className="h-5 w-5" />}
            label="Ledger"
            onClick={() => setActiveTab('ledger')}
          />
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => openQuickAdd('expense')}
              aria-label="Add transaction"
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF7417] text-[#111316] shadow-lg shadow-[#FF7417]/20 transition-transform active:scale-95"
            >
              <Plus className="h-6 w-6 stroke-[2.5]" />
            </button>
          </div>
          <MobileTabButton
            active={activeTab === 'accounts'}
            icon={<Wallet className="h-5 w-5" />}
            label="Accounts"
            onClick={() => setActiveTab('accounts')}
          />
          <MobileTabButton
            active={activeTab === 'plan'}
            icon={<PieChart className="h-5 w-5" />}
            label="Plan"
            onClick={() => setActiveTab('plan')}
          />
        </div>
      </nav>

      {/* Quick Add / Edit Transaction Drawer */}
      <TransactionSheet
        open={sheetOpen}
        accounts={state.accounts}
        categories={state.categories}
        recentExpenses={recentExpenses}
        defaultScope={defaultScopeForSheet}
        defaultType={sheetDefaultType}
        editingTx={editingTx}
        onClose={() => setSheetOpen(false)}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
        onDuplicate={handleDuplicateTransaction}
      />

      <QuickGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 right-4 z-50 rounded-xl border border-[#2A3038] bg-[#22272E] px-4 py-2.5 text-xs font-medium text-[#F3F5F7] shadow-xl lg:bottom-6 lg:right-6"
        >
          {toast}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}

const SidebarButton: React.FC<{
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}> = ({active, icon, label, onClick}) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
      active
        ? 'bg-[#22272E] font-semibold text-[#F3F5F7]'
        : 'text-[#9AA3AE] hover:bg-[#1B1F24] hover:text-[#F3F5F7]'
    }`}
  >
    <span className={active ? 'text-[#FF7417]' : 'text-[#7D8794]'}>{icon}</span>
    <span>{label}</span>
  </button>
);

const MobileTabButton: React.FC<{
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}> = ({active, icon, label, onClick}) => (
  <button
    type="button"
    onClick={onClick}
    aria-current={active ? 'page' : undefined}
    className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors ${
      active ? 'text-[#FF7417]' : 'text-[#9AA3AE] hover:text-[#F3F5F7]'
    }`}
  >
    {icon}
    <span className="text-[11px] font-medium leading-none">{label}</span>
  </button>
);
