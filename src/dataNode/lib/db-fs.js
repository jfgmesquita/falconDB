const path = require('path');
const fs = require('fs').promises

const utils = require('../../lib/utils');

let db_directory = null;
let tmp_directory = null;

/**
 * Transforms a generic key into the absolute path of the MD5.json file
 */
function make_filepath(key) {
    const md5Hash = utils.generateKeyHash(key);
    return path.join(db_directory, md5Hash + '.json'); // Return the full absolute path
}

/**
 * Transforms a generic key into the absolute path of the MD5.json file in tmp
 */
function make_tmp_filepath(key) {
    const md5Hash = utils.generateKeyHash(key);
    return path.join(tmp_directory, md5Hash + '.json');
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

/**
 * Initializes the database and temporary directories
 */
async function db_init(directory_name, tmp_dir_name, cb) {
    try {
        await fs.mkdir(directory_name, { recursive: true });
        db_directory = directory_name;
        await fs.mkdir(tmp_dir_name, { recursive: true });
        tmp_directory = tmp_dir_name;
        cb(null);

    } catch (err) {
        cb(build_error(err, 'Fatal'));
    }
}

// CRUD OPERATIONS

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

// TWO-PHASE COMMIT (2PC) OPERATIONS

// PREPARE PHASE

async function db_prepare_create(key, value, cb) {
    try {
        const filepath = make_tmp_filepath(key);
        const wrapper = { key: key, value: value };
        const json_string = JSON.stringify(wrapper);
        await fs.writeFile(filepath, json_string, { encoding: 'utf8', flag: 'w' });
        cb(null);
    } catch (err) {
        cb(build_error(err, 'Error'));
    }
}

async function db_prepare_update(key, newValue, cb) {
    try {
        const filepath = make_filepath(key);
        const tmpPath = make_tmp_filepath(key);

        const json_string = await fs.readFile(filepath, 'utf8');
        const existingWrapper = JSON.parse(json_string);
        let existingValue = existingWrapper.value;

        if (isPlainObject(existingValue) && isPlainObject(newValue)) {
            for (const prop in newValue) {
                const val = newValue[prop];
                if (val === '--delete--' || val === '\\-\\delete\\-\\-') {
                    delete existingValue[prop];
                } else {
                    existingValue[prop] = val;
                }
            }
        } else {
            existingWrapper.value = newValue;
        }

        const updated_json_string = JSON.stringify(existingWrapper);
        await fs.writeFile(tmpPath, updated_json_string, { encoding: 'utf8', flag: 'w' });
        cb(null);
    } catch (err) {
        cb(build_error(err, 'Error'));
    }
}

async function db_prepare_delete(key, cb) {
    try {
        const tmpPath = make_tmp_filepath(key);
        const wrapper = { action: 'delete' };
        await fs.writeFile(tmpPath, JSON.stringify(wrapper), { encoding: 'utf8', flag: 'w' });
        cb(null);
    } catch (err) {
        cb(build_error(err, 'Error'));
    }
}

// COMMIT PHASE

async function db_commit_write(key, cb) {
    // Shared logic for both CREATE and UPDATE: Move file from tmp to DBdata
    try {
        const tmpPath = make_tmp_filepath(key);
        const finalPath = make_filepath(key);
        
        await fs.copyFile(tmpPath, finalPath);
        await fs.unlink(tmpPath);
        cb(null);
    } catch (err) {
        cb(build_error(err, 'Error'));
    }
}

async function db_commit_delete(key, cb) {
    try {
        const finalPath = make_filepath(key);
        const tmpPath = make_tmp_filepath(key);

        await fs.unlink(finalPath);
        await fs.unlink(tmpPath).catch(() => {}); // Ignore error if tmp is already gone
        cb(null);
    } catch (err) {
        cb(build_error(err, 'Error'));
    }
}

// ABORT PHASE

async function db_abort_transaction(key, cb) {
    // Shared abort logic: Simply delete the temporary file/marker
    try {
        const tmpPath = make_tmp_filepath(key);
        await fs.unlink(tmpPath);
        cb(null);
    } catch (err) {
        if (err.code === 'ENOENT') return cb(null);
        cb(build_error(err, 'Error'));
    }
}

module.exports = {
    db_init,
    db_create,
    db_read,
    db_update,
    db_delete,
    db_exists,
    db_prepare_create, 
    db_prepare_update, 
    db_prepare_delete,
    db_commit_write, 
    db_commit_delete, 
    db_abort_transaction
};
