import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { AdminSetupStatus, AuthResponse, AuthUser } from '../models/easybus.models';

/**
 * Holds the verified Bearer session token strictly in JS memory
 * (never persisted in localStorage or sessionStorage).
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = '/api';

  private readonly _token = signal<string | null>(null);
  private readonly _user = signal<AuthUser | null>(null);

  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._user() && this._token()));
  readonly isAdmin = computed(
    () => Boolean(this._user()?.role === 'admin' && this._token())
  );
  readonly userName = computed(() => {
    const u = this._user();
    if (!u) return '';
    return u.role === 'admin' ? 'Admin' : u.fullName || u.name || 'Account';
  });

  getToken(): string | null {
    return this._token();
  }

  clearSession(): void {
    this._user.set(null);
    this._token.set(null);
  }

  private setSession(token: string, user: AuthUser): void {
    this._token.set(token);
    this._user.set(user);
  }

  register(payload: {
    fullName: string;
    mobile: string;
    email?: string;
    password: string;
  }): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiBase}/auth/register`, payload)
      .pipe(tap((res) => this.setSession(res.token, res.user)));
  }

  login(credentials: { mobile: string; password: string }): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiBase}/auth/login`, credentials)
      .pipe(tap((res) => this.setSession(res.token, res.user)));
  }

  getAdminSetupStatus(): Observable<AdminSetupStatus> {
    return this.http.get<AdminSetupStatus>(`${this.apiBase}/admin/setup-status`);
  }

  setupAdmin(password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiBase}/admin/setup`, { password })
      .pipe(tap((res) => this.setSession(res.token, res.user)));
  }

  adminLogin(password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiBase}/admin/login`, { password })
      .pipe(tap((res) => this.setSession(res.token, res.user)));
  }

  logout(): void {
    const hadToken = Boolean(this._token());
    this.clearSession();
    if (hadToken) {
      this.http.post(`${this.apiBase}/auth/logout`, {}).subscribe({
        error: () => {
          /* ignore network errors on logout */
        },
      });
    }
  }
}

export function extractErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof HttpErrorResponse) {
    if (typeof err.error?.message === 'string' && err.error.message.trim()) {
      return err.error.message;
    }
    if (err.status === 0) {
      return 'Unable to reach the EasyBus server. Please check your connection.';
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}
