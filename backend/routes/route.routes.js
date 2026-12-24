const express = require('express');
const routeController = require('../controllers/route.controller');

const router = express.Router();

router.get('/', routeController.listActive);

module.exports = router;
