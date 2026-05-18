/**
 * Utility to load and parse system configuration files.
 */
const fs = require('fs');
const path = require('path');
const myLogger = require('./my-logger');

const CONFIG_DIR = path.join(__dirname, '../../etc');

const configLoader = {
    /**
     * Loads a JSON configuration file synchronously.
     * @param {string} filename - The name of the JSON file (e.g., 'configure.json')
     * @returns {object|null} The parsed JSON object, or null if it fails.
     */
    load: (filename) => {
        const filePath = path.join(CONFIG_DIR, filename);
        try {
            const rawData = fs.readFileSync(filePath, 'utf8');
            const parsedData = JSON.parse(rawData);
            myLogger.log('debug', 'dDN_CONF_LOAD_OK', `Successfully loaded configuration: ${filename}`);
            return parsedData;
        } catch (error) {
            myLogger.log('error', 'eDN_CONF_LOAD_FAIL', `Failed to load config file ${filename}: ${error.message}`);
            return null;
        }
    },

    /**
     * Extracts the complete list of Data Node servers across all shards.
     * Useful for the Reverse Proxy routing initialization.
     * @param {object} configObj - The parsed JSON configuration object.
     * @returns {Array<object>} An array of objects representing all server nodes.
     */
    getAllDataNodes: (configObj) => {
        if (!configObj || !configObj.dataNodes) return [];
        
        const allServers = [];
        for (const shard of configObj.dataNodes) {
            for (const server of shard.servers) {
                allServers.push({
                    shardName: shard.name,
                    serverId: server.id,
                    host: server.host
                });
            }
        }
        return allServers;
    }
};

module.exports = configLoader;