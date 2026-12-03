const permittedFields = new Set([
    'correlationId',
    'eventId',
    'eventType',
    'method',
    'statusCode',
    'durationMs',
    'errorCode',
    'component',
    'attemptCount'
]);

function writeLog(level, event, fields = {}) {
    const entry = {
        timestamp: new Date().toISOString(),
        level,
        event
    };

    for (const [field, value] of Object.entries(fields)) {
        if (
            permittedFields.has(field) &&
            ['string', 'number', 'boolean'].includes(typeof value)
        ) {
            entry[field] = value;
        }
    }

    const output = JSON.stringify(entry);

    if (level === 'error') {
        console.error(output);
    } else {
        console.log(output);
    }
}

module.exports = {
    info: (event, fields) => writeLog('info', event, fields),
    warn: (event, fields) => writeLog('warn', event, fields),
    error: (event, fields) => writeLog('error', event, fields)
};
