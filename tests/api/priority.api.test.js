const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cap13-api-'));
process.env.TODOS_FILE = path.join(tmpDir, 'todos.json');
process.env.USERS_FILE = path.join(tmpDir, 'users.json');
process.env.SESSIONS_FILE = path.join(tmpDir, 'sessions.json');
fs.writeFileSync(process.env.TODOS_FILE, '[]');
fs.writeFileSync(process.env.USERS_FILE, '[]');
fs.writeFileSync(process.env.SESSIONS_FILE, '{}');

const app = require('../../todoServer');

const PASSWORD = 'pw12345';
let token;
let email;

async function newUser() {
  email = `qa-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  await request(app).post('/signup').send({ name: 'QA', email, password: PASSWORD }).expect(201);
  const res = await request(app).post('/login').send({ email, password: PASSWORD }).expect(200);
  return res.body.token;
}

const auth = (req) => req.set('Authorization', token);
const create = (body) =>
  auth(request(app).post('/todos')).send({ completed: false, description: 'desc', ...body });
const update = (id, body) =>
  auth(request(app).put(`/todos/${id}`)).send({ title: 't', description: 'desc', completed: false, ...body });
const list = (query = '') => auth(request(app).get(`/todos${query}`));
const readTodosFile = () => JSON.parse(fs.readFileSync(process.env.TODOS_FILE, 'utf8'));

// Creates Low, High, Medium (in that order) and returns their ids by priority.
async function seedThree() {
  const low = await create({ title: 'low-todo', priority: 'Low' });
  const high = await create({ title: 'high-todo', priority: 'High' });
  const med = await create({ title: 'med-todo', priority: 'Medium' });
  return { Low: low.body.id, High: high.body.id, Medium: med.body.id };
}

beforeEach(async () => {
  token = await newUser();
});

afterAll(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('CAP-13 API: priority', () => {
  test('AC1) POST /todos without priority defaults to Medium and persists it', async () => {
    const res = await create({ title: 'no priority' });
    expect(res.status).toBe(201);
    expect(res.body.priority).toBe('Medium');

    const fromList = (await list()).body.find((t) => t.id === res.body.id);
    expect(fromList.priority).toBe('Medium');
    expect(readTodosFile().find((t) => t.id === res.body.id).priority).toBe('Medium');
  });

  test('AC2) POST /todos with priority High saves and returns High', async () => {
    const res = await create({ title: 'urgent', priority: 'High' });
    expect(res.status).toBe(201);
    expect(res.body.priority).toBe('High');
    expect(readTodosFile().find((t) => t.id === res.body.id).priority).toBe('High');
  });

  test('AC2) priority is case-insensitive and normalized to canonical casing', async () => {
    const res = await create({ title: 'lowercase', priority: 'high' });
    expect(res.status).toBe(201);
    expect(res.body.priority).toBe('High');
  });

  test('AC3) PUT /todos/:id changes priority Low -> Medium', async () => {
    const created = await create({ title: 't', priority: 'Low' });
    expect(created.body.priority).toBe('Low');

    const res = await update(created.body.id, { priority: 'Medium' });
    expect(res.status).toBe(200);
    expect(res.body.priority).toBe('Medium');

    const fromList = (await list()).body.find((t) => t.id === created.body.id);
    expect(fromList.priority).toBe('Medium');
  });

  test('AC3) PUT without priority keeps the existing priority', async () => {
    const created = await create({ title: 't', priority: 'Low' });
    const res = await update(created.body.id, {});
    expect(res.status).toBe(200);
    expect(res.body.priority).toBe('Low');
  });

  test('AC4) GET /todos?filter=high returns only High todos (case-insensitive)', async () => {
    const ids = await seedThree();
    for (const q of ['?filter=high', '?filter=HIGH', '?filter=High']) {
      const res = await list(q);
      expect(res.status).toBe(200);
      expect(res.body.map((t) => t.id)).toEqual([ids.High]);
      expect(res.body.every((t) => t.priority === 'High')).toBe(true);
    }
  });

  test('AC4) filter=medium and filter=low are NOT priority filters (High-only filtering)', async () => {
    const ids = await seedThree();
    const all = (await list('?filter=all')).body.map((t) => t.id).sort();
    for (const q of ['?filter=medium', '?filter=low']) {
      const res = await list(q);
      expect(res.status).toBe(200);
      expect(res.body.map((t) => t.id).sort()).toEqual(all);
      expect(res.body.map((t) => t.id)).toEqual(expect.arrayContaining([ids.Low, ids.Medium, ids.High]));
    }
  });

  test('AC5) filter=all returns todos of every priority (also ALL, empty and omitted)', async () => {
    const ids = await seedThree();
    const baseline = (await list()).body.map((t) => t.id).sort();
    for (const q of ['?filter=all', '?filter=ALL', '?filter=', '']) {
      const res = await list(q);
      expect(res.status).toBe(200);
      const got = res.body.map((t) => t.id);
      expect(got).toEqual(expect.arrayContaining([ids.Low, ids.Medium, ids.High]));
      expect(got.slice().sort()).toEqual(baseline);
      expect(new Set(res.body.map((t) => t.priority))).toEqual(new Set(['Low', 'Medium', 'High']));
    }
  });

  test('AC6) GET /todos?sort=priority orders High, Medium, Low', async () => {
    const ids = await seedThree();
    const res = await list('?sort=priority');
    expect(res.status).toBe(200);
    const ranks = { High: 3, Medium: 2, Low: 1 };
    const priorities = res.body.map((t) => t.priority);
    const sorted = priorities.slice().sort((a, b) => ranks[b] - ranks[a]);
    expect(priorities).toEqual(sorted);
    expect(res.body[0].id).toBe(ids.High);
    expect(res.body[res.body.length - 1].id).toBe(ids.Low);
    const mine = res.body.filter((t) => Object.values(ids).includes(t.id)).map((t) => t.priority);
    expect(mine).toEqual(['High', 'Medium', 'Low']);
  });

  test('AC6) ties within the same priority are ordered by id ascending', async () => {
    const a = await create({ title: 'a', priority: 'High' });
    const b = await create({ title: 'b', priority: 'High' });
    const res = await list('?sort=priority&filter=high');
    expect(res.body.map((t) => t.id)).toEqual([a.body.id, b.body.id]);
  });

  describe('AC7) invalid priority is rejected', () => {
    test.each([['Urgent'], [''], ['   '], [5], [null], [['High']]])(
      'POST /todos with priority %j -> 400 {field: "priority"} and nothing is stored',
      async (bad) => {
        const before = readTodosFile().length;
        const res = await create({ title: 'bad', priority: bad });
        expect(res.status).toBe(400);
        expect(res.body.field).toBe('priority');
        expect(res.body.error).toMatch(/Invalid priority/i);
        expect(res.body.error).toMatch(/Low, Medium, or High/);
        expect(readTodosFile().length).toBe(before);
      }
    );

    test('PUT /todos/:id with invalid priority -> 400 and stored priority is unchanged', async () => {
      const created = await create({ title: 'keep me', priority: 'High' });
      const res = await update(created.body.id, { title: 'changed title', priority: 'Urgent' });
      expect(res.status).toBe(400);
      expect(res.body.field).toBe('priority');
      expect(res.body.error).toMatch(/Invalid priority/i);

      const stored = readTodosFile().find((t) => t.id === created.body.id);
      expect(stored.priority).toBe('High');
      expect(stored.title).toBe('keep me');
      const fromList = (await list()).body.find((t) => t.id === created.body.id);
      expect(fromList.priority).toBe('High');
    });
  });

  describe('AC8) existing todos without priority are treated as Medium', () => {
    let legacyId;

    beforeEach(() => {
      const user = JSON.parse(fs.readFileSync(process.env.USERS_FILE, 'utf8')).find((u) => u.email === email);
      const todos = readTodosFile();
      legacyId = Math.max(0, ...todos.map((t) => t.id)) + 1;
      const now = new Date().toISOString();
      todos.push({ id: legacyId, userId: user.id, title: 'legacy', description: 'old', completed: false, createdAt: now, updatedAt: now });
      fs.writeFileSync(process.env.TODOS_FILE, JSON.stringify(todos));
    });

    test('legacy todo is loaded fine and is not matched by the High filter', async () => {
      const res = await list();
      expect(res.status).toBe(200);
      const legacy = res.body.find((t) => t.id === legacyId);
      expect(legacy).toBeDefined();
      // Stored as-is: the server does not write or materialise a default on read.
      expect(legacy.priority).toBeUndefined();

      const high = await list('?filter=high');
      expect(high.body.find((t) => t.id === legacyId)).toBeUndefined();
    });

    test('legacy todo sorts as Medium (after High, before Low)', async () => {
      const ids = await seedThree();
      const res = await list('?sort=priority');
      const order = res.body.map((t) => t.id);
      expect(order.indexOf(ids.High)).toBeLessThan(order.indexOf(legacyId));
      expect(order.indexOf(legacyId)).toBeLessThan(order.indexOf(ids.Low));
      // Legacy and explicit Medium share a rank, so they are tie-broken by id ascending (legacy was seeded first).
      expect(legacyId).toBeLessThan(ids.Medium);
      expect(order.indexOf(legacyId)).toBeLessThan(order.indexOf(ids.Medium));
    });

    test('editing a legacy todo without sending priority leaves it untouched (no forced migration)', async () => {
      const res = await update(legacyId, { title: 'legacy' });
      expect(res.status).toBe(200);
      expect(res.body.priority).toBeUndefined();
    });
  });
});
