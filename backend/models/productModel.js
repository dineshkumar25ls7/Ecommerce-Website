const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    description: String,
    ratings: { type: Number, default: 0 },
    images: [
        {
            image: String
        }
    ],
    category: String,
    seller: String,
    stock: { type: Number, required: true, min: 0, default: 0 },
    numOfReviews: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Product', productSchema);
