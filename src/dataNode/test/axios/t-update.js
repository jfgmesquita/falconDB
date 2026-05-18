#!/usr/bin/env node

const axios = require("axios");

const key = process.argv[2];
const port = process.argv[3] || 3001;

async function testUpdate() {
    if (!key) {
        console.error("Usage: node test/axios/t-update.js <key> [port]");
        return;
    }

    // Creating a mock update value representing a structural change
    const updatePayload = {
        key: key,
        value: {
            updatedAt: new Date().toISOString(),
            status: "modified"
        }
    };

    try {
        const response = await axios.put(`http://127.0.0.1:${port}/db/u`, updatePayload);

        console.log('Status:', response.status);
        console.log('Response:', JSON.stringify(response.data, null, 2));

    } catch (error) {
        console.error('Error:', error.response ? error.response.data : error.message);
    }
}

testUpdate();