import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, extractErrorMessage } from '../../../core/auth.service';

@Component({
  selector: 'eb-admin-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="eb-admin-login-page">
      <div class="eb-admin-login-card">
        <div class="text-center mb-4">
          <div class="eb-admin-login-brand mb-3">
            <img src="/assets/images/easybus-logo.svg" alt="" class="eb-admin-login-logo" />
            <span class="eb-admin-login-wordmark">
              <span class="eb-word-easy">EASY</span><span class="eb-word-bus">BUS</span>
            </span>
          </div>
          <div class="eb-admin-login-kicker">
            <i class="fa-solid fa-shield-halved" aria-hidden="true"></i>
            <span>Administrator Portal</span>
          </div>

          @if (checkingStatus()) {
            <h1 class="h4 fw-bold mt-3 mb-1">Admin Sign In</h1>
            <p class="text-muted small mb-0">Checking console configuration...</p>
          } @else if (needsSetup()) {
            <h1 class="h4 fw-bold mt-3 mb-1">Set Up Admin Access</h1>
            <p class="text-muted small mb-0">
              No administrator password is configured yet. Create your admin password to unlock fleet, route, trip, booking, and SMS management.
            </p>
          } @else {
            <h1 class="h4 fw-bold mt-3 mb-1">Administrator Sign In</h1>
            <p class="text-muted small mb-0">
              Restricted to EasyBus operations staff. Separate from passenger accounts.
            </p>
          }
        </div>

        @if (error()) {
          <div class="alert alert-danger small py-2">{{ error() }}</div>
        }

        @if (checkingStatus()) {
          <div class="text-center py-4 text-muted">
            <i class="fa-solid fa-spinner fa-spin fa-lg mb-2" aria-hidden="true"></i>
            <div class="small">Loading Admin Console...</div>
          </div>
        } @else if (needsSetup()) {
          <form #setupForm="ngForm" (ngSubmit)="submitAdminSetup(setupForm)" novalidate>
            <div class="mb-3">
              <label for="adm-new-pass" class="eb-form-label">New Admin Password *</label>
              <div class="eb-pass-field">
                <input
                  id="adm-new-pass"
                  name="adminPassword"
                  [type]="showPassword() ? 'text' : 'password'"
                  class="eb-form-control"
                  placeholder="Minimum 8 characters"
                  [(ngModel)]="adminPassword"
                  minlength="8"
                  required
                  autocomplete="new-password"
                />
                <button
                  type="button"
                  class="eb-pass-toggle"
                  (click)="togglePassword()"
                  [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                >
                  <i class="fa-regular" [class]="showPassword() ? 'fa-eye-slash' : 'fa-eye'" aria-hidden="true"></i>
                </button>
              </div>
            </div>

            <div class="mb-4">
              <label for="adm-confirm-pass" class="eb-form-label">Confirm Password *</label>
              <input
                id="adm-confirm-pass"
                name="confirmPassword"
                [type]="showPassword() ? 'text' : 'password'"
                class="eb-form-control"
                placeholder="Re-enter admin password"
                [(ngModel)]="confirmPassword"
                required
                autocomplete="new-password"
              />
            </div>

            <button type="submit" class="eb-btn eb-btn-primary w-100" [disabled]="submitting()">
              <i class="fa-solid" [class]="submitting() ? 'fa-spinner fa-spin' : 'fa-lock-open'" aria-hidden="true"></i>
              <span>{{ submitting() ? 'Saving Password...' : 'Save Admin Password & Sign In' }}</span>
            </button>
          </form>
        } @else {
          <form #admLoginForm="ngForm" (ngSubmit)="submitAdminLogin(admLoginForm)" novalidate>
            <div class="mb-4">
              <label for="adm-pass" class="eb-form-label">Administrator Password *</label>
              <div class="eb-pass-field">
                <input
                  id="adm-pass"
                  name="adminPassword"
                  [type]="showPassword() ? 'text' : 'password'"
                  class="eb-form-control"
                  placeholder="Enter administrator password"
                  [(ngModel)]="adminPassword"
                  required
                  autocomplete="current-password"
                />
                <button
                  type="button"
                  class="eb-pass-toggle"
                  (click)="togglePassword()"
                  [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                >
                  <i class="fa-regular" [class]="showPassword() ? 'fa-eye-slash' : 'fa-eye'" aria-hidden="true"></i>
                </button>
              </div>
            </div>

            <button type="submit" class="eb-btn eb-btn-primary w-100" [disabled]="submitting()">
              <i class="fa-solid" [class]="submitting() ? 'fa-spinner fa-spin' : 'fa-right-to-bracket'" aria-hidden="true"></i>
              <span>{{ submitting() ? 'Signing in...' : 'Sign In to Admin Console' }}</span>
            </button>
          </form>
        }

        <div class="eb-admin-login-footer">
          <a routerLink="/" class="small fw-semibold">
            <i class="fa-solid fa-arrow-left me-1" aria-hidden="true"></i>
            Back to Passenger Booking Site
          </a>
          <a routerLink="/login" class="small text-muted">Customer Login</a>
        </div>
      </div>
    </section>
  `,
})
export class AdminLoginComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly checkingStatus = signal(true);
  readonly needsSetup = signal(false);
  readonly submitting = signal(false);
  readonly showPassword = signal(false);
  readonly error = signal('');

  adminPassword = '';
  confirmPassword = '';

  ngOnInit(): void {
    if (this.auth.isAdmin()) {
      void this.router.navigate(['/admin']);
      return;
    }
    this.auth.getAdminSetupStatus().subscribe({
      next: (status) => {
        this.needsSetup.set(status.needsSetup);
        this.checkingStatus.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err));
        this.checkingStatus.set(false);
      },
    });
  }

  togglePassword(): void {
    this.showPassword.update((v) => !v);
  }

  submitAdminSetup(form: NgForm): void {
    this.error.set('');
    if (form.invalid || this.adminPassword.length < 8) {
      this.error.set('Admin password must be at least 8 characters.');
      return;
    }
    if (this.adminPassword !== this.confirmPassword) {
      this.error.set('Passwords do not match.');
      return;
    }
    this.submitting.set(true);
    this.auth.setupAdmin(this.adminPassword).subscribe({
      next: () => {
        this.submitting.set(false);
        this.adminPassword = '';
        this.confirmPassword = '';
        void this.router.navigate(['/admin']);
      },
      error: (err) => {
        this.submitting.set(false);
        this.error.set(extractErrorMessage(err));
      },
    });
  }

  submitAdminLogin(form: NgForm): void {
    this.error.set('');
    if (form.invalid || !this.adminPassword) {
      this.error.set('Please enter the administrator password.');
      return;
    }
    this.submitting.set(true);
    this.auth.adminLogin(this.adminPassword).subscribe({
      next: () => {
        this.submitting.set(false);
        this.adminPassword = '';
        void this.router.navigate(['/admin']);
      },
      error: (err) => {
        this.submitting.set(false);
        this.error.set(extractErrorMessage(err));
      },
    });
  }
}
