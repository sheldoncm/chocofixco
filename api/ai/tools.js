const db = require('../db');
const { retrieveKnowledge } = require('./retrieval');

// LEARNING NOTE: AGENT TOOLS
// Tools expose restricted capabilities to an AI agent.
// The model cannot execute arbitrary SQL or write to the database.

async function getProducts() {
    const [rows] = await db.execute(`
        SELECT product_id, name, description, price,
               stock_quantity, image_path
        FROM Products
        WHERE is_active = 1
          AND stock_quantity > 0
        ORDER BY price ASC
        LIMIT 50
    `);

    return rows.map(product => ({
        product_id: product.product_id,
        name: product.name,
        description: product.description,
        price: Number(product.price),
        available_quantity: Math.min(10, Number(product.stock_quantity)),
        image_path: product.image_path,
        order_url: '/order/' + product.product_id
    }));
}

async function calculateOrder({
    product_id, quantity, delivery = false
}) {
    if (!Number.isSafeInteger(product_id) || product_id < 1 ||
        !Number.isSafeInteger(quantity) || quantity < 1 ||
        quantity > 10 || typeof delivery !== 'boolean') {
        throw new Error('Invalid order calculation arguments');
    }

    const products = await getProducts();
    const product = products.find(p =>
        Number(p.product_id) === product_id);

    if (!product || quantity > product.available_quantity) {
        return { available: false };
    }

    // Calculate money using integer cents, not LLM arithmetic.
    const subtotal = Math.round(product.price * 100) * quantity;
    const deliveryFee = delivery ? 1000 : 0;

    return {
        available: true,
        product_id,
        product_name: product.name,
        quantity,
        subtotal: subtotal / 100,
        delivery_fee: deliveryFee / 100,
        total: (subtotal + deliveryFee) / 100,
        currency: 'SGD',
        order_url: product.order_url
    };
}

module.exports = {
    getProducts,
    calculateOrder,
    retrieveKnowledge
};
