const express = require('express');
const router = express.Router();
const procurementController = require('../controllers/procurementController');
const { authenticateToken } = require('../middleware/auth');

router.get('/', authenticateToken, procurementController.listProcurementProducts);
router.post('/', authenticateToken, procurementController.createProcurementProduct);
router.get('/:id', authenticateToken, procurementController.getProcurementProductById);
router.put('/:id', authenticateToken, procurementController.updateProcurementProduct);
router.patch('/:id', authenticateToken, procurementController.updateProcurementProduct);
router.delete('/:id', authenticateToken, procurementController.deleteProcurementProduct);
router.post('/:id/archive', authenticateToken, procurementController.archiveProcurementProduct);
router.post('/:id/publish', authenticateToken, procurementController.publishProcurementProduct);
router.put('/:id/pricing', authenticateToken, procurementController.updateProcurementPricing);
router.post('/extract-spec', authenticateToken, procurementController.extractSpec);

module.exports = router;
