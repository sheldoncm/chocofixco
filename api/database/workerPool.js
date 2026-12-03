const mysql = require('mysql2/promise');

function createWorkerPool(environment = process.env) {
    if (
        environment.WORKER_DB_NAME !== 'chocofixco_commercial' ||
        environment.WORKER_DB_USER !== 'chocofixco_worker'
    ) {
        throw new Error('Dedicated commercial worker identity required');
    }

    if (!environment.WORKER_DB_PASSWORD) {
        throw new Error('Worker database credentials required');
    }

    const port = Number(environment.WORKER_DB_PORT || 3307);

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error('Invalid worker database port');
    }

    return mysql.createPool({
        host: environment.WORKER_DB_HOST || '127.0.0.1',
        port,
        user: environment.WORKER_DB_USER,
        password: environment.WORKER_DB_PASSWORD,
        database: environment.WORKER_DB_NAME,
        connectionLimit: 3,
        queueLimit: 10,
        waitForConnections: true,
        connectTimeout: 10000,
        multipleStatements: false,
        timezone: 'Z'
    });
}

module.exports = {
    createWorkerPool
};
