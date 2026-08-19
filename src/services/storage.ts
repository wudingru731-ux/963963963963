import { Transaction, Account, Budget } from '../types';
import { DEFAULT_ACCOUNTS } from '../constants/categories';

const TRANSACTIONS_KEY = 'jizhang_transactions_v1';
const ACCOUNTS_KEY = 'jizhang_accounts_v1';
const BUDGET_KEY = 'jizhang_budget_v1';
const ACTIVE_SHEET_KEY = 'jizhang_active_sheet_v1';
const FIRST_LOGIN_RESET_KEY = 'jizhang_has_logged_in_v1';

export const loadStoredTransactions = (): Transaction[] => {
  try {
    const raw = localStorage.getItem(TRANSACTIONS_KEY);
    if (!raw) {
      localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify([]));
      return [];
    }
    return JSON.parse(raw);
  } catch {
    return [];
  }
};

export const saveStoredTransactions = (transactions: Transaction[]) => {
  try {
    localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(transactions));
  } catch (err) {
    console.error('Failed to save transactions to localStorage', err);
  }
};

export const loadStoredAccounts = (): Account[] => {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) {
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(DEFAULT_ACCOUNTS));
      return DEFAULT_ACCOUNTS;
    }
    return JSON.parse(raw);
  } catch {
    return DEFAULT_ACCOUNTS;
  }
};

export const resetAllToZero = (): { transactions: Transaction[]; accounts: Account[] } => {
  const zeroAccounts = DEFAULT_ACCOUNTS.map((acc) => ({ ...acc, initialBalance: 0 }));
  localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify([]));
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(zeroAccounts));
  return { transactions: [], accounts: zeroAccounts };
};

export const checkAndPerformFirstLoginReset = (userEmail: string): boolean => {
  try {
    const key = `${FIRST_LOGIN_RESET_KEY}_${userEmail}`;
    const alreadyHandled = localStorage.getItem(key);
    if (!alreadyHandled) {
      localStorage.setItem(key, 'true');
      return true; // 表示是第一次登入此帳號，應執行歸零
    }
    return false;
  } catch {
    return false;
  }
};

export const saveStoredAccounts = (accounts: Account[]) => {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch (err) {
    console.error('Failed to save accounts to localStorage', err);
  }
};

export const loadStoredBudget = (monthStr: string): Budget => {
  try {
    const raw = localStorage.getItem(`${BUDGET_KEY}_${monthStr}`);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error(e);
  }
  return {
    month: monthStr,
    totalBudget: 25000,
    categoryBudgets: {
      food: 9000,
      transport: 2500,
      shopping: 4500,
      housing: 5000,
      entertainment: 4000,
    },
  };
};

export const saveStoredBudget = (budget: Budget) => {
  try {
    localStorage.setItem(`${BUDGET_KEY}_${budget.month}`, JSON.stringify(budget));
  } catch (err) {
    console.error('Failed to save budget', err);
  }
};

export const getActiveSheetId = (): { id: string; name: string; webViewLink?: string } | null => {
  try {
    const raw = localStorage.getItem(ACTIVE_SHEET_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const setActiveSheetId = (sheet: { id: string; name: string; webViewLink?: string } | null) => {
  if (sheet) {
    localStorage.setItem(ACTIVE_SHEET_KEY, JSON.stringify(sheet));
  } else {
    localStorage.removeItem(ACTIVE_SHEET_KEY);
  }
};
