import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AdminDashboardResponse,
  AdminTripsResponse,
  Booking,
  Bus,
  BusStatus,
  BusType,
  RouteRecord,
  SmsRecord,
  Trip,
  TripStatus,
} from '../models/easybus.models';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly apiBase = '/api';

  getDashboard(): Observable<AdminDashboardResponse> {
    return this.http.get<AdminDashboardResponse>(`${this.apiBase}/admin/dashboard`);
  }

  // Buses
  getBuses(): Observable<{ buses: Bus[] }> {
    return this.http.get<{ buses: Bus[] }>(`${this.apiBase}/admin/buses`);
  }

  createBus(payload: {
    busName: string;
    busNumber: string;
    busType: BusType;
    totalSeats: number;
    status: BusStatus;
  }): Observable<{ message: string; bus: Bus }> {
    return this.http.post<{ message: string; bus: Bus }>(`${this.apiBase}/admin/buses`, payload);
  }

  updateBus(
    id: string,
    payload: {
      busName: string;
      busNumber: string;
      busType: BusType;
      totalSeats: number;
      status: BusStatus;
    }
  ): Observable<{ message: string; bus: Bus }> {
    return this.http.put<{ message: string; bus: Bus }>(
      `${this.apiBase}/admin/buses/${encodeURIComponent(id)}`,
      payload
    );
  }

  deleteBus(id: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(
      `${this.apiBase}/admin/buses/${encodeURIComponent(id)}`
    );
  }

  // Routes
  getRoutes(): Observable<{ routes: RouteRecord[] }> {
    return this.http.get<{ routes: RouteRecord[] }>(`${this.apiBase}/admin/routes`);
  }

  createRoute(payload: {
    pickupLocation: string;
    destination: string;
    routeName?: string;
    distanceKm?: number;
    estimatedDuration?: string;
  }): Observable<{ message: string; route: RouteRecord }> {
    return this.http.post<{ message: string; route: RouteRecord }>(
      `${this.apiBase}/admin/routes`,
      payload
    );
  }

  updateRoute(
    id: string,
    payload: {
      pickupLocation: string;
      destination: string;
      routeName?: string;
      distanceKm?: number;
      estimatedDuration?: string;
    }
  ): Observable<{ message: string; route: RouteRecord }> {
    return this.http.put<{ message: string; route: RouteRecord }>(
      `${this.apiBase}/admin/routes/${encodeURIComponent(id)}`,
      payload
    );
  }

  // Trips
  getTrips(): Observable<AdminTripsResponse> {
    return this.http.get<AdminTripsResponse>(`${this.apiBase}/admin/trips`);
  }

  createTrip(payload: {
    busId: string;
    routeId: string;
    travelDate: string;
    departureTime: string;
    arrivalTime: string;
    ticketPrice: number;
    status: TripStatus;
  }): Observable<{ message: string; trip: Trip }> {
    return this.http.post<{ message: string; trip: Trip }>(`${this.apiBase}/admin/trips`, payload);
  }

  updateTrip(
    id: string,
    payload: {
      busId: string;
      routeId: string;
      travelDate: string;
      departureTime: string;
      arrivalTime: string;
      ticketPrice: number;
      status: TripStatus;
    }
  ): Observable<{ message: string; trip: Trip }> {
    return this.http.put<{ message: string; trip: Trip }>(
      `${this.apiBase}/admin/trips/${encodeURIComponent(id)}`,
      payload
    );
  }

  // Bookings
  getBookings(filters: {
    bookingId?: string;
    date?: string;
    status?: string;
  }): Observable<{ bookings: Booking[] }> {
    let params = new HttpParams();
    if (filters.bookingId) params = params.set('bookingId', filters.bookingId);
    if (filters.date) params = params.set('date', filters.date);
    if (filters.status && filters.status !== 'all') params = params.set('status', filters.status);
    return this.http.get<{ bookings: Booking[] }>(`${this.apiBase}/admin/bookings`, { params });
  }

  cancelBooking(bookingId: string): Observable<{ message: string; booking: Booking }> {
    return this.http.put<{ message: string; booking: Booking }>(
      `${this.apiBase}/bookings/${encodeURIComponent(bookingId)}/cancel`,
      {}
    );
  }

  // SMS History
  getSmsHistory(): Observable<{ smsHistory: SmsRecord[] }> {
    return this.http.get<{ smsHistory: SmsRecord[] }>(`${this.apiBase}/admin/sms-history`);
  }
}
