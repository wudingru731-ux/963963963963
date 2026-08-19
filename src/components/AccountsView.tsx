import React, { useState } from 'react';
import {
  Wallet,
  Landmark,
  CreditCard,
  Smartphone,
  Banknote,
  Plus,
  ArrowLeftRight,
  TrendingUp,
  Edit3,
  Check,
  RotateCcw,
  Download,
} from 'lucide-react';
import { Account, Transaction } from '../types';
import { CategoryIcon } from './CategoryIcon';
import { exportTransactionsToCsv } from '../utils/exportCsv';

interface AccountsViewProps {
  accounts: Account[];
  transactions: Transaction[];
  onUpdateAccounts: (updated: Account[]) => void;
  onOpenNewTransfer: () => void;
  onResetAllData?: () => void;
}

export const AccountsView: React.FC<AccountsViewProps> = ({
  accounts,
  transactions,
  onUpdateAccounts,
  onOpenNewTransfer,
  onResetAllData,
}) => {
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [editBalance, setEditBalance] = useState<string>('');
  const [editName, setEditName] = useState<string>('');

  // 計算每個帳戶的當前動態餘額
  const calculateAccountBalance = (account: Account) => {
    let balance = account.initialBalance;

    transactions.forEach((t) => {
      if (t.type === 'expense' && t.accountId === account.id) {
        balance -= t.amount;
      } else if (t.type === 'income' && t.accountId === account.id) {
        balance += t.amount;
      } else if (t.type === 'transfer') {
        if (t.accountId === account.id) {
          balance -= t.amount; // 轉出
        }
        if (t.toAccountId === account.id) {
          balance += t.amount; // 轉入
        }
      }
    });

    return balance;
  };

  // 計算總資產與負債 (信用卡若為負則為負債)
  let totalAssets = 0;
  let totalLiabilities = 0;

  accounts.forEach((acc) => {
    const bal = calculateAccountBalance(acc);
    if (acc.type === 'credit') {
      // 信用卡已刷金額若為負，表示欠款
      if (bal < 0) totalLiabilities += Math.abs(bal);
      else totalAssets += bal;
    } else {
      if (bal >= 0) totalAssets += bal;
      else totalLiabilities += Math.abs(bal);
    }
  });

  const netWorth = totalAssets - totalLiabilities;

  const handleStartEdit = (acc: Account) => {
    setEditingAccountId(acc.id);
    setEditBalance(acc.initialBalance.toString());
    setEditName(acc.name);
  };

  const handleSaveEdit = (accId: string) => {
    const newBal = parseFloat(editBalance) || 0;
    const updated = accounts.map((a) => {
      if (a.id === accId) {
        return {
          ...a,
          name: editName.trim() || a.name,
          initialBalance: newBal,
        };
      }
      return a;
    });
    onUpdateAccounts(updated);
    setEditingAccountId(null);
  };

  const [newAccName, setNewAccName] = useState('');
  const [newAccType, setNewAccType] = useState<'cash' | 'credit' | 'bank' | 'e-wallet'>('bank');
  const [newAccBalance, setNewAccBalance] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccName.trim()) return;

    const newAcc: Account = {
      id: `acc_${Date.now()}`,
      name: newAccName.trim(),
      type: newAccType,
      initialBalance: parseFloat(newAccBalance) || 0,
      icon: newAccType === 'bank' ? 'Landmark' : newAccType === 'credit' ? 'CreditCard' : newAccType === 'cash' ? 'Banknote' : 'Smartphone',
      color: newAccType === 'bank' ? '#3B82F6' : newAccType === 'credit' ? '#8B5CF6' : newAccType === 'cash' ? '#10B981' : '#06B6D4',
    };

    onUpdateAccounts([...accounts, newAcc]);
    setNewAccName('');
    setNewAccBalance('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      
      {/* Net Worth Summary Banner */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white p-6 sm:p-7 rounded-3xl shadow-lg relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative z-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-indigo-200">
              個人淨資產總覽 (Net Worth)
            </span>
            <div className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-1">
              NT$ {netWorth.toLocaleString()}
            </div>
            <div className="flex items-center gap-4 mt-3 text-xs text-slate-300">
              <div>總資產：<span className="text-emerald-400 font-bold">NT$ {totalAssets.toLocaleString()}</span></div>
              <div>總待繳/負債：<span className="text-rose-400 font-bold">NT$ {totalLiabilities.toLocaleString()}</span></div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => exportTransactionsToCsv(transactions, '記帳明細總表')}
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold backdrop-blur-xs transition-colors flex items-center gap-1.5 border border-white/10"
              title="將所有記帳明細匯出為 CSV 檔案"
              id="export-csv-accounts-btn"
            >
              <Download className="w-3.5 h-3.5" />
              <span>匯出 CSV</span>
            </button>
            {onResetAllData && (
              <button
                type="button"
                onClick={onResetAllData}
                className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-rose-500/30 text-rose-200 hover:text-white text-xs font-bold backdrop-blur-xs transition-colors flex items-center gap-1.5 border border-white/10"
                title="清空所有記帳記錄並將所有帳戶歸零"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>全部歸零</span>
              </button>
            )}
            <button
              onClick={onOpenNewTransfer}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold backdrop-blur-xs transition-colors flex items-center gap-1.5"
            >
              <ArrowLeftRight className="w-4 h-4" />
              <span>帳戶間轉帳</span>
            </button>
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>新增帳戶</span>
            </button>
          </div>
        </div>
      </div>

      {/* Add New Account Drawer */}
      {showAddForm && (
        <form onSubmit={handleCreateAccount} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <h4 className="text-sm font-bold text-slate-800">建立新錢包 / 帳戶</h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">帳戶名稱</label>
              <input
                type="text"
                required
                value={newAccName}
                onChange={(e) => setNewAccName(e.target.value)}
                placeholder="例如：玉山銀行、街口錢包..."
                className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">帳戶類型</label>
              <select
                value={newAccType}
                onChange={(e) => setNewAccType(e.target.value as any)}
                className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl"
              >
                <option value="bank">銀行帳戶</option>
                <option value="cash">現金錢包</option>
                <option value="credit">信用卡</option>
                <option value="e-wallet">電子支付 / 票證</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">初始餘額 (NT$)</label>
              <input
                type="number"
                value={newAccBalance}
                onChange={(e) => setNewAccBalance(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1 text-xs text-slate-500 hover:bg-slate-100 rounded-lg"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
            >
              建立帳戶
            </button>
          </div>
        </form>
      )}

      {/* Account Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {accounts.map((acc) => {
          const currentBal = calculateAccountBalance(acc);
          const isEditing = editingAccountId === acc.id;

          return (
            <div
              key={acc.id}
              className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: `${acc.color}15`, color: acc.color }}
                    >
                      <CategoryIcon iconName={acc.icon} className="w-5 h-5" />
                    </div>
                    <div>
                      {isEditing ? (
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="px-2 py-0.5 text-xs border rounded font-bold"
                        />
                      ) : (
                        <h4 className="font-bold text-slate-800 text-sm">{acc.name}</h4>
                      )}
                      <span className="text-[11px] text-slate-400 font-medium capitalize">
                        {acc.type === 'bank'
                          ? '銀行活存'
                          : acc.type === 'credit'
                          ? '信用卡'
                          : acc.type === 'cash'
                          ? '現金'
                          : '電子錢包'}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => (isEditing ? handleSaveEdit(acc.id) : handleStartEdit(acc))}
                    className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
                    title={isEditing ? '儲存變更' : '編輯初始餘額'}
                  >
                    {isEditing ? <Check className="w-4 h-4 text-emerald-600" /> : <Edit3 className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="mt-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    當前結算餘額
                  </span>
                  <div
                    className={`text-2xl font-extrabold tracking-tight mt-0.5 ${
                      currentBal < 0 ? 'text-rose-600' : 'text-slate-900'
                    }`}
                  >
                    NT$ {currentBal.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                <span>初始基底:</span>
                {isEditing ? (
                  <input
                    type="number"
                    value={editBalance}
                    onChange={(e) => setEditBalance(e.target.value)}
                    className="w-24 px-2 py-0.5 text-right text-xs border rounded font-semibold text-slate-800"
                  />
                ) : (
                  <span className="font-semibold text-slate-600">
                    NT$ {acc.initialBalance.toLocaleString()}
                  </span>
                )}
              </div>

            </div>
          );
        })}
      </div>

    </div>
  );
};
