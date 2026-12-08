const express = require('express');
const router = express.Router();
const admin = require('../controllers/adminController');
const { protect, adminOnly } = require('../middleware/auth');

router.use(protect, adminOnly);
router.get('/stats', admin.stats);
router.post('/product', admin.createProduct);
router.put('/product/:id', admin.updateProduct);
router.delete('/product/:id', admin.deleteProduct);
router.get('/orders', admin.listOrders);
router.put('/order/:id', admin.updateOrderStatus);

module.exports = router;
