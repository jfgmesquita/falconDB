const express = require('express');
const router = express.Router();

const falcon = require('../lib/db-fs');
const utils = require('../../lib/utils');
const myLogger = require('../../lib/my-logger');

// POST /create
router.post('/', function (req, res) {
    const key = req.body.key;
    const value = req.body.value;

    if (key === undefined || value === undefined) {
        return res.status(400).json(utils.wrapError('eDN_MISSING_BODY', 'Missing key or value in request.'));
    }

    falcon.db_create(key, value, function (err) {
        if (err) {
            if (err.code === 'EEXIST') {
                myLogger.log('warn', 'wDN_DB_CREATE_CONFLICT', `File already exists for key: ${key}`);
                return res.status(409).json(utils.wrapError('eDN_EXISTS', 'Key already exists in FalconDB.'));
            }
            myLogger.log('error', 'eDN_DB_CREATE_FAIL', `Error creating ${key}: ${err.message}`);
            return res.status(500).json(utils.wrapError('eDN_INTERNAL', err.message));
        }
        
        myLogger.log('info', 'iDN_DB_CREATE_OK', `Resource created for key: ${key}`);
        res.status(201).json(utils.wrapSuccess(req.app.locals.dnId, key, value));
    });
});

module.exports = router;