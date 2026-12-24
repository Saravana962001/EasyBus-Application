import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import Swal from 'sweetalert2';
import { AuthService, extractErrorMessage } from '../../core/auth.service';
import { BookingService } from '../../core/booking.service';
import { Booking } from '../../models/easybus.models';

@Component({
  selector: 'eb-my-bookings',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="eb-page-section">
      <div class="eb-container">
        <div class="eb-page-header d-flex flex-wrap justify-content-between align-items-end gap-3">
          <div>
            <h1 class="eb-page-title">My Bookings</h1>
            <p class="eb-page-subtitle">View booking details, download PDF tickets, or cancel an upcoming journey.</p>
          </div>
          <a routerLink="/search" class="eb-btn eb-btn-primary eb-btn-sm">
            <i class="fa-solid fa-plus" aria-hidden="true"></i>
            New Booking
          </a>
        </div>

        @if (!isCustomerSignedIn()) {
          <div class="eb-card mb-4">
            <form class="row g-3 align-items-end" (ngSubmit)="lookupByMobile()" novalidate>
              <div class="col-md-5">
                <label for="mb-mobile" class="eb-form-label">Look up by registered mobile number</label>
                <input
                  id="mb-mobile"
                  name="lookupMobile"
                  type="tel"
                  maxlength="10"
                  class="eb-form-control eb-mono"
                  placeholder="10-digit mobile number"
                  [(ngModel)]="lookupMobile"
                />
              </div>
              <div class="col-md-3">
                <button type="submit" class="eb-btn eb-btn-primary w-100" style="min-height:44px">
                  Find Bookings
                </button>
              </div>
              <div class="col-md-4 text-md-end small text-muted">
                Have an account? <a routerLink="/login" class="fw-semibold">Sign in</a> to view all your trips.
              </div>
            </form>
            @if (error()) {
              <div class="text-danger small mt-2">{{ error() }}</div>
            }
          </div>
        }

        @if (loading()) {
          <div class="eb-empty-state">
            <i class="fa-solid fa-spinner fa-spin fa-2x text-primary mb-3" aria-hidden="true"></i>
            <div class="fw-semibold">Loading bookings...</div>
          </div>
        } @else if (loaded() && bookings().length === 0) {
          <div class="eb-empty-state">
            <div class="eb-empty-icon"><i class="fa-solid fa-ticket" aria-hidden="true"></i></div>
            <h2 class="h5 fw-bold mb-1">No bookings found</h2>
            <p class="text-muted mb-3">Once you book a seat, your ticket and PDF slip will appear here.</p>
            <a routerLink="/search" class="eb-btn eb-btn-primary eb-btn-sm">Search Buses</a>
          </div>
        } @else if (bookings().length > 0) {
          <div class="eb-table-wrap">
            <table class="eb-table">
              <thead>
                <tr>
                  <th>Booking ID</th>
                  <th>Customer</th>
                  <th>Bus Name</th>
                  <th>Seat(s)</th>
                  <th>Route</th>
                  <th>Date &amp; Time</th>
                  <th>Status</th>
                  <th class="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (b of bookings(); track b.id) {
                  <tr>
                    <td class="eb-mono fw-semibold">{{ b.id }}</td>
                    <td>{{ b.customerName }}</td>
                    <td>{{ b.busName }}</td>
                    <td class="eb-mono">{{ b.seats.join(', ') }}</td>
                    <td>{{ b.pickupLocation }} &rarr; {{ b.destination }}</td>
                    <td class="eb-num">{{ b.travelDate }} &middot; {{ b.pickupTime }}</td>
                    <td>
                      <span class="eb-status" [class]="b.status === 'Confirmed' ? 'eb-status-confirmed' : 'eb-status-cancelled'">
                        <i class="fa-solid" [class]="b.status === 'Confirmed' ? 'fa-circle-check' : 'fa-circle-xmark'" aria-hidden="true"></i>
                        {{ b.status }}
                      </span>
                    </td>
                    <td class="text-end">
                      <div class="d-inline-flex gap-2">
                        <button type="button" class="eb-btn eb-btn-outline eb-btn-sm" (click)="viewDetails(b)">View</button>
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
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </section>
  `,
})
export class MyBookingsComponent implements OnInit {
  private readonly bookingService = inject(BookingService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly bookings = signal<Booking[]>([]);
  readonly loaded = signal(false);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly isCustomerSignedIn = computed(
    () => this.auth.isAuthenticated() && !this.auth.isAdmin()
  );

  lookupMobile = '';

  ngOnInit(): void {
    if (this.isCustomerSignedIn()) {
      this.loadBookings();
    }
  }

  loadBookings(mobile?: string): void {
    this.loading.set(true);
    this.error.set('');
    this.bookingService.getMyBookings(mobile).subscribe({
      next: (data) => {
        this.bookings.set(data.bookings || []);
        this.loaded.set(true);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.bookings.set([]);
        if (!(err instanceof HttpErrorResponse && err.status === 401)) {
          this.error.set(extractErrorMessage(err));
        }
        this.loaded.set(true);
        this.loading.set(false);
      },
    });
  }

  lookupByMobile(): void {
    const mobile = this.lookupMobile.trim();
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      this.error.set('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    this.loadBookings(mobile);
  }

  viewDetails(booking: Booking): void {
    void this.router.navigate(['/booking-confirmation', booking.id]);
  }

  downloadTicket(booking: Booking): void {
    this.bookingService.downloadTicket(booking.id).subscribe({
      error: (err) => {
        void Swal.fire({
          icon: 'error',
          title: 'Download Failed',
          text: extractErrorMessage(err),
          confirmButtonColor: '#0B1F3A',
        });
      },
    });
  }

  cancelBooking(booking: Booking): void {
    if (booking.status === 'Cancelled') return;
    void Swal.fire({
      icon: 'warning',
      title: `Cancel Booking ${booking.id}?`,
      text: `Seats ${booking.seats.join(', ')} will be released back for booking.`,
      showCancelButton: true,
      confirmButtonText: 'Yes, cancel booking',
      cancelButtonText: 'Keep booking',
      confirmButtonColor: '#B91C1C',
      cancelButtonColor: '#475569',
    }).then((result) => {
      if (!result.isConfirmed) return;
      this.bookingService
        .cancelBooking(booking.id, this.lookupMobile.trim() || booking.mobile)
        .subscribe({
          next: (data) => {
            this.bookings.update((list) =>
              list.map((item) => (item.id === booking.id ? data.booking : item))
            );
            void Swal.fire({
              icon: 'success',
              title: 'Booking Cancelled',
              text: `Booking ${booking.id} has been cancelled and seats released.`,
              confirmButtonColor: '#0B1F3A',
            });
          },
          error: (err) => {
            void Swal.fire({
              icon: 'error',
              title: 'Cancellation Failed',
              text: extractErrorMessage(err),
              confirmButtonColor: '#0B1F3A',
            });
          },
        });
    });
  }
}
