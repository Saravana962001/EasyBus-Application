import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ANGULAR_DIST_DIR = path.resolve(__dirname, 'dist', 'easybus', 'browser');

// =========================================================================
// TYPES
// =========================================================================
interface UserRecord {
  id: string;
  fullName: string;
  mobile: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  role: 'customer' | 'admin';
  createdAt: string;
}

interface SessionRecord {
  token: string;
  userId: string;
  role: 'customer' | 'admin';
  fullName: string;
  mobile: string;
  email: string;
  expiresAt: number;
}

interface BusRecord {
  id: string;
  busName: string;
  busNumber: string;
  busType: 'AC Seater' | 'AC Multi-Axle' | 'Non-AC Seater' | 'Executive Coach';
  totalSeats: number;
  status: 'Active' | 'Maintenance' | 'Inactive';
  amenities: string[];
}

interface RouteRecord {
  id: string;
  routeName: string;
  pickupLocation: string;
  destination: string;
  distanceKm: number;
  estimatedDuration: string;
}

interface TripRecord {
  id: string;
  busId: string;
  routeId: string;
  travelDate: string; // YYYY-MM-DD
  departureTime: string; // HH:mm
  arrivalTime: string; // HH:mm
  ticketPrice: number;
  status: 'Scheduled' | 'Departed' | 'Completed' | 'Cancelled';
  bookedSeats: string[];
  disabledSeats: string[];
}

interface BookingRecord {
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

interface SmsRecord {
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

interface AuthedRequest extends Request {
  session?: SessionRecord;
}

// =========================================================================
// HELPERS & SEAT GENERATION (EXACTLY 60 SEATS: 15 rows A-O x 4 seats)
// =========================================================================
const ROW_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O'];

function generate60SeatCodes(): string[] {
  const codes: string[] = [];
  for (const row of ROW_LETTERS) {
    for (let col = 1; col <= 4; col++) {
      codes.push(`${row}0${col}`);
    }
  }
  return codes;
}

const ALL_SEAT_CODES = generate60SeatCodes(); // length === 60
const ALL_SEAT_SET = new Set(ALL_SEAT_CODES);

function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const stored = Buffer.from(storedHash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function formatDateOffset(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function isValidIndianMobile(mobile: string): boolean {
  return /^[6-9]\d{9}$/.test(String(mobile || '').trim());
}

function computeDurationLabel(dep: string, arr: string): string {
  const [dh, dm] = dep.split(':').map(Number);
  const [ah, am] = arr.split(':').map(Number);
  if ([dh, dm, ah, am].some((n) => Number.isNaN(n))) return '6h 00m';
  let diff = ah * 60 + am - (dh * 60 + dm);
  if (diff <= 0) diff += 24 * 60;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function sanitizeString(value: unknown, maxLen = 120): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

function makeBookingId(): string {
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  const digits = String(Math.floor(1000 + Math.random() * 9000));
  return `EB${digits}${suffix}`;
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

// =========================================================================
// IN-MEMORY STORE (Pre-seeded with realistic Indian intercity fleet)
// =========================================================================
const users: UserRecord[] = [];
const sessions = new Map<string, SessionRecord>();
let claimedAdminCredential: { salt: string; hash: string } | null = null;

const buses: BusRecord[] = [
  {
    id: 'BUS-101',
    busName: 'EasyBus Express Prime',
    busNumber: 'TN 01 AB 4520',
    busType: 'AC Multi-Axle',
    totalSeats: 60,
    status: 'Active',
    amenities: ['AC', 'Charging Point', 'Reading Light', 'Live GPS']
  },
  {
    id: 'BUS-102',
    busName: 'Deccan Cruiser',
    busNumber: 'KA 01 MJ 8841',
    busType: 'AC Seater',
    totalSeats: 60,
    status: 'Active',
    amenities: ['AC', 'Water Bottle', 'Charging Point']
  },
  {
    id: 'BUS-103',
    busName: 'Coastal Highway Liner',
    busNumber: 'TN 38 CL 2219',
    busType: 'Executive Coach',
    totalSeats: 60,
    status: 'Active',
    amenities: ['AC', 'Wi-Fi', 'Charging Point', 'Pushback Seats']
  },
  {
    id: 'BUS-104',
    busName: 'Sahyadri Direct',
    busNumber: 'MH 12 PX 7710',
    busType: 'Non-AC Seater',
    totalSeats: 60,
    status: 'Active',
    amenities: ['Pushback Seats', 'Reading Light']
  },
  {
    id: 'BUS-105',
    busName: 'Kaveri Comfort',
    busNumber: 'TN 09 KV 5402',
    busType: 'AC Seater',
    totalSeats: 60,
    status: 'Maintenance',
    amenities: ['AC', 'Charging Point']
  }
];

const routes: RouteRecord[] = [
  {
    id: 'RT-01',
    routeName: 'Chennai to Bengaluru Expressway',
    pickupLocation: 'Chennai',
    destination: 'Bengaluru',
    distanceKm: 348,
    estimatedDuration: '6h 30m'
  },
  {
    id: 'RT-02',
    routeName: 'Bengaluru to Hyderabad NH44',
    pickupLocation: 'Bengaluru',
    destination: 'Hyderabad',
    distanceKm: 572,
    estimatedDuration: '9h 15m'
  },
  {
    id: 'RT-03',
    routeName: 'Mumbai to Pune Express',
    pickupLocation: 'Mumbai',
    destination: 'Pune',
    distanceKm: 149,
    estimatedDuration: '3h 30m'
  },
  {
    id: 'RT-04',
    routeName: 'Chennai to Coimbatore Fast Line',
    pickupLocation: 'Chennai',
    destination: 'Coimbatore',
    distanceKm: 505,
    estimatedDuration: '8h 30m'
  },
  {
    id: 'RT-05',
    routeName: 'Coimbatore to Madurai Direct',
    pickupLocation: 'Coimbatore',
    destination: 'Madurai',
    distanceKm: 215,
    estimatedDuration: '4h 30m'
  }
];

const today = formatDateOffset(0);
const tomorrow = formatDateOffset(1);
const dayAfter = formatDateOffset(2);

const trips: TripRecord[] = [
  {
    id: 'TRP-201',
    busId: 'BUS-101',
    routeId: 'RT-01',
    travelDate: today,
    departureTime: '06:30',
    arrivalTime: '13:00',
    ticketPrice: 780,
    status: 'Scheduled',
    bookedSeats: ['A01', 'A02', 'B03', 'B04', 'C01', 'D02', 'E03', 'E04', 'G01', 'H02', 'I03', 'J04'],
    disabledSeats: ['O01', 'O04']
  },
  {
    id: 'TRP-202',
    busId: 'BUS-102',
    routeId: 'RT-01',
    travelDate: today,
    departureTime: '14:00',
    arrivalTime: '20:30',
    ticketPrice: 650,
    status: 'Scheduled',
    bookedSeats: ['A03', 'A04', 'C02', 'C03', 'F01', 'F02', 'K01', 'L04'],
    disabledSeats: ['O02']
  },
  {
    id: 'TRP-203',
    busId: 'BUS-103',
    routeId: 'RT-01',
    travelDate: today,
    departureTime: '22:15',
    arrivalTime: '04:45',
    ticketPrice: 920,
    status: 'Scheduled',
    bookedSeats: ['A01', 'A02', 'A03', 'B01', 'B02', 'D03', 'D04', 'E01', 'G03', 'G04', 'H01', 'H02', 'K03', 'M01', 'M02'],
    disabledSeats: []
  },
  {
    id: 'TRP-204',
    busId: 'BUS-104',
    routeId: 'RT-01',
    travelDate: today,
    departureTime: '20:00',
    arrivalTime: '02:45',
    ticketPrice: 480,
    status: 'Scheduled',
    bookedSeats: ['B01', 'C04', 'E02', 'J01', 'J02'],
    disabledSeats: ['O01', 'O02']
  },
  {
    id: 'TRP-205',
    busId: 'BUS-101',
    routeId: 'RT-01',
    travelDate: tomorrow,
    departureTime: '07:00',
    arrivalTime: '13:30',
    ticketPrice: 780,
    status: 'Scheduled',
    bookedSeats: ['A01', 'B02', 'D04', 'F03', 'G02'],
    disabledSeats: []
  },
  {
    id: 'TRP-206',
    busId: 'BUS-102',
    routeId: 'RT-02',
    travelDate: today,
    departureTime: '21:30',
    arrivalTime: '06:45',
    ticketPrice: 1120,
    status: 'Scheduled',
    bookedSeats: ['A01', 'A02', 'C01', 'C02', 'E03', 'E04', 'I01', 'I02', 'L03'],
    disabledSeats: ['O03', 'O04']
  },
  {
    id: 'TRP-207',
    busId: 'BUS-103',
    routeId: 'RT-03',
    travelDate: today,
    departureTime: '08:00',
    arrivalTime: '11:30',
    ticketPrice: 420,
    status: 'Scheduled',
    bookedSeats: ['A04', 'B01', 'B02', 'D02', 'F04', 'G01', 'H03'],
    disabledSeats: []
  },
  {
    id: 'TRP-208',
    busId: 'BUS-101',
    routeId: 'RT-04',
    travelDate: today,
    departureTime: '22:00',
    arrivalTime: '06:30',
    ticketPrice: 890,
    status: 'Scheduled',
    bookedSeats: ['A01', 'A04', 'B03', 'C02', 'D01', 'E04', 'F02', 'H01', 'K02', 'N03'],
    disabledSeats: ['O01']
  },
  {
    id: 'TRP-209',
    busId: 'BUS-104',
    routeId: 'RT-05',
    travelDate: tomorrow,
    departureTime: '09:30',
    arrivalTime: '14:00',
    ticketPrice: 360,
    status: 'Scheduled',
    bookedSeats: ['A01', 'A02', 'C03'],
    disabledSeats: []
  },
  {
    id: 'TRP-210',
    busId: 'BUS-103',
    routeId: 'RT-02',
    travelDate: dayAfter,
    departureTime: '20:45',
    arrivalTime: '06:00',
    ticketPrice: 1180,
    status: 'Scheduled',
    bookedSeats: ['B01', 'B02'],
    disabledSeats: []
  }
];

const bookings: BookingRecord[] = [
  {
    id: 'EB4821A7',
    tripId: 'TRP-201',
    userId: null,
    customerName: 'Arun Karthik',
    mobile: '9840123456',
    email: 'arun.k@example.com',
    busName: 'EasyBus Express Prime',
    busNumber: 'TN 01 AB 4520',
    busType: 'AC Multi-Axle',
    pickupLocation: 'Chennai',
    destination: 'Bengaluru',
    travelDate: today,
    pickupTime: '06:30',
    arrivalTime: '13:00',
    seats: ['A01', 'A02'],
    seatPrice: 780,
    totalAmount: 1560,
    status: 'Confirmed',
    bookedAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString()
  },
  {
    id: 'EB7392C4',
    tripId: 'TRP-203',
    userId: null,
    customerName: 'Priya Menon',
    mobile: '9790456123',
    email: 'priya.m@example.com',
    busName: 'Coastal Highway Liner',
    busNumber: 'TN 38 CL 2219',
    busType: 'Executive Coach',
    pickupLocation: 'Chennai',
    destination: 'Bengaluru',
    travelDate: today,
    pickupTime: '22:15',
    arrivalTime: '04:45',
    seats: ['B01', 'B02'],
    seatPrice: 920,
    totalAmount: 1840,
    status: 'Confirmed',
    bookedAt: new Date(Date.now() - 5 * 3600 * 1000).toISOString()
  },
  {
    id: 'EB9104F2',
    tripId: 'TRP-207',
    userId: null,
    customerName: 'Rohan Kulkarni',
    mobile: '9822334455',
    email: 'rohan.k@example.com',
    busName: 'Coastal Highway Liner',
    busNumber: 'TN 38 CL 2219',
    busType: 'Executive Coach',
    pickupLocation: 'Mumbai',
    destination: 'Pune',
    travelDate: today,
    pickupTime: '08:00',
    arrivalTime: '11:30',
    seats: ['A04'],
    seatPrice: 420,
    totalAmount: 420,
    status: 'Confirmed',
    bookedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString()
  }
];

const smsHistory: SmsRecord[] = [
  {
    id: 'SMS-501',
    bookingId: 'EB4821A7',
    customerName: 'Arun Karthik',
    mobile: '9840123456',
    smsType: 'Booking Confirmation',
    status: 'Sent',
    sentDate: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    failureReason: '',
    messagePreview: 'EasyBus Booking EB4821A7 confirmed. Seats A01, A02 · Chennai to Bengaluru at 06:30.'
  },
  {
    id: 'SMS-502',
    bookingId: 'EB4821A7',
    customerName: 'Arun Karthik',
    mobile: '9840123456',
    smsType: 'Pickup Reminder',
    status: 'Scheduled',
    sentDate: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    failureReason: '',
    messagePreview: 'Reminder: EasyBus EB4821A7 departs in 15 mins from Chennai.'
  },
  {
    id: 'SMS-503',
    bookingId: 'EB7392C4',
    customerName: 'Priya Menon',
    mobile: '9790456123',
    smsType: 'Booking Confirmation',
    status: 'Sent',
    sentDate: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
    failureReason: '',
    messagePreview: 'EasyBus Booking EB7392C4 confirmed. Seats B01, B02 · Chennai to Bengaluru at 22:15.'
  },
  {
    id: 'SMS-504',
    bookingId: 'EB9104F2',
    customerName: 'Rohan Kulkarni',
    mobile: '9822334455',
    smsType: 'Booking Confirmation',
    status: 'Failed',
    sentDate: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    failureReason: 'DND filter temporarily blocked promotional sender route',
    messagePreview: 'EasyBus Booking EB9104F2 confirmed. Seat A04 · Mumbai to Pune at 08:00.'
  }
];

function hydrateTrip(trip: TripRecord) {
  const bus = buses.find((b) => b.id === trip.busId);
  const route = routes.find((r) => r.id === trip.routeId);
  const availableSeatsCount = Math.max(
    0,
    60 - trip.bookedSeats.length - trip.disabledSeats.length
  );
  return {
    id: trip.id,
    busId: trip.busId,
    routeId: trip.routeId,
    busName: bus ? bus.busName : 'EasyBus Coach',
    busNumber: bus ? bus.busNumber : 'N/A',
    busType: bus ? bus.busType : 'AC Seater',
    totalSeats: 60,
    amenities: bus ? bus.amenities : [],
    pickupLocation: route ? route.pickupLocation : 'Pickup',
    destination: route ? route.destination : 'Destination',
    routeName: route ? route.routeName : 'Route',
    distanceKm: route ? route.distanceKm : 0,
    travelDate: trip.travelDate,
    departureTime: trip.departureTime,
    arrivalTime: trip.arrivalTime,
    duration: route ? route.estimatedDuration : computeDurationLabel(trip.departureTime, trip.arrivalTime),
    ticketPrice: trip.ticketPrice,
    status: trip.status,
    availableSeats: availableSeatsCount,
    bookedSeatsCount: trip.bookedSeats.length,
    disabledSeatsCount: trip.disabledSeats.length
  };
}

// =========================================================================
// AUTH HELPERS & MIDDLEWARE
// =========================================================================
function createSession(user: {
  id: string;
  role: 'customer' | 'admin';
  fullName: string;
  mobile: string;
  email: string;
}): SessionRecord {
  const token = crypto.randomBytes(32).toString('hex');
  const session: SessionRecord = {
    token,
    userId: user.id,
    role: user.role,
    fullName: user.fullName,
    mobile: user.mobile,
    email: user.email,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000
  };
  sessions.set(token, session);
  return session;
}

function extractSession(req: AuthedRequest): SessionRecord | null {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  const session = sessions.get(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    sessions.delete(token);
    return null;
  }
  return session;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const session = extractSession(req);
  if (!session) {
    res.status(401).json({ message: 'Please sign in to continue.' });
    return;
  }
  req.session = session;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const session = extractSession(req);
  if (!session || session.role !== 'admin') {
    res.status(403).json({ message: 'Admin authorization required.' });
    return;
  }
  req.session = session;
  next();
}

function getAdminAuthMode(): 'env' | 'claimed' | 'needs_setup' {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
    return 'env';
  }
  if (claimedAdminCredential) {
    return 'claimed';
  }
  return 'needs_setup';
}

// =========================================================================
// EXPRESS APP SETUP
// =========================================================================
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Attach optional session for mixed endpoints
app.use((req: AuthedRequest, _res, next) => {
  const session = extractSession(req);
  if (session) req.session = session;
  next();
});

// Explicit CORS for standalone localhost testing (no wildcard on authenticated routes)
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowedOrigins = new Set([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:8080',
    'http://127.0.0.1:8080'
  ]);
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

// =========================================================================
// 1. CUSTOMER AUTH ROUTES
// =========================================================================
app.post('/api/auth/register', (req, res) => {
  const fullName = sanitizeString(req.body.fullName || req.body.name, 80);
  const mobile = sanitizeString(req.body.mobile, 15);
  const email = sanitizeString(req.body.email, 120).toLowerCase();
  const password = String(req.body.password || '');

  if (fullName.length < 2) {
    res.status(400).json({ message: 'Full name must be at least 2 characters.' });
    return;
  }
  if (!isValidIndianMobile(mobile)) {
    res.status(400).json({ message: 'Please enter a valid 10-digit Indian mobile number.' });
    return;
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ message: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    return;
  }
  if (users.some((u) => u.mobile === mobile)) {
    res.status(409).json({ message: 'An account with this mobile number already exists.' });
    return;
  }

  const { salt, hash } = hashPassword(password);
  const user: UserRecord = {
    id: makeId('USR'),
    fullName,
    mobile,
    email,
    passwordSalt: salt,
    passwordHash: hash,
    role: 'customer',
    createdAt: new Date().toISOString()
  };
  users.push(user);

  const session = createSession(user);
  res.status(201).json({
    message: 'Account registered successfully.',
    token: session.token,
    user: {
      id: user.id,
      fullName: user.fullName,
      name: user.fullName,
      mobile: user.mobile,
      email: user.email,
      role: user.role
    }
  });
});

app.post('/api/auth/login', (req, res) => {
  const mobile = sanitizeString(req.body.mobile, 15);
  const password = String(req.body.password || '');

  if (!isValidIndianMobile(mobile) || !password) {
    res.status(400).json({ message: 'Enter a valid 10-digit mobile number and password.' });
    return;
  }

  const user = users.find((u) => u.mobile === mobile && u.role === 'customer');
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    res.status(401).json({ message: 'Invalid mobile number or password.' });
    return;
  }

  const session = createSession(user);
  res.json({
    message: 'Signed in successfully.',
    token: session.token,
    user: {
      id: user.id,
      fullName: user.fullName,
      name: user.fullName,
      mobile: user.mobile,
      email: user.email,
      role: user.role
    }
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const s = req.session!;
  res.json({
    user: {
      id: s.userId,
      fullName: s.fullName,
      name: s.fullName,
      mobile: s.mobile,
      email: s.email,
      role: s.role
    }
  });
});

app.post('/api/auth/logout', (req: AuthedRequest, res) => {
  const session = extractSession(req);
  if (session) sessions.delete(session.token);
  res.json({ message: 'Signed out.' });
});

// =========================================================================
// 2. ADMIN AUTH & FIRST-RUN SETUP
// =========================================================================
app.get('/api/admin/setup-status', (_req, res) => {
  const mode = getAdminAuthMode();
  res.json({
    needsSetup: mode === 'needs_setup',
    mode
  });
});

app.post('/api/admin/setup', (req, res) => {
  if (getAdminAuthMode() !== 'needs_setup') {
    res.status(403).json({ message: 'Admin password is already configured.' });
    return;
  }
  const password = String(req.body.password || '');
  if (password.length < 8) {
    res.status(400).json({ message: 'Admin password must be at least 8 characters.' });
    return;
  }
  claimedAdminCredential = hashPassword(password);
  const session = createSession({
    id: 'ADMIN-001',
    role: 'admin',
    fullName: 'EasyBus Administrator',
    mobile: '',
    email: 'admin@easybus.example'
  });
  res.status(201).json({
    message: 'Admin password set and signed in.',
    token: session.token,
    user: {
      id: 'ADMIN-001',
      fullName: 'EasyBus Administrator',
      name: 'Administrator',
      role: 'admin'
    }
  });
});

app.post('/api/admin/login', (req, res) => {
  const password = String(req.body.password || '');
  const mode = getAdminAuthMode();
  if (mode === 'needs_setup') {
    res.status(400).json({ message: 'Please complete first-time admin password setup first.' });
    return;
  }

  let valid = false;
  if (mode === 'env') {
    const expected = Buffer.from(process.env.ADMIN_PASSCODE!.trim(), 'utf8');
    const provided = Buffer.from(password, 'utf8');
    valid = expected.length === provided.length && crypto.timingSafeEqual(expected, provided);
  } else if (claimedAdminCredential) {
    valid = verifyPassword(password, claimedAdminCredential.salt, claimedAdminCredential.hash);
  }

  if (!valid) {
    res.status(401).json({ message: 'Incorrect admin password.' });
    return;
  }

  const session = createSession({
    id: 'ADMIN-001',
    role: 'admin',
    fullName: 'EasyBus Administrator',
    mobile: '',
    email: 'admin@easybus.example'
  });
  res.json({
    message: 'Admin signed in.',
    token: session.token,
    user: {
      id: 'ADMIN-001',
      fullName: 'EasyBus Administrator',
      name: 'Administrator',
      role: 'admin'
    }
  });
});

// =========================================================================
// 3. PUBLIC BUS & TRIP SEARCH + 60-SEAT AVAILABILITY
// =========================================================================
app.get('/api/buses', (_req, res) => {
  res.json({ buses });
});

app.get('/api/trips', (req, res) => {
  const pickup = sanitizeString(req.query.pickup, 80).toLowerCase();
  const destination = sanitizeString(req.query.destination, 80).toLowerCase();
  const date = sanitizeString(req.query.date, 20);
  const busType = sanitizeString(req.query.busType, 40).toLowerCase();
  const timeSlot = sanitizeString(req.query.timeSlot, 20).toLowerCase();
  const maxPrice = Number(req.query.maxPrice);

  let results = trips
    .filter((t) => t.status === 'Scheduled')
    .map(hydrateTrip);

  if (pickup) {
    results = results.filter((t) => t.pickupLocation.toLowerCase().includes(pickup));
  }
  if (destination) {
    results = results.filter((t) => t.destination.toLowerCase().includes(destination));
  }
  if (date) {
    results = results.filter((t) => t.travelDate === date);
  }
  if (busType && busType !== 'all') {
    results = results.filter((t) => t.busType.toLowerCase() === busType);
  }
  if (!Number.isNaN(maxPrice) && maxPrice > 0) {
    results = results.filter((t) => t.ticketPrice <= maxPrice);
  }
  if (timeSlot && timeSlot !== 'all') {
    results = results.filter((t) => {
      const hour = Number(t.departureTime.split(':')[0]);
      if (timeSlot === 'morning') return hour >= 5 && hour < 12;
      if (timeSlot === 'afternoon') return hour >= 12 && hour < 17;
      if (timeSlot === 'evening') return hour >= 17 && hour < 21;
      if (timeSlot === 'night') return hour >= 21 || hour < 5;
      return true;
    });
  }

  // Provide available city list for search dropdown suggestions
  const locations = Array.from(
    new Set(routes.flatMap((r) => [r.pickupLocation, r.destination]))
  ).sort();

  res.json({
    trips: results,
    locations,
    defaultDate: today
  });
});

app.get('/api/trips/:id/seats', (req, res) => {
  const trip = trips.find((t) => t.id === req.params.id);
  if (!trip) {
    res.status(404).json({ message: 'Trip not found.' });
    return;
  }

  const bookedSet = new Set(trip.bookedSeats);
  const disabledSet = new Set(trip.disabledSeats);

  const seats = ALL_SEAT_CODES.map((seatNumber) => {
    const row = seatNumber.charAt(0);
    const col = Number(seatNumber.slice(1));
    let status: 'available' | 'booked' | 'disabled' = 'available';
    if (disabledSet.has(seatNumber)) status = 'disabled';
    else if (bookedSet.has(seatNumber)) status = 'booked';
    return {
      seatNumber,
      row,
      column: col,
      position: col === 1 || col === 4 ? 'Window' : 'Aisle',
      side: col <= 2 ? 'left' : 'right',
      status,
      price: trip.ticketPrice
    };
  });

  res.json({
    trip: hydrateTrip(trip),
    totalSeats: 60,
    seats,
    fetchedAt: new Date().toISOString()
  });
});

// =========================================================================
// 4. BOOKINGS, CONCURRENCY CHECK, CANCELLATION & PDF TICKET GENERATION
// =========================================================================
app.post('/api/bookings', (req: AuthedRequest, res) => {
  const tripId = sanitizeString(req.body.tripId, 40);
  const customerName = sanitizeString(req.body.customerName, 80);
  const mobile = sanitizeString(req.body.mobile, 15);
  const email = sanitizeString(req.body.email, 120);
  const rawSeats = Array.isArray(req.body.seats) ? req.body.seats : [];
  const requestedSeats: string[] = Array.from(
    new Set(rawSeats.map((s: unknown) => sanitizeString(s, 8).toUpperCase()).filter(Boolean))
  );

  const trip = trips.find((t) => t.id === tripId);
  if (!trip || trip.status !== 'Scheduled') {
    res.status(404).json({ message: 'Selected trip is no longer available.' });
    return;
  }
  if (customerName.length < 2) {
    res.status(400).json({ message: 'Customer name is required.' });
    return;
  }
  if (!isValidIndianMobile(mobile)) {
    res.status(400).json({ message: 'Please provide a valid 10-digit Indian mobile number.' });
    return;
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ message: 'Please provide a valid email address.' });
    return;
  }
  if (requestedSeats.length === 0) {
    res.status(400).json({ message: 'Please select at least one seat.' });
    return;
  }
  if (requestedSeats.length > 8) {
    res.status(400).json({ message: 'You can book up to 8 seats per reservation.' });
    return;
  }

  for (const seat of requestedSeats) {
    if (!ALL_SEAT_SET.has(seat)) {
      res.status(400).json({ message: `Invalid seat number: ${seat}` });
      return;
    }
  }

  // Atomic availability validation before committing
  const bookedSet = new Set(trip.bookedSeats);
  const disabledSet = new Set(trip.disabledSeats);
  const unavailable = requestedSeats.filter((s) => bookedSet.has(s) || disabledSet.has(s));

  if (unavailable.length > 0) {
    res.status(409).json({
      message: `Seat(s) ${unavailable.join(', ')} are no longer available. Please refresh seat layout.`,
      unavailableSeats: unavailable
    });
    return;
  }

  const bus = buses.find((b) => b.id === trip.busId);
  const route = routes.find((r) => r.id === trip.routeId);

  trip.bookedSeats.push(...requestedSeats);
  requestedSeats.sort();

  const booking: BookingRecord = {
    id: makeBookingId(),
    tripId: trip.id,
    userId: req.session && req.session.role === 'customer' ? req.session.userId : null,
    customerName,
    mobile,
    email,
    busName: bus ? bus.busName : 'EasyBus Coach',
    busNumber: bus ? bus.busNumber : 'N/A',
    busType: bus ? bus.busType : 'AC Seater',
    pickupLocation: route ? route.pickupLocation : 'Pickup',
    destination: route ? route.destination : 'Destination',
    travelDate: trip.travelDate,
    pickupTime: trip.departureTime,
    arrivalTime: trip.arrivalTime,
    seats: requestedSeats,
    seatPrice: trip.ticketPrice,
    totalAmount: requestedSeats.length * trip.ticketPrice,
    status: 'Confirmed',
    bookedAt: new Date().toISOString()
  };
  bookings.unshift(booking);

  // Queue backend SMS confirmation & 15-minute pickup reminder entries
  const nowIso = new Date().toISOString();
  smsHistory.unshift(
    {
      id: makeId('SMS'),
      bookingId: booking.id,
      customerName: booking.customerName,
      mobile: booking.mobile,
      smsType: 'Pickup Reminder',
      status: 'Scheduled',
      sentDate: nowIso,
      failureReason: '',
      messagePreview: `Reminder: EasyBus ${booking.id} (${booking.seats.join(', ')}) departs at ${booking.pickupTime} from ${booking.pickupLocation}.`
    },
    {
      id: makeId('SMS'),
      bookingId: booking.id,
      customerName: booking.customerName,
      mobile: booking.mobile,
      smsType: 'Booking Confirmation',
      status: 'Sent',
      sentDate: nowIso,
      failureReason: '',
      messagePreview: `EasyBus Booking ${booking.id} confirmed! ${booking.pickupLocation} to ${booking.destination} on ${booking.travelDate} at ${booking.pickupTime}. Seats: ${booking.seats.join(', ')}.`
    }
  );

  res.status(201).json({
    message: 'Booking confirmed successfully.',
    booking
  });
});

app.get('/api/my-bookings', (req: AuthedRequest, res) => {
  const session = extractSession(req);
  if (session && session.role === 'customer') {
    const userBookings = bookings.filter(
      (b) => b.userId === session.userId || b.mobile === session.mobile
    );
    res.json({ bookings: userBookings });
    return;
  }

  // Optional mobile lookup if not signed in
  const lookupMobile = sanitizeString(req.query.mobile, 15);
  if (lookupMobile && isValidIndianMobile(lookupMobile)) {
    const matched = bookings.filter((b) => b.mobile === lookupMobile);
    res.json({ bookings: matched, guestLookup: true });
    return;
  }

  res.status(401).json({ message: 'Sign in or enter your 10-digit mobile number to view bookings.' });
});

app.get('/api/bookings/:id', (req, res) => {
  const id = sanitizeString(req.params.id, 30).toUpperCase();
  const booking = bookings.find((b) => b.id.toUpperCase() === id);
  if (!booking) {
    res.status(404).json({ message: 'Booking not found.' });
    return;
  }
  res.json({ booking });
});

app.put('/api/bookings/:id/cancel', (req: AuthedRequest, res) => {
  const id = sanitizeString(req.params.id, 30).toUpperCase();
  const booking = bookings.find((b) => b.id.toUpperCase() === id);
  if (!booking) {
    res.status(404).json({ message: 'Booking not found.' });
    return;
  }
  if (booking.status === 'Cancelled') {
    res.status(400).json({ message: 'This booking is already cancelled.' });
    return;
  }

  const session = extractSession(req);
  const mobileConfirm = sanitizeString(req.body?.mobile, 15);
  const isOwner =
    (session && session.role === 'admin') ||
    (session && (booking.userId === session.userId || booking.mobile === session.mobile)) ||
    (mobileConfirm && mobileConfirm === booking.mobile);

  if (!isOwner) {
    res.status(403).json({ message: 'Please sign in or verify your booking mobile number to cancel.' });
    return;
  }

  booking.status = 'Cancelled';
  booking.cancelledAt = new Date().toISOString();

  // Release seats back to available on the trip
  const trip = trips.find((t) => t.id === booking.tripId);
  if (trip) {
    const cancelSet = new Set(booking.seats);
    trip.bookedSeats = trip.bookedSeats.filter((s) => !cancelSet.has(s));
  }

  res.json({
    message: 'Booking cancelled and seats released.',
    booking
  });
});

app.get('/api/bookings/:id/ticket', (req, res) => {
  const id = sanitizeString(req.params.id, 30).toUpperCase();
  const booking = bookings.find((b) => b.id.toUpperCase() === id);
  if (!booking) {
    res.status(404).json({ message: 'Booking not found.' });
    return;
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="EasyBus-Ticket-${booking.id}.pdf"`);

  const doc = new PDFDocument({ size: 'A4', margin: 48 });
  doc.pipe(res);

  // Header band
  doc.rect(0, 0, doc.page.width, 112).fill('#0B1F3A');
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(26).text('EasyBus', 48, 34);
  doc.font('Helvetica').fontSize(11).fillColor('#BAE6FD').text('Intercity Bus Ticket / Boarding Slip', 48, 66);

  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(11).text('BOOKING ID', 380, 36, { align: 'right', width: 167 });
  doc.fontSize(18).text(booking.id, 380, 52, { align: 'right', width: 167 });
  doc.font('Helvetica').fontSize(10).fillColor(booking.status === 'Confirmed' ? '#86EFAC' : '#FCA5A5')
    .text(`Status: ${booking.status}`, 380, 76, { align: 'right', width: 167 });

  // Route banner
  let y = 142;
  doc.fillColor('#0B1F3A').font('Helvetica-Bold').fontSize(20)
    .text(`${booking.pickupLocation}  to  ${booking.destination}`, 48, y);
  y += 28;
  doc.fillColor('#475569').font('Helvetica').fontSize(11)
    .text(`${booking.busName}  |  ${booking.busNumber}  |  ${booking.busType}`, 48, y);

  y += 28;
  doc.moveTo(48, y).lineTo(547, y).strokeColor('#CBD5E1').lineWidth(1).stroke();
  y += 22;

  // Details grid
  const drawField = (label: string, value: string, x: number, rowY: number, width = 220) => {
    doc.fillColor('#64748B').font('Helvetica').fontSize(9).text(label.toUpperCase(), x, rowY, { width });
    doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(13).text(value, x, rowY + 14, { width });
  };

  drawField('Passenger Name', booking.customerName, 48, y);
  drawField('Mobile Number', `+91 ${booking.mobile}`, 310, y);
  y += 48;

  drawField('Journey Date', booking.travelDate, 48, y);
  drawField('Pickup Time', booking.pickupTime, 210, y);
  drawField('Est. Arrival', booking.arrivalTime, 380, y);
  y += 48;

  drawField('Pickup Location', booking.pickupLocation, 48, y);
  drawField('Destination', booking.destination, 310, y);
  y += 48;

  // Seats highlight box
  doc.rect(48, y, 499, 64).fillAndStroke('#F0F9FF', '#BAE6FD');
  doc.fillColor('#0369A1').font('Helvetica-Bold').fontSize(10).text('SEAT NUMBER(S)', 66, y + 14);
  doc.fillColor('#0B1F3A').font('Helvetica-Bold').fontSize(16).text(booking.seats.join(', '), 66, y + 30);
  doc.fillColor('#0369A1').font('Helvetica-Bold').fontSize(10).text('TOTAL AMOUNT PAID', 360, y + 14, { align: 'right', width: 170 });
  doc.fillColor('#0B1F3A').font('Helvetica-Bold').fontSize(18).text(`INR ${booking.totalAmount.toFixed(2)}`, 360, y + 29, { align: 'right', width: 170 });

  y += 90;
  doc.fillColor('#334155').font('Helvetica-Bold').fontSize(11).text('Passenger Instructions', 48, y);
  y += 18;
  doc.font('Helvetica').fontSize(10).fillColor('#475569');
  const notes = [
    '1. Please arrive at the pickup point at least 15 minutes before scheduled departure.',
    '2. An automatic SMS confirmation and 15-minute pickup reminder are dispatched by EasyBus.',
    '3. Carry this digital/printed boarding slip along with a valid government photo ID.',
    `4. Fare breakdown: ${booking.seats.length} seat(s) x INR ${booking.seatPrice.toFixed(2)} = INR ${booking.totalAmount.toFixed(2)}.`
  ];
  notes.forEach((line) => {
    doc.text(line, 48, y, { width: 499 });
    y += 18;
  });

  doc.moveTo(48, 740).lineTo(547, 740).strokeColor('#E2E8F0').stroke();
  doc.fontSize(9).fillColor('#64748B')
    .text('EasyBus Travels Pvt. Ltd.  |  24x7 Support: +91 44 2810 4500  |  support@easybus.example', 48, 752, {
      align: 'center',
      width: 499
    });

  doc.end();
});

// =========================================================================
// 5. ADMIN MODULE APIs (Protected by requireAdmin)
// =========================================================================
app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
  const activeTrips = trips.filter((t) => t.status === 'Scheduled');
  const totalCapacity = activeTrips.length * 60;
  const totalBookedOnTrips = activeTrips.reduce((sum, t) => sum + t.bookedSeats.length, 0);
  const totalDisabledOnTrips = activeTrips.reduce((sum, t) => sum + t.disabledSeats.length, 0);
  const totalAvailableSeats = Math.max(0, totalCapacity - totalBookedOnTrips - totalDisabledOnTrips);
  const confirmedBookings = bookings.filter((b) => b.status === 'Confirmed');
  const totalRevenue = confirmedBookings.reduce((sum, b) => sum + b.totalAmount, 0);

  // Route revenue distribution for dashboard statistics bar list
  const routeMap = new Map<string, number>();
  confirmedBookings.forEach((b) => {
    const key = `${b.pickupLocation} – ${b.destination}`;
    routeMap.set(key, (routeMap.get(key) || 0) + b.totalAmount);
  });
  const maxRouteRev = Math.max(1, ...Array.from(routeMap.values()));
  const routeStats = Array.from(routeMap.entries()).map(([routeLabel, revenue]) => ({
    routeLabel,
    revenue,
    percent: Math.round((revenue / maxRouteRev) * 100)
  }));

  res.json({
    summary: {
      totalBuses: buses.length,
      totalTrips: trips.length,
      totalBookings: bookings.length,
      confirmedBookings: confirmedBookings.length,
      availableSeats: totalAvailableSeats,
      bookedSeats: totalBookedOnTrips,
      totalRevenue
    },
    routeStats,
    recentBookings: bookings.slice(0, 6),
    upcomingTrips: activeTrips.slice(0, 6).map(hydrateTrip)
  });
});

// Admin Buses CRUD
app.get('/api/admin/buses', requireAdmin, (_req, res) => {
  res.json({ buses });
});

app.post('/api/admin/buses', requireAdmin, (req, res) => {
  const busName = sanitizeString(req.body.busName, 80);
  const busNumber = sanitizeString(req.body.busNumber, 30).toUpperCase();
  const busType = sanitizeString(req.body.busType, 30) as BusRecord['busType'];
  const status = (sanitizeString(req.body.status, 20) || 'Active') as BusRecord['status'];

  if (!busName || !busNumber) {
    res.status(400).json({ message: 'Bus name and bus number are required.' });
    return;
  }
  const newBus: BusRecord = {
    id: makeId('BUS'),
    busName,
    busNumber,
    busType: ['AC Seater', 'AC Multi-Axle', 'Non-AC Seater', 'Executive Coach'].includes(busType)
      ? busType
      : 'AC Seater',
    totalSeats: 60, // Fixed at 60 for this version
    status: ['Active', 'Maintenance', 'Inactive'].includes(status) ? status : 'Active',
    amenities: ['AC', 'Charging Point']
  };
  buses.unshift(newBus);
  res.status(201).json({ message: 'Bus added.', bus: newBus });
});

app.put('/api/admin/buses/:id', requireAdmin, (req, res) => {
  const bus = buses.find((b) => b.id === req.params.id);
  if (!bus) {
    res.status(404).json({ message: 'Bus not found.' });
    return;
  }
  if (req.body.busName) bus.busName = sanitizeString(req.body.busName, 80);
  if (req.body.busNumber) bus.busNumber = sanitizeString(req.body.busNumber, 30).toUpperCase();
  if (req.body.busType) bus.busType = sanitizeString(req.body.busType, 30) as BusRecord['busType'];
  if (req.body.status) bus.status = sanitizeString(req.body.status, 20) as BusRecord['status'];
  bus.totalSeats = 60;
  res.json({ message: 'Bus updated.', bus });
});

app.delete('/api/admin/buses/:id', requireAdmin, (req, res) => {
  const idx = buses.findIndex((b) => b.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ message: 'Bus not found.' });
    return;
  }
  const hasTrips = trips.some((t) => t.busId === req.params.id && t.status === 'Scheduled');
  if (hasTrips) {
    res.status(409).json({ message: 'Cannot delete a bus assigned to scheduled trips.' });
    return;
  }
  buses.splice(idx, 1);
  res.json({ message: 'Bus deleted.' });
});

// Admin Routes CRUD
app.get('/api/admin/routes', requireAdmin, (_req, res) => {
  res.json({ routes });
});

app.post('/api/admin/routes', requireAdmin, (req, res) => {
  const pickupLocation = sanitizeString(req.body.pickupLocation, 60);
  const destination = sanitizeString(req.body.destination, 60);
  const routeName = sanitizeString(req.body.routeName, 100) || `${pickupLocation} to ${destination}`;
  const distanceKm = Number(req.body.distanceKm) || 0;
  const estimatedDuration = sanitizeString(req.body.estimatedDuration, 30) || '5h 00m';

  if (!pickupLocation || !destination) {
    res.status(400).json({ message: 'Pickup location and destination are required.' });
    return;
  }
  const route: RouteRecord = {
    id: makeId('RT'),
    routeName,
    pickupLocation,
    destination,
    distanceKm,
    estimatedDuration
  };
  routes.unshift(route);
  res.status(201).json({ message: 'Route added.', route });
});

app.put('/api/admin/routes/:id', requireAdmin, (req, res) => {
  const route = routes.find((r) => r.id === req.params.id);
  if (!route) {
    res.status(404).json({ message: 'Route not found.' });
    return;
  }
  if (req.body.pickupLocation) route.pickupLocation = sanitizeString(req.body.pickupLocation, 60);
  if (req.body.destination) route.destination = sanitizeString(req.body.destination, 60);
  if (req.body.routeName) route.routeName = sanitizeString(req.body.routeName, 100);
  if (req.body.distanceKm !== undefined) route.distanceKm = Number(req.body.distanceKm) || 0;
  if (req.body.estimatedDuration) route.estimatedDuration = sanitizeString(req.body.estimatedDuration, 30);
  res.json({ message: 'Route updated.', route });
});

// Admin Trips CRUD
app.get('/api/admin/trips', requireAdmin, (_req, res) => {
  res.json({
    trips: trips.map(hydrateTrip),
    buses,
    routes
  });
});

app.post('/api/admin/trips', requireAdmin, (req, res) => {
  const busId = sanitizeString(req.body.busId, 40);
  const routeId = sanitizeString(req.body.routeId, 40);
  const travelDate = sanitizeString(req.body.travelDate, 20);
  const departureTime = sanitizeString(req.body.departureTime, 10);
  const arrivalTime = sanitizeString(req.body.arrivalTime, 10);
  const ticketPrice = Number(req.body.ticketPrice);
  const status = (sanitizeString(req.body.status, 20) || 'Scheduled') as TripRecord['status'];

  if (!buses.some((b) => b.id === busId)) {
    res.status(400).json({ message: 'Please select a valid bus.' });
    return;
  }
  if (!routes.some((r) => r.id === routeId)) {
    res.status(400).json({ message: 'Please select a valid route.' });
    return;
  }
  if (!travelDate || !departureTime || !arrivalTime || Number.isNaN(ticketPrice) || ticketPrice <= 0) {
    res.status(400).json({ message: 'Please provide valid date, times, and ticket price.' });
    return;
  }

  const trip: TripRecord = {
    id: makeId('TRP'),
    busId,
    routeId,
    travelDate,
    departureTime,
    arrivalTime,
    ticketPrice,
    status: ['Scheduled', 'Departed', 'Completed', 'Cancelled'].includes(status) ? status : 'Scheduled',
    bookedSeats: [],
    disabledSeats: []
  };
  trips.unshift(trip);
  res.status(201).json({ message: 'Trip created.', trip: hydrateTrip(trip) });
});

app.put('/api/admin/trips/:id', requireAdmin, (req, res) => {
  const trip = trips.find((t) => t.id === req.params.id);
  if (!trip) {
    res.status(404).json({ message: 'Trip not found.' });
    return;
  }
  if (req.body.busId && buses.some((b) => b.id === req.body.busId)) trip.busId = req.body.busId;
  if (req.body.routeId && routes.some((r) => r.id === req.body.routeId)) trip.routeId = req.body.routeId;
  if (req.body.travelDate) trip.travelDate = sanitizeString(req.body.travelDate, 20);
  if (req.body.departureTime) trip.departureTime = sanitizeString(req.body.departureTime, 10);
  if (req.body.arrivalTime) trip.arrivalTime = sanitizeString(req.body.arrivalTime, 10);
  if (req.body.ticketPrice !== undefined && Number(req.body.ticketPrice) > 0) {
    trip.ticketPrice = Number(req.body.ticketPrice);
  }
  if (req.body.status) trip.status = sanitizeString(req.body.status, 20) as TripRecord['status'];
  res.json({ message: 'Trip updated.', trip: hydrateTrip(trip) });
});

// Admin Bookings
app.get('/api/admin/bookings', requireAdmin, (req, res) => {
  const qId = sanitizeString(req.query.bookingId, 30).toLowerCase();
  const qDate = sanitizeString(req.query.date, 20);
  const qStatus = sanitizeString(req.query.status, 20).toLowerCase();

  let list = [...bookings];
  if (qId) {
    list = list.filter((b) => b.id.toLowerCase().includes(qId) || b.customerName.toLowerCase().includes(qId));
  }
  if (qDate) {
    list = list.filter((b) => b.travelDate === qDate);
  }
  if (qStatus && qStatus !== 'all') {
    list = list.filter((b) => b.status.toLowerCase() === qStatus);
  }

  res.json({ bookings: list });
});

// Admin SMS History
app.get('/api/admin/sms-history', requireAdmin, (_req, res) => {
  res.json({ smsHistory });
});

// Unknown API routes return JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ message: 'API endpoint not found.' });
});

// =========================================================================
// MODERN ANGULAR FRONTEND (dist/easybus/browser)
// =========================================================================
app.use(express.static(ANGULAR_DIST_DIR));

// SPA fallback for client-side Angular Router navigation
app.get('*', (_req, res) => {
  const entry = path.join(ANGULAR_DIST_DIR, 'index.html');
  if (fs.existsSync(entry)) {
    res.sendFile(entry);
    return;
  }
  res
    .status(503)
    .send('EasyBus Angular build not found. Run "npm run build" first.');
});

app.listen(PORT, HOST, () => {
  console.log(`EasyBus server running on http://${HOST}:${PORT}`);
});
