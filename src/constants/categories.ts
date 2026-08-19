import { Category, Account } from '../types';

export const DEFAULT_CATEGORIES: Category[] = [
  // 支出類別 (Expense)
  { id: 'food', name: '餐飲美食', type: 'expense', icon: 'Utensils', color: '#F97316' },
  { id: 'transport', name: '交通出行', type: 'expense', icon: 'Car', color: '#3B82F6' },
  { id: 'shopping', name: '購物治裝', type: 'expense', icon: 'ShoppingBag', color: '#EC4899' },
  { id: 'housing', name: '居家生活', type: 'expense', icon: 'Home', color: '#8B5CF6' },
  { id: 'bills', name: '水電瓦斯', type: 'expense', icon: 'Zap', color: '#EAB308' },
  { id: 'entertainment', name: '休閒娛樂', type: 'expense', icon: 'Gamepad2', color: '#10B981' },
  { id: 'medical', name: '醫療保健', type: 'expense', icon: 'HeartPulse', color: '#EF4444' },
  { id: 'education', name: '學習進修', type: 'expense', icon: 'GraduationCap', color: '#06B6D4' },
  { id: 'digital', name: '數位訂閱', type: 'expense', icon: 'Smartphone', color: '#6366F1' },
  { id: 'social', name: '社交人情', type: 'expense', icon: 'Users', color: '#F43F5E' },
  { id: 'pet', name: '寵物日常', type: 'expense', icon: 'PawPrint', color: '#D97706' },
  { id: 'investment_out', name: '投資投入', type: 'expense', icon: 'TrendingUp', color: '#14B8A6' },
  { id: 'other_exp', name: '其他支出', type: 'expense', icon: 'MoreHorizontal', color: '#64748B' },

  // 收入類別 (Income)
  { id: 'salary', name: '薪資收入', type: 'income', icon: 'Briefcase', color: '#10B981' },
  { id: 'bonus', name: '獎金紅利', type: 'income', icon: 'Gift', color: '#059669' },
  { id: 'investment_in', name: '投資回報', type: 'income', icon: 'TrendingUp', color: '#0D9488' },
  { id: 'part_time', name: '副業外快', type: 'income', icon: 'Laptop', color: '#3B82F6' },
  { id: 'allowance', name: '生活津貼', type: 'income', icon: 'Coins', color: '#F59E0B' },
  { id: 'other_inc', name: '其他收入', type: 'income', icon: 'PlusCircle', color: '#6366F1' },

  // 轉帳類別 (Transfer)
  { id: 'transfer', name: '帳戶互轉', type: 'transfer', icon: 'ArrowLeftRight', color: '#0284C7' },
];

export const DEFAULT_ACCOUNTS: Account[] = [
  { id: 'cash', name: '現金', type: 'cash', initialBalance: 0, icon: 'Banknote', color: '#10B981' },
  { id: 'bank_main', name: '主力銀行帳戶', type: 'bank', initialBalance: 0, icon: 'Landmark', color: '#3B82F6' },
  { id: 'credit_card', name: '信用卡', type: 'credit', initialBalance: 0, icon: 'CreditCard', color: '#8B5CF6' },
  { id: 'line_pay', name: 'LINE Pay / 電子支付', type: 'e-wallet', initialBalance: 0, icon: 'Smartphone', color: '#06B6D4' },
  { id: 'easy_card', name: '悠遊卡 / 交通卡', type: 'e-wallet', initialBalance: 0, icon: 'CreditCard', color: '#F97316' },
];

export const POPULAR_TAGS = ['日常', '工作', '家庭', '旅行', '聚餐', '網購', '必需品', '享樂', '特別開銷'];

export const QUICK_AMOUNTS = [50, 100, 200, 500, 1000, 2000];
