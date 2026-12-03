const logger = require('../infrastructure/logger');

async function executeTransaction(database, operation) {
    if (typeof operation !== 'function') {
        throw new TypeError('Transaction operation required');
    }

    const connection = await database.getConnection();

    let transactionStarted = false;
    let commitAttempted = false;
    let connectionReusable = true;

    try {
        await connection.beginTransaction();
        transactionStarted = true;

        const result = await operation(connection);

        commitAttempted = true;
        await connection.commit();

        transactionStarted = false;

        return result;
    } catch (error) {
        if (commitAttempted) {
            connectionReusable = false;

            logger.error('database.commit.outcome_uncertain', {
                component: 'transactionManager'
            });
        }

        if (transactionStarted) {
            try {
                await connection.rollback();
            } catch {
                connectionReusable = false;

                logger.error('database.rollback.failed', {
                    component: 'transactionManager'
                });
            }
        }

        throw error;
    } finally {
        if (connectionReusable) {
            connection.release();
        } else {
            connection.destroy();
        }
    }
}

module.exports = {
    executeTransaction
};
