const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const mysql = require('mysql2/promise');

const {
    createCommercialPool
} = require('../database/commercialPool');

const {
    createWorkerPool
} = require('../database/workerPool');

const {
    executeTransaction
} = require('../database/transactionManager');

const BusinessSettingsRepository =
    require('../repositories/businessSettingsRepository');

const AuditRepository =
    require('../repositories/auditRepository');

const OutboxRepository =
    require('../repositories/outboxRepository');

const OutboxProcessingRepository =
    require('../repositories/outboxProcessingRepository');

async function runIntegrationTests() {
    assert.equal(
        process.env.MIGRATION_DB_NAME,
        'chocofixco_commercial'
    );

    assert.equal(
        process.env.MIGRATION_DB_USER,
        'chocofixco_migrator'
    );

    const applicationDatabase = createCommercialPool();
    const workerDatabase = createWorkerPool();

    const administrativeDatabase = mysql.createPool({
        host: process.env.MIGRATION_DB_HOST,
        port: Number(process.env.MIGRATION_DB_PORT),
        user: process.env.MIGRATION_DB_USER,
        password: process.env.MIGRATION_DB_PASSWORD,
        database: 'chocofixco_commercial',
        connectionLimit: 2,
        multipleStatements: false
    });

    const correlationId = randomUUID();
    const settings = new BusinessSettingsRepository(
        applicationDatabase
    );

    const audit = new AuditRepository(applicationDatabase);
    const outbox = new OutboxRepository();

    const processor = new OutboxProcessingRepository(
        workerDatabase
    );

    let cleanupRequired = false;

    const event = {
        correlationId,
        eventType: 'integration.foundation',
        aggregateType: 'integration',
        aggregateId: correlationId,
        payload: { integrationTest: true }
    };

    async function readEvent(eventId) {
        const [records] = await administrativeDatabase.execute(`
            SELECT *
            FROM event_outbox
            WHERE event_id = ?
              AND correlation_id = ?
        `, [eventId, correlationId]);

        assert.equal(records.length, 1);

        return records[0];
    }

    async function countRecords() {
        const [[counts]] = await administrativeDatabase.execute(`
            SELECT
                (
                    SELECT COUNT(*)
                    FROM audit_events
                    WHERE correlation_id = ?
                ) AS audit_count,
                (
                    SELECT COUNT(*)
                    FROM event_outbox
                    WHERE correlation_id = ?
                ) AS outbox_count
        `, [correlationId, correlationId]);

        return counts;
    }

    async function appendAudit(transaction) {
        await audit.append({
            correlationId,
            actorType: 'system',
            eventType: 'integration.foundation',
            outcome: 'success'
        }, transaction);
    }

    try {
        const [[identity]] =
            await administrativeDatabase.query(
                'SELECT DATABASE() AS database_name'
            );

        assert.equal(
            identity.database_name,
            'chocofixco_commercial'
        );

        const [[queue]] = await administrativeDatabase.query(`
            SELECT COUNT(*) AS event_count
            FROM event_outbox
        `);

        assert.equal(
            Number(queue.event_count),
            0,
            'Integration testing requires an empty outbox'
        );

        cleanupRequired = true;

        assert.equal(
            await settings.getRequired('commerce.currency'),
            'SGD'
        );

        assert.equal(
            await settings.getRequired(
                'fulfilment.delivery_fee_minor_units'
            ),
            1000
        );

        console.log('LIVE_BUSINESS_SETTINGS=PASS');

        await assert.rejects(
            executeTransaction(
                applicationDatabase,
                async transaction => {
                    await appendAudit(transaction);
                    await outbox.enqueue(event, transaction);

                    throw new Error('EXPECTED_TEST_ROLLBACK');
                }
            ),
            /EXPECTED_TEST_ROLLBACK/
        );

        const rolledBack = await countRecords();

        assert.equal(Number(rolledBack.audit_count), 0);
        assert.equal(Number(rolledBack.outbox_count), 0);

        console.log('ATOMIC_ROLLBACK=PASS');

        const eventId = await executeTransaction(
            applicationDatabase,
            async transaction => {
                await appendAudit(transaction);

                return outbox.enqueue(event, transaction);
            }
        );

        const committed = await countRecords();

        assert.equal(Number(committed.audit_count), 1);
        assert.equal(Number(committed.outbox_count), 1);

        console.log('ATOMIC_COMMIT=PASS');

        const claims = await Promise.all([
            processor.claimNext(),
            processor.claimNext(),
            processor.claimNext()
        ]);

        const successfulClaims = claims.filter(Boolean);

        assert.equal(successfulClaims.length, 1);

        const firstClaim = successfulClaims[0];

        assert.equal(firstClaim.eventId, eventId);
        assert.equal(firstClaim.attemptCount, 1);

        console.log('CONCURRENT_CLAIM_EXCLUSIVITY=PASS');

        assert.equal(
            await processor.complete({
                ...firstClaim,
                leaseToken: randomUUID()
            }),
            false
        );

        console.log('INVALID_LEASE_REJECTED=PASS');

        assert.equal(
            await processor.fail(
                firstClaim,
                'INTEGRATION_RETRY'
            ),
            true
        );

        const pending = await readEvent(eventId);

        assert.equal(pending.status, 'pending');
        assert.equal(pending.last_error_code, 'INTEGRATION_RETRY');

        assert.equal(await processor.claimNext(), null);

        console.log('RETRY_DELAY_ENFORCED=PASS');

        await administrativeDatabase.execute(`
            UPDATE event_outbox
            SET available_at = CURRENT_TIMESTAMP(6)
            WHERE event_id = ?
              AND correlation_id = ?
        `, [eventId, correlationId]);

        const secondClaim = await processor.claimNext();

        assert.equal(secondClaim.eventId, eventId);
        assert.equal(secondClaim.attemptCount, 2);

        assert.notEqual(
            secondClaim.leaseToken,
            firstClaim.leaseToken
        );

        console.log('RETRY_RECLAIM=PASS');

        await administrativeDatabase.execute(`
            UPDATE event_outbox
            SET lease_expires_at = DATE_SUB(
                CURRENT_TIMESTAMP(6),
                INTERVAL 1 SECOND
            )
            WHERE event_id = ?
              AND correlation_id = ?
        `, [eventId, correlationId]);

        assert.equal(
            await processor.complete(secondClaim),
            false
        );

        const recoveredClaim = await processor.claimNext();

        assert.equal(recoveredClaim.eventId, eventId);
        assert.equal(recoveredClaim.attemptCount, 3);

        console.log('EXPIRED_LEASE_RECOVERY=PASS');

        assert.equal(
            await processor.complete(secondClaim),
            false
        );

        console.log('STALE_WORKER_REJECTED=PASS');

        assert.equal(
            await processor.complete(recoveredClaim),
            true
        );

        assert.equal(
            await processor.complete(recoveredClaim),
            false
        );

        const completed = await readEvent(eventId);

        assert.equal(completed.status, 'completed');
        assert.equal(completed.lease_token, null);
        assert.ok(completed.completed_at);

        console.log('EVENT_COMPLETION=PASS');

        const failureEventId = await executeTransaction(
            applicationDatabase,
            transaction => outbox.enqueue(event, transaction)
        );

        await administrativeDatabase.execute(`
            UPDATE event_outbox
            SET attempt_count = 4
            WHERE event_id = ?
              AND correlation_id = ?
        `, [failureEventId, correlationId]);

        const finalClaim = await processor.claimNext();

        assert.equal(finalClaim.eventId, failureEventId);
        assert.equal(finalClaim.attemptCount, 5);

        assert.equal(
            await processor.fail(
                finalClaim,
                'INTEGRATION_FINAL_FAILURE'
            ),
            true
        );

        const failed = await readEvent(failureEventId);

        assert.equal(failed.status, 'failed');
        assert.equal(await processor.claimNext(), null);

        console.log('MAXIMUM_ATTEMPTS_ENFORCED=PASS');

        console.log('DATABASE_INTEGRATION=PASS');
    } finally {
        try {
            if (cleanupRequired) {
                await administrativeDatabase.execute(`
                    DELETE FROM event_outbox
                    WHERE correlation_id = ?
                `, [correlationId]);

                await administrativeDatabase.execute(`
                    DELETE FROM audit_events
                    WHERE correlation_id = ?
                `, [correlationId]);

                const remaining = await countRecords();

                assert.equal(Number(remaining.audit_count), 0);
                assert.equal(Number(remaining.outbox_count), 0);

                console.log('TEST_RECORD_CLEANUP=PASS');
            }
        } finally {
            await Promise.all([
                applicationDatabase.end(),
                workerDatabase.end(),
                administrativeDatabase.end()
            ]);
        }
    }
}

runIntegrationTests().catch(error => {
    console.error(
        'INTEGRATION_FAILED',
        error.code || error.message
    );

    process.exitCode = 1;
});
