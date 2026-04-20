#!/usr/bin/env node

// External Modules
const path = require('path');
const axios = require('axios');
const express = require('express');
const proxy = require('express-http-proxy');
const morganLogger = require('morgan');
const winston = require('winston');

// Internal Modules
const myLogger = require('../utils/my-logger');
const sharding = require('./lib/sharding');
const configLoader = require('../utils/config-loader'); // Inject the config loader

// Configuration
const PORT = process.env.PORT || 4000;
const logPath = path.join(__dirname, '../../logs', 'reverse-proxy.log');

// Logging Setup
myLogger.init(logPath, 'debug', winston);
myLogger.log('info', 'RP_INIT', `Reverse Proxy starting on port ${PORT}`);

const app = express();
const startTime = new Date();

app.use(morganLogger('dev')); // Middleware for logging requests
app.use(express.static(path.join(__dirname, 'public')));

// Dynamic Server Loading
let servers = {};
let totalShards = 0;

function initializeNetworkTopology() {
    const systemConfig = configLoader.load('configure.json');
    if (!systemConfig || !systemConfig.dataNodes) {
        myLogger.log('error', 'RP_FATAL', 'Could not load configure.json. Halting.');
        process.exit(1);
    }

    totalShards = systemConfig.dataNodes.length;

    // Build the routing table based on the configuration file
    systemConfig.dataNodes.forEach(shard => {
        // Later, Raft will tell exactly which server is the Master
        const defaultTarget = shard.servers[0]; 
        
        servers[shard.name] = {
            id: shard.name,                       // e.g., 'dn0'
            host: `http://${defaultTarget.host}`, // e.g., 'http://dn0-s0:3000'
            proxy: proxy(`http://${defaultTarget.host}`),
            usage: 0
        };
    });

    myLogger.log('info', 'NET_TOPOLOGY', `Loaded ${totalShards} shards into routing table.`);
}

// Run the initialization
initializeNetworkTopology();

/**
 * Proxy redirection logic
 */
function reDirect(req, res, next) {
    const fileKey = req.query.file; // We use the file name as the unique key for sharding

    if (!fileKey) {
        myLogger.log('warn', 'RP_ROUTE_MISSING', `Missing 'file' parameter for routing: ${req.method} ${req.path}`);
        return res.status(400).json({ error: "Missing 'file' parameter in URL for routing" });
    }

    try {
        // We shard based on the total number of logical shards (not total physical servers)
        const targetIndex = sharding.getTargetNodeIndex(fileKey, totalShards);
        
        // Map index to shard name (0 -> dn0, 1 -> dn1, 2 -> dn2)
        const targetShardId = `dn${targetIndex}`;
        const server = servers[targetShardId];

        myLogger.log('info', 'SHARD_ROUTE', `Routing key '${fileKey}' to shard '${targetShardId}'`);

        server.usage++;
        server.proxy(req, res, next);
        
    } catch (error) {
        myLogger.log('error', 'RP_SHARD_ERR', `Routing failure: ${error.message}`);
        res.status(500).json({ error: "Internal routing error" });
    }
}

// Endpoints
app.use('/api', reDirect); // Main proxy route

app.get('/stat', async (req, res) => {
    myLogger.log('debug', 'RP_STAT_REQ', 'Aggregated statistics requested');

    const livingTimeInSecs = Math.round((Date.now() - startTime.getTime()) / 1000);
    
    const serversArray = Object.values(servers);
    const aggregatedStats = [];

    // Iterate over each backend server to fetch their individual stats
    for (const server of serversArray) {
        
        let backendData = null;

        try {
            const response = await axios.get(`${server.host}/stat`);
            backendData = response.data;

        } catch (error) {
            myLogger.log('warn', 'RP_NODE_DOWN', `Data Node ${server.id} unreachable at ${server.host}`);
            backendData = { error: "Node unreachable or timed out." };
        }

        aggregatedStats.push({
            id: server.id,
            host: server.host,
            proxy_internal_usage: server.usage,
            backend_node_stats: backendData // Data injected directly from the Data Node
        });
    }

    res.status(200).json({
        success: true,
        start_at: startTime.toISOString(),
        now: (new Date()).toISOString(),
        living_time_in_secs: livingTimeInSecs,
        stat: aggregatedStats
    });
});

// Error Handling

app.use((req, res) => {
    myLogger.log('warn', 'RP_404', `Proxy endpoint not found: ${req.originalUrl}`);
    res.status(404).json({ error: 404, message: 'Proxy endpoint not found' });
});


app.use((err, req, res, next) => {
    myLogger.log('error', 'RP_FATAL', `Critical Proxy Error: ${err.message}`);
    res.status(500).json({ error: 500, message: 'Internal Server Proxy Error' });
});

// Server Initialization & Health Checks
app.listen(PORT, async () => {
    myLogger.log('info', 'NET_READY', `Reverse Proxy is listening on port ${PORT}`);

    // Asynchronously check if backend servers are reachable
    for (const key in servers) {
        try {
            await axios.get(`${servers[key].host}/stat`); // Ping the /stat route of the Data Node
            myLogger.log('info', 'HEALTH_OK', `Data Node "${key}" (${servers[key].host}) is REACHABLE.`);
        } catch (error) {
            myLogger.log('error', 'HEALTH_FAIL', `Data Node "${key}" (${servers[key].host}) is NOT REACHABLE.`);
        }
    }
});