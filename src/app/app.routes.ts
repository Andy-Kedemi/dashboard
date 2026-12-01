import { Routes } from '@angular/router';
import { ApprovalsComponent } from './approvals/approvals.component';
import { AuditLogComponent } from './audit-log/audit-log.component';
import { DashboardComponent } from './dashboard/dashboard.component';
import { authGuard } from './guards/auth.guard';
import { roleGuard } from './guards/role.guard';
import { LoginComponent } from './login/login.component';
import { AnalyticsComponent } from './analytics/analytics.component';
export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: '', component: DashboardComponent, canActivate: [authGuard] },
  {
    path: 'approvals',
    component: ApprovalsComponent,
    canActivate: [authGuard],
  },
  {
    path: 'audit',
    component: AuditLogComponent,
    canActivate: [authGuard, roleGuard('checker')],
  },
  {
    path: 'analytics',
    component: AnalyticsComponent,
    canActivate: [authGuard],
  },
  { path: '**', redirectTo: '' },
];
