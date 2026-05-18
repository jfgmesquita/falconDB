const express = require('express');
const router = express.Router();

const falcon = require('../lib/db-fs');
const utils = require('../../lib/utils');
const myLogger = require('../../lib/my-logger');

// DELETE /delete?key=name
router.delete('/', function (req, res) {
    const key = req.query.key;

    if (key === undefined) {
        return res.status(400).json(utils.wrapError('eDN_MISSING_QUERY', 'Missing key parameter.'));
    }

    falcon.db_delete(key, function (err) {
        if (err) {
            if (err.code === 'ENOENT') {
                myLogger.log('warn', 'wDN_DB_DELETE_404', `Attempted to delete non-existent key: ${key}`);
                return res.status(404).json(utils.wrapError('eDN_NOT_FOUND', 'Key not found in FalconDB.'));
            }
            myLogger.log('error', 'eDN_DB_DELETE_FAIL', `Error deleting ${key}: ${err.message}`);
            return res.status(500).json(utils.wrapError('eDN_INTERNAL', err.message));
        }
        
        myLogger.log('info', 'iDN_DB_DELETE_OK', `Key deleted successfully: ${key}`);
        res.status(200).json(utils.wrapSuccess(req.app.locals.dnId, key, '--deleted--'));
    });
});

module.exports = router;