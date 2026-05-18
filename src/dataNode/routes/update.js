const express = require('express');
const router = express.Router();

const falcon = require('../lib/db-fs');
const utils = require('../../lib/utils');
const myLogger = require('../../lib/my-logger');

// PUT /update
router.put('/', function (req, res) {
    const key = req.body.key;
    const newValue = req.body.value;

    if (key === undefined || newValue === undefined) {
        return res.status(400).json(utils.wrapError('eDN_MISSING_BODY', 'Missing key or value.'));
    }

    falcon.db_update(key, newValue, function (err) {
        if (err) {
            if (err.code === 'ENOENT') {
                myLogger.log('warn', 'wDN_DB_UPDATE_404', `Attempted to update non-existent key: ${key}`);
                return res.status(404).json(utils.wrapError('eDN_NOT_FOUND', 'Key not found in FalconDB.'));
            }
            myLogger.log('error', 'eDN_DB_UPDATE_FAIL', `Error updating ${key}: ${err.message}`);
            return res.status(500).json(utils.wrapError('eDN_INTERNAL', err.message));
        }
        
        myLogger.log('info', 'iDN_DB_UPDATE_OK', `Key updated successfully: ${key}`);
        res.status(200).json(utils.wrapSuccess(req.app.locals.dnId, key, newValue));
    });
});

module.exports = router;