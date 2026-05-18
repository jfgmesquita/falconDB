#!/usr/bin/env node

const axios = require("axios");

const key = process.argv[2];
const port = process.argv[3] || 4000;

async function testRead() {
    if (!key) {
        console.error("Usage: node test/axios/t-read.js <key> [port]");
        return;
    }

    try {
        const response = await axios.get(`http://127.0.0.1:${port}/db/r?key=${key}`);

        console.log('Status:', response.status);
        console.log('Data received:', JSON.stringify(response.data, null, 2));

    } catch (error) {
        console.error('Error details:', error.response ? error.response.data : error.message);
    }
}

testRead();