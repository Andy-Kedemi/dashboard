import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '../services/session.service';
import { PaymentStore } from '../state/payment.store';

@Component({
  selector: 'app-audit-log',
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    <div class="page">
      <button type="button" routerLink="/" class="button">
        Back to accounts
      </button>
      <h1>Audit log</h1>
      <table>
        <thead>
          <tr>
            <th>Time</th>
            <th>Payment</th>
            <th>User</th>
            <th>Action</th>
            <th>Note</th>
          </tr>
        </thead>
        <tbody>
          @for (e of entries(); track $index) {
            <tr>
              <td>{{ e.at | date: 'd MMM y, HH:mm:ss' }}</td>
              <td>{{ e.paymentId }}</td>
              <td>{{ session.nameOf(e.userId) }}</td>
              <td>{{ e.action }}</td>
              <td>{{ e.note }}</td>
            </tr>
          } @empty {
            <tr>
              <td colspan="5">No activity yet.</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [
    `
      .page {
        max-width: 900px;
        margin: 0 auto;
        padding: 3px 2px;
      }
      table {
        width: 100%;
        border-collapse: collapse;
      }
      th,
      td {
        padding: 8px 12px;
        text-align: left;
        border-bottom: 1px solid var(--line);
      }
      .button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 42px;
        padding: 9px 20px;
        border: 0;
        border-radius: 999px;
        background: var(--ink);
        color: #fff;
        font: inherit;
        font-weight: 600;
        text-decoration: none;
        cursor: pointer;
      }
    `,
  ],
})
export class AuditLogComponent {
  readonly session = inject(SessionService);
  private readonly paymentStore = inject(PaymentStore);
  readonly entries = this.paymentStore.auditEntries;
}
