const express = require('express');
const router = express.Router();
const rulesetController = require('../controllers/rulesetController');
const { authenticateToken } = require('../middleware/auth');

router.get('/', authenticateToken, rulesetController.listRulesets);
router.get('/:id', authenticateToken, rulesetController.getRulesetById);
router.post('/', authenticateToken, rulesetController.createRuleset);
router.put('/:id', authenticateToken, rulesetController.updateRuleset);
router.post('/:id/activate', authenticateToken, rulesetController.activateRuleset);
router.post('/:id/archive', authenticateToken, rulesetController.archiveRuleset);

module.exports = router;
