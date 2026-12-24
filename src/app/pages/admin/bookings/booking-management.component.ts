import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import Swal from 'sweetalert2';
import { AdminService } from '../../../core/admin.service';
import { extractErrorMessage } from '../../../core/auth.service';
import { BookingService } from '../../../core/booking.service';
import { Booking } from '../../../models/easybus.models';
import { AdminSidebarComponent } from '../../../shared/admin-sidebar.component';

@Component({
  selector: 'eb-booking-management',
  standalone: true,
  imports: [FormsModule, AdminSidebarComponent],
  template: `
    <div class="eb-admin-layout">
      <eb-admin-sidebar />

      <section class="eb-admin-main">
        <h1 class="h3 fw-bold mb-1">Booking Management</h1>
        <p class="text-muted small mb-4">
          Search bookings by ID or customer name, filter by travel date and status, download tickets, or cancel reservations.
        </p>

        @if (error()) {
          <div class="alert alert-danger">{{ error() }}</div>
        }

        <form #filterForm="ngForm" class="eb-card mb-4" (ngSubmit)="loadBookings()" novalidate>
          <div class="row g-3 align-items-end">
            <div class="col-12 col-md-6 col-lg-4">
              <label for="bk-search" class="eb-form-label">Search by Booking ID or Name</label>
              <input id="bk-search" name="bookingId" type="text" class="eb-form-control" placeholder="e.g. EB4821A7" [(ngModel)]="bookingId" />
            </div>
            <div class="col-12 col-sm-6 col-md-3 col-lg-3">
              <label for="bk-date" class="eb-form-label">Travel Date</label>
              <input id="bk-date" name="date" type="date" class="eb-form-control eb-num" [(ngModel)]="date" />
            </div>
            <div class="col-12 col-sm-6 col-md-3 col-lg-2">
              <label for="bk-status" class="eb-form-label">Status</label>
              <select id="bk-status" name="status" class="eb-form-control" [(ngModel)]="status">
                <option value="all">All</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
            <div class="col-12 col-lg-3">
              <div class="d-flex gap-2">
                <button type="submit" class="eb-btn eb-btn-primary flex-fill" style="min-height:44px; flex-shrink:1;" [disabled]="loading()">
                  Apply
                </button>
                <button type="button" class="eb-btn eb-btn-outline flex-fill" style="min-height:44px; flex-shrink:1;" [disabled]="loading()" (click)="resetFilters(filterForm)">
                  Reset
                </button>
              </div>
            </div>
          </div>
        </form>

        <div class="eb-table-wrap">
          <table class="eb-table">
            <thead>
              <tr>
                <th>Booking ID</th>
                <th>Customer</th>
                <th>Mobile</th>
                <th>Route</th>
                <th>Seat(s)</th>
                <th>Date &amp; Time</th>
                <th>Amount</th>
                <th>Status</th>
                <th class="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (b of bookings(); track b.id) {
                <tr>
                  <td class="eb-mono fw-semibold">{{ b.id }}</td>
                  <td>{{ b.customerName }}</td>
                  <td class="eb-mono">{{ b.mobile }}</td>
                  <td>{{ b.pickupLocation }} &rarr; {{ b.destination }}</td>
                  <td class="eb-mono">{{ b.seats.join(', ') }}</td>
                  <td class="eb-num">{{ b.travelDate }} &middot; {{ b.pickupTime }}</td>
                  <td class="eb-num fw-semibold">&#8377;{{ b.totalAmount }}</td>
                  <td>
                    <span class="eb-status" [class]="b.status === 'Confirmed' ? 'eb-status-confirmed' : 'eb-status-cancelled'">
                      {{ b.status }}
                    </span>
                  </td>
                  <td class="text-end">
                    <div class="d-inline-flex gap-2">
                      <button type="button" class="eb-btn eb-btn-outline eb-btn-sm" (click)="downloadTicket(b)" title="Download Ticket PDF">
                        <i class="fa-solid fa-file-pdf" aria-hidden="true"></i>
                      </button>
                      @if (b.status === 'Confirmed') {
                        <button type="button" class="eb-btn eb-btn-danger-outline eb-btn-sm" (click)="cancelBooking(b)">
                          Cancel
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="9" class="text-center text-muted py-4">
                    No bookings match the selected filters.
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
export class BookingManagementComponent implements OnInit {
  private readonly adminService = inject(AdminService);
  private readonly bookingService = inject(BookingService);

  readonly bookings = signal<Booking[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  bookingId = '';
  date = '';
  status = 'all';

  ngOnInit(): void {
    this.loadBookings();
  }

  loadBookings(): void {
    this.loading.set(true);
    this.error.set('');
    this.adminService
      .getBookings({
        bookingId: this.bookingId.trim() || undefined,
        date: this.date || undefined,
        status: this.status !== 'all' ? this.status : undefined,
      })
      .subscribe({
        next: (data) => {
          this.bookings.set(data.bookings || []);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(extractErrorMessage(err));
          this.loading.set(false);
        },
      });
  }

  resetFilters(form?: NgForm): void {
    this.bookingId = '';
    this.date = '';
    this.status = 'all';
    if (form) {
      form.resetForm({ bookingId: '', date: '', status: 'all' });
    }
    this.loadBookings();
  }

  downloadTicket(booking: Booking): void {
    this.bookingService.downloadTicket(booking.id).subscribe({
      error: (err) => this.error.set(extractErrorMessage(err)),
    });
  }

  cancelBooking(booking: Booking): void {
    if (booking.status === 'Cancelled') return;
    void Swal.fire({
      icon: 'warning',
      title: `Cancel Booking ${booking.id}?`,
      text: `Seats ${booking.seats.join(', ')} will immediately become available again.`,
      showCancelButton: true,
      confirmButtonText: 'Cancel Booking',
      confirmButtonColor: '#B91C1C',
    }).then((result) => {
      if (!result.isConfirmed) return;
      this.adminService.cancelBooking(booking.id).subscribe({
        next: (data) => {
          this.bookings.update((list) =>
            list.map((item) => (item.id === booking.id ? data.booking : item))
          );
          void Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'success',
            title: `Booking ${booking.id} cancelled`,
            showConfirmButton: false,
            timer: 2000,
          });
        },
        error: (err) => this.error.set(extractErrorMessage(err)),
      });
    });
  }
}
