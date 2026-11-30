
const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/', async (req, res) => {
    try {
        const [products] = await db.execute(`
            SELECT product_id, name, description,
                   price, stock_quantity, image_path
            FROM Products
            WHERE is_active = 1
            ORDER BY product_id
        `);

        res.json(products);

    } catch (error) {
        console.error('Unable to retrieve products:', error.message);

        res.status(500).json({
            error: 'Unable to retrieve chocolate products.'
        });
    }
});

module.exports = router;
