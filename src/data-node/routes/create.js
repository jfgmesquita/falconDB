const path = require('path');
const express = require('express');
const router = express.Router();

const falcon = require('../lib/db-fs');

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
                return res.status(409).json({ error: "File already exists in FalconDB." });
            }
            return res.status(500).json({
                error: "Internal Server Error",
                details: err.message
            });
        }
        res.status(201).json({
            message: "Created successfully.",
            file: `${cleanName}.json`
        });
    })
});

module.exports = router;