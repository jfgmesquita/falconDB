const path = require('path');
const express = require('express');
const router = express.Router();

const falcon = require('../lib/db-fs');

// PUT /update
router.put('/', function (req, res) {
    const fileName = req.body.file;
    const content = req.body.content;

    if (!fileName) {
        return res.status(400).json({ error: "Missing 'file' in request body." });
    }

    if (!content) {
        return res.status(400).json({ error: "Missing 'content' in request body." });
    }

    const cleanName = path.basename(fileName).replace('.json', '');

    falcon.db_update(cleanName, content, function (err) {
        if (err) {
            if (err.code === 'ENOENT') {
                return res.status(404).json({ error: "File to update not found in FalconDB." });
            }
            return res.status(500).json({ error: err.message });
        }
        res.status(200).json({ 
            message: "Updated successfully.",
            file: `${cleanName}.json` 
        });
    });
});

module.exports = router;