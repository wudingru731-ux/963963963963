import React, { useState } from 'react';
import {
  Search,
  Filter,
  Trash2,
  Edit2,
  Calendar,
  Tag as TagIcon,
  Download,
  ArrowRightLeft,
  X,
  FileSpreadsheet,
  Table,
  LayoutGrid,
  Copy,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  CheckSquare,
  Square,
  Upload,
} from 'lucide-react';
import { Transaction, Account } from '../types';
import { DEFAULT_CATEGORIES } from '../constants/categories';
import { CategoryIcon } from './CategoryIcon';
import { exportTransactionsToCsv } from '../utils/exportCsv';

interface TransactionListProps {
  transactions: Transaction[];
  currentMonth: string;
  accounts: Account[];
  onEdit: (transaction: Transaction) => void;
  onDeleteRequest: (transaction: Transaction) => void;
  onBatchDelete?: (transactionIds: string[]) => void;
  onDuplicate?: (transaction: Transaction) => void;
  onOpenSyncModal: () => void;
  onOpenImportModal?: () => void;
}

type SortField = 'date' | 'amount' | 'category' | 'account' | 'type';
type SortOrder = 'asc' | 'desc';

export const TransactionList: React.FC<TransactionListProps> = ({
  transactions,
  currentMonth,
  accounts,
  onEdit,
  onDeleteRequest,
  onBatchDelete,
  onDuplicate,
  onOpenSyncModal,
  onOpenImportModal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'expense' | 'income' | 'transfer'>('all');
  const [filterCategoryId, setFilterCategoryId] = useState<string>('all');
  const [filterAccountId, setFilterAccountId] = useState<string>('all');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table'); // 預設網頁版為 Table 表格檢視

  // 排序狀態
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  // 多選批量選取狀態
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // 日期範圍篩選模式: 'month' (當前月份) | 'all' (全部時間)
  const [dateScope, setDateScope] = useState<'month' | 'all'>('month');

  // 範圍篩選
  const baseTransactions = dateScope === 'month'
    ? transactions.filter((t) => t.date.startsWith(currentMonth))
    : transactions;

  // 篩選與搜尋邏輯
  const filteredTransactions = baseTransactions.filter((t) => {
    // 類型篩選
    if (filterType !== 'all' && t.type !== filterType) return false;

    // 分類篩選
    if (filterCategoryId !== 'all' && t.categoryId !== filterCategoryId) return false;

    // 帳戶篩選
    if (filterAccountId !== 'all' && t.accountId !== filterAccountId && t.toAccountId !== filterAccountId) {
      return false;
    }

    // 關鍵字搜尋 (備註、分類名稱、帳戶名稱、標籤)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchNote = t.note.toLowerCase().includes(q);
      const matchCat = t.categoryName.toLowerCase().includes(q);
      const matchAcc = t.accountName.toLowerCase().includes(q);
      const matchTags = t.tags.some((tag) => tag.toLowerCase().includes(q));
      if (!matchNote && !matchCat && !matchAcc && !matchTags) return false;
    }

    return true;
  });

  // 排序處理
  const sortedTransactions = [...filteredTransactions].sort((a, b) => {
    let comparison = 0;
    if (sortField === 'date') {
      comparison = new Date(a.date).getTime() - new Date(b.date).getTime();
      if (comparison === 0) {
        comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
    } else if (sortField === 'amount') {
      comparison = a.amount - b.amount;
    } else if (sortField === 'category') {
      comparison = a.categoryName.localeCompare(b.categoryName, 'zh-TW');
    } else if (sortField === 'account') {
      comparison = a.accountName.localeCompare(b.accountName, 'zh-TW');
    } else if (sortField === 'type') {
      comparison = a.type.localeCompare(b.type);
    }
    return sortOrder === 'asc' ? comparison : -comparison;
  });

  // 處理排序點擊
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  // 按日期降冪分組 (用於卡片視圖)
  const groupedByDate: Record<string, Transaction[]> = {};
  sortedTransactions.forEach((t) => {
    if (!groupedByDate[t.date]) {
      groupedByDate[t.date] = [];
    }
    groupedByDate[t.date].push(t);
  });
  const dates = Object.keys(groupedByDate);

  // 格式化日期標頭
  const formatDateHeader = (dateStr: string) => {
    const d = new Date(dateStr);
    const dayNames = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    const dayOfWeek = dayNames[d.getDay()];

    const todayStr = new Date().toISOString().split('T')[0];
    const yesterdayStr = new Date(Date.now() - 86400000).toISOString().split('T')[0];

    let prefix = '';
    if (dateStr === todayStr) prefix = '今天 · ';
    else if (dateStr === yesterdayStr) prefix = '昨天 · ';

    const [, month, day] = dateStr.split('-');
    return `${prefix}${parseInt(month, 10)}月${parseInt(day, 10)}日 ${dayOfWeek}`;
  };

  // 批量選取控制
  const handleToggleSelectAll = () => {
    if (selectedIds.size === sortedTransactions.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(sortedTransactions.map((t) => t.id)));
    }
  };

  const handleToggleSelectRow = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedIds(newSet);
  };

  // 批量刪除
  const handleExecuteBatchDelete = () => {
    if (selectedIds.size === 0) return;
    if (onBatchDelete) {
      onBatchDelete(Array.from(selectedIds));
      setSelectedIds(new Set());
    }
  };

  // 匯出 CSV 檔 (支援全選或匯出目前篩選結果)
  const handleExportCSV = () => {
    const exportData = selectedIds.size > 0
      ? sortedTransactions.filter((t) => selectedIds.has(t.id))
      : sortedTransactions;
    exportTransactionsToCsv(exportData, `記帳明細_${dateScope === 'month' ? currentMonth : '全部'}`);
  };

  const getCategoryMeta = (categoryId: string) => {
    return DEFAULT_CATEGORIES.find((c) => c.id === categoryId) || {
      name: categoryId,
      icon: 'MoreHorizontal',
      color: '#64748B',
    };
  };

  // 計算目前顯示項目的收支總計
  const currentTotalExpense = sortedTransactions
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);
  const currentTotalIncome = sortedTransactions
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);

  return (
    <div className="space-y-4">
      
      {/* Search, Filter & View Mode Control Toolbar */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          
          {/* Left: Search Input & Scope Toggle */}
          <div className="flex items-center gap-2.5 flex-1 max-w-xl">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜尋備註、分類、標籤或帳戶... (按 / 快速聚焦)"
                className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden focus:border-slate-400 text-slate-800 placeholder-slate-400 transition-colors"
                id="transaction-search-input"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Date Scope Filter */}
            <div className="flex items-center p-0.5 bg-slate-100 rounded-xl text-xs font-semibold shrink-0">
              <button
                onClick={() => setDateScope('month')}
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  dateScope === 'month'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="只顯示當前月份記錄"
              >
                當月
              </button>
              <button
                onClick={() => setDateScope('all')}
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  dateScope === 'all'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="顯示所有時間記帳記錄"
              >
                全部
              </button>
            </div>
          </div>

          {/* Right: Type Filter, View Switcher & Action Tools */}
          <div className="flex flex-wrap items-center gap-2 justify-between lg:justify-end">
            
            {/* Type buttons */}
            <div className="flex items-center p-1 bg-slate-100 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setFilterType('all')}
                className={`px-2.5 sm:px-3 py-1 rounded-lg transition-colors ${
                  filterType === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                全部
              </button>
              <button
                onClick={() => setFilterType('expense')}
                className={`px-2.5 sm:px-3 py-1 rounded-lg transition-colors ${
                  filterType === 'expense' ? 'bg-rose-500 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                支出
              </button>
              <button
                onClick={() => setFilterType('income')}
                className={`px-2.5 sm:px-3 py-1 rounded-lg transition-colors ${
                  filterType === 'income' ? 'bg-emerald-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                收入
              </button>
              <button
                onClick={() => setFilterType('transfer')}
                className={`px-2.5 sm:px-3 py-1 rounded-lg transition-colors ${
                  filterType === 'transfer' ? 'bg-sky-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                轉帳
              </button>
            </div>

            {/* View Mode Switcher (Web Table vs Cards) */}
            <div className="flex items-center p-1 bg-slate-100 rounded-xl text-xs font-semibold">
              <button
                onClick={() => setViewMode('table')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-colors ${
                  viewMode === 'table' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                }`}
                title="切換為網頁桌面資料表"
                id="view-table-btn"
              >
                <Table className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">表格</span>
              </button>
              <button
                onClick={() => setViewMode('cards')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-colors ${
                  viewMode === 'cards' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
                }`}
                title="切換為時間軸卡片"
                id="view-cards-btn"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">卡片</span>
              </button>
            </div>

            {/* Filter Drawer Toggle */}
            <button
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className={`p-2 rounded-xl border transition-colors ${
                showAdvancedFilters
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
              title="進階分類與帳戶篩選"
              id="toggle-advanced-filters-btn"
            >
              <Filter className="w-4 h-4" />
            </button>

            {/* Import CSV */}
            {onOpenImportModal && (
              <button
                onClick={onOpenImportModal}
                className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
                title="匯入 CSV 記帳資料 (按 I)"
                id="import-csv-btn"
              >
                <Upload className="w-4 h-4" />
              </button>
            )}

            {/* Export CSV */}
            <button
              onClick={handleExportCSV}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
              title="匯出 CSV 試算表 (按 E)"
              id="export-csv-btn"
            >
              <Download className="w-4 h-4" />
            </button>

          </div>
        </div>

        {/* Advanced Filters Expandable */}
        {showAdvancedFilters && (
          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">主分類篩選</label>
              <select
                value={filterCategoryId}
                onChange={(e) => setFilterCategoryId(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
              >
                <option value="all">所有分類</option>
                {DEFAULT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.type === 'expense' ? '支出' : c.type === 'income' ? '收入' : '轉帳'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">帳戶/支付方式</label>
              <select
                value={filterAccountId}
                onChange={(e) => setFilterAccountId(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
              >
                <option value="all">所有帳戶</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Filter Stats Bar */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between text-xs text-slate-500 gap-2">
          <div className="flex items-center gap-3">
            <span>共 <strong>{sortedTransactions.length}</strong> 筆明細</span>
            {currentTotalExpense > 0 && (
              <span className="text-rose-600 font-semibold">總支出：NT$ {currentTotalExpense.toLocaleString()}</span>
            )}
            {currentTotalIncome > 0 && (
              <span className="text-emerald-600 font-semibold">總收入：NT$ {currentTotalIncome.toLocaleString()}</span>
            )}
          </div>
          {selectedIds.size > 0 && (
            <div className="flex items-center gap-2 text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg font-semibold">
              <span>已選取 {selectedIds.size} 筆</span>
              <button
                onClick={() => setSelectedIds(new Set())}
                className="underline hover:text-indigo-900 ml-1"
              >
                取消
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Floating Batch Action Toolbar (When rows are selected) */}
      {selectedIds.size > 0 && (
        <div className="sticky top-20 z-30 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-xl border border-slate-800 flex items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-3">
            <span className="font-bold text-sm">已勾選 {selectedIds.size} 筆項目</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>匯出勾選項目</span>
            </button>
            {onBatchDelete && (
              <button
                onClick={handleExecuteBatchDelete}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>批量刪除 ({selectedIds.size})</span>
              </button>
            )}
            <button
              onClick={() => setSelectedIds(new Set())}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Empty State */}
      {sortedTransactions.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-200/80 shadow-xs">
          <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Calendar className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-slate-800 mb-1">
            {dateScope === 'month'
              ? transactions.length > 0
                ? `當前月份 (${currentMonth}) 尚無明細`
                : '本月尚無記帳明細'
              : '目前尚無符合條件的記帳明細'}
          </h3>
          <p className="text-xs text-slate-500 mb-4 max-w-sm mx-auto">
            {dateScope === 'month' && transactions.length > 0
              ? `雲端共編帳本中共有 ${transactions.length} 筆其他月份的記帳資料。`
              : '按鍵盤「N」或點擊右上角「記一筆」隨時記錄每一筆收支，所有裝置將即時同步！'}
          </p>

          {dateScope === 'month' && transactions.length > 0 && (
            <button
              onClick={() => setDateScope('all')}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
            >
              切換查看全部月份明細（共 {transactions.length} 筆）
            </button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        /* Web High-Density Data Table View */
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50/90 text-slate-600 font-bold border-b border-slate-200/80 select-none">
                <tr>
                  <th className="px-4 py-3 w-10 text-center">
                    <button
                      onClick={handleToggleSelectAll}
                      className="p-1 hover:bg-slate-200/60 rounded text-slate-500 hover:text-slate-800 transition-colors"
                      title={selectedIds.size === sortedTransactions.length ? '取消全選' : '全選所有項目'}
                    >
                      {selectedIds.size > 0 && selectedIds.size === sortedTransactions.length ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                  </th>
                  
                  {/* Date Column */}
                  <th
                    onClick={() => handleSort('date')}
                    className="px-4 py-3 cursor-pointer hover:bg-slate-100/80 transition-colors"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>日期</span>
                      {sortField === 'date' ? (
                        sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-slate-900" /> : <ArrowDown className="w-3.5 h-3.5 text-slate-900" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                      )}
                    </div>
                  </th>

                  {/* Type Column */}
                  <th
                    onClick={() => handleSort('type')}
                    className="px-3 py-3 cursor-pointer hover:bg-slate-100/80 transition-colors"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>類型</span>
                      {sortField === 'type' ? (
                        sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-slate-900" /> : <ArrowDown className="w-3.5 h-3.5 text-slate-900" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                      )}
                    </div>
                  </th>

                  {/* Category Column */}
                  <th
                    onClick={() => handleSort('category')}
                    className="px-4 py-3 cursor-pointer hover:bg-slate-100/80 transition-colors"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>分類</span>
                      {sortField === 'category' ? (
                        sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-slate-900" /> : <ArrowDown className="w-3.5 h-3.5 text-slate-900" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                      )}
                    </div>
                  </th>

                  {/* Account Column */}
                  <th
                    onClick={() => handleSort('account')}
                    className="px-4 py-3 cursor-pointer hover:bg-slate-100/80 transition-colors"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>帳戶 / 方式</span>
                      {sortField === 'account' ? (
                        sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-slate-900" /> : <ArrowDown className="w-3.5 h-3.5 text-slate-900" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                      )}
                    </div>
                  </th>

                  {/* Note & Tags Column */}
                  <th className="px-4 py-3">備註與標籤</th>

                  {/* Amount Column */}
                  <th
                    onClick={() => handleSort('amount')}
                    className="px-4 py-3 text-right cursor-pointer hover:bg-slate-100/80 transition-colors"
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      <span>金額</span>
                      {sortField === 'amount' ? (
                        sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-slate-900" /> : <ArrowDown className="w-3.5 h-3.5 text-slate-900" />
                      ) : (
                        <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />
                      )}
                    </div>
                  </th>

                  {/* Actions Column */}
                  <th className="px-4 py-3 text-center w-28">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedTransactions.map((item) => {
                  const meta = getCategoryMeta(item.categoryId);
                  const isExpense = item.type === 'expense';
                  const isIncome = item.type === 'income';
                  const isTransfer = item.type === 'transfer';
                  const isSelected = selectedIds.has(item.id);

                  return (
                    <tr
                      key={item.id}
                      onClick={() => onEdit(item)}
                      className={`cursor-pointer transition-colors group ${
                        isSelected ? 'bg-indigo-50/60 hover:bg-indigo-50' : 'hover:bg-slate-50/80'
                      }`}
                    >
                      {/* Checkbox */}
                      <td
                        className="px-4 py-3 text-center"
                        onClick={(e) => handleToggleSelectRow(item.id, e)}
                      >
                        <button className="text-slate-400 hover:text-slate-700">
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </td>

                      {/* Date */}
                      <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap text-xs">
                        {item.date}
                      </td>

                      {/* Type Badge */}
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md font-semibold text-[11px] ${
                            isExpense
                              ? 'bg-rose-50 text-rose-600 border border-rose-200/60'
                              : isIncome
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                              : 'bg-sky-50 text-sky-700 border border-sky-200/60'
                          }`}
                        >
                          {isExpense ? '支出' : isIncome ? '收入' : '轉帳'}
                        </span>
                      </td>

                      {/* Category */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-6 h-6 rounded-lg flex items-center justify-center text-xs shrink-0"
                            style={{
                              backgroundColor: isExpense
                                ? `${meta.color}20`
                                : isIncome
                                ? '#10B98120'
                                : '#0284C720',
                              color: isExpense ? meta.color : isIncome ? '#10B981' : '#0284C7',
                            }}
                          >
                            <CategoryIcon
                              iconName={isTransfer ? 'ArrowLeftRight' : meta.icon}
                              className="w-3.5 h-3.5"
                            />
                          </div>
                          <span className="font-semibold text-slate-800">{item.categoryName}</span>
                        </div>
                      </td>

                      {/* Account */}
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600 text-xs font-medium">
                        {isTransfer ? (
                          <div className="flex items-center gap-1">
                            <span>{item.accountName}</span>
                            <ArrowRightLeft className="w-3 h-3 text-slate-400" />
                            <span>{item.toAccountName || '未知帳戶'}</span>
                          </div>
                        ) : (
                          item.accountName
                        )}
                      </td>

                      {/* Note & Tags */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-slate-800 font-medium truncate max-w-xs">
                            {item.note || '-'}
                          </span>
                          {item.tags?.map((tag) => (
                            <span
                              key={tag}
                              className="text-[10px] text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded-md font-medium"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      </td>

                      {/* Amount */}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span
                          className={`font-bold font-mono text-sm sm:text-base ${
                            isExpense
                              ? 'text-slate-900'
                              : isIncome
                              ? 'text-emerald-600'
                              : 'text-sky-600'
                          }`}
                        >
                          {isExpense && '- '}
                          {isIncome && '+ '}
                          NT$ {item.amount.toLocaleString()}
                        </span>
                      </td>

                      {/* Actions */}
                      <td
                        className="px-4 py-3 text-center whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-center gap-1">
                          {onDuplicate && (
                            <button
                              onClick={() => onDuplicate(item)}
                              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                              title="複製這筆記帳"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => onEdit(item)}
                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                            title="編輯明細"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteRequest(item)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="刪除記錄"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Timeline Cards View (Grouped by Date) */
        dates.map((dateKey) => {
          const list = groupedByDate[dateKey];
          const dayExpense = list
            .filter((t) => t.type === 'expense')
            .reduce((s, t) => s + t.amount, 0);
          const dayIncome = list
            .filter((t) => t.type === 'income')
            .reduce((s, t) => s + t.amount, 0);

          return (
            <div
              key={dateKey}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden"
            >
              {/* Date Header */}
              <div className="bg-slate-50/90 px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  {formatDateHeader(dateKey)}
                </span>
                <div className="flex items-center gap-3 text-[11px] font-semibold">
                  {dayIncome > 0 && (
                    <span className="text-emerald-600">+NT$ {dayIncome.toLocaleString()}</span>
                  )}
                  {dayExpense > 0 && (
                    <span className="text-rose-600">-NT$ {dayExpense.toLocaleString()}</span>
                  )}
                </div>
              </div>

              {/* Transactions in Date */}
              <div className="divide-y divide-slate-100">
                {list.map((item) => {
                  const meta = getCategoryMeta(item.categoryId);
                  const isExpense = item.type === 'expense';
                  const isIncome = item.type === 'income';
                  const isTransfer = item.type === 'transfer';

                  return (
                    <div
                      key={item.id}
                      className="px-4 py-3.5 hover:bg-slate-50/80 transition-colors flex items-center justify-between gap-3 group cursor-pointer"
                      onClick={() => onEdit(item)}
                    >
                      {/* Left: Category Icon + Note & Account */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: isExpense
                              ? `${meta.color}15`
                              : isIncome
                              ? '#10B98115'
                              : '#0284C715',
                            color: isExpense ? meta.color : isIncome ? '#10B981' : '#0284C7',
                          }}
                        >
                          <CategoryIcon
                            iconName={isTransfer ? 'ArrowLeftRight' : meta.icon}
                            className="w-5 h-5"
                          />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800 text-sm truncate">
                              {item.note || item.categoryName}
                            </span>
                            {item.note && (
                              <span className="text-[11px] text-slate-400 font-medium truncate hidden sm:inline">
                                ({item.categoryName})
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-xs text-slate-500">
                            {/* Account Badge */}
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium">
                              {isTransfer
                                ? `${item.accountName} → ${item.toAccountName || '未知帳戶'}`
                                : item.accountName}
                            </span>

                            {/* Tags */}
                            {item.tags?.map((tag) => (
                              <span
                                key={tag}
                                className="text-[10px] text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded-md font-medium"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Right: Amount + Actions */}
                      <div
                        className="flex items-center gap-3 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="text-right">
                          <div
                            className={`text-sm sm:text-base font-extrabold tracking-tight ${
                              isExpense
                                ? 'text-slate-900'
                                : isIncome
                                ? 'text-emerald-600'
                                : 'text-sky-600'
                            }`}
                          >
                            {isExpense && '- '}
                            {isIncome && '+ '}
                            NT$ {item.amount.toLocaleString()}
                          </div>
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center gap-1 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                          {onDuplicate && (
                            <button
                              onClick={() => onDuplicate(item)}
                              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors"
                              title="複製記錄"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => onEdit(item)}
                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors"
                            title="編輯明細"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteRequest(item)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="刪除記錄"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                    </div>
                  );
                })}
              </div>

            </div>
          );
        })
      )}

    </div>
  );
};
