import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { Account } from '../models/account.model';

/** Group-level rules that need more than one field. */
export function transferRules(getAccounts: () => Account[]): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const fromId = group.get('fromAccountId')?.value;
    const recipient = group.get('recipientAccount')?.value;
    const amount = group.get('amount')?.value;

    const account = getAccounts().find((a) => a.id === fromId);
    if (!account) return null;

    const errors: ValidationErrors = {};
    if (recipient && recipient === account.number) {
      errors['sameAccount'] = true;
    }
    if (typeof amount === 'number' && amount > account.availableBalance) {
      errors['insufficientFunds'] = { available: account.availableBalance };
    }
    return Object.keys(errors).length ? errors : null;
  };
}
