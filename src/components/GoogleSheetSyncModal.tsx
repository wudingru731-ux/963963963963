import React, { useState, useEffect } from 'react';
import {
  X,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Download,
  Upload,
  Unlink,
  Layers,
  HardDrive,
  CloudUpload,
  CloudDownload,
  FolderOpen,
  Calendar,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleSheetFile, SyncStatus, Transaction, Account, Budget } from '../types';
import { listSpreadsheets, createBookkeepingSheet } from '../services/googleSheets';
import {
  listDriveBackups,
  uploadBackupToDrive,
  downloadBackupFromDrive,
  DriveBackupFile,
  FullBackupPayload,
} from '../services/googleDrive';

interface GoogleSheetSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  accessToken: string | null;
  activeSheet: GoogleSheetFile | null;
  syncStatus: SyncStatus;
  onSelectSheet: (sheet: GoogleSheetFile) => void;
  onDisconnectSheet: () => void;
  onPullFromSheet: () => Promise<void>;
  onPushToSheet: () => Promise<void>;
  onExportCsv?: () => void;
  transactions: Transaction[];
  accounts: Account[];
  budget: Budget;
  onRestoreBackup?: (backup: FullBackupPayload) => void;
}

export const GoogleSheetSyncModal: React.FC<GoogleSheetSyncModalProps> = ({
  isOpen,
  onClose,
  accessToken,
  activeSheet,
  syncStatus,
  onSelectSheet,
  onDisconnectSheet,
  onPullFromSheet,
  onPushToSheet,
  onExportCsv,
  transactions,
  accounts,
  budget,
  onRestoreBackup,
}) => {
  const [modalTab, setModalTab] = useState<'drive_backup' | 'sheets'>('drive_backup');
  const [spreadsheets, setSpreadsheets] = useState<GoogleSheetFile[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [newSheetTitle, setNewSheetTitle] = useState('記帳助手 - 財務紀錄簿');
  const [showCreateInput, setShowCreateInput] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Google Drive 備份狀態
  const [driveBackups, setDriveBackups] = useState<DriveBackupFile[]>([]);
  const [isLoadingBackups, setIsLoadingBackups] = useState(false);
  const [isUploadingBackup, setIsUploadingBackup] = useState(false);
  const [isRestoringBackupId, setIsRestoringBackupId] = useState<string | null>(null);

  // 當 modal 開啟且有 token 時獲取 Google 雲端硬碟資料
  useEffect(() => {
    if (isOpen && accessToken) {
      loadSpreadsheets();
      loadDriveBackups();
    }
  }, [isOpen, accessToken]);

  const loadSpreadsheets = async () => {
    if (!accessToken) return;
    setIsLoadingList(true);
    setActionError(null);
    try {
      const list = await listSpreadsheets(accessToken);
      setSpreadsheets(list);
    } catch (err: any) {
      setActionError(err.message || '無法取得 Google 試算表清單');
    } finally {
      setIsLoadingList(false);
    }
  };

  const loadDriveBackups = async () => {
    if (!accessToken) return;
    setIsLoadingBackups(true);
    try {
      const list = await listDriveBackups(accessToken);
      setDriveBackups(list);
    } catch (err: any) {
      console.warn('Load drive backups error:', err);
    } finally {
      setIsLoadingBackups(false);
    }
  };

  const handleCreateSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken || !newSheetTitle.trim()) return;

    setIsCreatingNew(true);
    setActionError(null);
    try {
      const newSheet = await createBookkeepingSheet(accessToken, newSheetTitle.trim());
      onSelectSheet(newSheet);
      setShowCreateInput(false);
      await loadSpreadsheets();
      setSuccessMessage('成功建立並連結 Google 試算表！');
    } catch (err: any) {
      setActionError(err.message || '建立 Google 試算表失敗');
    } finally {
      setIsCreatingNew(false);
    }
  };

  // 一鍵儲存完整備份至 Google 雲端硬碟
  const handleBackupToDrive = async () => {
    if (!accessToken) return;
    setIsUploadingBackup(true);
    setActionError(null);
    setSuccessMessage(null);
    try {
      const payload: FullBackupPayload = {
        version: '1.0',
        exportDate: new Date().toISOString(),
        transactions,
        accounts,
        budgets: { [budget.month]: budget },
      };

      await uploadBackupToDrive(accessToken, payload);
      setSuccessMessage('成功將完整資料儲存至您的 Google 雲端硬碟！');
      await loadDriveBackups();
    } catch (err: any) {
      setActionError(err.message || '上傳至 Google 雲端硬碟失敗');
    } finally {
      setIsUploadingBackup(false);
    }
  };

  // 從 Google 雲端硬碟下載並還原
  const handleRestoreFromDrive = async (file: DriveBackupFile) => {
    if (!accessToken || !onRestoreBackup) return;
    const confirmed = window.confirm(
      `確定要從 Google 雲端硬碟備份檔「${file.name}」還原資料嗎？\n\n此操作將覆蓋目前的本機記帳明細。`
    );
    if (!confirmed) return;

    setIsRestoringBackupId(file.id);
    setActionError(null);
    setSuccessMessage(null);
    try {
      const backupData = await downloadBackupFromDrive(accessToken, file.id);
      onRestoreBackup(backupData);
      setSuccessMessage(`成功從 Google 雲端硬碟還原 ${backupData.transactions.length} 筆明細！`);
    } catch (err: any) {
      setActionError(err.message || '還原備份失敗');
    } finally {
      setIsRestoringBackupId(null);
    }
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
            initial={{ scale: 0.95, opacity: 0, y: 15 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 15 }}
            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
            className="relative z-10 w-full max-w-xl bg-white rounded-3xl p-5 sm:p-7 shadow-2xl border border-slate-100 my-8 max-h-[92vh] overflow-y-auto"
            id="google-drive-sync-modal"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-xs">
                  <HardDrive className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900">Google 雲端硬碟管理中心</h2>
                  <p className="text-xs text-slate-500 font-medium">備份檔案儲存 · 試算表即時雙向連線</p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-xl hover:bg-slate-100 transition-colors"
                id="close-drive-modal-btn"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Error or Success Alert */}
            {actionError && (
              <div className="mt-4 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="flex-1">{actionError}</span>
              </div>
            )}
            {successMessage && (
              <div className="mt-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                <span className="flex-1">{successMessage}</span>
              </div>
            )}

            {!accessToken ? (
              <div className="mt-6 text-center py-8 px-4 bg-slate-50 rounded-2xl border border-slate-200/80">
                <HardDrive className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                <h3 className="text-base font-bold text-slate-800 mb-1">尚未授權 Google 雲端硬碟</h3>
                <p className="text-xs text-slate-500 mb-4 max-w-sm mx-auto">
                  請先在頂部選單點擊「Google 登入」以授權 Google 雲端硬碟與 Google Sheets 存取權限。
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-5">
                
                {/* Hub Navigation Tabs */}
                <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl text-xs font-bold">
                  <button
                    onClick={() => setModalTab('drive_backup')}
                    className={`py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
                      modalTab === 'drive_backup'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <HardDrive className="w-4 h-4 text-emerald-600" />
                    <span>雲端硬碟備份檔</span>
                  </button>
                  <button
                    onClick={() => setModalTab('sheets')}
                    className={`py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-all ${
                      modalTab === 'sheets'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <FileSpreadsheet className="w-4 h-4 text-teal-600" />
                    <span>Google 試算表連線</span>
                  </button>
                </div>

                {/* Tab 1: Google Drive Backup & Restore */}
                {modalTab === 'drive_backup' && (
                  <div className="space-y-4">
                    
                    {/* Backup CTA Box */}
                    <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50/60 border border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-bold text-emerald-950 flex items-center gap-1.5">
                          <CloudUpload className="w-4 h-4 text-emerald-600" />
                          <span>一鍵備份至 Google 雲端硬碟</span>
                        </h4>
                        <p className="text-xs text-emerald-800/80 mt-1">
                          包含共 {transactions.length} 筆明細、帳戶資產與預算設定
                        </p>
                      </div>
                      <button
                        onClick={handleBackupToDrive}
                        disabled={isUploadingBackup}
                        className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 shrink-0 disabled:opacity-50 min-h-[44px]"
                      >
                        {isUploadingBackup ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>正在備份...</span>
                          </>
                        ) : (
                          <>
                            <CloudUpload className="w-4 h-4" />
                            <span>立即備份</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Drive Backups List */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                          雲端硬碟中的記帳備份 ({driveBackups.length})
                        </span>
                        <button
                          onClick={loadDriveBackups}
                          className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1"
                        >
                          <RefreshCw className={`w-3 h-3 ${isLoadingBackups ? 'animate-spin' : ''}`} />
                          <span>重新整理</span>
                        </button>
                      </div>

                      {isLoadingBackups ? (
                        <div className="py-8 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                          <RefreshCw className="w-4 h-4 animate-spin text-indigo-500" />
                          <span>讀取雲端硬碟檔案中...</span>
                        </div>
                      ) : driveBackups.length === 0 ? (
                        <div className="py-6 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-slate-200/60">
                          尚未在 Google 雲端硬碟建立備份檔，請點擊上方按鈕建立第一份備份！
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                          {driveBackups.map((b) => (
                            <div
                              key={b.id}
                              className="p-3 bg-slate-50 hover:bg-slate-100/80 rounded-2xl border border-slate-200/80 flex items-center justify-between gap-3 transition-colors"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-800 truncate flex items-center gap-1.5">
                                  <HardDrive className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  <span className="truncate">{b.name}</span>
                                </div>
                                <div className="text-[10px] text-slate-400 mt-0.5">
                                  備份時間：{new Date(b.modifiedTime).toLocaleString('zh-TW')}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {b.webViewLink && (
                                  <a
                                    href={b.webViewLink}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-white transition-colors"
                                    title="在 Google 雲端硬碟中開啟"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </a>
                                )}
                                <button
                                  onClick={() => handleRestoreFromDrive(b)}
                                  disabled={isRestoringBackupId === b.id}
                                  className="px-2.5 py-1.5 text-xs font-semibold bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl transition-colors flex items-center gap-1 disabled:opacity-50"
                                >
                                  {isRestoringBackupId === b.id ? (
                                    <RefreshCw className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <CloudDownload className="w-3 h-3" />
                                  )}
                                  <span>還原</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                  </div>
                )}

                {/* Tab 2: Google Sheets Live Sync */}
                {modalTab === 'sheets' && (
                  <div className="space-y-4">
                    
                    {/* Active Sheet Card */}
                    {activeSheet ? (
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse" />
                            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">已連線試算表</span>
                          </div>
                          {activeSheet.webViewLink && (
                            <a
                              href={activeSheet.webViewLink}
                              target="_blank"
                              rel="noreferrer"
                              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
                            >
                              <span>在雲端開啟</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="font-bold text-slate-900 text-sm truncate max-w-xs">{activeSheet.name}</div>
                          <button
                            onClick={onDisconnectSheet}
                            className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-rose-50"
                          >
                            <Unlink className="w-3 h-3" />
                            <span>解除連線</span>
                          </button>
                        </div>

                        {/* Sync Actions */}
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/60">
                          <button
                            onClick={onPullFromSheet}
                            disabled={syncStatus.state === 'syncing'}
                            className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl transition-all"
                          >
                            <Download className="w-3.5 h-3.5 text-indigo-600" />
                            <span>從雲端拉取</span>
                          </button>
                          <button
                            onClick={onPushToSheet}
                            disabled={syncStatus.state === 'syncing'}
                            className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-2xs transition-all"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>上傳覆蓋雲端</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/80 flex items-start gap-3">
                        <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <h4 className="text-xs font-bold text-amber-900">尚未連線試算表</h4>
                          <p className="text-xs text-amber-700 mt-0.5">
                            連線後，每筆記帳將自動即時同步寫入您 Google 雲端硬碟的試算表中。
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Create New Sheet Form */}
                    {showCreateInput ? (
                      <form onSubmit={handleCreateSheet} className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2.5">
                        <label className="block text-xs font-bold text-slate-700">在 Google 雲端硬碟建立新試算表</label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={newSheetTitle}
                            onChange={(e) => setNewSheetTitle(e.target.value)}
                            placeholder="輸入試算表名稱..."
                            className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 focus:outline-hidden focus:border-emerald-500"
                            required
                          />
                          <button
                            type="submit"
                            disabled={isCreatingNew}
                            className="px-3.5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-colors shrink-0 disabled:opacity-50"
                          >
                            {isCreatingNew ? '建立中...' : '建立並綁定'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowCreateInput(false)}
                            className="px-3 py-2 text-xs text-slate-500 hover:text-slate-800 font-semibold"
                          >
                            取消
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        onClick={() => setShowCreateInput(true)}
                        className="w-full py-2.5 px-3 border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:bg-emerald-50/30 text-slate-600 hover:text-emerald-700 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                      >
                        <Plus className="w-4 h-4" />
                        <span>在 Google 雲端硬碟建立全新記帳試算表</span>
                      </button>
                    )}

                    {/* Choose Existing Spreadsheet */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                          或選取雲端硬碟現有試算表 ({spreadsheets.length})
                        </span>
                        <button
                          onClick={loadSpreadsheets}
                          className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold flex items-center gap-1"
                        >
                          <RefreshCw className={`w-3 h-3 ${isLoadingList ? 'animate-spin' : ''}`} />
                          <span>重新整理</span>
                        </button>
                      </div>

                      {isLoadingList ? (
                        <div className="py-6 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                          <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
                          <span>讀取試算表清單中...</span>
                        </div>
                      ) : (
                        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                          {spreadsheets.map((s) => (
                            <button
                              key={s.id}
                              onClick={() => onSelectSheet(s)}
                              className={`w-full p-2.5 rounded-xl text-left border flex items-center justify-between gap-2 transition-all ${
                                activeSheet?.id === s.id
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-bold'
                                  : 'bg-slate-50 hover:bg-slate-100/80 border-slate-200 text-slate-700'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span className="text-xs truncate">{s.name}</span>
                              </div>
                              {activeSheet?.id === s.id && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                  </div>
                )}

              </div>
            )}

            {/* Bottom CSV Export Option */}
            {onExportCsv && (
              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>需要下載檔案至電腦或手機？</span>
                <button
                  onClick={onExportCsv}
                  className="font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>下載本機 CSV 檔</span>
                </button>
              </div>
            )}

          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
