const express = require('express');
const router = express.Router();

const falcon = require('../lib/db-fs');
const utils = require('../../lib/utils');const myLogger = require('../../lib/my-logger');

// GET /db/r?key=name
router.get('/', function (req, res) {
    const rawKey = req.query.key;

    if (rawKey === undefined) {
        return res.status(400).json(utils.wrapError('eDN_MISSING_QUERY', 'Missing key parameter.'));
    }

    const key = utils.normaliseKeyForHashing(rawKey);

    falcon.db_read(key, function (err, dataTuple) {
        if (err) {
            if (err.code === 'ENOENT') {
                myLogger.log('warn', 'wDN_DB_READ_404', `Key not found: ${key}`);
                return res.status(404).json(utils.wrapError('eDN_NOT_FOUND', 'Key not found in FalconDB.'));
            }
            myLogger.log('error', 'eDN_DB_READ_FAIL', `Error reading ${key}: ${err.message}`);
            return res.status(500).json(utils.wrapError('eDN_INTERNAL', err.message));
        }
        
        myLogger.log('info', 'iDN_DB_READ_OK', `Retrieved key: ${key}`);
        res.status(200).json(utils.wrapSuccess(req.app.locals.dnId, dataTuple.key, dataTuple.value));
    });
});

module.exports = router;