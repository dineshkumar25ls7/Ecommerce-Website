const {changeShipment}=require("../../shared/shipment.cjs");
const mongoose = require('mongoose');
const productModel = require('../models/productModel');
const orderModel = require('../models/orderModel');
const userModel = require('../models/userModel');
const { restock } = require('./orderController');
const { asyncHandler } = require('../utils');

// Pick only fields an admin may set, and coerce types
function productFields(body, partial) {
    const out = {};
    const text = ['name', 'description', 'category', 'seller'];
    text.forEach((k) => { if (body[k] !== undefined) out[k] = String(body[k]).trim(); });
    ['price', 'stock', 'ratings'].forEach((k) => { if (body[k] !== undefined && body[k] !== '') out[k] = Number(body[k]); });
    if (body.image !== undefined) {
        out.images = body.image ? [{ image: String(body.image).trim() }] : [];
    }
    if (!partial) {
        if (!out.name) throw new Error('Name is required');
        if (out.price === undefined) throw new Error('Price is required');
        if (out.stock === undefined) out.stock = 0;
    }
    if (out.price !== undefined && !(out.price >= 0)) throw new Error('Price must be 0 or more');
    if (out.stock !== undefined && !(Number.isInteger(out.stock) && out.stock >= 0)) throw new Error('Stock must be a whole number, 0 or more');
    if (out.ratings !== undefined && !(out.ratings >= 0 && out.ratings <= 5)) throw new Error('Ratings must be between 0 and 5');
    return out;
}

//Create product - POST /api/v1/admin/product
exports.createProduct = asyncHandler(async (req, res) => {
    let fields;
    try { fields = productFields(req.body || {}, false); }
    catch (e) { return res.status(400).json({ success: false, message: e.message }); }
    const product = await productModel.create(fields);
    res.status(201).json({ success: true, product });
});

//Update product - PUT /api/v1/admin/product/:id
exports.updateProduct = asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(404).json({ success: false, message: 'Product not found' });
    }
    let fields;
    try { fields = productFields(req.body || {}, true); }
    catch (e) { return res.status(400).json({ success: false, message: e.message }); }
    const product = await productModel.findByIdAndUpdate(req.params.id, { $set: fields }, { new: true, runValidators: true });
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    res.json({ success: true, product });
});

//Delete product - DELETE /api/v1/admin/product/:id
exports.deleteProduct = asyncHandler(async (req, res) => {
    const product = mongoose.isValidObjectId(req.params.id) && await productModel.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    res.json({ success: true });
});

//All orders - GET /api/v1/admin/orders
exports.listOrders = asyncHandler(async (req, res) => {
    const orders = await orderModel.find({}).sort({ createdAt: -1 });
    const users = await userModel.find({});
    const byId = Object.fromEntries(users.map((u) => [String(u._id), u]));
    res.json({
        success: true,
        orders: orders.map((o) => {
            const obj = o.toObject ? o.toObject() : o;
            const u = byId[String(obj.user)];
            return { ...obj, customer: u ? { name: u.name, email: u.email } : null };
        })
    });
});

const STATUSES = ['pending', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'];

//Update order status - PUT /api/v1/admin/order/:id   body: { status }
exports.updateOrderStatus = asyncHandler(async (req, res) => {
    const { status } = req.body || {};
    if (!STATUSES.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid status' });
    }
    const order = mongoose.isValidObjectId(req.params.id) && await orderModel.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found' });
    if (order.status === 'cancelled') {
        return res.status(400).json({ success: false, message: 'Cancelled orders cannot be changed' });
    }
    try { order.shipment = changeShipment(order, req.body); }
    catch(error){return res.status(400).json({success:false,message:error.message})}
    if (status === 'cancelled') {
        if (order.status === 'delivered') {
            return res.status(400).json({ success: false, message: 'Delivered orders cannot be cancelled' });
        }

        if (order.paymentStatus === 'paid') order.paymentStatus = 'refund_pending';
    }
    if (status === 'delivered' && order.paymentMethod === 'cod') {
        order.paymentStatus = 'paid'; // cash collected on delivery
    }
    order.status = status;
    await order.save();
    if(status === 'cancelled') await restock(order);
    res.json({ success: true, order });
});

//Dashboard numbers - GET /api/v1/admin/stats
exports.stats = asyncHandler(async (req, res) => {
    const [products, orders, users] = await Promise.all([
        productModel.find({}), orderModel.find({}), userModel.find({})
    ]);
    const revenue = orders
        .filter((o) => o.paymentStatus === 'paid')
        .reduce((a, o) => a + o.amount, 0);
    res.json({
        success: true,
        stats: {
            products: products.length,
            orders: orders.length,
            customers: users.filter((u) => u.role === 'user').length,
            revenue: Number(revenue.toFixed(2)),
            lowStock: products.filter((p) => p.stock <= 3).length
        }
    });
});
