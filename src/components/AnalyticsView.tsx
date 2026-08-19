import React, { useState } from 'react';
import {
  PieChart as PieChartIcon,
  TrendingDown,
  TrendingUp,
  Target,
  BarChart3,
  Calendar,
  AlertTriangle,
  SlidersHorizontal,
  Printer,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { Transaction, Budget } from '../types';
import { DEFAULT_CATEGORIES } from '../constants/categories';
import { CategoryIcon } from './CategoryIcon';

interface AnalyticsViewProps {
  transactions: Transaction[];
  currentMonth: string;
  budget: Budget;
  onOpenBudgetModal: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  transactions,
  currentMonth,
  budget,
  onOpenBudgetModal,
}) => {
  const [activeTab, setActiveTab] = useState<'expense' | 'income'>('expense');

  const monthTransactions = transactions.filter((t) => t.date.startsWith(currentMonth));

  const totalExpense = monthTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalIncome = monthTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const netBalance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Math.max(0, Math.round((netBalance / totalIncome) * 100)) : 0;

  // 分類統計
  const targetType = activeTab;
  const currentTypeTotal = targetType === 'expense' ? totalExpense : totalIncome;

  const categoryTotals: Record<string, number> = {};
  monthTransactions
    .filter((t) => t.type === targetType)
    .forEach((t) => {
      categoryTotals[t.categoryId] = (categoryTotals[t.categoryId] || 0) + t.amount;
    });

  const sortedCategories = Object.entries(categoryTotals)
    .map(([categoryId, amount]) => {
      const catMeta = DEFAULT_CATEGORIES.find((c) => c.id === categoryId) || {
        name: categoryId,
        icon: 'MoreHorizontal',
        color: '#64748B',
      };
      const percentage = currentTypeTotal > 0 ? (amount / currentTypeTotal) * 100 : 0;
      return {
        id: categoryId,
        name: catMeta.name,
        icon: catMeta.icon,
        color: catMeta.color,
        amount,
        percentage,
      };
    })
    .sort((a, b) => b.amount - a.amount);

  // 每日支出走勢數據 (當月1號到月底)
  const [yearStr, monthStr] = currentMonth.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const daysInMonth = new Date(year, month, 0).getDate();

  const dailyAmounts: { day: number; dateStr: string; amount: number }[] = Array.from(
    { length: daysInMonth },
    (_, i) => {
      const day = i + 1;
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const amount = monthTransactions
        .filter((t) => t.date === dateStr && t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);
      return { day, dateStr, amount };
    }
  );

  const maxDailyExpense = Math.max(...dailyAmounts.map((d) => d.amount), 100);
  const avgDaily = totalExpense > 0 ? Math.round(totalExpense / daysInMonth) : 0;

  // 當月金額最大的前 5 筆消費
  const topTransactions = monthTransactions
    .filter((t) => t.type === 'expense')
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  // 圓餅圖/圓環圖計算 (SVG Donut Chart)
  let cumulativePercent = 0;
  const donutSlices = sortedCategories.map((cat) => {
    const startAngle = (cumulativePercent / 100) * 360;
    cumulativePercent += cat.percentage;
    const endAngle = (cumulativePercent / 100) * 360;
    return {
      ...cat,
      startAngle,
      endAngle,
    };
  });

  const getCoordinatesForPercent = (percent: number) => {
    const x = Math.cos(2 * Math.PI * percent);
    const y = Math.sin(2 * Math.PI * percent);
    return [x, y];
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      
      {/* Top Toggle, Summary & Print Toolbar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
            <PieChartIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-slate-800 text-base">財務分析與預算報告</h3>
            <p className="text-xs text-slate-500">深入了解 {year} 年 {month} 月消費結構與每日金流分配</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Tab Toggle */}
          <div className="flex items-center p-1 bg-slate-100 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setActiveTab('expense')}
              className={`px-3.5 py-1.5 rounded-lg transition-all ${
                activeTab === 'expense'
                  ? 'bg-rose-500 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              支出結構
            </button>
            <button
              onClick={() => setActiveTab('income')}
              className={`px-3.5 py-1.5 rounded-lg transition-all ${
                activeTab === 'income'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              收入來源
            </button>
          </div>

          {/* Web Print Report Button */}
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200/90 rounded-xl shadow-2xs transition-colors"
            title="列印或儲存本月報表"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">列印報表</span>
          </button>
        </div>
      </div>

      {/* Main Breakdown Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left: Donut Chart & Ranked List */}
        <div className="lg:col-span-7 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <h4 className="font-bold text-slate-800 text-sm mb-4 flex items-center justify-between">
            <span>{activeTab === 'expense' ? '支出分類佔比' : '收入來源佔比'}</span>
            <span className="text-xs font-semibold text-slate-600">
              合計：NT$ {currentTypeTotal.toLocaleString()}
            </span>
          </h4>

          {sortedCategories.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">本月暫無此類型的記錄</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
              
              {/* SVG Donut Visual */}
              <div className="sm:col-span-5 flex flex-col items-center justify-center">
                <div className="relative w-40 h-40">
                  <svg viewBox="-1 -1 2 2" className="w-full h-full -rotate-90">
                    {donutSlices.map((slice) => {
                      const [startX, startY] = getCoordinatesForPercent(
                        slice.startAngle / 360
                      );
                      const [endX, endY] = getCoordinatesForPercent(
                        slice.endAngle / 360
                      );
                      const largeArcFlag = slice.percentage > 50 ? 1 : 0;
                      const pathData = `M 0 0 L ${startX} ${startY} A 1 1 0 ${largeArcFlag} 1 ${endX} ${endY} Z`;

                      return (
                        <path
                          key={slice.id}
                          d={pathData}
                          fill={slice.color}
                          stroke="#FFFFFF"
                          strokeWidth="0.04"
                        />
                      );
                    })}
                    {/* Donut Inner Hole */}
                    <circle cx="0" cy="0" r="0.65" fill="#FFFFFF" />
                  </svg>

                  {/* Donut Center Label */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[10px] font-semibold text-slate-400">主要項目</span>
                    <span className="text-sm font-extrabold text-slate-800 truncate max-w-[80px]">
                      {sortedCategories[0]?.name || '無'}
                    </span>
                    <span className="text-[11px] font-bold text-slate-600">
                      {sortedCategories[0] ? `${sortedCategories[0].percentage.toFixed(0)}%` : ''}
                    </span>
                  </div>
                </div>
              </div>

              {/* Ranked Breakdown List */}
              <div className="sm:col-span-7 space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {sortedCategories.map((cat) => (
                  <div key={cat.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div
                          className="w-6 h-6 rounded-lg flex items-center justify-center"
                          style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
                        >
                          <CategoryIcon iconName={cat.icon} className="w-3.5 h-3.5" />
                        </div>
                        <span className="font-semibold text-slate-700">{cat.name}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-slate-800">
                          NT$ {cat.amount.toLocaleString()}
                        </span>
                        <span className="text-[11px] text-slate-400 ml-1.5 font-medium">
                          ({cat.percentage.toFixed(1)}%)
                        </span>
                      </div>
                    </div>
                    {/* Visual Bar */}
                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${cat.percentage}%`, backgroundColor: cat.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>

            </div>
          )}
        </div>

        {/* Right: Category Budget vs Actual */}
        <div className="lg:col-span-5 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-teal-600" />
              <h4 className="font-bold text-slate-800 text-sm">各分類預算執行率</h4>
            </div>
            <button
              onClick={onOpenBudgetModal}
              className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>設定</span>
            </button>
          </div>

          <div className="space-y-3.5 max-h-64 overflow-y-auto pr-1">
            {Object.keys(budget.categoryBudgets || {}).length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                尚未為個別分類設定預算目標
              </div>
            ) : (
              Object.entries(budget.categoryBudgets).map(([catId, rawBudget]) => {
                const catBudget = Number(rawBudget) || 0;
                if (catBudget <= 0) return null;
                const spent = categoryTotals[catId] || 0;
                const percent = Math.min(100, Math.round((spent / catBudget) * 100));
                const isOver = spent > catBudget;
                const catMeta = DEFAULT_CATEGORIES.find((c) => c.id === catId);

                return (
                  <div key={catId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-700">
                          {catMeta?.name || catId}
                        </span>
                        {isOver && (
                          <span className="text-[10px] text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded-sm font-bold flex items-center gap-0.5">
                            <AlertTriangle className="w-3 h-3" /> 超支
                          </span>
                        )}
                      </div>
                      <div className="text-slate-500 font-medium">
                        <span className={`font-bold ${isOver ? 'text-rose-600' : 'text-slate-800'}`}>
                          NT$ {spent.toLocaleString()}
                        </span>
                        <span> / NT$ {catBudget.toLocaleString()}</span>
                      </div>
                    </div>

                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isOver ? 'bg-rose-500' : percent > 80 ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>總預算：NT$ {budget.totalBudget.toLocaleString()}</span>
            <span>儲蓄率：<strong className="text-slate-800">{savingsRate}%</strong></span>
          </div>
        </div>

      </div>

      {/* Daily Spending Histogram Trend */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-6">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-600" />
            <h4 className="font-bold text-slate-800 text-sm">本月每日支出走勢圖</h4>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-indigo-500" />
              <span>當日支出</span>
            </span>
            <span>日均支出基準：<strong>NT$ {avgDaily.toLocaleString()}</strong></span>
          </div>
        </div>

        {/* Daily Bars Container */}
        <div className="h-44 flex items-end gap-1 sm:gap-2 pt-6 pb-2 px-1 overflow-x-auto">
          {dailyAmounts.map(({ day, dateStr, amount }) => {
            const heightPercent = maxDailyExpense > 0 ? (amount / maxDailyExpense) * 100 : 0;
            const isToday = dateStr === new Date().toISOString().split('T')[0];

            return (
              <div
                key={day}
                className="flex-1 min-w-[14px] sm:min-w-[20px] flex flex-col items-center gap-1 group relative"
              >
                {/* Tooltip on hover */}
                <div className="opacity-0 group-hover:opacity-100 pointer-events-none absolute bottom-full mb-2 bg-slate-900 text-white text-[10px] px-2 py-1 rounded-md shadow-lg whitespace-nowrap z-20 transition-opacity">
                  <div>{day} 日</div>
                  <div className="font-bold">NT$ {amount.toLocaleString()}</div>
                </div>

                {/* Bar */}
                <div className="w-full bg-slate-100 h-32 rounded-t-md flex items-end overflow-hidden">
                  <div
                    className={`w-full rounded-t-md transition-all duration-300 ${
                      amount > 0
                        ? isToday
                          ? 'bg-emerald-500 group-hover:bg-emerald-600'
                          : amount > avgDaily * 1.5
                          ? 'bg-rose-500 group-hover:bg-rose-600'
                          : 'bg-indigo-500 group-hover:bg-indigo-600'
                        : 'bg-transparent'
                    }`}
                    style={{ height: `${Math.max(amount > 0 ? 8 : 0, heightPercent)}%` }}
                  />
                </div>

                {/* Day label */}
                <span
                  className={`text-[9px] sm:text-[10px] font-mono ${
                    isToday ? 'text-indigo-600 font-bold' : 'text-slate-400'
                  }`}
                >
                  {day}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top 5 Largest Expenditures Audit Table */}
      {topTransactions.length > 0 && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs">
          <h4 className="font-bold text-slate-800 text-sm mb-3">本月最高消費前 5 名排行</h4>
          <div className="divide-y divide-slate-100">
            {topTransactions.map((t, idx) => (
              <div key={t.id} className="py-2.5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 font-bold flex items-center justify-center text-[10px]">
                    {idx + 1}
                  </span>
                  <div>
                    <div className="font-bold text-slate-800">{t.note || t.categoryName}</div>
                    <div className="text-[11px] text-slate-400">{t.date} · {t.accountName}</div>
                  </div>
                </div>
                <div className="font-bold font-mono text-sm text-rose-600">
                  -NT$ {t.amount.toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
};
