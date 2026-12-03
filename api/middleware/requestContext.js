const { randomUUID } = require('node:crypto');
const logger = require('../infrastructure/logger');

function requestContext(request, response, next) {
    const correlationId = randomUUID();
    const startedAt = process.hrtime.bigint();

    request.correlationId = correlationId;

    response.setHeader('X-Correlation-ID', correlationId);

    let requestLogged = false;

    function recordCompletion(event) {
        if (requestLogged) {
            return;
        }

        requestLogged = true;

        const durationMs = Number(
            process.hrtime.bigint() - startedAt
        ) / 1000000;

        logger.info(event, {
            correlationId,
            method: request.method,
            statusCode: response.statusCode,
            durationMs: Math.round(durationMs)
        });
    }

    response.once('finish', () => {
        recordCompletion('http.request.completed');
    });

    response.once('close', () => {
        if (!response.writableFinished) {
            recordCompletion('http.request.aborted');
        }
    });

    next();
}

module.exports = requestContext;
