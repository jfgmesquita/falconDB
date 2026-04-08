// External Modules
const path = require('path');
const express = require('express');
const morganLogger = require('morgan');
const winston = require('winston');

// Internal Modules
const falcon = require('./lib/db-fs');
const statsTracker = require('./lib/stats-tracker');
const myLogger = require('../utils/my-logger');

// Routes
const createRoute = require('./routes/create');
const readRoute = require('./routes/read');
const updateRoute = require('./routes/update');
const deleteRoute = require('./routes/delete');
const statRoute = require('./routes/stat');

// Configuration
const port = process.env.PORT || 3000;
const dbPath = path.join(__dirname, '../../data', `node-${port}`);
const logPath = path.join(__dirname, '../../logs', `node-${port}.log`);

// Logging Setup
myLogger.init(logPath, 'debug', winston);
myLogger.log('info', 'SYS_INIT', `Data Node initialization started on port ${port}`);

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
    statsTracker.increment(operation);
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
