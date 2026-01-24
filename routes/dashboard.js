const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { authenticateToken } = require('../middleware/auth');

router.get('/all-products-progress', authenticateToken, dashboardController.getAllProductsProgress);

module.exports = router;
