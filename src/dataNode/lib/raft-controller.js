const axios = require('axios');
const myLogger = require('../../lib/my-logger');

// Enum for Raft States
const STATE = {
    FOLLOWER: 'FOLLOWER',
    CANDIDATE: 'CANDIDATE',
    LEADER: 'LEADER'
};

class RaftController {
    constructor() {
        // Network Topology
        this.myIdentity = null;
        this.peers = [];

        // SHOULD BE -> Persistent Raft State (to survive reboots)
        this.currentTerm = 0;
        this.votedFor = null;

        // Volatile Raft State
        this.state = STATE.FOLLOWER;
        this.leaderId = null;

        // Timers
        this.electionTimer = null;
        this.heartbeatTimer = null;

        // Configuration (Timers in milliseconds)
        this.MIN_ELECTION_TIMEOUT = 1500;
        this.MAX_ELECTION_TIMEOUT = 3000;
        this.HEARTBEAT_INTERVAL = 500; 
    }

    /**
     * Initializes the Raft node with its identity and network peers.
     * @param {object} identity - The node's own identity object
     * @param {Array<object>} peers - Array of peer identity objects
     */
    init(identity, peers) {
        if (!identity) {
            myLogger.log('warn', 'wDN_RAFT_INIT_SKIP', 'Running in standalone mode. Raft disabled.');
            return;
        }

        this.myIdentity = identity;
        this.peers = peers;

        myLogger.log('info', 'iDN_RAFT_INIT', `Raft Engine initialized. State: ${this.state}`);
        myLogger.raft('trace', 'tDN_RAFT_START', `Node initialized Raft in term ${this.currentTerm}`);
        
        this.resetElectionTimer();
    }

    /**
     * Handles an incoming vote request from a Candidate.
     * @param {number} term - The candidate's term
     * @param {string} candidateId - The candidate's ID
     * @returns {boolean} True if vote is granted, false otherwise
     */
    handleVoteRequest(term, candidateId) {
        // Reject older terms
        if (term < this.currentTerm) {
            return false;
        }

        // If the candidate has a newer term, recognize it and step down
        if (term > this.currentTerm) {
            this.becomeFollower(term, null);
        }

        // Grant the vote if we haven't voted for anyone else in this term
        if (this.votedFor === null || this.votedFor === candidateId) {
            this.votedFor = candidateId;
            // Give the new candidate time to win and start leading
            this.resetElectionTimer(); 
            return true;
        }

        // If we already voted for someone else, reject
        return false;
    }

    /**
     * Handles an incoming heartbeat from a Leader.
     * @param {number} term - The leader's term
     * @param {string} leaderId - The leader's ID
     * @returns {boolean} True if accepted, false if rejected
     */
    handleHeartbeat(term, leaderId) {
        // Reject heartbeats from leaders with an older term
        if (term < this.currentTerm) {
            return false;
        }

        // If the heartbeat has a newer term, update our term
        if (term > this.currentTerm) {
            this.currentTerm = term;
        }

        // Acknowledge the leader and maintain peace
        this.leaderId = leaderId;
        this.state = STATE.FOLLOWER;
        this.resetElectionTimer(); // Push back the election countdown

        return true;
    }

    /**
     * Resets the countdown to the next election.
     * Called whenever a valid heartbeat is received from the Leader.
     */
    resetElectionTimer() {
        // Clear any existing timer to prevent memory leaks
        if (this.electionTimer) {
            clearTimeout(this.electionTimer);
        }

        // Generate a random timeout between 1500 & 3000
        const timeoutDuration = Math.floor(
            Math.random() * (this.MAX_ELECTION_TIMEOUT - this.MIN_ELECTION_TIMEOUT + 1)
        ) + this.MIN_ELECTION_TIMEOUT;

        // Set the trigger
        this.electionTimer = setTimeout(() => {
            myLogger.raft('trace', 'tDN_RAFT_ELECTION_TIMEOUT', `Election timeout reached. Becoming candidate.`);
            this.startElection();
        }, timeoutDuration);
    }

    /**
     * Transitions the node to CANDIDATE state and starts the election process.
     */
    startElection() {
        this.state = STATE.CANDIDATE;
        this.currentTerm++;
        this.votedFor = this.myIdentity.id; // Vote for self
        this.leaderId = null;

        myLogger.raft('trace', 'tDN_RAFT_NEW_TERM', `Started election for Term ${this.currentTerm}`);
        // Reset the timer for the next possible election in case this one results in a tie
        this.resetElectionTimer();

        // Start gathering votes
        this.requestVotesFromPeers();
    }

    /**
     * Asynchronously requests votes from all known peers.
     */
    async requestVotesFromPeers() {
        let votesReceived = 1; // Always start with 1 vote (self)
        const majorityNeeded = Math.floor((this.peers.length + 1) / 2) + 1;

        for (const peer of this.peers) {
            // We do not await here because we want to send requests simultaneously
            this.sendVoteRequest(peer).then(voteGranted => {
                if (voteGranted && this.state === STATE.CANDIDATE) {
                    votesReceived++;
                    if (votesReceived >= majorityNeeded) {
                        this.becomeLeader();
                    }
                }
            }).catch(err => {
                // Ignore network errors for unreachable peers during election
            });
        }
    }

    /**
     * Sends a single HTTP request to a peer asking for a vote.
     * @param {object} peer - The target peer object
     * @returns {Promise<boolean>} True if the vote was granted
     */
    async sendVoteRequest(peer) {
        try {
            myLogger.raft('trace', 'tDN_RAFT_VOTE_TX', `Sending vote request to [${peer.id}] for Term ${this.currentTerm}`);
            
            const response = await axios.post(`http://${peer.host}/raft/request-vote`, {
                term: this.currentTerm,
                candidateId: this.myIdentity.id
            }, {
                timeout: 1000 // Fail if network is down
            });

            // Read the response from the peer
            const { term, voteGranted } = response.data;

            // If peer responded with a higher term, we are obsolete
            if (term > this.currentTerm) {
                this.becomeFollower(term, null);
                return false;
            }

            return voteGranted === true;

        } catch (error) {
            myLogger.raft('trace', 'tDN_RAFT_VOTE_FAIL', `Could not reach peer [${peer.id}]: ${error.message}`);
            return false;
        }
    }

    /**
     * Transitions the node to LEADER state.
     */
    becomeLeader() {
        this.state = STATE.LEADER;
        this.leaderId = this.myIdentity.id;
        
        myLogger.raft('trace', 'tDN_RAFT_LEADER', `Elected as LEADER for Term ${this.currentTerm}`);

        // Stop waiting for elections
        if (this.electionTimer) clearTimeout(this.electionTimer);

        // Start leading
        this.startHeartbeats();

        // Notify the Reverse Proxy of the new leadership
        this.notifyReverseProxy();
    }

    /**
     * Notifies the Reverse Proxy that a node is the new master for its shard.
     */
    async notifyReverseProxy() {
        try {
            const rpUrl = 'http://rp:4000/set_master';
            
            // Extract shard ID (e.g., 'dn0' from 'dn0-s3')
            const shardId = this.myIdentity.host.split('-')[0];
            
            await axios.get(rpUrl, {
                params: {
                    shard: shardId,        
                    node: this.myIdentity.id,
                    host: this.myIdentity.host // RP appends 'http://'
                },
                timeout: 2000
            });
            
            myLogger.raft('trace', 'tDN_RAFT_RP_NOTIFIED', `Successfully notified Reverse Proxy of leadership for ${shardId}.`);
        } catch (error) {
            myLogger.raft('trace', 'tDN_RAFT_RP_NOTIFY_FAIL', `Failed to notify Reverse Proxy: ${error.message}`);
        }
    }

    /**
     * Reverts the node to FOLLOWER state. Usually called when discovering a Leader.
     * @param {number} term - The updated current term
     * @param {string|null} leaderId - The ID of the recognized Leader
     */
    becomeFollower(term, leaderId = null) {
        this.state = STATE.FOLLOWER;
        this.currentTerm = term;
        this.votedFor = null;
        this.leaderId = leaderId;

        myLogger.raft('trace', 'tDN_RAFT_FOLLOWER', `Becoming follower for Term ${this.currentTerm}`);

        if (this.heartbeatTimer) clearTimeout(this.heartbeatTimer);
        
        this.resetElectionTimer();
    }

    /**
     * Periodically sends heartbeats to all peers to maintain LEADER status.
     */
    startHeartbeats() {
        if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);

        this.heartbeatTimer = setInterval(() => {
            if (this.state !== STATE.LEADER) {
                clearInterval(this.heartbeatTimer);
                return;
            }
            
            // myLogger.raft('trace', 'tDN_RAFT_HEARTBEAT', `Sending heartbeats as Leader for Term ${this.currentTerm}`);
            // Loop through all peers and fire heartbeats simultaneously
            for (const peer of this.peers) {
                this.sendHeartbeat(peer);
            }
            
        }, this.HEARTBEAT_INTERVAL);
    }

    /**
     * Sends a single HTTP heartbeat to a peer.
     * @param {object} peer - The target peer object
     */
    async sendHeartbeat(peer) {
        try {
            const response = await axios.post(`http://${peer.host}/raft/heartbeat`, {
                term: this.currentTerm,
                leaderId: this.myIdentity.id
            }, {
                timeout: 400 // Keep it shorter than the interval
            });

            const { term, success } = response.data;

            // If peer responded with a higher term, we are deposed
            if (term > this.currentTerm) {
                myLogger.raft('trace', 'tDN_RAFT_DEPOSED', `Deposed as Leader by [${peer.id}] for Term ${term}`);
                this.becomeFollower(term, null);
            }

        } catch (error) {
            // Silent catch to avoid flooding if a node goes offline
        }
    }
}

// Export a Singleton instance of the controller
module.exports = new RaftController();