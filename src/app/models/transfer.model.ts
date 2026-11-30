export interface TransferRequest {
  fromAccountId: string;
  recipientAccount: string;
  amount: number;
  note: string;
}

export interface TransferReceipt {
  reference: string;
  completedAt: string;
  request: TransferRequest;
}
