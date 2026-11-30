import { CurrencyPipe } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { ACCOUNT_TYPE_LABELS, Account } from '../../models/account.model';
import { MaskPipe } from '../../shared/mask.pipe';

const money = (n: number) => Math.round(n * 100) / 100;
@Component({
  selector: 'app-account-list',
  standalone: true,
  imports: [CurrencyPipe, MaskPipe],
  template: `
    <nav class="rail" aria-label="Your accounts">
      <ul>
        @for (account of accounts; track account.id) {
          <li>
            <button
              type="button"
              [class.active]="account.id === selectedId"
              [attr.aria-current]="account.id === selectedId ? 'true' : null"
              (click)="selected.emit(account.id)"
            >
              <span class="name">{{ account.name }}</span>
              <span class="meta"
                >{{ typeLabels[account.type] }},
                {{ account.number | mask }}</span
              >
              <span class="amount" [class.owed]="account.balance < 0">
                {{
                  account.balance
                    | currency: account.currency : 'symbol' : '1.2-2'
                }}
              </span>
            </button>
          </li>
        }
      </ul>
    </nav>
  `,
  styleUrl: './account-list.component.scss',
})
export class AccountListComponent {
  @Input({ required: true }) accounts!: Account[];
  @Input() selectedId: string | null = null;
  @Output() selected = new EventEmitter<string>();

  readonly typeLabels = ACCOUNT_TYPE_LABELS;
}
