import { TestBed } from '@angular/core/testing';
import { User } from '../models/payment.model';
import { TransferReceipt } from '../models/transfer.model';
import { AccountStore } from './account.store';
import { PaymentStore } from './payment.store';
import { SessionService } from '../services/session.service';

const amina: User = { id: 'u-amina', name: 'Amina Otieno', role: 'maker' };
const brian: User = { id: 'u-brian', name: 'Brian Mwangi', role: 'checker' };
const grace: User = { id: 'u-grace', name: 'Grace Wanjiru', role: 'checker' };

describe('PaymentStore', () => {
  let current: User;
  let payments: InstanceType<typeof PaymentStore>;
  let accounts: InstanceType<typeof AccountStore>;

  const acc = () => accounts.accounts().find((a) => a.id === 'acc-001')!;
  const receipt = (amount = 5000): TransferReceipt => ({
    reference: 'TRX-TEST',
    completedAt: new Date().toISOString(),
    request: { fromAccountId: 'acc-001', recipientAccount: '0712345678', amount, note: '' },
  });

  beforeEach(() => {
    localStorage.clear();
    current = amina;
    TestBed.configureTestingModule({
      providers: [
        { provide: SessionService, useValue: { user: () => current, nameOf: (id: string) => id } },
      ],
    });
    payments = TestBed.inject(PaymentStore);
    accounts = TestBed.inject(AccountStore);
  });

  it('creates a pending payment and holds the funds without moving money', () => {
    const { balance, availableBalance } = acc();
    payments.create(receipt());

    expect(payments.payments()[0].status).toBe('pending');
    expect(acc().balance).toBe(balance);
    expect(acc().availableBalance).toBe(availableBalance - 5000);
  });

  it('does not let a maker approve', () => {
    payments.create(receipt());
    expect(payments.approve('TRX-TEST')).toBe('Only checkers can decide on payments.');
  });

  it('does not let a checker approve their own payment', () => {
    current = brian;
    payments.create(receipt());
    expect(payments.approve('TRX-TEST')).toBe('You cannot decide on a payment you created.');
  });

  it('moves the money when a different checker approves', () => {
    const before = acc();
    payments.create(receipt());
    current = brian;

    expect(payments.approve('TRX-TEST')).toBeNull();
    expect(payments.payments()[0].status).toBe('approved');
    expect(acc().balance).toBe(before.balance - 5000);
    expect(acc().availableBalance).toBe(before.availableBalance - 5000);
  });

  it('cannot be approved twice', () => {
    payments.create(receipt());
    current = brian;
    payments.approve('TRX-TEST');
    expect(payments.approve('TRX-TEST')).toBe('This payment is no longer pending.');
  });

  it('needs two different checkers above the limit', () => {
    payments.create(receipt(150_000));
    current = brian;

    expect(payments.approve('TRX-TEST')).toBeNull();
    expect(payments.payments()[0].status).toBe('pending');
    expect(payments.approve('TRX-TEST')).toBe('You have already approved this payment.');

    current = grace;
    expect(payments.approve('TRX-TEST')).toBeNull();
    expect(payments.payments()[0].status).toBe('approved');
  });

  it('releases the hold when a payment is rejected', () => {
    const before = acc();
    payments.create(receipt());
    current = brian;

    expect(payments.reject('TRX-TEST', 'Wrong recipient')).toBeNull();
    expect(payments.payments()[0].status).toBe('rejected');
    expect(acc().balance).toBe(before.balance);
    expect(acc().availableBalance).toBe(before.availableBalance);
  });
});