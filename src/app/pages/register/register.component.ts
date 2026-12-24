import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import Swal from 'sweetalert2';
import { AuthService, extractErrorMessage } from '../../core/auth.service';

@Component({
  selector: 'eb-register',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="eb-page-section">
      <div class="eb-container">
        <div class="mx-auto eb-card-elevated" style="max-width: 500px;">
          <h1 class="h3 fw-bold mb-1">Create your account</h1>
          <p class="text-muted small mb-4">Register once to manage all your upcoming bus tickets in one place.</p>

          @if (error()) {
            <div class="alert alert-danger">{{ error() }}</div>
          }

          <form #regForm="ngForm" (ngSubmit)="submit(regForm)" novalidate>
            <div class="mb-3">
              <label for="reg-name" class="eb-form-label">Full Name *</label>
              <input
                id="reg-name"
                name="fullName"
                type="text"
                class="eb-form-control"
                placeholder="Your full name"
                [(ngModel)]="fullName"
                #nameModel="ngModel"
                minlength="2"
                required
              />
              @if ((regForm.submitted || nameModel.touched) && nameModel.invalid) {
                <span class="eb-field-error">Full name is required.</span>
              }
            </div>

            <div class="mb-3">
              <label for="reg-mobile" class="eb-form-label">Mobile Number *</label>
              <input
                id="reg-mobile"
                name="mobile"
                type="tel"
                maxlength="10"
                class="eb-form-control eb-mono"
                placeholder="9876543210"
                [(ngModel)]="mobile"
                #mobileModel="ngModel"
                pattern="^[6-9][0-9]{9}$"
                required
              />
              @if ((regForm.submitted || mobileModel.touched) && mobileModel.invalid) {
                <span class="eb-field-error">Enter a valid 10-digit Indian mobile number.</span>
              }
            </div>

            <div class="mb-3">
              <label for="reg-email" class="eb-form-label">Email Address</label>
              <input
                id="reg-email"
                name="email"
                type="email"
                class="eb-form-control"
                placeholder="you@example.com"
                [(ngModel)]="email"
                #emailModel="ngModel"
                email
              />
              @if ((regForm.submitted || emailModel.touched) && emailModel.invalid) {
                <span class="eb-field-error">Enter a valid email address.</span>
              }
            </div>

            <div class="row g-3 mb-4">
              <div class="col-md-6">
                <label for="reg-pass" class="eb-form-label">Password *</label>
                <input
                  id="reg-pass"
                  name="password"
                  type="password"
                  class="eb-form-control"
                  placeholder="Min. 6 characters"
                  [(ngModel)]="password"
                  #passModel="ngModel"
                  minlength="6"
                  required
                />
                @if ((regForm.submitted || passModel.touched) && passModel.invalid) {
                  <span class="eb-field-error">At least 6 characters required.</span>
                }
              </div>
              <div class="col-md-6">
                <label for="reg-cpass" class="eb-form-label">Confirm Password *</label>
                <input
                  id="reg-cpass"
                  name="confirmPassword"
                  type="password"
                  class="eb-form-control"
                  placeholder="Re-enter password"
                  [(ngModel)]="confirmPassword"
                  #cpassModel="ngModel"
                  required
                />
                @if ((regForm.submitted || cpassModel.touched) && password !== confirmPassword) {
                  <span class="eb-field-error">Passwords must match.</span>
                }
              </div>
            </div>

            <button type="submit" class="eb-btn eb-btn-primary w-100 mb-3" [disabled]="submitting()">
              <i class="fa-solid fa-user-plus" aria-hidden="true"></i>
              <span>{{ submitting() ? 'Creating Account...' : 'Register' }}</span>
            </button>
          </form>

          <div class="text-center small text-muted pt-3 border-top">
            Already registered? <a routerLink="/login" class="fw-semibold">Sign in</a>
          </div>
        </div>
      </div>
    </section>
  `,
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  fullName = '';
  mobile = '';
  email = '';
  password = '';
  confirmPassword = '';

  readonly submitting = signal(false);
  readonly error = signal('');

  submit(form: NgForm): void {
    this.error.set('');
    if (form.invalid) return;
    if (this.password !== this.confirmPassword) {
      this.error.set('Passwords do not match.');
      return;
    }
    this.submitting.set(true);
    this.auth
      .register({
        fullName: this.fullName.trim(),
        mobile: this.mobile.trim(),
        email: this.email.trim() || undefined,
        password: this.password,
      })
      .subscribe({
        next: () => {
          this.submitting.set(false);
          void Swal.fire({
            icon: 'success',
            title: 'Account Created',
            text: 'Welcome to EasyBus! You are now signed in.',
            confirmButtonColor: '#0B1F3A',
          });
          void this.router.navigate(['/my-bookings']);
        },
        error: (err) => {
          this.submitting.set(false);
          this.error.set(extractErrorMessage(err));
        },
      });
  }
}
