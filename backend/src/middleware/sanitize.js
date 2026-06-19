const sanitizeInput = (req, res, next) => {
  // 1. Validate Content-Type is application/json for write requests with a body
  if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    const contentLength = req.headers['content-length'];
    if (contentLength && contentLength !== '0') {
      const contentType = req.headers['content-type'];
      if (!contentType || !contentType.includes('application/json')) {
        return res.status(400).json({ message: 'Content-Type must be application/json' });
      }
    }
  }

  // 2. Sanitize helper to recursively trim strings and remove null bytes
  const sanitizeValue = (val) => {
    if (typeof val === 'string') {
      // Remove null bytes and trim
      return val.replace(/\0/g, '').trim();
    }
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      const sanitizedObj = {};
      for (const key in val) {
        if (Object.prototype.hasOwnProperty.call(val, key)) {
          sanitizedObj[key] = sanitizeValue(val[key]);
        }
      }
      return sanitizedObj;
    }
    if (Array.isArray(val)) {
      return val.map(sanitizeValue);
    }
    return val;
  };

  if (req.body) {
    req.body = sanitizeValue(req.body);
  }
  next();
};

module.exports = {
  sanitizeInput,
};
