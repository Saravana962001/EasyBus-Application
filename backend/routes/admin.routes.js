const express = require('express');
const adminController = require('../controllers/admin.controller');
const busController = require('../controllers/bus.controller');
const routeController = require('../controllers/route.controller');
const tripController = require('../controllers/trip.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { requireAdmin } = require('../middleware/admin.middleware');
const {
  validate,
  busSchema,
  routeSchema,
  tripSchema,
} = require('../middleware/validation.middleware');

const router = express.Router();

// Protect every admin route with JWT authentication + ADMIN role authorization
router.use(authenticate, requireAdmin);

// Dashboard analytics
router.get('/dashboard', adminController.dashboard);

// Bus master CRUD (enforces total_seats = 60 via Joi + DB CHECK constraint)
router.get('/buses', busController.listAll);
router.post('/buses', validate(busSchema), busController.create);
router.put('/buses/:id', validate(busSchema), busController.update);
router.delete('/buses/:id', busController.remove);

// Route master CRUD
router.get('/routes', routeController.listAll);
router.post('/routes', validate(routeSchema), routeController.create);
router.put('/routes/:id', validate(routeSchema), routeController.update);
router.delete('/routes/:id', routeController.remove);

// Trip scheduling (auto-seeds 60 seats on creation)
router.post('/trips', validate(tripSchema), tripController.create);
router.put('/trips/:id', validate(tripSchema), tripController.update);

// Bookings & SMS history audit logs
router.get('/bookings', adminController.listBookings);
router.get('/sms-history', adminController.listSmsHistory);

module.exports = router;
