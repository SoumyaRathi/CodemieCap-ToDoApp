const fs = require('fs');
const os = require('os');
const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cap4-e2e-'));
process.env.TODOS_FILE = path.join(dir, 'todos.json');
process.env.USERS_FILE = path.join(dir, 'users.json');
process.env.SESSIONS_FILE = path.join(dir, 'sessions.json');
process.env.PASSWORD_RESET_FILE = path.join(os.tmpdir(), 'cap15-e2e-passwordResetTokens.json');
fs.writeFileSync(process.env.TODOS_FILE, '[]');
fs.writeFileSync(process.env.USERS_FILE, '[]');
fs.writeFileSync(process.env.SESSIONS_FILE, '{}');
fs.writeFileSync(process.env.PASSWORD_RESET_FILE, '{}');

const app = require('../../todoServer');
const port = process.env.PORT || 3100;
const server = app.listen(port, () => console.log(`E2E server on http://localhost:${port}`));

function shutdown() {
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
  fs.rmSync(process.env.PASSWORD_RESET_FILE, { force: true });
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
