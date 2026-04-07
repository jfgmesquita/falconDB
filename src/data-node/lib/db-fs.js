const path = require('path');
const fs = require('fs').promises;

let db_directory = path.join(__dirname, '../falcondb');

function make_filepath(basename) {
    return path.join(db_directory, basename + '.json');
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

async function db_create(basename, obj, cb) {
    try {
        const filepath = make_filepath(basename);
        const json_string = JSON.stringify(obj);
        await fs.writeFile(filepath, json_string, { encoding: 'utf8', flag: 'wx' });
        cb(null);

    } catch (err) {
        cb(build_error(err, 'Error'));
    }
}

async function db_read(basename, cb) {
    try {
        const filepath = make_filepath(basename);
        const json_string = await fs.readFile(filepath, 'utf8');
        const obj = JSON.parse(json_string);
        cb(null, obj);

    } catch (err) {
        cb(build_error(err, 'Error'), null);
    }
}

async function db_update(basename, obj, cb) {
    try {
        const filepath = make_filepath(basename);
        await fs.access(filepath);
        const json_string = JSON.stringify(obj);
        await fs.writeFile(filepath, json_string, 'utf8');
        cb(null);

    } catch (err) {
        cb(build_error(err, 'Error'));
    }
}

async function db_delete(basename, cb) {
    try {
        const filepath = make_filepath(basename);
        await fs.unlink(filepath);
        cb(null);

    } catch (err) {
        cb(build_error(err, 'Error'));
    }
}

async function db_exists(basename, cb) {
    try {
        const filepath = make_filepath(basename);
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
