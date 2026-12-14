const express = require('express');
const router = express.Router();
const integrationsController = require('../controllers/integrationsController');

router.post('/posts', integrationsController.ingestPosts);

module.exports = router;
