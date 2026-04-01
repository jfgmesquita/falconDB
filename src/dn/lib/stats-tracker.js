const stats = {
    startTime: new Date(),
    requests: {
        create: 0,
        read: 0,
        update: 0,
        delete: 0
    }
};

/**
 * Converts milliseconds into a readable string: Xd Xh Xm Xs
 */
function formatUptime(ms) {
    let seconds = Math.floor(ms / 1000);
    let minutes = Math.floor(seconds / 60);
    let hours = Math.floor(minutes / 60);
    let days = Math.floor(hours / 24);

    seconds %= 60;
    minutes %= 60;
    hours %= 24;

    return `${days}d ${hours}h ${minutes}m ${seconds}s`;
}

/**
 * Increments the counter for a specific CRUD operation.
 */
function increment(operation) {
    if (stats.requests.hasOwnProperty(operation)) {
        stats.requests[operation]++;
    }
}

/**
 * Returns formatted stats object.
 */
function getStats() {
    const durationMs = new Date() - stats.startTime;
    return {
        server_uptime: formatUptime(durationMs),
        start_time: stats.startTime.toLocaleString('pt-PT'),
        request_counts: stats.requests
    };
}

module.exports = {
    increment,
    getStats
};