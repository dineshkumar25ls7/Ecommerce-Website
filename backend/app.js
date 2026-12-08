const express = require('express');
const dotenv = require('dotenv');
const path = require('path');
const cors = require('cors');
dotenv.config({ path: path.join(__dirname, 'config', 'config.env') });

const connectDatabase = require('./config/connectDatabase');
const products = require('./routes/product');
const orders = require('./routes/order');
const auth = require('./routes/auth');
const admin = require('./routes/admin');

const app = express();

app.use(express.json());
app.get('/api/v1/store-access', (req, res) => res.json({ success: true, owner: false }));
app.get('/api/v1/payment-mode', (req, res) => res.json({ success: true, demo: require('./services/payment').isDemo() }));
app.use(cors());
app.get('/api/v1/health', (req, res) => res.json({ success: true }));
app.use('/api/v1/', products);
app.use('/api/v1/', orders);
app.use('/api/v1/', auth);
app.use('/api/v1/admin', admin);

// JSON error responses for anything that slips through
app.use('/api', (err, req, res, next) => {
    console.error(err);
    res.status(err.status || 500).json({ success: false, message: err.status ? err.message : 'Server error' });
});

if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.join(__dirname, '..', 'frontend', 'build')));
    app.get('*', (req, res) => {
        res.sendFile(path.resolve(__dirname, '..', 'frontend', 'build', 'index.html'));
    });
}

if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is missing in backend/config/config.env');
    if (require.main === module) process.exit(1);
}

const port = process.env.PORT || 8000;

if (require.main === module) {
    connectDatabase().then(() => {
        app.listen(port, () => {
            console.log(`Server listening to Port ${port} in ${process.env.NODE_ENV}`);
        });
    });
}

module.exports = app;
