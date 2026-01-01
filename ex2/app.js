require('dotenv').config();

const express = require('express');
const bodyParser = require('body-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mysql = require('mysql2');

const app = express();
app.use(bodyParser.json());

/* =======================
   CONFIG
======================= */
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret';

const DB_CONFIG = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'jwt_auth',
};

/* =======================
   MYSQL CONNECTION
======================= */
const db = mysql.createConnection(DB_CONFIG);

db.connect((err) => {
    if (err) {
        console.error('Database connection failed:', err.stack);
        return;
    }
    console.log('Connected to MySQL database.');
});

/* =======================
   QUERY HELPER
======================= */
const query = (sql, values) =>
    new Promise((resolve, reject) => {
        db.query(sql, values, (err, results) => {
            if (err) return reject(err);
            resolve(results);
        });
    });

/* =======================
   AUTH MIDDLEWARE
======================= */
const verifyToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ message: 'Access token required' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded; // chứa id, username, role
        next();
    } catch (err) {
        return res.status(403).json({ message: 'Invalid or expired token' });
    }
};

const requireAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({
            message: 'Access denied. Admin only.'
        });
    }
    next();
};


/* =======================
   ROUTES
======================= */
app.get('/', (req, res) => {
    res.send('<h1>Welcome to the application!</h1>');
});

//Register
app.post('/register', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res
            .status(400)
            .json({ message: 'Username and password are required' });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        await query(
            'INSERT INTO users (username, password, role) VALUES (?, ?, ?)',
            [username, hashedPassword, 'user']
        );


        res.status(201).json({ message: 'User registered successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Error registering user' });
    }
});

// Login
app.post('/login', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ message: 'Username and password are required' });
    }

    try {
        const users = await query(
            'SELECT * FROM users WHERE username = ?',
            [username]
        );

        const user = users[0];
        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        // LẤY LOGIN TIME & LOGIN ADDRESS
        const loginTime = new Date();
        const loginAddress =
            req.headers['x-forwarded-for']?.split(',')[0] ||
            req.socket.remoteAddress;


        // TẠO JWT CHỨA THÔNG TIN 
        const token = jwt.sign(
            {
                id: user.id,
                username: user.username,
                role: user.role,         
                loginTime,
                loginAddress
            },
            JWT_SECRET,
            { expiresIn: '1h' }
        );

        // LƯU TOKEN + INFO VÀO DATABASE
        await query(
            `INSERT INTO tokens (user_id, token, login_time, login_address)
             VALUES (?, ?, ?, ?)`,
            [user.id, token, loginTime, loginAddress]
        );

        res.status(200).json({
            message: 'Login successful',
            token
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Error logging in' });
    }
});

// Verify
app.get('/verify', async (req, res) => {
    const { token } = req.query;

    if (!token) {
        return res.status(400).json({ message: 'Token is required' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        res.status(200).json({ message: 'Token is valid', decoded });
    } catch (err) {
        res.status(401).json({ message: 'Invalid or expired token' });
    }
});

// Logout
app.post('/logout', async (req, res) => {
    const { token } = req.body;

    if (!token) {
        return res.status(400).json({ message: 'Token is required' });
    }

    try {
        await query('DELETE FROM tokens WHERE token = ?', [token]);
        res.status(200).json({ message: 'Logout successful' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Error logging out' });
    }
});

app.get('/admin', verifyToken, requireAdmin, (req, res) => {
    res.json({
        message: 'Welcome Admin!',
        admin: req.user.username
    });
});


/* =======================
   SERVER
======================= */
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});