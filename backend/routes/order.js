const express = require('express');
const router = express.Router();
const { getMyOrder, createOrder, myOrders, cancelMyOrder, startPayment, verifyPayment } = require('../controllers/orderController');
const { protect } = require('../middleware/auth');

router.get('/order/:id', protect, getMyOrder);
router.post('/order', protect, createOrder);
router.get('/orders/me', protect, myOrders);
router.put('/order/:id/cancel', protect, cancelMyOrder);
router.post('/order/:id/pay', protect, startPayment);
router.post('/payment/verify', protect, verifyPayment);

module.exports = router;
