const express = require('express');
const router = express.Router();
const workspaceController = require('../controllers/workspaceController');
const authMiddleware = require('../middlewares/authMiddleware');

router.use(authMiddleware);

router.get('/', workspaceController.getWorkspace);
router.post('/bookmarks/toggle', workspaceController.toggleBookmark);
router.post('/presets', workspaceController.createPreset);
router.delete('/presets/:presetId', workspaceController.deletePreset);

module.exports = router;
