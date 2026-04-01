const path = require('path');
const express = require('express');
const router = express.Router();

const falcon = require('../lib/db-fs');

// GET /read?file=name
router.get('/', function (req, res) {
    const fileName = req.query.file;

    if (!fileName) {
        return res.status(400).json({ error: "Missing 'file' parameter in query string." });
    }

    const cleanName = path.basename(fileName).replace('.json', '');

    falcon.db_read(cleanName, function (err, data) {
        if (err) {
            if (err.code === 'ENOENT') {
                return res.status(404).json({ error: "File not found in FalconDB." });
            }
            return res.status(500).json({ error: err.message });
        }
        res.status(200).json(data);
    });
});

module.exports = router;