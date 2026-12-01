import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { filter, pipe, switchMap, tap } from 'rxjs';
import { Transaction } from '../models/account.model';
import { AccountService } from '../services/accounts.service';
import { AccountStore } from './account.store';

const DAY = 86_400_000;

interface AnalyticsState {
  accountId: string | null;
  days: number;
  loaded: { accountId: string | null; items: Transaction[] };
}

export const AnalyticsStore = signalStore(
  { providedIn: 'root' },

  withState<AnalyticsState>({
    accountId: null,
    days: 30,
    loaded: { accountId: null, items: [] },
  }),

  withComputed((store) => {
    const accountStore = inject(AccountStore);

    const account = computed(() =>
      accountStore.accounts().find((a) => a.id === store.accountId()),
    );
    const loading = computed(
      () => store.loaded().accountId !== store.accountId(),
    );

    const inPeriod = computed(() => {
      const id = store.accountId();
      const cutoff = Date.now() - store.days() * DAY;
      const loaded =
        store.loaded().accountId === id ? store.loaded().items : [];
      const added = accountStore
        .newTransactions()
        .filter((t) => t.accountId === id);
      return [...added, ...loaded].filter((t) => Date.parse(t.date) >= cutoff);
    });

    const summary = computed(() => {
      let moneyIn = 0;
      let moneyOut = 0;
      for (const t of inPeriod()) {
        if (t.amount > 0) moneyIn += t.amount;
        else moneyOut -= t.amount;
      }
      const net = moneyIn - moneyOut;
      return {
        moneyIn,
        moneyOut,
        net,
        avgDailySpend: moneyOut / store.days(),
        savingsRate: moneyIn > 0 ? net / moneyIn : null,
      };
    });

    const byCategory = computed(() => {
      const totals = new Map<string, number>();
      for (const t of inPeriod()) {
        if (t.amount < 0)
          totals.set(t.category, (totals.get(t.category) ?? 0) - t.amount);
      }
      const all = [...totals.values()].reduce((sum, v) => sum + v, 0);
      return [...totals.entries()]
        .map(([category, total]) => ({
          category,
          total,
          share: all ? total / all : 0,
        }))
        .sort((a, b) => b.total - a.total);
    });

    const weekly = computed(() => {
      const weeks = Math.ceil(store.days() / 7);
      const buckets = Array.from({ length: weeks }, () => ({ in: 0, out: 0 }));
      const now = Date.now();
      for (const t of inPeriod()) {
        const age = Math.max(
          0,
          Math.floor((now - Date.parse(t.date)) / (7 * DAY)),
        );
        const i = weeks - 1 - age;
        if (i < 0) continue;
        if (t.amount > 0) buckets[i].in += t.amount;
        else buckets[i].out -= t.amount;
      }
      return buckets.map((b, i) => ({
        label: i === weeks - 1 ? 'This week' : `${weeks - 1 - i}w ago`,
        ...b,
      }));
    });

    const topExpenses = computed(() =>
      inPeriod()
        .filter((t) => t.amount < 0)
        .sort((a, b) => a.amount - b.amount)
        .slice(0, 5),
    );

    return {
      account,
      loading,
      inPeriod,
      summary,
      byCategory,
      weekly,
      topExpenses,
    };
  }),

  withMethods((store) => {
    const accountService = inject(AccountService);
    const loadTransactions = rxMethod<string | null>(
      pipe(
        filter((id): id is string => id !== null),
        switchMap((id) =>
          accountService
            .getTransactions(id)
            .pipe(
              tap((items) =>
                patchState(store, { loaded: { accountId: id, items } }),
              ),
            ),
        ),
      ),
    );

    return {
      selectAccount(id: string): void {
        patchState(store, { accountId: id });
        loadTransactions(id);
      },
      setDays(days: number): void {
        patchState(store, { days });
      },
      loadTransactions,
    };
  }),

  withHooks({
    onInit(store) {
      patchState(store, {
        accountId: inject(AccountStore).accounts()[0]?.id ?? null,
      });
      store.loadTransactions(store.accountId);
    },
  }),
);