#!/usr/bin/env node

const axios = require("axios");

async function getProxyStats() {
    try {
        const response = await axios.get('http://localhost:4000/stat');
        
        console.log('\nReverse Proxy Load Balance Statistics:');
        console.log(JSON.stringify(response.data, null, 2));

    } catch (error) {
        console.error('Error connecting to Reverse Proxy:', error.message);
    }
}

getProxyStats();