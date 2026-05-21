/**
 * Normalized logging interface. Wraps Winston to provide a consistent logs across all services.
 */
let sysLoggerInstance = null;
let raftLoggerInstance = null;

// Define custom logging levels
const customLevels = {
    levels: {
        error: 0,
        warn: 1,
        info: 2,
        debug: 3,
        trace: 4
    },
    colors: {
        error: 'red',
        warn: 'yellow',
        info: 'green',
        debug: 'blue',
        trace: 'magenta'
    }
};

const myLogger = {
    /**
     * Initializes the logging engines.
     * @param {string} sysFileName - Path for general system logs
     * @param {string|null} raftFileName - Path for Raft consensus logs (null for Reverse Proxy)
     * @param {string} initialDbgLevel - Default log level
     * @param {object} theLoggerToUse - Winston instance
     */
    init: (sysFileName, raftFileName, initialDbgLevel, theLoggerToUse) => {
        theLoggerToUse.addColors(customLevels.colors);

        // Shared console output for real-time debugging
        const consoleTransport = new theLoggerToUse.transports.Console({
            format: theLoggerToUse.format.combine(
                theLoggerToUse.format.colorize({ all: true }),
                theLoggerToUse.format.printf(({ timestamp, level, message, errorCode }) => {
                    return `${timestamp} [${level}] [Code: ${errorCode || 'N/A'}]: ${message}`;
                })
            )
        });

        const jsonFormatter = theLoggerToUse.format.combine(
            theLoggerToUse.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
            theLoggerToUse.format.json()
        );

        // System Logger Initialization
        if (sysFileName) {
            sysLoggerInstance = theLoggerToUse.createLogger({
                levels: customLevels.levels,
                level: initialDbgLevel || 'info',
                format: jsonFormatter,
                transports: [
                    consoleTransport,
                    new theLoggerToUse.transports.File({ filename: sysFileName, maxsize: 5242880, maxFiles: 5 })
                ]
            });
        }

        // Raft Logger Initialization (trace mode)
        if (raftFileName) {
            raftLoggerInstance = theLoggerToUse.createLogger({
                levels: customLevels.levels,
                level: 'trace', 
                format: jsonFormatter,
                transports: [
                    consoleTransport,
                    new theLoggerToUse.transports.File({ filename: raftFileName, maxsize: 5242880, maxFiles: 5 })
                ]
            });
        }
    },

    /**
     * Changes the system logging level at runtime.
     * @param {string} newLogLevel - Target level
     */
    change_log_level: (newLogLevel) => {
        if (sysLoggerInstance && customLevels.levels[newLogLevel] !== undefined) {
            sysLoggerInstance.level = newLogLevel;
        }
    },

    /**
     * Logs standard system events (CRUD, Express errors, Initialization).
     * @param {string} logLevel - error, warn, info, debug, trace
     * @param {string|number} errorCode - Unique identifier
     * @param {string} message - Descriptive message
     */
    log: (logLevel, errorCode, message) => {
        if (sysLoggerInstance) {
            sysLoggerInstance.log({ level: logLevel, errorCode: errorCode, message: message });
        }
    },

    /**
     * Logs Raft consensus algorithm events exclusively.
     * @param {string} logLevel - error, warn, info, debug, trace
     * @param {string|number} errorCode - Unique identifier
     * @param {string} message - Descriptive message
     */
    raft: (logLevel, errorCode, message) => {
        if (raftLoggerInstance) {
            raftLoggerInstance.log({ level: logLevel, errorCode: errorCode, message: message });
        }
    }
};

module.exports = myLogger;