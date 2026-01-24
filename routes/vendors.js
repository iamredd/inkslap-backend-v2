const express = require('express');
const router = express.Router();
const vendorController = require('../controllers/vendorController');
const { authenticateToken } = require('../middleware/auth');

router.get('/work-orders', authenticateToken, vendorController.listWorkOrders);
router.put('/work-orders/:id/status', authenticateToken, vendorController.updateWorkOrderStatus);
router.get('/logistics-orders', authenticateToken, vendorController.listLogistics);
router.put('/logistics-orders/:id', authenticateToken, vendorController.updateLogistics);

module.exports = router;
