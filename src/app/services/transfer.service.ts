import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, tap, throwError } from 'rxjs';
import { TransferReceipt, TransferRequest } from '../models/transfer.model';
import { PaymentStore } from '../state/payment.store';
@Injectable({ providedIn: 'root' })
export class TransferService {
  private readonly http = inject(HttpClient);
  private readonly paymentStore = inject(PaymentStore);
  submit(request: TransferRequest): Observable<TransferReceipt> {
    return this.http.post<TransferReceipt>('/api/transfers', request).pipe(
      tap((receipt) => this.paymentStore.create(receipt)),
      catchError((error: HttpErrorResponse) =>
        throwError(
          () =>
            new Error(
              error.error?.message ?? 'Something went wrong. Kindly  try again.',
            ),
        ),
      ),
    );
  }
}
