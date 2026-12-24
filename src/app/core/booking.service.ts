import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Booking } from '../models/easybus.models';

@Injectable({ providedIn: 'root' })
export class BookingService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = '/api';

  createBooking(payload: {
    tripId: string;
    customerName: string;
    mobile: string;
    email?: string;
    seats: string[];
  }): Observable<{ message: string; booking: Booking }> {
    return this.http.post<{ message: string; booking: Booking }>(
      `${this.apiBase}/bookings`,
      payload
    );
  }

  getBookingById(bookingId: string): Observable<{ booking: Booking }> {
    return this.http.get<{ booking: Booking }>(
      `${this.apiBase}/bookings/${encodeURIComponent(bookingId)}`
    );
  }

  getMyBookings(mobile?: string): Observable<{ bookings: Booking[]; guestLookup?: boolean }> {
    let params = new HttpParams();
    if (mobile) params = params.set('mobile', mobile);
    return this.http.get<{ bookings: Booking[]; guestLookup?: boolean }>(
      `${this.apiBase}/my-bookings`,
      { params }
    );
  }

  cancelBooking(
    bookingId: string,
    mobile?: string
  ): Observable<{ message: string; booking: Booking }> {
    return this.http.put<{ message: string; booking: Booking }>(
      `${this.apiBase}/bookings/${encodeURIComponent(bookingId)}/cancel`,
      { mobile: mobile || '' }
    );
  }

  downloadTicket(bookingId: string): Observable<Blob> {
    const filename = `EasyBus-Ticket-${bookingId}.pdf`;
    return this.http
      .get(`${this.apiBase}/bookings/${encodeURIComponent(bookingId)}/ticket`, {
        responseType: 'blob',
      })
      .pipe(
        tap((blob) => {
          const url = URL.createObjectURL(blob);
          const anchor = document.createElement('a');
          anchor.href = url;
          anchor.download = filename;
          document.body.appendChild(anchor);
          anchor.click();
          document.body.removeChild(anchor);
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        })
      );
  }
}
