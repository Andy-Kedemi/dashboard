import { DatePipe } from '@angular/common';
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
import { Transaction } from '../models/account.model';
import { AccountService } from '../services/accounts.service';
import { TransferComponent } from '../transfer/transfer.component';
import { AccountListComponent } from './account-list/account-list.component';
import { BalanceSummaryComponent } from './balance-summary/balance-summary.component';
import { TransactionTableComponent } from './transaction-table/transaction-table.component';

interface TransactionState {
  accountId: string | null;
  items: Transaction[];
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    DatePipe,
    AccountListComponent,
    BalanceSummaryComponent,
    TransactionTableComponent,
    TransferComponent,
  ],
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>Accounts</h1>
          <p>Balances as of {{ now | date: 'd MMM y, HH:mm' }}</p>
        </div>
        <button type="button" class="action" (click)="openTransfer()">
          Send money
        </button>
      </header>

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

  /** Only used to keep the loading message on screen for the first load. */
  private readonly loaded = toSignal(
    this.accountService.getAccounts().pipe(map(() => true)),
    { initialValue: false },
  );

  /** null until the first load finishes, then the live accounts from the service. */
  readonly accounts = computed(() =>
    this.loaded() ? this.accountService.accounts() : null,
  );

  private readonly selectedId = signal<string | null>(null);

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

  readonly transactions = computed(() => {
    const id = this.activeId();
    const loaded = this.txState().accountId === id ? this.txState().items : [];
    const added = this.accountService.newTransactions().filter((t) => t.accountId === id);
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
