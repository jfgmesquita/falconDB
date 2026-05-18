#!/usr/bin/env node

const axios = require("axios");

const key = process.argv[2];
const value = process.argv[3];
const port = process.argv[4] || 4000;

async function testUpdate() {
    if (!key || !value) {
        console.error("Usage: node test/axios/t-update.js <key> <value> [port]");
        return;
    }

    try {
        const response = await axios.put(`http://127.0.0.1:${port}/db/u`, {
            key: key,
            value: { updated_data: value, updatedAt: new Date().toISOString() }
        });

        console.log('Status:', response.status);
        console.log('Response:', JSON.stringify(response.data, null, 2));

    } catch (error) {
        console.error('Error:', error.response ? error.response.data : error.message);
    }
}

testUpdate();