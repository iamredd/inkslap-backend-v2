const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const { authenticateToken } = require('../middleware/auth');

router.get('/', authenticateToken, orderController.listOrders);
router.get('/:id', authenticateToken, orderController.getOrderDetails);
router.put('/:id/status', authenticateToken, orderController.updateStatus);

module.exports = router;
