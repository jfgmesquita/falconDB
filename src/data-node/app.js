// External Modules
const os = require('os');
const path = require('path');
const express = require('express');
const morganLogger = require('morgan');
const winston = require('winston');

// Internal Modules
const falcon = require('./lib/db-fs');
const statsTracker = require('./lib/stats-tracker');
const myLogger = require('../utils/my-logger');
const configLoader = require('../utils/config-loader');

// Routes
const createRoute = require('./routes/create');
const readRoute = require('./routes/read');
const updateRoute = require('./routes/update');
const deleteRoute = require('./routes/delete');
const statRoute = require('./routes/stat');

// Phase 1: Network Awareness (Node Identity)

// Retrieve the container hostname (e.g., "dn0-s0")
const hostname = os.hostname();

// Load the network topology from the JSON configuration file
const systemConfig = configLoader.load('configure.json');

// Initialize node state variables
let myIdentity = null; // The identity object: { id: 0, host: 'dn0-s0:3000' }
let myShard = null;    // The shard string: 'dn0'
let myPeers = [];      // The list of peer nodes for Raft leader election

if (systemConfig && systemConfig.dataNodes) {
    for (const shard of systemConfig.dataNodes) {
        // Looks for the string that matches the hostname. When found, the shard in known
        const foundServer = shard.servers.find(s => s.host.startsWith(hostname));

        if (foundServer) {
            myShard = shard.name;
            myIdentity = foundServer;
            myPeers = shard.servers.filter(s => s.id !== foundServer.id); // Exclude itself
            break; // No need to check further shards
        }
    }
}

// Phase 2: Identity-based Configuration
const port = process.env.PORT || 3000;

// Use its exact hostname (e.g., dn0-s0_3000) or fallback to standalone local mode (e.g., node-3000)
const identifier = myIdentity ? myIdentity.host.replace(':', '_') : `node-${port}`;

// Isolate data and log paths based on the unique identifier to prevent file conflicts
const dbPath = path.join(__dirname, '../../data', identifier);
const logPath = path.join(__dirname, '../../logs', `${identifier}.log`);

// Logging Setup
myLogger.init(logPath, 'debug', winston);

if (myIdentity) {
    myLogger.log('info', 'SYS_IDENTITY', `I am node [${hostname}] in shard [${myShard}]. I have ${myPeers.length} peers.`);
} else {
    myLogger.log('warn', 'SYS_IDENTITY_UNKNOWN', `Identity not found for ${hostname}. Running in standalone mode.`);
}

// Phase 3: Server Startup

// FalconDB Engine Startup
falcon.db_init(dbPath, (err) => {
    if (err) {
        myLogger.log('error', 'DB_FATAL', `Failed to initiate FalconDB: ${err.message}`);
        process.exit(1);
    }
    myLogger.log('info', 'DB_READY', `FalconDB is ready and listening at ${dbPath}`);
});

const app = express();

// Middlewares
app.use(morganLogger('dev')); // HTTP request logging
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

// Stats Middleware: Tracking every incoming request before routing.
app.use((req, res, next) => {
    const operation = req.path.split('/')[1]; // Extracts the first segment of the path (e.g., /read/data -> read)
    // Only register valid CRUD operations
    if (operation && ['create', 'read', 'update', 'delete'].includes(operation)) {
        statsTracker.increment(operation);
    }
    next();
});

// API Endpoints
app.use('/create', createRoute);
app.use('/read', readRoute);
app.use('/update', updateRoute);
app.use('/delete', deleteRoute);
app.use('/stat', statRoute);

// Catch 404 and forward to error handler
app.use(function (req, res) {
    myLogger.log('warn', 'NET_404', `Endpoint not found: ${req.method} ${req.originalUrl}`);
    res.status(404).json({ error: "Endpoint not found." });
});

// Global error handler
app.use(function (err, req, res, next) {
    myLogger.log('error', 'SYS_500', `Internal Server Error: ${err.message}`);
    res.status(err.status || 500).json({
        error: err.message || "Internal Server Error"
    });
});

module.exports = app;
