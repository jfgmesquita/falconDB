const express = require('express');
const router = express.Router();
const axios = require('axios');
const { promisify } = require('util');

const falcon = require('../lib/db-fs');
const utils = require('../../lib/utils');
const myLogger = require('../../lib/my-logger');
const raftController = require('../lib/raft-controller');

// Promisify File System actions for async/await 2PC orchestration
const dbExistsAsync = promisify(falcon.db_exists);
const dbPrepareDeleteAsync = promisify(falcon.db_prepare_delete);
const dbCommitDeleteAsync = promisify(falcon.db_commit_delete);
const dbAbortAsync = promisify(falcon.db_abort_transaction);

// DELETE /db/d?key=name
router.delete('/', async function (req, res) {
    const rawKey = req.query.key;

    if (rawKey === undefined) {
        return res.status(400).json(utils.wrapError('eDN_MISSING_QUERY', 'Missing key parameter.'));
    }

    const key = utils.normaliseKeyForHashing(rawKey);
    const peers = raftController.peers;

    try {
        // Local validation
        const exists = await dbExistsAsync(key);
        if (!exists) {
            myLogger.log('warn', 'wDN_DB_DELETE_404', `Attempted to delete non-existent key: ${key}`);
            return res.status(404).json(utils.wrapError('eDN_NOT_FOUND', 'Key not found in FalconDB.'));
        }

        // PREPARE PHASE (Local)
        await dbPrepareDeleteAsync(key);

        // PREPARE PHASE (Peers)
        if (peers && peers.length > 0) {
            const preparePromises = peers.map(peer => 
                axios.post(`http://${peer.host}/2pc/prepare-delete`, { key }, { timeout: 2000 })
            );
            await Promise.all(preparePromises);
        }

        // COMMIT PHASE (Local)
        await dbCommitDeleteAsync(key);

        // COMMIT PHASE (Peers)
        if (peers && peers.length > 0) {
            const commitPromises = peers.map(peer => 
                axios.post(`http://${peer.host}/2pc/commit-delete`, { key }, { timeout: 2000 })
                .catch(err => {
                    myLogger.log('error', 'eDN_2PC_COMMIT_PEER_FAIL', `Failed to commit on peer [${peer.id}]: ${err.message}`);
                })
            );
            await Promise.all(commitPromises);
        }

        // SUCCESS
        myLogger.log('info', 'iDN_DB_DELETE_OK', `Key deleted successfully: ${key}`);
        return res.status(200).json(utils.wrapSuccess(req.app.locals.dnId, key, '--deleted--'));

    } catch (error) {
        // ABORT PHASE (Triggered if local FS fails OR if ANY peer fails the Prepare phase)
        myLogger.log('error', 'eDN_2PC_TRANSACTION_ABORTED', `Transaction failed for ${key}, initiating ABORT: ${error.message}`);
        
        await dbAbortAsync(key).catch(() => {});

        if (peers && peers.length > 0) {
            peers.forEach(peer => {
                axios.post(`http://${peer.host}/2pc/abort`, { key }, { timeout: 1000 })
                .catch(() => {}); 
            });
        }

        return res.status(500).json(utils.wrapError('eDN_INTERNAL', 'Transaction aborted to preserve data integrity.'));
    }
});

module.exports = router;