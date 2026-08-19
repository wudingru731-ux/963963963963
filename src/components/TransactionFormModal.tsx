import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Calendar,
  Tag as TagIcon,
  FileText,
  CreditCard,
  ArrowRight,
  Check,
  Plus,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { Transaction, TransactionType, Account } from '../types';
import { DEFAULT_CATEGORIES, POPULAR_TAGS, QUICK_AMOUNTS } from '../constants/categories';
import { CategoryIcon } from './CategoryIcon';

interface TransactionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (transaction: Omit<Transaction, 'id' | 'createdAt'>, id?: string) => Promise<void>;
  editTransaction?: Transaction | null;
  accounts: Account[];
}

export const TransactionFormModal: React.FC<TransactionFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editTransaction,
  accounts,
}) => {
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState<string>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('food');
  const [accountId, setAccountId] = useState<string>(accounts[0]?.id || 'cash');
  const [toAccountId, setToAccountId] = useState<string>(accounts[1]?.id || 'bank_main');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [note, setNote] = useState<string>('');
  const [tags, setTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState<string>('');
  const [smartInput, setSmartInput] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [continuousAdd, setContinuousAdd] = useState(false);

  // 當開啟或編輯時初始化狀態
  useEffect(() => {
    if (editTransaction) {
      setType(editTransaction.type);
      setAmount(editTransaction.amount.toString());
      setSelectedCategoryId(editTransaction.categoryId);
      setAccountId(editTransaction.accountId);
      setToAccountId(editTransaction.toAccountId || accounts[1]?.id || 'bank_main');
      setDate(editTransaction.date);
      setNote(editTransaction.note);
      setTags(editTransaction.tags || []);
      setSmartInput('');
    } else {
      resetForm();
    }
  }, [editTransaction, isOpen]);

  const resetForm = () => {
    setType('expense');
    setAmount('');
    setSelectedCategoryId('food');
    setAccountId(accounts[0]?.id || 'cash');
    setToAccountId(accounts[1]?.id || 'bank_main');
    setDate(new Date().toISOString().split('T')[0]);
    setNote('');
    setTags([]);
    setSmartInput('');
  };

  // 根據當前類型過濾分類
  const currentCategories = DEFAULT_CATEGORIES.filter((c) => c.type === type);

  // 智慧自然語言解析 (例如: "今天午餐 160 LINE Pay #聚餐")
  const handleSmartParse = () => {
    if (!smartInput.trim()) return;

    let text = smartInput.trim();

    // 1. 提取金額 (數字)
    const amountMatch = text.match(/\b\d+(\.\d+)?\b/);
    if (amountMatch) {
      setAmount(amountMatch[0]);
      text = text.replace(amountMatch[0], ' ');
    }

    // 2. 提取標籤 (#開頭)
    const tagMatches = text.match(/#(\S+)/g);
    if (tagMatches) {
      const extractedTags = tagMatches.map((t) => t.replace('#', ''));
      setTags((prev) => Array.from(new Set([...prev, ...extractedTags])));
      tagMatches.forEach((t) => {
        text = text.replace(t, ' ');
      });
    }

    // 3. 判斷收支類型
    if (text.includes('薪水') || text.includes('收入') || text.includes('獎金') || text.includes('利息')) {
      setType('income');
    } else if (text.includes('轉帳') || text.includes('轉到') || text.includes('領錢')) {
      setType('transfer');
    }

    // 4. 智慧匹配分類
    if (text.includes('餐') || text.includes('吃') || text.includes('飯') || text.includes('麵') || text.includes('咖啡') || text.includes('手搖')) {
      setSelectedCategoryId('food');
    } else if (text.includes('車') || text.includes('捷運') || text.includes('公車') || text.includes('計程車') || text.includes('加油') || text.includes('高鐵')) {
      setSelectedCategoryId('transport');
    } else if (text.includes('買') || text.includes('服飾') || text.includes('鞋') || text.includes('衣服') || text.includes('購物')) {
      setSelectedCategoryId('shopping');
    } else if (text.includes('水電') || text.includes('瓦斯') || text.includes('話費') || text.includes('網路費')) {
      setSelectedCategoryId('bills');
    } else if (text.includes('房租') || text.includes('生活') || text.includes('家具')) {
      setSelectedCategoryId('housing');
    } else if (text.includes('電影') || text.includes('遊戲') || text.includes('唱歌') || text.includes('玩')) {
      setSelectedCategoryId('entertainment');
    } else if (text.includes('看病') || text.includes('藥') || text.includes('健檢')) {
      setSelectedCategoryId('medical');
    }

    // 5. 智慧匹配帳戶
    if (text.includes('信用卡') || text.includes('刷卡')) {
      const cc = accounts.find((a) => a.type === 'credit');
      if (cc) setAccountId(cc.id);
    } else if (text.includes('line') || text.includes('line pay') || text.includes('街口')) {
      const lp = accounts.find((a) => a.id.includes('line') || a.name.includes('LINE'));
      if (lp) setAccountId(lp.id);
    } else if (text.includes('悠遊') || text.includes('一卡通')) {
      const ec = accounts.find((a) => a.id.includes('easy') || a.name.includes('悠遊'));
      if (ec) setAccountId(ec.id);
    } else if (text.includes('銀行') || text.includes('轉帳')) {
      const bank = accounts.find((a) => a.type === 'bank');
      if (bank) setAccountId(bank.id);
    }

    // 6. 剩下的純文字作為備註
    const cleanedNote = text
      .replace(/\s+/g, ' ')
      .replace(/今天|昨天|支出|收入/g, '')
      .trim();

    if (cleanedNote) {
      setNote(cleanedNote);
    }
  };

  const handleAddTag = (tag: string) => {
    if (!tags.includes(tag)) {
      setTags([...tags, tag]);
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleQuickAddAmount = (val: number) => {
    const current = parseFloat(amount) || 0;
    setAmount((current + val).toString());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      alert('請輸入大於 0 的正確金額');
      return;
    }

    const currentCat = DEFAULT_CATEGORIES.find((c) => c.id === selectedCategoryId);
    const categoryName = currentCat ? currentCat.name : type === 'transfer' ? '帳戶互轉' : '其他';

    const fromAcc = accounts.find((a) => a.id === accountId);
    const toAcc = type === 'transfer' ? accounts.find((a) => a.id === toAccountId) : undefined;

    setIsSubmitting(true);
    try {
      await onSave(
        {
          date,
          type,
          categoryId: selectedCategoryId,
          categoryName,
          amount: numAmount,
          accountId,
          accountName: fromAcc ? fromAcc.name : '現金',
          toAccountId: type === 'transfer' ? toAccountId : undefined,
          toAccountName: toAcc ? toAcc.name : undefined,
          note: note.trim(),
          tags,
        },
        editTransaction ? editTransaction.id : undefined
      );

      // 觸發微小的彩帶動畫
      try {
        confetti({
          particleCount: 40,
          spread: 60,
          origin: { y: 0.8 },
          colors: ['#10B981', '#3B82F6', '#F59E0B'],
        });
      } catch (err) {
        console.error(err);
      }

      if (continuousAdd && !editTransaction) {
        // 連續記帳：保留日期與帳戶，只清空金額與備註
        setAmount('');
        setNote('');
        setSmartInput('');
      } else {
        onClose();
      }
    } catch (err: any) {
      alert(`儲存失敗: ${err.message || '請再試一次'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
          />

          {/* Modal Content */}
          <motion.div
            initial={{ scale: 0.96, opacity: 0, y: 15 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: 15 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="relative z-10 w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-slate-100 my-8 max-h-[90vh] overflow-y-auto"
            id="transaction-modal"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h2 className="text-xl font-bold text-slate-900">
                {editTransaction ? '編輯記帳明細' : '新增一筆記錄'}
              </h2>
              <button
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors"
                id="close-transaction-modal-btn"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Smart Natural Language Quick Input Bar */}
            {!editTransaction && (
              <div className="mt-4 p-3 bg-slate-50 border border-slate-200/80 rounded-2xl">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                  <span>快捷語意輸入（例：牛肉麵 160 LINE Pay #聚餐）</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={smartInput}
                    onChange={(e) => setSmartInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSmartParse();
                      }
                    }}
                    placeholder="輸入字句後點擊解析..."
                    className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                    id="smart-input-field"
                  />
                  <button
                    type="button"
                    onClick={handleSmartParse}
                    className="px-3 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors shadow-2xs"
                    id="smart-parse-btn"
                  >
                    自動帶入
                  </button>
                </div>
              </div>
            )}

            {/* Type Selector Tabs */}
            <div className="grid grid-cols-3 gap-2 mt-4 p-1.5 bg-slate-100 rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setType('expense');
                  setSelectedCategoryId('food');
                }}
                className={`py-2.5 text-sm font-bold rounded-xl transition-all ${
                  type === 'expense'
                    ? 'bg-rose-500 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                id="type-expense-btn"
              >
                支出
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('income');
                  setSelectedCategoryId('salary');
                }}
                className={`py-2.5 text-sm font-bold rounded-xl transition-all ${
                  type === 'income'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                id="type-income-btn"
              >
                收入
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('transfer');
                  setSelectedCategoryId('transfer');
                }}
                className={`py-2.5 text-sm font-bold rounded-xl transition-all ${
                  type === 'transfer'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                id="type-transfer-btn"
              >
                帳戶互轉
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              
              {/* Amount Input */}
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  金額 (NT$)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-bold text-slate-400">
                    $
                  </span>
                  <input
                    type="number"
                    step="any"
                    required
                    autoFocus
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0"
                    className="w-full pl-10 pr-4 py-3.5 text-3xl font-extrabold text-slate-900 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:outline-hidden focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 tracking-tight"
                    id="transaction-amount-input"
                  />
                </div>

                {/* Quick Addition Chips */}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {QUICK_AMOUNTS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => handleQuickAddAmount(val)}
                      className="px-2.5 py-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors"
                    >
                      +{val}
                    </button>
                  ))}
                  {amount && (
                    <button
                      type="button"
                      onClick={() => setAmount('')}
                      className="px-2.5 py-1 text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition-colors ml-auto"
                    >
                      清空
                    </button>
                  )}
                </div>
              </div>

              {/* Category Grid (for Expense & Income) */}
              {type !== 'transfer' && (
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                    選擇分類
                  </label>
                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-44 overflow-y-auto p-1">
                    {currentCategories.map((cat) => {
                      const isSelected = selectedCategoryId === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSelectedCategoryId(cat.id)}
                          className={`flex flex-col items-center justify-center p-2 rounded-2xl border transition-all ${
                            isSelected
                              ? 'bg-slate-900 text-white border-slate-900 shadow-sm scale-102'
                              : 'bg-slate-50/80 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <div
                            className="w-8 h-8 rounded-xl flex items-center justify-center mb-1"
                            style={{
                              backgroundColor: isSelected ? 'rgba(255,255,255,0.2)' : `${cat.color}15`,
                              color: isSelected ? '#FFFFFF' : cat.color,
                            }}
                          >
                            <CategoryIcon iconName={cat.icon} className="w-4 h-4" />
                          </div>
                          <span className="text-[11px] font-semibold tracking-tight truncate w-full text-center">
                            {cat.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Accounts Selector */}
              {type === 'transfer' ? (
                <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">轉出帳戶</label>
                    <select
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl text-slate-800 focus:outline-hidden focus:border-sky-500"
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1">轉入帳戶</label>
                    <select
                      value={toAccountId}
                      onChange={(e) => setToAccountId(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl text-slate-800 focus:outline-hidden focus:border-sky-500"
                    >
                      {accounts
                        .filter((a) => a.id !== accountId)
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                      {type === 'expense' ? '支付帳戶' : '存入帳戶'}
                    </label>
                    <select
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-hidden focus:border-emerald-500"
                      id="account-selector"
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                      交易日期
                    </label>
                    <div className="relative">
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full px-3 py-2.5 text-sm font-semibold bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-hidden focus:border-emerald-500"
                        id="date-input"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Note / Merchant */}
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  備註 / 商家明細
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="例如：星巴克拿鐵、全聯超市生活用品..."
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-hidden focus:border-emerald-500"
                  id="transaction-note-input"
                />
              </div>

              {/* Tags */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                    標籤
                  </label>
                  <span className="text-[11px] text-slate-400">點擊新增</span>
                </div>
                
                {/* Active Tags */}
                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200"
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        className="hover:text-red-500"
                      >
                        &times;
                      </button>
                    </span>
                  ))}

                  {/* Add Custom Tag Input */}
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newTagInput.trim()) {
                          e.preventDefault();
                          handleAddTag(newTagInput.trim());
                          setNewTagInput('');
                        }
                      }}
                      placeholder="+ 自訂標籤"
                      className="w-24 px-2 py-0.5 text-xs bg-slate-100 border border-slate-200 rounded-md text-slate-700 focus:outline-hidden"
                    />
                  </div>
                </div>

                {/* Popular Tag suggestions */}
                <div className="flex flex-wrap gap-1">
                  {POPULAR_TAGS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleAddTag(t)}
                      className={`text-[11px] px-2 py-0.5 rounded-md transition-colors ${
                        tags.includes(t)
                          ? 'bg-slate-200 text-slate-400 cursor-default'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                      }`}
                    >
                      #{t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Submit Buttons & Continuous Option */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                {!editTransaction && (
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-600">
                    <input
                      type="checkbox"
                      checked={continuousAdd}
                      onChange={(e) => setContinuousAdd(e.target.checked)}
                      className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
                    />
                    <span>連續記帳</span>
                  </label>
                )}

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`px-6 py-2.5 text-sm font-bold text-white rounded-xl shadow-md transition-all flex items-center gap-2 ${
                      type === 'expense'
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : type === 'income'
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-sky-600 hover:bg-sky-700'
                    }`}
                    id="submit-transaction-btn"
                  >
                    <Check className="w-4 h-4" />
                    <span>{isSubmitting ? '儲存中...' : editTransaction ? '更新記錄' : '確認儲存'}</span>
                  </button>
                </div>
              </div>

            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
