const express = require('express');
const router = express.Router();

const falcon = require('../lib/db-fs');
const utils = require('../../lib/utils');
const myLogger = require('../../lib/my-logger');

// PREPARE PHASE ROUTES

// POST /prepare-create
router.post('/prepare-create', function (req, res) {
    const { key, value } = req.body;
    if (key === undefined || value === undefined) {
        return res.status(400).json(utils.wrapError('eDN_MISSING_BODY', 'Missing key or value.'));
    }

    falcon.db_exists(key, function (err, exists) {
        if (exists) {
            myLogger.log('warn', 'wDN_2PC_PREP_CREATE', `Prepare rejected. Key already exists: ${key}`);
            return res.status(409).json(utils.wrapError('eDN_EXISTS', 'Key already exists.'));
        } 

        falcon.db_prepare_create(key, value, function (err) {
            if (err) {
                myLogger.log('error', 'eDN_2PC_PREP_CREATE', `Prepare failed for ${key}: ${err.message}`);
                return res.status(500).json(utils.wrapError('eDN_INTERNAL', err.message));
            }
            myLogger.log('debug', 'dDN_2PC_PREP_CREATE', `Prepared create for key: ${key}`);
            res.status(200).json(utils.wrapGenericSuccess('READY'));
        });
    });
});

// POST /prepare-update
router.post('/prepare-update', function (req, res) {
    const { key, value } = req.body;
    if (key === undefined || value === undefined) {
        return res.status(400).json(utils.wrapError('eDN_MISSING_BODY', 'Missing key or value.'));
    }

    falcon.db_exists(key, function (err, exists) {
        if (!exists) {
            myLogger.log('warn', 'wDN_2PC_PREP_UPDATE', `Prepare rejected. Key not found: ${key}`);
            return res.status(404).json(utils.wrapError('eDN_NOT_FOUND', 'Key not found.'));
        }

        falcon.db_prepare_update(key, value, function (err) {
            if (err) {
                myLogger.log('error', 'eDN_2PC_PREP_UPDATE', `Prepare failed for ${key}: ${err.message}`);
                return res.status(500).json(utils.wrapError('eDN_INTERNAL', err.message));
            }
            myLogger.log('debug', 'dDN_2PC_PREP_UPDATE', `Prepared update for key: ${key}`);
            res.status(200).json(utils.wrapGenericSuccess('PREPARED'));
        });
    });
});

// POST /prepare-delete
router.post('/prepare-delete', function (req, res) {
    const { key } = req.body;
    if (key === undefined) {
        return res.status(400).json(utils.wrapError('eDN_MISSING_BODY', 'Missing key.'));
    }

    falcon.db_exists(key, function (err, exists) {
        if (!exists) {
            myLogger.log('warn', 'wDN_2PC_PREP_DELETE', `Prepare rejected. Key not found: ${key}`);
            return res.status(404).json(utils.wrapError('eDN_NOT_FOUND', 'Key not found.'));
        }

        falcon.db_prepare_delete(key, function (err) {
            if (err) {
                myLogger.log('error', 'eDN_2PC_PREP_DELETE', `Prepare failed for ${key}: ${err.message}`);
                return res.status(500).json(utils.wrapError('eDN_INTERNAL', err.message));
            } 
            myLogger.log('debug', 'dDN_2PC_PREP_DELETE', `Prepared delete for key: ${key}`);
            res.status(200).json(utils.wrapGenericSuccess('PREPARED'));
        });
    });
});

// COMMIT PHASE ROUTES

// POST /commit-write
router.post('/commit-write', function (req, res) {
    const { key } = req.body;
    falcon.db_commit_write(key, function (err) {
        if (err) {
            myLogger.log('error', 'eDN_2PC_COMMIT_WRITE', `Commit failed for ${key}: ${err.message}`);
            return res.status(500).json(utils.wrapError('eDN_INTERNAL', err.message));
        } 
        myLogger.log('info', 'iDN_2PC_COMMIT_WRITE', `Committed write for key: ${key}`);
        res.status(200).json(utils.wrapGenericSuccess('COMMITTED'));
    });
});

// POST /commit-delete
router.post('/commit-delete', function (req, res) {
    const { key } = req.body;
    falcon.db_commit_delete(key, function (err) {
        if (err) {
            myLogger.log('error', 'eDN_2PC_COMMIT_DELETE', `Commit failed for ${key}: ${err.message}`);
            return res.status(500).json(utils.wrapError('eDN_INTERNAL', err.message));
        } 
        myLogger.log('info', 'iDN_2PC_COMMIT_DELETE', `Committed delete for key: ${key}`);
        res.status(200).json(utils.wrapGenericSuccess('COMMITTED'));
    });
});

// ABORT PHASE ROUTE (Shared)

// POST /abort
router.post('/abort', function (req, res) {
    const { key } = req.body;
    falcon.db_abort_transaction(key, function (err) {
        if (err) {
            myLogger.log('error', 'eDN_2PC_ABORT', `Abort failed for ${key}: ${err.message}`);
            return res.status(500).json(utils.wrapError('eDN_INTERNAL', err.message));
        } 
        myLogger.log('info', 'iDN_2PC_ABORT', `Aborted transaction for key: ${key}`);
        res.status(200).json(utils.wrapGenericSuccess('ABORTED'));
    });
});

module.exports = router;