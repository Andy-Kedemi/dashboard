import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  Component,
  computed,
  EventEmitter,
  inject,
  Output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { finalize } from 'rxjs';
import { TransferReceipt } from '../models/transfer.model';
import { AccountService } from '../services/accounts.service';
import { TransferService } from '../services/transfer.service';
import { MaskPipe } from '../shared/mask.pipe';
import { transferRules } from '../shared/transfer-rules.validator';
@Component({
  selector: 'app-transfer',
  standalone: true,
  imports: [ReactiveFormsModule, CurrencyPipe, DatePipe, MaskPipe],
  template: `
    <h2>Send money</h2>

    @switch (step()) {
      @case ('form') {
        <form class="card" [formGroup]="form" (ngSubmit)="review()" novalidate>
          <div class="field">
            <label for="from">From account</label>
            <select id="from" formControlName="fromAccountId">
              @for (a of accounts(); track a.id) {
                <option [value]="a.id">
                  {{ a.name }}, {{ a.number | mask }}
                </option>
              }
            </select>
            @if (selected(); as acc) {
              <p class="hint">
                Available {{ acc.availableBalance | currency: acc.currency }}
              </p>
            }
          </div>

          <div class="field">
            <label for="to">Recipient account number</label>
            <input
              id="to"
              formControlName="recipientAccount"
              inputmode="numeric"
              maxlength="10"
              autocomplete="off"
            />
            @if (f.recipientAccount.touched) {
              @if (f.recipientAccount.hasError('required')) {
                <p class="error">Enter the recipient account number.</p>
              } @else if (f.recipientAccount.hasError('pattern')) {
                <p class="error">Account numbers have 10 digits.</p>
              } @else if (form.hasError('sameAccount')) {
                <p class="error">Choose a different account from the sender.</p>
              }
            }
          </div>

          <div class="field">
            <label for="amount">Amount ({{ selected()?.currency }})</label>
            <input
              id="amount"
              type="number"
              formControlName="amount"
              step="0.01"
            />
            @if (f.amount.touched) {
              @if (f.amount.hasError('required')) {
                <p class="error">Enter an amount.</p>
              } @else if (f.amount.hasError('min')) {
                <p class="error">The amount must be at least 1.</p>
              } @else if (form.hasError('insufficientFunds')) {
                <p class="error">
                  The amount is more than your available balance.
                </p>
              }
            }
          </div>

          <div class="field">
            <label for="note">Note (optional)</label>
            <input id="note" formControlName="note" autocomplete="off" />
            <p class="hint">{{ f.note.value.length }}/60</p>
            @if (f.note.hasError('maxlength')) {
              <p class="error">Keep the note to 60 characters or fewer.</p>
            }
          </div>

          <div class="actions">
            <button type="submit" class="primary">Review transfer</button>
            <button type="button" (click)="close()">Cancel</button>
          </div>
        </form>
      }

      @case ('review') {
        <section class="card" aria-labelledby="review-heading">
          <h2 id="review-heading">Review your transfer</h2>
          <dl>
            <dt>From</dt>
            <dd>
              {{ selected()?.name }}, {{ selected()?.number ?? '' | mask }}
            </dd>
            <dt>To</dt>
            <dd>{{ form.value.recipientAccount }}</dd>
            <dt>Amount</dt>
            <dd>{{ form.value.amount | currency: selected()?.currency }}</dd>
            @if (form.value.note) {
              <dt>Note</dt>
              <dd>{{ form.value.note }}</dd>
            }
          </dl>

          @if (errorMessage(); as message) {
            <p class="error" role="alert">{{ message }}</p>
          }

          <div class="actions">
            <button type="button" (click)="edit()" [disabled]="submitting()">
              Edit
            </button>
            <button
              type="button"
              class="primary"
              (click)="confirm()"
              [disabled]="submitting()"
            >
              {{ submitting() ? 'Sending...' : 'Confirm and send' }}
            </button>
          </div>
        </section>
      }

      @case ('done') {
        @if (receipt(); as r) {
          <div class="receipt-printer">
            <div class="printer-machine" aria-hidden="true">
              <span class="printer-brand">BANK RECEIPT PRINTER</span>
              <div class="printer-lights">
                <span class="printer-led printer-led--green"></span>
                <span class="printer-led printer-led--amber"></span>
                <span class="printer-led printer-led--blue"></span>
              </div>
              <span class="printer-status">PRINTING</span>
              <div class="printer-slot"></div>
            </div>

            <section
              class="receipt"
              role="status"
              aria-label="Transfer receipt"
            >
              <p class="center strong">YOUR BANK</p>
              <p class="center">FUNDS TRANSFER</p>
              <hr />
              <dl>
                <div>
                  <dt>Date</dt>
                  <dd>{{ r.completedAt | date: 'dd/MM/yyyy HH:mm' }}</dd>
                </div>
                <div>
                  <dt>Ref</dt>
                  <dd>{{ r.reference }}</dd>
                </div>
                <div>
                  <dt>From</dt>
                  <dd>{{ selected()?.number ?? '' | mask }}</dd>
                </div>
                <div>
                  <dt>To</dt>
                  <dd>{{ r.request.recipientAccount | mask }}</dd>
                </div>
                @if (r.request.note) {
                  <div>
                    <dt>Note</dt>
                    <dd>{{ r.request.note }}</dd>
                  </div>
                }
              </dl>
              <hr />
              <p class="total">
                <span>AMOUNT</span>
                <span>{{
                  r.request.amount | currency: selected()?.currency
                }}</span>
              </p>
              <hr />
              <p class="center strong">SUCCESSFUL</p>
              <p class="center small">Keep this receipt for your records.</p>
            </section>
          </div>

          <div class="actions no-print">
            <button type="button" class="primary" (click)="print()">
              Print receipt
            </button>
            <button type="button" (click)="reset()">
              Make another transfer
            </button>
            <button type="button" (click)="close()">
              Back to accounts
            </button>
          </div>
        }
      }
    }
  `,
  styleUrl: './transfer.component.scss',
})
export class TransferComponent {
  @Output() finished = new EventEmitter<TransferReceipt | null>();

  private readonly fb = inject(NonNullableFormBuilder);
  private readonly accountService = inject(AccountService);
  private readonly transferService = inject(TransferService);

  /** Accounts you can send money from, always up to date. */
  readonly accounts = computed(() =>
    this.accountService
      .accounts()
      .filter((a) => ['current', 'savings', 'foreign'].includes(a.type)),
  );
  readonly step = signal<'form' | 'review' | 'done'>('form');
  readonly submitting = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly receipt = signal<TransferReceipt | null>(null);
  readonly form = this.fb.group(
    {
      fromAccountId: [this.accounts()[0]?.id ?? '', Validators.required],
      recipientAccount: [
        '',
        [Validators.required, Validators.pattern(/^\d{10}$/)],
      ],
      amount: this.fb.control<number | null>(null, [
        Validators.required,
        Validators.min(1),
      ]),
      note: ['', Validators.maxLength(60)],
    },
    { validators: transferRules(() => this.accounts()) },
  );

  /** Turns the control's value stream into a signal, so computed() can use it. */
  private readonly fromId = toSignal(
    this.form.controls.fromAccountId.valueChanges,
    {
      initialValue: this.form.controls.fromAccountId.value,
    },
  );
  readonly selected = computed(() =>
    this.accounts().find((a) => a.id === this.fromId()),
  );

  /** Short alias used by the template: f.amount, f.recipientAccount ... */
  get f() {
    return this.form.controls;
  }

  review(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.errorMessage.set(null);
    this.step.set('review');
  }

  edit(): void {
    this.step.set('form');
  }

  confirm(): void {
    const v = this.form.getRawValue();
    this.submitting.set(true);
    this.errorMessage.set(null);

    this.transferService
      .submit({
        fromAccountId: v.fromAccountId,
        recipientAccount: v.recipientAccount,
        amount: v.amount!,
        note: v.note,
      })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (receipt) => {
          this.receipt.set(receipt);
          this.step.set('done');
        },
        error: (err: Error) => this.errorMessage.set(err.message),
      });
  }

  reset(): void {
    this.form.reset({
      fromAccountId: this.accounts()[0]?.id ?? '',
      recipientAccount: '',
      amount: null,
      note: '',
    });
    this.receipt.set(null);
    this.step.set('form');
  }

  close(result: TransferReceipt | null = null): void {
    this.finished.emit(result);
  }

  print(): void {
    window.print();
  }
}
