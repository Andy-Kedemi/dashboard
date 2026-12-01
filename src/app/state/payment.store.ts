import { computed, effect, inject } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withState,
} from '@ngrx/signals';
import { AuditEntry, Payment } from '../models/payment.model';
import { TransferReceipt } from '../models/transfer.model';
import { SessionService } from '../services/session.service';
import { loadJson, saveJson } from '../shared/storage';
import { AccountStore } from './account.store';

const APPROVAL_THRESHOLD = 100_000;

interface PaymentState {
  payments: Payment[];
}

export const PaymentStore = signalStore(
  { providedIn: 'root' },

  withState<PaymentState>(() => ({
    payments: loadJson('bank.payments', [] as Payment[]),
  })),

  withComputed(({ payments }) => ({
    pendingCount: computed(
      () => payments().filter((p) => p.status === 'pending').length,
    ),

    /** Every audit entry of every payment, newest first. */
    auditEntries: computed(() =>
      payments()
        .flatMap((p) => p.audit.map((e) => ({ ...e, paymentId: p.id })))
        .sort((a, b) => b.at.localeCompare(a.at)),
    ),
  })),

  withMethods((store) => {
    const accountStore = inject(AccountStore);
    const session = inject(SessionService);

    const patch = (id: string, changes: Partial<Payment>, entry: AuditEntry) =>
      patchState(store, (s) => ({
        payments: s.payments.map((p) =>
          p.id === id ? { ...p, ...changes, audit: [...p.audit, entry] } : p,
        ),
      }));

    /** The shared rules. Returns an error message, or the payment and checker when allowed. */
    const check = (
      id: string,
    ): { payment: Payment; checkerId: string } | string => {
      const payment = store.payments().find((p) => p.id === id);
      const checker = session.user();

      if (!checker) return 'Please sign in.';
      if (!payment || payment.status !== 'pending')
        return 'This payment is no longer pending.';
      if (checker.role !== 'checker')
        return 'Only checkers can decide on payments.';
      if (checker.id === payment.makerId)
        return 'You cannot decide on a payment you created.';
      if (payment.approvals.includes(checker.id))
        return 'You have already approved this payment.';
      return { payment, checkerId: checker.id };
    };

    return {
      create(receipt: TransferReceipt): void {
        const maker = session.user();
        if (!maker) return;
        const { request } = receipt;
        accountStore.placeHold(request.fromAccountId, request.amount);

        const payment: Payment = {
          id: receipt.reference,
          request,
          makerId: maker.id,
          status: 'pending',
          createdAt: receipt.completedAt,
          approvals: [],
          requiredApprovals: request.amount > APPROVAL_THRESHOLD ? 2 : 1,
          audit: [
            { at: receipt.completedAt, userId: maker.id, action: 'created' },
          ],
        };
        patchState(store, (s) => ({ payments: [payment, ...s.payments] }));
      },

      approve(id: string): string | null {
        const checked = check(id);
        if (typeof checked === 'string') return checked;
        const { payment, checkerId } = checked;
        const now = new Date().toISOString();
        const approvals = [...payment.approvals, checkerId];

        if (approvals.length < payment.requiredApprovals) {
          patch(
            id,
            { approvals },
            {
              at: now,
              userId: checkerId,
              action: 'approved',
              note: `Approval ${approvals.length} of ${payment.requiredApprovals}`,
            },
          );
          return null;
        }

        accountStore.applyTransfer({
          reference: payment.id,
          completedAt: now,
          request: payment.request,
        });
        patch(
          id,
          { approvals, status: 'approved', decidedAt: now },
          {
            at: now,
            userId: checkerId,
            action: 'approved',
          },
        );
        return null;
      },

      reject(id: string, note: string): string | null {
        const checked = check(id);
        if (typeof checked === 'string') return checked;
        const { payment, checkerId } = checked;
        const now = new Date().toISOString();

        accountStore.releaseHold(
          payment.request.fromAccountId,
          payment.request.amount,
        );
        patch(
          id,
          { status: 'rejected', decidedAt: now },
          {
            at: now,
            userId: checkerId,
            action: 'rejected',
            note,
          },
        );
        return null;
      },
    };
  }),

  withHooks({
    onInit(store) {
      effect(() => saveJson('bank.payments', store.payments()));
    },
  }),
);
