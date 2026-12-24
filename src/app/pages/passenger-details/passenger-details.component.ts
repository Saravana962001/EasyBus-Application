import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import Swal from 'sweetalert2';
import { AuthService, extractErrorMessage } from '../../core/auth.service';
import { BookingService } from '../../core/booking.service';
import { BusService } from '../../core/bus.service';

@Component({
  selector: 'eb-passenger-details',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="eb-page-section">
      <div class="eb-container">
        <div class="eb-steps">
          <a routerLink="/search" class="eb-step done">
            <i class="fa-solid fa-check" aria-hidden="true"></i> 1. Select Bus
          </a>
          <span class="eb-sep" aria-hidden="true">/</span>
          <a href="javascript:void(0)" class="eb-step done" (click)="backToSeats()">
            <i class="fa-solid fa-check" aria-hidden="true"></i> 2. Choose Seats
          </a>
          <span class="eb-sep" aria-hidden="true">/</span>
          <span class="eb-step active">3. Passenger Details</span>
          <span class="eb-sep" aria-hidden="true">/</span>
          <span class="eb-step">4. Confirmation &amp; PDF</span>
        </div>

        @if (!selection()) {
          <div class="eb-empty-state">
            <div class="eb-empty-icon"><i class="fa-solid fa-chair" aria-hidden="true"></i></div>
            <h1 class="h5 fw-bold mb-2">No seats selected yet</h1>
            <p class="text-muted mb-3">Choose a bus and pick one or more available seats to continue.</p>
            <a routerLink="/search" class="eb-btn eb-btn-primary eb-btn-sm">Search Buses</a>
          </div>
        } @else if (selection(); as sel) {
          <div class="row g-4">
            <div class="col-lg-7">
              <div class="eb-card">
                <h1 class="h4 fw-bold mb-1">Passenger Details</h1>
                <p class="text-muted small mb-4">
                  Enter contact details to receive SMS booking confirmation and your 15-minute pickup reminder.
                </p>

                @if (error()) {
                  <div class="alert alert-danger">{{ error() }}</div>
                }

                <form #passengerForm="ngForm" (ngSubmit)="confirmBooking(passengerForm)" novalidate>
                  <div class="row g-3">
                    <div class="col-12">
                      <label for="pax-name" class="eb-form-label">Customer Name *</label>
                      <input
                        id="pax-name"
                        name="customerName"
                        type="text"
                        class="eb-form-control"
                        placeholder="Full name as on ID"
                        [(ngModel)]="customerName"
                        #nameModel="ngModel"
                        minlength="2"
                        required
                      />
                      @if ((passengerForm.submitted || nameModel.touched) && nameModel.invalid) {
                        <span class="eb-field-error">Please enter the passenger's full name.</span>
                      }
                    </div>

                    <div class="col-md-6">
                      <label for="pax-mobile" class="eb-form-label">Mobile Number (10-digit Indian) *</label>
                      <input
                        id="pax-mobile"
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
                      @if ((passengerForm.submitted || mobileModel.touched) && mobileModel.invalid) {
                        <span class="eb-field-error">Enter a valid 10-digit Indian mobile number starting with 6–9.</span>
                      }
                    </div>

                    <div class="col-md-6">
                      <label for="pax-email" class="eb-form-label">Email Address (Optional)</label>
                      <input
                        id="pax-email"
                        name="email"
                        type="email"
                        class="eb-form-control"
                        placeholder="passenger@example.com"
                        [(ngModel)]="email"
                        #emailModel="ngModel"
                        email
                      />
                      @if ((passengerForm.submitted || emailModel.touched) && emailModel.invalid) {
                        <span class="eb-field-error">Please enter a valid email address.</span>
                      }
                    </div>

                    <div class="col-md-6">
                      <label class="eb-form-label">Pickup Location</label>
                      <input type="text" class="eb-form-control" [value]="sel.trip.pickupLocation" readonly />
                    </div>

                    <div class="col-md-6">
                      <label class="eb-form-label">Destination</label>
                      <input type="text" class="eb-form-control" [value]="sel.trip.destination" readonly />
                    </div>

                    <div class="col-md-4">
                      <label class="eb-form-label">Journey Date</label>
                      <input type="text" class="eb-form-control eb-num" [value]="sel.trip.travelDate" readonly />
                    </div>

                    <div class="col-md-4">
                      <label class="eb-form-label">Pickup Time</label>
                      <input type="text" class="eb-form-control eb-num" [value]="sel.trip.departureTime" readonly />
                    </div>

                    <div class="col-md-4">
                      <label class="eb-form-label">Selected Seat Numbers</label>
                      <input type="text" class="eb-form-control eb-mono" [value]="sel.selectedSeats.join(', ')" readonly />
                    </div>
                  </div>

                  <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mt-4 pt-3 border-top">
                    <button type="button" class="eb-btn eb-btn-outline" (click)="backToSeats()" [disabled]="submitting()">
                      <i class="fa-solid fa-arrow-left" aria-hidden="true"></i>
                      Change Seats
                    </button>
                    <button type="submit" class="eb-btn eb-btn-primary" [disabled]="submitting()">
                      <i class="fa-solid" [class]="submitting() ? 'fa-spinner fa-spin' : 'fa-check'" aria-hidden="true"></i>
                      <span>{{ submitting() ? 'Confirming Booking...' : 'Confirm Booking' }}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>

            <aside class="col-lg-5">
              <div class="eb-card">
                <h2 class="h5 fw-bold mb-3 pb-2 border-bottom">Journey Summary</h2>
                <div class="mb-3">
                  <div class="fw-bold text-dark">{{ sel.trip.busName }}</div>
                  <div class="small text-muted">
                    {{ sel.trip.busType }} &middot; <span class="eb-mono">{{ sel.trip.busNumber }}</span>
                  </div>
                </div>

                <div class="d-flex justify-content-between small mb-2">
                  <span class="text-muted">Route</span>
                  <span class="fw-semibold">{{ sel.trip.pickupLocation }} &rarr; {{ sel.trip.destination }}</span>
                </div>
                <div class="d-flex justify-content-between small mb-2">
                  <span class="text-muted">Journey Date</span>
                  <span class="fw-semibold eb-num">{{ sel.trip.travelDate }}</span>
                </div>
                <div class="d-flex justify-content-between small mb-2">
                  <span class="text-muted">Pickup Time</span>
                  <span class="fw-semibold eb-num">{{ sel.trip.departureTime }}</span>
                </div>
                <div class="d-flex justify-content-between small mb-3 pb-3 border-bottom">
                  <span class="text-muted">Seat(s)</span>
                  <span class="fw-semibold eb-mono">{{ sel.selectedSeats.join(', ') }}</span>
                </div>

                <div class="d-flex justify-content-between small mb-2">
                  <span class="text-muted">Seats ({{ sel.selectedSeats.length }} &times; &#8377;{{ sel.trip.ticketPrice }})</span>
                  <span class="eb-num">&#8377;{{ sel.totalAmount }}</span>
                </div>
                <div class="d-flex justify-content-between align-items-baseline pt-2 border-top">
                  <span class="fw-bold">Total Payable</span>
                  <span class="h4 fw-bold text-primary mb-0 eb-num">&#8377;{{ sel.totalAmount }}</span>
                </div>
              </div>
            </aside>
          </div>
        }
      </div>
    </section>
  `,
})
export class PassengerDetailsComponent {
  private readonly busService = inject(BusService);
  private readonly bookingService = inject(BookingService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly selection = this.busService.pendingSelection;
  readonly submitting = signal(false);
  readonly error = signal('');

  customerName = '';
  mobile = '';
  email = '';

  constructor() {
    const u = this.auth.user();
    if (u && u.role === 'customer') {
      this.customerName = u.fullName || '';
      this.mobile = u.mobile || '';
      this.email = u.email || '';
    }
  }

  backToSeats(): void {
    const sel = this.selection();
    if (sel?.trip) {
      void this.router.navigate(['/trips', sel.trip.id, 'seats']);
    } else {
      void this.router.navigate(['/search']);
    }
  }

  confirmBooking(form: NgForm): void {
    this.error.set('');
    const sel = this.selection();
    if (!sel || !sel.trip || sel.selectedSeats.length === 0) {
      void this.router.navigate(['/search']);
      return;
    }
    if (form.invalid || !/^[6-9]\d{9}$/.test(this.mobile.trim())) {
      this.error.set('Please enter a valid passenger name and 10-digit Indian mobile number.');
      return;
    }
    if (this.submitting()) return;

    this.submitting.set(true);
    this.bookingService
      .createBooking({
        tripId: sel.trip.id,
        customerName: this.customerName.trim(),
        mobile: this.mobile.trim(),
        email: this.email.trim() || undefined,
        seats: sel.selectedSeats,
      })
      .subscribe({
        next: (data) => {
          this.busService.clearPendingSelection();
          this.submitting.set(false);
          void this.router.navigate(['/booking-confirmation', data.booking.id]);
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          const msg = extractErrorMessage(err);
          this.error.set(msg);
          if (err instanceof HttpErrorResponse && err.status === 409) {
            void Swal.fire({
              icon: 'warning',
              title: 'Seat No Longer Available',
              text: msg,
              confirmButtonText: 'Return to Seat Map',
              confirmButtonColor: '#0B1F3A',
            }).then(() => this.backToSeats());
          }
        },
      });
  }
}
