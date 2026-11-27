import React from 'react';
import {X} from 'lucide-react';

interface QuickGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    num: '01',
    title: 'Log in 5 seconds with the orange + button',
    body: 'Right after any UPI scan, cash payment, or income, tap + at the bottom center. Pick Expense, Income, Transfer, or Refund, enter the INR amount, choose Personal / Business / Family, and tap Save.',
  },
  {
    num: '02',
    title: 'Keep Transfers & Refunds clean',
    body: 'Moving money from your bank to UPI wallet? Always choose Transfer so it never inflates spending. Got money back from a cancelled order? Choose Refund so it lowers net spending instead of counting as income.',
  },
  {
    num: '03',
    title: 'Check Budgets before spending',
    body: 'Open Plan → Budgets to see the Spending vs Limit bar chart. Orange means on track, amber means 80%+ used, and red means over cap. Tap any bar or card to inspect the exact transactions behind it.',
  },
  {
    num: '04',
    title: '5-minute Sunday check-in',
    body: 'Once a week: clear any Pending entries in Ledger, tap Reconcile on Accounts to match your real bank/cash balance, add a contribution to a Goal, and export a JSON backup in Plan → Data & App.',
  },
];

export const QuickGuideModal: React.FC<QuickGuideModalProps> = ({open, onClose}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
    >
      <div className="flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-3xl border border-[#2A3038] bg-[#1B1F24] shadow-2xl sm:rounded-2xl">
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-[#3B434E]" />
        </div>

        <div className="flex items-center justify-between border-b border-[#252B33] px-5 py-4">
          <div>
            <h2 id="guide-modal-title" className="text-base font-semibold text-[#F3F5F7]">
              How to Use FINANCE OS
            </h2>
            <p className="text-xs text-[#9AA3AE]">Simple 4-step routine for your phone</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#9AA3AE] hover:bg-[#22272E] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {STEPS.map((step) => (
            <div key={step.num} className="flex items-start gap-3.5">
              <span className="num mt-0.5 text-xs font-semibold text-[#FF7417]">{step.num}</span>
              <div>
                <h3 className="text-sm font-semibold text-[#F3F5F7]">{step.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#9AA3AE]">{step.body}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-[#252B33] px-5 py-3.5 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] w-full rounded-xl bg-[#FF7417] text-sm font-semibold text-[#111316] hover:bg-[#FF8838]"
          >
            Start Tracking
          </button>
        </div>
      </div>
    </div>
  );
};
