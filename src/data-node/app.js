const path = require('path');
const logger = require('morgan');
const express = require('express');

const falcon = require('./lib/db-fs');
const statsTracker = require('./lib/stats-tracker');

const createRoute = require('./routes/create');
const readRoute = require('./routes/read');
const updateRoute = require('./routes/update');
const deleteRoute = require('./routes/delete');
const statRoute = require('./routes/stat');

const port = process.env.PORT || 3000;
const dbPath = path.join(__dirname, '../../data', `node-${port}`);

falcon.db_init(dbPath, (err) => {
    if (err) {
        console.error("FATAL ERROR: FalconDB was not initiated:", err.message);
        process.exit(1);
    }
    console.log("FalconDB is ready at", dbPath);
});

const app = express();

app.use(logger('dev')); // Middleware for logging requests
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, 'public')));

app.use((req, res, next) => {
    const operation = req.path.split('/')[1]; // Extracts the first segment of the path (e.g., /read/data -> read)
    statsTracker.increment(operation);
    next();
});

// Endpoints
app.use('/create', createRoute);
app.use('/read', readRoute);
app.use('/update', updateRoute);
app.use('/delete', deleteRoute);
app.use('/stat', statRoute);

// Error Handling
app.use(function (req, res) {
    res.status(404).json({ error: "Endpoint not found." });
});

app.use(function (err, req, res, next) {
    res.status(err.status || 500).json({
        error: err.message || "Internal Server Error"
    });
});

module.exports = app;
