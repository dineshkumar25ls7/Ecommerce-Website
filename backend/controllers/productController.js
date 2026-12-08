const ProductModel = require('../models/productModel');

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

//Get Products API - /api/v1/products?keyword=&category=
exports.getProducts = async (req, res) => {
    try {
        const query = {};
        if (req.query.keyword) {
            query.name = { $regex: escapeRegex(String(req.query.keyword)), $options: 'i' };
        }
        if (req.query.category) {
            query.category = String(req.query.category);
        }
        const products = await ProductModel.find(query);
        res.json({ success: true, products });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Unable to fetch products' });
    }
};

//Get Single Product API - /api/v1/product/:id
exports.getSingleProduct = async (req, res) => {
    try {
        const product = await ProductModel.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ success: false, message: 'Product not found' });
        }
        res.json({ success: true, product });
    } catch (error) {
        res.status(404).json({ success: false, message: 'Unable to get Product with that ID' });
    }
};
