export type AccountType = 'current' | 'savings' | 'fixed' | 'loan' | 'foreign';
export type Currency = 'KES' | 'USD';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  number: string;
  currency: Currency;
  balance: number;
  availableBalance: number;
}

export interface Transaction {
  id: string;
  accountId: string;
  /** ISO 8601 timestamp */
  date: string;
  description: string;
  category: string;
  /** Signed: positive = money in, negative = money out */
  amount: number;
  status: 'posted' | 'pending';
}

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  current: 'Current account',
  savings: 'Savings account',
  fixed: 'Fixed deposit',
  loan: 'Loan',
  foreign: 'Foreign currency',
};
