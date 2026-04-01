#!/usr/bin/env node

const axios = require("axios");

const fileName = process.argv[2];
const value = process.argv[3];

async function testUpdate() {
    if (!fileName || !value) {
        console.error("Usage: node test/axios/t-update.js <filename> <key_value>");
        return;
    }

    try {
        const response = await axios.put(`http://localhost:4000/api/update?file=${fileName}`, {
            file: fileName,
            content: { key: value, updatedAt: new Date().toISOString() }
        });

        console.log('Status:', response.status);
        console.log('Response:', response.data);

    } catch (error) {
        console.error('Error:', error.response ? error.response.data : error.message);
    }
}

testUpdate();