const express = require('express');
const router = express.Router();

const raftController = require('../lib/raft-controller');
const myLogger = require('../../lib/my-logger');

// POST /request-vote
router.post('/request-vote', function (req, res) {
    const term = req.body.term;
    const candidateId = req.body.candidateId;

    if (term === undefined) {
        return res.status(400).json({ error: "Missing 'term' in request body." });
    }

    if (!candidateId) {
        return res.status(400).json({ error: "Missing 'candidateId' in request body." });
    }

    myLogger.log('trace', 'tDN_RAFT_VOTE_RX', `Received vote request from candidate [${candidateId}] for Term ${term}`);

    const voteGranted = raftController.handleVoteRequest(term, candidateId);

    if (voteGranted) {
        myLogger.log('trace', 'tDN_RAFT_VOTE_GIVEN', `Granted vote to [${candidateId}] for Term ${term}`);
    } else {
        myLogger.log('trace', 'tDN_RAFT_VOTE_DENY', `Denied vote to [${candidateId}] for Term ${term}`);
    }

    res.status(200).json({
        term: raftController.currentTerm,
        voteGranted: voteGranted
    });
});

// POST /heartbeat
router.post('/heartbeat', function (req, res) {
    const term = req.body.term;
    const leaderId = req.body.leaderId;

    if (term === undefined) {
        return res.status(400).json({ error: "Missing 'term' in request body." });
    }

    if (!leaderId) {
        return res.status(400).json({ error: "Missing 'leaderId' in request body." });
    }

    // Heartbeats arrive every 500ms. Logging every single one as 'info' would flood the log files
    myLogger.log('debug', 'dDN_RAFT_HB_RX', `Received heartbeat from leader [${leaderId}] for Term ${term}`);

    const success = raftController.handleHeartbeat(term, leaderId);

    if (!success) {
        myLogger.log('warn', 'wDN_RAFT_HB_REJECT', `Rejected heartbeat from obsolete leader [${leaderId}]. My term is higher.`);
        return res.status(400).json({
            term: raftController.currentTerm,
            success: false
        });
    }

    res.status(200).json({
        term: raftController.currentTerm,
        success: true
    });
});

module.exports = router;