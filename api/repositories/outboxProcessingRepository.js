const { randomUUID } = require('node:crypto');
const {
    executeTransaction
} = require('../database/transactionManager');

const maximumAttempts = 5;

class OutboxProcessingRepository {
    constructor(database) {
        this.database = database;
    }

    async claimNext() {
        return executeTransaction(
            this.database,
            async connection => {
                await connection.execute(`
                    UPDATE event_outbox
                    SET status = 'failed',
                        lease_token = NULL,
                        lease_expires_at = NULL,
                        last_error_code = 'ATTEMPTS_EXHAUSTED'
                    WHERE status = 'processing'
                      AND lease_expires_at <= CURRENT_TIMESTAMP(6)
                      AND attempt_count >= ?
                `, [maximumAttempts]);

                const [records] = await connection.execute(`
                    SELECT
                        event_id,
                        correlation_id,
                        event_type,
                        aggregate_type,
                        aggregate_id,
                        payload,
                        attempt_count
                    FROM event_outbox
                    WHERE attempt_count < ?
                      AND (
                          (
                              status = 'pending'
                              AND available_at <= CURRENT_TIMESTAMP(6)
                          )
                          OR (
                              status = 'processing'
                              AND lease_expires_at <= CURRENT_TIMESTAMP(6)
                          )
                      )
                    ORDER BY available_at, created_at, event_id
                    LIMIT 1
                    FOR UPDATE SKIP LOCKED
                `, [maximumAttempts]);

                if (records.length === 0) {
                    return null;
                }

                const event = records[0];
                const leaseToken = randomUUID();

                await connection.execute(`
                    UPDATE event_outbox
                    SET status = 'processing',
                        attempt_count = attempt_count + 1,
                        lease_token = ?,
                        lease_expires_at = DATE_ADD(
                            CURRENT_TIMESTAMP(6),
                            INTERVAL 120 SECOND
                        )
                    WHERE event_id = ?
                `, [leaseToken, event.event_id]);

                return {
                    eventId: event.event_id,
                    correlationId: event.correlation_id,
                    eventType: event.event_type,
                    aggregateType: event.aggregate_type,
                    aggregateId: event.aggregate_id,
                    payload: typeof event.payload === 'string'
                        ? JSON.parse(event.payload)
                        : event.payload,
                    attemptCount: event.attempt_count + 1,
                    leaseToken
                };
            }
        );
    }

    async complete(event) {
        const [result] = await this.database.execute(`
            UPDATE event_outbox
            SET status = 'completed',
                completed_at = CURRENT_TIMESTAMP(6),
                lease_token = NULL,
                lease_expires_at = NULL,
                last_error_code = NULL
            WHERE event_id = ?
              AND lease_token = ?
              AND status = 'processing'
              AND lease_expires_at > CURRENT_TIMESTAMP(6)
        `, [event.eventId, event.leaseToken]);

        return result.affectedRows === 1;
    }

    async fail(event, errorCode) {
        if (!/^[A-Z0-9_]{1,100}$/.test(errorCode)) {
            throw new Error('Invalid worker error code');
        }

        const [result] = await this.database.execute(`
            UPDATE event_outbox
            SET status = CASE
                    WHEN attempt_count >= ? THEN 'failed'
                    ELSE 'pending'
                END,
                available_at = DATE_ADD(
                    CURRENT_TIMESTAMP(6),
                    INTERVAL 60 SECOND
                ),
                last_error_code = ?,
                lease_token = NULL,
                lease_expires_at = NULL
            WHERE event_id = ?
              AND lease_token = ?
              AND status = 'processing'
              AND lease_expires_at > CURRENT_TIMESTAMP(6)
        `, [
            maximumAttempts,
            errorCode,
            event.eventId,
            event.leaseToken
        ]);

        return result.affectedRows === 1;
    }
}

module.exports = OutboxProcessingRepository;
