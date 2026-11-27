import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {BudgetChartRow, BudgetStatusItem} from '../lib/financeEngine';
import {buildBudgetChartData, formatINR} from '../lib/financeEngine';

interface BudgetComparisonChartProps {
  statuses: BudgetStatusItem[];
  monthLabel: string;
  onSelectCategory: (categoryId: string) => void;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{payload: BudgetChartRow}>;
}

const BudgetTooltip: React.FC<CustomTooltipProps> = ({active, payload}) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;

  const statusText =
    row.health === 'over'
      ? `Over by ${formatINR(Math.abs(row.remaining))}`
      : row.health === 'warning'
        ? `${formatINR(row.remaining)} left (near limit)`
        : `${formatINR(row.remaining)} remaining`;

  return (
    <div className="rounded-xl border border-[#2F3640] bg-[#15181C] px-3.5 py-2.5 shadow-xl">
      <p className="text-xs font-semibold text-[#F3F5F7]">{row.categoryName}</p>
      <p className="text-[11px] text-[#9AA3AE]">
        {row.scopeLabel} · {row.percentUsed.toFixed(0)}% used
      </p>
      <div className="mt-2 space-y-1 text-xs">
        <div className="flex items-center justify-between gap-5">
          <span className="text-[#9AA3AE]">Actual Spent</span>
          <span className="num font-semibold text-[#F3F5F7]">{formatINR(row.spent)}</span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="text-[#9AA3AE]">Budget Limit</span>
          <span className="num font-medium text-[#D1D7DF]">{formatINR(row.limit)}</span>
        </div>
      </div>
      <p
        className={`num mt-2 border-t border-[#252B33] pt-1.5 text-[11px] font-semibold ${
          row.health === 'over'
            ? 'text-rose-400'
            : row.health === 'warning'
              ? 'text-amber-300'
              : 'text-emerald-400'
        }`}
      >
        {statusText}
      </p>
    </div>
  );
};

export const BudgetComparisonChart: React.FC<BudgetComparisonChartProps> = ({
  statuses,
  monthLabel,
  onSelectCategory,
}) => {
  const summary = buildBudgetChartData(statuses);

  if (summary.rows.length === 0) {
    return null;
  }

  const getSpentBarColor = (health: BudgetChartRow['health']) => {
    if (health === 'over') return '#EF4444';
    if (health === 'warning') return '#F59E0B';
    return '#FF7417';
  };

  return (
    <section
      aria-label="Monthly spending vs budget limits chart"
      className="rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-4 sm:p-5"
    >
      {/* Top Header + Clean 3-Stat Budget Summary */}
      <div className="flex flex-col gap-3 border-b border-[#252B33] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-[#F3F5F7]">Spending vs Budget Limit</h3>
          <p className="mt-0.5 text-xs text-[#9AA3AE]">
            {monthLabel} · Tap any category bar to inspect ledger items
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 text-left sm:flex sm:items-center sm:gap-5 sm:text-right">
          <div>
            <p className="text-[11px] text-[#9AA3AE]">Budgeted</p>
            <p className="num text-sm font-semibold text-[#F3F5F7]">
              {formatINR(summary.totalLimit)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#9AA3AE]">Net Spent</p>
            <p className="num text-sm font-semibold text-[#FF7417]">
              {formatINR(summary.totalSpent)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#9AA3AE]">
              {summary.totalRemaining >= 0 ? 'Remaining' : 'Over Limit'}
            </p>
            <p
              className={`num text-sm font-semibold ${
                summary.totalRemaining >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatINR(Math.abs(summary.totalRemaining))}
            </p>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#9AA3AE]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-[#323A46]" aria-hidden="true" />
          Budget Limit
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-[#FF7417]" aria-hidden="true" />
          On Track
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-[#F59E0B]" aria-hidden="true" />
          Near Limit (80%+)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-[#EF4444]" aria-hidden="true" />
          Over Limit
        </span>
      </div>

      {/* Recharts Bar Chart */}
      <div className="mt-4 h-[230px] w-full sm:h-[260px]" data-testid="budget-bar-chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={summary.rows}
            margin={{top: 8, right: 8, left: -12, bottom: 4}}
            barGap={6}
            barCategoryGap="24%"
          >
            <CartesianGrid stroke="#252B33" strokeDasharray="3 4" vertical={false} />
            <XAxis
              dataKey="shortName"
              axisLine={false}
              tickLine={false}
              interval={0}
              tick={{fill: '#9AA3AE', fontSize: 11}}
              dy={6}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{fill: '#7D8794', fontSize: 11, fontFamily: 'IBM Plex Mono, monospace'}}
              tickFormatter={(value: number) => formatINR(value, {compact: true})}
              width={58}
            />
            <Tooltip
              content={<BudgetTooltip />}
              cursor={{fill: 'rgba(255, 255, 255, 0.04)'}}
            />
            <Bar
              dataKey="limit"
              name="Budget Limit"
              fill="#323A46"
              radius={[6, 6, 0, 0]}
              maxBarSize={28}
              isAnimationActive={false}
              onClick={(_entry, index) => {
                const row = summary.rows[index];
                if (row) onSelectCategory(row.categoryId);
              }}
              className="cursor-pointer"
            />
            <Bar
              dataKey="spent"
              name="Actual Spent"
              radius={[6, 6, 0, 0]}
              maxBarSize={28}
              isAnimationActive={false}
              onClick={(_entry, index) => {
                const row = summary.rows[index];
                if (row) onSelectCategory(row.categoryId);
              }}
              className="cursor-pointer"
            >
              {summary.rows.map((row) => (
                <Cell key={row.budgetId} fill={getSpentBarColor(row.health)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};
