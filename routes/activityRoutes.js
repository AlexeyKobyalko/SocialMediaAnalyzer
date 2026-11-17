const express = require('express');
const router = express.Router();
const activityController = require('../controllers/activityController');
const authMiddleware = require('../middlewares/authMiddleware');

router.get('/', authMiddleware, activityController.getActivityLogs);

module.exports = router;
