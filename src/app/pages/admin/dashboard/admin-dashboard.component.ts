import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminService } from '../../../core/admin.service';
import { extractErrorMessage } from '../../../core/auth.service';
import { AdminDashboardResponse } from '../../../models/easybus.models';
import { AdminSidebarComponent } from '../../../shared/admin-sidebar.component';

@Component({
  selector: 'eb-admin-dashboard',
  standalone: true,
  imports: [RouterLink, AdminSidebarComponent],
  template: `
    <div class="eb-admin-layout">
      <eb-admin-sidebar />

      <section class="eb-admin-main">
        <div class="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
          <div>
            <h1 class="h3 fw-bold mb-1">Admin Dashboard</h1>
            <p class="text-muted small mb-0">Fleet utilization, bookings, upcoming departures, and revenue overview.</p>
          </div>
          <div class="d-flex flex-wrap gap-2">
            <a routerLink="/admin/buses" class="eb-btn eb-btn-outline eb-btn-sm">Manage Buses</a>
            <a routerLink="/admin/trips" class="eb-btn eb-btn-primary eb-btn-sm">Schedule Trip</a>
          </div>
        </div>

        @if (error()) {
          <div class="alert alert-danger">{{ error() }}</div>
        }

        @if (dashboard(); as d) {
          <div class="row g-3 mb-4">
            <div class="col-6 col-md-4 col-xl-2">
              <div class="eb-kpi-card">
                <div class="eb-kpi-label">Total Buses</div>
                <div class="eb-kpi-value">{{ d.summary.totalBuses }}</div>
              </div>
            </div>
            <div class="col-6 col-md-4 col-xl-2">
              <div class="eb-kpi-card">
                <div class="eb-kpi-label">Total Trips</div>
                <div class="eb-kpi-value">{{ d.summary.totalTrips }}</div>
              </div>
            </div>
            <div class="col-6 col-md-4 col-xl-2">
              <div class="eb-kpi-card">
                <div class="eb-kpi-label">Total Bookings</div>
                <div class="eb-kpi-value">{{ d.summary.totalBookings }}</div>
              </div>
            </div>
            <div class="col-6 col-md-4 col-xl-2">
              <div class="eb-kpi-card">
                <div class="eb-kpi-label">Available Seats</div>
                <div class="eb-kpi-value text-success">{{ d.summary.availableSeats }}</div>
              </div>
            </div>
            <div class="col-6 col-md-4 col-xl-2">
              <div class="eb-kpi-card">
                <div class="eb-kpi-label">Booked Seats</div>
                <div class="eb-kpi-value text-danger">{{ d.summary.bookedSeats }}</div>
              </div>
            </div>
            <div class="col-6 col-md-4 col-xl-2">
              <div class="eb-kpi-card">
                <div class="eb-kpi-label">Total Revenue</div>
                <div class="eb-kpi-value text-primary">&#8377;{{ d.summary.totalRevenue }}</div>
              </div>
            </div>
          </div>

          <div class="row g-4 mb-4">
            <div class="col-lg-8">
              <div class="eb-card h-100">
                <h2 class="h6 fw-bold mb-3">Revenue by Route</h2>
                @for (stat of d.routeStats; track stat.routeLabel) {
                  <div class="eb-bar-row">
                    <span class="text-truncate" [title]="stat.routeLabel">{{ stat.routeLabel }}</span>
                    <div class="eb-bar-track">
                      <div class="eb-bar-fill" [style.width.%]="stat.percent"></div>
                    </div>
                    <span class="text-end fw-semibold eb-num">&#8377;{{ stat.revenue }}</span>
                  </div>
                }
                @if (d.routeStats.length === 0) {
                  <p class="small text-muted mb-0">No confirmed booking revenue recorded yet.</p>
                }
              </div>
            </div>
            <div class="col-lg-4">
              <div class="eb-card h-100">
                <h2 class="h6 fw-bold mb-3">Quick Actions</h2>
                <div class="d-grid gap-2">
                  <a routerLink="/admin/buses" class="eb-btn eb-btn-outline justify-content-start">
                    <i class="fa-solid fa-bus" aria-hidden="true"></i> Add / Edit Buses
                  </a>
                  <a routerLink="/admin/routes" class="eb-btn eb-btn-outline justify-content-start">
                    <i class="fa-solid fa-route" aria-hidden="true"></i> Manage Routes
                  </a>
                  <a routerLink="/admin/trips" class="eb-btn eb-btn-outline justify-content-start">
                    <i class="fa-solid fa-calendar-plus" aria-hidden="true"></i> Schedule New Trip
                  </a>
                  <a routerLink="/admin/bookings" class="eb-btn eb-btn-outline justify-content-start">
                    <i class="fa-solid fa-ticket" aria-hidden="true"></i> View All Bookings
                  </a>
                  <a routerLink="/admin/sms-history" class="eb-btn eb-btn-outline justify-content-start">
                    <i class="fa-solid fa-comment-sms" aria-hidden="true"></i> Check SMS Logs
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div class="mb-4">
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h2 class="h6 fw-bold mb-0">Recent Bookings</h2>
              <a routerLink="/admin/bookings" class="small fw-semibold">View all &rarr;</a>
            </div>
            <div class="eb-table-wrap">
              <table class="eb-table">
                <thead>
                  <tr>
                    <th>Booking ID</th>
                    <th>Customer</th>
                    <th>Route</th>
                    <th>Seats</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  @for (b of d.recentBookings; track b.id) {
                    <tr>
                      <td class="eb-mono fw-semibold">{{ b.id }}</td>
                      <td>{{ b.customerName }}</td>
                      <td>{{ b.pickupLocation }} &rarr; {{ b.destination }}</td>
                      <td class="eb-mono">{{ b.seats.join(', ') }}</td>
                      <td class="eb-num fw-semibold">&#8377;{{ b.totalAmount }}</td>
                      <td>
                        <span class="eb-status" [class]="b.status === 'Confirmed' ? 'eb-status-confirmed' : 'eb-status-cancelled'">
                          {{ b.status }}
                        </span>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <div class="d-flex justify-content-between align-items-center mb-2">
              <h2 class="h6 fw-bold mb-0">Upcoming Trips</h2>
              <a routerLink="/admin/trips" class="small fw-semibold">Manage trips &rarr;</a>
            </div>
            <div class="eb-table-wrap">
              <table class="eb-table">
                <thead>
                  <tr>
                    <th>Bus</th>
                    <th>Route</th>
                    <th>Date</th>
                    <th>Departure</th>
                    <th>Available</th>
                    <th>Price</th>
                  </tr>
                </thead>
                <tbody>
                  @for (t of d.upcomingTrips; track t.id) {
                    <tr>
                      <td class="fw-semibold">{{ t.busName }}</td>
                      <td>{{ t.pickupLocation }} &rarr; {{ t.destination }}</td>
                      <td class="eb-num">{{ t.travelDate }}</td>
                      <td class="eb-num">{{ t.departureTime }}</td>
                      <td class="eb-num text-success fw-semibold">{{ t.availableSeats }} / 60</td>
                      <td class="eb-num">&#8377;{{ t.ticketPrice }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }
      </section>
    </div>
  `,
})
export class AdminDashboardComponent implements OnInit {
  private readonly adminService = inject(AdminService);

  readonly error = signal('');
  readonly dashboard = signal<AdminDashboardResponse | null>(null);

  ngOnInit(): void {
    this.adminService.getDashboard().subscribe({
      next: (data) => this.dashboard.set(data),
      error: (err) => this.error.set(extractErrorMessage(err)),
    });
  }
}
