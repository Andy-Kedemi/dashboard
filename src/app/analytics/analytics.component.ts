import { CurrencyPipe, DatePipe, PercentPipe } from '@angular/common';
import { Component, computed, ElementRef, HostListener, inject, signal } from '@angular/core';
import { ChartConfiguration } from 'chart.js';
import { RouterLink } from '@angular/router';
import { AccountStore } from '../state/account.store';
import { AnalyticsStore } from '../state/analytics.store';
import { ChartComponent } from '../shared/chart/chart.component';

@Component({
  selector: 'app-analytics',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, PercentPipe, RouterLink, ChartComponent],
  template: `
    <div class="page">
      <button type="button" routerLink="/" class="button">
        Back to accounts
      </button>

      <h1>Account analytics</h1>

      <div class="controls">
        <label>
          Account
          <div class="account-select">
            <button
              type="button"
              class="dropdown"
              role="combobox"
              [attr.aria-expanded]="isAccountMenuOpen()"
              aria-haspopup="listbox"
              (click)="toggleAccountMenu()"
              (keydown.escape)="closeAccountMenu()"
            >
              <span>{{ selectedAccountName() }}</span>
              <span class="dropdown-chevron" aria-hidden="true"></span>
            </button>

            @if (isAccountMenuOpen()) {
              <div class="account-options" role="listbox" aria-label="Accounts">
                @for (account of accounts(); track account.id) {
                  <button
                    type="button"
                    class="account-option"
                    role="option"
                    [attr.aria-selected]="account.id === analytics.accountId()"
                    [class.active]="account.id === analytics.accountId()"
                    (click)="selectAccount(account.id)"
                  >
                    {{ account.name }} ({{ account.currency }})
                  </button>
                }
              </div>
            }
          </div>
        </label>

        <div class="range" role="group" aria-label="Reporting period">
          @for (days of ranges; track days) {
            <button
              type="button"
              [attr.aria-pressed]="analytics.days() === days"
              (click)="analytics.setDays(days)"
            >
              {{ days }} days
            </button>
          }
        </div>
      </div>

      @if (analytics.account(); as account) {
        @if (analytics.loading()) {
          <p role="status">Loading transactions…</p>
        }

        <section class="kpis" aria-label="Spending summary">
          <div>
            <span>Money in</span>
            <strong>{{ analytics.summary().moneyIn | currency: account.currency }}</strong>
          </div>
          <div>
            <span>Money out</span>
            <strong>{{ analytics.summary().moneyOut | currency: account.currency }}</strong>
          </div>
          <div>
            <span>Net</span>
            <strong>{{ analytics.summary().net | currency: account.currency }}</strong>
          </div>
          <div>
            <span>Average daily spend</span>
            <strong>{{ analytics.summary().avgDailySpend | currency: account.currency }}</strong>
          </div>
          <div>
            <span>Savings rate</span>
            <strong>
              @if (analytics.summary().savingsRate !== null) {
                {{ analytics.summary().savingsRate | percent }}
              } @else {
                —
              }
            </strong>
          </div>
        </section>

        <div class="charts">
          <section class="panel">
            <h2>Weekly cash flow</h2>
            <app-chart
              [config]="weeklyChart()"
              label="Weekly money in and money out"
            />
          </section>
          <section class="panel">
            <h2>Spending by category</h2>
            @if (analytics.byCategory().length) {
              <app-chart
                [config]="categoryChart()"
                label="Spending by category"
              />
            } @else {
              <p>No spending in this period.</p>
            }
          </section>
        </div>

        <section class="panel">
          <h2>Largest expenses</h2>
          @if (analytics.topExpenses().length) {
            <table>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Description</th>
                  <th scope="col">Category</th>
                  <th scope="col" class="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                @for (transaction of analytics.topExpenses(); track transaction.id) {
                  <tr>
                    <td>{{ transaction.date | date: 'd MMM y' }}</td>
                    <td>{{ transaction.description }}</td>
                    <td>{{ transaction.category }}</td>
                    <td class="num out">
                      {{ -transaction.amount | currency: account.currency }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <p>No expenses in this period.</p>
          }
        </section>
      } @else {
        <p role="status">No account is available for analytics.</p>
      }
    </div>
  `,
  styleUrl: './analytics.component.scss',
})
export class AnalyticsComponent {
  private readonly accountStore = inject(AccountStore);
  private readonly elementRef = inject(ElementRef);
  readonly analytics = inject(AnalyticsStore);
  readonly accounts = computed(() => this.accountStore.accounts());
  readonly isAccountMenuOpen = signal(false);
  readonly ranges = [30, 90];
  readonly selectedAccountName = computed(() => {
    const account = this.accounts().find((item) => item.id === this.analytics.accountId());
    return account ? `${account.name} (${account.currency})` : 'Select account';
  });

  readonly weeklyChart = computed<ChartConfiguration<'bar'>>(() => ({
    type: 'bar',
    data: {
      labels: this.analytics.weekly().map((week) => week.label),
      datasets: [
        {
          label: 'Money in',
          data: this.analytics.weekly().map((week) => week.in),
          backgroundColor: '#18836b',
        },
        {
          label: 'Money out',
          data: this.analytics.weekly().map((week) => week.out),
          backgroundColor: '#c44f56',
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom' } },
    },
  }));

  readonly categoryChart = computed<ChartConfiguration<'doughnut'>>(() => ({
    type: 'doughnut',
    data: {
      labels: this.analytics.byCategory().map((category) => category.category),
      datasets: [
        {
          data: this.analytics.byCategory().map((category) => category.total),
          backgroundColor: [
            '#18836b',
            '#4b78a8',
            '#d59a35',
            '#c44f56',
            '#8865a8',
            '#50a6a0',
          ],
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom' } },
    },
  }));

  selectAccount(id: string): void {
    if (id) this.analytics.selectAccount(id);
    this.closeAccountMenu();
  }

  toggleAccountMenu(): void {
    this.isAccountMenuOpen.update((open) => !open);
  }

  closeAccountMenu(): void {
    this.isAccountMenuOpen.set(false);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.closeAccountMenu();
    }
  }
}
