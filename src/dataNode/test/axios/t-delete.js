#!/usr/bin/env node

const axios = require("axios");

const fileName = process.argv[2];

async function testDelete() {
    if (!fileName) {
        console.error("Usage: node test/t-delete.js <filename>");
        return;
    }

    try {
        const response = await axios.delete(`http://localhost:3000/delete?file=${fileName}`);
        
        console.log('Status:', response.status);
        console.log('Response:', response.data);

    } catch (error) {
        console.error('Error:', error.response ? error.response.data : error.message);
    }
}

testDelete();