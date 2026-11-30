import { Injectable, effect, signal } from '@angular/core';
import { Observable, delay, of } from 'rxjs';
import { Account, AccountType, Transaction } from '../models/account.model';
import { TransferReceipt } from '../models/transfer.model';
import { loadJson, saveJson } from '../shared/storage';
interface Template {
  description: string;
  category: string;
  min: number;
  max: number;
  credit: boolean;
}

const ACCOUNTS: Account[] = [
  {
    id: 'acc-001',
    name: 'Everyday Current',
    type: 'current',
    number: '0100482194',
    currency: 'KES',
    balance: 184250.75,
    availableBalance: 174250.75,
  },
  {
    id: 'acc-002',
    name: 'Emergency Savings',
    type: 'savings',
    number: '0200917731',
    currency: 'KES',
    balance: 420000,
    availableBalance: 420000,
  },
  {
    id: 'acc-003',
    name: 'Fixed Deposit 12M',
    type: 'fixed',
    number: '0300228840',
    currency: 'KES',
    balance: 1500000,
    availableBalance: 0,
  },
  {
    id: 'acc-004',
    name: 'Personal Loan',
    type: 'loan',
    number: '0400553021',
    currency: 'KES',
    balance: -640000,
    availableBalance: 0,
  },
  {
    id: 'acc-005',
    name: 'USD Account',
    type: 'foreign',
    number: '0500771265',
    currency: 'USD',
    balance: 3820.4,
    availableBalance: 3820.4,
  },
];

const POOLS: Record<AccountType, Template[]> = {
  current: [
    {
      description: 'Naivas Supermarket',
      category: 'Groceries',
      min: 800,
      max: 6500,
      credit: false,
    },
    {
      description: 'KPLC Prepaid Tokens',
      category: 'Utilities',
      min: 500,
      max: 3000,
      credit: false,
    },
    {
      description: 'Safaricom Airtime',
      category: 'Telecom',
      min: 50,
      max: 1000,
      credit: false,
    },
    {
      description: 'Uber Trip',
      category: 'Transport',
      min: 300,
      max: 1800,
      credit: false,
    },
    {
      description: 'Java House',
      category: 'Dining',
      min: 600,
      max: 2800,
      credit: false,
    },
    {
      description: 'Paybill Transfer',
      category: 'Transfers',
      min: 1000,
      max: 15000,
      credit: false,
    },
    {
      description: 'Incoming Transfer',
      category: 'Transfers',
      min: 2000,
      max: 20000,
      credit: true,
    },
  ],
  savings: [
    {
      description: 'Transfer from Current',
      category: 'Transfers',
      min: 5000,
      max: 30000,
      credit: true,
    },
    {
      description: 'Interest Credit',
      category: 'Interest',
      min: 200,
      max: 900,
      credit: true,
    },
    {
      description: 'Withdrawal',
      category: 'Transfers',
      min: 3000,
      max: 15000,
      credit: false,
    },
  ],
  fixed: [
    {
      description: 'Interest Credit',
      category: 'Interest',
      min: 1500,
      max: 4000,
      credit: true,
    },
  ],
  loan: [
    {
      description: 'Loan Repayment',
      category: 'Repayment',
      min: 8000,
      max: 12000,
      credit: true,
    },
  ],
  foreign: [
    {
      description: 'Wire Receipt',
      category: 'Income',
      min: 200,
      max: 1500,
      credit: true,
    },
    {
      description: 'International Card Purchase',
      category: 'Shopping',
      min: 10,
      max: 150,
      credit: false,
    },
  ],
};

/** Chance that a given day has activity, per account type. */
const ACTIVITY: Record<AccountType, number> = {
  current: 0.6,
  savings: 0.2,
  fixed: 0.05,
  loan: 0.04,
  foreign: 0.2,
};

/** Small seeded random generator so the mock data is the same on every reload. */
function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
@Injectable({ providedIn: 'root' })
export class AccountService {
  /** Live copy of the accounts. Copying means the ACCOUNTS constant is never changed. */
  private readonly accountsState = signal<Account[]>(
    loadJson('bank.accounts', ACCOUNTS.map((a) => ({ ...a }))),
  );

  /** Transactions created by transfers made in this session. */
  private readonly newTransactionsState = signal<Transaction[]>(
    loadJson('bank.transactions', []),
  );

  /** Read-only views: components can read them, but only this service can change them. */
  readonly accounts = this.accountsState.asReadonly();
  readonly newTransactions = this.newTransactionsState.asReadonly();

  constructor() {
    effect(() => saveJson('bank.accounts', this.accountsState()));
    effect(() => saveJson('bank.transactions', this.newTransactionsState()));
  }

  /** Still simulates a network call. It now returns the current state, not the original data. */
  getAccounts(): Observable<Account[]> {
    return of(this.accountsState()).pipe(delay(500));
  }

  getTransactions(accountId: string): Observable<Transaction[]> {
    const account = this.accountsState().find((a) => a.id === accountId);
    return of(account ? this.buildTransactions(account) : []).pipe(delay(400));
  }

  private buildTransactions(account: Account): Transaction[] {
    const rand = mulberry32(Number(account.number));
    const pool = POOLS[account.type];
    const out: Transaction[] = [];
    const today = new Date();

    for (let d = 0; d < 45; d++) {
      const day = new Date(today);
      day.setDate(today.getDate() - d);

      const stamp = () => {
        const t = new Date(day);
        t.setHours(8 + Math.floor(rand() * 10), Math.floor(rand() * 60), 0, 0);
        return t.toISOString();
      };
      const status = d < 2 ? 'pending' : 'posted';

      if (account.type === 'current' && day.getDate() === 25) {
        out.push({
          id: `${account.id}-salary-${d}`,
          accountId: account.id,
          date: stamp(),
          description: 'Salary - Acme Ltd',
          category: 'Income',
          amount: 145000,
          status,
        });
      }

      if (rand() < ACTIVITY[account.type]) {
        const template = pool[Math.floor(rand() * pool.length)];
        const raw = Math.round(
          template.min + rand() * (template.max - template.min),
        );
        out.push({
          id: `${account.id}-${d}`,
          accountId: account.id,
          date: stamp(),
          description: template.description,
          category: template.category,
          amount: template.credit ? raw : -raw,
          status,
        });
      }
    }

    return out.sort((a, b) => b.date.localeCompare(a.date));
  }

  /** Applies a previously held transfer and records the completed transaction. */
  applyTransfer(receipt: TransferReceipt): void {
    const { request, reference, completedAt } = receipt;

    this.accountsState.update((list) =>
      list.map((a) =>
        a.id === request.fromAccountId
          ? {
              ...a,
              balance: this.money(a.balance - request.amount),
            }
          : a,
      ),
    );

    this.newTransactionsState.update((list) => [
      {
        id: reference,
        accountId: request.fromAccountId,
        date: completedAt,
        description: `Transfer to •••• ${request.recipientAccount.slice(-4)}`,
        category: 'Transfers',
        amount: -request.amount,
        status: 'posted',
      },
      ...list,
    ]);
  }

  placeHold(accountId: string, amount: number): void {
    this.adjustAvailable(accountId, -amount);
  }

  releaseHold(accountId: string, amount: number): void {
    this.adjustAvailable(accountId, amount);
  }

  private adjustAvailable(accountId: string, delta: number): void {
    this.accountsState.update((list) =>
      list.map((a) =>
        a.id === accountId
          ? {
              ...a,
              availableBalance: this.money(a.availableBalance + delta),
            }
          : a,
      ),
    );
  }

  private money(amount: number): number {
    return Math.round(amount * 100) / 100;
  }
}