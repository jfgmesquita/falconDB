#!/usr/bin/env node

const axios = require("axios");

const port = process.argv[2] || 3001;

async function getStats() {
    try {
        const response = await axios.get(`http://127.0.0.1:${port}/stat`);
        
        console.log(`\nStats for Data Node (Port ${port}):`);
        console.log(JSON.stringify(response.data, null, 2));

    } catch (error) {
        console.error(`Error connecting to Data Node on port ${port}:`, error.message);
    }
}

getStats();