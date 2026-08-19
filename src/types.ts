export type TransactionType = 'expense' | 'income' | 'transfer';

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
}

export interface Account {
  id: string;
  name: string;
  type: 'cash' | 'credit' | 'bank' | 'e-wallet';
  initialBalance: number;
  icon: string;
  color: string;
}

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  type: TransactionType;
  categoryId: string;
  categoryName: string;
  amount: number;
  accountId: string;
  accountName: string;
  toAccountId?: string; // for transfer
  toAccountName?: string;
  note: string;
  tags: string[];
  createdAt: string; // ISO string
  syncedToSheet?: boolean;
}

export interface Budget {
  month: string; // YYYY-MM
  totalBudget: number;
  categoryBudgets: Record<string, number>; // categoryId -> budget amount
}

export interface GoogleSheetFile {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface SyncStatus {
  state: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncTime: string | null;
  errorMessage?: string;
  pendingCount: number;
}
