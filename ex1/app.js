require('dotenv').config(); // Đọc các biến môi trường từ file .env
const express = require('express');
const passport = require('passport');
const session = require('express-session');
const GitHubStrategy = require('passport-github2').Strategy;

const app = express();

// Lấy thông tin từ file .env
const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID;
const GITHUB_CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET;

// Sử dụng passport và cấu hình chiến lược GitHub
passport.use(new GitHubStrategy({
    clientID: GITHUB_CLIENT_ID,
    clientSecret: GITHUB_CLIENT_SECRET,
    callbackURL: 'http://localhost:3000/auth/github/callback',
},
    (accessToken, refreshToken, profile, done) => {
        // Lưu thông tin người dùng vào session
        return done(null, profile);
    }));

// Serializing and deserializing the user
passport.serializeUser((user, done) => {
    done(null, user);
});
passport.deserializeUser((user, done) => {
    done(null, user);
});

// Cấu hình session
app.use(session({
    secret: 'secret', // Đặt mật khẩu session
    resave: false,
    saveUninitialized: true
}));

// Khởi tạo passport và session
app.use(passport.initialize());
app.use(passport.session());

// Trang chủ với liên kết đăng nhập qua GitHub
app.get('/', (req, res) => {
    res.send('<h1>Welcome</h1><a href="/auth/github">Login with GitHub</a>');
});

// Endpoint để chuyển hướng người dùng đến GitHub để đăng nhập
app.get('/auth/github', passport.authenticate('github', { scope: ['user:email'] }));

// Callback URL từ GitHub sau khi người dùng đăng nhập thành công
app.get('/auth/github/callback', passport.authenticate('github', { failureRedirect: '/' }), (req, res) => {
    res.redirect('/profile'); // Sau khi đăng nhập thành công, chuyển hướng đến /profile
});

// Hiển thị thông tin người dùng sau khi đăng nhập thành công
app.get('/profile', (req, res) => {
    if (!req.isAuthenticated()) {
        return res.redirect('/');
    }
    res.send('<h1>Profile</h1><pre>' + JSON.stringify(req.user, null, 2) + '</pre>');
});

// Lắng nghe trên cổng 3000
app.listen(3000, () => {
    console.log('Server running on http://localhost:3000');
});
