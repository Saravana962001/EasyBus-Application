import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import Swal from 'sweetalert2';
import { AdminService } from '../../../core/admin.service';
import { extractErrorMessage } from '../../../core/auth.service';
import { Bus, BusStatus, BusType } from '../../../models/easybus.models';
import { AdminSidebarComponent } from '../../../shared/admin-sidebar.component';

@Component({
  selector: 'eb-bus-management',
  standalone: true,
  imports: [FormsModule, AdminSidebarComponent],
  template: `
    <div class="eb-admin-layout">
      <eb-admin-sidebar />

      <section class="eb-admin-main">
        <h1 class="h3 fw-bold mb-1">Bus Management</h1>
        <p class="text-muted small mb-4">Add, edit, view, or remove fleet coaches. Total seats are fixed at 60 (2+2 layout) for this version.</p>

        @if (error()) {
          <div class="alert alert-danger">{{ error() }}</div>
        }

        <div class="eb-card mb-4">
          <h2 class="h6 fw-bold mb-3">{{ editingId() ? 'Edit Bus' : 'Add New Bus' }}</h2>
          <form #busForm="ngForm" (ngSubmit)="saveBus(busForm)" novalidate>
            <div class="row g-3 align-items-end">
              <div class="col-md-3">
                <label class="eb-form-label">Bus Name *</label>
                <input name="busName" type="text" class="eb-form-control" placeholder="EasyBus Express" [(ngModel)]="busName" required />
              </div>
              <div class="col-md-2">
                <label class="eb-form-label">Bus Number *</label>
                <input name="busNumber" type="text" class="eb-form-control eb-mono" placeholder="TN 01 AB 1234" [(ngModel)]="busNumber" required />
              </div>
              <div class="col-md-2">
                <label class="eb-form-label">Bus Type</label>
                <select name="busType" class="eb-form-control" [(ngModel)]="busType">
                  @for (t of busTypes; track t) {
                    <option [value]="t">{{ t }}</option>
                  }
                </select>
              </div>
              <div class="col-md-1">
                <label class="eb-form-label">Seats</label>
                <input type="text" class="eb-form-control eb-num" value="60" readonly />
              </div>
              <div class="col-md-2">
                <label class="eb-form-label">Status</label>
                <select name="status" class="eb-form-control" [(ngModel)]="status">
                  @for (s of statuses; track s) {
                    <option [value]="s">{{ s }}</option>
                  }
                </select>
              </div>
              <div class="col-md-2 d-flex gap-2">
                <button type="submit" class="eb-btn eb-btn-primary w-100" style="min-height:44px" [disabled]="saving()">
                  {{ editingId() ? 'Update' : 'Add Bus' }}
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
                <th>Bus ID</th>
                <th>Bus Name</th>
                <th>Bus Number</th>
                <th>Bus Type</th>
                <th>Total Seats</th>
                <th>Status</th>
                <th class="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (bus of buses(); track bus.id) {
                <tr>
                  <td class="eb-mono small text-muted">{{ bus.id }}</td>
                  <td class="fw-semibold">{{ bus.busName }}</td>
                  <td class="eb-mono">{{ bus.busNumber }}</td>
                  <td>{{ bus.busType }}</td>
                  <td class="eb-num">60</td>
                  <td>
                    <span class="eb-status" [class]="bus.status === 'Active' ? 'eb-status-active' : (bus.status === 'Maintenance' ? 'eb-status-pending' : 'eb-status-inactive')">
                      {{ bus.status }}
                    </span>
                  </td>
                  <td class="text-end">
                    <div class="d-inline-flex gap-2">
                      <button type="button" class="eb-btn eb-btn-outline eb-btn-sm" (click)="editBus(bus)">Edit</button>
                      <button type="button" class="eb-btn eb-btn-danger-outline eb-btn-sm" (click)="deleteBus(bus)">Delete</button>
                    </div>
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
export class BusManagementComponent implements OnInit {
  private readonly adminService = inject(AdminService);

  readonly busTypes: BusType[] = ['AC Multi-Axle', 'AC Seater', 'Executive Coach', 'Non-AC Seater'];
  readonly statuses: BusStatus[] = ['Active', 'Maintenance', 'Inactive'];

  readonly buses = signal<Bus[]>([]);
  readonly editingId = signal<string | null>(null);
  readonly saving = signal(false);
  readonly error = signal('');

  busName = '';
  busNumber = '';
  busType: BusType = 'AC Seater';
  status: BusStatus = 'Active';

  ngOnInit(): void {
    this.loadBuses();
  }

  loadBuses(): void {
    this.adminService.getBuses().subscribe({
      next: (data) => this.buses.set(data.buses || []),
      error: (err) => this.error.set(extractErrorMessage(err)),
    });
  }

  resetForm(): void {
    this.editingId.set(null);
    this.busName = '';
    this.busNumber = '';
    this.busType = 'AC Seater';
    this.status = 'Active';
  }

  editBus(bus: Bus): void {
    this.editingId.set(bus.id);
    this.busName = bus.busName;
    this.busNumber = bus.busNumber;
    this.busType = bus.busType;
    this.status = bus.status;
  }

  saveBus(form: NgForm): void {
    if (form.invalid) return;
    this.saving.set(true);
    this.error.set('');
    const payload = {
      busName: this.busName.trim(),
      busNumber: this.busNumber.trim(),
      busType: this.busType,
      totalSeats: 60,
      status: this.status,
    };
    const id = this.editingId();
    const req$ = id ? this.adminService.updateBus(id, payload) : this.adminService.createBus(payload);

    req$.subscribe({
      next: () => {
        this.saving.set(false);
        void Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: id ? 'Bus updated' : 'Bus added to fleet',
          showConfirmButton: false,
          timer: 1800,
        });
        this.resetForm();
        form.resetForm({ busType: 'AC Seater', status: 'Active' });
        this.loadBuses();
      },
      error: (err) => {
        this.saving.set(false);
        this.error.set(extractErrorMessage(err));
      },
    });
  }

  deleteBus(bus: Bus): void {
    void Swal.fire({
      icon: 'warning',
      title: `Delete ${bus.busName}?`,
      text: `Bus number ${bus.busNumber} will be removed from the fleet.`,
      showCancelButton: true,
      confirmButtonText: 'Delete Bus',
      confirmButtonColor: '#B91C1C',
    }).then((result) => {
      if (!result.isConfirmed) return;
      this.adminService.deleteBus(bus.id).subscribe({
        next: () => this.loadBuses(),
        error: (err) => this.error.set(extractErrorMessage(err)),
      });
    });
  }
}
