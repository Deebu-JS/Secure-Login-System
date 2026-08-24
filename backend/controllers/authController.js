const bcrypt = require('bcrypt');
const { authenticator } = require('otplib');
const qrcode = require('qrcode');
const db = require('../db/database');

const register = async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  try {
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    const stmt = db.prepare('INSERT INTO users (username, password) VALUES (?, ?)');
    const info = stmt.run(username, hashedPassword);

    req.session.userId = info.lastInsertRowid;
    req.session.username = username;

    res.status(201).json({ message: 'User registered successfully', userId: info.lastInsertRowid });
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      res.status(409).json({ error: 'Username already exists' });
    } else {
      res.status(500).json({ error: 'Database error' });
    }
  }
};

const login = async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  try {
    const stmt = db.prepare('SELECT * FROM users WHERE username = ?');
    const user = stmt.get(username);

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (user.isTwoFactorEnabled) {
      // Don't fully log them in yet. Set a temporary session flag.
      req.session.pending2faUserId = user.id;
      return res.json({ requires2fa: true });
    }

    req.session.userId = user.id;
    req.session.username = user.username;
    res.json({ message: 'Logged in successfully', user: { id: user.id, username: user.username } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
};

const logout = (req, res) => {
  req.session.destroy(err => {
    if (err) {
      return res.status(500).json({ error: 'Could not log out' });
    }
    res.clearCookie('connect.sid');
    res.json({ message: 'Logged out successfully' });
  });
};

const setup2fa = async (req, res) => {
  try {
    const stmt = db.prepare('SELECT * FROM users WHERE id = ?');
    const user = stmt.get(req.session.userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(user.username, 'Secure Login System', secret);

    const updateStmt = db.prepare('UPDATE users SET twoFactorSecret = ? WHERE id = ?');
    updateStmt.run(secret, user.id);

    qrcode.toDataURL(otpauthUrl, (err, imageUrl) => {
      if (err) {
        return res.status(500).json({ error: 'Error generating QR code' });
      }
      res.json({ secret, qrCodeUrl: imageUrl });
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
};

const verify2faSetup = (req, res) => {
  const { token } = req.body;
  const stmt = db.prepare('SELECT * FROM users WHERE id = ?');
  const user = stmt.get(req.session.userId);

  if (!user || !user.twoFactorSecret) {
    return res.status(400).json({ error: '2FA not setup properly' });
  }

  const isValid = authenticator.verify({ token, secret: user.twoFactorSecret });

  if (isValid) {
    const updateStmt = db.prepare('UPDATE users SET isTwoFactorEnabled = 1 WHERE id = ?');
    updateStmt.run(user.id);
    res.json({ message: '2FA enabled successfully' });
  } else {
    res.status(400).json({ error: 'Invalid token' });
  }
};

const verify2faLogin = (req, res) => {
  const { token } = req.body;
  if (!req.session.pending2faUserId) {
    return res.status(400).json({ error: 'No pending 2FA authentication' });
  }

  const stmt = db.prepare('SELECT * FROM users WHERE id = ?');
  const user = stmt.get(req.session.pending2faUserId);

  const isValid = authenticator.verify({ token, secret: user.twoFactorSecret });

  if (isValid) {
    req.session.userId = user.id;
    req.session.username = user.username;
    req.session.pending2faUserId = null;
    res.json({ message: 'Logged in successfully', user: { id: user.id, username: user.username } });
  } else {
    res.status(400).json({ error: 'Invalid token' });
  }
};

const me = (req, res) => {
  if (req.session.userId) {
    const stmt = db.prepare('SELECT id, username, isTwoFactorEnabled FROM users WHERE id = ?');
    const user = stmt.get(req.session.userId);
    res.json({ user });
  } else {
    res.status(401).json({ error: 'Not authenticated' });
  }
};

module.exports = {
  register,
  login,
  logout,
  setup2fa,
  verify2faSetup,
  verify2faLogin,
  me
};
