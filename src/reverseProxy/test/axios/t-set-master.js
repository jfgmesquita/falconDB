#!/usr/bin/env node

const axios = require("axios");

const shard = process.argv[2];
const host = process.argv[3];
const port = process.argv[4] || 4000;

async function testSetMaster() {
    if (!shard || !host) {
        console.error("Usage: node test/axios/t-set-master.js <shard_id> <master_host_ip:port> [proxy_port]");
        console.error("Example: node test/axios/t-set-master.js dn0 127.0.0.1:3002");
        return;
    }

    try {
        const response = await axios.get(`http://127.0.0.1:${port}/set_master?shard=${shard}&host=${host}`);
        
        console.log('Status:', response.status);
        console.log('Response:', JSON.stringify(response.data, null, 2));

    } catch (error) {
        console.error('Error:', error.response ? error.response.data : error.message);
    }
}

testSetMaster();