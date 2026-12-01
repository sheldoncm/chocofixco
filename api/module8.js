


// The legacy MongoDB application remains in api/index.js.

require('dotenv').config({ path: require('path').join(__dirname, '.env') });

const express = require('express');
const path = require('path');
const expressLayouts = require('express-ejs-layouts');
const db = require('./db');

const {
    optionalAuth,
    requireAdmin,
    sameOriginWrites
} = require('./middleware/auth');

if (!process.env.JWT_SECRET ||
    process.env.JWT_SECRET.length < 64) {
    throw new Error('A strong JWT_SECRET is required.');
}


const app = express();
const PORT = process.env.MODULE8_PORT || 3001;


app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));


app.use(expressLayouts);
app.set('layout', 'layouts/base');


app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(sameOriginWrites);
app.use(optionalAuth);

app.use('/api/auth', require('./routes/authRouter'));
app.use('/api/security', require('./routes/accountSecurityRouter'));
app.use('/api/admin/auth', require('./routes/adminAuthRouter'));
app.use('/api/customer/addresses', require('./routes/customerAddressRouter'));
app.use('/api/customer', require('./routes/customerRouter'));
app.use('/api/manage/users', requireAdmin, require('./routes/adminUserRouter'));
app.use('/api/account', require('./routes/accountLifecycleRouter'));




app.use(express.static(path.join(__dirname, 'public')));




app.get('/', async (req, res) => {
    try {
        const [products] = await db.execute(`
            SELECT product_id, name, description,
                   price, stock_quantity, image_path
            FROM Products
            WHERE is_active = 1
            ORDER BY product_id
        `);


        res.render('shop/index', {
            title: 'ChocoFixCo | Chocolate Shop',
            products
        });
    } catch (error) {
        console.error('Unable to load storefront:', error.message);
        res.status(500).send('Unable to load the chocolate shop.');
    }
});



app.get('/backend', requireAdmin, (req, res) => {
    res.render('backend/index', {
        title: 'Backend | ChocoFixCo'
    });
});




app.use('/manage/products', requireAdmin, require('./routes/productRouter'));


app.use('/order', require('./routes/orderRouter'));


app.use('/manage/orders', requireAdmin, require('./routes/orderManagementRouter'));


app.use('/api/products', require('./routes/reactProductRouter'));

app.use('/api/ai', require('./routes/reactAiRouter'));

app.use('/api/manage/products', requireAdmin, require('./routes/reactManagementRouter'));

app.use('/api/order', require('./routes/reactOrderRouter'));

app.use('/api/manage/orders', requireAdmin, require('./routes/reactOrderManagementRouter'));


app.listen(PORT, () => {
    console.log(`ChocoFixCo Module 8 running at http://localhost:${PORT}`);
});
