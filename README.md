# EasyBus – Online Bus Booking Application

**Developed by SARAVANA KUMAR M**

EasyBus is a full-stack online bus booking web application featuring a **Modern Angular** frontend and a modular **Node.js + Express.js + MySQL (`mysql2`)** REST API backend. Every bus supports exactly **60 seats** (`01`–`60` in a 2+2 seating layout), transactional seat locking to prevent double-booking, downloadable **PDFKit** boarding slips, booking confirmation SMS hooks, and an automated **15-minute pickup reminder** scheduler.

---

## Key Features

### Customer Portal
- Search active buses and trips by pickup location, destination, and journey date.
- Filter search results by departure time, bus type, and price range.
- Interactive **60-seat layout** (`AVAILABLE`, `BOOKED`, `SELECTED`, `BLOCKED`) with live seat count and total fare calculation.
- Passenger booking form with Indian 10-digit mobile number validation and server-side fare verification.
- Booking confirmation summary with downloadable **PDF ticket / boarding slip**.
- Customer registration, sign-in, booking history (**My Bookings**), and ticket cancellation with automatic seat release.
- Contact page (`support@easybus.com`).

### Admin Console
- Dedicated separate Admin Login (`/admin/login`) protected by role-based authorization.
- Dashboard analytics (active buses, trips, bookings, available/booked seats, revenue).
- Bus management (enforces fixed 60-seat capacity per bus).
- Route management and trip scheduling (auto-seeds 60 seats per trip and prevents overlapping bus schedules).
- Paginated booking management with search and Reset/Apply filters.
- SMS history audit log tracking confirmation and 15-minute reminder messages.

---

## Tech Stack

- **Frontend:** Angular 22 (standalone components, signals, lazy-loaded routes), TypeScript, Bootstrap 5, Font Awesome, SweetAlert2, served by Express (`server.ts`) on port `3000`.
- **Backend API (`backend/`):** Node.js (CommonJS), Express.js, MySQL (`mysql2/promise`), JWT (`jsonwebtoken`), `bcryptjs`, `joi`, `pdfkit`, `node-cron`, `helmet`, `cors`, `morgan`, `express-rate-limit`.
- **Database:** MySQL 8.x (`easybus_db` with 9 normalized tables in `backend/database/easybus.sql`).

---

## Project Structure

```text
├── src/                      # Modern Angular 22 frontend (customer & admin modules)
├── public/                   # Logos, favicons, and static assets
├── server.ts                 # Root Express server serving dist/easybus/browser on port 3000
├── angular.json              # Angular workspace configuration
├── package.json              # Frontend build & runtime scripts
└── backend/                  # Standalone CommonJS Node.js + Express + MySQL REST API
    ├── server.js             # API entry point (default port 5000)
    ├── app.js                # Middleware, CORS, rate limiters, and route mounting
    ├── .env.example          # Database, JWT, admin passcode, and SMS provider variables
    ├── config/               # MySQL pool & SMS adapter config
    ├── routes/               # auth, bus, route, trip, booking, admin routes
    ├── controllers/          # Request/response controllers
    ├── services/             # Business logic, PDFKit ticket, SMS & booking transactions
    ├── middleware/           # Auth, admin role guard, Joi validation, error handler
    ├── jobs/                 # 15-minute pickup reminder cron job (Asia/Kolkata)
    ├── utils/                # Response helpers, booking ID generator, IST date/time helpers
    ├── database/easybus.sql  # 9-table MySQL schema + Bengaluru sample data
    └── POSTMAN_TESTING.md    # Setup guide & 18 Postman API test cases
```

---

## Getting Started

### 1. Run the Frontend (Port `3000`)

```bash
npm install
npm run build
npm run dev
```

### 2. Run the MySQL Backend API (Port `5000`)

1. Copy the environment template and fill in your MySQL / Fastero database credentials, `JWT_SECRET`, and `ADMIN_PASSCODE`:
   ```bash
   cd backend
   cp .env.example .env
   ```
2. Import the database schema and sample Bengaluru routes/trips into your MySQL server:
   ```bash
   mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" -p < database/easybus.sql
   ```
   *(You can also run `backend/database/easybus.sql` directly inside your MySQL client or hosting SQL editor.)*
3. Install backend dependencies and start the server:
   ```bash
   npm install
   npm start
   ```
4. Verify the API at `http://localhost:5000/api/health`.

For full API endpoint documentation and **18 Postman test cases**, see [`backend/POSTMAN_TESTING.md`](backend/POSTMAN_TESTING.md).

---

## Network & Security Notes

- Keep all database credentials, `JWT_SECRET`, `ADMIN_PASSCODE`, and SMS API keys in `backend/.env` — never commit `.env` to version control.
- If your MySQL provider enforces an IP allowlist, allow inbound connections from the server/machine hosting `backend/` (or Fastero's outbound IPs if hosting the backend on Fastero).
- In default `SMS_PROVIDER=mock` mode, SMS messages are logged to the console and recorded as `PENDING` in `tbl_sms_history` — they are never falsely marked as `SENT` without confirmed provider delivery.

---

## Author

**Developed by SARAVANA KUMAR M**
- Support Email: `support@easybus.com`
