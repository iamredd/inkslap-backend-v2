const express = require('express');
const router = express.Router();
const importController = require('../controllers/importController');
const { authenticateToken } = require('../middleware/auth');

router.post('/apply', authenticateToken, importController.importApply);
router.get('/history', authenticateToken, importController.getImportHistory);

module.exports = router;
