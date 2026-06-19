const db = require('./src/db');

async function check() {
  try {
    const res = await db.query('SELECT id, email, username, created_at FROM users');
    console.log(`Registered users count: ${res.rows.length}`);
    console.log('Users list:', res.rows);
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    process.exit();
  }
}

check();
