import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { User } from '../models/payment.model';

/** The staff directory. Used to show names next to ids. */
export const STAFF: User[] = [
  { id: 'u-mugata', name: 'Andy Mugata', role: 'maker' },
  { id: 'u-felix', name: 'Felix Mwangi', role: 'checker' },
  { id: 'u-mercy', name: 'Mercy Mwelu', role: 'checker' },
];

interface Session {
  token: string;
  user: User;
}

const STORAGE_KEY = 'bank.session';

@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly users = STAFF;

  private readonly state = signal<Session | null>(this.restore());
  readonly user = computed(() => this.state()?.user ?? null);
  readonly token = computed(() => this.state()?.token ?? null);
  readonly isLoggedIn = computed(() => this.state() !== null);
  readonly isChecker = computed(() => this.user()?.role === 'checker');

  login(username: string, password: string): Observable<Session> {
    return this.http.post<Session>('/api/login', { username, password }).pipe(
      tap((session) => {
        this.state.set(session);
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
      }),
    );
  }

  logout(): void {
    this.state.set(null);
    sessionStorage.removeItem(STORAGE_KEY);
    this.router.navigate(['/login']);
  }

  nameOf(id: string): string {
    return this.users.find((u) => u.id === id)?.name ?? id;
  }

  private restore(): Session | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      return null;
    }
  }
}
