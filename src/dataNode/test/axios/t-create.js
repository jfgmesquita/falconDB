#!/usr/bin/env node

const fs = require("fs");
const axios = require("axios");

const filePath = process.argv[2];
const port = process.argv[3] || 3001; // Allows testing different nodes

async function testCreate() {
    if (!filePath) {
        console.error("Usage: node test/axios/t-create.js <path_to_json_file> [port]");
        return;
    }

    try {
        const fileContent = fs.readFileSync(filePath, 'utf8');
        const payload = JSON.parse(fileContent);
    
        const response = await axios.post(`http://127.0.0.1:${port}/db/c`, payload);
    
        console.log('Status:', response.status);
        console.log('Response:', JSON.stringify(response.data, null, 2));

    } catch (error) {
        if (error.code === 'ENOENT') {
            console.error('Error: The provided file was not found.');
        } else {
            console.error('Error details:', error.response ? error.response.data : error.message);
        }
    }
}

testCreate();