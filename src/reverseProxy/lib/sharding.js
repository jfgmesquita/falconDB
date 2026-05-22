const utils = require('../../lib/utils');
const myLogger = require('../../lib/my-logger');

/**
 * Determines the target Data Node for a given key using MD5 hashing and Modulo (%)
 */
function getTargetNodeIndex(key, totalNodes) {
    if (!key || totalNodes <= 0) {
        myLogger.log('error', 'eRP_SHARD_PARAM_ERR', 'Invalid parameters provided to sharding engine');
        throw new Error("Invalid parameters for sharding algorithm.");
    }

    // Generate MD5 hash of the key
    const md5Hash = utils.generateKeyHash(key);
    
    // Extract the first 16 hexadecimal characters (8 bytes)
    const first8BytesHex = '0x' + md5Hash.substring(0, 16);
    
    // Convert the hexadecimal string to a BigInt
    const hashAsBigInt = BigInt(first8BytesHex);
    
    // Calculate the modulo based on the number of available servers
    const targetIndex = Number(hashAsBigInt % BigInt(totalNodes));
    
    // Log technical details for auditing
    myLogger.log('debug', 'dRP_SHARD_CALC', `Key: [${key}] -> HashPrefix: [${first8BytesHex}] -> Index: [${targetIndex}]`);

    return targetIndex;
}

module.exports = {
    getTargetNodeIndex
};