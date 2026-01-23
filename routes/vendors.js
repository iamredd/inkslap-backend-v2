const express = require('express');
const router = express.Router();
const vendorController = require('../controllers/vendorController');
const { authenticateToken } = require('../middleware/auth');

router.get('/vendors', authenticateToken, vendorController.listVendors);
router.put('/work-orders/:id/status', authenticateToken, vendorController.updateWorkOrderStatus);
router.put('/logistics-orders/:id', authenticateToken, vendorController.updateLogistics);

module.exports = router;
