const express = require('express');
const router = express.Router();
const db = require('../db');
const { authMiddleware } = require('../middleware/auth');

// Apply auth middleware to all routes in this router
router.use(authMiddleware);

// Helper to check if a chat belongs to the logged-in user
const verifyChatOwnership = async (chatId, userId) => {
  const result = await db.query(
    'SELECT id FROM chats WHERE id = $1 AND user_id = $2',
    [chatId, userId]
  );
  return result.rows.length > 0;
};

// 1. GET /chats - Get all chats with message count for the user
router.get('/', async (req, res) => {
  try {
    const userId = req.user.userId;
    const query = `
      SELECT c.id, c.title, c.model, c.created_at AS "createdAt", c.updated_at AS "updatedAt",
             COUNT(m.id)::int AS "messageCount"
      FROM chats c
      LEFT JOIN messages m ON c.id = m.chat_id
      WHERE c.user_id = $1
      GROUP BY c.id
      ORDER BY c.updated_at DESC
    `;
    const result = await db.query(query, [userId]);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching chats:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 2. POST /chats - Create a new chat
router.post('/', async (req, res) => {
  try {
    const userId = req.user.userId;
    const { title = 'New Chat', model } = req.body;

    if (!model || typeof model !== 'string') {
      return res.status(400).json({ message: 'AI model name is required' });
    }

    const query = `
      INSERT INTO chats (user_id, title, model)
      VALUES ($1, $2, $3)
      RETURNING id, title, model, created_at AS "createdAt", updated_at AS "updatedAt"
    `;
    const result = await db.query(query, [userId, title, model]);
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error creating chat:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 3. DELETE /chats/:chatId - Delete a chat
router.delete('/:chatId', async (req, res) => {
  try {
    const userId = req.user.userId;
    const { chatId } = req.params;

    const isOwner = await verifyChatOwnership(chatId, userId);
    if (!isOwner) {
      return res.status(404).json({ message: 'Chat not found' });
    }

    await db.query('DELETE FROM chats WHERE id = $1', [chatId]);
    res.json({ message: 'Chat deleted' });
  } catch (err) {
    console.error('Error deleting chat:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 4. PATCH /chats/:chatId/title - Update chat title
router.patch('/:chatId/title', async (req, res) => {
  try {
    const userId = req.user.userId;
    const { chatId } = req.params;
    const { title } = req.body;

    if (!title || typeof title !== 'string' || title.trim() === '') {
      return res.status(400).json({ message: 'Valid chat title is required' });
    }

    const isOwner = await verifyChatOwnership(chatId, userId);
    if (!isOwner) {
      return res.status(404).json({ message: 'Chat not found' });
    }

    const query = `
      UPDATE chats 
      SET title = $1, updated_at = NOW() 
      WHERE id = $2
      RETURNING id, title, model, created_at AS "createdAt", updated_at AS "updatedAt"
    `;
    const result = await db.query(query, [title.trim(), chatId]);
    res.json(result.rows[0]);
  } catch (err) {
    console.error('Error updating chat title:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 5. GET /chats/:chatId/messages - Get all messages for a chat
router.get('/:chatId/messages', async (req, res) => {
  try {
    const userId = req.user.userId;
    const { chatId } = req.params;

    const isOwner = await verifyChatOwnership(chatId, userId);
    if (!isOwner) {
      return res.status(404).json({ message: 'Chat not found' });
    }

    const query = `
      SELECT id, role, content, created_at AS "createdAt"
      FROM messages
      WHERE chat_id = $1
      ORDER BY created_at ASC
    `;
    const result = await db.query(query, [chatId]);
    res.json(result.rows);
  } catch (err) {
    console.error('Error fetching messages:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 6. POST /chats/:chatId/messages - Save a message to a chat
router.post('/:chatId/messages', async (req, res) => {
  try {
    const userId = req.user.userId;
    const { chatId } = req.params;
    const { role, content } = req.body;

    if (!role || !['user', 'assistant'].includes(role)) {
      return res.status(400).json({ message: "Role must be 'user' or 'assistant'" });
    }

    if (!content || typeof content !== 'string' || content.trim() === '') {
      return res.status(400).json({ message: 'Message content cannot be empty' });
    }

    if (content.length > 500000) {
      return res.status(400).json({ message: 'Message content cannot exceed 500000 characters' });
    }

    const isOwner = await verifyChatOwnership(chatId, userId);
    if (!isOwner) {
      return res.status(404).json({ message: 'Chat not found' });
    }

    // Insert message
    const insertQuery = `
      INSERT INTO messages (chat_id, role, content)
      VALUES ($1, $2, $3)
      RETURNING id, role, content, created_at AS "createdAt"
    `;
    const result = await db.query(insertQuery, [chatId, role, content.trim()]);

    // Update chat updated_at
    await db.query(
      'UPDATE chats SET updated_at = NOW() WHERE id = $1',
      [chatId]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Error saving message:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

module.exports = router;
