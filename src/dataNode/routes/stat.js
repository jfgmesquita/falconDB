const express = require('express');
const router = express.Router();

const statsTracker = require('../lib/stats-tracker');
const utils = require('../../lib/utils');
const myLogger = require('../../lib/my-logger');

// GET /stat
router.get('/', (req, res) => {
    myLogger.log('info', 'iDN_STATS_VIEW', 'System statistics requested');
    const currentStats = statsTracker.getStats();
    res.status(200).json(utils.wrapGenericSuccess(currentStats));
});

module.exports = router;