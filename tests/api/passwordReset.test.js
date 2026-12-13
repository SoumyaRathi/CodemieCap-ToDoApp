const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const request = require('supertest');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cap15-api-'));
process.env.TODOS_FILE = path.join(tmpDir, 'todos.json');
process.env.USERS_FILE = path.join(tmpDir, 'users.json');
process.env.SESSIONS_FILE = path.join(tmpDir, 'sessions.json');
process.env.PASSWORD_RESET_FILE = path.join(tmpDir, 'passwordResetTokens.json');

fs.writeFileSync(process.env.TODOS_FILE, '[]');
fs.writeFileSync(process.env.USERS_FILE, '[]');
fs.writeFileSync(process.env.SESSIONS_FILE, '{}');
fs.writeFileSync(process.env.PASSWORD_RESET_FILE, '{}');

const app = require('../../todoServer');

const GENERIC_MESSAGE = 'If an account exists, a reset link has been sent.';
const OLD_PASSWORD = 'oldPassword1';
const NEW_PASSWORD = 'newPassword1';

const readTokens = () => JSON.parse(fs.readFileSync(process.env.PASSWORD_RESET_FILE, 'utf8'));
const writeTokens = (t) => fs.writeFileSync(process.env.PASSWORD_RESET_FILE, JSON.stringify(t, null, 2));

let counter = 0;
async function createUser() {
  const email = `reset-${Date.now()}-${++counter}-${crypto.randomBytes(3).toString('hex')}@example.com`;
  await request(app).post('/signup').send({ name: 'Reset User', email, password: OLD_PASSWORD }).expect(201);
  return email;
}
const requestReset = (identifier) => request(app).post('/password-reset/request').send({ identifier });
const confirmReset = (body) => request(app).post('/password-reset/confirm').send(body);
const login = (email, password) => request(app).post('/login').send({ email, password });

// Requests a reset for a known user and returns the token read from the persistence file.
async function issueToken(email) {
  writeTokens({});
  await requestReset(email).expect(200);
  const tokens = Object.keys(readTokens());
  expect(tokens).toHaveLength(1);
  return tokens[0];
}

beforeAll(() => jest.spyOn(console, 'log').mockImplementation(() => {}));
beforeEach(() => writeTokens({}));
afterAll(() => {
  console.log.mockRestore();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('CAP-15 API: POST /password-reset/request', () => {
  test('API-AC2) existing identifier returns the generic success response', async () => {
    const email = await createUser();
    const res = await requestReset(email);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ message: GENERIC_MESSAGE });
  });

  test('API-AC2) unknown identifier returns the identical status and body (no enumeration)', async () => {
    const email = await createUser();
    const known = await requestReset(email);
    const unknown = await requestReset('nobody-' + email);
    expect(unknown.status).toBe(known.status);
    expect(unknown.body).toEqual(known.body);
    expect(Object.keys(readTokens())).toHaveLength(1);
  });

  test('API-AC2) unknown identifier does not create a token record', async () => {
    await requestReset('ghost@example.com').expect(200);
    expect(readTokens()).toEqual({});
  });

  test('API-AC2) response never contains the token or user details', async () => {
    const email = await createUser();
    const res = await requestReset(email);
    const token = Object.keys(readTokens())[0];
    expect(JSON.stringify(res.body)).not.toContain(token);
    expect(JSON.stringify(res.body)).not.toContain(email);
  });

  test('API-AC2) empty / missing / non-string identifier returns 400 with field "identifier"', async () => {
    for (const body of [{}, { identifier: '' }, { identifier: '   ' }, { identifier: 123 }]) {
      const res = await request(app).post('/password-reset/request').send(body);
      expect(res.status).toBe(400);
      expect(res.body.field).toBe('identifier');
      expect(res.body.error).toBeTruthy();
    }
  });

  test('API-AC3) request needs no authentication', async () => {
    const email = await createUser();
    await request(app).post('/password-reset/request').send({ identifier: email }).expect(200);
  });

  test('API-AC3) creates a token record that is unused and expires in the future (about 30 minutes)', async () => {
    const email = await createUser();
    const before = Date.now();
    const token = await issueToken(email);
    const record = readTokens()[token];
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(record.usedAt).toBeNull();
    const ttl = new Date(record.expiresAt).getTime() - before;
    expect(ttl).toBeGreaterThan(29 * 60 * 1000);
    expect(ttl).toBeLessThanOrEqual(30 * 60 * 1000 + 5000);
    const users = JSON.parse(fs.readFileSync(process.env.USERS_FILE, 'utf8'));
    expect(users.find(u => u.id === record.userId).email).toBe(email);
  });

  test('API-AC3) each request generates a distinct token', async () => {
    const email = await createUser();
    await requestReset(email).expect(200);
    await requestReset(email).expect(200);
    expect(Object.keys(readTokens())).toHaveLength(2);
  });

  test('API-AC3) reset URL with the token is written to the server log (email delivery is simulated)', async () => {
    const email = await createUser();
    writeTokens({});
    console.log.mockClear();
    await requestReset(email).expect(200);
    const token = Object.keys(readTokens())[0];
    const logged = console.log.mock.calls.map(c => c.join(' ')).join('\n');
    expect(logged).toContain(`/?resetToken=${token}`);
  });

  test('API-AC3) pruning removes expired tokens but keeps records with missing/invalid expiresAt', async () => {
    const email = await createUser();
    writeTokens({
      expired: { userId: 1, expiresAt: '2000-01-01T00:00:00.000Z', usedAt: null },
      noExpiry: { userId: 1, usedAt: null },
      nullExpiry: { userId: 1, expiresAt: null, usedAt: null },
      badExpiry: { userId: 1, expiresAt: 'not-a-date', usedAt: null },
    });
    await requestReset(email).expect(200);
    const keys = Object.keys(readTokens());
    expect(keys).not.toContain('expired');
    expect(keys).toEqual(expect.arrayContaining(['noExpiry', 'nullExpiry', 'badExpiry']));
  });
});

describe('CAP-15 API: POST /password-reset/confirm validation', () => {
  test('API-AC4/5) missing token returns 400 with field "token"', async () => {
    const res = await confirmReset({ newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body.field).toBe('token');
  });

  test('API-AC4/5) missing newPassword returns 400 with field "newPassword"', async () => {
    const res = await confirmReset({ token: 'abc', confirmPassword: NEW_PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body.field).toBe('newPassword');
  });

  test('API-AC4/5) missing confirmPassword returns 400 with field "confirmPassword"', async () => {
    const res = await confirmReset({ token: 'abc', newPassword: NEW_PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body.field).toBe('confirmPassword');
  });

  test('API-AC5) mismatched password and confirmPassword returns a clear field-level error and keeps the token usable', async () => {
    const email = await createUser();
    const token = await issueToken(email);
    const res = await confirmReset({ token, newPassword: NEW_PASSWORD, confirmPassword: 'different123' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Passwords do not match.', field: 'confirmPassword' });
    expect(readTokens()[token].usedAt).toBeNull();
    await login(email, OLD_PASSWORD).expect(200);
  });

  test('API-AC5) password policy: shorter than 8 characters is rejected with field "newPassword"', async () => {
    const email = await createUser();
    const token = await issueToken(email);
    const res = await confirmReset({ token, newPassword: 'short1', confirmPassword: 'short1' });
    expect(res.status).toBe(400);
    expect(res.body.field).toBe('newPassword');
    expect(res.body.error).toMatch(/at least 8/);
    expect(readTokens()[token].usedAt).toBeNull();
  });

  test('API-AC5) non-string passwords are rejected with 400', async () => {
    const email = await createUser();
    const token = await issueToken(email);
    const res = await confirmReset({ token, newPassword: 12345678, confirmPassword: 12345678 });
    expect(res.status).toBe(400);
    expect(res.body.field).toBe('newPassword');
  });
});

describe('CAP-15 API: POST /password-reset/confirm token handling', () => {
  test('API-AC6) unknown token is rejected with an unambiguous error', async () => {
    const res = await confirmReset({ token: 'does-not-exist', newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid or expired token.');
    expect(res.body.field).toBe('token');
  });

  test('API-AC6) prototype-key tokens ("__proto__", "constructor") are treated as invalid', async () => {
    for (const token of ['__proto__', 'constructor', 'toString']) {
      const res = await confirmReset({ token, newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid or expired token.');
    }
  });

  test('API-AC6) expired token is rejected with "Token expired." and the password is unchanged', async () => {
    const email = await createUser();
    const token = await issueToken(email);
    const tokens = readTokens();
    tokens[token].expiresAt = new Date(Date.now() - 1000).toISOString();
    writeTokens(tokens);
    const res = await confirmReset({ token, newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Token expired.');
    expect(res.body.field).toBe('token');
    expect(readTokens()[token].usedAt).toBeNull();
    await login(email, OLD_PASSWORD).expect(200);
    await login(email, NEW_PASSWORD).expect(401);
  });

  test('API-AC6) token record without expiresAt is rejected as expired (not accepted)', async () => {
    const email = await createUser();
    const token = await issueToken(email);
    const tokens = readTokens();
    delete tokens[token].expiresAt;
    writeTokens(tokens);
    const res = await confirmReset({ token, newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Token expired.');
  });

  test('API-AC6) token whose user no longer exists is rejected as invalid', async () => {
    writeTokens({ orphan: { userId: 999999, expiresAt: new Date(Date.now() + 60000).toISOString(), usedAt: null } });
    const res = await confirmReset({ token: 'orphan', newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid or expired token.');
  });
});

describe('CAP-15 API: successful reset', () => {
  test('API-AC3/AC7) valid token updates the password, marks the token used, and the token is single-use', async () => {
    const email = await createUser();
    const token = await issueToken(email);
    const ok = await confirmReset({ token, newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ message: 'Password updated.' });
    expect(new Date(readTokens()[token].usedAt).getTime()).not.toBeNaN();

    const again = await confirmReset({ token, newPassword: 'anotherPass99', confirmPassword: 'anotherPass99' });
    expect(again.status).toBe(400);
    expect(again.body.error).toBe('Token already used.');
    await login(email, 'anotherPass99').expect(401);
    await login(email, NEW_PASSWORD).expect(200);
  });

  test('API-AC7) after reset the user logs in with the NEW password and not with the OLD one', async () => {
    const email = await createUser();
    await login(email, OLD_PASSWORD).expect(200);
    const token = await issueToken(email);
    await confirmReset({ token, newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD }).expect(200);
    const newLogin = await login(email, NEW_PASSWORD);
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.token).toBeTruthy();
    const oldLogin = await login(email, OLD_PASSWORD);
    expect(oldLogin.status).toBe(401);
  });

  test('API-AC7) existing sessions of the user are invalidated; other users keep theirs', async () => {
    const email = await createUser();
    const other = await createUser();
    const session = (await login(email, OLD_PASSWORD).expect(200)).body.token;
    const otherSession = (await login(other, OLD_PASSWORD).expect(200)).body.token;
    await request(app).get('/todos').set('Authorization', session).expect(200);

    const token = await issueToken(email);
    await confirmReset({ token, newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD }).expect(200);

    await request(app).get('/todos').set('Authorization', session).expect(401);
    await request(app).get('/todos').set('Authorization', otherSession).expect(200);
  });

  test('API-AC7) resetting one user does not change another user\'s password', async () => {
    const email = await createUser();
    const other = await createUser();
    const token = await issueToken(email);
    await confirmReset({ token, newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD }).expect(200);
    await login(other, OLD_PASSWORD).expect(200);
  });

  test('API-AC3) the confirm endpoint needs no authentication (no Authorization header sent)', async () => {
    const email = await createUser();
    const token = await issueToken(email);
    const res = await request(app).post('/password-reset/confirm')
      .send({ token, newPassword: NEW_PASSWORD, confirmPassword: NEW_PASSWORD });
    expect(res.status).toBe(200);
  });
});
