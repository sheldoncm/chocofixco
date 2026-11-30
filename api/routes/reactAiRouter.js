const express = require('express');
const { routeRequest } = require('../ai/router');

const router = express.Router();

// LEARNING NOTE: RESOURCE PROTECTION
// Local models are computationally expensive.
// Bound request frequency and simultaneous execution.

const requests = new Map();
const WINDOW_MS = 60000;
const MAX_REQUESTS = 5;
let busy = false;

router.post('/concierge', async (req, res) => {
    const query = req.body?.query;

    if (typeof query !== 'string' ||
        query.trim().length < 3 ||
        query.length > 500) {
        return res.status(400).json({
            error: 'Please enter a question between 3 and 500 characters.'
        });
    }

    const now = Date.now();

    for (const [key, value] of requests) {
        if (value.expires <= now) requests.delete(key);
    }

    const key = req.ip;
    const entry = requests.get(key) || {
        count: 0,
        expires: now + WINDOW_MS
    };

    if (entry.count >= MAX_REQUESTS) {
        return res.status(429).json({
            error: 'Please wait a minute before asking another question.'
        });
    }

    if (busy) {
        return res.status(503).json({
            error: 'The Concierge is busy. Please try again shortly.'
        });
    }

    entry.count++;
    requests.set(key, entry);
    busy = true;

    try {
        const started = Date.now();
        const raw = req.body?.context || {};

        const context = {
            product_id: Number.isSafeInteger(raw.product_id)
                ? raw.product_id : null,
            quantity: Number.isSafeInteger(raw.quantity) &&
                raw.quantity >= 1 && raw.quantity <= 10
                ? raw.quantity : null,
            delivery: typeof raw.delivery === 'boolean'
                ? raw.delivery : null
        };

        const history = Array.isArray(req.body?.history)
            ? req.body.history
                .filter(item =>
                    item &&
                    ['user', 'assistant'].includes(item.role) &&
                    typeof item.text === 'string'
                )
                .slice(-6)
                .map(item => ({
                    role: item.role,
                    text: item.text.slice(0, 500)
                }))
            : [];

        const result = await routeRequest(
            query.trim(), context, history
        );

        console.log(
            'Concierge:', result.mode,
            Date.now() - started, 'ms'
        );
        res.set('Cache-Control', 'no-store');
        res.json(result);
    } catch (error) {
        console.error('Concierge:', error.message);

        res.status(503).json({
            error: 'The Concierge is temporarily unavailable.'
        });
    } finally {
        busy = false;
    }
});


// AI interprets instructions but does not execute transactions.
const { interpretOrder } = require('../ai/orderIntent');
const { requireAuth } = require('../middleware/auth');

router.post('/order-intent', requireAuth, async (req, res) => {
    if (req.user.role !== 'customer' || !req.user.customer_id) {
        return res.status(403).json({
            error: 'Customer access required.'
        });
    }

    const query = req.body?.query;
    const activeAction = req.body?.activeAction;

    if (typeof query !== 'string' ||
        query.length < 3 || query.length > 500) {
        return res.status(400).json({
            error: 'Invalid order instruction.'
        });
    }

    if (busy) {
        return res.status(503).json({
            error: 'Please try again shortly.'
        });
    }

    const now = Date.now();
    const key = 'order:' + req.ip;
    const entry = requests.get(key) || {
        count: 0, expires: now + WINDOW_MS
    };

    if (entry.expires <= now) {
        entry.count = 0;
        entry.expires = now + WINDOW_MS;
    }

    if (entry.count >= 15) {
        return res.status(429).json({
            error: 'Please wait a moment before continuing.'
        });
    }

    entry.count++;
    requests.set(key, entry);
    busy = true;

    try {
        const intent = await interpretOrder(
            query,
            ['create', 'update', 'cancel'].includes(activeAction)
                ? activeAction : null
        );

        res.set('Cache-Control', 'no-store');
        res.json(intent);
    } catch (error) {
        res.status(503).json({
            error: 'I could not understand that instruction. Please try again.'
        });
    } finally {
        busy = false;
    }
});

module.exports = router;
