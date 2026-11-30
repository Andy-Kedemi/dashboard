import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, Input, signal } from '@angular/core';
import { Currency, Transaction } from '../../models/account.model';

@Component({
  selector: 'app-transaction-table',
  standalone: true,
  imports: [CurrencyPipe, DatePipe],
  template: `
    <section class="transactions" [class.loading]="loading">
      <header class="head">
        <h2>Transactions</h2>
        <div class="controls">
          <input
            type="search"
            aria-label="Search transactions"
            placeholder="Search"
            [value]="search()"
            (input)="setSearch($event)"
          />
          <select
            aria-label="Filter transactions"
            [value]="status()"
            (change)="setStatus($event)"
          >
            <option value="all">All</option>
            <option value="posted">Posted</option>
            <option value="pending">Pending</option>
          </select>
        </div>
      </header>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th><button type="button" (click)="toggleSort()">Date</button></th>
              <th>Description</th>
              <th>Category</th>
              <th>Status</th>
              <th class="amount-head">Amount</th>
            </tr>
          </thead>
          <tbody>
            @for (transaction of rows(); track transaction.id) {
              <tr>
                <td>{{ transaction.date | date: 'd MMM y, HH:mm' }}</td>
                <td>{{ transaction.description }}</td>
                <td>{{ transaction.category }}</td>
                <td>
                  <span
                    class="status"
                    [class.pending]="transaction.status === 'pending'"
                  >
                    {{ transaction.status }}
                  </span>
                </td>
                <td class="amount" [class.credit]="transaction.amount > 0">
                  {{
                    transaction.amount
                      | currency: currency : 'symbol' : '1.2-2'
                  }}
                </td>
              </tr>
            } @empty {
              <tr>
                <td class="empty" colspan="5">No transactions found</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
  styleUrl: './transaction-table.component.scss',
})
export class TransactionTableComponent {
  private readonly transactionsSig = signal<Transaction[]>([]);
  readonly search = signal('');
  readonly status = signal<'all' | 'posted' | 'pending'>('all');
  readonly newestFirst = signal(true);

  @Input({ required: true })
  set transactions(value: Transaction[]) {
    this.transactionsSig.set(value);
  }

  @Input({ required: true }) currency: Currency = 'KES';
  @Input() loading = false;

  readonly rows = computed(() => {
    const query = this.search().trim().toLowerCase();
    const status = this.status();
    const filtered = this.transactionsSig().filter((transaction) => {
      const matchesQuery =
        !query ||
        transaction.description.toLowerCase().includes(query) ||
        transaction.category.toLowerCase().includes(query);
      const matchesStatus =
        status === 'all' || transaction.status === status;
      return matchesQuery && matchesStatus;
    });

    return [...filtered].sort((a, b) =>
      this.newestFirst()
        ? b.date.localeCompare(a.date)
        : a.date.localeCompare(b.date),
    );
  });

  setSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  setStatus(event: Event): void {
    this.status.set(
      (event.target as HTMLSelectElement).value as
        | 'all'
        | 'posted'
        | 'pending',
    );
  }

  toggleSort(): void {
    this.newestFirst.update((value) => !value);
  }
}
