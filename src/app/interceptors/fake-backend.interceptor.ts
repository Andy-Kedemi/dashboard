import {
  HttpErrorResponse,
  HttpEvent,
  HttpInterceptorFn,
  HttpResponse,
} from '@angular/common/http';
import { Observable, delay, mergeMap, of, throwError, timer } from 'rxjs';
import { TransferReceipt, TransferRequest } from '../models/transfer.model';
import { STAFF } from '../services/session.service';

const PASSWORDS: Record<string, string> = {
  'u-mugata': 'Maker#123',
  'u-felix': 'Checker#123',
  'u-mercy': 'Checker#456',
};
export const fakeBackendInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);

  const reply = (
    status: number,
    body: unknown,
  ): Observable<HttpEvent<unknown>> =>
    status < 400
      ? of(new HttpResponse({ status, body })).pipe(delay(600))
      : timer(600).pipe(
          mergeMap(() =>
            throwError(
              () =>
                new HttpErrorResponse({ status, error: body, url: req.url }),
            ),
          ),
        );

  if (req.url === '/api/login' && req.method === 'POST') {
    const { username, password } = req.body as {
      username: string;
      password: string;
    };
    const normalizedUsername = username.trim().toLowerCase();
    const user = STAFF.find(
      (u) => u.id === `u-${normalizedUsername}`,
    );
    if (!user || PASSWORDS[user.id] !== password) {
      return reply(401, { message: 'Wrong username or password.' });
    }
    return reply(200, { token: `mock-token.${user.id}`, user });
  }

  // Everything below needs a token.
  const token = req.headers.get('Authorization')?.replace('Bearer ', '');
  if (!token?.startsWith('mock-token.')) {
    return reply(401, { message: 'Please sign in again.' });
  }

  if (req.url === '/api/transfers' && req.method === 'POST') {
    const request = req.body as TransferRequest;
    if (request.recipientAccount === '0000000000') {
      return reply(404, {
        message:
          'Recipient account was not found. Check the number and try again.',
      });
    }
    const receipt: TransferReceipt = {
      reference: `TRX-${Date.now().toString().slice(-8)}`,
      completedAt: new Date().toISOString(),
      request,
    };
    return reply(201, receipt);
  }

  return reply(404, { message: 'Not found.' });
};
