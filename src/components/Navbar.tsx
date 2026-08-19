import React from 'react';
import {
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  Plus,
  LogOut,
  RefreshCw,
  WalletCards,
  PieChart,
  ListFilter,
  CheckCircle2,
  AlertCircle,
  Keyboard,
  Users,
  Share2,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { SyncStatus } from '../types';

interface NavbarProps {
  currentMonth: string; // 'YYYY-MM'
  onMonthChange: (newMonth: string) => void;
  user: User | null;
  isLoggingIn: boolean;
  onLogin: () => void;
  onLogout: () => void;
  activeSheet: { id: string; name: string; webViewLink?: string } | null;
  syncStatus: SyncStatus;
  onOpenSyncModal: () => void;
  onOpenNewTransaction: () => void;
  activeTab: 'transactions' | 'analytics' | 'accounts';
  onTabChange: (tab: 'transactions' | 'analytics' | 'accounts') => void;
  onOpenShortcutsModal?: () => void;
  onOpenImportModal?: () => void;
  currentRoomId: string | null;
  currentRoomName?: string;
  onOpenShareRoomModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentMonth,
  onMonthChange,
  user,
  isLoggingIn,
  onLogin,
  onLogout,
  activeSheet,
  syncStatus,
  onOpenSyncModal,
  onOpenNewTransaction,
  activeTab,
  onTabChange,
  onOpenShortcutsModal,
  currentRoomId,
  currentRoomName,
  onOpenShareRoomModal,
}) => {
  // 處理月份切換
  const handlePrevMonth = () => {
    const [yearStr, monthStr] = currentMonth.split('-');
    let year = parseInt(yearStr, 10);
    let month = parseInt(monthStr, 10) - 1;
    if (month < 1) {
      month = 12;
      year -= 1;
    }
    onMonthChange(`${year}-${String(month).padStart(2, '0')}`);
  };

  const handleNextMonth = () => {
    const [yearStr, monthStr] = currentMonth.split('-');
    let year = parseInt(yearStr, 10);
    let month = parseInt(monthStr, 10) + 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
    onMonthChange(`${year}-${String(month).padStart(2, '0')}`);
  };

  const handleResetToCurrentMonth = () => {
    const d = new Date();
    onMonthChange(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  };

  const [year, month] = currentMonth.split('-');
  const formattedMonthDisplay = `${year} 年 ${parseInt(month, 10)} 月`;

  const today = new Date();
  const realCurrentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const isThisMonth = currentMonth === realCurrentMonth;

  return (
    <header className="bg-white/95 backdrop-blur-md sticky top-0 z-30 border-b border-slate-200/80 shadow-2xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-2 sm:gap-3">
          
          {/* Logo & Web/Mobile Branding */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white shadow-sm shadow-emerald-500/20 shrink-0">
              <WalletCards className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="font-extrabold text-slate-900 tracking-tight text-base sm:text-lg truncate">記帳</span>
                {currentRoomId ? (
                  <button
                    onClick={onOpenShareRoomModal}
                    className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 shrink-0 hover:bg-emerald-200 transition-colors"
                    title="點擊管理共編房間與分享網址"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>多人共編中</span>
                  </button>
                ) : (
                  <button
                    onClick={onOpenShareRoomModal}
                    className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold px-1.5 sm:px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 hover:bg-emerald-100 transition-colors shrink-0"
                    title="點擊分享網址以開啟多人共編"
                  >
                    <Share2 className="w-2.5 h-2.5" />
                    <span>可共編</span>
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-400 font-medium hidden md:block truncate">
                {currentRoomId ? `即時共編帳本: ${currentRoomName || currentRoomId}` : '支援多人網址共編 · 雙向同步 Google Sheets · 即時財務分析'}
              </p>
            </div>
          </div>

          {/* Month Navigator with Quick 'This Month' Jump */}
          <div className="flex items-center bg-slate-100/90 p-0.5 sm:p-1 rounded-xl border border-slate-200/60" id="month-navigator">
            <button
              onClick={handlePrevMonth}
              className="p-1 sm:p-1.5 hover:bg-white text-slate-600 hover:text-slate-900 rounded-lg transition-colors min-w-[32px] min-h-[32px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center"
              title="上個月"
              id="prev-month-btn"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            
            <button
              onClick={handleResetToCurrentMonth}
              className={`px-2 sm:px-3 py-0.5 text-xs sm:text-sm font-bold tracking-wide min-w-[76px] sm:min-w-[105px] text-center rounded-lg transition-colors ${
                isThisMonth
                  ? 'text-slate-900 font-extrabold'
                  : 'text-indigo-600 hover:bg-white hover:text-indigo-800'
              }`}
              title={isThisMonth ? '當前月份' : '點擊回到本月'}
            >
              <span className="sm:hidden">{parseInt(month, 10)}月</span>
              <span className="hidden sm:inline">{formattedMonthDisplay}</span>
            </button>

            <button
              onClick={handleNextMonth}
              className="p-1 sm:p-1.5 hover:bg-white text-slate-600 hover:text-slate-900 rounded-lg transition-colors min-w-[32px] min-h-[32px] sm:min-w-[36px] sm:min-h-[36px] flex items-center justify-center"
              title="下個月"
              id="next-month-btn"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Actions & Auth */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            
            {/* Multi-user Co-edit Button */}
            <button
              onClick={onOpenShareRoomModal}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all ${
                currentRoomId
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100 shadow-2xs'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50 hover:border-slate-400'
              }`}
              title="分享網址邀請他人即時共編"
              id="nav-share-room-btn"
            >
              <Users className={`w-3.5 h-3.5 ${currentRoomId ? 'text-emerald-600' : 'text-slate-600'}`} />
              <span className="hidden sm:inline">
                {currentRoomId ? '共編中' : '多人共編'}
              </span>
              <span className="sm:hidden font-bold">
                {currentRoomId ? '共編' : '分享'}
              </span>
            </button>

            {/* Keyboard Shortcuts Trigger (Desktop only) */}
            {onOpenShortcutsModal && (
              <button
                onClick={onOpenShortcutsModal}
                className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-xl transition-all"
                title="鍵盤快捷鍵一覽 (按 ?)"
                id="keyboard-shortcuts-nav-btn"
              >
                <Keyboard className="w-3.5 h-3.5 text-slate-500" />
                <span className="font-mono text-[10px] bg-white px-1.5 py-0.5 rounded border border-slate-200 shadow-2xs">?</span>
              </button>
            )}

            {/* Google Sheet Status Badge (Desktop) */}
            {user ? (
              <button
                onClick={onOpenSyncModal}
                className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-all ${
                  activeSheet
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800 hover:bg-emerald-100/70'
                    : 'bg-amber-50/70 border-amber-200 text-amber-800 hover:bg-amber-100/70'
                }`}
                title={activeSheet ? `已連線: ${activeSheet.name} (按 S 開啟)` : '點擊設定 Google 試算表同步 (按 S)'}
                id="google-sheet-sync-badge-btn"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span className="hidden lg:inline max-w-[120px] truncate">
                  {activeSheet ? activeSheet.name : '未連線試算表'}
                </span>
                {syncStatus.state === 'syncing' ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                ) : activeSheet ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                )}
              </button>
            ) : null}

            {/* Google Sign In / User Profile */}
            {user ? (
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-1 sm:gap-2 pl-1.5 sm:pl-2 pr-1 py-1 rounded-xl bg-slate-50 border border-slate-200/80">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || '使用者'}
                      className="w-6 h-6 rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs font-bold">
                      {user.displayName?.slice(0, 1) || user.email?.slice(0, 1) || 'U'}
                    </div>
                  )}
                  <span className="text-xs font-medium text-slate-700 hidden xl:inline max-w-[100px] truncate">
                    {user.displayName || user.email}
                  </span>
                  <button
                    onClick={onLogout}
                    className="p-1 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                    title="登出帳號"
                    id="logout-btn"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={onLogin}
                disabled={isLoggingIn}
                className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl shadow-2xs hover:shadow-xs transition-all disabled:opacity-50 min-h-[36px]"
                id="google-login-btn"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span className="hidden sm:inline">Google 同步</span>
                <span className="sm:hidden font-semibold">登入</span>
              </button>
            )}

            {/* Quick Add Button (Desktop only, mobile has bottom bar) */}
            <button
              onClick={onOpenNewTransaction}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-xl shadow-xs hover:shadow transition-all"
              id="new-transaction-btn"
              title="新增記帳明細 (按 N 或 +)"
            >
              <Plus className="w-4 h-4" />
              <span>記一筆</span>
              <kbd className="hidden sm:inline-block font-mono text-[10px] bg-emerald-700/60 px-1.5 py-0.5 rounded text-emerald-100">N</kbd>
            </button>

          </div>
        </div>

        {/* Desktop Navigation Tabs (Hidden on mobile) */}
        <div className="hidden sm:flex items-center space-x-1 border-t border-slate-100 pt-1.5 pb-2">
          <button
            onClick={() => onTabChange('transactions')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'transactions'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
            id="tab-transactions-btn"
          >
            <ListFilter className="w-4 h-4" />
            <span>收支明細</span>
            <span className={`text-[10px] font-mono px-1 rounded ${activeTab === 'transactions' ? 'bg-slate-800 text-slate-300' : 'bg-slate-200/70 text-slate-500'}`}>1</span>
          </button>

          <button
            onClick={() => onTabChange('analytics')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'analytics'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
            id="tab-analytics-btn"
          >
            <PieChart className="w-4 h-4" />
            <span>統計圖表與預算</span>
            <span className={`text-[10px] font-mono px-1 rounded ${activeTab === 'analytics' ? 'bg-slate-800 text-slate-300' : 'bg-slate-200/70 text-slate-500'}`}>2</span>
          </button>

          <button
            onClick={() => onTabChange('accounts')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeTab === 'accounts'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
            id="tab-accounts-btn"
          >
            <WalletCards className="w-4 h-4" />
            <span>帳戶資產</span>
            <span className={`text-[10px] font-mono px-1 rounded ${activeTab === 'accounts' ? 'bg-slate-800 text-slate-300' : 'bg-slate-200/70 text-slate-500'}`}>3</span>
          </button>
        </div>

      </div>
    </header>
  );
};
