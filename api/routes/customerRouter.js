// LEARNING NOTE: REST API AND DATA OWNERSHIP
// The authenticated session determines customer identity.
// SQL WHERE clauses restrict access to owned records.
// The browser cannot select another customer's identity.

const express = require('express');
const db = require('../db');
const { validDate } = require('../utils/orderDates');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.use((req, res, next) => {
    if (req.user.role !== 'customer' ||
        !req.user.customer_id) {
        return res.status(403).json({
            error: 'Customer access required.'
        });
    }

    next();
});

// READ: retrieve the customer's order history.

router.get('/orders', async (req, res, next) => {
    try {
        const [orders] = await db.execute(
            `SELECT order_id,
                    DATE_FORMAT(order_date, '%Y-%m-%d') AS order_date,
                    DATE_FORMAT(collection_date, '%Y-%m-%d') AS collection_date,
                    order_status, payment_status, total_amount,
                    fulfilment_method, delivery_fee
             FROM Orders
             WHERE customer_id = ?
             ORDER BY order_date DESC, order_id DESC`,
            [req.user.customer_id]
        );

        res.json({ orders });
    } catch (error) {
        next(error);
    }
});

// READ: retrieve one order and its associated items.

router.get('/orders/:id', async (req, res, next) => {
    try {
        const id = Number(req.params.id);

        if (!Number.isSafeInteger(id) ||
            id < 1 || id > 4294967295) {
            return res.status(400).json({
                error: 'Invalid order reference.'
            });
        }

        const [orders] = await db.execute(
            `SELECT order_id,
                    DATE_FORMAT(order_date, '%Y-%m-%d') AS order_date,
                    DATE_FORMAT(collection_date, '%Y-%m-%d') AS collection_date,
                    order_status, payment_status, total_amount,
                    fulfilment_method, delivery_address,
                    postal_code, delivery_fee
             FROM Orders
             WHERE order_id = ? AND customer_id = ?`,
            [id, req.user.customer_id]
        );

        if (!orders.length) {
            return res.status(404).json({
                error: 'Order not found.'
            });
        }

        const [items] = await db.execute(
            `SELECT oi.product_id, p.name,
                    oi.quantity, oi.unit_price
             FROM OrderItems oi
             JOIN Products p
               ON p.product_id = oi.product_id
             WHERE oi.order_id = ?`,
            [id]
        );

        res.json({
            order: orders[0],
            items
        });
    } catch (error) {
        next(error);
    }
});


// UPDATE and DELETE (soft cancellation).
// Customer ownership, stock and pricing are enforced by the API.
async function modifyOrder(req, res, next) {
    const id = Number(req.params.id);
    const cancel = req.method === 'DELETE';

    if (!Number.isSafeInteger(id) ||
        id < 1 || id > 4294967295) {
        return res.status(400).json({
            error: 'Invalid order reference.'
        });
    }

    const body = req.body || {};
    const quantity = Number(body.quantity);
    const method = String(body.fulfilment_method || '');
    const date = String(body.collection_date || '');
    const address = String(body.delivery_address || '').trim();
    const postal = String(body.postal_code || '').trim();
    const delivery = method === 'Delivery';

    if (!cancel && (
        !Number.isInteger(quantity) ||
        quantity < 1 || quantity > 10 ||
        !['Collection', 'Delivery'].includes(method) ||
        !validDate(date) ||
        (delivery && (
            address.length < 5 || address.length > 255 ||
            !/^[0-9]{6}$/.test(postal)
        ))
    )) {
        return res.status(400).json({
            error: 'Check your order details and allow at least two days in advance.'
        });
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const reject = async (status, error) => {
            await connection.rollback();
            return res.status(status).json({ error });
        };

        const [orders] = await connection.execute(
            `SELECT order_id, order_status, payment_status
             FROM Orders
             WHERE order_id = ? AND customer_id = ?
             FOR UPDATE`,
            [id, req.user.customer_id]
        );

        if (!orders.length) {
            return await reject(404, 'Order not found.');
        }

        const order = orders[0];

        if (order.order_status !== 'Pending' ||
            order.payment_status !== 'Unpaid') {
            return await reject(409,
                'Only pending, unpaid orders can be changed.');
        }

        const [items] = await connection.execute(
            `SELECT order_item_id, product_id, quantity, unit_price
             FROM OrderItems
             WHERE order_id = ?
             ORDER BY product_id
             FOR UPDATE`,
            [id]
        );

        if (cancel) {
            // Restore stock once, under the order lock.
            for (const item of items) {
                await connection.execute(
                    `UPDATE Products
                     SET stock_quantity = stock_quantity + ?
                     WHERE product_id = ?`,
                    [item.quantity, item.product_id]
                );
            }

            await connection.execute(
                `UPDATE Orders SET order_status = 'Cancelled'
                 WHERE order_id = ?`,
                [id]
            );
        } else {
            if (items.length !== 1) {
                return await reject(409,
                    'Please contact us to edit a multi-product order.');
            }

            const item = items[0];
            const difference = quantity - Number(item.quantity);

            const [products] = await connection.execute(
                `SELECT stock_quantity, is_active
                 FROM Products WHERE product_id = ?
                 FOR UPDATE`,
                [item.product_id]
            );

            if (!products.length ||
                (difference > 0 && (
                    !Number(products[0].is_active) ||
                    Number(products[0].stock_quantity) < difference
                ))) {
                return await reject(409,
                    'Requested quantity is currently unavailable.');
            }

            // Preserve the original agreed unit price.
            const price = Math.round(Number(item.unit_price) * 100);
            const fee = delivery ? 1000 : 0;
            const total = price * quantity + fee;

            await connection.execute(
                `UPDATE Products
                 SET stock_quantity = stock_quantity - ?
                 WHERE product_id = ?`,
                [difference, item.product_id]
            );

            await connection.execute(
                `UPDATE OrderItems SET quantity = ?
                 WHERE order_item_id = ?`,
                [quantity, item.order_item_id]
            );

            await connection.execute(
                `UPDATE Orders
                 SET collection_date = ?,
                     fulfilment_method = ?,
                     delivery_address = ?,
                     postal_code = ?,
                     delivery_fee = ?,
                     total_amount = ?
                 WHERE order_id = ?`,
                [
                    date, method,
                    delivery ? address : null,
                    delivery ? postal : null,
                    (fee / 100).toFixed(2),
                    (total / 100).toFixed(2),
                    id
                ]
            );
        }

        await connection.commit();
        res.json({ success: true, order_id: id });

    } catch (error) {
        if (connection) await connection.rollback();
        next(error);
    } finally {
        if (connection) connection.release();
    }
}

router.put('/orders/:id', modifyOrder);
router.delete('/orders/:id', modifyOrder);

router.use((error, req, res, next) => {
    console.error('Customer API error:',
        error.code || error.name);

    res.status(500).json({
        error: 'Unable to complete the order operation.'
    });
});

module.exports = router;
