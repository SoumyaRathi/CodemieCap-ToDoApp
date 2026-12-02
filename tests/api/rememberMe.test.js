const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cap7-api-'));
process.env.TODOS_FILE = path.join(tmpDir, 'todos.json');
process.env.USERS_FILE = path.join(tmpDir, 'users.json');
process.env.SESSIONS_FILE = path.join(tmpDir, 'sessions.json');
fs.writeFileSync(process.env.TODOS_FILE, '[]');
fs.writeFileSync(process.env.USERS_FILE, '[]');
fs.writeFileSync(process.env.SESSIONS_FILE, '{}');

const app = require('../../todoServer');

const PASSWORD = 'pw12345';
const COOKIE = 'auth_session';
const THIRTY_DAYS_S = 30 * 24 * 60 * 60;

let email;

const readSessions = () => JSON.parse(fs.readFileSync(process.env.SESSIONS_FILE, 'utf8'));
const authCookie = (res) => (res.headers['set-cookie'] || []).find((c) => c.startsWith(`${COOKIE}=`));
const maxAge = (cookie) => {
  const m = /Max-Age=(\d+)/i.exec(cookie || '');
  return m ? Number(m[1]) : null;
};
const login = (extra = {}, password = PASSWORD) =>
  request(app).post('/login').send({ email, password, ...extra });

beforeEach(async () => {
  email = `qa-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  await request(app).post('/signup').send({ name: 'QA', email, password: PASSWORD }).expect(201);
});

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('CAP-7 API: remember me', () => {
  test('AC5) rememberMe missing: login succeeds and cookie is session-only', async () => {
    const res = await login();
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    const cookie = authCookie(res);
    expect(cookie).toBeDefined();
    expect(cookie).toContain(`${COOKIE}=${res.body.token}`);
    expect(cookie).not.toMatch(/Max-Age/i);
    expect(cookie).not.toMatch(/Expires/i);
    expect(cookie).toMatch(/HttpOnly/i);
  });

  test('AC1) rememberMe=false: cookie has no Max-Age/Expires, token authenticates', async () => {
    const res = await login({ rememberMe: false });
    expect(res.status).toBe(200);
    const cookie = authCookie(res);
    expect(cookie).toBeDefined();
    expect(cookie).not.toMatch(/Max-Age/i);
    expect(cookie).not.toMatch(/Expires/i);
    const todos = await request(app).get('/todos').set('Authorization', res.body.token);
    expect(todos.status).toBe(200);
  });

  test('AC2) rememberMe=true: cookie has Max-Age and Expires, longer than session-only', async () => {
    const session = await login({ rememberMe: false });
    const remembered = await login({ rememberMe: true });
    expect(remembered.status).toBe(200);
    const cookie = authCookie(remembered);
    expect(cookie).toContain(`${COOKIE}=${remembered.body.token}`);
    expect(maxAge(cookie)).toBe(THIRTY_DAYS_S);
    expect(cookie).toMatch(/Expires=/i);
    expect(maxAge(authCookie(session))).toBeNull();
    expect(maxAge(cookie)).toBeGreaterThan(0);
    const todos = await request(app).get('/todos').set('Authorization', remembered.body.token);
    expect(todos.status).toBe(200);
  });

  test('AC5) non-true rememberMe values are treated as session-only', async () => {
    for (const rememberMe of ['false', 'yes', 1, null]) {
      const res = await login({ rememberMe });
      expect(res.status).toBe(200);
      expect(authCookie(res)).not.toMatch(/Max-Age/i);
    }
  });

  test('AC6) invalid credentials with rememberMe=true: 401, no cookie, no token, no session', async () => {
    const before = Object.keys(readSessions()).length;
    const res = await login({ rememberMe: true }, 'wrong-password');
    expect(res.status).toBe(401);
    expect(res.body.error).toBeDefined();
    expect(res.body.token).toBeUndefined();
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(Object.keys(readSessions()).length).toBe(before);
  });

  test.each([
    ['AC7', 'remember me enabled', true],
    ['AC8', 'remember me disabled', false],
  ])('%s) logout with %s invalidates the token and clears the cookie', async (_ac, _label, rememberMe) => {
    const res = await login({ rememberMe });
    const token = res.body.token;
    expect((await request(app).get('/todos').set('Authorization', token)).status).toBe(200);
    expect(readSessions()[token]).toBeDefined();

    const out = await request(app).post('/logout').set('Authorization', token);
    expect(out.status).toBe(200);
    const cleared = authCookie(out);
    expect(cleared).toBeDefined();
    expect(cleared).toMatch(new RegExp(`^${COOKIE}=;`));
    expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/i);

    expect(readSessions()[token]).toBeUndefined();
    expect((await request(app).get('/todos').set('Authorization', token)).status).toBe(401);
  });

  test('logout without a token is rejected and sets no cookie', async () => {
    const out = await request(app).post('/logout');
    expect(out.status).toBe(400);
    expect(out.headers['set-cookie']).toBeUndefined();
  });
});
