const {shipmentFor,changeShipment}=require("../../shared/shipment.cjs");
const mongoose = require('mongoose');
const orderModel = require('../models/orderModel');
const productModel = require('../models/productModel');
const payment = require('../services/payment');
const { asyncHandler } = require('../utils');

const restock = (order) =>
    Promise.all(
        order.cartItems.map((i) => productModel.updateOne({ _id: i.product._id }, { $inc: { stock: i.qty } }))
    );
exports.restock = restock;

//Create Order - POST /api/v1/order   (login required)
// Body: { items: [{ product: { _id }, qty }], paymentMethod: 'cod' | 'online' }
// Prices and stock are always read from the database, never trusted from the browser.
exports.createOrder = asyncHandler(async (req, res) => {
    const items = req.body && req.body.items;
    const paymentMethod = req.body && req.body.paymentMethod === 'online' ? 'online' : 'cod';
    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ success: false, message: 'Cart is empty' });
    }

    const reserved = []; // stock already decremented, so it can be rolled back
    try {
        const cartItems = [];
        let amount = 0;

        for (const item of items) {
            const id = item && item.product && item.product._id;
            const qty = Number(item && item.qty);
            if (!mongoose.isValidObjectId(id) || !Number.isInteger(qty) || qty < 1) {
                throw new Error('Invalid cart item');
            }

            // Atomic decrement: only succeeds if enough stock remains
            const product = await productModel.findOneAndUpdate(
                { _id: id, stock: { $gte: qty } },
                { $inc: { stock: -qty } },
                { new: true }
            );
            if (!product) {
                const exists = await productModel.findById(id);
                throw new Error(exists ? `Not enough stock for "${exists.name}"` : 'Product not found');
            }
            reserved.push({ id, qty });

            amount += product.price * qty;
            cartItems.push({
                product: {
                    _id: product._id,
                    name: product.name,
                    price: product.price,
                    image: product.images[0] && product.images[0].image
                },
                qty
            });
        }

        const order = await orderModel.create({
            user: req.user._id,
            cartItems,
            amount: Number(amount.toFixed(2)),
            status: 'pending',
            shipment: shipmentFor({createdAt:new Date()}),
            paymentMethod,
            paymentStatus: 'unpaid'
        });
        res.status(201).json({ success: true, order });
    } catch (error) {
        await Promise.all(
            reserved.map((r) => productModel.updateOne({ _id: r.id }, { $inc: { stock: r.qty } }))
        );
        res.status(400).json({ success: false, message: error.message });
    }
});

//My orders (history) - GET /api/v1/orders/me
exports.myOrders = asyncHandler(async (req, res) => {
    const orders = await orderModel.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json({ success: true, orders });
});

//Cancel my order - PUT /api/v1/order/:id/cancel  (only while unpaid and still pending)
exports.cancelMyOrder = asyncHandler(async (req, res) => {
    const order = mongoose.isValidObjectId(req.params.id) && await orderModel.findById(req.params.id);
    if (!order || String(order.user) !== String(req.user._id)) {
        return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (order.status !== 'pending' || order.paymentStatus === 'paid') {
        return res.status(400).json({ success: false, message: 'This order can no longer be cancelled' });
    }
    order.shipment=changeShipment(order,{status:'cancelled'});
    order.status = 'cancelled';
    await order.save();
    await restock(order);
    res.json({ success: true, order });
});

//Start/restart online payment - POST /api/v1/order/:id/pay
exports.startPayment = asyncHandler(async (req, res) => {
    const order = mongoose.isValidObjectId(req.params.id) && await orderModel.findById(req.params.id);
    if (!order || String(order.user) !== String(req.user._id)) {
        return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (order.paymentMethod !== 'online' || order.paymentStatus !== 'unpaid' || order.status === 'cancelled') {
        return res.status(400).json({ success: false, message: 'This order does not need payment' });
    }
    let gateway;
    try {
        gateway = await payment.createGatewayOrder(order);
    } catch (e) {
        return res.status(502).json({ success: false, message: e.message });
    }
    order.gatewayOrderId = gateway.gatewayOrderId;
    await order.save();
    res.json({ success: true, orderId: order._id, payment: gateway });
});

//Verify payment - POST /api/v1/payment/verify
// Razorpay: { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature }
// Demo gateway: { orderId, demo: true }
exports.verifyPayment = asyncHandler(async (req, res) => {
    const b = req.body || {};
    const order = mongoose.isValidObjectId(b.orderId) && await orderModel.findById(b.orderId);
    if (!order || String(order.user) !== String(req.user._id)) {
        return res.status(404).json({ success: false, message: 'Order not found' });
    }
    if (order.paymentStatus === 'paid') {
        return res.json({ success: true, order });
    }
    if (order.status === 'cancelled' || order.paymentMethod !== 'online' || !order.gatewayOrderId) {
        return res.status(400).json({ success: false, message: 'Payment cannot be completed for this order' });
    }

    let paymentId;
    if (payment.isDemo()) {
        if (!b.demo) return res.status(400).json({ success: false, message: 'Payment failed' });
        paymentId = 'demo_pay_' + Date.now();
    } else {
        const ok = b.razorpay_order_id === order.gatewayOrderId &&
            payment.verifySignature(order.gatewayOrderId, b.razorpay_payment_id, b.razorpay_signature);
        if (!ok) return res.status(400).json({ success: false, message: 'Payment verification failed' });
        paymentId = b.razorpay_payment_id;
    }
    order.paymentStatus = 'paid';
    order.paymentId = paymentId;
    if (order.status === 'pending') {
        order.shipment=changeShipment(order,{status:'processing'});
        order.status='processing';
    }
    await order.save();
    res.json({ success: true, order });
});

exports.getMyOrder=asyncHandler(async(req,res)=>{
    const order=mongoose.isValidObjectId(req.params.id) && await orderModel.findOne({_id:req.params.id,user:req.user._id});
    if(!order)return res.status(404).json({success:false,message:'Order not found'});
    res.json({success:true,order});
});
