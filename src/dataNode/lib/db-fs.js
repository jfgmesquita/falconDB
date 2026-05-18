const path = require('path');
const fs = require('fs').promises
const crypto = require('crypto');

let db_directory = null;

/**
 * Transforms a generic key into the absolute path of the MD5.json file
 */
function make_filepath(key) {
    // Convert the key to a string (in case it is a number) to prevent crypto errors
    const stringKey = String(key);
    // Generate the MD5 hash
    const md5Hash = crypto.createHash('md5').update(stringKey).digest('hex');
    // Return the full absolute path
    return path.join(db_directory, md5Hash + '.json');
}

/**
 * Checks if a value is strictly a JSON object (and not an array or null)
 */
function isPlainObject(val) {
    return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function build_error(nodeError, name = 'Error') {
    return {
        name: name,                                     // 'Error', 'Warn' or 'Fatal'
        message: nodeError.message || 'Unknown error',  // human-readable description
        code: nodeError.code || 'INTERNAL_ERROR',       // string code (e.g. "ENOENT")
        errno: nodeError.errno || 0,                    // numeric code (platform dependent)
        path: nodeError.path || '',                     // file path involved
        syscall: nodeError.syscall || ''                // syscall name (e.g. "open", "stat")
    };
}

async function db_init(directory_name, cb) {
    try {
        await fs.mkdir(directory_name, { recursive: true });
        db_directory = directory_name;
        cb(null);

    } catch (err) {
        cb(build_error(err, 'Fatal'));
    }
}

async function db_create(key, value, cb) {
    try {
        const filepath = make_filepath(key);
        
        const wrapper = {
            key: key,
            value: value
        };

        const json_string = JSON.stringify(wrapper);
        // The 'wx' flag ensures it fails if the file (hash) already exists
        await fs.writeFile(filepath, json_string, { encoding: 'utf8', flag: 'wx' });
        cb(null);

    } catch (err) {
        cb(build_error(err, 'Error'));
    }
}

async function db_read(key, cb) {
    try {
        const filepath = make_filepath(key);
        const json_string = await fs.readFile(filepath, 'utf8');
        const wrapper = JSON.parse(json_string);        
        cb(null, wrapper);

    } catch (err) {
        cb(build_error(err, 'Error'), null);
    }
}

// Update logic and property deletion (--delete--)
async function db_update(key, newValue, cb) {
    try {
        const filepath = make_filepath(key);
        
        // Read the current file
        const json_string = await fs.readFile(filepath, 'utf8');
        const existingWrapper = JSON.parse(json_string);
        
        // Extract the current value stored on disk
        let existingValue = existingWrapper.value;

        if (isPlainObject(existingValue) && isPlainObject(newValue)) {
            // If both are objects, merge by iterating over the newValue properties
            for (const prop in newValue) {
                const val = newValue[prop];
                
                if (val === '--delete--' || val === '\\-\\-delete\\-\\-') {
                    delete existingValue[prop];
                } else {
                    existingValue[prop] = val;
                }
            }
        } else {
            // If either is not an object (e.g., was string, now number), overwrite completely
            existingWrapper.value = newValue;
        }

        // Save the updated wrapper back to the disk
        const updated_json_string = JSON.stringify(existingWrapper);
        await fs.writeFile(filepath, updated_json_string, 'utf8');
        cb(null);

    } catch (err) {
        cb(build_error(err, 'Error'));
    }
}

async function db_delete(key, cb) {
    try {
        const filepath = make_filepath(key);
        await fs.unlink(filepath);
        cb(null);

    } catch (err) {
        cb(build_error(err, 'Error'));
    }
}

async function db_exists(key, cb) {
    try {
        const filepath = make_filepath(key);
        await fs.access(filepath);
        cb(null, true);

    } catch (err) {
        if (err.code === 'ENOENT') {
            cb(null, false);
        } else {
            cb(build_error(err, 'Error'), null);
        }
    }
}

module.exports = {
    db_init,
    db_create,
    db_read,
    db_update,
    db_delete,
    db_exists
};
