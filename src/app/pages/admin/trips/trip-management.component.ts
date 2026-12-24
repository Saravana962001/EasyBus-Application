import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import Swal from 'sweetalert2';
import { AdminService } from '../../../core/admin.service';
import { extractErrorMessage } from '../../../core/auth.service';
import { Bus, RouteRecord, Trip, TripStatus } from '../../../models/easybus.models';
import { AdminSidebarComponent } from '../../../shared/admin-sidebar.component';

@Component({
  selector: 'eb-trip-management',
  standalone: true,
  imports: [FormsModule, AdminSidebarComponent],
  template: `
    <div class="eb-admin-layout">
      <eb-admin-sidebar />

      <section class="eb-admin-main">
        <h1 class="h3 fw-bold mb-1">Trip Management</h1>
        <p class="text-muted small mb-4">Assign buses to routes, set departure schedules, ticket prices, and trip statuses.</p>

        @if (error()) {
          <div class="alert alert-danger">{{ error() }}</div>
        }

        <div class="eb-card mb-4">
          <h2 class="h6 fw-bold mb-3">{{ editingId() ? 'Edit Trip' : 'Schedule New Trip' }}</h2>
          <form #tripForm="ngForm" (ngSubmit)="saveTrip(tripForm)" novalidate>
            <div class="row g-3 align-items-end">
              <div class="col-md-3">
                <label class="eb-form-label">Bus *</label>
                <select name="busId" class="eb-form-control" [(ngModel)]="busId" required>
                  @for (b of buses(); track b.id) {
                    <option [value]="b.id">{{ b.busName }} ({{ b.busNumber }})</option>
                  }
                </select>
              </div>
              <div class="col-md-3">
                <label class="eb-form-label">Route *</label>
                <select name="routeId" class="eb-form-control" [(ngModel)]="routeId" required>
                  @for (r of routes(); track r.id) {
                    <option [value]="r.id">{{ r.pickupLocation }} &rarr; {{ r.destination }}</option>
                  }
                </select>
              </div>
              <div class="col-md-2">
                <label class="eb-form-label">Travel Date *</label>
                <input name="travelDate" type="date" class="eb-form-control eb-num" [(ngModel)]="travelDate" required />
              </div>
              <div class="col-md-2">
                <label class="eb-form-label">Departure *</label>
                <input name="departureTime" type="time" class="eb-form-control eb-num" [(ngModel)]="departureTime" required />
              </div>
              <div class="col-md-2">
                <label class="eb-form-label">Arrival *</label>
                <input name="arrivalTime" type="time" class="eb-form-control eb-num" [(ngModel)]="arrivalTime" required />
              </div>
              <div class="col-md-2">
                <label class="eb-form-label">Ticket Price (&#8377;) *</label>
                <input name="ticketPrice" type="number" min="100" class="eb-form-control eb-num" [(ngModel)]="ticketPrice" required />
              </div>
              <div class="col-md-2">
                <label class="eb-form-label">Trip Status</label>
                <select name="status" class="eb-form-control" [(ngModel)]="status">
                  @for (s of statuses; track s) {
                    <option [value]="s">{{ s }}</option>
                  }
                </select>
              </div>
              <div class="col-md-3 d-flex gap-2">
                <button type="submit" class="eb-btn eb-btn-primary" style="min-height:44px" [disabled]="saving()">
                  {{ editingId() ? 'Update Trip' : 'Schedule Trip' }}
                </button>
                @if (editingId()) {
                  <button type="button" class="eb-btn eb-btn-outline" (click)="resetForm()">Cancel</button>
                }
              </div>
            </div>
          </form>
        </div>

        <div class="eb-table-wrap">
          <table class="eb-table">
            <thead>
              <tr>
                <th>Trip ID</th>
                <th>Bus</th>
                <th>Route</th>
                <th>Date</th>
                <th>Time</th>
                <th>Available</th>
                <th>Price</th>
                <th>Status</th>
                <th class="text-end">Action</th>
              </tr>
            </thead>
            <tbody>
              @for (t of trips(); track t.id) {
                <tr>
                  <td class="eb-mono small text-muted">{{ t.id }}</td>
                  <td class="fw-semibold">{{ t.busName }}</td>
                  <td>{{ t.pickupLocation }} &rarr; {{ t.destination }}</td>
                  <td class="eb-num">{{ t.travelDate }}</td>
                  <td class="eb-num">{{ t.departureTime }} – {{ t.arrivalTime }}</td>
                  <td class="eb-num">{{ t.availableSeats }} / 60</td>
                  <td class="eb-num fw-semibold">&#8377;{{ t.ticketPrice }}</td>
                  <td>
                    <span class="eb-status" [class]="t.status === 'Scheduled' ? 'eb-status-scheduled' : (t.status === 'Cancelled' ? 'eb-status-cancelled' : 'eb-status-pending')">
                      {{ t.status }}
                    </span>
                  </td>
                  <td class="text-end">
                    <button type="button" class="eb-btn eb-btn-outline eb-btn-sm" (click)="editTrip(t)">Edit</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
})
export class TripManagementComponent implements OnInit {
  private readonly adminService = inject(AdminService);

  readonly statuses: TripStatus[] = ['Scheduled', 'Departed', 'Completed', 'Cancelled'];
  readonly trips = signal<Trip[]>([]);
  readonly buses = signal<Bus[]>([]);
  readonly routes = signal<RouteRecord[]>([]);
  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly error = signal('');

  busId = '';
  routeId = '';
  travelDate = '';
  departureTime = '08:00';
  arrivalTime = '14:30';
  ticketPrice = 750;
  status: TripStatus = 'Scheduled';

  ngOnInit(): void {
    const today = new Date();
    this.travelDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    this.loadTrips();
  }

  loadTrips(): void {
    this.adminService.getTrips().subscribe({
      next: (data) => {
        this.trips.set(data.trips || []);
        this.buses.set(data.buses || []);
        this.routes.set(data.routes || []);
        if (!this.busId && data.buses?.length) this.busId = data.buses[0].id;
        if (!this.routeId && data.routes?.length) this.routeId = data.routes[0].id;
      },
      error: (err) => this.error.set(extractErrorMessage(err)),
    });
  }

  resetForm(): void {
    this.editingId.set(null);
    this.busId = this.buses()[0]?.id || '';
    this.routeId = this.routes()[0]?.id || '';
    this.departureTime = '08:00';
    this.arrivalTime = '14:30';
    this.ticketPrice = 750;
    this.status = 'Scheduled';
  }

  editTrip(t: Trip): void {
    this.editingId.set(t.id);
    this.busId = t.busId;
    this.routeId = t.routeId;
    this.travelDate = t.travelDate;
    this.departureTime = t.departureTime;
    this.arrivalTime = t.arrivalTime;
    this.ticketPrice = t.ticketPrice;
    this.status = t.status;
  }

  saveTrip(form: NgForm): void {
    if (form.invalid) return;
    this.saving.set(true);
    this.error.set('');
    const payload = {
      busId: this.busId,
      routeId: this.routeId,
      travelDate: this.travelDate,
      departureTime: this.departureTime,
      arrivalTime: this.arrivalTime,
      ticketPrice: Number(this.ticketPrice),
      status: this.status,
    };
    const id = this.editingId();
    const req$ = id
      ? this.adminService.updateTrip(id, payload)
      : this.adminService.createTrip(payload);

    req$.subscribe({
      next: () => {
        this.saving.set(false);
        void Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: id ? 'Trip updated' : 'Trip scheduled',
          showConfirmButton: false,
          timer: 1800,
        });
        this.resetForm();
        this.loadTrips();
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(extractErrorMessage(err));
      },
    });
  }
}
