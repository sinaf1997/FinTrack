export type TransactionType = 'income' | 'expense';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  currency: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  isDefault: boolean;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  categoryId: string | null;
  categoryName: string | null;
  source: string | null;
  description: string | null;
  paymentMethod: string | null;
  account: string | null;
  notes: string | null;
  occurredAt: string;
  createdAt: string | null;
}

export interface Budget {
  id: string;
  categoryId: string;
  categoryName: string;
  amount: number;
  spent: number;
  remaining: number;
  percent: number;
  status: 'ok' | 'warning' | 'exceeded';
}

export interface SavingsContribution {
  id: string;
  amount: number;
  contributedAt: string;
  storageMethod: 'cash' | 'bank' | 'person' | 'other';
  bankName: string | null;
  personName: string | null;
  storageDescription: string | null;
  note: string | null;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  targetDate: string | null;
  saved: number;
  remaining: number;
  percent: number;
  completed: boolean;
  daysLeft: number | null;
  createdAt: string;
}
