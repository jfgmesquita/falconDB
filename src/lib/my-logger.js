/**
 * Normalized logging interface. Wraps Winston to provide a consistent API across all services.
 */
let loggerInstance = null;

// Define custom logging levels to strictly comply with the project's 'trace' requirement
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
     * Initializes the logging engine.
     * @param {string} fileName - Destination log file path.
     * @param {string} initialDbgLevel - Log level (error, warn, info, debug, trace).
     * @param {object} theLoggerToUse - The logging engine (Winston).
     * @param {object} options - Custom configuration overrides.
     */
    init: (fileName, initialDbgLevel, theLoggerToUse, options = {}) => {
        // Register custom colors with Winston
        theLoggerToUse.addColors(customLevels.colors);

        loggerInstance = theLoggerToUse.createLogger({
            levels: customLevels.levels,
            level: initialDbgLevel || 'info',
            format: theLoggerToUse.format.combine(
                theLoggerToUse.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
                theLoggerToUse.format.errors({ stack: true }),
                theLoggerToUse.format.json()
            ),
            transports: [
                // Console for development real-time feedback (Human-readable and colorized)
                new theLoggerToUse.transports.Console({
                    format: theLoggerToUse.format.combine(
                        theLoggerToUse.format.colorize({ all: true }),
                        theLoggerToUse.format.printf(({ timestamp, level, message, errorCode }) => {
                            return `${timestamp} [${level}] [Code: ${errorCode || 'N/A'}]: ${message}`;
                        })
                    )
                }),
                // File for persistent storage with log rotation
                new theLoggerToUse.transports.File({
                    filename: fileName,
                    maxsize: 5242880, // 5MB - Prevents disk filling
                    maxFiles: 5,      // Keeps the last 5 log files (Log Rotation)
                    tailable: true
                })
            ],
            ...options
        });
    },

    /**
     * Changes the logging level at runtime.
     * @param {string} newLogLevel - Target level.
     */
    change_log_level: (newLogLevel) => {
        if (loggerInstance && customLevels.levels[newLogLevel] !== undefined) {
            loggerInstance.level = newLogLevel;
        }
    },

    /**
     * Logs a message with a specific level and system error code.
     * @param {string} logLevel - error, warn, info, debug, trace.
     * @param {string|number} errorCode - Unique identifier for the event/error (e.g., iDN_START).
     * @param {string} message - Descriptive message.
     */
    log: (logLevel, errorCode, message) => {
        if (loggerInstance) {
            loggerInstance.log({
                level: logLevel,
                errorCode: errorCode,
                message: message
            });
        } else {
            // Fallback to console if init hasn't been called yet
            const ts = new Date().toISOString();
            console.log(`[${ts}] [${logLevel.toUpperCase()}] [Code: ${errorCode}] ${message}`);
        }
    }
};

module.exports = myLogger;