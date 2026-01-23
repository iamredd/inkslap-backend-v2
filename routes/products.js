const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const { authenticateToken } = require('../middleware/auth');

router.get('/', authenticateToken, productController.getAllProducts);
router.get('/:id', authenticateToken, productController.getProductById);
router.post('/:id', authenticateToken, productController.updateProduct);
router.put('/:id/ui-config', authenticateToken, productController.updateUiConfig);
router.put('/:id/editor-config', authenticateToken, productController.updateEditorConfig);
router.post('/:id/ui-config/validate', authenticateToken, productController.validateUiConfig);

module.exports = router;
