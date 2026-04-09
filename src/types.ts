export interface User {
  uid: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface Account {
  id: string;
  uid: string;
  name: string;
  type: 'checking' | 'savings' | 'credit' | 'cash' | 'investment';
  balance: number;
  currency: string;
  createdAt: string;
}

export interface Category {
  id: string;
  uid: string;
  name: string;
  type: 'income' | 'expense';
  color: string;
  icon: string;
  createdAt: string;
}

export interface Transaction {
  id: string;
  uid: string;
  date: string;
  amount: number;
  type: 'income' | 'expense' | 'transfer';
  categoryId: string;
  accountId: string;
  description: string;
  source: 'manual' | 'import' | 'recurring';
  linkedGoalId?: string;
  linkedObligationId?: string;
  aiSuggestedCategory?: string;
  createdAt: string;
}

export interface Goal {
  id: string;
  uid: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  monthlyContribution: number;
  autoTransfer: boolean;
  priority: number;
  status: 'active' | 'paused' | 'completed' | 'cancelled';
  aiProjectedDate?: string;
  createdAt: string;
}

export interface Obligation {
  id: string;
  uid: string;
  name: string;
  type: 'rent' | 'loan' | 'subscription' | 'debt' | 'other';
  amount: number;
  frequency: 'monthly' | 'weekly' | 'quarterly' | 'once';
  nextPaymentDate: string;
  totalDebt?: number;
  interestRate?: number;
  endDate?: string;
  accountId: string;
  status: 'active' | 'completed' | 'overdue';
  createdAt: string;
}

export interface Budget {
  id: string;
  uid: string;
  month: string; // YYYY-MM
  categoryId: string;
  limit: number;
  spent: number;
  createdAt: string;
}
