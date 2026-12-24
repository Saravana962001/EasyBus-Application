import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from './core/auth.service';
import { LoadingService } from './core/loading.service';

@Component({
  selector: 'eb-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (loading.isLoading()) {
      <div class="eb-loading-bar" aria-label="Loading"></div>
    }

    @if (!isAdminRoute()) {
      <header class="eb-navbar">
        <div class="eb-navbar-inner">
          <a routerLink="/" class="eb-brand eb-logo-lockup" (click)="closeMobileMenu()" aria-label="EasyBus Home">
            <img src="/assets/images/easybus-logo.svg" alt="" class="eb-logo-svg" />
            <span class="eb-logo-text">
              <span class="eb-logo-main">
                <span class="eb-word-easy">EASY</span><span class="eb-word-bus">BUS</span>
              </span>
            </span>
          </a>

          <nav class="eb-nav-links" aria-label="Primary navigation">
            <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" class="eb-nav-link">Home</a>
            <a routerLink="/search" routerLinkActive="active" class="eb-nav-link">Search Bus</a>
            <a routerLink="/my-bookings" routerLinkActive="active" class="eb-nav-link">My Bookings</a>
            <a routerLink="/contact" routerLinkActive="active" class="eb-nav-link">Contact Us</a>
          </nav>

          <div class="eb-nav-action desktop-only">
            <a [routerLink]="auth.isAdmin() ? '/admin' : '/admin/login'" class="eb-nav-admin-link">
              <i class="fa-solid fa-shield-halved" aria-hidden="true"></i>
              <span>{{ auth.isAdmin() ? 'Admin Console' : 'Admin Login' }}</span>
            </a>

            @if (!auth.isAuthenticated()) {
              <a routerLink="/login" class="eb-btn eb-btn-primary eb-btn-sm">Login / Register</a>
            } @else {
              <button type="button" class="eb-btn eb-btn-outline eb-btn-sm" (click)="logout()">
                <i class="fa-regular fa-user" aria-hidden="true"></i>
                <span>{{ auth.userName() }}</span>
                <span class="text-muted">&middot;</span>
                <span>Sign out</span>
              </button>
            }
          </div>

          <button
            type="button"
            class="eb-mobile-toggle"
            (click)="toggleMobileMenu()"
            aria-label="Toggle navigation"
            [attr.aria-expanded]="mobileMenuOpen()"
          >
            <i class="fa-solid" [class]="mobileMenuOpen() ? 'fa-xmark' : 'fa-bars'" aria-hidden="true"></i>
          </button>
        </div>

        @if (mobileMenuOpen()) {
          <div class="eb-mobile-drawer d-lg-none">
            <a routerLink="/" (click)="closeMobileMenu()">Home</a>
            <a routerLink="/search" (click)="closeMobileMenu()">Search Bus</a>
            <a routerLink="/my-bookings" (click)="closeMobileMenu()">My Bookings</a>
            <a routerLink="/contact" (click)="closeMobileMenu()">Contact Us</a>
            <a [routerLink]="auth.isAdmin() ? '/admin' : '/admin/login'" (click)="closeMobileMenu()">
              <i class="fa-solid fa-shield-halved me-1" aria-hidden="true"></i>
              {{ auth.isAdmin() ? 'Admin Console' : 'Admin Login' }}
            </a>
            <div class="pt-3">
              @if (!auth.isAuthenticated()) {
                <a routerLink="/login" class="eb-btn eb-btn-primary w-100" (click)="closeMobileMenu()">
                  Login / Register
                </a>
              } @else {
                <button type="button" class="eb-btn eb-btn-outline w-100" (click)="logout(); closeMobileMenu()">
                  Sign out ({{ auth.userName() }})
                </button>
              }
            </div>
          </div>
        }
      </header>
    } @else if (!isAdminLoginRoute()) {
      <header class="eb-admin-topbar">
        <div class="eb-admin-topbar-inner">
          <div class="d-flex align-items-center gap-3">
            <a routerLink="/admin" class="eb-admin-topbar-brand">
              <img src="/assets/images/easybus-logo.svg" alt="" class="eb-admin-topbar-logo" />
              <span class="eb-admin-topbar-wordmark">
                <span class="eb-word-easy">EASY</span><span class="eb-word-bus">BUS</span>
              </span>
            </a>
            <span class="eb-admin-topbar-sep" aria-hidden="true"></span>
            <span class="eb-admin-topbar-label">
              <i class="fa-solid fa-shield-halved me-1" aria-hidden="true"></i>
              Admin Console
            </span>
          </div>

          <div class="d-flex align-items-center gap-3">
            <a routerLink="/" class="eb-admin-topbar-link">
              <i class="fa-solid fa-arrow-up-right-from-square me-1" aria-hidden="true"></i>
              <span class="d-none d-sm-inline">Passenger Site</span>
            </a>
            <button type="button" class="eb-btn eb-btn-outline eb-btn-sm" (click)="adminLogout()">
              <i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i>
              <span>Admin Sign Out</span>
            </button>
          </div>
        </div>
      </header>
    }

    <main>
      <router-outlet />
    </main>

    @if (!isAdminRoute()) {
      <footer class="eb-footer">
        <div class="eb-container">
          <div class="row g-4 align-items-start">
            <div class="col-md-5">
              <div class="eb-brand eb-logo-lockup eb-logo-lockup-footer mb-2">
                <img src="/assets/images/easybus-logo.svg" alt="" class="eb-logo-svg" />
                <span class="eb-logo-text">
                  <span class="eb-logo-main">
                    <span class="eb-word-easy">EASY</span><span class="eb-word-bus">BUS</span>
                  </span>
                  <span class="eb-logo-sub">TRANSPORT</span>
                </span>
              </div>
              <p class="mb-0 text-muted" style="max-width: 360px;">
                Intercity bus booking with 60-seat interactive coach maps, instant SMS confirmations, and 15-minute pickup reminders.
              </p>
            </div>
            <div class="col-6 col-md-3">
              <div class="fw-semibold text-dark mb-2">Passenger Links</div>
              <div class="d-flex flex-column gap-1">
                <a routerLink="/">Home</a>
                <a routerLink="/search">Search Buses</a>
                <a routerLink="/my-bookings">My Bookings</a>
                <a routerLink="/login">Customer Login</a>
              </div>
            </div>
            <div class="col-6 col-md-4">
              <div class="fw-semibold text-dark mb-2">Support &amp; Operations</div>
              <div class="d-flex flex-column gap-1">
                <span>24x7 Desk: +91 44 2810 4500</span>
                <span>support&#64;easybus.com</span>
                <a [routerLink]="auth.isAdmin() ? '/admin' : '/admin/login'">Admin Login</a>
              </div>
            </div>
          </div>
          <div class="mt-4 pt-3 border-top d-flex flex-wrap justify-content-between gap-2 text-muted small">
            <span>&copy; 2026 EasyBus Travels Pvt. Ltd. All rights reserved.</span>
            <span>All coaches configured with 60 seats (2+2 layout).</span>
          </div>
        </div>
      </footer>
    }
  `,
})
export class AppComponent {
  readonly auth = inject(AuthService);
  readonly loading = inject(LoadingService);
  private readonly router = inject(Router);

  readonly mobileMenuOpen = signal(false);
  readonly isAdminRoute = signal(false);
  readonly isAdminLoginRoute = signal(false);

  constructor() {
    this.syncRouteFlags(this.router.url);
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => {
        this.syncRouteFlags(e.urlAfterRedirects);
        this.mobileMenuOpen.set(false);
      });
  }

  private syncRouteFlags(url: string): void {
    const clean = url.split('?')[0];
    this.isAdminRoute.set(clean.startsWith('/admin'));
    this.isAdminLoginRoute.set(clean === '/admin/login');
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  logout(): void {
    const wasAdmin = this.auth.isAdmin();
    this.auth.logout();
    void this.router.navigateByUrl(wasAdmin ? '/admin/login' : '/');
  }

  adminLogout(): void {
    this.auth.logout();
    void this.router.navigate(['/admin/login']);
  }
}
