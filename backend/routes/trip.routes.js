const express = require('express');
const tripController = require('../controllers/trip.controller');

const router = express.Router();

router.get('/', tripController.search);
router.get('/:id', tripController.getById);
router.get('/:id/seats', tripController.getSeats);

module.exports = router;
