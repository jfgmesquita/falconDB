const crypto = require('crypto');

/**
 * Handles strings, numbers, and flat JSON objects as keys.
 * @param {string|number|object} key - The key to be hashed
 * @returns {string} The resulting MD5 hash
 */
function generateKeyHash(key) {
    let stringKey;
    
    if (typeof key === 'object' && key !== null) {
        // Sorts the keys to ensure {a:1, b:2} produces the same hash as {b:2, a:1}
        const sortedKey = Object.keys(key).sort().reduce((obj, currentKey) => {
            obj[currentKey] = key[currentKey];
            return obj;
        }, {});
        stringKey = JSON.stringify(sortedKey);
    } else {
        stringKey = String(key);
    }

    return crypto.createHash('md5').update(stringKey).digest('hex');
}

/**
 * Builds a successful HTTP response.
 * @param {number} dnId - The Data Node (Shard) ID
 * @param {string|number} key - The document key
 * @param {any} value - The document content
 * @returns {object} The formatted object
 */
function wrapSuccess(dnId, key, value) {
    const md5Hash = generateKeyHash(key);

    return {
        data: {
            DB_key: md5Hash,
            DN_id: dnId,
            tuple: {
                key: key,
                value: value
            }
        },
        error: 0
    };
}

/**
 * Builds a generic successful HTTP response (used for non-CRUD endpoints like /stat).
 * @param {any} payload - The data to wrap
 * @returns {object} The formatted object
 */
function wrapGenericSuccess(payload) {
    return {
        data: payload,
        error: 0
    };
}

/**
 * Builds an error HTTP response strictly following the required format.
 * @param {string} code - The normalized error code (e.g., 'eDN_MISSING_KEY')
 * @param {string} message - A human-readable description of the error
 * @param {number} errno - Optional numeric error code
 * @returns {object} The formatted error object
 */
function wrapError(code, message, errno = 0) {
    return {
        data: 0,
        error: {
            code: code,
            errno: errno,
            message: message
        }
    };
}

module.exports = {
    generateKeyHash,
    wrapSuccess,
    wrapGenericSuccess,
    wrapError
};