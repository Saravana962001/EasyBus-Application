import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'eb-admin-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <aside class="eb-admin-sidebar">
      <div>
        <div class="eb-admin-sidebar-title">EasyBus Operations</div>
        <nav class="eb-admin-nav" aria-label="Admin navigation">
          <a routerLink="/admin" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">
            <i class="fa-solid fa-gauge" aria-hidden="true"></i> Dashboard
          </a>
          <a routerLink="/admin/buses" routerLinkActive="active">
            <i class="fa-solid fa-bus" aria-hidden="true"></i> Buses
          </a>
          <a routerLink="/admin/routes" routerLinkActive="active">
            <i class="fa-solid fa-route" aria-hidden="true"></i> Routes
          </a>
          <a routerLink="/admin/trips" routerLinkActive="active">
            <i class="fa-solid fa-calendar-days" aria-hidden="true"></i> Trips
          </a>
          <a routerLink="/admin/bookings" routerLinkActive="active">
            <i class="fa-solid fa-ticket" aria-hidden="true"></i> Bookings
          </a>
          <a routerLink="/admin/sms-history" routerLinkActive="active">
            <i class="fa-solid fa-comment-sms" aria-hidden="true"></i> SMS History
          </a>
        </nav>
      </div>

      <div class="eb-admin-sidebar-footer">
        <a routerLink="/" class="eb-admin-side-util">
          <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i> Passenger Site
        </a>
        <button type="button" class="eb-admin-side-util eb-admin-signout-btn" (click)="signOut()">
          <i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i> Sign Out
        </button>
      </div>
    </aside>
  `,
})
export class AdminSidebarComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  signOut(): void {
    this.auth.logout();
    void this.router.navigate(['/admin/login']);
  }
}
