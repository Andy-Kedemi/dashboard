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
      <a routerLink="/">Back to accounts</a>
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
        padding: 32px 20px;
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
    `,
  ],
})
export class AuditLogComponent {
  readonly session = inject(SessionService);
  private readonly paymentStore = inject(PaymentStore);
  readonly entries = this.paymentStore.auditEntries;
}
