import { CurrencyPipe } from '@angular/common';
import { Component, Input, computed, signal } from '@angular/core';
import {
  ACCOUNT_TYPE_LABELS,
  Account,
  Transaction,
} from '../../models/account.model';
import { MaskPipe } from '../../shared/mask.pipe';

const WIDTH = 600;
const HEIGHT = 120;
const PAD = 8;
const DAYS = 30;

@Component({
  selector: 'app-balance-summary',
  standalone: true,
  imports: [CurrencyPipe, MaskPipe],
  template: `
    <section class="summary" aria-labelledby="summary-heading">
      <div class="head">
        <div>
          <h2 id="summary-heading">{{ account.name }}</h2>
          <p class="meta">
            {{ typeLabels[account.type] }}, {{ account.number | mask }}
          </p>
        </div>
        <div class="figures">
          <p class="balance" [class.owed]="account.balance < 0">
            {{
              account.balance | currency: account.currency : 'symbol' : '1.2-2'
            }}
          </p>
          <p class="meta">
            {{ account.balance < 0 ? 'Outstanding balance' : 'Ledger balance' }}
            @if (account.balance >= 0) {
              <span class="avail">
                Available
                {{
                  account.availableBalance
                    | currency: account.currency : 'symbol' : '1.2-2'
                }}
              </span>
            }
          </p>
        </div>
      </div>

      <div class="chart" [class.dim]="loading">
        <svg
          [attr.viewBox]="viewBox"
          preserveAspectRatio="none"
          role="img"
          aria-label="Balance over the last 30 days"
        >
          <path class="area" [attr.d]="trend().area" />
          <path
            class="line"
            [attr.d]="trend().line"
            vector-effect="non-scaling-stroke"
          />
        </svg>
        <div class="axis"><span>30 days ago</span><span>Today</span></div>
      </div>

      <dl class="flows">
        <div>
          <dt>Money in, last 30 days</dt>
          <dd class="in">
            {{
              flows().moneyIn | currency: account.currency : 'symbol' : '1.0-0'
            }}
          </dd>
        </div>
        <div>
          <dt>Money out, last 30 days</dt>
          <dd class="out">
            {{
              flows().moneyOut | currency: account.currency : 'symbol' : '1.0-0'
            }}
          </dd>
        </div>
      </dl>
    </section>
  `,
  styleUrl: './balance-summary.component.scss',
})
export class BalanceSummaryComponent {
  /*
   * Angular 17 has no signal inputs, so each @Input setter copies its value
   * into a private signal. That lets computed() below react to input changes.
   */
  private readonly accountSig = signal<Account | null>(null);
  private readonly transactionsSig = signal<Transaction[]>([]);

  @Input({ required: true })
  set account(value: Account) {
    this.accountSig.set(value);
  }
  get account(): Account {
    return this.accountSig()!;
  }

  @Input({ required: true })
  set transactions(value: Transaction[]) {
    this.transactionsSig.set(value);
  }

  @Input() loading = false;

  readonly typeLabels = ACCOUNT_TYPE_LABELS;
  readonly viewBox = `0 0 ${WIDTH} ${HEIGHT}`;

  /** Money in / out over the last 30 days. */
  readonly flows = computed(() => {
    const cutoff = Date.now() - DAYS * 86_400_000;
    let moneyIn = 0;
    let moneyOut = 0;
    for (const tx of this.transactionsSig()) {
      if (Date.parse(tx.date) < cutoff) continue;
      if (tx.amount > 0) moneyIn += tx.amount;
      else moneyOut += -tx.amount;
    }
    return { moneyIn, moneyOut };
  });

  /**
   * Rebuilds a daily balance series by working backwards from today's balance:
   * yesterday's closing balance = today's balance minus today's net movement.
   */
  readonly trend = computed(() => {
    const account = this.accountSig();
    if (!account) return { line: '', area: '' };

    const byDay = new Map<string, number>();
    for (const tx of this.transactionsSig()) {
      const key = tx.date.slice(0, 10);
      byDay.set(key, (byDay.get(key) ?? 0) + tx.amount);
    }

    const values: number[] = [];
    let balance = account.balance;
    const day = new Date();
    for (let i = 0; i < DAYS; i++) {
      values.unshift(balance);
      balance -= byDay.get(day.toISOString().slice(0, 10)) ?? 0;
      day.setDate(day.getDate() - 1);
    }

    const min = Math.min(...values);
    const span = Math.max(...values) - min || 1;
    const line = values
      .map((v, i) => {
        const x = (i / (values.length - 1)) * WIDTH;
        const y = PAD + (1 - (v - min) / span) * (HEIGHT - 2 * PAD);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    return { line, area: `${line} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z` };
  });
}
