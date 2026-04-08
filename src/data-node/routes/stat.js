const express = require('express');

const router = express.Router();

const statsTracker = require('../lib/stats-tracker');
const myLogger = require('../../utils/my-logger');

// GET /stats
router.get('/', (req, res) => {
    myLogger.log('debug', 'STATS_VIEW', 'System statistics requested');
    res.json(statsTracker.getStats());
});

module.exports = router;