const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    cartItems: [
        {
            product: {
                _id: mongoose.Schema.Types.ObjectId,
                name: String,
                price: Number,
                image: String
            },
            qty: Number
        }
    ],
    amount: Number,
    status: {
        type: String,
        enum: ['pending', 'processing', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'],
        default: 'pending'
    },
    paymentMethod: { type: String, enum: ['cod', 'online'], default: 'cod' },
    paymentStatus: { type: String, enum: ['unpaid', 'paid', 'refund_pending'], default: 'unpaid' },
    shipment: mongoose.Schema.Types.Mixed,
    paymentId: String,
    gatewayOrderId: String,
    createdAt: { type: Date, default: Date.now }
}, {optimisticConcurrency:true});

module.exports = mongoose.model('Order', orderSchema);
