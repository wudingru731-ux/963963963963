import {
  getFirestore,
  initializeFirestore,
  doc,
  setDoc,
  getDoc,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import { initializeApp, getApps, getApp } from 'firebase/app';
import firebaseConfig from '../../firebase-applet-config.json';
import { Transaction, Account, Budget, GoogleSheetFile } from '../types';

// Initialize Firebase & Firestore with long-polling auto-detection for maximum mobile network compatibility
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const db = (() => {
  try {
    return initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
    });
  } catch {
    return getFirestore(app);
  }
})();

export interface UserFinancialData {
  transactions: Transaction[];
  accounts: Account[];
  budgets?: Record<string, Budget>;
  activeSheet?: GoogleSheetFile | null;
  roomName?: string;
  updatedAt?: string;
  lastUpdatedTimestamp?: number;
  lastPing?: number;
  lastPingFrom?: string;
}

// 移除所有 undefined 值以符合 Firestore 要求
function sanitizeForFirestore<T>(data: T): T {
  return JSON.parse(
    JSON.stringify(data, (_, value) => {
      if (value === undefined) return null;
      return value;
    })
  );
}

// 全域同步狀態與錯誤監聽器
type SyncStatusListener = (status: {
  connected: boolean;
  lastError: string | null;
  lastSyncTime: string | null;
  serverDocExists: boolean;
}) => void;

let currentSyncStatus = {
  connected: true,
  lastError: null as string | null,
  lastSyncTime: null as string | null,
  serverDocExists: false,
};

const syncListeners: Set<SyncStatusListener> = new Set();

export const subscribeSyncStatus = (listener: SyncStatusListener) => {
  syncListeners.add(listener);
  listener(currentSyncStatus);
  return () => syncListeners.delete(listener);
};

function updateSyncStatus(patch: Partial<typeof currentSyncStatus>) {
  currentSyncStatus = { ...currentSyncStatus, ...patch };
  syncListeners.forEach((l) => l(currentSyncStatus));
}

// 傳送即時連線測試信號 (Ping)
export const sendRoomPing = async (roomId: string, senderName: string = '未知設備') => {
  const cleanRoomId = roomId.trim() || 'main';
  try {
    // 1. 發送至後端 Express 伺服器進行即時 SSE 廣播
    try {
      await fetch(`/api/room/${encodeURIComponent(cleanRoomId)}/ping`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senderName }),
      });
    } catch (apiErr) {
      console.warn('Server ping API failed, falling back to Firestore:', apiErr);
    }

    // 2. 備援寫入 Firestore
    const roomDocRef = doc(db, 'shared_ledgers', cleanRoomId);
    await setDoc(
      roomDocRef,
      {
        lastPing: Date.now(),
        lastPingFrom: senderName,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    updateSyncStatus({ connected: true, lastError: null, lastSyncTime: new Date().toLocaleTimeString('zh-TW') });
    return true;
  } catch (err: any) {
    console.error('Failed to send room ping:', err);
    updateSyncStatus({ connected: false, lastError: err?.message || '傳送信號失敗' });
    return false;
  }
};

// 監聽共享帳本 / 網址共編房間變更 (透過後端 Server-Sent Events + 高頻輪詢 + Firestore 雙重保障)
export const subscribeSharedRoomFinancials = (
  roomId: string,
  onData: (data: UserFinancialData | null) => void,
  onError?: (err: Error) => void
): Unsubscribe => {
  const cleanRoomId = roomId.trim() || 'main';
  let isClosed = false;

  // 1. 立即從伺服器 REST API 抓取最新資料
  fetchSharedRoomFinancials(cleanRoomId).then((initialData) => {
    if (!isClosed && initialData) {
      onData(initialData);
    }
  });

  // 2. 建立後端 Server-Sent Events (SSE) 串流連線 (手機與電腦皆原生支援、零延遲推播)
  let eventSource: EventSource | null = null;
  try {
    eventSource = new EventSource(`/api/room/${encodeURIComponent(cleanRoomId)}/events`);

    eventSource.addEventListener('init', (e: MessageEvent) => {
      try {
        const payload = JSON.parse(e.data);
        if (payload.data) {
          onData(payload.data);
        }
        updateSyncStatus({
          connected: true,
          lastError: null,
          serverDocExists: !!payload.data,
          lastSyncTime: new Date().toLocaleTimeString('zh-TW'),
        });
      } catch (err) {
        console.warn('Failed to parse SSE init:', err);
      }
    });

    eventSource.addEventListener('sync', (e: MessageEvent) => {
      try {
        const payload = JSON.parse(e.data);
        if (payload) {
          onData(payload);
        }
        updateSyncStatus({
          connected: true,
          lastError: null,
          serverDocExists: true,
          lastSyncTime: new Date().toLocaleTimeString('zh-TW'),
        });
      } catch (err) {
        console.warn('Failed to parse SSE sync:', err);
      }
    });

    eventSource.addEventListener('ping', (e: MessageEvent) => {
      try {
        const payload = JSON.parse(e.data);
        if (payload && payload.lastPing) {
          onData({
            transactions: [],
            accounts: [],
            lastPing: payload.lastPing,
            lastPingFrom: payload.lastPingFrom,
          });
        }
      } catch (err) {
        console.warn('Failed to parse SSE ping:', err);
      }
    });

    eventSource.onerror = () => {
      // 網路中斷時自動嘗試重連
      updateSyncStatus({ connected: false, lastError: '即時連線中斷，切換為背景智慧同步' });
    };
  } catch (sseErr) {
    console.warn('EventSource initialization error:', sseErr);
  }

  // 3. 背景自動備援輪詢 (每 2 秒檢查一次伺服器是否有更新，確保手機螢幕鎖定喚醒後瞬間同步)
  const pollInterval = setInterval(async () => {
    if (isClosed) return;
    try {
      const res = await fetch(`/api/room/${encodeURIComponent(cleanRoomId)}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          onData(json.data);
          updateSyncStatus({
            connected: true,
            lastError: null,
            serverDocExists: true,
            lastSyncTime: new Date().toLocaleTimeString('zh-TW'),
          });
        }
      }
    } catch {
      // 輪詢失敗不中斷
    }
  }, 2000);

  // 4. 同步監聽 Firestore 雲端資料庫作為次要通道
  let unsubscribeFirestore: Unsubscribe = () => {};
  try {
    const roomDocRef = doc(db, 'shared_ledgers', cleanRoomId);
    unsubscribeFirestore = onSnapshot(
      roomDocRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data() as UserFinancialData;
          onData(data);
        }
      },
      (error) => {
        console.warn(`Firestore sync note (${cleanRoomId}):`, error.message);
        if (onError) onError(error);
      }
    );
  } catch (fsErr) {
    console.warn('Firestore fallback onSnapshot error:', fsErr);
  }

  return () => {
    isClosed = true;
    clearInterval(pollInterval);
    if (eventSource) {
      eventSource.close();
    }
    unsubscribeFirestore();
  };
};

// 監聽個人雲端資料變更 (需登入)
export const subscribeUserFinancials = (
  uid: string,
  onData: (data: UserFinancialData | null) => void,
  onError?: (err: Error) => void
): Unsubscribe => {
  const userDocRef = doc(db, 'users', uid);

  return onSnapshot(
    userDocRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data() as UserFinancialData;
        onData(data);
      } else {
        onData(null);
      }
    },
    (error) => {
      console.warn('Firestore user real-time sync error:', error);
      if (onError) onError(error);
    }
  );
};

// 讀取單次共享房間資料 (優先讀取伺服器 REST API，備援讀取 Firestore)
export const fetchSharedRoomFinancials = async (
  roomId: string
): Promise<UserFinancialData | null> => {
  const cleanRoomId = roomId.trim() || 'main';

  // 1. 優先從本伺服器 REST API 抓取
  try {
    const res = await fetch(`/api/room/${encodeURIComponent(cleanRoomId)}`);
    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data) {
        return json.data as UserFinancialData;
      }
    }
  } catch (apiErr) {
    console.warn('Server GET room API error, trying Firestore:', apiErr);
  }

  // 2. 備援讀取 Firestore 雲端資料庫
  try {
    const roomDocRef = doc(db, 'shared_ledgers', cleanRoomId);
    const snapshot = await getDoc(roomDocRef);
    if (snapshot.exists()) {
      return snapshot.data() as UserFinancialData;
    }

    // Fallback: 檢查舊子路徑
    const subDocRef = doc(db, 'shared_ledgers', cleanRoomId, 'data', 'financials');
    const subSnapshot = await getDoc(subDocRef);
    if (subSnapshot.exists()) {
      return subSnapshot.data() as UserFinancialData;
    }

    return null;
  } catch (error) {
    console.error(`Failed to fetch room (${roomId}) financials from Firestore:`, error);
    return null;
  }
};

// 讀取單次個人雲端資料
export const fetchUserFinancials = async (
  uid: string
): Promise<UserFinancialData | null> => {
  try {
    const userDocRef = doc(db, 'users', uid);
    const snapshot = await getDoc(userDocRef);
    if (snapshot.exists()) {
      return snapshot.data() as UserFinancialData;
    }
    return null;
  } catch (error) {
    console.error('Failed to fetch user financials from Firestore:', error);
    return null;
  }
};

// 儲存資料至共享房間 (同時推播至後端 SSE 與備援寫入 Firestore 雲端)
export const syncFinancialsToSharedRoom = async (
  roomId: string,
  data: Partial<UserFinancialData>
) => {
  const cleanRoomId = roomId.trim() || 'main';
  const payload = {
    transactions: data.transactions || [],
    accounts: data.accounts || [],
    budgets: data.budgets || {},
    activeSheet: data.activeSheet ?? null,
    roomName: data.roomName || cleanRoomId,
    updatedAt: new Date().toISOString(),
    lastUpdatedTimestamp: Date.now(),
  };

  let serverSuccess = false;

  // 1. 即時推送至後端 Express 伺服器 (觸發所有手機與電腦 Server-Sent Events 零延遲推播)
  try {
    const res = await fetch(`/api/room/${encodeURIComponent(cleanRoomId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      serverSuccess = true;
    }
  } catch (apiErr) {
    console.warn('Server POST room API error, will rely on Firestore:', apiErr);
  }

  // 2. 備援寫入 Firestore 雲端資料庫
  try {
    const roomDocRef = doc(db, 'shared_ledgers', cleanRoomId);
    const sanitized = sanitizeForFirestore(payload);
    await setDoc(roomDocRef, sanitized, { merge: true });
    updateSyncStatus({
      connected: true,
      lastError: null,
      lastSyncTime: new Date().toLocaleTimeString('zh-TW'),
      serverDocExists: true,
    });
    return true;
  } catch (error: any) {
    console.error(`Failed to sync financials to Firestore (${cleanRoomId}):`, error);
    if (serverSuccess) {
      updateSyncStatus({
        connected: true,
        lastError: null,
        lastSyncTime: new Date().toLocaleTimeString('zh-TW'),
        serverDocExists: true,
      });
      return true;
    }
    updateSyncStatus({ connected: false, lastError: error?.message || '雲端寫入失敗' });
    return false;
  }
};

// 儲存資料至個人雲端 (需登入)
export const syncFinancialsToCloud = async (
  uid: string,
  data: Partial<UserFinancialData>
) => {
  if (!uid) return;
  try {
    const userDocRef = doc(db, 'users', uid);
    const sanitized = sanitizeForFirestore({
      transactions: data.transactions || [],
      accounts: data.accounts || [],
      budgets: data.budgets || {},
      activeSheet: data.activeSheet ?? null,
      updatedAt: new Date().toISOString(),
      lastUpdatedTimestamp: Date.now(),
    });
    await setDoc(userDocRef, sanitized, { merge: true });
    return true;
  } catch (error) {
    console.error('Failed to sync financials to Firestore cloud:', error);
    return false;
  }
};



