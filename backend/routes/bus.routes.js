const express = require('express');
const busController = require('../controllers/bus.controller');

const router = express.Router();

router.get('/', busController.listActive);
router.get('/:id', busController.getById);

module.exports = router;
