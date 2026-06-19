const rateLimit = require('express-rate-limit');

// Custom handler for 429 errors
const limitHandler = (req, res, next, options) => {
  res.status(options.statusCode).json({
    message: options.message,
    statusCode: options.statusCode,
  });
};

// Rate limiter for Auth routes (register, login)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 requests per windowMs
  message: 'Too many requests. Please try again after 15 minutes.',
  statusCode: 429,
  handler: limitHandler,
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});

// Rate limiter for Chat routes
const chatLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 30, // Limit each IP to 30 requests per windowMs
  message: 'Too many messages sent. Please slow down.',
  statusCode: 429,
  handler: limitHandler,
  standardHeaders: true,
  legacyHeaders: false,
});

// General rate limiter for all other API routes
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP. Please try again later.',
  statusCode: 429,
  handler: limitHandler,
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = {
  authLimiter,
  chatLimiter,
  generalLimiter,
};
