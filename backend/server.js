const express = require('express');
const session = require('express-session');
const cors = require('cors');
const authController = require('./controllers/authController');
const { isAuthenticated } = require('./middleware/authMiddleware');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: 'http://localhost:5173', // Vite default port
  credentials: true
}));
app.use(express.json());
app.use(session({
  secret: 'super-secure-secret-key-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 1000 * 60 * 60 * 24 // 1 day
  }
}));

// Routes
app.post('/api/auth/register', authController.register);
app.post('/api/auth/login', authController.login);
app.post('/api/auth/logout', authController.logout);
app.post('/api/auth/verify-2fa-login', authController.verify2faLogin);
app.get('/api/auth/me', authController.me);

// Protected Routes
app.post('/api/auth/setup-2fa', isAuthenticated, authController.setup2fa);
app.post('/api/auth/verify-2fa-setup', isAuthenticated, authController.verify2faSetup);

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});
