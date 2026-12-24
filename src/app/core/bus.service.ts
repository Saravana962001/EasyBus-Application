import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import {
  PendingSelection,
  TripSearchQuery,
  TripSearchResponse,
  TripSeatsResponse,
} from '../models/easybus.models';

@Injectable({ providedIn: 'root' })
export class BusService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = '/api';

  private readonly _draftSearch = signal<{ pickup: string; destination: string; date: string }>({
    pickup: 'Chennai',
    destination: 'Bengaluru',
    date: '',
  });
  private readonly _pendingSelection = signal<PendingSelection | null>(null);

  readonly draftSearch = this._draftSearch.asReadonly();
  readonly pendingSelection = this._pendingSelection.asReadonly();

  setDraftSearch(search: { pickup: string; destination: string; date: string }): void {
    this._draftSearch.set({ ...search });
  }

  setPendingSelection(selection: PendingSelection): void {
    this._pendingSelection.set({
      trip: selection.trip,
      selectedSeats: [...selection.selectedSeats],
      totalAmount: selection.totalAmount,
    });
  }

  clearPendingSelection(): void {
    this._pendingSelection.set(null);
  }

  searchTrips(query: TripSearchQuery): Observable<TripSearchResponse> {
    let params = new HttpParams();
    if (query.pickup) params = params.set('pickup', query.pickup);
    if (query.destination) params = params.set('destination', query.destination);
    if (query.date) params = params.set('date', query.date);
    if (query.busType && query.busType !== 'all') params = params.set('busType', query.busType);
    if (query.timeSlot && query.timeSlot !== 'all') params = params.set('timeSlot', query.timeSlot);
    if (query.maxPrice && query.maxPrice > 0) params = params.set('maxPrice', String(query.maxPrice));
    return this.http.get<TripSearchResponse>(`${this.apiBase}/trips`, { params });
  }

  getTripSeats(tripId: string): Observable<TripSeatsResponse> {
    return this.http.get<TripSeatsResponse>(
      `${this.apiBase}/trips/${encodeURIComponent(tripId)}/seats`
    );
  }
}
