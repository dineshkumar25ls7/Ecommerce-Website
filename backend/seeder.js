// Usage: npm run seed
// Wipes products and reloads data/products.json, and makes sure the admin user exists.
const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.join(__dirname, 'config', 'config.env') });

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const products = require('./data/products.json');
const productModel = require('./models/productModel');
const userModel = require('./models/userModel');
const connectDatabase = require('./config/connectDatabase');

(async () => {
    await connectDatabase();
    await productModel.deleteMany();
    await productModel.insertMany(products);
    console.log(`Seeded ${products.length} products`);

    if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
        console.log('Set ADMIN_EMAIL and ADMIN_PASSWORD to provision a local administrator.');
        await mongoose.disconnect();
        return;
    }
    const email = (process.env.ADMIN_EMAIL || 'admin@jvlcart.com').toLowerCase();
    const existing = await userModel.findOne({ email });
    if (existing) {
        if (existing.role !== 'admin') {
            existing.role = 'admin';
            await existing.save();
        }
        console.log(`Admin user already exists: ${email}`);
    } else {
        await userModel.create({
            name: process.env.ADMIN_NAME || 'Admin',
            email,
            password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 10),
            role: 'admin'
        });
        console.log(`Created admin user: ${email}`);
    }
    await mongoose.disconnect();
})();
