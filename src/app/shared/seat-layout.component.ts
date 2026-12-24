import { Component, computed, input, output } from '@angular/core';
import { Seat } from '../models/easybus.models';

interface SeatRowGroup {
  label: string;
  left: Seat[];
  right: Seat[];
}

@Component({
  selector: 'eb-seat-layout',
  standalone: true,
  template: `
    <div class="eb-coach-shell">
      <div class="eb-coach-legend" aria-label="Seat status legend">
        <span class="eb-legend-item">
          <span class="eb-legend-swatch available" aria-hidden="true"></span> Available
        </span>
        <span class="eb-legend-item">
          <span class="eb-legend-swatch booked" aria-hidden="true">&times;</span> Booked
        </span>
        <span class="eb-legend-item">
          <span class="eb-legend-swatch selected" aria-hidden="true">&#10003;</span> Selected
        </span>
        <span class="eb-legend-item">
          <span class="eb-legend-swatch disabled" aria-hidden="true">&ndash;</span> Unavailable
        </span>
      </div>

      <div class="eb-coach-body" role="group" aria-label="60 seat bus layout">
        <div class="eb-coach-front">
          <span><i class="fa-solid fa-door-open me-1" aria-hidden="true"></i> Entry</span>
          <span class="eb-driver-box">
            <i class="fa-solid fa-circle-dot" aria-hidden="true"></i> Driver
          </span>
        </div>

        <div class="eb-seat-col-headers" aria-hidden="true">
          <span></span>
          <span>W</span>
          <span>A</span>
          <span>Aisle</span>
          <span>A</span>
          <span>W</span>
        </div>

        <div class="eb-seat-rows">
          @for (row of rows(); track row.label) {
            <div class="eb-seat-row">
              <span class="eb-row-label">{{ row.label }}</span>

              @for (seat of row.left; track seat.seatNumber) {
                <button
                  type="button"
                  class="eb-seat-btn"
                  [class]="getSeatClass(seat)"
                  [disabled]="seat.status === 'booked' || seat.status === 'disabled'"
                  (click)="onSeatClick(seat)"
                  [title]="'Seat ' + seat.seatNumber + ' (' + seat.position + ') — ' + getSeatLabel(seat)"
                  [attr.aria-label]="'Seat ' + seat.seatNumber + ' ' + seat.position + ' ' + getSeatLabel(seat)"
                >
                  <span>{{ seat.seatNumber }}</span>
                  <span class="eb-seat-sub">{{ getSeatSymbol(seat) }}</span>
                </button>
              }

              <span class="eb-aisle-space" aria-hidden="true">&middot;</span>

              @for (seat of row.right; track seat.seatNumber) {
                <button
                  type="button"
                  class="eb-seat-btn"
                  [class]="getSeatClass(seat)"
                  [disabled]="seat.status === 'booked' || seat.status === 'disabled'"
                  (click)="onSeatClick(seat)"
                  [title]="'Seat ' + seat.seatNumber + ' (' + seat.position + ') — ' + getSeatLabel(seat)"
                  [attr.aria-label]="'Seat ' + seat.seatNumber + ' ' + seat.position + ' ' + getSeatLabel(seat)"
                >
                  <span>{{ seat.seatNumber }}</span>
                  <span class="eb-seat-sub">{{ getSeatSymbol(seat) }}</span>
                </button>
              }
            </div>
          }
        </div>

        <div class="text-center text-muted small mt-3 pt-2 border-top">
          Rear Coach &middot; Total 60 Seats (15 Rows &times; 4)
        </div>
      </div>
    </div>
  `,
})
export class SeatLayoutComponent {
  readonly seats = input<Seat[]>([]);
  readonly selectedSeats = input<string[]>([]);
  readonly toggleSeat = output<Seat>();

  readonly rows = computed<SeatRowGroup[]>(() => {
    const grouped = new Map<string, SeatRowGroup>();
    for (const seat of this.seats()) {
      let group = grouped.get(seat.row);
      if (!group) {
        group = { label: seat.row, left: [], right: [] };
        grouped.set(seat.row, group);
      }
      if (seat.column <= 2) {
        group.left.push(seat);
      } else {
        group.right.push(seat);
      }
    }
    const result = Array.from(grouped.values());
    for (const row of result) {
      row.left.sort((a, b) => a.column - b.column);
      row.right.sort((a, b) => a.column - b.column);
    }
    return result;
  });

  private isSelected(seatNumber: string): boolean {
    return this.selectedSeats().includes(seatNumber);
  }

  getSeatClass(seat: Seat): string {
    if (seat.status === 'booked') return 'seat-booked';
    if (seat.status === 'disabled') return 'seat-disabled';
    if (this.isSelected(seat.seatNumber)) return 'seat-selected';
    return 'seat-available';
  }

  getSeatLabel(seat: Seat): string {
    if (seat.status === 'booked') return 'Booked';
    if (seat.status === 'disabled') return 'Unavailable';
    if (this.isSelected(seat.seatNumber)) return 'Selected';
    return 'Available';
  }

  getSeatSymbol(seat: Seat): string {
    if (seat.status === 'booked') return 'Booked';
    if (seat.status === 'disabled') return 'N/A';
    if (this.isSelected(seat.seatNumber)) return 'Picked';
    return 'Open';
  }

  onSeatClick(seat: Seat): void {
    if (seat.status === 'booked' || seat.status === 'disabled') return;
    this.toggleSeat.emit(seat);
  }
}
