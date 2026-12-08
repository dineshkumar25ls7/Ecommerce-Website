const crypto = require('crypto');

const keyId = () => process.env.RAZORPAY_KEY_ID;
const keySecret = () => process.env.RAZORPAY_KEY_SECRET;

// No Razorpay keys configured -> use the demo gateway (no real money moves)
exports.isDemo = () => !keyId() || !keySecret();
exports.currency = () => process.env.CURRENCY || 'INR';

// Creates a gateway order for an existing order document
exports.createGatewayOrder = async (order) => {
    if (exports.isDemo()) {
        return { provider: 'demo', gatewayOrderId: 'demo_' + order._id, amount: order.amount, currency: exports.currency() };
    }
    const res = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: 'Basic ' + Buffer.from(`${keyId()}:${keySecret()}`).toString('base64')
        },
        body: JSON.stringify({
            amount: Math.round(order.amount * 100), // smallest currency unit
            currency: exports.currency(),
            receipt: String(order._id)
        })
    });
    const data = await res.json();
    if (!res.ok) {
        throw new Error((data.error && data.error.description) || 'Payment gateway error');
    }
    return {
        provider: 'razorpay',
        gatewayOrderId: data.id,
        amount: order.amount,
        currency: data.currency,
        keyId: keyId()
    };
};

// Razorpay signature = HMAC_SHA256(gatewayOrderId + "|" + paymentId, secret)
exports.verifySignature = (gatewayOrderId, paymentId, signature) => {
    if (!gatewayOrderId || !paymentId || !signature) return false;
    const expected = crypto
        .createHmac('sha256', keySecret())
        .update(`${gatewayOrderId}|${paymentId}`)
        .digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(String(signature));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
};
