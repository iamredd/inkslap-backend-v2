const express = require('express');
const router = express.Router();
const procurementController = require('../controllers/procurementController');
const { authenticateToken } = require('../middleware/auth');

router.get('/', authenticateToken, procurementController.listProcurementProducts);
router.get('/:id', authenticateToken, procurementController.getProcurementProductById);
router.put('/:id', authenticateToken, procurementController.updateProcurementProduct);

module.exports = router;
