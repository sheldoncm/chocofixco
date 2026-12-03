const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const mysql = require('mysql2/promise');

const commercialDatabase = 'chocofixco_commercial';
const migrationDirectory = path.join(__dirname, 'migrations');
const migrationLock = 'chocofixco_commercial_migrations';

async function loadMigrations() {
    const filenames = (await fs.readdir(migrationDirectory))
        .filter(filename => /^\d{3}_[a-z0-9_]+\.sql$/.test(filename))
        .sort();

    if (filenames.length === 0) {
        throw new Error('No database migrations found');
    }

    const migrations = [];

    for (const filename of filenames) {
        const version = Number(filename.split('_')[0]);
        const source = await fs.readFile(
            path.join(migrationDirectory, filename),
            'utf8'
        );

        if (version !== migrations.length + 1) {
            throw new Error('Invalid migration sequence');
        }

        if (!source.trim()) {
            throw new Error(`Empty migration: ${filename}`);
        }

        migrations.push({
            version,
            filename,
            source,
            checksum: crypto
                .createHash('sha256')
                .update(source)
                .digest('hex')
        });
    }

    return migrations;
}

async function initialiseMigrationHistory(connection) {
    await connection.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            version INT UNSIGNED NOT NULL,
            filename VARCHAR(255) NOT NULL,
            checksum CHAR(64) NOT NULL,
            status ENUM(
                'applying',
                'applied',
                'failed'
            ) NOT NULL,
            started_at DATETIME(6) NOT NULL
                DEFAULT CURRENT_TIMESTAMP(6),
            applied_at DATETIME(6) DEFAULT NULL,
            PRIMARY KEY (version),
            UNIQUE KEY uq_migration_filename (filename)
        ) ENGINE=InnoDB
          DEFAULT CHARSET=utf8mb4
          COLLATE=utf8mb4_unicode_ci
    `);
}

function validateMigrationHistory(migrations, history) {
    for (const [index, record] of history.entries()) {
        const migration = migrations[index];

        if (!migration || migration.version !== record.version) {
            throw new Error('Unexpected migration history');
        }

        if (
            migration.filename !== record.filename ||
            migration.checksum !== record.checksum
        ) {
            throw new Error(
                `Migration integrity violation: ${record.version}`
            );
        }

        if (record.status !== 'applied') {
            throw new Error(
                `Migration ${record.version} requires manual reconciliation`
            );
        }
    }
}

async function applyMigration(connection, migration) {
    await connection.execute(`
        INSERT INTO schema_migrations (
            version, filename, checksum, status
        ) VALUES (?, ?, ?, 'applying')
    `, [
        migration.version,
        migration.filename,
        migration.checksum
    ]);

    try {
        await connection.query(migration.source);

        await connection.execute(`
            UPDATE schema_migrations
            SET status = 'applied',
                applied_at = CURRENT_TIMESTAMP(6)
            WHERE version = ?
        `, [migration.version]);

        console.log(`APPLIED=${migration.filename}`);
    } catch (error) {
        try {
            await connection.execute(`
                UPDATE schema_migrations
                SET status = 'failed'
                WHERE version = ?
            `, [migration.version]);
        } catch {
            console.error('MIGRATION_STATUS_UPDATE_FAILED');
        }

        throw error;
    }
}

async function migrate() {
    if (process.env.MIGRATION_DB_NAME !== commercialDatabase) {
        throw new Error('Commercial database target required');
    }

    if (
        !process.env.MIGRATION_DB_USER ||
        !process.env.MIGRATION_DB_PASSWORD
    ) {
        throw new Error('Migration credentials required');
    }

    const migrations = await loadMigrations();

    const connection = await mysql.createConnection({
        host: process.env.MIGRATION_DB_HOST || '127.0.0.1',
        port: Number(process.env.MIGRATION_DB_PORT || 3307),
        user: process.env.MIGRATION_DB_USER,
        password: process.env.MIGRATION_DB_PASSWORD,
        database: commercialDatabase,
        multipleStatements: true,
        connectTimeout: 10000
    });

    let lockAcquired = false;

    try {
        const [[identity]] = await connection.query(
            'SELECT DATABASE() AS database_name'
        );

        if (identity.database_name !== commercialDatabase) {
            throw new Error('Database identity mismatch');
        }

        const [[lock]] = await connection.execute(
            'SELECT GET_LOCK(?, 10) AS acquired',
            [migrationLock]
        );

        lockAcquired = Number(lock.acquired) === 1;

        if (!lockAcquired) {
            throw new Error('Migration lock unavailable');
        }

        await initialiseMigrationHistory(connection);

        const [history] = await connection.query(`
            SELECT version, filename, checksum, status
            FROM schema_migrations
            ORDER BY version
        `);

        validateMigrationHistory(migrations, history);

        const pendingMigrations = migrations.slice(history.length);

        for (const migration of pendingMigrations) {
            await applyMigration(connection, migration);
        }

        console.log(`MIGRATIONS_APPLIED=${pendingMigrations.length}`);
        console.log('MIGRATION_STATUS=SUCCESS');
    } finally {
        try {
            if (lockAcquired) {
                await connection.execute(
                    'SELECT RELEASE_LOCK(?)',
                    [migrationLock]
                );
            }
        } finally {
            await connection.end();
        }
    }
}

if (require.main === module) {
    migrate().catch(error => {
        console.error(
            'MIGRATION_FAILED',
            error.code || error.message
        );
        process.exitCode = 1;
    });
}

module.exports = {
    loadMigrations,
    validateMigrationHistory,
    migrate
};
