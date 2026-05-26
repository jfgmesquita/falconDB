// External Modules
const os = require('os');
const path = require('path');
const express = require('express');
const morganLogger = require('morgan');
const winston = require('winston');

// Internal Modules
const falcon = require('./lib/db-fs');
const statsTracker = require('./lib/stats-tracker');
const raftController = require('./lib/raft-controller');
const myLogger = require('../lib/my-logger');
const configLoader = require('../lib/config-loader');

// Routes
const createRoute = require('./routes/create');
const readRoute = require('./routes/read');
const updateRoute = require('./routes/update');
const deleteRoute = require('./routes/delete');
const statRoute = require('./routes/stat');
const raftRouter = require('./routes/raft');
const twopcRoute = require('./routes/twopc');

// Phase 1: Network Awareness (Node Identity)

// Inside Podman, the OS hostname is set to the container name automatically
const hostname = os.hostname();
const systemConfig = configLoader.load('configure.json'); // Load the network topology

// Initialize node state variables
let myIdentity = null; // The identity object: { id: 0, host: 'dn0-s0:3000' }
let myShard = null;    // The shard string: 'dn0'
let myShardId = null;  // The numeric shard identifier (e.g., 0 for 'dn0')
let myPeers = [];      // The list of peer nodes for Raft leader election

if (systemConfig && systemConfig.dataNodes) {
    for (const shard of systemConfig.dataNodes) {
        // Looks for the string that matches the hostname. When found, the shard is known
        const foundServer = shard.servers.find(s => s.host.startsWith(hostname));

        if (foundServer) {
            myShard = shard.name;
            myShardId = shard.id;
            myIdentity = foundServer;
            myPeers = shard.servers.filter(s => s.id !== foundServer.id); // Exclude itself
            break; // No need to check further shards
        }
    }
}

// Phase 2: Identity-based Configuration
const dbPath = '/app/DBdata';
const tmpPath = '/app/tmp';
const sysLogPath = '/app/log/system.log';
const raftLogPath = '/app/log/raft.log';

myLogger.init(sysLogPath, raftLogPath, 'debug', winston); // Dual Logging Setup

if (myIdentity) {
    myLogger.log('info', 'iDN_SYS_IDENTITY', `I am node [${hostname}] in shard [${myShard}]. I have ${myPeers.length} peers.`);
} else {
    myLogger.log('warn', 'wDN_SYS_IDENTITY_UNKNOWN', `Identity not found for ${hostname}. Running in standalone mode.`);
}

// Phase 3: Server Startup

// FalconDB Engine Startup
falcon.db_init(dbPath, tmpPath, (err) => {
    if (err) {
        myLogger.log('error', 'eDN_DB_FATAL', `Failed to initiate FalconDB: ${err.message}`);
        process.exit(1);
    }
    myLogger.log('info', 'iDN_DB_READY', `FalconDB is ready and listening at ${dbPath}`);
    raftController.init(myIdentity, myPeers); // Only after the database is ready
});

const app = express();

// Middlewares
app.use(morganLogger('dev')); // HTTP request logging
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

// Stats Middleware: Tracking every incoming request before routing.
app.use((req, res, next) => {
    const requestPath = req.path; // e.g., /db/c
    
    let operation = null;
    if (requestPath.startsWith('/db/c')) operation = 'create';
    else if (requestPath.startsWith('/db/r')) operation = 'read';
    else if (requestPath.startsWith('/db/u')) operation = 'update';
    else if (requestPath.startsWith('/db/d')) operation = 'delete';

    // Only register valid CRUD operations
    if (operation) {
        statsTracker.increment(operation);
    }
    next();
});

// Share the Shard ID with all routes
app.locals.dnId = myShardId !== null ? myShardId : -1;

// API Endpoints
app.use('/db/c', createRoute);
app.use('/db/r', readRoute);
app.use('/db/u', updateRoute);
app.use('/db/d', deleteRoute);
app.use('/stat', statRoute);
app.use('/raft', raftRouter);
app.use('/2pc', twopcRoute);

// Catch 404 and forward to error handler
app.use(function (req, res) {
    myLogger.log('warn', 'wDN_NET_404', `Endpoint not found: ${req.method} ${req.originalUrl}`);
    res.status(404).json({ error: "Endpoint not found." });
});

// Global error handler
app.use(function (err, req, res, next) {
    myLogger.log('error', 'eDN_SYS_500', `Internal Server Error: ${err.message}`);
    res.status(err.status || 500).json({
        error: err.message || "Internal Server Error"
    });
});

module.exports = app;
