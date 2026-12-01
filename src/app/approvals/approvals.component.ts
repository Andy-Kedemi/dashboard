import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '../services/session.service';
import { MaskPipe } from '../shared/mask.pipe';
import { PaymentStatus } from '../models/payment.model';
import { AccountStore } from '../state/account.store';
import { PaymentStore } from '../state/payment.store';

type Filter = PaymentStatus | 'all';

@Component({
  selector: 'app-approvals',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink, MaskPipe],
  template: `
    <div class="page">
      <div class="page">
        <button type="button" routerLink="/" class="button">
          Back to accounts
        </button>
        <h1>Payment approvals</h1>
        @if (session.user(); as me) {
          <p class="soft">Signed in as {{ me.name }} ({{ me.role }})</p>
        }

        @if (message(); as m) {
          <p class="notice" [class.error]="m.kind === 'error'" role="status">
            {{ m.text }}
          </p>
        }

        <div class="tabs" role="group" aria-label="Filter payments">
          @for (f of filters; track f) {
            <button
              type="button"
              [attr.aria-pressed]="filter() === f"
              (click)="filter.set(f)"
            >
              {{ f }} ({{ counts()[f] }})
            </button>
          }
        </div>

        @for (p of visibleRows(); track p.id) {
          <article class="payment">
            <header>
              <div>
                <h2>{{ p.request.amount | currency: p.currency }}</h2>
                <p class="soft">
                  {{ p.fromName }} to {{ p.request.recipientAccount | mask }}
                </p>
              </div>
              <span class="status" [attr.data-status]="p.status">{{
                p.status
              }}</span>
            </header>

            <p class="soft">
              Created by {{ p.makerName }} on
              {{ p.createdAt | date: 'd MMM y, HH:mm' }}. Ref {{ p.id }}
            </p>
            @if (p.requiredApprovals > 1) {
              <p class="soft">
                Approvals: {{ p.approvals.length }} of {{ p.requiredApprovals }}
              </p>
            }

            @if (p.status === 'pending') {
              @if (p.canDecide) {
                <div class="actions">
                  <input #reason placeholder="Reason (for rejection)" />
                  <button type="button" class="primary" (click)="approve(p.id)">
                    Approve
                  </button>
                  <button type="button" (click)="reject(p.id, reason.value)">
                    Reject
                  </button>
                </div>
              } @else {
                <p class="soft">{{ p.blockedReason }}</p>
              }
            }

            <details>
              <summary>Audit trail ({{ p.audit.length }})</summary>
              <ol>
                @for (e of p.audit; track $index) {
                  <li>
                    {{ e.at | date: 'd MMM, HH:mm:ss' }}:
                    {{ session.nameOf(e.userId) }} {{ e.action }}
                    @if (e.note) {
                      ({{ e.note }})
                    }
                  </li>
                }
              </ol>
            </details>
          </article>
        } @empty {
          <p class="soft">No payments in this view .</p>
        }
      </div>
    </div>
  `,
  styleUrl: './approvals.component.scss',
})
export class ApprovalsComponent {
  private readonly accountStore = inject(AccountStore);
  private readonly paymentStore = inject(PaymentStore);
  readonly session = inject(SessionService);

  readonly message = signal<{ text: string; kind: 'ok' | 'error' } | null>(
    null,
  );

  /** Each payment plus the extra display fields the template needs. */
  readonly rows = computed(() => {
    const me = this.session.user();
    if (!me) return [];
    return this.paymentStore.payments().map((p) => {
      const account = this.accountStore
        .accounts()
        .find((a) => a.id === p.request.fromAccountId);
      const approved = p.approvals.includes(me.id);
      const canDecide =
        p.status === 'pending' &&
        me.role === 'checker' &&
        me.id !== p.makerId &&
        !approved;
      return {
        ...p,
        fromName: account?.name ?? 'Unknown account',
        currency: account?.currency ?? 'KES',
        makerName: this.session.nameOf(p.makerId),
        canDecide,
        blockedReason:
          me.id === p.makerId
            ? 'You created this payment, so someone else must approve it.'
            : approved
              ? 'You already approved this. A different checker must give the next approval.'
              : 'Only checkers can approve or reject payments.',
      };
    });
  });

  readonly filters: Filter[] = ['pending', 'approved', 'rejected', 'all'];
  readonly filter = signal<Filter>('pending');

  readonly counts = computed<Record<Filter, number>>(() => {
    const c: Record<Filter, number> = {
      pending: 0,
      approved: 0,
      rejected: 0,
      all: 0,
    };
    for (const p of this.rows()) {
      c[p.status]++;
      c.all++;
    }
    return c;
  });

  readonly visibleRows = computed(() => {
    const f = this.filter();
    return f === 'all'
      ? this.rows()
      : this.rows().filter((p) => p.status === f);
  });

  approve(id: string): void {
    this.report(
      this.paymentStore.approve(id),
      'Payment approved. The funds have moved.',
    );
  }

  reject(id: string, note: string): void {
    this.report(
      this.paymentStore.reject(id, note.trim() || 'No reason given'),
      'Payment rejected. No money moved.',
    );
  }

  private report(error: string | null, success: string): void {
    this.message.set(
      error ? { text: error, kind: 'error' } : { text: success, kind: 'ok' },
    );
  }
}
