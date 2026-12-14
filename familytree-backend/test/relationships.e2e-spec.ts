import { INestApplication } from '@nestjs/common';
import ActivityLogModel from '../src/modules/activityLog/model/activityLog.model';
import ParentChildModel from '../src/modules/people/model/parentChild.model';
import { addMember, addPerson, asUser, createTree, rel, signUp, TestUser } from './helpers';
import { clearDatabase, startTestApp, stopTestApp } from './testApp';

describe('Relationships (API)', () => {
  let app: INestApplication;
  let owner: TestUser;
  let viewer: TestUser;
  let treeId: string;
  let grandpa: string;
  let dad: string;
  let me: string;
  let son: string;
  let stranger: string;
  const as = (u: TestUser = owner) => asUser(app, u, treeId);

  beforeAll(async () => {
    app = await startTestApp();
  });
  beforeEach(async () => {
    await clearDatabase();
    owner = await signUp(app, 'Owner');
    viewer = await signUp(app, 'Viewer');
    treeId = await createTree(app, owner);
    await addMember(treeId, viewer, 'VIEWER');
    me = await addPerson(app, owner, treeId, 'Arjun', 'male', { isSelf: true, birth: { date: { year: 1992 } } });
    dad = await addPerson(app, owner, treeId, 'Suresh', 'male', rel(me, 'father'));
    grandpa = await addPerson(app, owner, treeId, 'Ramesh', 'male', rel(dad, 'father'));
    son = await addPerson(app, owner, treeId, 'Aarav', 'male', rel(me, 'son'));
    stranger = await addPerson(app, owner, treeId, 'Guru', 'male');
  });
  afterAll(async () => {
    await stopTestApp(app);
  });

  describe('parent–child', () => {
    it('links an unconnected person as a parent and logs it', async () => {
      const res = await as().post('/api/relationships/parent-child').send({ parentId: stranger, childId: son, type: 'adopted' }).expect(201);
      expect(res.body.data).toMatchObject({ type: 'adopted', parent: stranger, child: son });
      expect(Array.isArray(res.body.warnings)).toBe(true);
      expect(await ActivityLogModel.countDocuments({ action: 'relationship.created' })).toBe(1);
    });

    it('blocks self links (rule 2), duplicates (rule 4) and loops (rule 1)', async () => {
      const self = await as().post('/api/relationships/parent-child').send({ parentId: me, childId: me }).expect(400);
      expect(self.body.message).toMatch(/themselves/);
      const dup = await as().post('/api/relationships/parent-child').send({ parentId: dad, childId: me }).expect(409);
      expect(dup.body.message).toMatch(/already linked/);
      const direct = await as().post('/api/relationships/parent-child').send({ parentId: me, childId: dad }).expect(409);
      expect(direct.body.message).toMatch(/own ancestor/);
      const deep = await as().post('/api/relationships/parent-child').send({ parentId: son, childId: grandpa }).expect(409);
      expect(deep.body.message).toMatch(/own ancestor/);
    });

    it('max two biological parents (rule 3), also when changing the type', async () => {
      await addPerson(app, owner, treeId, 'Anita', 'female', rel(me, 'mother'));
      await as().post('/api/relationships/parent-child').send({ parentId: stranger, childId: me }).expect(409);
      const adopted = await as().post('/api/relationships/parent-child').send({ parentId: stranger, childId: me, type: 'adopted' }).expect(201);
      const res = await as().put(`/api/relationships/parent-child/${adopted.body.data._id}`).send({ type: 'biological' }).expect(409);
      expect(res.body.message).toMatch(/two biological/);
    });

    it('validates input and changes order; unlinks', async () => {
      await as().post('/api/relationships/parent-child').send({ parentId: stranger, childId: son, type: 'step' }).expect(400);
      await as().post('/api/relationships/parent-child').send({ parentId: 'x', childId: son }).expect(400);
      const link = await ParentChildModel.findOne({ parent: me, child: son }).lean();
      const upd = await as().put(`/api/relationships/parent-child/${link._id}`).send({ order: 3 }).expect(200);
      expect(upd.body.data.order).toBe(3);
      await as().delete(`/api/relationships/parent-child/${link._id}`).expect(200);
      await as().delete(`/api/relationships/parent-child/${link._id}`).expect(404);
      expect(await ParentChildModel.countDocuments({ child: son, isDeleted: false })).toBe(0);
    });

    it('people from another tree cannot be linked', async () => {
      const other = await createTree(app, owner, 'Second Tree');
      const theirs = await addPerson(app, owner, other, 'Other', 'male');
      await as().post('/api/relationships/parent-child').send({ parentId: theirs, childId: son }).expect(404);
    });

    it('viewers cannot change links', async () => {
      await as(viewer).post('/api/relationships/parent-child').send({ parentId: stranger, childId: son }).expect(403);
    });
  });

  describe('the parent\'s spouse becomes the other parent', () => {
    let mom: string;
    beforeEach(async () => {
      mom = await addPerson(app, owner, treeId, 'Anita', 'female', rel(dad, 'spouse'));
    });

    it('linking the father also links his wife as mother', async () => {
      // Make Anita my mother too (Suresh is already my parent, so he is skipped with a note).
      const mine = await as().post('/api/relationships/parent-child').send({ parentId: mom, childId: me }).expect(201);
      expect(mine.body.warnings[0].message).toMatch(/Suresh was not linked as a parent: they are already a parent/);
      const res = await as().post('/api/relationships/parent-child').send({ parentId: dad, childId: stranger }).expect(201);
      expect(res.body.data.alsoLinked).toEqual({ _id: mom, name: 'Anita' });
      expect(res.body.msg).toMatch(/Anita was also linked as the other parent/);
      const parents = (await ParentChildModel.find({ child: stranger, isDeleted: false }).lean()).map((l) => String(l.parent)).sort();
      expect(parents).toEqual([dad, mom].sort());
      expect(await ActivityLogModel.countDocuments({ action: 'relationship.created' })).toBe(3);
      // Guru is now a full brother, not a half-brother.
      expect((await as().get(`/api/people/${me}/relation?to=${stranger}`).expect(200)).body.data.label).toBe('Brother');
    });

    it('the same when linking from the mother, and the link type is copied', async () => {
      await as().post('/api/relationships/parent-child').send({ parentId: mom, childId: stranger, type: 'adopted' }).expect(201);
      const links = await ParentChildModel.find({ child: stranger, isDeleted: false }).lean();
      expect(links.map((l) => [String(l.parent), l.type]).sort()).toEqual([[dad, 'adopted'], [mom, 'adopted']].sort());
    });

    it('otherParentId null links only one parent; a non-partner is refused', async () => {
      const res = await as().post('/api/relationships/parent-child').send({ parentId: dad, childId: stranger, otherParentId: null }).expect(201);
      expect(res.body.data.alsoLinked).toBeNull();
      expect(await ParentChildModel.countDocuments({ child: stranger, isDeleted: false })).toBe(1);
      const res2 = await as().post('/api/relationships/parent-child').send({ parentId: grandpa, childId: son, otherParentId: stranger }).expect(400);
      expect(res2.body.message).toMatch(/partner/);
    });

    it('skips the spouse with a note when the child already has two biological parents', async () => {
      const other = await addPerson(app, owner, treeId, 'Meera', 'female');
      await as().post('/api/relationships/parent-child').send({ parentId: other, childId: stranger }).expect(201);
      const res = await as().post('/api/relationships/parent-child').send({ parentId: dad, childId: stranger }).expect(201);
      expect(res.body.data.alsoLinked).toBeNull();
      expect(res.body.warnings[0]).toMatchObject({ code: 'other_parent_skipped', message: 'Anita was not linked as a parent: Guru already has two biological parents.' });
    });

    it('skips the spouse who is already a parent', async () => {
      await as().post('/api/relationships/parent-child').send({ parentId: mom, childId: stranger, otherParentId: null }).expect(201);
      const res = await as().post('/api/relationships/parent-child').send({ parentId: dad, childId: stranger }).expect(201);
      expect(res.body.warnings[0].message).toMatch(/already a parent/);
      expect(await ParentChildModel.countDocuments({ child: stranger, isDeleted: false })).toBe(2);
    });

    it('a divorced partner is not linked by default', async () => {
      const ex = await addPerson(app, owner, treeId, 'Rekha', 'female', rel(grandpa, 'spouse', { status: 'divorced' }));
      const res = await as().post('/api/relationships/parent-child').send({ parentId: grandpa, childId: stranger }).expect(201);
      expect(res.body.data.alsoLinked).toBeNull();
      expect(await ParentChildModel.exists({ parent: ex, child: stranger })).toBeNull();
    });
  });

  describe('partnerships', () => {
    it('creates, edits and removes with date checks', async () => {
      const wife = await addPerson(app, owner, treeId, 'Priya', 'female');
      const res = await as()
        .post('/api/relationships/partnerships')
        .send({ personAId: me, personBId: wife, status: 'married', start: { date: { year: 2018, month: 11, day: 20 }, place: 'Jaipur' } })
        .expect(201);
      const id = res.body.data._id;
      expect(res.body.data.partners).toEqual([me, wife].sort());
      await as().post('/api/relationships/partnerships').send({ personAId: wife, personBId: me }).expect(409);
      await as().post('/api/relationships/partnerships').send({ personAId: me, personBId: me }).expect(400);
      await as().post('/api/relationships/partnerships').send({ personAId: me, personBId: stranger, status: 'friends' }).expect(400);
      await as().post('/api/relationships/partnerships').send({ personAId: me, personBId: stranger, start: { date: { year: 2999 } } }).expect(400);

      const upd = await as().put(`/api/relationships/partnerships/${id}`).send({ status: 'divorced', end: { date: { year: 2022 } } }).expect(200);
      expect(upd.body.data).toMatchObject({ status: 'divorced', end: { date: { year: 2022, accuracy: 'exact' } } });
      expect(upd.body.data.start.place).toBe('Jaipur');
      await as().delete(`/api/relationships/partnerships/${id}`).expect(200);
      await as().put(`/api/relationships/partnerships/${id}`).send({ status: 'married' }).expect(404);
    });

    it('warns about a marriage before 15', async () => {
      const wife = await addPerson(app, owner, treeId, 'Priya', 'female');
      const res = await as()
        .post('/api/relationships/partnerships')
        .send({ personAId: me, personBId: wife, start: { date: { year: 2004 } } })
        .expect(201);
      expect(res.body.warnings.map((w) => w.code)).toContain('married_too_young');
    });
  });
});
