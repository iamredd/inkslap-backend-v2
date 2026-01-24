const express = require('express');
const router = express.Router();
const memberController = require('../controllers/memberController');
const { authenticateToken } = require('../middleware/auth');

router.get('/', authenticateToken, memberController.listMembers);
router.get('/:id', authenticateToken, memberController.getMember);
router.post('/', authenticateToken, memberController.createMember);
router.put('/:id', authenticateToken, memberController.updateMember);
router.delete('/:id', authenticateToken, memberController.deleteMember);

module.exports = router;
