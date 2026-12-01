import {
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  ViewChild,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { filter, map, switchMap } from 'rxjs';
import { Account, Transaction } from '../models/account.model';
import { AccountService } from '../services/accounts.service';
import { TransferComponent } from '../transfer/transfer.component';
import { AccountListComponent } from './account-list/account-list.component';
import { BalanceSummaryComponent } from './balance-summary/balance-summary.component';
import { TransactionTableComponent } from './transaction-table/transaction-table.component';
import { RouterLink } from '@angular/router';
import { SessionService } from '../services/session.service';
import { AccountStore } from '../state/account.store';
import { PaymentStore } from '../state/payment.store';

interface TransactionState {
  accountId: string | null;
  items: Transaction[];
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    AccountListComponent,
    BalanceSummaryComponent,
    TransactionTableComponent,
    TransferComponent,
    RouterLink,
  ],
  template: `
    <div class="page">
    <div class="header-actions">
      @if (session.user(); as me) {
        <span class="who">{{ me.name }} ({{ me.role }})</span>
      }

      <nav class="header-action-buttons" aria-label="Dashboard actions">
        <a routerLink="/approvals" class="approvals-link">
          Approvals
          @if (payments.pendingCount() > 0) {
            <span class="badge">{{ payments.pendingCount() }}</span>
          }
        </a>
        <a routerLink="/analytics" class="approvals-link">Analytics</a>
        @if (session.isChecker()) {
          <a routerLink="/audit" class="approvals-link">Audit log</a>
        } @else {
          <button type="button" class="action" (click)="openTransfer()">
            Send money
          </button>
        }
      </nav>

      <button type="button" class="link-button" (click)="session.logout()">
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path
            d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5-5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z"
          />
        </svg>
        Sign out
      </button>
    </div>

    <dialog #transferDialog class="modal" (close)="onDialogClosed()">
      @if (transferOpen()) {
        <app-transfer (finished)="closeTransfer()" />
      }
    </dialog>

    @if (accounts(); as list) {
      <div class="layout">
        <app-account-list
          [accounts]="list"
          [selectedId]="activeId()"
          (selected)="select($event)"
        />

        @if (activeAccount(); as account) {
          <main class="detail">
            <app-balance-summary
              [account]="account"
              [transactions]="transactions()"
              [loading]="txLoading()"
            />
            <app-transaction-table
              [transactions]="transactions()"
              [currency]="account.currency"
              [loading]="txLoading()"
            />
          </main>
        }
      </div>
    } @else {
      <p class="loading" role="status">Loading your accounts…</p>
    }
    </div>
  `,
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  private readonly accountService = inject(AccountService);

  readonly now = new Date();

  /** null until the first load finishes, then the starting accounts. */
  private readonly loaded = toSignal<Account[] | null>(
    this.accountService.getAccounts(),
    { initialValue: null },
  );
  readonly accounts = computed(() =>
    this.loaded() ? this.accountStore.accounts() : null,
  );

  private readonly selectedId = signal<string | null>(null);
  readonly session = inject(SessionService);
  readonly payments = inject(PaymentStore);
  readonly activeId = computed(
    () => this.selectedId() ?? this.accounts()?.[0]?.id ?? null,
  );
  readonly activeAccount = computed(
    () =>
      this.accounts()?.find((account) => account.id === this.activeId()) ??
      null,
  );

  private readonly txState = toSignal(
    toObservable(this.activeId).pipe(
      filter((id): id is string => id !== null),
      switchMap((id) =>
        this.accountService
          .getTransactions(id)
          .pipe(map((items): TransactionState => ({ accountId: id, items }))),
      ),
    ),
    {
      initialValue: {
        accountId: null as string | null,
        items: [] as Transaction[],
      },
    },
  );
  private readonly accountStore = inject(AccountStore);

  readonly transactions = computed(() => {
    const id = this.activeId();
    const loaded = this.txState().accountId === id ? this.txState().items : [];
    const added = this.accountStore
      .newTransactions()
      .filter((t) => t.accountId === id);
    return [...added, ...loaded];
  });
  readonly txLoading = computed(
    () => this.txState().accountId !== this.activeId(),
  );

  select(id: string): void {
    this.selectedId.set(id);
  }

  @ViewChild('transferDialog')
  private dialogRef!: ElementRef<HTMLDialogElement>;

  readonly transferOpen = signal(false);

  openTransfer(): void {
    this.transferOpen.set(true);
    this.dialogRef.nativeElement.showModal();
  }

  closeTransfer(): void {
    this.dialogRef.nativeElement.close();
  }

  onDialogClosed(): void {
    this.transferOpen.set(false);
  }
}
