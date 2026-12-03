const permittedOutcomes = new Set([
    'success',
    'failure',
    'denied'
]);

class AuditRepository {
    constructor(database) {
        this.database = database;
    }

    async append(event, executor = this.database) {
        if (
            !event.correlationId ||
            !event.actorType ||
            !event.eventType ||
            !permittedOutcomes.has(event.outcome)
        ) {
            throw new Error('Invalid audit event');
        }

        await executor.execute(`
            INSERT INTO audit_events (
                correlation_id,
                actor_type,
                actor_id,
                event_type,
                entity_type,
                entity_id,
                outcome
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [
            event.correlationId,
            event.actorType,
            event.actorId ?? null,
            event.eventType,
            event.entityType ?? null,
            event.entityId ?? null,
            event.outcome
        ]);
    }
}

module.exports = AuditRepository;
