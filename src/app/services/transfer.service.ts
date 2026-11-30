import { Injectable, inject } from '@angular/core';
import { Observable, of, switchMap, tap, throwError, timer } from 'rxjs';
import { TransferReceipt, TransferRequest } from '../models/transfer.model';
import { AccountService } from './accounts.service';

@Injectable({ providedIn: 'root' })
export class TransferService {
  private readonly accountService = inject(AccountService);

  submit(request: TransferRequest): Observable<TransferReceipt> {
    return timer(800).pipe(
      switchMap(() =>
        request.recipientAccount === '0000000000'
          ? throwError(
              () =>
                new Error(
                  'Recipient account was not found. Check the number and try again.',
                ),
            )
          : of<TransferReceipt>({
              reference: `TRX-${Date.now().toString().slice(-8)}`,
              completedAt: new Date().toISOString(),
              request,
            }),
      ),
      tap((receipt) => this.accountService.applyTransfer(receipt)),
    );
  }
}
