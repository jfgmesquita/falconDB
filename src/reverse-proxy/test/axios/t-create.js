#!/usr/bin/env node

const fs = require("fs");
const axios = require("axios");

const filePath = process.argv[2];

async function create() {
    if (!filePath) {
        console.error("Usage: node test/axios/t-create.js <path_to_json_file>");
        return;
    }

    try {
        const fileContent = fs.readFileSync(filePath, 'utf8');
        const jsonData = JSON.parse(fileContent);
    
        const response = await axios.post(`http://localhost:4000/api/create?file=${filePath}`, {
            file: filePath,
            content: jsonData
        });
    
        console.log('Status:', response.status);
        console.log('Response:', response.data);

    } catch (error) {
        if (error.code === 'ENOENT') {
            console.error('Error: The provided file was not found.');
        } else {
            console.error('Error details:', error.response ? error.response.data : error.message);
        }
    }
}

create();