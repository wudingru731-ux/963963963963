import React from 'react';
import { ArrowDownRight, ArrowUpRight, Wallet, Target, CalendarDays, SlidersHorizontal } from 'lucide-react';
import { Transaction, Budget } from '../types';

interface OverviewCardsProps {
  transactions: Transaction[];
  currentMonth: string;
  budget: Budget;
  onOpenBudgetModal: () => void;
}

export const OverviewCards: React.FC<OverviewCardsProps> = ({
  transactions,
  currentMonth,
  budget,
  onOpenBudgetModal,
}) => {
  // 篩選當月交易 (排除轉帳，轉帳不影響總收支)
  const monthTransactions = transactions.filter((t) => t.date.startsWith(currentMonth));
  
  const totalIncome = monthTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = monthTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const netBalance = totalIncome - totalExpense;

  // 計算日均支出
  const [yearStr, monthStr] = currentMonth.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  
  const daysInMonth = new Date(year, month, 0).getDate();
  const today = new Date();
  const isCurrentRealMonth =
    today.getFullYear() === year && today.getMonth() + 1 === month;
  
  const daysElapsed = isCurrentRealMonth ? Math.max(1, today.getDate()) : daysInMonth;
  const avgDailyExpense = Math.round(totalExpense / daysElapsed);

  // 預算進度
  const budgetUsagePercent = budget.totalBudget > 0 ? Math.min(100, Math.round((totalExpense / budget.totalBudget) * 100)) : 0;
  const remainingBudget = budget.totalBudget - totalExpense;
  const isOverBudget = remainingBudget < 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 mb-4 sm:mb-6">
      
      {/* 總支出卡片 */}
      <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200/80 shadow-2xs relative overflow-hidden" id="overview-expense-card">
        <div className="flex items-center justify-between mb-1.5 sm:mb-2">
          <span className="text-[11px] sm:text-xs font-bold text-slate-500 tracking-tight">本月總支出</span>
          <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <ArrowDownRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>
        </div>
        <div className="text-lg sm:text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight truncate">
          NT$ {totalExpense.toLocaleString()}
        </div>
        <div className="mt-1.5 flex items-center gap-1 text-[10px] sm:text-xs text-slate-500 truncate">
          <CalendarDays className="w-3 h-3 text-slate-400 shrink-0 hidden sm:inline" />
          <span>日均約 NT$ {avgDailyExpense.toLocaleString()}</span>
        </div>
      </div>

      {/* 總收入卡片 */}
      <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200/80 shadow-2xs relative overflow-hidden" id="overview-income-card">
        <div className="flex items-center justify-between mb-1.5 sm:mb-2">
          <span className="text-[11px] sm:text-xs font-bold text-slate-500 tracking-tight">本月總收入</span>
          <div className="w-6 h-6 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>
        </div>
        <div className="text-lg sm:text-2xl lg:text-3xl font-extrabold text-emerald-600 tracking-tight truncate">
          NT$ {totalIncome.toLocaleString()}
        </div>
        <div className="mt-1.5 text-[10px] sm:text-xs text-slate-500 truncate">
          共 {monthTransactions.filter((t) => t.type === 'income').length} 筆收入進帳
        </div>
      </div>

      {/* 本月結餘卡片 */}
      <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200/80 shadow-2xs relative overflow-hidden" id="overview-balance-card">
        <div className="flex items-center justify-between mb-1.5 sm:mb-2">
          <span className="text-[11px] sm:text-xs font-bold text-slate-500 tracking-tight">本月結餘</span>
          <div className={`w-6 h-6 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
            netBalance >= 0 ? 'bg-indigo-50 text-indigo-600' : 'bg-amber-50 text-amber-600'
          }`}>
            <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </div>
        </div>
        <div className={`text-lg sm:text-2xl lg:text-3xl font-extrabold tracking-tight truncate ${
          netBalance >= 0 ? 'text-slate-900' : 'text-amber-600'
        }`}>
          {netBalance >= 0 ? `+NT$ ${netBalance.toLocaleString()}` : `-NT$ ${Math.abs(netBalance).toLocaleString()}`}
        </div>
        <div className="mt-1.5 text-[10px] sm:text-xs text-slate-500 truncate">
          儲蓄率：{totalIncome > 0 ? Math.max(0, Math.round((netBalance / totalIncome) * 100)) : 0}%
        </div>
      </div>

      {/* 每月預算卡片 */}
      <div className="bg-white rounded-2xl p-3.5 sm:p-5 border border-slate-200/80 shadow-2xs relative overflow-hidden flex flex-col justify-between" id="overview-budget-card">
        <div>
          <div className="flex items-center justify-between mb-1.5 sm:mb-2">
            <div className="flex items-center gap-1">
              <span className="text-[11px] sm:text-xs font-bold text-slate-500 tracking-tight">每月預算</span>
              <button
                onClick={onOpenBudgetModal}
                className="p-0.5 sm:p-1 text-slate-400 hover:text-indigo-600 rounded-md hover:bg-indigo-50 transition-colors"
                title="調整預算目標"
                id="edit-budget-btn"
              >
                <SlidersHorizontal className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </button>
            </div>
            <div className={`w-6 h-6 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
              isOverBudget ? 'bg-rose-50 text-rose-600' : 'bg-teal-50 text-teal-600'
            }`}>
              <Target className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>

          <div className="text-lg sm:text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight truncate">
            NT$ {budget.totalBudget.toLocaleString()}
          </div>
        </div>

        <div className="mt-2 space-y-1">
          <div className="w-full bg-slate-100 h-1.5 sm:h-2 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isOverBudget ? 'bg-rose-500' : budgetUsagePercent > 80 ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${budgetUsagePercent}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[9px] sm:text-[11px] text-slate-400 font-medium">
            <span>已用 {budgetUsagePercent}%</span>
            <span className={isOverBudget ? 'text-rose-600 font-bold' : ''}>
              {isOverBudget ? `超支 NT$ ${Math.abs(remainingBudget).toLocaleString()}` : `餘 NT$ ${remainingBudget.toLocaleString()}`}
            </span>
          </div>
        </div>
      </div>

    </div>
  );
};
