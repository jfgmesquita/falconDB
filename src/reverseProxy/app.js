#!/usr/bin/env node

// External Modules
const path = require('path');
const axios = require('axios');
const express = require('express');
const proxy = require('express-http-proxy');
const morganLogger = require('morgan');
const winston = require('winston');

// Internal Modules
const myLogger = require('../lib/my-logger');
const configLoader = require('../lib/config-loader'); // Inject the config loader
const sharding = require('./lib/sharding');
const utils = require('../lib/utils');

// Configuration
const PORT = process.env.PORT || 4000;
const sysLogPath = '/app/log/reverse-proxy.log';

// Logging Setup (No Raft logs for the Reverse Proxy)
myLogger.init(sysLogPath, null, 'debug', winston);
myLogger.log('info', 'iRP_INIT', `Reverse Proxy starting on port ${PORT}`);

const app = express();
const startTime = new Date();

// app.use(express.json()); // To parse JSON bodies before they hit the custom logic
app.use(morganLogger('dev')); // Middleware for logging requests
app.use(express.static(path.join(__dirname, 'public')));

// Dynamic Routing Table (Populated by config, updated by Raft leaders)
let routingTable = {};
let totalShards = 0;

function initializeNetworkTopology() {
    const systemConfig = configLoader.load('configure.json');
    if (!systemConfig || !systemConfig.dataNodes) {
        myLogger.log('error', 'eRP_FATAL', 'Could not load configure.json. Halting.');
        process.exit(1);
    }

    totalShards = systemConfig.dataNodes.length;

    systemConfig.dataNodes.forEach(shard => {
        // Assume the first server is the master until Raft tells otherwise
        const initialMaster = shard.servers[0].host; 
        
        routingTable[shard.name] = {
            id: shard.name,                         // e.g., 'dn0'
            masterHost: `http://${initialMaster}`,  // e.g., 'http://dn0-s0:3000'
            usage: 0
        };
    });

    myLogger.log('info', 'iRP_TOPOLOGY', `Loaded ${totalShards} shards into routing table.`);
}

initializeNetworkTopology();

// Reverse Proxy Routes

/**
 * GET /set_master
 * Used by the elected master of a DN to announce its leadership.
 */
app.get('/set_master', (req, res) => {
    const shardName = req.query.shard; // e.g., 'dn0'
    const masterHost = req.query.host; // e.g., 'dn0-s1:3002'

    if (!shardName || !masterHost) {
        return res.status(400).json(utils.wrapError('eRP_MISSING_PARAMS', 'Missing shard or host parameter.'));
    }

    if (routingTable[shardName]) {
        routingTable[shardName].masterHost = `http://${masterHost}`;
        myLogger.log('info', 'iRP_NEW_MASTER', `Shard [${shardName}] elected new master: ${masterHost}`);
        res.status(200).json(utils.wrapGenericSuccess({ message: "Master updated successfully" }));
    } else {
        myLogger.log('warn', 'wRP_UNKNOWN_SHARD', `Received master announcement for unknown shard: ${shardName}`);
        res.status(404).json(utils.wrapError('eRP_UNKNOWN_SHARD', 'Shard not found in topology.'));
    }
});

/**
 * DB Proxy Middleware
 * Intercepts /db/* requests, extracts the key from the query string, 
 * normalises it, calculates the shard, and forwards it.
 */
app.use('/db', (req, res, next) => {
    // Get the key from the query string
    const rawKey = req.query.key;

    if (rawKey === undefined) {
        myLogger.log('warn', 'wRP_ROUTE_MISSING', `Missing 'key' parameter in query for routing: ${req.method} ${req.path}`);
        return res.status(400).json(utils.wrapError('eRP_MISSING_KEY', 'Missing key parameter in URL query string for data routing.'));
    }

    try {
        // Normalise the key deterministically
        const normalisedKey = utils.normaliseKeyForHashing(rawKey);

        // Calculate target node based on the mathematically stable key
        const targetIndex = sharding.getTargetNodeIndex(normalisedKey, totalShards);
        const targetShardId = `dn${targetIndex}`;
        const shardData = routingTable[targetShardId];

        myLogger.log('debug', 'dRP_SHARD_ROUTE', `Routing key '${normalisedKey}' to master at ${shardData.masterHost}`);        
        
        shardData.usage++;

        // Forward the request (express-http-proxy automatically forwards the query string)
        const dynamicProxy = proxy(shardData.masterHost, {
            proxyReqPathResolver: function(req) {
                return '/db' + req.url; 
            }
        });

        dynamicProxy(req, res, next);
        
    } catch (error) {
        myLogger.log('error', 'eRP_SHARD_ERR', `Routing failure: ${error.message}`);
        res.status(500).json(utils.wrapError('eRP_INTERNAL', 'Internal routing error'));
    }
});

/**
 * GET /stat
 * Returns the proxy statistics and fetches stats from all current masters.
 */
app.get('/stat', async (req, res) => {
    myLogger.log('debug', 'dRP_STAT_REQ', 'Aggregated statistics requested');

    const livingTimeInSecs = Math.round((Date.now() - startTime.getTime()) / 1000);
    const aggregatedStats = [];

    for (const shardKey in routingTable) {
        const shard = routingTable[shardKey];
        let backendData = null;

        try {
            const response = await axios.get(`${shard.masterHost}/stat`);
            backendData = response.data;
        } catch (error) {
            myLogger.log('warn', 'wRP_NODE_DOWN', `Master ${shard.id} unreachable at ${shard.masterHost}`);
            backendData = { error: "Node unreachable or timed out." };
        }

        aggregatedStats.push({
            id: shard.id,
            master_host: shard.masterHost,
            proxy_internal_usage: shard.usage,
            backend_node_stats: backendData
        });
    }

    res.status(200).json(utils.wrapGenericSuccess({
        start_at: startTime.toISOString(),
        now: (new Date()).toISOString(),
        living_time_in_secs: livingTimeInSecs,
        stat: aggregatedStats
    }));
});

// Global Error Handling
app.use((req, res) => {
    myLogger.log('warn', 'wRP_404', `Proxy endpoint not found: ${req.originalUrl}`);
    res.status(404).json(utils.wrapError('eRP_NOT_FOUND', 'Proxy endpoint not found'));
});

app.use((err, req, res, next) => {
    myLogger.log('error', 'eRP_FATAL', `Critical Proxy Error: ${err.message}`);
    res.status(500).json(utils.wrapError('eRP_INTERNAL', 'Internal Server Proxy Error'));
});

// Server Initialization
app.listen(PORT, async () => {
    myLogger.log('info', 'iRP_NET_READY', `Reverse Proxy is listening on port ${PORT}`);
});