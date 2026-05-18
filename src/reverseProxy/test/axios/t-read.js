#!/usr/bin/env node

const axios = require("axios");

const fileName = process.argv[2];

async function testRead() {
    if (!fileName) {
        console.error("Usage: node test/axios/t-read.js <filename>");
        return;
    }

    try {
        const response = await axios.get(`http://localhost:4000/api/read?file=${fileName}`);

        console.log('Status:', response.status);
        console.log('Data received:', response.data);

    } catch (error) {
        console.error('Error details:', error.response ? error.response.data : error.message);
    }
}

testRead();