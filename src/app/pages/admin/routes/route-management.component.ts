import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import Swal from 'sweetalert2';
import { AdminService } from '../../../core/admin.service';
import { extractErrorMessage } from '../../../core/auth.service';
import { RouteRecord } from '../../../models/easybus.models';
import { AdminSidebarComponent } from '../../../shared/admin-sidebar.component';

@Component({
  selector: 'eb-route-management',
  standalone: true,
  imports: [FormsModule, AdminSidebarComponent],
  template: `
    <div class="eb-admin-layout">
      <eb-admin-sidebar />

      <section class="eb-admin-main">
        <h1 class="h3 fw-bold mb-1">Route Management</h1>
        <p class="text-muted small mb-4">Define pickup locations, destinations, distances, and estimated travel durations.</p>

        @if (error()) {
          <div class="alert alert-danger">{{ error() }}</div>
        }

        <div class="eb-card mb-4">
          <h2 class="h6 fw-bold mb-3">{{ editingId() ? 'Edit Route' : 'Add New Route' }}</h2>
          <form #routeForm="ngForm" (ngSubmit)="saveRoute(routeForm)" novalidate>
            <div class="row g-3 align-items-end">
              <div class="col-md-2">
                <label class="eb-form-label">Pickup *</label>
                <input name="pickupLocation" type="text" class="eb-form-control" placeholder="Chennai" [(ngModel)]="pickupLocation" required />
              </div>
              <div class="col-md-2">
                <label class="eb-form-label">Destination *</label>
                <input name="destination" type="text" class="eb-form-control" placeholder="Madurai" [(ngModel)]="destination" required />
              </div>
              <div class="col-md-3">
                <label class="eb-form-label">Route Name</label>
                <input name="routeName" type="text" class="eb-form-control" placeholder="NH45 Direct Line" [(ngModel)]="routeName" />
              </div>
              <div class="col-md-1">
                <label class="eb-form-label">Dist (km)</label>
                <input name="distanceKm" type="number" class="eb-form-control eb-num" placeholder="460" [(ngModel)]="distanceKm" />
              </div>
              <div class="col-md-2">
                <label class="eb-form-label">Duration</label>
                <input name="estimatedDuration" type="text" class="eb-form-control" placeholder="7h 30m" [(ngModel)]="estimatedDuration" />
              </div>
              <div class="col-md-2 d-flex gap-2">
                <button type="submit" class="eb-btn eb-btn-primary w-100" style="min-height:44px" [disabled]="saving()">
                  {{ editingId() ? 'Update' : 'Add Route' }}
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
                <th>Route ID</th>
                <th>Route Name</th>
                <th>Pickup Location</th>
                <th>Destination</th>
                <th>Distance</th>
                <th>Est. Duration</th>
                <th class="text-end">Action</th>
              </tr>
            </thead>
            <tbody>
              @for (r of routes(); track r.id) {
                <tr>
                  <td class="eb-mono small text-muted">{{ r.id }}</td>
                  <td class="fw-semibold">{{ r.routeName }}</td>
                  <td>{{ r.pickupLocation }}</td>
                  <td>{{ r.destination }}</td>
                  <td class="eb-num">{{ r.distanceKm }} km</td>
                  <td>{{ r.estimatedDuration }}</td>
                  <td class="text-end">
                    <button type="button" class="eb-btn eb-btn-outline eb-btn-sm" (click)="editRoute(r)">Edit</button>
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
export class RouteManagementComponent implements OnInit {
  private readonly adminService = inject(AdminService);

  readonly routes = signal<RouteRecord[]>([]);
  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly error = signal('');

  pickupLocation = '';
  destination = '';
  routeName = '';
  distanceKm: number | null = null;
  estimatedDuration = '';

  ngOnInit(): void {
    this.loadRoutes();
  }

  loadRoutes(): void {
    this.adminService.getRoutes().subscribe({
      next: (data) => this.routes.set(data.routes || []),
      error: (err) => this.error.set(extractErrorMessage(err)),
    });
  }

  resetForm(): void {
    this.editingId.set(null);
    this.pickupLocation = '';
    this.destination = '';
    this.routeName = '';
    this.distanceKm = null;
    this.estimatedDuration = '';
  }

  editRoute(r: RouteRecord): void {
    this.editingId.set(r.id);
    this.pickupLocation = r.pickupLocation;
    this.destination = r.destination;
    this.routeName = r.routeName;
    this.distanceKm = r.distanceKm;
    this.estimatedDuration = r.estimatedDuration;
  }

  saveRoute(form: NgForm): void {
    if (form.invalid) return;
    this.saving.set(true);
    this.error.set('');
    const payload = {
      pickupLocation: this.pickupLocation.trim(),
      destination: this.destination.trim(),
      routeName: this.routeName.trim() || undefined,
      distanceKm: this.distanceKm ?? 0,
      estimatedDuration: this.estimatedDuration.trim() || undefined,
    };
    const id = this.editingId();
    const req$ = id
      ? this.adminService.updateRoute(id, payload)
      : this.adminService.createRoute(payload);

    req$.subscribe({
      next: () => {
        this.saving.set(false);
        void Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: id ? 'Route updated' : 'Route added',
          showConfirmButton: false,
          timer: 1800,
        });
        this.resetForm();
        form.resetForm();
        this.loadRoutes();
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(extractErrorMessage(err));
      },
    });
  }
}
