const { randomUUID } = require('node:crypto');

class OutboxRepository {
    async enqueue(event, transaction) {
        if (
            !transaction ||
            typeof transaction.execute !== 'function'
        ) {
            throw new Error('Transaction executor required');
        }

        if (
            !event.correlationId ||
            !event.eventType ||
            !event.aggregateType ||
            !event.aggregateId ||
            !event.payload ||
            typeof event.payload !== 'object' ||
            Array.isArray(event.payload)
        ) {
            throw new Error('Invalid outbox event');
        }

        const eventId = randomUUID();
        const payload = JSON.stringify(event.payload);

        if (Buffer.byteLength(payload, 'utf8') > 65536) {
            throw new Error('Outbox payload exceeds permitted size');
        }

        await transaction.execute(`
            INSERT INTO event_outbox (
                event_id,
                correlation_id,
                event_type,
                aggregate_type,
                aggregate_id,
                payload
            ) VALUES (?, ?, ?, ?, ?, ?)
        `, [
            eventId,
            event.correlationId,
            event.eventType,
            event.aggregateType,
            event.aggregateId,
            payload
        ]);

        return eventId;
    }
}

module.exports = OutboxRepository;
