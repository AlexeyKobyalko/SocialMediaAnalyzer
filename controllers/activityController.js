const ActivityLog = require('../models/ActivityLog');

exports.getActivityLogs = async (req, res, next) => {
    try {
        const parsedLimit = Number(req.query.limit);
        const limit = Number.isFinite(parsedLimit) && parsedLimit > 0
            ? Math.min(parsedLimit, 100)
            : 50;

        const logs = await ActivityLog.find()
            .sort({ createdAt: -1 })
            .limit(limit);

        res.status(200).json(logs);
    } catch (error) {
        next(error);
    }
};
