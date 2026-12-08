const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const { asyncHandler } = require('../utils');

const publicUser = (u) => ({ _id: u._id, name: u.name, email: u.email, role: u.role });
const signToken = (user) =>
    jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES || '7d' });

//Register - POST /api/v1/register  (always creates a normal customer)
exports.register = asyncHandler(async (req, res) => {
    const { name, email, password } = req.body || {};
    if (!name || !email || !password) {
        return res.status(400).json({ success: false, message: 'Name, email and password are required' });
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
        return res.status(400).json({ success: false, message: 'Enter a valid email' });
    }
    if (String(password).length < 6) {
        return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }
    const exists = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (exists) {
        return res.status(409).json({ success: false, message: 'An account with this email already exists' });
    }
    const user = await User.create({
        name: String(name).trim(),
        email: String(email).toLowerCase().trim(),
        password: await bcrypt.hash(String(password), 10),
        role: 'user'
    });
    res.status(201).json({ success: true, token: signToken(user), user: publicUser(user) });
});

//Login - POST /api/v1/login
exports.login = asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    const user = email && password && await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user || !(await bcrypt.compare(String(password), user.password))) {
        return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    res.json({ success: true, token: signToken(user), user: publicUser(user) });
});

//Current user - GET /api/v1/me
exports.me = (req, res) => res.json({ success: true, user: publicUser(req.user) });
