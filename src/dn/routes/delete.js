const path = require('path');
const express = require('express');
const router = express.Router();

const falcon = require('../lib/db-fs');

// DELETE /delete?file=name
router.delete('/', function (req, res) {
    const fileName = req.query.file;

    if (!fileName) {
        return res.status(400).json({ error: "Missing 'file' parameter." });
    }

    const cleanName = path.basename(fileName).replace('.json', '');

    falcon.db_delete(cleanName, function (err) {
        if (err) {
            if (err.code === 'ENOENT') {
                return res.status(404).json({ error: "File to delete not found in FalconDB." });
            }
            return res.status(500).json({ error: err.message });
        }
        res.status(200).json({ 
            message: "Deleted successfully.",
            file: `${cleanName}.json`
        });
    });
});

module.exports = router;