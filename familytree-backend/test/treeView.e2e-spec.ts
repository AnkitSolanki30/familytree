import { INestApplication } from '@nestjs/common';
import { addPerson, asUser, createTree, rel, signUp, TestUser } from './helpers';
import { clearDatabase, startTestApp, stopTestApp } from './testApp';

describe('Tree view (API)', () => {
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

  it('an empty tree returns no nodes', async () => {
    const d = (await as().get('/api/tree-view').expect(200)).body.data;
    expect(d).toMatchObject({ focusId: null, nodes: [], total: 0 });
  });

  it('a tree with only me returns me', async () => {
    const me = await addPerson(app, owner, treeId, 'Arjun', 'male', { isSelf: true });
    const d = (await as().get('/api/tree-view').expect(200)).body.data;
    expect(d.focusId).toBe(me);
    expect(d.nodes).toEqual([expect.objectContaining({ _id: me, isSelf: true, generation: 1, initials: 'A' })]);
  });

  describe('with a family', () => {
    let me: string;
    let dad: string;
    let mom: string;
    let grandpa: string;
    let wife: string;
    let son: string;
    let guru: string;
    beforeEach(async () => {
      me = await addPerson(app, owner, treeId, 'Arjun', 'male', { isSelf: true, lastName: 'Sharma' });
      dad = await addPerson(app, owner, treeId, 'Suresh', 'male', rel(me, 'father'));
      mom = await addPerson(app, owner, treeId, 'Anita', 'female', rel(me, 'mother'));
      grandpa = await addPerson(app, owner, treeId, 'Ramesh', 'male', rel(dad, 'father'));
      wife = await addPerson(app, owner, treeId, 'Priya', 'female', rel(me, 'spouse'));
      son = await addPerson(app, owner, treeId, 'Aarav', 'male', rel(me, 'son', { otherParentId: wife }));
      guru = await addPerson(app, owner, treeId, 'Guru', 'male');
    });

    it('family mode climbs to the grandfather and lists links and the unconnected tray', async () => {
      const d = (await as().get('/api/tree-view?mode=family&generations=4').expect(200)).body.data;
      expect(d.roots).toEqual([grandpa]);
      expect(d.nodes.map((n) => n._id).sort()).toEqual([me, dad, mom, grandpa, wife, son].sort());
      expect(d.parentChild).toHaveLength(5);
      expect(d.partnerships).toHaveLength(2);
      expect(d.unconnected).toEqual([{ _id: guru, name: 'Guru', years: '', nameUnknown: false }]);
      expect(d.total).toBe(7);
      expect(d.nodes.find((n) => n._id === grandpa).generation).toBe(1);
    });

    it('by default shows as many generations as the tree has, and says how many that is', async () => {
      const d = (await as().get('/api/tree-view').expect(200)).body.data;
      expect(d).toMatchObject({ generations: 4, totalGenerations: 4 });
      // A 5th generation: the default grows and the new person is shown.
      const great = await addPerson(app, owner, treeId, 'Kiaan', 'male', rel(son, 'son'));
      const d5 = (await as().get('/api/tree-view').expect(200)).body.data;
      expect(d5).toMatchObject({ generations: 5, totalGenerations: 5 });
      expect(d5.nodes.map((n) => n._id)).toContain(great);
      expect(d5.nodes.map((n) => n._id)).toContain(grandpa);
      // A smaller choice still works.
      const small = (await as().get('/api/tree-view?generations=4').expect(200)).body.data;
      expect(small.nodes.map((n) => n._id)).not.toContain(great);
    });

    it('immediate view (Home): only parents, me, my spouse and my children', async () => {
      const sister = await addPerson(app, owner, treeId, 'Kavya', 'female', rel(me, 'sister'));
      const d = (await as().get(`/api/tree-view?mode=immediate&focus=${me}`).expect(200)).body.data;
      expect(d.nodes.map((n) => n._id).sort()).toEqual([dad, mom, me, wife, son].sort());
      expect(d.nodes.map((n) => n._id)).not.toContain(grandpa);
      expect(d.nodes.map((n) => n._id)).not.toContain(sister);
      expect(d.roots).toEqual([dad]);
      expect(d.parentChild.every((l) => [dad, mom, me, wife, son].includes(l.parent))).toBe(true);
    });

    it('pedigree and descendants modes', async () => {
      const ped = (await as().get(`/api/tree-view?mode=pedigree&focus=${son}&generations=3`).expect(200)).body.data;
      expect(ped.nodes.map((n) => n._id).sort()).toEqual([son, me, wife, dad, mom].sort());
      const desc = (await as().get(`/api/tree-view?mode=descendants&focus=${dad}&generations=2`).expect(200)).body.data;
      expect(desc.nodes.map((n) => n._id).sort()).toEqual([dad, mom, me, wife].sort());
    });

    it('focus defaults to my home person when set', async () => {
      await as().put('/api/trees/current/my-home-person').send({ personId: grandpa }).expect(200);
      expect((await as().get('/api/tree-view').expect(200)).body.data.focusId).toBe(grandpa);
    });

    it('rejects bad mode, generations and focus', async () => {
      await as().get('/api/tree-view?mode=fan').expect(400);
      await as().get('/api/tree-view?generations=1').expect(400);
      await as().get('/api/tree-view?generations=31').expect(400);
      await as().get('/api/tree-view?generations=12').expect(200);
      await as().get('/api/tree-view?focus=123').expect(404);
      const other = await createTree(app, owner, 'Other Tree');
      const theirs = await addPerson(app, owner, other, 'X', 'male');
      await as().get(`/api/tree-view?focus=${theirs}`).expect(404);
    });
  });
});
