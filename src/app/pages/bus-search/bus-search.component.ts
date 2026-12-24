import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { extractErrorMessage } from '../../core/auth.service';
import { BusService } from '../../core/bus.service';
import { Trip } from '../../models/easybus.models';

@Component({
  selector: 'eb-bus-search',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="eb-page-section">
      <div class="eb-container">
        <div class="eb-page-header d-flex flex-wrap justify-content-between align-items-end gap-3">
          <div>
            <h1 class="eb-page-title">Search Buses</h1>
            <p class="eb-page-subtitle">
              @if (pickup && destination) {
                <span>{{ pickup }} to {{ destination }}</span>
              } @else {
                <span>Showing all scheduled intercity departures</span>
              }
              @if (date) {
                <span> &middot; {{ date }}</span>
              }
            </p>
          </div>
          <button type="button" class="eb-btn eb-btn-outline eb-btn-sm" (click)="showAllTrips()">
            Show All Routes
          </button>
        </div>

        <form class="eb-card mb-4" (ngSubmit)="runSearch()" novalidate>
          <div class="row g-3 align-items-end">
            <div class="col-12 col-md-3">
              <label for="srch-pickup" class="eb-form-label">Pickup Location</label>
              <input id="srch-pickup" name="pickup" type="text" class="eb-form-control" list="srch-city-list" placeholder="Any pickup city" [(ngModel)]="pickup" />
            </div>
            <div class="col-12 col-md-3">
              <label for="srch-dest" class="eb-form-label">Destination</label>
              <input id="srch-dest" name="destination" type="text" class="eb-form-control" list="srch-city-list" placeholder="Any destination" [(ngModel)]="destination" />
            </div>
            <div class="col-12 col-md-3">
              <label for="srch-date" class="eb-form-label">Journey Date</label>
              <input id="srch-date" name="date" type="date" class="eb-form-control eb-num" [(ngModel)]="date" />
            </div>
            <div class="col-12 col-md-3">
              <button type="submit" class="eb-btn eb-btn-primary w-100" style="min-height:44px">
                <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                Update Search
              </button>
            </div>
          </div>
          <datalist id="srch-city-list">
            @for (city of locations(); track city) {
              <option [value]="city"></option>
            }
          </datalist>
        </form>

        <div class="row g-4">
          <aside class="col-lg-3">
            <div class="eb-card">
              <div class="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
                <h2 class="h6 fw-bold mb-0">Filters</h2>
                <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none" (click)="resetFilters()">Reset</button>
              </div>

              <div class="mb-4">
                <label for="filter-time" class="eb-form-label">Departure Time</label>
                <select id="filter-time" name="timeSlot" class="eb-form-control" [(ngModel)]="timeSlot" (ngModelChange)="loadTrips()">
                  <option value="all">All times</option>
                  <option value="morning">Morning (05:00 – 12:00)</option>
                  <option value="afternoon">Afternoon (12:00 – 17:00)</option>
                  <option value="evening">Evening (17:00 – 21:00)</option>
                  <option value="night">Night (21:00 – 05:00)</option>
                </select>
              </div>

              <div class="mb-4">
                <label for="filter-type" class="eb-form-label">Bus Type</label>
                <select id="filter-type" name="busType" class="eb-form-control" [(ngModel)]="busType" (ngModelChange)="loadTrips()">
                  <option value="all">All bus types</option>
                  @for (bt of busTypes; track bt) {
                    <option [value]="bt">{{ bt }}</option>
                  }
                </select>
              </div>

              <div>
                <div class="d-flex justify-content-between mb-1">
                  <label for="filter-price" class="eb-form-label mb-0">Max Price</label>
                  <span class="small fw-semibold eb-num">&#8377;{{ maxPrice }}</span>
                </div>
                <input
                  id="filter-price"
                  name="maxPrice"
                  type="range"
                  class="form-range"
                  min="300"
                  max="1500"
                  step="50"
                  [(ngModel)]="maxPrice"
                  (ngModelChange)="loadTrips()"
                />
                <div class="d-flex justify-content-between text-muted small eb-num">
                  <span>&#8377;300</span>
                  <span>&#8377;1,500</span>
                </div>
              </div>
            </div>
          </aside>

          <div class="col-lg-9">
            @if (error()) {
              <div class="alert alert-danger">{{ error() }}</div>
            }

            @if (!loading()) {
              <div class="d-flex justify-content-between align-items-center mb-3">
                <span class="small text-muted eb-num">{{ trips().length }} bus(es) found</span>
              </div>
            }

            @if (loading()) {
              <div class="eb-empty-state">
                <i class="fa-solid fa-spinner fa-spin fa-2x text-primary mb-3" aria-hidden="true"></i>
                <div class="fw-semibold">Searching available departures...</div>
              </div>
            } @else if (trips().length === 0) {
              <div class="eb-empty-state">
                <div class="eb-empty-icon"><i class="fa-solid fa-bus" aria-hidden="true"></i></div>
                <h3 class="h5 fw-bold mb-1">No buses match your search</h3>
                <p class="text-muted mb-3">Try adjusting your departure time, bus type, date, or browse all active routes.</p>
                <button type="button" class="eb-btn eb-btn-primary eb-btn-sm" (click)="showAllTrips()">View All Available Buses</button>
              </div>
            } @else {
              <div class="d-flex flex-column gap-3">
                @for (trip of trips(); track trip.id) {
                  <article class="eb-trip-card">
                    <div class="eb-trip-grid">
                      <div>
                        <h3 class="eb-trip-bus-name">{{ trip.busName }}</h3>
                        <div class="eb-meta-line mb-1">
                          <span>{{ trip.busType }}</span>
                          <span class="eb-sep" aria-hidden="true">&middot;</span>
                          <span class="eb-mono">{{ trip.busNumber }}</span>
                        </div>
                        <div class="small text-muted">{{ trip.amenities.join(' · ') }}</div>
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
                        <div class="fw-semibold eb-num" [class]="trip.availableSeats > 5 ? 'text-success' : 'text-danger'">
                          {{ trip.availableSeats }} Left
                        </div>
                        <div class="small text-muted eb-num">of 60 seats</div>
                      </div>

                      <div class="d-flex align-items-center justify-content-lg-end gap-3">
                        <div class="text-lg-end">
                          <div class="eb-price-figure">&#8377;{{ trip.ticketPrice }}</div>
                          <div class="small text-muted">per seat</div>
                        </div>
                        <button
                          type="button"
                          class="eb-btn eb-btn-primary eb-btn-sm"
                          (click)="viewSeats(trip)"
                          [disabled]="trip.availableSeats === 0"
                        >
                          {{ trip.availableSeats === 0 ? 'Sold Out' : 'View Seats' }}
                        </button>
                      </div>
                    </div>
                  </article>
                }
              </div>
            }
          </div>
        </div>
      </div>
    </section>
  `,
})
export class BusSearchComponent implements OnInit {
  private readonly busService = inject(BusService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  pickup = '';
  destination = '';
  date = '';
  timeSlot = 'all';
  busType = 'all';
  maxPrice = 1500;

  readonly busTypes = ['AC Multi-Axle', 'AC Seater', 'Executive Coach', 'Non-AC Seater'];
  readonly locations = signal<string[]>([]);
  readonly trips = signal<Trip[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      this.pickup = params.get('pickup') || '';
      this.destination = params.get('destination') || '';
      this.date = params.get('date') || '';
      this.loadTrips();
    });
  }

  loadTrips(): void {
    this.loading.set(true);
    this.error.set('');
    this.busService
      .searchTrips({
        pickup: this.pickup.trim() || undefined,
        destination: this.destination.trim() || undefined,
        date: this.date || undefined,
        timeSlot: this.timeSlot,
        busType: this.busType,
        maxPrice: Number(this.maxPrice),
      })
      .subscribe({
        next: (data) => {
          this.trips.set(data.trips || []);
          if (data.locations?.length) {
            this.locations.set(data.locations);
          }
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(extractErrorMessage(err));
          this.loading.set(false);
        },
      });
  }

  runSearch(): void {
    void this.router.navigate(['/search'], {
      queryParams: {
        pickup: this.pickup.trim() || undefined,
        destination: this.destination.trim() || undefined,
        date: this.date || undefined,
      },
    });
  }

  resetFilters(): void {
    this.timeSlot = 'all';
    this.busType = 'all';
    this.maxPrice = 1500;
    this.loadTrips();
  }

  showAllTrips(): void {
    this.pickup = '';
    this.destination = '';
    this.date = '';
    this.timeSlot = 'all';
    this.busType = 'all';
    this.maxPrice = 1500;
    void this.router.navigate(['/search']);
  }

  viewSeats(trip: Trip): void {
    void this.router.navigate(['/trips', trip.id, 'seats']);
  }
}
