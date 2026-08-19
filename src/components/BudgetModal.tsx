import React, { useState } from 'react';
import { X, Target, Check, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Budget } from '../types';
import { DEFAULT_CATEGORIES } from '../constants/categories';
import { CategoryIcon } from './CategoryIcon';

interface BudgetModalProps {
  isOpen: boolean;
  onClose: () => void;
  budget: Budget;
  onSaveBudget: (newBudget: Budget) => void;
}

export const BudgetModal: React.FC<BudgetModalProps> = ({
  isOpen,
  onClose,
  budget,
  onSaveBudget,
}) => {
  const [totalBudget, setTotalBudget] = useState(budget.totalBudget.toString());
  const [categoryBudgets, setCategoryBudgets] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    Object.entries(budget.categoryBudgets || {}).forEach(([k, v]) => {
      map[k] = v.toString();
    });
    return map;
  });

  const expenseCategories = DEFAULT_CATEGORIES.filter((c) => c.type === 'expense');

  const handleCategoryBudgetChange = (catId: string, val: string) => {
    setCategoryBudgets((prev) => ({
      ...prev,
      [catId]: val,
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const finalTotal = parseFloat(totalBudget) || 0;
    const finalCategoryBudgets: Record<string, number> = {};

    Object.entries(categoryBudgets).forEach(([k, v]) => {
      const num = parseFloat(String(v));
      if (!isNaN(num) && num > 0) {
        finalCategoryBudgets[k] = num;
      }
    });

    onSaveBudget({
      month: budget.month,
      totalBudget: finalTotal,
      categoryBudgets: finalCategoryBudgets,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
          />

          <motion.div
            initial={{ scale: 0.96, opacity: 0, y: 15 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 15 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="relative z-10 w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-slate-100 my-8 max-h-[90vh] overflow-y-auto"
            id="budget-modal"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-teal-50 text-teal-600">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">設定每月收支預算目標</h2>
                  <p className="text-xs text-slate-500">規劃每月支出額度，協助您精準守住荷包</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-5">
              {/* Total Budget */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  每月總支出預算上限 (NT$)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xl font-bold text-slate-400">
                    $
                  </span>
                  <input
                    type="number"
                    value={totalBudget}
                    onChange={(e) => setTotalBudget(e.target.value)}
                    placeholder="25000"
                    className="w-full pl-9 pr-4 py-3 text-xl font-extrabold text-slate-900 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:outline-hidden focus:border-teal-500"
                  />
                </div>
              </div>

              {/* Category Budgets */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    各支出分類個別預算 (選填)
                  </label>
                </div>

                <div className="space-y-2.5 max-h-60 overflow-y-auto p-1">
                  {expenseCategories.map((cat) => {
                    const currentVal = categoryBudgets[cat.id] || '';
                    return (
                      <div
                        key={cat.id}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100"
                      >
                        <div className="flex items-center gap-2">
                          <div
                            className="w-7 h-7 rounded-lg flex items-center justify-center"
                            style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
                          >
                            <CategoryIcon iconName={cat.icon} className="w-4 h-4" />
                          </div>
                          <span className="text-xs font-bold text-slate-700">{cat.name}</span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-slate-400 font-semibold">$</span>
                          <input
                            type="number"
                            value={currentVal}
                            onChange={(e) => handleCategoryBudgetChange(cat.id, e.target.value)}
                            placeholder="無限制"
                            className="w-28 px-2.5 py-1 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-right text-slate-800 focus:outline-hidden focus:border-teal-500"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white rounded-xl shadow-sm flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>儲存設定</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
