export type UserRole = 'customer' | 'admin';

export interface AuthUser {
  id: string;
  fullName: string;
  name?: string;
  mobile?: string;
  email?: string;
  role: UserRole;
}

export interface AuthResponse {
  message: string;
  token: string;
  user: AuthUser;
}

export interface AdminSetupStatus {
  needsSetup: boolean;
  mode: 'env' | 'claimed' | 'needs_setup';
}

export type BusType = 'AC Seater' | 'AC Multi-Axle' | 'Non-AC Seater' | 'Executive Coach';
export type BusStatus = 'Active' | 'Maintenance' | 'Inactive';

export interface Bus {
  id: string;
  busName: string;
  busNumber: string;
  busType: BusType;
  totalSeats: number;
  status: BusStatus;
  amenities: string[];
}

export interface RouteRecord {
  id: string;
  routeName: string;
  pickupLocation: string;
  destination: string;
  distanceKm: number;
  estimatedDuration: string;
}

export type TripStatus = 'Scheduled' | 'Departed' | 'Completed' | 'Cancelled';

export interface Trip {
  id: string;
  busId: string;
  routeId: string;
  busName: string;
  busNumber: string;
  busType: BusType;
  totalSeats: number;
  amenities: string[];
  pickupLocation: string;
  destination: string;
  routeName: string;
  distanceKm: number;
  travelDate: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  ticketPrice: number;
  status: TripStatus;
  availableSeats: number;
  bookedSeatsCount: number;
  disabledSeatsCount: number;
}

export interface TripSearchQuery {
  pickup?: string;
  destination?: string;
  date?: string;
  busType?: string;
  timeSlot?: string;
  maxPrice?: number;
}

export interface TripSearchResponse {
  trips: Trip[];
  locations: string[];
  defaultDate: string;
}

export type SeatStatus = 'available' | 'booked' | 'disabled';

export interface Seat {
  seatNumber: string;
  row: string;
  column: number;
  position: 'Window' | 'Aisle';
  side: 'left' | 'right';
  status: SeatStatus;
  price: number;
}

export interface TripSeatsResponse {
  trip: Trip;
  totalSeats: number;
  seats: Seat[];
  fetchedAt: string;
}

export interface PendingSelection {
  trip: Trip;
  selectedSeats: string[];
  totalAmount: number;
}

export interface Booking {
  id: string;
  tripId: string;
  userId: string | null;
  customerName: string;
  mobile: string;
  email: string;
  busName: string;
  busNumber: string;
  busType: string;
  pickupLocation: string;
  destination: string;
  travelDate: string;
  pickupTime: string;
  arrivalTime: string;
  seats: string[];
  seatPrice: number;
  totalAmount: number;
  status: 'Confirmed' | 'Cancelled';
  bookedAt: string;
  cancelledAt?: string;
}

export interface SmsRecord {
  id: string;
  bookingId: string;
  customerName: string;
  mobile: string;
  smsType: 'Booking Confirmation' | 'Pickup Reminder';
  status: 'Sent' | 'Scheduled' | 'Failed';
  sentDate: string;
  failureReason: string;
  messagePreview: string;
}

export interface DashboardSummary {
  totalBuses: number;
  totalTrips: number;
  totalBookings: number;
  confirmedBookings: number;
  availableSeats: number;
  bookedSeats: number;
  totalRevenue: number;
}

export interface RouteStat {
  routeLabel: string;
  revenue: number;
  percent: number;
}

export interface AdminDashboardResponse {
  summary: DashboardSummary;
  routeStats: RouteStat[];
  recentBookings: Booking[];
  upcomingTrips: Trip[];
}

export interface AdminTripsResponse {
  trips: Trip[];
  buses: Bus[];
  routes: RouteRecord[];
}
