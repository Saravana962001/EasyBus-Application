import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, extractErrorMessage } from '../../core/auth.service';

@Component({
  selector: 'eb-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="eb-page-section">
      <div class="eb-container">
        <div class="mx-auto eb-card-elevated" style="max-width: 460px;">
          <h1 class="h3 fw-bold mb-1">Sign in to EasyBus</h1>
          <p class="text-muted small mb-4">Access your booking history, boarding slips, and faster checkout.</p>

          @if (error()) {
            <div class="alert alert-danger">{{ error() }}</div>
          }

          <form #loginForm="ngForm" (ngSubmit)="submit(loginForm)" novalidate>
            <div class="mb-3">
              <label for="login-mobile" class="eb-form-label">Mobile Number *</label>
              <input
                id="login-mobile"
                name="mobile"
                type="tel"
                maxlength="10"
                class="eb-form-control eb-mono"
                placeholder="10-digit Indian mobile"
                [(ngModel)]="mobile"
                #mobileModel="ngModel"
                pattern="^[6-9][0-9]{9}$"
                required
              />
              @if ((loginForm.submitted || mobileModel.touched) && mobileModel.invalid) {
                <span class="eb-field-error">Enter a valid 10-digit Indian mobile number.</span>
              }
            </div>

            <div class="mb-4">
              <label for="login-password" class="eb-form-label">Password *</label>
              <input
                id="login-password"
                name="password"
                type="password"
                class="eb-form-control"
                placeholder="Enter your password"
                [(ngModel)]="password"
                #passwordModel="ngModel"
                required
              />
              @if ((loginForm.submitted || passwordModel.touched) && passwordModel.invalid) {
                <span class="eb-field-error">Password is required.</span>
              }
            </div>

            <button type="submit" class="eb-btn eb-btn-primary w-100 mb-3" [disabled]="submitting()">
              <i class="fa-solid fa-right-to-bracket" aria-hidden="true"></i>
              <span>{{ submitting() ? 'Signing in...' : 'Sign In' }}</span>
            </button>
          </form>

          <div class="text-center small text-muted pt-3 border-top d-flex flex-column gap-2">
            <div>New to EasyBus? <a routerLink="/register" class="fw-semibold">Create an account</a></div>
            <div>
              Administrator?
              <a routerLink="/admin/login" class="fw-semibold">Sign in at Admin Portal &rarr;</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  mobile = '';
  password = '';
  readonly submitting = signal(false);
  readonly error = signal('');

  submit(form: NgForm): void {
    this.error.set('');
    if (form.invalid) return;
    this.submitting.set(true);
    this.auth.login({ mobile: this.mobile.trim(), password: this.password }).subscribe({
      next: () => {
        this.submitting.set(false);
        void this.router.navigate(['/my-bookings']);
      },
      error: (err) => {
        this.submitting.set(false);
        this.error.set(extractErrorMessage(err));
      },
    });
  }
}
