const fs = require('fs');
const os = require('os');
const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cap4-e2e-'));
process.env.TODOS_FILE = path.join(dir, 'todos.json');
process.env.USERS_FILE = path.join(dir, 'users.json');
process.env.SESSIONS_FILE = path.join(dir, 'sessions.json');
// Seeded before the server starts: a user with a legacy todo that has no priority field (CAP-13 AC8).
const now = new Date().toISOString();
const legacyUser = {
  id: 1,
  name: 'Legacy User',
  email: 'legacy@example.com',
  password: require('crypto').createHash('sha256').update('pw12345').digest('hex'),
};
const legacyTodo = {
  id: 1,
  userId: legacyUser.id,
  title: 'Legacy todo without priority',
  description: 'Saved before priority existed',
  completed: false,
  createdAt: now,
  updatedAt: now,
};
fs.writeFileSync(process.env.TODOS_FILE, JSON.stringify([legacyTodo]));
fs.writeFileSync(process.env.USERS_FILE, JSON.stringify([legacyUser]));
fs.writeFileSync(process.env.SESSIONS_FILE, '{}');

const app = require('../../todoServer');
const port = process.env.PORT || 3100;
const server = app.listen(port, () => console.log(`E2E server on http://localhost:${port}`));

function shutdown() {
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
