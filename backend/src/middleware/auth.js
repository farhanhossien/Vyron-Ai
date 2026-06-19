const jwt = require('jsonwebtoken');

// In-memory token blocklist for invalidated tokens (e.g. after logout)
// In production, this should ideally be in Redis, but an in-memory Set works for this monorepo project.
const tokenBlocklist = new Set();

const authMiddleware = (req, res, next) => {
  let token = null;

  // 1. Check Authorization header
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  }

  // 2. Fallback to HttpOnly cookie "accessToken"
  if (!token && req.cookies && req.cookies.accessToken) {
    token = req.cookies.accessToken;
  }

  if (!token) {
    return res.status(401).json({ message: 'Unauthorized: No token provided' });
  }

  // Check if token is in blocklist
  if (tokenBlocklist.has(token)) {
    return res.status(401).json({ message: 'Unauthorized: Token is no longer valid' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
    };
    req.token = token; // Store raw token for possible manual blacklisting
    next();
  } catch (err) {
    console.error('JWT Verification error:', err.message);
    return res.status(401).json({ message: 'Unauthorized: Invalid or expired token' });
  }
};

module.exports = {
  authMiddleware,
  tokenBlocklist,
};
