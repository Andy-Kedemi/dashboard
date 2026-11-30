import { Injectable, computed, signal } from '@angular/core';
import { User } from '../models/payment.model';

const USERS: User[] = [
  { id: 'u-amina', name: 'Andy Mugata', role: 'maker' },
  { id: 'u-brian', name: 'Felix Mwangi', role: 'checker' },
  { id: 'u-grace', name: 'Mercy Mwelu', role: 'checker' },
];

@Injectable({ providedIn: 'root' })
export class SessionService {
  readonly users = USERS;
  private readonly currentId = signal(USERS[0].id);

  readonly user = computed(
    () => this.users.find((u) => u.id === this.currentId())!,
  );

  switchTo(id: string): void {
    this.currentId.set(id);
  }

  nameOf(id: string): string {
    return this.users.find((u) => u.id === id)?.name ?? id;
  }
}
