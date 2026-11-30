import { Injectable } from '@angular/core';
import { Observable, of, switchMap, throwError, timer } from 'rxjs';
import { TransferReceipt, TransferRequest } from '../models/transfer.model';

@Injectable({ providedIn: 'root' })
export class TransferService {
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
    );
  }
}
