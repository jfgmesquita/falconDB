#!/usr/bin/env node

const axios = require("axios");

const key = process.argv[2];
const port = process.argv[3] || 4000;

async function testDelete() {
    if (!key) {
        console.error("Usage: node test/axios/t-delete.js <key> [port]");
        return;
    }

    try {
        const response = await axios.delete(`http://127.0.0.1:${port}/db/d?key=${key}`);
        
        console.log('Status:', response.status);
        console.log('Response:', JSON.stringify(response.data, null, 2));

    } catch (error) {
        console.error('Error:', error.response ? error.response.data : error.message);
    }
}

testDelete();