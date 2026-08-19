import React from 'react';
import {
  ListFilter,
  PieChart,
  WalletCards,
  Plus,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { SyncStatus } from '../types';

interface MobileBottomNavProps {
  activeTab: 'transactions' | 'analytics' | 'accounts';
  onTabChange: (tab: 'transactions' | 'analytics' | 'accounts') => void;
  onOpenNewTransaction: () => void;
  onOpenSyncModal: () => void;
  syncStatus: SyncStatus;
  hasActiveSheet: boolean;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onTabChange,
  onOpenNewTransaction,
  onOpenSyncModal,
  syncStatus,
  hasActiveSheet,
}) => {
  return (
    <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-lg border-t border-slate-200/90 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] pb-[env(safe-area-inset-bottom,0px)]">
      <div className="flex items-center justify-around h-16 px-2">
        
        {/* Tab 1: Transactions */}
        <button
          type="button"
          onClick={() => onTabChange('transactions')}
          className={`flex flex-col items-center justify-center flex-1 h-full py-1 transition-colors min-h-[44px] ${
            activeTab === 'transactions'
              ? 'text-emerald-600 font-bold'
              : 'text-slate-500 hover:text-slate-800 font-medium'
          }`}
          id="mobile-nav-transactions"
        >
          <div className="relative">
            <ListFilter className="w-5 h-5" />
            {activeTab === 'transactions' && (
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-emerald-600 rounded-full" />
            )}
          </div>
          <span className="text-[11px] mt-0.5">收支明細</span>
        </button>

        {/* Tab 2: Analytics */}
        <button
          type="button"
          onClick={() => onTabChange('analytics')}
          className={`flex flex-col items-center justify-center flex-1 h-full py-1 transition-colors min-h-[44px] ${
            activeTab === 'analytics'
              ? 'text-emerald-600 font-bold'
              : 'text-slate-500 hover:text-slate-800 font-medium'
          }`}
          id="mobile-nav-analytics"
        >
          <div className="relative">
            <PieChart className="w-5 h-5" />
            {activeTab === 'analytics' && (
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-emerald-600 rounded-full" />
            )}
          </div>
          <span className="text-[11px] mt-0.5">統計圖表</span>
        </button>

        {/* Center Prominent Add Button */}
        <div className="flex-1 flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenNewTransaction}
            className="w-12 h-12 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30 active:scale-95 transition-transform -mt-5 border-4 border-slate-100"
            id="mobile-nav-add-btn"
            title="記一筆"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>
        </div>

        {/* Tab 3: Accounts */}
        <button
          type="button"
          onClick={() => onTabChange('accounts')}
          className={`flex flex-col items-center justify-center flex-1 h-full py-1 transition-colors min-h-[44px] ${
            activeTab === 'accounts'
              ? 'text-emerald-600 font-bold'
              : 'text-slate-500 hover:text-slate-800 font-medium'
          }`}
          id="mobile-nav-accounts"
        >
          <div className="relative">
            <WalletCards className="w-5 h-5" />
            {activeTab === 'accounts' && (
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-emerald-600 rounded-full" />
            )}
          </div>
          <span className="text-[11px] mt-0.5">帳戶資產</span>
        </button>

        {/* Tab 4: Cloud Sync */}
        <button
          type="button"
          onClick={onOpenSyncModal}
          className="flex flex-col items-center justify-center flex-1 h-full py-1 text-slate-500 hover:text-slate-800 font-medium transition-colors min-h-[44px]"
          id="mobile-nav-sync"
          title="Google 試算表同步"
        >
          <div className="relative">
            <FileSpreadsheet className="w-5 h-5 text-slate-600" />
            {syncStatus.state === 'syncing' ? (
              <RefreshCw className="w-2.5 h-2.5 animate-spin text-emerald-600 absolute -top-1 -right-1" />
            ) : hasActiveSheet ? (
              <span className="w-2 h-2 bg-emerald-500 rounded-full absolute -top-0.5 -right-0.5 border border-white" />
            ) : (
              <span className="w-2 h-2 bg-amber-400 rounded-full absolute -top-0.5 -right-0.5 border border-white" />
            )}
          </div>
          <span className="text-[11px] mt-0.5">雲端同步</span>
        </button>

      </div>
    </nav>
  );
};
