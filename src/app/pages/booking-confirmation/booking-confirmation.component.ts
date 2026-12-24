import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import Swal from 'sweetalert2';
import { extractErrorMessage } from '../../core/auth.service';
import { BookingService } from '../../core/booking.service';
import { Booking } from '../../models/easybus.models';

@Component({
  selector: 'eb-booking-confirmation',
  standalone: true,
  template: `
    <section class="eb-page-section">
      <div class="eb-container">
        @if (loading()) {
          <div class="eb-empty-state">
            <i class="fa-solid fa-spinner fa-spin fa-2x text-primary mb-3" aria-hidden="true"></i>
            <div class="fw-semibold">Loading confirmed booking details...</div>
          </div>
        } @else if (error()) {
          <div class="alert alert-danger">{{ error() }}</div>
        } @else if (booking(); as b) {
          <div class="text-center mb-4">
            @if (b.status === 'Confirmed') {
              <div
                class="d-inline-flex align-items-center justify-content-center rounded-circle mb-3"
                style="width:56px;height:56px;background:#ECFDF5;color:#15803D;font-size:1.5rem;"
              >
                <i class="fa-solid fa-check" aria-hidden="true"></i>
              </div>
            }
            <h1 class="eb-page-title mb-1">
              {{ b.status === 'Confirmed' ? 'Booking Confirmed' : 'Booking Details' }}
            </h1>
            @if (b.status === 'Confirmed') {
              <p class="text-muted mb-0">
                An SMS confirmation has been queued for +91 {{ b.mobile }} along with an automatic reminder 15 minutes before pickup.
              </p>
            }
          </div>

          <div class="eb-ticket-sheet">
            <div class="eb-ticket-header">
              <div>
                <div class="small text-uppercase" style="color:#BAE6FD;letter-spacing:0.06em;">
                  EasyBus Boarding Slip
                </div>
                <h2 class="h4 fw-bold mb-0 mt-1">{{ b.pickupLocation }} &rarr; {{ b.destination }}</h2>
              </div>
              <div class="text-md-end">
                <div class="small" style="color:#BAE6FD;">Booking ID</div>
                <div class="h4 fw-bold eb-mono mb-0 eb-ticket-id">{{ b.id }}</div>
              </div>
            </div>

            <div class="eb-ticket-body">
              <div class="row g-4">
                <div class="col-sm-6 col-md-4">
                  <div class="small text-muted">Customer Name</div>
                  <div class="fw-bold">{{ b.customerName }}</div>
                </div>
                <div class="col-sm-6 col-md-4">
                  <div class="small text-muted">Mobile Number</div>
                  <div class="fw-bold eb-mono">+91 {{ b.mobile }}</div>
                </div>
                <div class="col-sm-6 col-md-4">
                  <div class="small text-muted">Booking Status</div>
                  <div class="eb-status" [class]="b.status === 'Confirmed' ? 'eb-status-confirmed' : 'eb-status-cancelled'">
                    <i class="fa-solid" [class]="b.status === 'Confirmed' ? 'fa-circle-check' : 'fa-circle-xmark'" aria-hidden="true"></i>
                    {{ b.status }}
                  </div>
                </div>

                <div class="col-sm-6 col-md-4">
                  <div class="small text-muted">Travel Date</div>
                  <div class="fw-semibold eb-num">{{ b.travelDate }}</div>
                </div>
                <div class="col-sm-6 col-md-4">
                  <div class="small text-muted">Pickup Time</div>
                  <div class="fw-semibold eb-num">{{ b.pickupTime }}</div>
                </div>
                <div class="col-sm-6 col-md-4">
                  <div class="small text-muted">Bus</div>
                  <div class="fw-semibold">{{ b.busName }}</div>
                  <div class="small text-muted eb-mono">{{ b.busNumber }}</div>
                </div>

                <div class="col-sm-6 col-md-4">
                  <div class="small text-muted">Pickup Location</div>
                  <div class="fw-semibold">{{ b.pickupLocation }}</div>
                </div>
                <div class="col-sm-6 col-md-4">
                  <div class="small text-muted">Destination</div>
                  <div class="fw-semibold">{{ b.destination }}</div>
                </div>
                <div class="col-sm-6 col-md-4">
                  <div class="small text-muted">Seat Number(s)</div>
                  <div class="fw-bold eb-mono text-primary">{{ b.seats.join(', ') }}</div>
                </div>
              </div>

              <div class="eb-ticket-divider"></div>

              <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
                <div>
                  <div class="small text-muted">Total Amount</div>
                  <div class="h3 fw-bold text-dark mb-0 eb-num">&#8377;{{ b.totalAmount }}</div>
                </div>
                <div class="d-flex flex-wrap gap-2">
                  <button type="button" class="eb-btn eb-btn-primary" (click)="downloadPdf()" [disabled]="downloading()">
                    <i class="fa-solid" [class]="downloading() ? 'fa-spinner fa-spin' : 'fa-file-pdf'" aria-hidden="true"></i>
                    <span>{{ downloading() ? 'Preparing PDF...' : 'Download Ticket PDF' }}</span>
                  </button>
                  <button type="button" class="eb-btn eb-btn-outline" (click)="goToMyBookings()">
                    View Booking Details
                  </button>
                  <button type="button" class="eb-btn eb-btn-outline" (click)="goHome()">
                    Back to Home
                  </button>
                </div>
              </div>
            </div>
          </div>
        }
      </div>
    </section>
  `,
})
export class BookingConfirmationComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly bookingService = inject(BookingService);

  readonly booking = signal<Booking | null>(null);
  readonly loading = signal(true);
  readonly downloading = signal(false);
  readonly error = signal('');

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('bookingId') || '';
    this.bookingService.getBookingById(id).subscribe({
      next: (data) => {
        this.booking.set(data.booking);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  downloadPdf(): void {
    const b = this.booking();
    if (!b || this.downloading()) return;
    this.downloading.set(true);
    this.bookingService.downloadTicket(b.id).subscribe({
      next: () => this.downloading.set(false),
      error: (err) => {
        this.downloading.set(false);
        void Swal.fire({
          icon: 'error',
          title: 'Download Failed',
          text: extractErrorMessage(err),
          confirmButtonColor: '#0B1F3A',
        });
      },
    });
  }

  goToMyBookings(): void {
    void this.router.navigate(['/my-bookings']);
  }

  goHome(): void {
    void this.router.navigate(['/']);
  }
}
