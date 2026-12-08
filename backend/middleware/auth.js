const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const { asyncHandler } = require('../utils');

// Requires "Authorization: Bearer <token>"
exports.protect = asyncHandler(async (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
        return res.status(401).json({ success: false, message: 'Please log in first' });
    }
    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (e) {
        return res.status(401).json({ success: false, message: 'Session expired, please log in again' });
    }
    const user = await User.findById(decoded.id);
    if (!user) {
        return res.status(401).json({ success: false, message: 'User no longer exists' });
    }
    req.user = user;
    next();
});

exports.adminOnly = (req, res, next) => {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Admin access only' });
    }
    next();
};
