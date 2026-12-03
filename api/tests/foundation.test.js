const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

const {
    createCommercialPool
} = require('../database/commercialPool');

const {
    executeTransaction
} = require('../database/transactionManager');

const {
    loadMigrations,
    validateMigrationHistory
} = require('../database/migrate');

const BusinessSettingsRepository =
    require('../repositories/businessSettingsRepository');

const AuditRepository =
    require('../repositories/auditRepository');

const OutboxRepository =
    require('../repositories/outboxRepository');

function createTransactionFixture() {
    const operations = [];

    const connection = {
        async beginTransaction() {
            operations.push('begin');
        },
        async commit() {
            operations.push('commit');
        },
        async rollback() {
            operations.push('rollback');
        },
        release() {
            operations.push('release');
        },
        destroy() {
            operations.push('destroy');
        }
    };

    const database = {
        async getConnection() {
            return connection;
        }
    };

    return { database, connection, operations };
}

test('rejects assessment database configuration', () => {
    assert.throws(() => createCommercialPool({
        DB_NAME: 'chocofixco'
    }), /Commercial database target required/);
});

test('rejects administrative database account', () => {
    assert.throws(() => createCommercialPool({
        DB_NAME: 'chocofixco_commercial',
        DB_USER: 'root'
    }), /Commercial runtime account required/);
});

test('rejects missing database credentials', () => {
    assert.throws(() => createCommercialPool({
        DB_NAME: 'chocofixco_commercial',
        DB_USER: 'chocofixco_app'
    }), /Database credentials required/);
});

test('rejects invalid database port', () => {
    assert.throws(() => createCommercialPool({
        DB_NAME: 'chocofixco_commercial',
        DB_USER: 'chocofixco_app',
        DB_PASSWORD: 'test-only',
        DB_PORT: 'invalid'
    }), /Invalid database port/);
});

test('commits successful transaction and releases connection', async () => {
    const fixture = createTransactionFixture();

    const result = await executeTransaction(
        fixture.database,
        async () => 'completed'
    );

    assert.equal(result, 'completed');

    assert.deepEqual(fixture.operations, [
        'begin', 'commit', 'release'
    ]);
});

test('rolls back failed transaction and releases connection', async () => {
    const fixture = createTransactionFixture();

    await assert.rejects(
        executeTransaction(fixture.database, async () => {
            throw new Error('Operation failed');
        }),
        /Operation failed/
    );

    assert.deepEqual(fixture.operations, [
        'begin', 'rollback', 'release'
    ]);
});

test('destroys connection when rollback fails', async () => {
    const fixture = createTransactionFixture();

    fixture.connection.rollback = async () => {
        fixture.operations.push('rollback');
        throw new Error('Rollback failed');
    };

    await assert.rejects(
        executeTransaction(fixture.database, async () => {
            throw new Error('Operation failed');
        }),
        /Operation failed/
    );

    assert.deepEqual(fixture.operations, [
        'begin', 'rollback', 'destroy'
    ]);
});

test('destroys connection after uncertain commit outcome', async () => {
    const fixture = createTransactionFixture();

    fixture.connection.commit = async () => {
        fixture.operations.push('commit');
        throw new Error('Commit response lost');
    };

    await assert.rejects(
        executeTransaction(fixture.database, async () => true),
        /Commit response lost/
    );

    assert.deepEqual(fixture.operations, [
        'begin', 'commit', 'rollback', 'destroy'
    ]);
});

test('loads sequential migration manifest', async () => {
    const migrations = await loadMigrations();

    assert.ok(migrations.length >= 3);

    migrations.forEach((migration, index) => {
        assert.equal(migration.version, index + 1);
        assert.match(migration.checksum, /^[a-f0-9]{64}$/);
    });
});

test('rejects modified applied migration', async () => {
    const migrations = await loadMigrations();

    assert.throws(() => validateMigrationHistory(migrations, [{
        version: migrations[0].version,
        filename: migrations[0].filename,
        checksum: 'modified',
        status: 'applied'
    }]), /Migration integrity violation/);
});

test('rejects interrupted migration', async () => {
    const migrations = await loadMigrations();

    assert.throws(() => validateMigrationHistory(migrations, [{
        ...migrations[0],
        status: 'applying'
    }]), /manual reconciliation/);
});

test('reads required business setting', async () => {
    const repository = new BusinessSettingsRepository({
        async execute(statement, parameters) {
            assert.deepEqual(parameters, ['commerce.currency']);

            return [[{ setting_value: '"SGD"' }]];
        }
    });

    assert.equal(
        await repository.getRequired('commerce.currency'),
        'SGD'
    );
});

test('rejects missing required business setting', async () => {
    const repository = new BusinessSettingsRepository({
        async execute() {
            return [[]];
        }
    });

    await assert.rejects(
        repository.getRequired('missing.setting'),
        /Required business setting unavailable/
    );
});

test('rejects invalid audit outcome before database access', async () => {
    const repository = new AuditRepository({
        async execute() {
            assert.fail('Unexpected database access');
        }
    });

    await assert.rejects(repository.append({
        correlationId: randomUUID(),
        actorType: 'system',
        eventType: 'test.event',
        outcome: 'invalid'
    }), /Invalid audit event/);
});

test('appends audit event using parameterised values', async () => {
    const correlationId = randomUUID();

    const repository = new AuditRepository({
        async execute(statement, parameters) {
            assert.match(statement, /INSERT INTO audit_events/);

            assert.deepEqual(parameters, [
                correlationId,
                'system',
                null,
                'test.event',
                null,
                null,
                'success'
            ]);
        }
    });

    await repository.append({
        correlationId,
        actorType: 'system',
        eventType: 'test.event',
        outcome: 'success'
    });
});

test('rejects outbox event without transaction executor', async () => {
    const repository = new OutboxRepository();

    await assert.rejects(
        repository.enqueue({}),
        /Transaction executor required/
    );
});

test('enqueues outbox event using parameterised values', async () => {
    const repository = new OutboxRepository();
    const correlationId = randomUUID();

    let insertedEventId;

    const transaction = {
        async execute(statement, parameters) {
            assert.match(statement, /INSERT INTO event_outbox/);

            insertedEventId = parameters[0];

            assert.equal(parameters[1], correlationId);
            assert.equal(parameters[2], 'order.created');
            assert.equal(parameters[3], 'order');
            assert.equal(parameters[4], '1');

            assert.deepEqual(
                JSON.parse(parameters[5]),
                { orderId: 1 }
            );
        }
    };

    const eventId = await repository.enqueue({
        correlationId,
        eventType: 'order.created',
        aggregateType: 'order',
        aggregateId: '1',
        payload: { orderId: 1 }
    }, transaction);

    assert.equal(eventId, insertedEventId);
});

test('rejects oversized outbox payload', async () => {
    const repository = new OutboxRepository();

    await assert.rejects(repository.enqueue({
        correlationId: randomUUID(),
        eventType: 'test.event',
        aggregateType: 'test',
        aggregateId: '1',
        payload: { content: 'x'.repeat(65537) }
    }, {
        async execute() {
            assert.fail('Unexpected database access');
        }
    }), /Outbox payload exceeds permitted size/);
});

test('decodes business settings without changing JSON value types', async () => {
    const values = [
        ['"SGD"', 'SGD'],
        ['"Asia/Singapore"', 'Asia/Singapore'],
        ['1000', 1000],
        ['true', true],
        ['false', false],
        ['null', null],
        ['"123"', '123'],
        ['{"enabled":true}', { enabled: true }],
        ['[1,2]', [1, 2]]
    ];

    for (const [serializedValue, expectedValue] of values) {
        const repository = new BusinessSettingsRepository({
            async execute(statement) {
                assert.match(
                    statement,
                    /CAST\(setting_value AS CHAR/
                );

                return [[{
                    setting_value: serializedValue
                }]];
            }
        });

        assert.deepEqual(
            await repository.getRequired('test.setting'),
            expectedValue
        );
    }
});

test('rejects malformed business setting JSON', async () => {
    const repository = new BusinessSettingsRepository({
        async execute() {
            return [[{ setting_value: 'invalid-json' }]];
        }
    });

    await assert.rejects(
        repository.getRequired('test.setting'),
        SyntaxError
    );
});
