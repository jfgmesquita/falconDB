#!/usr/bin/env node

const axios = require("axios");

const port = process.argv[2] || 4000;

async function getProxyStats() {
    try {
        const response = await axios.get(`http://127.0.0.1:${port}/stat`);
        
        console.log('\nReverse Proxy Load Balance Statistics:');
        console.log(JSON.stringify(response.data, null, 2));

    } catch (error) {
        console.error('Error connecting to Reverse Proxy:', error.message);
    }
}

getProxyStats();