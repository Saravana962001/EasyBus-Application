import { Routes } from '@angular/router';
import { adminGuard } from './core/admin.guard';

export const appRoutes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/home/home.component').then((m) => m.HomeComponent),
  },
  {
    path: 'search',
    loadComponent: () =>
      import('./pages/bus-search/bus-search.component').then((m) => m.BusSearchComponent),
  },
  {
    path: 'trips/:tripId/seats',
    loadComponent: () =>
      import('./pages/seat-selection/seat-selection.component').then(
        (m) => m.SeatSelectionComponent
      ),
  },
  {
    path: 'passenger-details',
    loadComponent: () =>
      import('./pages/passenger-details/passenger-details.component').then(
        (m) => m.PassengerDetailsComponent
      ),
  },
  {
    path: 'booking-confirmation/:bookingId',
    loadComponent: () =>
      import('./pages/booking-confirmation/booking-confirmation.component').then(
        (m) => m.BookingConfirmationComponent
      ),
  },
  {
    path: 'my-bookings',
    loadComponent: () =>
      import('./pages/my-bookings/my-bookings.component').then((m) => m.MyBookingsComponent),
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./pages/register/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'contact',
    loadComponent: () =>
      import('./pages/contact/contact.component').then((m) => m.ContactComponent),
  },
  {
    path: 'admin/login',
    loadComponent: () =>
      import('./pages/admin/login/admin-login.component').then(
        (m) => m.AdminLoginComponent
      ),
  },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin/dashboard/admin-dashboard.component').then(
        (m) => m.AdminDashboardComponent
      ),
  },
  {
    path: 'admin/buses',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin/buses/bus-management.component').then(
        (m) => m.BusManagementComponent
      ),
  },
  {
    path: 'admin/routes',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin/routes/route-management.component').then(
        (m) => m.RouteManagementComponent
      ),
  },
  {
    path: 'admin/trips',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin/trips/trip-management.component').then(
        (m) => m.TripManagementComponent
      ),
  },
  {
    path: 'admin/bookings',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin/bookings/booking-management.component').then(
        (m) => m.BookingManagementComponent
      ),
  },
  {
    path: 'admin/sms-history',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin/sms-history/sms-history.component').then(
        (m) => m.SmsHistoryComponent
      ),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
