import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { extractErrorMessage } from '../../core/auth.service';
import { BusService } from '../../core/bus.service';
import { Trip } from '../../models/easybus.models';

@Component({
  selector: 'eb-home',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="eb-hero">
      <div class="eb-hero-reel" aria-hidden="true">
        <img src="/assets/images/indian-hero-highway.jpg" alt="" class="eb-hero-slide eb-hero-slide-1" referrerpolicy="no-referrer" />
        <img src="/assets/images/indian-bus-exterior.jpg" alt="" class="eb-hero-slide eb-hero-slide-2" referrerpolicy="no-referrer" />
        <img src="/assets/images/indian-bus-interior.jpg" alt="" class="eb-hero-slide eb-hero-slide-3" referrerpolicy="no-referrer" />
      </div>
      <div class="eb-hero-speedlines" aria-hidden="true"></div>
      <div class="eb-hero-scrim" aria-hidden="true"></div>

      <div class="eb-hero-content">
        <div class="eb-container">
          <h1 class="eb-hero-title">Book intercity bus seats in under a minute.</h1>
          <p class="eb-hero-lead">
            Pick exact seats on our 60-seat 2+2 coach maps, get instant SMS confirmation, and download your boarding slip right away.
          </p>

          <form class="eb-search-panel" (ngSubmit)="submitSearch()" novalidate>
            <div class="row g-3 align-items-end">
              <div class="col-12 col-md-4 col-lg-3">
                <label for="home-pickup" class="eb-form-label">Pickup Location</label>
                <input
                  id="home-pickup"
                  name="pickup"
                  type="text"
                  class="eb-form-control"
                  list="eb-city-list"
                  placeholder="From city"
                  [(ngModel)]="pickup"
                  required
                />
              </div>

              <div class="col-12 col-md-1 d-none d-md-flex justify-content-center">
                <button
                  type="button"
                  class="eb-btn eb-btn-outline px-2 w-100"
                  style="min-height:44px"
                  (click)="swapLocations()"
                  title="Swap pickup and destination"
                  aria-label="Swap locations"
                >
                  <i class="fa-solid fa-right-left" aria-hidden="true"></i>
                </button>
              </div>

              <div class="col-12 col-md-4 col-lg-3">
                <label for="home-dest" class="eb-form-label">Destination</label>
                <input
                  id="home-dest"
                  name="destination"
                  type="text"
                  class="eb-form-control"
                  list="eb-city-list"
                  placeholder="To city"
                  [(ngModel)]="destination"
                  required
                />
              </div>

              <div class="col-12 col-md-3 col-lg-3">
                <label for="home-date" class="eb-form-label">Journey Date</label>
                <input
                  id="home-date"
                  name="date"
                  type="date"
                  class="eb-form-control eb-num"
                  [(ngModel)]="date"
                  [min]="minDate"
                />
              </div>

              <div class="col-12 col-lg-2">
                <button type="submit" class="eb-btn eb-btn-sky w-100" style="min-height:44px">
                  <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                  <span>Search Bus</span>
                </button>
              </div>
            </div>

            <datalist id="eb-city-list">
              @for (city of locations(); track city) {
                <option [value]="city"></option>
              }
            </datalist>

            @if (error()) {
              <div class="text-danger small mt-2">{{ error() }}</div>
            }
          </form>

          <div class="eb-quick-routes">
            <span>Popular routes:</span>
            @for (r of popularRoutes; track r.pickup + '-' + r.destination) {
              <button type="button" class="eb-quick-route-btn" (click)="pickPopularRoute(r)">
                {{ r.pickup }} to {{ r.destination }}
              </button>
            }
          </div>
        </div>
      </div>
    </section>

    <section class="eb-container">
      <div class="eb-stat-strip">
        <div>
          <div class="eb-stat-item-value">60 Seats</div>
          <div class="eb-stat-item-label">Standard 2+2 coach layout (15 rows)</div>
        </div>
        <div>
          <div class="eb-stat-item-value">Live Sync</div>
          <div class="eb-stat-item-label">Server-verified seat availability</div>
        </div>
        <div>
          <div class="eb-stat-item-value">PDF Slip</div>
          <div class="eb-stat-item-label">Instant downloadable boarding pass</div>
        </div>
        <div>
          <div class="eb-stat-item-value">15 min</div>
          <div class="eb-stat-item-label">Automated SMS pickup reminder</div>
        </div>
      </div>
    </section>

    <section class="py-5">
      <div class="eb-container">
        <div class="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
          <div>
            <h2 class="h3 fw-bold mb-1">Available Buses Today</h2>
            <p class="text-muted mb-0">Select any departure below to inspect live 60-seat availability.</p>
          </div>
          <a routerLink="/search" class="eb-btn eb-btn-outline eb-btn-sm">
            View All Departures
            <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
          </a>
        </div>

        @if (featuredTrips().length > 0) {
          <div class="d-flex flex-column gap-3">
            @for (trip of featuredTrips(); track trip.id) {
              <article class="eb-trip-card">
                <div class="eb-trip-grid">
                  <div>
                    <h3 class="eb-trip-bus-name">{{ trip.busName }}</h3>
                    <div class="eb-meta-line">
                      <span>{{ trip.busType }}</span>
                      <span class="eb-sep" aria-hidden="true">&middot;</span>
                      <span class="eb-mono">{{ trip.busNumber }}</span>
                    </div>
                  </div>

                  <div>
                    <div class="eb-route-track">
                      <div>
                        <div class="eb-trip-time">{{ trip.departureTime }}</div>
                        <div class="small text-muted">{{ trip.pickupLocation }}</div>
                      </div>
                      <div class="eb-route-line" aria-hidden="true"></div>
                      <div class="text-end">
                        <div class="eb-trip-time">{{ trip.arrivalTime }}</div>
                        <div class="small text-muted">{{ trip.destination }}</div>
                      </div>
                    </div>
                    <div class="small text-muted mt-1">{{ trip.travelDate }} &middot; {{ trip.duration }}</div>
                  </div>

                  <div class="text-lg-center">
                    <div class="fw-semibold text-success eb-num">{{ trip.availableSeats }} / 60 seats</div>
                    <div class="small text-muted">Available now</div>
                  </div>

                  <div class="d-flex align-items-center justify-content-lg-end gap-3">
                    <div class="text-lg-end">
                      <div class="eb-price-figure">&#8377;{{ trip.ticketPrice }}</div>
                      <div class="small text-muted">per seat</div>
                    </div>
                    <button type="button" class="eb-btn eb-btn-primary eb-btn-sm" (click)="viewSeats(trip.id)">
                      View Seats
                    </button>
                  </div>
                </div>
              </article>
            }
          </div>
        }
      </div>
    </section>

    <section class="eb-surface-band py-5">
      <div class="eb-container">
        <div class="row g-4 align-items-stretch">
          <div class="col-md-6">
            <div class="eb-card h-100 d-flex flex-column gap-3">
              <div class="eb-media-frame">
                <img src="/assets/images/indian-bus-exterior.jpg" alt="Modern Indian AC multi-axle luxury coach parked at highway terminal bay" referrerpolicy="no-referrer" />
              </div>
              <div>
                <h3 class="h5 fw-bold mb-1">Indian Intercity Express Fleet</h3>
                <p class="text-muted mb-0">Clean AC multi-axle and executive coaches operating daily across major South and West India highway corridors.</p>
              </div>
            </div>
          </div>
          <div class="col-md-6">
            <div class="eb-card h-100 d-flex flex-column gap-3">
              <div class="eb-media-frame">
                <img src="/assets/images/indian-bus-interior.jpg" alt="Plush 2+2 navy reclining seats inside an Indian AC intercity bus" referrerpolicy="no-referrer" />
              </div>
              <div>
                <h3 class="h5 fw-bold mb-1">Spacious 2+2 Seating (60 Seats)</h3>
                <p class="text-muted mb-0">Every coach is mapped identically with 15 rows and 4 seats per row, labeled A01 through O04 so picking window or aisle seats is effortless.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  `,
})
export class HomeComponent implements OnInit {
  private readonly busService = inject(BusService);
  private readonly router = inject(Router);

  readonly minDate: string = this.formatToday();
  pickup = 'Chennai';
  destination = 'Bengaluru';
  date = this.minDate;

  readonly locations = signal<string[]>([
    'Bengaluru',
    'Chennai',
    'Coimbatore',
    'Hyderabad',
    'Madurai',
    'Mumbai',
    'Pune',
  ]);
  readonly featuredTrips = signal<Trip[]>([]);
  readonly error = signal('');

  readonly popularRoutes = [
    { pickup: 'Chennai', destination: 'Bengaluru' },
    { pickup: 'Bengaluru', destination: 'Hyderabad' },
    { pickup: 'Mumbai', destination: 'Pune' },
    { pickup: 'Chennai', destination: 'Coimbatore' },
  ];

  private formatToday(): string {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  ngOnInit(): void {
    this.busService.searchTrips({}).subscribe({
      next: (data) => {
        if (data.locations?.length) {
          this.locations.set(data.locations);
        }
        this.featuredTrips.set((data.trips || []).slice(0, 4));
        if (data.defaultDate && !this.date) {
          this.date = data.defaultDate;
        }
      },
      error: (err) => this.error.set(extractErrorMessage(err)),
    });
  }

  submitSearch(): void {
    this.error.set('');
    const p = this.pickup.trim();
    const d = this.destination.trim();
    if (!p || !d) {
      this.error.set('Please enter both pickup location and destination.');
      return;
    }
    if (p.toLowerCase() === d.toLowerCase()) {
      this.error.set('Pickup location and destination must be different.');
      return;
    }
    this.busService.setDraftSearch({ pickup: p, destination: d, date: this.date });
    void this.router.navigate(['/search'], {
      queryParams: { pickup: p, destination: d, date: this.date || undefined },
    });
  }

  swapLocations(): void {
    const tmp = this.pickup;
    this.pickup = this.destination;
    this.destination = tmp;
  }

  pickPopularRoute(route: { pickup: string; destination: string }): void {
    this.pickup = route.pickup;
    this.destination = route.destination;
    this.submitSearch();
  }

  viewSeats(tripId: string): void {
    void this.router.navigate(['/trips', tripId, 'seats']);
  }
}
