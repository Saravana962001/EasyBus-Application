# EasyBus Backend — Setup & Postman Testing Guide

CommonJS **Node.js + Express.js + MySQL (`mysql2`)** REST API for EasyBus (60-seat booking, PDFKit boarding slips, JWT auth, and 15-minute pickup reminder scheduler).

---

## 1. Folder Structure

```text
backend/
├── server.js
├── app.js
├── package.json
├── .env.example
├── config/
│   ├── db.js
│   └── sms.config.js
├── routes/
│   ├── auth.routes.js
│   ├── bus.routes.js
│   ├── route.routes.js
│   ├── trip.routes.js
│   ├── booking.routes.js
│   └── admin.routes.js
├── controllers/
│   ├── auth.controller.js
│   ├── bus.controller.js
│   ├── route.controller.js
│   ├── trip.controller.js
│   ├── booking.controller.js
│   └── admin.controller.js
├── services/
│   ├── auth.service.js
│   ├── bus.service.js
│   ├── route.service.js
│   ├── trip.service.js
│   ├── booking.service.js
│   ├── ticket.service.js
│   └── sms.service.js
├── middleware/
│   ├── auth.middleware.js
│   ├── admin.middleware.js
│   ├── error.middleware.js
│   └── validation.middleware.js
├── jobs/
│   └── pickupReminder.job.js
├── utils/
│   ├── response.js
│   ├── generateBookingId.js
│   └── dateTime.js
├── uploads/tickets/
└── database/
    └── easybus.sql
```

---

## 2. Database Setup (Fastero / MySQL 8.x)

1. Copy the environment template:
   ```bash
   cd backend
   cp .env.example .env
   ```
2. Fill in your **Fastero / MySQL** connection details inside `backend/.env`:
   ```env
   PORT=5000
   DB_HOST=your-fastero-mysql-host
   DB_USER=your-mysql-user
   DB_PASSWORD=your-mysql-password
   DB_NAME=easybus_db
   DB_PORT=3306
   DB_SSL=true          # set false if your MySQL host does not require TLS

   JWT_SECRET=replace-with-a-long-random-secret
   ADMIN_PASSCODE=replace-with-a-strong-admin-passcode
   ```
3. Import the schema + Bengaluru sample data:
   ```bash
   mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" -p < database/easybus.sql
   ```
   *(Or open `database/easybus.sql` inside your Fastero / phpMyAdmin / MySQL Workbench SQL editor and run it once.)*
4. Install dependencies and start the server:
   ```bash
   npm install
   npm start
   ```
   Expected startup logs:
   - `[SERVER] EasyBus API listening on http://localhost:5000`
   - `[DB] Connected to MySQL database "easybus_db" ...`
   - `[REMINDER] Pickup reminder cron job started (every minute, timezone=Asia/Kolkata).`

> **SMS Provider Note:** Leave `SMS_PROVIDER=mock` during testing. In mock mode, messages are logged to the console and recorded as `PENDING` in `tbl_sms_history` — the backend never falsely marks mock or rejected messages as `SENT`. Configure `fast2sms`, `msg91`, or `custom` credentials in `.env` for live SMS delivery.

---

## 3. Postman Variables

Create a Postman Environment with:
- `baseUrl` = `http://localhost:5000/api`
- `customerToken` = *(paste JWT from Test 2)*
- `adminToken` = *(paste JWT from Test 3)*
- `bookingId` = *(paste `booking_id` from Test 8)*

---

## 4. Postman Test Cases (18 Cases)

### 1. Health Check
- `GET {{baseUrl}}/health`
- Expected: `200 OK` with `"database": "connected"` and `"sms_mode": "mock"`.

### 2. Register Customer
- `POST {{baseUrl}}/auth/register`
```json
{
  "full_name": "Arun Kumar",
  "mobile_no": "9876501234",
  "email": "arun@example.com",
  "password": "StrongPassword123"
}
```
- Expected: `201 Created` returning `token` and `user` (role `CUSTOMER`).

### 3. Login Customer
- `POST {{baseUrl}}/auth/login`
```json
{
  "mobile_no": "9876501234",
  "password": "StrongPassword123"
}
```
- Expected: `200 OK` returning `token`. Save to `customerToken`.

### 4. Admin Login (Separate Endpoint)
- `POST {{baseUrl}}/auth/admin/login`
```json
{
  "password": "YOUR_ADMIN_PASSCODE_FROM_ENV"
}
```
- Expected: `200 OK` returning `token` (role `ADMIN`). Save to `adminToken`.

### 5. Current Authenticated Profile
- `GET {{baseUrl}}/auth/me`
- Header: `Authorization: Bearer {{customerToken}}`
- Expected: `200 OK` with current user profile.

### 6. List Active Buses & Routes
- `GET {{baseUrl}}/buses`
- `GET {{baseUrl}}/routes`
- Expected: `200 OK` with Bengaluru sample buses (`total_seats: 60`) and routes (`Kothnur → Electronic City`, `Gottigere → Hebbal`).

### 7. Search Trips
- `GET {{baseUrl}}/trips?pickup_location=Kothnur&destination=Electronic%20City`
- Expected: `200 OK` with matching active trips and live `available_seats` / `booked_seats`.

### 8. View 60-Seat Layout for a Trip
- `GET {{baseUrl}}/trips/101/seats`
- Expected: `200 OK` returning exactly 60 seats (`01` through `60`) with `AVAILABLE`, `BOOKED` (`01`, `02`), and `BLOCKED` (`59`, `60`).

### 9. Create Booking (Transactional Seat Locking)
- `POST {{baseUrl}}/bookings`
- Header: `Authorization: Bearer {{customerToken}}` *(optional for guest bookings)*
```json
{
  "trip_id": 101,
  "customer_name": "Arun Kumar",
  "mobile_no": "9876501234",
  "pickup_point": "Kothnur",
  "seat_numbers": ["03", "04"]
}
```
- Expected: `201 Created` with `booking_id`, `booking_code`, server-calculated `total_amount`, `sms_notification`, and a queued `PICKUP_15_MIN` reminder in `tbl_sms_reminder_queue`. Save `booking_id`.

### 10. Double-Booking Conflict Protection
- Repeat **Test 9** with `"seat_numbers": ["03"]`.
- Expected: `409 Conflict` stating seat `03` is already booked.

### 11. Validation Failure — Invalid Mobile / Non-60 Seat
- `POST {{baseUrl}}/bookings` with `"mobile_no": "12345"` or `"seat_numbers": ["61"]`.
- Expected: `400 Bad Request` with field validation details.

### 12. Get Booking Details (Ownership Verified)
- `GET {{baseUrl}}/bookings/{{bookingId}}`
- Header: `Authorization: Bearer {{customerToken}}` *(or `?mobile_no=9876501234` for guest bookings)*
- Expected: `200 OK` with booking & seat list.

### 13. Download PDF Boarding Slip
- `GET {{baseUrl}}/bookings/{{bookingId}}/ticket`
- Header: `Authorization: Bearer {{customerToken}}`
- Expected: `200 OK` with `Content-Type: application/pdf` (use Postman **Send and Download**).

### 14. Customer Booking History
- `GET {{baseUrl}}/my-bookings`
- Header: `Authorization: Bearer {{customerToken}}`
- Expected: `200 OK` listing all bookings owned by the authenticated customer.

### 15. Cancel Booking & Release Seats
- `PUT {{baseUrl}}/bookings/{{bookingId}}/cancel`
- Header: `Authorization: Bearer {{customerToken}}`
```json
{
  "mobile_no": "9876501234"
}
```
- Expected: `200 OK` (subject to `CANCELLATION_CUTOFF_MINUTES`); seats `03` & `04` return to `AVAILABLE` and reminder is marked `CANCELLED`.

### 16. Admin Authorization Guard Check
- `GET {{baseUrl}}/admin/dashboard` with `Authorization: Bearer {{customerToken}}` (customer role).
- Expected: `403 Forbidden`.
- Retry with `Authorization: Bearer {{adminToken}}`: `200 OK` with live KPIs.

### 17. Admin Create Bus (Fixed 60 Seats) & Create Trip
- `POST {{baseUrl}}/admin/buses` (Header: `Authorization: Bearer {{adminToken}}`)
```json
{
  "bus_name": "EasyBus Whitefield Express",
  "bus_number": "KA 03 EB 6099",
  "bus_type": "Executive Coach",
  "total_seats": 60,
  "bus_status": "ACTIVE"
}
```
- Expected: `201 Created` (`"total_seats": 50` returns `400 Bad Request`).
- `POST {{baseUrl}}/admin/trips` with `bus_id`, `route_id`, `travel_date`, `departure_time`, `arrival_time`, `ticket_price` auto-generates 60 seat rows (`01`–`60`).

### 18. Admin Paginated Bookings & SMS History Audit
- `GET {{baseUrl}}/admin/bookings?page=1&limit=10&booking_status=CONFIRMED`
- `GET {{baseUrl}}/admin/sms-history?sms_type=BOOKING_CONFIRMATION`
- Header: `Authorization: Bearer {{adminToken}}`
- Expected: `200 OK` with filtered results and pagination metadata.
