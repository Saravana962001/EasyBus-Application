-- =========================================================================
-- EASYBUS – ONLINE BUS BOOKING APPLICATION
-- Complete MySQL 8.x Schema + Realistic Bengaluru Sample Data
-- =========================================================================

CREATE DATABASE IF NOT EXISTS easybus_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE easybus_db;

-- =========================================================================
-- A. tbl_users (Customers and Administrators)
-- =========================================================================
CREATE TABLE IF NOT EXISTS tbl_users (
  user_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(100) NOT NULL,
  mobile_no VARCHAR(15) NOT NULL,
  email VARCHAR(150) NULL DEFAULT NULL,
  password_hash VARCHAR(255) NOT NULL,
  user_role ENUM('CUSTOMER', 'ADMIN') NOT NULL DEFAULT 'CUSTOMER',
  user_status ENUM('ACTIVE', 'INACTIVE', 'BLOCKED') NOT NULL DEFAULT 'ACTIVE',
  created_dt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  modified_dt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  UNIQUE KEY uq_users_mobile (mobile_no),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role_status (user_role, user_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================================================
-- B. tbl_bus_dtls (Bus Master — Fixed 60 Seats per Bus)
-- =========================================================================
CREATE TABLE IF NOT EXISTS tbl_bus_dtls (
  bus_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  bus_name VARCHAR(100) NOT NULL,
  bus_number VARCHAR(30) NOT NULL,
  bus_type ENUM('AC Seater', 'AC Multi-Axle', 'Non-AC Seater', 'Executive Coach') NOT NULL DEFAULT 'AC Seater',
  total_seats TINYINT UNSIGNED NOT NULL DEFAULT 60,
  bus_status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  created_dt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  modified_dt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (bus_id),
  UNIQUE KEY uq_bus_number (bus_number),
  KEY idx_bus_status (bus_status),
  CONSTRAINT chk_bus_total_seats CHECK (total_seats = 60)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================================================
-- C. tbl_route_dtls (Route Master)
-- =========================================================================
CREATE TABLE IF NOT EXISTS tbl_route_dtls (
  route_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  pickup_location VARCHAR(100) NOT NULL,
  destination VARCHAR(100) NOT NULL,
  distance DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  estimated_duration VARCHAR(30) NOT NULL DEFAULT '1h 00m',
  route_status ENUM('ACTIVE', 'INACTIVE') NOT NULL DEFAULT 'ACTIVE',
  created_dt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  modified_dt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (route_id),
  KEY idx_route_locations (pickup_location, destination),
  KEY idx_route_status (route_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================================================
-- D. tbl_trip_dtls (Trip Scheduling)
-- =========================================================================
CREATE TABLE IF NOT EXISTS tbl_trip_dtls (
  trip_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  bus_id INT UNSIGNED NOT NULL,
  route_id INT UNSIGNED NOT NULL,
  travel_date DATE NOT NULL,
  departure_time TIME NOT NULL,
  arrival_time TIME NOT NULL,
  ticket_price DECIMAL(10,2) NOT NULL,
  trip_status ENUM('ACTIVE', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
  created_dt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  modified_dt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (trip_id),
  KEY idx_trip_search (route_id, travel_date, trip_status),
  KEY idx_trip_bus_date (bus_id, travel_date, trip_status),
  CONSTRAINT fk_trip_bus FOREIGN KEY (bus_id) REFERENCES tbl_bus_dtls (bus_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_trip_route FOREIGN KEY (route_id) REFERENCES tbl_route_dtls (route_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================================================
-- F. tbl_booking_dtls (Booking Master — created before tbl_trip_seats FK)
-- =========================================================================
CREATE TABLE IF NOT EXISTS tbl_booking_dtls (
  booking_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_code VARCHAR(30) NOT NULL,
  user_id INT UNSIGNED NULL DEFAULT NULL,
  customer_name VARCHAR(100) NOT NULL,
  mobile_no VARCHAR(15) NOT NULL,
  trip_id INT UNSIGNED NOT NULL,
  pickup_point VARCHAR(100) NOT NULL,
  destination VARCHAR(100) NOT NULL,
  travel_date DATE NOT NULL,
  pickup_time TIME NOT NULL,
  total_seats TINYINT UNSIGNED NOT NULL,
  total_amount DECIMAL(10,2) NOT NULL,
  booking_status ENUM('CONFIRMED', 'CANCELLED') NOT NULL DEFAULT 'CONFIRMED',
  payment_status ENUM('PENDING', 'PAID', 'REFUNDED') NOT NULL DEFAULT 'PAID',
  created_dt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  modified_dt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (booking_id),
  UNIQUE KEY uq_booking_code (booking_code),
  KEY idx_booking_user (user_id),
  KEY idx_booking_mobile (mobile_no),
  KEY idx_booking_trip_status (trip_id, booking_status),
  KEY idx_booking_travel_date (travel_date, booking_status),
  CONSTRAINT fk_booking_user FOREIGN KEY (user_id) REFERENCES tbl_users (user_id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT fk_booking_trip FOREIGN KEY (trip_id) REFERENCES tbl_trip_dtls (trip_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================================================
-- E. tbl_trip_seats (60 Seats per Trip, '01' to '60')
-- =========================================================================
CREATE TABLE IF NOT EXISTS tbl_trip_seats (
  trip_seat_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  trip_id INT UNSIGNED NOT NULL,
  seat_no CHAR(2) NOT NULL,
  seat_status ENUM('AVAILABLE', 'BOOKED', 'BLOCKED') NOT NULL DEFAULT 'AVAILABLE',
  booking_id INT UNSIGNED NULL DEFAULT NULL,
  modified_dt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (trip_seat_id),
  UNIQUE KEY uq_trip_seat (trip_id, seat_no),
  KEY idx_trip_seat_status (trip_id, seat_status),
  KEY idx_trip_seat_booking (booking_id),
  CONSTRAINT fk_trip_seats_trip FOREIGN KEY (trip_id) REFERENCES tbl_trip_dtls (trip_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_trip_seats_booking FOREIGN KEY (booking_id) REFERENCES tbl_booking_dtls (booking_id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================================================
-- G. tbl_booking_seats (Line Items per Booking)
-- =========================================================================
CREATE TABLE IF NOT EXISTS tbl_booking_seats (
  booking_seat_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_id INT UNSIGNED NOT NULL,
  trip_id INT UNSIGNED NOT NULL,
  seat_no CHAR(2) NOT NULL,
  seat_price DECIMAL(10,2) NOT NULL,
  created_dt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (booking_seat_id),
  UNIQUE KEY uq_booking_trip_seat (booking_id, trip_id, seat_no),
  KEY idx_bseats_trip (trip_id, seat_no),
  CONSTRAINT fk_bseats_booking FOREIGN KEY (booking_id) REFERENCES tbl_booking_dtls (booking_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_bseats_trip FOREIGN KEY (trip_id) REFERENCES tbl_trip_dtls (trip_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================================================
-- H. tbl_sms_history (Audit Log of Every SMS Attempt)
-- =========================================================================
CREATE TABLE IF NOT EXISTS tbl_sms_history (
  sms_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_id INT UNSIGNED NULL DEFAULT NULL,
  mobile_no VARCHAR(15) NOT NULL,
  sms_type ENUM('BOOKING_CONFIRMATION', 'PICKUP_REMINDER') NOT NULL,
  message_content TEXT NOT NULL,
  sms_status ENUM('PENDING', 'SENT', 'FAILED') NOT NULL DEFAULT 'PENDING',
  provider_message_id VARCHAR(120) NULL DEFAULT NULL,
  error_message VARCHAR(255) NULL DEFAULT NULL,
  sent_dt DATETIME NULL DEFAULT NULL,
  created_dt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (sms_id),
  KEY idx_sms_booking (booking_id),
  KEY idx_sms_mobile (mobile_no),
  KEY idx_sms_type_status (sms_type, sms_status),
  KEY idx_sms_created (created_dt),
  CONSTRAINT fk_sms_booking FOREIGN KEY (booking_id) REFERENCES tbl_booking_dtls (booking_id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================================================
-- I. tbl_sms_reminder_queue (Persistent 15-Minute Pickup Reminder Queue)
-- =========================================================================
CREATE TABLE IF NOT EXISTS tbl_sms_reminder_queue (
  reminder_id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  booking_id INT UNSIGNED NOT NULL,
  reminder_type ENUM('PICKUP_15_MIN') NOT NULL DEFAULT 'PICKUP_15_MIN',
  scheduled_dt DATETIME NOT NULL,
  reminder_status ENUM('PENDING', 'PROCESSING', 'SENT', 'FAILED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
  attempt_count TINYINT UNSIGNED NOT NULL DEFAULT 0,
  last_attempt_dt DATETIME NULL DEFAULT NULL,
  created_dt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  modified_dt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (reminder_id),
  UNIQUE KEY uq_reminder_booking_type (booking_id, reminder_type),
  KEY idx_reminder_due (reminder_status, scheduled_dt),
  CONSTRAINT fk_reminder_booking FOREIGN KEY (booking_id) REFERENCES tbl_booking_dtls (booking_id)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================================================
-- HELPER PROCEDURE: Populate 60 Seats ('01'..'60') for a Given Trip ID
-- =========================================================================
DROP PROCEDURE IF EXISTS sp_seed_trip_seats;
DELIMITER //
CREATE PROCEDURE sp_seed_trip_seats(IN p_trip_id INT UNSIGNED)
BEGIN
  DECLARE v_seat INT DEFAULT 1;
  WHILE v_seat <= 60 DO
    INSERT IGNORE INTO tbl_trip_seats (trip_id, seat_no, seat_status, booking_id)
    VALUES (p_trip_id, LPAD(v_seat, 2, '0'), 'AVAILABLE', NULL);
    SET v_seat = v_seat + 1;
  END WHILE;
END //
DELIMITER ;

-- =========================================================================
-- SAMPLE DATA (Bengaluru Corridors)
-- Locations: Kothnur, Gottigere, Bannerghatta Road, Electronic City,
--            Silk Board, Majestic, Hebbal
-- =========================================================================

-- 1. Buses (2 sample buses, exactly 60 seats each)
INSERT IGNORE INTO tbl_bus_dtls (bus_id, bus_name, bus_number, bus_type, total_seats, bus_status) VALUES
  (1, 'EasyBus Bengaluru Shuttle 1', 'KA 01 EB 6001', 'AC Seater', 60, 'ACTIVE'),
  (2, 'EasyBus South Express 2',     'KA 05 EB 6002', 'AC Multi-Axle', 60, 'ACTIVE');

-- 2. Routes (2 sample Bengaluru routes)
INSERT IGNORE INTO tbl_route_dtls (route_id, pickup_location, destination, distance, estimated_duration, route_status) VALUES
  (1, 'Kothnur', 'Electronic City', 24.50, '1h 15m', 'ACTIVE'),
  (2, 'Gottigere', 'Hebbal',        29.00, '1h 35m', 'ACTIVE');

-- 3. Trips (multiple trips across dates; uses CURDATE() so search works immediately)
INSERT IGNORE INTO tbl_trip_dtls (trip_id, bus_id, route_id, travel_date, departure_time, arrival_time, ticket_price, trip_status) VALUES
  (101, 1, 1, CURDATE(),                       '08:30:00', '09:45:00', 250.00, 'ACTIVE'),
  (102, 1, 1, CURDATE(),                       '18:00:00', '19:15:00', 250.00, 'ACTIVE'),
  (103, 2, 2, DATE_ADD(CURDATE(), INTERVAL 1 DAY), '07:45:00', '09:20:00', 300.00, 'ACTIVE'),
  (104, 2, 2, DATE_ADD(CURDATE(), INTERVAL 2 DAY), '17:30:00', '19:05:00', 300.00, 'ACTIVE');

-- Seed exactly 60 seat rows ('01'..'60') for each sample trip
CALL sp_seed_trip_seats(101);
CALL sp_seed_trip_seats(102);
CALL sp_seed_trip_seats(103);
CALL sp_seed_trip_seats(104);

-- 4. Sample Users
-- SECURITY NOTE: Passwords below are intentionally non-loginable bcrypt placeholder markers.
-- Register real customer accounts via POST /api/auth/register, and configure ADMIN_PASSCODE
-- in backend/.env (or insert a bcrypt hash generated with node -e "console.log(require('bcryptjs').hashSync('YOUR_STRONG_PASS',12))").
INSERT IGNORE INTO tbl_users (user_id, full_name, mobile_no, email, password_hash, user_role, user_status) VALUES
  (1, 'EasyBus Admin',   '9000000001', 'admin@easybus.example',    'SET_VIA_ENV_OR_BCRYPT_HASH', 'ADMIN',    'ACTIVE'),
  (2, 'Saravana Kumar',  '9876543210', 'saravana@example.com',     'SET_VIA_REGISTER_ENDPOINT',  'CUSTOMER', 'ACTIVE'),
  (3, 'Priya Darshini',  '9845012345', 'priya@example.com',        'SET_VIA_REGISTER_ENDPOINT',  'CUSTOMER', 'ACTIVE');

-- 5. Sample Bookings (linked to Trip 101 & Trip 102)
INSERT IGNORE INTO tbl_booking_dtls
  (booking_id, booking_code, user_id, customer_name, mobile_no, trip_id, pickup_point, destination, travel_date, pickup_time, total_seats, total_amount, booking_status, payment_status)
VALUES
  (1, 'EB202612240001', 2, 'Saravana Kumar', '9876543210', 101, 'Kothnur',           'Electronic City', CURDATE(), '08:30:00', 2, 500.00, 'CONFIRMED', 'PAID'),
  (2, 'EB202612240002', 3, 'Priya Darshini', '9845012345', 102, 'Bannerghatta Road', 'Silk Board',      CURDATE(), '18:00:00', 2, 500.00, 'CONFIRMED', 'PAID');

INSERT IGNORE INTO tbl_booking_seats (booking_id, trip_id, seat_no, seat_price) VALUES
  (1, 101, '01', 250.00),
  (1, 101, '02', 250.00),
  (2, 102, '05', 250.00),
  (2, 102, '06', 250.00);

UPDATE tbl_trip_seats SET seat_status = 'BOOKED', booking_id = 1 WHERE trip_id = 101 AND seat_no IN ('01', '02');
UPDATE tbl_trip_seats SET seat_status = 'BOOKED', booking_id = 2 WHERE trip_id = 102 AND seat_no IN ('05', '06');
UPDATE tbl_trip_seats SET seat_status = 'BLOCKED' WHERE trip_id = 101 AND seat_no IN ('59', '60');

-- 6. Sample SMS History & Pending Reminder Queue
INSERT IGNORE INTO tbl_sms_history (booking_id, mobile_no, sms_type, message_content, sms_status, provider_message_id, sent_dt) VALUES
  (1, '9876543210', 'BOOKING_CONFIRMATION', 'Sample confirmation SMS for booking EB202612240001 (Seats 01, 02 · Kothnur to Electronic City).', 'SENT', 'SEED-MSG-001', NOW());

INSERT IGNORE INTO tbl_sms_reminder_queue (booking_id, reminder_type, scheduled_dt, reminder_status, attempt_count) VALUES
  (1, 'PICKUP_15_MIN', CONCAT(CURDATE(), ' 08:15:00'), 'PENDING', 0),
  (2, 'PICKUP_15_MIN', CONCAT(CURDATE(), ' 17:45:00'), 'PENDING', 0);
