import { computed, effect } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import { Account, Transaction } from '../models/account.model';
import { TransferReceipt } from '../models/transfer.model';
import { ACCOUNTS } from '../services/accounts.service';
import { loadJson, saveJson } from '../shared/storage';

const money = (n: number) => Math.round(n * 100) / 100;

interface AccountState {
  accounts: Account[];
  newTransactions: Transaction[];
}

export const AccountStore = signalStore(
  { providedIn: 'root' },

  // 1. The data. A function, so it is read when the store is created, not when the file loads.
  withState<AccountState>(() => ({
    accounts: loadJson(
      'bank.accounts',
      ACCOUNTS.map((a) => ({ ...a })),
    ),
    newTransactions: loadJson('bank.transactions', [] as Transaction[]),
  })),

  // 2. Values worked out from the data
  withComputed(({ accounts }) => ({
    /** Accounts you can send money from. */
    transferable: computed(() =>
      accounts().filter((a) =>
        ['current', 'savings', 'foreign'].includes(a.type),
      ),
    ),
  })),

  // 3. The only code allowed to change the data
  withMethods((store) => {
    const adjustAvailable = (accountId: string, delta: number) =>
      patchState(store, (s) => ({
        accounts: s.accounts.map((a) =>
          a.id === accountId
            ? { ...a, availableBalance: money(a.availableBalance + delta) }
            : a,
        ),
      }));

    return {
      placeHold(accountId: string, amount: number): void {
        adjustAvailable(accountId, -amount);
      },

      releaseHold(accountId: string, amount: number): void {
        adjustAvailable(accountId, amount);
      },

      /** One patch changes both the balance and the transaction list together. */
      applyTransfer({
        request,
        reference,
        completedAt,
      }: TransferReceipt): void {
        patchState(store, (s) => ({
          accounts: s.accounts.map((a) =>
            a.id === request.fromAccountId
              ? { ...a, balance: money(a.balance - request.amount) }
              : a,
          ),
          newTransactions: [
            {
              id: reference,
              accountId: request.fromAccountId,
              date: completedAt,
              description: `Transfer to •••• ${request.recipientAccount.slice(-4)}`,
              category: 'Transfers',
              amount: -request.amount,
              status: 'posted' as const,
            },
            ...s.newTransactions,
          ],
        }));
      },
    };
  }),

  // 4. Runs when the store is first used
  withHooks({
    onInit(store) {
      effect(() => saveJson('bank.accounts', store.accounts()));
      effect(() => saveJson('bank.transactions', store.newTransactions()));
    },
  }),
);
