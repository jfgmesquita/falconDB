const express = require('express');
const router = express.Router();
const statsTracker = require('../lib/stats-tracker');

// GET /stats
router.get('/', (req, res) => {
    res.json(statsTracker.getStats());
});

module.exports = router;