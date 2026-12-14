import { INestApplication } from '@nestjs/common';
import { addMember, addPerson, asUser, createTree, rel, signUp, TestUser } from './helpers';
import { clearDatabase, startTestApp, stopTestApp } from './testApp';

describe('Dashboard (API)', () => {
  let app: INestApplication;
  let owner: TestUser;
  let treeId: string;
  const as = () => asUser(app, owner, treeId);

  beforeAll(async () => {
    app = await startTestApp();
  });
  beforeEach(async () => {
    await clearDatabase();
    owner = await signUp(app, 'Owner');
    treeId = await createTree(app, owner);
  });
  afterAll(async () => {
    await stopTestApp(app);
  });

  it('a new tree with only me: stats and "Add your parents" first', async () => {
    const me = await addPerson(app, owner, treeId, 'Arjun', 'male', { isSelf: true, birth: { date: { year: 1990 } } });
    const d = (await as().get('/api/dashboard').expect(200)).body.data;
    expect(d.stats).toEqual({ people: 1, peopleThisMonth: 1, generations: 1, earliestYear: 1990, members: 1 });
    expect(d.suggestions[0]).toEqual({ code: 'add_parents', title: 'Add your parents', personId: me, relation: 'father' });
    expect(d.me).toBe(me);
  });

  it('recent activity is limited to 5 and shows who did it', async () => {
    const me = await addPerson(app, owner, treeId, 'Arjun', 'male', { isSelf: true });
    for (const n of ['A', 'B', 'C', 'D', 'E']) await addPerson(app, owner, treeId, n, 'male', rel(me, 'son'));
    await addMember(treeId, await signUp(app, 'Second'), 'VIEWER');
    const d = (await as().get('/api/dashboard').expect(200)).body.data;
    expect(d.recentActivity).toHaveLength(5);
    expect(d.recentActivity[0]).toMatchObject({ action: 'person.created', actor: { name: 'Owner' } });
    expect(d.stats).toMatchObject({ people: 6, generations: 2, members: 2 });
  });

  it('upcoming lists the next birthday', async () => {
    const soon = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    await addPerson(app, owner, treeId, 'Kavya', 'female', { birth: { date: { year: 1996, month: soon.getMonth() + 1, day: soon.getDate() } } });
    const d = (await as().get('/api/dashboard').expect(200)).body.data;
    expect(d.upcoming[0]).toMatchObject({ kind: 'birthday', title: "Kavya's birthday" });
    expect(d.upcoming[0].daysAway).toBeLessThanOrEqual(2);
  });

  it('needs a tree', async () => {
    await asUser(app, owner).get('/api/dashboard').expect(400);
  });
});
