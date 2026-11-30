import { Routes } from '@angular/router';
import { DashboardComponent } from './dashboard/dashboard.component';
import { ApprovalsComponent } from './approvals/approvals.component';

export const routes: Routes = [
  { path: '', component: DashboardComponent },
  { path: 'approvals', component: ApprovalsComponent },
];
