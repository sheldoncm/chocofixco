const mysql = require('mysql2/promise');

function createCommercialPool(environment = process.env) {
    if (environment.DB_NAME !== 'chocofixco_commercial') {
        throw new Error('Commercial database target required');
    }

    if (environment.DB_USER !== 'chocofixco_app') {
        throw new Error('Commercial runtime account required');
    }

    if (!environment.DB_PASSWORD) {
        throw new Error('Database credentials required');
    }

    const port = Number(environment.DB_PORT || 3307);

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error('Invalid database port');
    }

    return mysql.createPool({
        host: environment.DB_HOST || '127.0.0.1',
        port,
        user: environment.DB_USER,
        password: environment.DB_PASSWORD,
        database: environment.DB_NAME,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 50,
        connectTimeout: 10000,
        enableKeepAlive: true,
        multipleStatements: false,
        timezone: 'Z'
    });
}

module.exports = {
    createCommercialPool
};
