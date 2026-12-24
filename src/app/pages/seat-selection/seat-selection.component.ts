import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import Swal from 'sweetalert2';
import { extractErrorMessage } from '../../core/auth.service';
import { BusService } from '../../core/bus.service';
import { Seat, Trip } from '../../models/easybus.models';
import { SeatLayoutComponent } from '../../shared/seat-layout.component';

@Component({
  selector: 'eb-seat-selection',
  standalone: true,
  imports: [RouterLink, SeatLayoutComponent],
  template: `
    <section class="eb-page-section">
      <div class="eb-container">
        <div class="eb-steps">
          <a routerLink="/search" class="eb-step done">
            <i class="fa-solid fa-check" aria-hidden="true"></i> 1. Select Bus
          </a>
          <span class="eb-sep" aria-hidden="true">/</span>
          <span class="eb-step active">2. Choose Seats (60-Seat Map)</span>
          <span class="eb-sep" aria-hidden="true">/</span>
          <span class="eb-step">3. Passenger Details</span>
          <span class="eb-sep" aria-hidden="true">/</span>
          <span class="eb-step">4. Confirmation &amp; PDF</span>
        </div>

        @if (error()) {
          <div class="alert alert-danger">{{ error() }}</div>
        }
        @if (conflictMessage()) {
          <div class="alert alert-warning">
            <i class="fa-solid fa-triangle-exclamation me-1" aria-hidden="true"></i>
            {{ conflictMessage() }}
          </div>
        }

        @if (loading() && !trip()) {
          <div class="eb-empty-state">
            <i class="fa-solid fa-spinner fa-spin fa-2x text-primary mb-3" aria-hidden="true"></i>
            <div class="fw-semibold">Loading live 60-seat availability...</div>
          </div>
        }

        @if (trip(); as currentTrip) {
          <div class="eb-card mb-4">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
              <div>
                <h1 class="h3 fw-bold mb-1">{{ currentTrip.busName }}</h1>
                <div class="eb-meta-line">
                  <span>{{ currentTrip.pickupLocation }} to {{ currentTrip.destination }}</span>
                  <span class="eb-sep" aria-hidden="true">&middot;</span>
                  <span>{{ currentTrip.travelDate }}</span>
                  <span class="eb-sep" aria-hidden="true">&middot;</span>
                  <span class="eb-num">{{ currentTrip.departureTime }} – {{ currentTrip.arrivalTime }}</span>
                  <span class="eb-sep" aria-hidden="true">&middot;</span>
                  <span>{{ currentTrip.busType }}</span>
                </div>
              </div>
              <button
                type="button"
                class="eb-btn eb-btn-outline eb-btn-sm"
                (click)="loadSeats(true)"
                [disabled]="loading()"
              >
                <i class="fa-solid fa-rotate" [class.fa-spin]="loading()" aria-hidden="true"></i>
                Refresh Availability
              </button>
            </div>
          </div>

          <div class="row g-4 align-items-start">
            <div class="col-lg-7">
              <eb-seat-layout
                [seats]="seats()"
                [selectedSeats]="selectedSeats()"
                (toggleSeat)="onToggleSeat($event)"
              />
            </div>

            <aside class="col-lg-5">
              <div class="eb-card" style="position: sticky; top: 88px;">
                <h2 class="h5 fw-bold mb-3 pb-2 border-bottom">Booking Summary</h2>

                <div class="d-flex justify-content-between small mb-2">
                  <span class="text-muted">Coach Capacity</span>
                  <span class="fw-semibold eb-num">60 Seats (2+2)</span>
                </div>
                <div class="d-flex justify-content-between small mb-2">
                  <span class="text-muted">Currently Available</span>
                  <span class="fw-semibold text-success eb-num">{{ availableCount() }} seats</span>
                </div>
                <div class="d-flex justify-content-between small mb-3 pb-3 border-bottom">
                  <span class="text-muted">Booked</span>
                  <span class="fw-semibold text-danger eb-num">{{ bookedCount() }} seats</span>
                </div>

                <div class="mb-3">
                  <div class="small text-muted mb-1">Selected Seat Number(s)</div>
                  @if (selectedSeats().length > 0) {
                    <div class="eb-mono fw-semibold text-dark">{{ selectedSeats().join(', ') }}</div>
                  } @else {
                    <div class="text-muted small">
                      Click any green available seat on the coach layout to select.
                    </div>
                  }
                </div>

                <div class="d-flex justify-content-between align-items-center mb-2">
                  <span class="text-muted">Total Selected Seats</span>
                  <span class="fw-bold eb-num">{{ selectedSeats().length }}</span>
                </div>
                <div class="d-flex justify-content-between align-items-center mb-3 pb-3 border-bottom">
                  <span class="text-muted">Fare per Seat</span>
                  <span class="fw-semibold eb-num">&#8377;{{ currentTrip.ticketPrice }}</span>
                </div>

                <div class="d-flex justify-content-between align-items-baseline mb-4">
                  <span class="fw-bold">Total Ticket Price</span>
                  <span class="h4 fw-bold text-primary mb-0 eb-num">&#8377;{{ totalAmount() }}</span>
                </div>

                <button
                  type="button"
                  class="eb-btn eb-btn-primary w-100 mb-3"
                  [disabled]="selectedSeats().length === 0"
                  (click)="continueToPassengerDetails()"
                >
                  <span>Continue to Passenger Details</span>
                  <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
                </button>

                <p class="small text-muted mb-0">
                  <i class="fa-solid fa-shield-halved me-1" aria-hidden="true"></i>
                  Seat availability is always re-verified by the server when confirming your booking.
                </p>
              </div>
            </aside>
          </div>
        }
      </div>
    </section>
  `,
})
export class SeatSelectionComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly busService = inject(BusService);

  private readonly maxSeats = 8;
  private tripId = '';

  readonly trip = signal<Trip | null>(null);
  readonly seats = signal<Seat[]>([]);
  readonly selectedSeats = signal<string[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly conflictMessage = signal('');

  readonly availableCount = computed(
    () => this.seats().filter((s) => s.status === 'available').length
  );
  readonly bookedCount = computed(
    () => this.seats().filter((s) => s.status === 'booked').length
  );
  readonly totalAmount = computed(() => {
    const t = this.trip();
    return t ? this.selectedSeats().length * t.ticketPrice : 0;
  });

  ngOnInit(): void {
    this.tripId = this.route.snapshot.paramMap.get('tripId') || '';
    const existing = this.busService.pendingSelection();
    if (existing && existing.trip.id === this.tripId) {
      this.selectedSeats.set([...existing.selectedSeats]);
    }
    this.loadSeats(false);
  }

  loadSeats(showNotice: boolean): void {
    this.loading.set(true);
    this.error.set('');
    this.busService.getTripSeats(this.tripId).subscribe({
      next: (data) => {
        this.trip.set(data.trip);
        const seatList = data.seats || [];
        this.seats.set(seatList);

        const seatMap = new Map(seatList.map((s) => [s.seatNumber, s]));
        const stillAvailable: string[] = [];
        const removed: string[] = [];
        for (const num of this.selectedSeats()) {
          if (seatMap.get(num)?.status === 'available') {
            stillAvailable.push(num);
          } else {
            removed.push(num);
          }
        }
        this.selectedSeats.set(stillAvailable);

        if (removed.length > 0) {
          this.conflictMessage.set(
            `Seat(s) ${removed.join(', ')} became unavailable and were removed from your selection.`
          );
        } else if (showNotice) {
          void Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'success',
            title: 'Seat availability refreshed',
            showConfirmButton: false,
            timer: 1600,
          });
        }
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(extractErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  onToggleSeat(seat: Seat): void {
    this.conflictMessage.set('');
    if (seat.status !== 'available') return;
    const current = this.selectedSeats();
    if (current.includes(seat.seatNumber)) {
      this.selectedSeats.set(current.filter((n) => n !== seat.seatNumber));
      return;
    }
    if (current.length >= this.maxSeats) {
      void Swal.fire({
        icon: 'warning',
        title: 'Maximum 8 Seats',
        text: 'You can select up to 8 seats per booking.',
        confirmButtonColor: '#0B1F3A',
      });
      return;
    }
    this.selectedSeats.set([...current, seat.seatNumber].sort());
  }

  continueToPassengerDetails(): void {
    const currentTrip = this.trip();
    const seats = this.selectedSeats();
    if (!currentTrip || seats.length === 0) return;
    this.busService.setPendingSelection({
      trip: currentTrip,
      selectedSeats: seats,
      totalAmount: this.totalAmount(),
    });
    void this.router.navigate(['/passenger-details']);
  }
}
