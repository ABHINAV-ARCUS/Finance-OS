import React, {useState} from 'react';
import type {CategorySpendItem, MonthlyTrendPoint} from '../lib/financeEngine';
import {formatINR} from '../lib/financeEngine';

interface SpendingTrendChartProps {
  data: MonthlyTrendPoint[];
}

export const SpendingTrendChart: React.FC<SpendingTrendChartProps> = ({data}) => {
  const [selectedIndex, setSelectedIndex] = useState<number>(Math.max(0, data.length - 1));
  const hasAnyData = data.some((d) => d.income > 0 || d.netSpending > 0);

  if (!hasAnyData) {
    return (
      <div className="flex h-[185px] flex-col items-center justify-center text-center">
        <p className="text-sm font-medium text-[#D1D7DF]">No cash flow history yet</p>
        <p className="mt-1 text-xs text-[#9AA3AE]">
          Add your first income or expense to see your 6-month trend.
        </p>
      </div>
    );
  }

  const safeIndex = Math.min(selectedIndex, Math.max(0, data.length - 1));
  const activePoint = data[safeIndex];

  const width = 520;
  const height = 190;
  const padLeft = 48;
  const padRight = 16;
  const padTop = 14;
  const padBottom = 28;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const maxVal = Math.max(
    1000,
    ...data.map((d) => Math.max(d.income, d.netSpending)),
  );
  // Round ceiling to clean step
  const stepBase = maxVal > 50000 ? 25000 : maxVal > 10000 ? 5000 : 1000;
  const yMax = Math.ceil(maxVal / stepBase) * stepBase;

  const getX = (idx: number) =>
    data.length <= 1 ? padLeft + chartW / 2 : padLeft + (idx / (data.length - 1)) * chartW;
  const getY = (val: number) => padTop + chartH - (val / yMax) * chartH;

  const buildPath = (values: number[]) =>
    values
      .map((val, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(val).toFixed(1)}`)
      .join(' ');

  const incomePath = buildPath(data.map((d) => d.income));
  const spendingPath = buildPath(data.map((d) => d.netSpending));

  const spendingArea =
    data.length > 0
      ? `${spendingPath} L ${getX(data.length - 1).toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`
      : '';

  const yTicks = [0, 0.5, 1].map((ratio) => ({
    val: yMax * ratio,
    y: getY(yMax * ratio),
  }));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-4 text-xs text-[#9AA3AE]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-xs bg-[#22C55E]" aria-hidden="true" />
            Income
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-xs bg-[#FF7417]" aria-hidden="true" />
            Net Spending
          </span>
        </div>
        {activePoint && (
          <div className="flex items-center gap-3 text-xs">
            <span className="font-medium text-[#F3F5F7]">{activePoint.label}</span>
            <span className="num text-emerald-400">{formatINR(activePoint.income, {compact: true})}</span>
            <span className="text-[#4B5563]" aria-hidden="true">/</span>
            <span className="num text-[#FF7417]">{formatINR(activePoint.netSpending, {compact: true})}</span>
          </div>
        )}
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-[185px] w-full select-none"
          role="img"
          aria-label="6-month income and net spending trend"
        >
          <defs>
            <linearGradient id="spendAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF7417" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#FF7417" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {yTicks.map((tick) => (
            <g key={tick.val}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={tick.y}
                y2={tick.y}
                stroke="#2A3038"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                fill="#7D8794"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                {formatINR(tick.val, {compact: true})}
              </text>
            </g>
          ))}

          {spendingArea && <path d={spendingArea} fill="url(#spendAreaGrad)" />}

          <path
            d={incomePath}
            fill="none"
            stroke="#22C55E"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <path
            d={spendingPath}
            fill="none"
            stroke="#FF7417"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {data.map((pt, idx) => {
            const x = getX(idx);
            const isSelected = idx === safeIndex;
            return (
              <g key={pt.monthKey}>
                {isSelected && (
                  <line
                    x1={x}
                    x2={x}
                    y1={padTop}
                    y2={padTop + chartH}
                    stroke="#3B434E"
                    strokeWidth="1"
                  />
                )}
                <circle
                  cx={x}
                  cy={getY(pt.income)}
                  r={isSelected ? 4.5 : 3}
                  fill="#111316"
                  stroke="#22C55E"
                  strokeWidth="2"
                />
                <circle
                  cx={x}
                  cy={getY(pt.netSpending)}
                  r={isSelected ? 4.5 : 3}
                  fill="#111316"
                  stroke="#FF7417"
                  strokeWidth="2"
                />
                <text
                  x={x}
                  y={height - 8}
                  textAnchor="middle"
                  fill={isSelected ? '#F3F5F7' : '#7D8794'}
                  fontSize="11"
                  fontWeight={isSelected ? '600' : '400'}
                >
                  {pt.label}
                </text>
                <rect
                  x={x - chartW / Math.max(data.length * 2, 2)}
                  y={padTop}
                  width={chartW / Math.max(data.length, 1)}
                  height={chartH + padBottom}
                  fill="transparent"
                  className="cursor-pointer"
                  onClick={() => setSelectedIndex(idx)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

interface CategoryDonutChartProps {
  items: CategorySpendItem[];
  totalSpending: number;
  onSelectCategory: (categoryId: string) => void;
}

export const CategoryDonutChart: React.FC<CategoryDonutChartProps> = ({
  items,
  totalSpending,
  onSelectCategory,
}) => {
  if (items.length === 0 || totalSpending <= 0) {
    return (
      <div className="flex h-[185px] flex-col items-center justify-center text-center">
        <p className="text-sm font-medium text-[#D1D7DF]">No cleared spending in this view</p>
        <p className="mt-1 text-xs text-[#9AA3AE]">
          Add an expense or switch period to inspect category breakdown.
        </p>
      </div>
    );
  }

  const topItems = items.slice(0, 5);
  const size = 124;
  const stroke = 16;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  let offsetAcc = 0;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <div className="relative h-[124px] w-[124px] shrink-0">
        <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90 h-full w-full">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#22272E"
            strokeWidth={stroke}
          />
          {items.map((item) => {
            const frac = item.sharePercent / 100;
            const dash = Math.max(0, frac * circumference - 2);
            const dashOffset = -offsetAcc;
            offsetAcc += frac * circumference;
            return (
              <circle
                key={item.categoryId}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={item.color}
                strokeWidth={stroke}
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
              />
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] text-[#9AA3AE]">Net Spend</span>
          <span className="num text-xs font-semibold text-[#F3F5F7]">
            {formatINR(totalSpending, {compact: true})}
          </span>
        </div>
      </div>

      <div className="w-full min-w-0 flex-1 space-y-1">
        {topItems.map((item) => (
          <button
            key={item.categoryId}
            type="button"
            onClick={() => onSelectCategory(item.categoryId)}
            className="flex min-h-[38px] w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[#22272E]"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-xs"
                style={{backgroundColor: item.color}}
                aria-hidden="true"
              />
              <span className="truncate text-[13px] text-[#D1D7DF]">{item.name}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="num text-xs font-medium text-[#F3F5F7]">
                {formatINR(item.netAmount)}
              </span>
              <span className="num w-8 text-right text-xs text-[#9AA3AE]">
                {item.sharePercent.toFixed(0)}%
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
