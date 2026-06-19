const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middleware/auth');
const { chatLimiter } = require('../middleware/rateLimit');

let modelsCache = null;
let cacheExpiry = 0;
const CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes

let currentKeyIndex = 0;

const apiKeys = [
  process.env.OPENROUTER_API_KEY,
  process.env.ANTIGRAVITY_API_KEY
].filter(Boolean);

const getActiveApiKey = (customApiKey) => {
  if (customApiKey && customApiKey.trim()) return customApiKey.trim();
  return apiKeys[currentKeyIndex % apiKeys.length] || process.env.ANTIGRAVITY_API_KEY;
};

const rotateApiKey = () => {
  if (apiKeys.length > 1) {
    currentKeyIndex = (currentKeyIndex + 1) % apiKeys.length;
    console.log(`[API Key Rotation] Rotated to key index: ${currentKeyIndex} (${currentKeyIndex + 1} of ${apiKeys.length})`);
  }
};

// GET /models - Fetch available models
router.get('/models', authMiddleware, async (req, res) => {
  try {
    const customApiKey = req.headers['x-custom-api-key'];
    const now = Date.now();
    if (!customApiKey && modelsCache && now < cacheExpiry) {
      return res.json(modelsCache);
    }

    const baseUrl = process.env.ANTIGRAVITY_BASE_URL || 'https://api.openai.com/v1';
    let attempts = 0;
    const maxAttempts = customApiKey ? 1 : apiKeys.length;

    let response;
    let apiKey;

    while (attempts < maxAttempts) {
      apiKey = getActiveApiKey(customApiKey);
      if (!apiKey) {
        return res.status(500).json({ message: 'API key is not configured on the server.' });
      }

      response = await fetch(`${baseUrl}/models`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
        },
      });

      if (response.status === 429 && !customApiKey) {
        console.log(`[GET /models] Key index ${currentKeyIndex} rate limited (429). Rotating key...`);
        rotateApiKey();
        attempts++;
      } else {
        break;
      }
    }

    if (!response.ok) {
      console.error('Antigravity API /models returned error:', response.status);
      return res.status(502).json({ message: 'Failed to retrieve models from AI provider.' });
    }

    const data = await response.json();
    
    // If using OpenRouter, filter for free models and exclude non-working/rate-limited models
    if (baseUrl.includes('openrouter.ai') && data.data) {
      const excludedSubstrings = [
        'nemotron-3.5-content-safety',
        'laguna-m.1',
        'gemma-4-26b',
        'gemma-4-31b',
        'nemotron-3-super-120b',
        'lfm-2.5-1.2b',
        'nemotron-3-nano-30b',
        'nemotron-nano-12b',
        'qwen3-next-80b',
        'nemotron-nano-9b'
      ];
      data.data = data.data.filter(model => {
        if (!model.id || !model.id.endsWith(':free')) return false;
        const idLower = model.id.toLowerCase();
        return !excludedSubstrings.some(sub => idLower.includes(sub));
      });
    }

    if (!customApiKey) {
      modelsCache = data;
      cacheExpiry = now + CACHE_DURATION_MS;
      res.json(modelsCache);
    } else {
      res.json(data);
    }
  } catch (err) {
    console.error('Fetch models error:', err);
    res.status(500).json({ message: 'Internal server error.' });
  }
});

// POST /completions - Secure chat completion proxy
// Enforce route-specific 50kb body size limit
router.post(
  '/completions',
  express.json({ limit: '1mb' }),
  authMiddleware,
  chatLimiter,
  async (req, res) => {
    try {
      const { messages, model, stream = false } = req.body;
      const userId = req.user.userId;

      // Input Validation
      if (!messages || !Array.isArray(messages)) {
        return res.status(400).json({ message: 'messages must be an array.' });
      }

      if (messages.length > 50) {
        return res.status(400).json({ message: 'Too many messages. Maximum allowed is 50.' });
      }

      for (const msg of messages) {
        if (!msg.role || !['user', 'assistant', 'system'].includes(msg.role)) {
          return res.status(400).json({ message: 'Each message must have a valid role: user, assistant, or system.' });
        }
        if (typeof msg.content !== 'string') {
          return res.status(400).json({ message: 'Message content must be a string.' });
        }
        if (msg.content.length > 500000) {
          return res.status(400).json({ message: 'Message content is too long. Max 500000 characters per message.' });
        }
      }

      if (!model || typeof model !== 'string') {
        return res.status(400).json({ message: 'Valid model name is required.' });
      }

      // Log request
      console.log(`[Chat Completion] User: ${userId} | Model: ${model} | Stream: ${stream}`);

      const customApiKey = req.headers['x-custom-api-key'];
      const baseUrl = process.env.ANTIGRAVITY_BASE_URL || 'https://api.openai.com/v1';
      
      let attempts = 0;
      const maxAttempts = customApiKey ? 1 : apiKeys.length;

      let response;
      let apiKey;

      while (attempts < maxAttempts) {
        apiKey = getActiveApiKey(customApiKey);
        if (!apiKey) {
          return res.status(500).json({ message: 'AI API Key not configured on the server.' });
        }

        response = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages,
            stream,
          }),
        });

        if (response.status === 429 && !customApiKey) {
          console.log(`[POST /completions] Key index ${currentKeyIndex} rate limited (429). Rotating key...`);
          rotateApiKey();
          attempts++;
        } else {
          break;
        }
      }

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Antigravity API returned error status:', response.status, errorText);
        let providerError = 'Bad Gateway: Error from AI provider.';
        try {
          const parsed = JSON.parse(errorText);
          if (parsed.error?.message) {
            providerError = parsed.error.message;
          } else if (parsed.message) {
            providerError = parsed.message;
          }
        } catch (e) {}
        return res.status(response.status).json({ message: providerError });
      }

      if (stream) {
        // Configure Server-Sent Events headers
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders();

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        
        let clientDisconnected = false;
        req.on('close', () => {
          clientDisconnected = true;
        });

        while (true) {
          const { done, value } = await reader.read();
          if (done || clientDisconnected) {
            break;
          }
          const chunk = decoder.decode(value, { stream: true });
          res.write(chunk);
        }

        res.end();
      } else {
        const data = await response.json();
        res.json(data);
      }
    } catch (err) {
      console.error('Completions proxy error:', err);
      if (!res.headersSent) {
        res.status(500).json({ message: 'Internal server error.' });
      }
    }
  }
);

module.exports = router;
