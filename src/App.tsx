import React, { useState, useEffect, useCallback, useRef } from 'react';
import { User } from 'firebase/auth';
import {
  Transaction,
  Account,
  Budget,
  GoogleSheetFile,
  SyncStatus,
} from './types';
import {
  initAuth,
  googleSignIn,
  logout,
  getAccessToken,
  setAccessToken,
} from './services/firebaseAuth';
import {
  subscribeUserFinancials,
  syncFinancialsToCloud,
  fetchUserFinancials,
  subscribeSharedRoomFinancials,
  syncFinancialsToSharedRoom,
  fetchSharedRoomFinancials,
  subscribeSyncStatus,
} from './services/firestoreSync';
import {
  readTransactionsFromSheet,
  appendTransactionToSheet,
  batchSyncTransactionsToSheet,
} from './services/googleSheets';
import {
  loadStoredTransactions,
  saveStoredTransactions,
  loadStoredAccounts,
  saveStoredAccounts,
  loadStoredBudget,
  saveStoredBudget,
  getActiveSheetId,
  setActiveSheetId,
  resetAllToZero,
  checkAndPerformFirstLoginReset,
} from './services/storage';

import { Navbar } from './components/Navbar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OverviewCards } from './components/OverviewCards';
import { TransactionList } from './components/TransactionList';
import { AnalyticsView } from './components/AnalyticsView';
import { AccountsView } from './components/AccountsView';
import { TransactionFormModal } from './components/TransactionFormModal';
import { BudgetModal } from './components/BudgetModal';
import { GoogleSheetSyncModal } from './components/GoogleSheetSyncModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { CsvImportModal } from './components/CsvImportModal';
import { ShareRoomModal } from './components/ShareRoomModal';
import { exportTransactionsToCsv } from './utils/exportCsv';
import { Users, Copy, Check, Lock, Globe, Sparkles, RefreshCw } from 'lucide-react';

export default function App() {
  // 當前選擇月份 (YYYY-MM)
  const [currentMonth, setCurrentMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  // 主頁面分頁 Tab ('transactions' | 'analytics' | 'accounts')
  const [activeTab, setActiveTab] = useState<'transactions' | 'analytics' | 'accounts'>('transactions');

  // 多人網址共編房間 (Shared Collaboration Room)
  const [currentRoomId, setCurrentRoomId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get('room') || params.get('ledger');
      if (roomParam) return roomParam;
      const stored = localStorage.getItem('jizhang_active_room_id');
      if (stored) return stored;
    }
    // 預設使用 'main' 共編帳本，保證任何不同設備一開啟網址就即時跨裝置互相同步
    return 'main';
  });
  const [currentRoomName, setCurrentRoomName] = useState<string>(() => {
    return localStorage.getItem('jizhang_active_room_name') || '公開預設帳本 (main)';
  });
  const [isShareRoomModalOpen, setIsShareRoomModalOpen] = useState(false);
  const [copiedBannerUrl, setCopiedBannerUrl] = useState(false);

  // 核心資料狀態
  const [transactions, setTransactions] = useState<Transaction[]>(() => loadStoredTransactions());
  const [accounts, setAccounts] = useState<Account[]>(() => loadStoredAccounts());
  const [budget, setBudget] = useState<Budget>(() => loadStoredBudget(currentMonth));

  // Firebase Auth & Google Token
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessTokenState] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Google Sheet 雲端狀態
  const [activeSheet, setActiveSheet] = useState<GoogleSheetFile | null>(() => getActiveSheetId());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    state: 'idle',
    lastSyncTime: null,
    pendingCount: 0,
  });

  // 彈窗狀態
  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  // 用於防止本機自己更新觸發迴圈
  const isApplyingRemoteSyncRef = useRef(false);

  // 確認視窗 (Destructive action modal)
  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    isDestructive?: boolean;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  // 初始化 Firebase Auth
  useEffect(() => {
    const unsubscribe = initAuth(
      async (currentUser, token) => {
        setUser(currentUser);
        if (token) {
          setAccessTokenState(token);
        }
      },
      () => {
        setUser(null);
        setAccessTokenState(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // 切換至共編房間
  const handleSwitchToRoom = (roomId: string, roomName?: string) => {
    setCurrentRoomId(roomId);
    const name = roomName || `共編帳本 (${roomId})`;
    setCurrentRoomName(name);
    localStorage.setItem('jizhang_active_room_id', roomId);
    localStorage.setItem('jizhang_active_room_name', name);

    // 更新瀏覽器網址列，方便使用者直接複製與重整
    const newUrl = `${window.location.pathname}?room=${encodeURIComponent(roomId)}`;
    window.history.replaceState(null, '', newUrl);
  };

  // 切換回個人私密本機帳本
  const handleSwitchToPersonal = () => {
    setCurrentRoomId(null);
    setCurrentRoomName('');
    localStorage.removeItem('jizhang_active_room_id');
    localStorage.removeItem('jizhang_active_room_name');

    // 清除網址列中的 ?room=
    window.history.replaceState(null, '', window.location.pathname);

    // 重新載入本機資料
    setTransactions(loadStoredTransactions());
    setAccounts(loadStoredAccounts());
    setBudget(loadStoredBudget(currentMonth));
  };

  // 監聽網址列參數變化 (若使用者在網址列貼上新網址)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room') || params.get('ledger');
    if (roomParam && roomParam !== currentRoomId) {
      handleSwitchToRoom(roomParam);
    } else if (!roomParam && currentRoomId) {
      // 確保網址列自動包含 ?room=main，方便使用者隨時複製網址分享
      const newUrl = `${window.location.pathname}?room=${encodeURIComponent(currentRoomId)}`;
      window.history.replaceState(null, '', newUrl);
    }
  }, []);

  // 多人網址即時共編同步 (優先於個人登入同步)
  const [isSyncingLive, setIsSyncingLive] = useState(false);
  const [lastLiveSyncTime, setLastLiveSyncTime] = useState<string | null>(null);
  const [pingToast, setPingToast] = useState<{ show: boolean; msg: string }>({ show: false, msg: '' });
  const [cloudSyncInfo, setCloudSyncInfo] = useState<{
    connected: boolean;
    lastError: string | null;
    lastSyncTime: string | null;
    serverDocExists: boolean;
  }>({
    connected: true,
    lastError: null,
    lastSyncTime: null,
    serverDocExists: false,
  });
  const lastSeenPingRef = useRef<number>(Date.now());

  // 監聽底層雲端連線狀態
  useEffect(() => {
    return subscribeSyncStatus((st) => setCloudSyncInfo(st));
  }, []);

  // 快速新增一筆同步測試明細 (讓使用者一鍵在電腦上點擊，手機瞬間收到)
  const handleCreateTestTransaction = () => {
    const devName = /Mobi|Android/i.test(navigator.userAgent) ? '手機' : '電腦';
    const now = new Date();
    const timeStr = now.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const todayStr = now.toISOString().split('T')[0];

    handleSaveTransaction({
      type: 'expense',
      amount: 100,
      categoryId: 'food',
      categoryName: '餐飲',
      accountId: accounts[0]?.id || 'acc_cash',
      accountName: accounts[0]?.name || '現金',
      date: todayStr,
      note: `🧪 跨設備同步測試 (${devName}端 · ${timeStr})`,
      tags: ['同步測試'],
    });
  };

  // 手動強制重新從雲端拉取
  const handleForceRefreshSharedRoom = async () => {
    if (!currentRoomId) return;
    setIsSyncingLive(true);
    try {
      const roomData = await fetchSharedRoomFinancials(currentRoomId);
      if (roomData) {
        isApplyingRemoteSyncRef.current = true;
        if (roomData.transactions) {
          setTransactions(roomData.transactions);
          saveStoredTransactions(roomData.transactions);
        }
        if (roomData.accounts) {
          setAccounts(roomData.accounts);
          saveStoredAccounts(roomData.accounts);
        }
        if (roomData.budgets && roomData.budgets[currentMonth]) {
          setBudget(roomData.budgets[currentMonth]);
          saveStoredBudget(roomData.budgets[currentMonth]);
        }
        if (roomData.roomName) {
          setCurrentRoomName(roomData.roomName);
          localStorage.setItem('jizhang_active_room_name', roomData.roomName);
        }
        setTimeout(() => {
          isApplyingRemoteSyncRef.current = false;
        }, 150);
      }
      setLastLiveSyncTime(new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    } catch (e) {
      console.error(e);
    } finally {
      setIsSyncingLive(false);
    }
  };

  useEffect(() => {
    if (!currentRoomId) return;

    setIsSyncingLive(true);

    // 訂閱此房間即時變更：任何人記帳，0.5 秒內全體螢幕即時同步！
    const unsubscribeRoom = subscribeSharedRoomFinancials(currentRoomId, (roomData) => {
      setIsSyncingLive(false);
      setLastLiveSyncTime(new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));

      if (roomData) {
        // 檢查是否有來自其他裝置的即時連線測試信號 (Ping)
        if (roomData.lastPing && roomData.lastPing > lastSeenPingRef.current) {
          lastSeenPingRef.current = roomData.lastPing;
          setPingToast({
            show: true,
            msg: `⚡ 收到來自 ${roomData.lastPingFrom || '其他設備'} 的即時連線同步信號！`,
          });
          setTimeout(() => setPingToast({ show: false, msg: '' }), 4000);
        }

        // 若只是 Ping 訊息事件，則不覆寫記帳資料清單
        if (roomData.lastPing && (!roomData.transactions || roomData.transactions.length === 0)) {
          return;
        }

        isApplyingRemoteSyncRef.current = true;

        if (Array.isArray(roomData.transactions)) {
          setTransactions(roomData.transactions);
          saveStoredTransactions(roomData.transactions);
        }

        if (Array.isArray(roomData.accounts) && roomData.accounts.length > 0) {
          setAccounts(roomData.accounts);
          saveStoredAccounts(roomData.accounts);
        }

        if (roomData.roomName) {
          setCurrentRoomName(roomData.roomName);
          localStorage.setItem('jizhang_active_room_name', roomData.roomName);
        }

        if (roomData.budgets && roomData.budgets[currentMonth]) {
          setBudget(roomData.budgets[currentMonth]);
          saveStoredBudget(roomData.budgets[currentMonth]);
        }

        setTimeout(() => {
          isApplyingRemoteSyncRef.current = false;
        }, 150);
      } else {
        // 若雲端此房間尚未建立，且本機已有記帳資料，則首次建立至雲端
        const localTxs = loadStoredTransactions();
        if (localTxs.length > 0) {
          syncFinancialsToSharedRoom(currentRoomId, {
            transactions: localTxs,
            accounts: loadStoredAccounts(),
            activeSheet,
            roomName: currentRoomName || currentRoomId,
            budgets: { [currentMonth]: budget },
          });
        }
      }
    });

    return () => unsubscribeRoom();
  }, [currentRoomId, currentMonth]);

  // 2. 個人登入雲端同步 (僅在未加入共編房間時作用)
  useEffect(() => {
    if (currentRoomId || !user) return;

    fetchUserFinancials(user.uid).then((cloudData) => {
      if (cloudData && cloudData.transactions && cloudData.transactions.length > 0) {
        isApplyingRemoteSyncRef.current = true;
        setTransactions(cloudData.transactions);
        saveStoredTransactions(cloudData.transactions);

        if (cloudData.accounts && cloudData.accounts.length > 0) {
          setAccounts(cloudData.accounts);
          saveStoredAccounts(cloudData.accounts);
        }

        if (cloudData.activeSheet) {
          setActiveSheet(cloudData.activeSheet);
          setActiveSheetId(cloudData.activeSheet);
        }

        if (cloudData.budgets && cloudData.budgets[currentMonth]) {
          setBudget(cloudData.budgets[currentMonth]);
          saveStoredBudget(cloudData.budgets[currentMonth]);
        }
        setTimeout(() => {
          isApplyingRemoteSyncRef.current = false;
        }, 100);
      } else {
        syncFinancialsToCloud(user.uid, {
          transactions,
          accounts,
          activeSheet,
          budgets: { [currentMonth]: budget },
        });
      }
    });

    const unsubscribeFirestore = subscribeUserFinancials(user.uid, (cloudData) => {
      if (!cloudData) return;
      isApplyingRemoteSyncRef.current = true;

      if (cloudData.transactions) {
        setTransactions(cloudData.transactions);
        saveStoredTransactions(cloudData.transactions);
      }

      if (cloudData.accounts) {
        setAccounts(cloudData.accounts);
        saveStoredAccounts(cloudData.accounts);
      }

      if (cloudData.activeSheet !== undefined) {
        setActiveSheet(cloudData.activeSheet ?? null);
        setActiveSheetId(cloudData.activeSheet ?? null);
      }

      if (cloudData.budgets && cloudData.budgets[currentMonth]) {
        setBudget(cloudData.budgets[currentMonth]);
        saveStoredBudget(cloudData.budgets[currentMonth]);
      }

      setTimeout(() => {
        isApplyingRemoteSyncRef.current = false;
      }, 100);
    });

    return () => unsubscribeFirestore();
  }, [user?.uid, currentRoomId, currentMonth]);

  // 當月份切換時讀取對應月份預算
  useEffect(() => {
    setBudget(loadStoredBudget(currentMonth));
  }, [currentMonth]);

  // 資料異動時自動存至 LocalStorage 並同步至雲端（共編房間或個人帳號）
  const updateTransactions = (newTransactions: Transaction[]) => {
    setTransactions(newTransactions);
    saveStoredTransactions(newTransactions);

    if (isApplyingRemoteSyncRef.current) return;

    if (currentRoomId) {
      syncFinancialsToSharedRoom(currentRoomId, {
        transactions: newTransactions,
        accounts,
        activeSheet,
        roomName: currentRoomName || currentRoomId,
        budgets: { [currentMonth]: budget },
      });
    } else if (user) {
      syncFinancialsToCloud(user.uid, {
        transactions: newTransactions,
        accounts,
        activeSheet,
        budgets: { [currentMonth]: budget },
      });
    }
  };

  const updateAccounts = (newAccounts: Account[]) => {
    setAccounts(newAccounts);
    saveStoredAccounts(newAccounts);

    if (isApplyingRemoteSyncRef.current) return;

    if (currentRoomId) {
      syncFinancialsToSharedRoom(currentRoomId, {
        transactions,
        accounts: newAccounts,
        activeSheet,
        roomName: currentRoomName || currentRoomId,
        budgets: { [currentMonth]: budget },
      });
    } else if (user) {
      syncFinancialsToCloud(user.uid, {
        transactions,
        accounts: newAccounts,
        activeSheet,
        budgets: { [currentMonth]: budget },
      });
    }
  };

  const updateBudget = (newBudget: Budget) => {
    setBudget(newBudget);
    saveStoredBudget(newBudget);

    if (isApplyingRemoteSyncRef.current) return;

    if (currentRoomId) {
      syncFinancialsToSharedRoom(currentRoomId, {
        transactions,
        accounts,
        activeSheet,
        roomName: currentRoomName || currentRoomId,
        budgets: { [newBudget.month]: newBudget },
      });
    } else if (user) {
      syncFinancialsToCloud(user.uid, {
        transactions,
        accounts,
        activeSheet,
        budgets: { [newBudget.month]: newBudget },
      });
    }
  };

  // Google 登入流程
  const handleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const res = await googleSignIn();
      if (res) {
        setUser(res.user);
        setAccessTokenState(res.accessToken);
        setAccessToken(res.accessToken);
      }
    } catch (err: any) {
      console.error('Login error:', err);
      if (err.code !== 'auth/popup-closed-by-user') {
        setConfirmDialog({
          isOpen: true,
          title: 'Google 登入提醒',
          message: err.message || '登入時發生錯誤，請稍後重試。',
          confirmText: '我知道了',
          isDestructive: false,
          onConfirm: () => setConfirmDialog((prev) => ({ ...prev, isOpen: false })),
        });
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  // 一鍵全部歸零 (清空所有記帳記錄與帳戶餘額)
  const handleResetAllData = () => {
    setConfirmDialog({
      isOpen: true,
      title: '確定要將所有記帳資料與帳戶餘額歸零嗎？',
      message:
        '此操作將會清空所有記帳明細，並將所有錢包帳戶餘額重設為 NT$ 0。\n\n所有共同編輯的裝置或登入裝置將會同步歸零。',
      confirmText: '確定全部歸零',
      isDestructive: true,
      onConfirm: () => {
        const zeroState = resetAllToZero();
        updateTransactions(zeroState.transactions);
        updateAccounts(zeroState.accounts);
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
      },
    });
  };

  // 登出流程
  const handleLogout = async () => {
    await logout();
    setUser(null);
    setAccessTokenState(null);
  };

  // 儲存記帳（新增或編輯）
  const handleSaveTransaction = async (
    data: Omit<Transaction, 'id' | 'createdAt'>,
    id?: string
  ) => {
    let updatedList: Transaction[];

    if (id) {
      // 編輯既有項目
      updatedList = transactions.map((t) =>
        t.id === id
          ? {
              ...t,
              ...data,
              syncedToSheet: false,
            }
          : t
      );
    } else {
      // 新增項目
      const newTransaction: Transaction = {
        ...data,
        id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        createdAt: new Date().toISOString(),
        syncedToSheet: false,
      };

      updatedList = [newTransaction, ...transactions];

      // 若已連線試算表且有 Token，背景自動追加寫入 Google Sheet
      if (activeSheet && accessToken) {
        appendTransactionToSheet(accessToken, activeSheet.id, newTransaction).catch((e) =>
          console.warn('Background append to sheet failed, will sync next time', e)
        );
      }
    }

    updateTransactions(updatedList);
  };

  // 複製記帳記錄
  const handleDuplicateTransaction = (transaction: Transaction) => {
    setEditingTransaction({
      ...transaction,
      id: '', // 清除 ID，視為新增
      createdAt: new Date().toISOString(),
      date: new Date().toISOString().split('T')[0], // 預設今天
    });
    setIsTransactionModalOpen(true);
  };

  // 請求刪除記錄 (跳出防呆確認視窗)
  const handleDeleteRequest = (transaction: Transaction) => {
    setConfirmDialog({
      isOpen: true,
      title: '確定要刪除這筆記帳紀錄嗎？',
      message: `您即將刪除「${transaction.date} ${transaction.categoryName} NT$ ${transaction.amount.toLocaleString()}」(${transaction.note || '無備註'})。\n\n此操作無法復原。`,
      confirmText: '確定刪除',
      isDestructive: true,
      onConfirm: async () => {
        const remaining = transactions.filter((t) => t.id !== transaction.id);
        updateTransactions(remaining);
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));

        // 若已綁定 Google Sheet，背景批次更新試算表
        if (activeSheet && accessToken) {
          batchSyncTransactionsToSheet(accessToken, activeSheet.id, remaining).catch(console.error);
        }
      },
    });
  };

  // 批量刪除多筆記帳記錄
  const handleBatchDelete = (transactionIds: string[]) => {
    if (transactionIds.length === 0) return;
    setConfirmDialog({
      isOpen: true,
      title: `確定要批量刪除選取的 ${transactionIds.length} 筆明細嗎？`,
      message: `您即將永久移除這 ${transactionIds.length} 筆記帳明細。此操作無法復原。`,
      confirmText: `確定刪除 (${transactionIds.length})`,
      isDestructive: true,
      onConfirm: async () => {
        const idSet = new Set(transactionIds);
        const remaining = transactions.filter((t) => !idSet.has(t.id));
        updateTransactions(remaining);
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));

        if (activeSheet && accessToken) {
          batchSyncTransactionsToSheet(accessToken, activeSheet.id, remaining).catch(console.error);
        }
      },
    });
  };

  // CSV 匯入處理
  const handleCsvImport = (imported: Transaction[], mode: 'append' | 'replace') => {
    let updated: Transaction[];
    if (mode === 'replace') {
      updated = imported;
    } else {
      updated = [...imported, ...transactions];
    }
    updateTransactions(updated);

    if (activeSheet && accessToken) {
      batchSyncTransactionsToSheet(accessToken, activeSheet.id, updated).catch(console.error);
    }
  };

  // 選擇並綁定 Google 試算表
  const handleSelectSheet = (sheet: GoogleSheetFile) => {
    setActiveSheet(sheet);
    setActiveSheetId(sheet);
    setSyncStatus({
      state: 'synced',
      lastSyncTime: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }),
      pendingCount: 0,
    });

    if (user) {
      syncFinancialsToCloud(user.uid, {
        transactions,
        accounts,
        activeSheet: sheet,
        budgets: { [currentMonth]: budget },
      });
    }
  };

  // 解除綁定 Google 試算表 (跳出確認視窗)
  const handleDisconnectSheet = () => {
    setConfirmDialog({
      isOpen: true,
      title: '解除 Google 試算表連線？',
      message: '解除連線後，新的記帳紀錄將僅儲存在本機與雲端帳號中，不會再自動同步至 Google 雲端試算表。',
      confirmText: '解除連線',
      isDestructive: false,
      onConfirm: () => {
        setActiveSheet(null);
        setActiveSheetId(null);
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));

        if (user) {
          syncFinancialsToCloud(user.uid, {
            transactions,
            accounts,
            activeSheet: null,
            budgets: { [currentMonth]: budget },
          });
        }
      },
    });
  };

  // 從 Google Sheet 重新拉取資料 (Pull)
  const handlePullFromSheet = async () => {
    if (!activeSheet || !accessToken) return;

    setConfirmDialog({
      isOpen: true,
      title: '從 Google 試算表拉取覆蓋？',
      message: `即將從雲端「${activeSheet.name}」讀取所有資料並同步至本機與所有裝置。若有尚未上傳的異動將會以試算表為主。確定要繼續嗎？`,
      confirmText: '確認同步拉取',
      isDestructive: false,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        setSyncStatus((prev) => ({ ...prev, state: 'syncing' }));
        try {
          const sheetRecords = await readTransactionsFromSheet(accessToken, activeSheet.id);
          if (sheetRecords.length > 0) {
            updateTransactions(sheetRecords);
          }
          setSyncStatus({
            state: 'synced',
            lastSyncTime: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }),
            pendingCount: 0,
          });
        } catch (err: any) {
          setSyncStatus({
            state: 'error',
            lastSyncTime: null,
            errorMessage: err.message,
            pendingCount: 0,
          });
          alert(`讀取 Google 試算表失敗: ${err.message}`);
        }
      },
    });
  };

  // 推送所有本機資料覆寫至 Google Sheet (Push)
  const handlePushToSheet = async () => {
    if (!activeSheet || !accessToken) return;

    setConfirmDialog({
      isOpen: true,
      title: '上傳覆蓋至 Google 試算表？',
      message: `即將將共 ${transactions.length} 筆記帳明細完整寫入雲端「${activeSheet.name}」。確定要執行此操作嗎？`,
      confirmText: '確認上傳寫入',
      isDestructive: false,
      onConfirm: async () => {
        setConfirmDialog((prev) => ({ ...prev, isOpen: false }));
        setSyncStatus((prev) => ({ ...prev, state: 'syncing' }));
        try {
          await batchSyncTransactionsToSheet(accessToken, activeSheet.id, transactions);
          setSyncStatus({
            state: 'synced',
            lastSyncTime: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }),
            pendingCount: 0,
          });
          alert('成功將所有記帳資料同步至 Google 試算表！');
        } catch (err: any) {
          setSyncStatus({
            state: 'error',
            lastSyncTime: null,
            errorMessage: err.message,
            pendingCount: 0,
          });
          alert(`上傳試算表失敗: ${err.message}`);
        }
      },
    });
  };

  // 全域鍵盤快捷鍵 (Desktop Web Experience)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInput =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          (activeEl as HTMLElement).isContentEditable);

      if (e.key === 'Escape') {
        setIsTransactionModalOpen(false);
        setIsBudgetModalOpen(false);
        setIsSyncModalOpen(false);
        setIsShortcutsModalOpen(false);
        setIsImportModalOpen(false);
        setIsShareRoomModalOpen(false);
        return;
      }

      if (isInput) return;

      if (e.key === 'n' || e.key === 'N' || e.key === '+') {
        e.preventDefault();
        setEditingTransaction(null);
        setIsTransactionModalOpen(true);
      } else if (e.key === '/') {
        e.preventDefault();
        const searchInput = document.getElementById('transaction-search-input');
        if (searchInput) {
          searchInput.focus();
        }
      } else if (e.key === '1') {
        setActiveTab('transactions');
      } else if (e.key === '2') {
        setActiveTab('analytics');
      } else if (e.key === '3') {
        setActiveTab('accounts');
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setIsSyncModalOpen(true);
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        setIsBudgetModalOpen(true);
      } else if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        setIsImportModalOpen(true);
      } else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        exportTransactionsToCsv(transactions, `記帳明細_${currentMonth}`);
      } else if (e.key === '?') {
        e.preventDefault();
        setIsShortcutsModalOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [transactions, currentMonth]);

  const handleCopyCollaborationUrl = () => {
    if (!currentRoomId) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(currentRoomId)}`;
    navigator.clipboard.writeText(url);
    setCopiedBannerUrl(true);
    setTimeout(() => setCopiedBannerUrl(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-100/60 text-slate-900 flex flex-col font-sans selection:bg-emerald-100 selection:text-emerald-900 pb-[env(safe-area-inset-bottom,0px)]">
      {/* Top Navbar */}
      <Navbar
        currentMonth={currentMonth}
        onMonthChange={setCurrentMonth}
        user={user}
        isLoggingIn={isLoggingIn}
        onLogin={handleLogin}
        onLogout={handleLogout}
        activeSheet={activeSheet}
        syncStatus={syncStatus}
        onOpenSyncModal={() => setIsSyncModalOpen(true)}
        onOpenNewTransaction={() => {
          setEditingTransaction(null);
          setIsTransactionModalOpen(true);
        }}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenShortcutsModal={() => setIsShortcutsModalOpen(true)}
        onOpenImportModal={() => setIsImportModalOpen(true)}
        currentRoomId={currentRoomId}
        currentRoomName={currentRoomName}
        onOpenShareRoomModal={() => setIsShareRoomModalOpen(true)}
      />

      {/* Collaboration Mode Active Banner */}
      {currentRoomId && (
        <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-800 text-white px-3 sm:px-6 py-2 shadow-xs">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="flex items-center space-x-2 min-w-0">
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className={`absolute inline-flex h-full w-full rounded-full bg-emerald-400 ${isSyncingLive ? 'animate-ping opacity-100' : 'opacity-75'}`}></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-300"></span>
              </span>
              <span className="font-bold shrink-0">多人即時共編：</span>
              <span className="font-semibold text-emerald-100 truncate">
                {currentRoomName || currentRoomId}
              </span>
              <span className="text-[11px] bg-white/15 px-2 py-0.5 rounded-full font-mono text-emerald-100 hidden md:inline">
                房號: {currentRoomId}
              </span>
              <span className="text-[11px] bg-emerald-900/60 text-emerald-200 px-2 py-0.5 rounded-md font-medium">
                {transactions.length} 筆明細 · 即時連線
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleCreateTestTransaction}
                className="px-2 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-bold transition-colors flex items-center gap-1 text-xs shadow-2xs shrink-0"
                title="立即寫入一筆測試明細，驗證另一台設備是否收到"
              >
                <span>🧪 寫入測試明細</span>
              </button>
              <button
                onClick={handleForceRefreshSharedRoom}
                disabled={isSyncingLive}
                className="px-2 py-1 bg-white/15 hover:bg-white/25 text-white rounded-lg font-medium transition-colors flex items-center gap-1 text-xs"
                title="強制從雲端重新整理最新資料"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingLive ? 'animate-spin text-emerald-300' : ''}`} />
                <span className="hidden sm:inline">重新整理同步</span>
              </button>
              <button
                onClick={handleCopyCollaborationUrl}
                className="px-2.5 py-1 bg-white/20 hover:bg-white/30 text-white rounded-lg font-medium transition-colors flex items-center gap-1 text-xs"
                title="複製共編網址傳給他人"
              >
                {copiedBannerUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-300" /> 已複製網址
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> 複製共編網址
                  </>
                )}
              </button>
              <button
                onClick={() => setIsShareRoomModalOpen(true)}
                className="px-2.5 py-1 bg-white text-emerald-800 hover:bg-emerald-50 rounded-lg font-bold transition-colors text-xs shadow-2xs"
              >
                管理共編
              </button>
              <button
                onClick={handleSwitchToPersonal}
                className="px-2 py-1 text-emerald-200 hover:text-white hover:underline transition-colors text-xs"
                title="回到個人私密帳本"
              >
                離開共編
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cloud Sync Error Alert Banner */}
      {cloudSyncInfo.lastError && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2 text-rose-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-bold">⚠️ 雲端資料庫連線警示：</span>
            <span>{cloudSyncInfo.lastError}</span>
          </div>
          <button
            onClick={() => handleForceRefreshSharedRoom()}
            className="px-2 py-0.5 bg-rose-600 text-white rounded font-medium hover:bg-rose-700 transition-colors"
          >
            重試連線
          </button>
        </div>
      )}

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 pb-24 sm:pb-8">
        
        {/* Month Financial Overview Metric Cards */}
        <OverviewCards
          transactions={transactions}
          currentMonth={currentMonth}
          budget={budget}
          onOpenBudgetModal={() => setIsBudgetModalOpen(true)}
        />

        {/* Tab Views */}
        {activeTab === 'transactions' && (
          <TransactionList
            transactions={transactions}
            currentMonth={currentMonth}
            accounts={accounts}
            onEdit={(t) => {
              setEditingTransaction(t);
              setIsTransactionModalOpen(true);
            }}
            onDeleteRequest={handleDeleteRequest}
            onBatchDelete={handleBatchDelete}
            onDuplicate={handleDuplicateTransaction}
            onOpenSyncModal={() => setIsSyncModalOpen(true)}
            onOpenImportModal={() => setIsImportModalOpen(true)}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            transactions={transactions}
            currentMonth={currentMonth}
            budget={budget}
            onOpenBudgetModal={() => setIsBudgetModalOpen(true)}
          />
        )}

        {activeTab === 'accounts' && (
          <AccountsView
            accounts={accounts}
            transactions={transactions}
            onUpdateAccounts={updateAccounts}
            onOpenNewTransfer={() => {
              setEditingTransaction(null);
              setIsTransactionModalOpen(true);
            }}
            onResetAllData={handleResetAllData}
          />
        )}

      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <MobileBottomNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenNewTransaction={() => {
          setEditingTransaction(null);
          setIsTransactionModalOpen(true);
        }}
        onOpenSyncModal={() => setIsSyncModalOpen(true)}
        syncStatus={syncStatus}
        hasActiveSheet={Boolean(activeSheet)}
      />

      {/* Transaction Entry/Edit Modal */}
      <TransactionFormModal
        isOpen={isTransactionModalOpen}
        onClose={() => {
          setIsTransactionModalOpen(false);
          setEditingTransaction(null);
        }}
        onSave={handleSaveTransaction}
        editTransaction={editingTransaction}
        accounts={accounts}
      />

      {/* Monthly Budget Setup Modal */}
      <BudgetModal
        isOpen={isBudgetModalOpen}
        onClose={() => setIsBudgetModalOpen(false)}
        budget={budget}
        onSaveBudget={updateBudget}
      />

      {/* Google Drive & Sheets Sync Management Modal */}
      <GoogleSheetSyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
        accessToken={accessToken}
        activeSheet={activeSheet}
        syncStatus={syncStatus}
        onSelectSheet={handleSelectSheet}
        onDisconnectSheet={handleDisconnectSheet}
        onPullFromSheet={handlePullFromSheet}
        onPushToSheet={handlePushToSheet}
        onExportCsv={() => exportTransactionsToCsv(transactions, '記帳明細備份')}
        transactions={transactions}
        accounts={accounts}
        budget={budget}
        onRestoreBackup={(backup) => {
          updateTransactions(backup.transactions);
          if (backup.accounts) updateAccounts(backup.accounts);
          if (backup.budgets && backup.budgets[currentMonth]) {
            updateBudget(backup.budgets[currentMonth]);
          }
        }}
      />

      {/* Keyboard Shortcuts Guide Modal */}
      <KeyboardShortcutsModal
        isOpen={isShortcutsModalOpen}
        onClose={() => setIsShortcutsModalOpen(false)}
      />

      {/* CSV Import Modal */}
      <CsvImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={handleCsvImport}
        accounts={accounts}
      />

      {/* Floating Real-time Ping Notification Toast */}
      {pingToast.show && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 bg-emerald-600 text-white font-bold text-xs sm:text-sm rounded-2xl shadow-xl border border-emerald-400 flex items-center gap-2 animate-bounce">
          <Sparkles className="w-4 h-4 text-emerald-200" />
          <span>{pingToast.msg}</span>
        </div>
      )}

      {/* Multi-user Shared Room Modal */}
      <ShareRoomModal
        isOpen={isShareRoomModalOpen}
        onClose={() => setIsShareRoomModalOpen(false)}
        currentRoomId={currentRoomId}
        currentRoomName={currentRoomName}
        transactionCount={transactions.length}
        lastLiveSyncTime={lastLiveSyncTime}
        onSwitchToRoom={handleSwitchToRoom}
        onSwitchToPersonal={handleSwitchToPersonal}
      />

      {/* Action Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmText={confirmDialog.confirmText}
        isDestructive={confirmDialog.isDestructive}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* Desktop Footer (Hidden on mobile) */}
      <footer className="hidden sm:flex border-t border-slate-200/80 bg-white/70 backdrop-blur-xs py-4 px-4 text-center text-xs text-slate-500 flex-col sm:flex-row items-center justify-between max-w-7xl mx-auto w-full gap-2">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-700">記帳</span>
          <span>·</span>
          <span>
            {currentRoomId ? `多人共編中 (${currentRoomName || currentRoomId})` : '雲端多裝置即時同步'}
          </span>
        </div>
        <div className="flex items-center gap-4 text-slate-400">
          <button
            onClick={() => setIsShareRoomModalOpen(true)}
            className="hover:text-emerald-700 font-medium underline"
          >
            👥 多人網址共編
          </button>
          <button
            onClick={() => setIsShortcutsModalOpen(true)}
            className="hover:text-slate-700 underline"
          >
            快捷鍵指南 (?)
          </button>
          <button
            onClick={() => setIsImportModalOpen(true)}
            className="hover:text-slate-700 underline"
          >
            匯入 CSV (I)
          </button>
          <button
            onClick={() => exportTransactionsToCsv(transactions, `記帳明細_${currentMonth}`)}
            className="hover:text-slate-700 underline"
          >
            匯出 CSV (E)
          </button>
        </div>
      </footer>
    </div>
  );
}
