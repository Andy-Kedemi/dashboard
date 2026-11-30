import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { AuditEntry, Payment } from '../models/payment.model';
import { TransferReceipt } from '../models/transfer.model';
import { AccountService } from './accounts.service';
import { SessionService } from './session.service';
import { loadJson, saveJson } from '../shared/storage';

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private readonly accountService = inject(AccountService);
  private readonly session = inject(SessionService);

  private readonly paymentsState = signal<Payment[]>(loadJson('bank.payments', []));
  readonly payments = this.paymentsState.asReadonly();
  readonly pendingCount = computed(
    () => this.paymentsState().filter((p) => p.status === 'pending').length,
  );
  constructor() {
    effect(() => saveJson('bank.payments', this.paymentsState()));
  }
  private readonly APPROVAL_THRESHOLD = 100_000;
  /** Maker step: records a payment that waits for approval. No money moves. */
  create(receipt: TransferReceipt): void {
    const makerId = this.session.user().id;
    const { request } = receipt;
    this.accountService.placeHold(request.fromAccountId, request.amount);

    const payment: Payment = {
      id: receipt.reference,
      request,
      makerId,
      status: 'pending',
      createdAt: receipt.completedAt,
      approvals: [],
      requiredApprovals:
        request.amount > this.APPROVAL_THRESHOLD ? 2 : 1,
      audit: [{ at: receipt.completedAt, userId: makerId, action: 'created' }],
    };
    this.paymentsState.update((list) => [payment, ...list]);
  }

  approve(id: string): string | null {
    const checked = this.check(id);
    if (typeof checked === 'string') return checked;
    const { payment, checkerId } = checked;
    const now = new Date().toISOString();
    const approvals = [...payment.approvals, checkerId];

    if (approvals.length < payment.requiredApprovals) {
      this.patch(id, { approvals }, {
        at: now,
        userId: checkerId,
        action: 'approved',
        note: `Approval ${approvals.length} of ${payment.requiredApprovals}`,
      });
      return null;
    }

    this.accountService.applyTransfer({
      reference: payment.id,
      completedAt: now,
      request: payment.request,
    });
    this.patch(id, { approvals, status: 'approved', decidedAt: now }, {
      at: now,
      userId: checkerId,
      action: 'approved',
    });
    return null;
  }

  reject(id: string, note: string): string | null {
    const checked = this.check(id);
    if (typeof checked === 'string') return checked;
    const { payment, checkerId } = checked;
    const now = new Date().toISOString();

    this.accountService.releaseHold(payment.request.fromAccountId, payment.request.amount);
    this.patch(id, { status: 'rejected', decidedAt: now }, {
      at: now,
      userId: checkerId,
      action: 'rejected',
      note,
    });
    return null;
  }

  private check(id: string): { payment: Payment; checkerId: string } | string {
    const payment = this.paymentsState().find((p) => p.id === id);
    const checker = this.session.user();

    if (!payment || payment.status !== 'pending') return 'This payment is no longer pending.';
    if (checker.role !== 'checker') return 'Only checkers can decide on payments.';
    if (checker.id === payment.makerId) return 'You cannot decide on a payment you created.';
    if (payment.approvals.includes(checker.id)) return 'You have already approved this payment.';
    return { payment, checkerId: checker.id };
  }

  private patch(id: string, changes: Partial<Payment>, entry: AuditEntry): void {
    this.paymentsState.update((list) =>
      list.map((p) =>
        p.id === id ? { ...p, ...changes, audit: [...p.audit, entry] } : p,
      ),
    );
  }
}