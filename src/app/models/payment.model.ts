import { TransferRequest } from './transfer.model';

export type Role = 'maker' | 'checker';

export interface User {
  id: string;
  name: string;
  role: Role;
}

export type PaymentStatus = 'pending' | 'approved' | 'rejected';

export interface AuditEntry {
  at: string;
  userId: string;
  action: 'created' | 'approved' | 'rejected';
  note?: string;
}

export interface Payment {
  id: string;
  request: TransferRequest;
  makerId: string;
  status: PaymentStatus;
  createdAt: string;
  decidedAt?: string;
  approvals: string[];
  requiredApprovals: number;
  audit: AuditEntry[];
}
