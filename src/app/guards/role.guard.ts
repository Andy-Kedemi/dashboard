import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Role } from '../models/payment.model';
import { SessionService } from '../services/session.service';

/** Only the listed roles may open the route. Everyone else goes home. */
export const roleGuard =
  (...roles: Role[]): CanActivateFn =>
  () => {
    const session = inject(SessionService);
    const router = inject(Router);
    const role = session.user()?.role;

    return role && roles.includes(role) ? true : router.createUrlTree(['/']);
  };
