#!/usr/bin/env node

const express = require('express');
const proxy = require('express-http-proxy');
const logger = require('morgan');
const axios = require('axios');

const sharding = require('./lib/sharding');

const app = express();
const startTime = new Date();

app.use(logger('dev')); // Middleware for logging requests

// Defining Data Nodes
const servers = {
    "abc": {
        id: "abc",
        host: 'http://localhost:3000',
        proxy: proxy('http://localhost:3000'),
        usage: 0
    },
    "cde": {
        id: "cde",
        host: 'http://localhost:3100',
        proxy: proxy('http://localhost:3100'),
        usage: 0
    }
};

/**
 * Proxy redirection logic based on Data Sharding (MD5 hash of the file key)
 */
function reDirect(req, res, next) {
    const fileKey = req.query.file; // We use the file name as the unique key for sharding

    if (!fileKey) {
        console.warn(`[Proxy Warning]: Missing 'file' in query string for routing.`);
        return res.status(400).json({ error: "Missing 'file' parameter in URL for routing" });
    }

    // Get an array of available server IDs ['abc', 'cde']
    const serverIds = Object.keys(servers);
    const totalNodes = serverIds.length;

    try {
        // Calculate the destination using the sharding algorithm
        const targetIndex = sharding.getTargetNodeIndex(fileKey, totalNodes);
        
        // Map the index (0 or 1) to the actual server ID ('abc' or 'cde')
        const targetServerId = serverIds[targetIndex];
        const server = servers[targetServerId];

        console.log(`[Sharding] Key '${fileKey}' routed to Node '${targetServerId}' (Index ${targetIndex})`);

        server.usage++;
        server.proxy(req, res, next);
        
    } catch (error) {
        console.error("[Sharding Error]:", error.message);
        res.status(500).json({ error: "Internal routing error" });
    }
}

// Endpoints:

// Main proxy route
app.use('/api', reDirect);

// Proxy statistics route
app.get('/stat', async (req, res) => {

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
            console.error(`[Proxy Error]: Failed to fetch stats from Data Node ${server.id}`);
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

// Error Handling:

// 404 Not Found Handler
app.use((req, res) => {
    res.status(404).json({ error: 404, message: 'Proxy endpoint not found' });
});

// 500 Internal Server Error Handler
app.use((err, req, res, next) => {
    console.error('[Proxy Error]:', err.message);
    res.status(500).json({ error: 500, message: 'Internal Server Proxy Error' });
});

// Server Initialization & Health Checks
const PORT = process.env.PORT || 4000;

app.listen(PORT, async () => {
    console.log(`\nReverse Proxy is running on port ${PORT}`);
    console.log('Performing initial health checks on backend servers...\n');

    // Asynchronously check if backend servers are reachable
    for (const key in servers) {
        try {
            await axios.get(`${servers[key].host}/stat`); // Ping the /stat route of the Data Node
            console.log(`[Health Check] Data Node "${key}" (${servers[key].host}) is REACHABLE.`);
        } catch (error) {
            console.log(`[Health Check] Data Node "${key}" (${servers[key].host}) is NOT REACHABLE.`);
        }
    }
    console.log('\nProxy is ready to route traffic.\n');
});