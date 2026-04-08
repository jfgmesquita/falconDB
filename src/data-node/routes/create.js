const path = require('path');
const express = require('express');

const router = express.Router();

const falcon = require('../lib/db-fs');
const myLogger = require('../../utils/my-logger');

// POST /create
router.post('/', function (req, res) {
    const fileName = req.body.file;
    const content = req.body.content;

    if (!fileName) {
        return res.status(400).json({ error: "Missing 'file' in request body." });
    }

    if (!content) {
        return res.status(400).json({ error: "Missing 'content' in request body." });
    }

    const cleanName = path.basename(fileName).replace('.json', '');

    falcon.db_create(cleanName, content, function (err) {
        if (err) {
            if (err.code === 'EEXIST') {
                myLogger.log('warn', 'DB_CREATE_CONFLICT', `File already exists: ${cleanName}`);
                return res.status(409).json({ error: "File already exists in FalconDB." });
            }
            myLogger.log('error', 'DB_CREATE_FAIL', `Error creating ${cleanName}: ${err.message}`);
            return res.status(500).json({
                error: "Internal Server Error",
                details: err.message
            });
        }
        myLogger.log('info', 'DB_CREATE_OK', `Resource ${cleanName}.json created`);
        res.status(201).json({
            message: "Created successfully.",
            file: `${cleanName}.json`
        });
    })
});

module.exports = router;