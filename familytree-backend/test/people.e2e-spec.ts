import { INestApplication } from '@nestjs/common';
import ActivityLogModel from '../src/modules/activityLog/model/activityLog.model';
import LifeEventModel from '../src/modules/people/model/lifeEvent.model';
import ParentChildModel from '../src/modules/people/model/parentChild.model';
import PartnershipModel from '../src/modules/people/model/partnership.model';
import PersonModel from '../src/modules/people/model/person.model';
import MembershipModel from '../src/modules/trees/model/membership.model';
import TreeModel from '../src/modules/trees/model/tree.model';
import { TreesCleanupService } from '../src/modules/trees/treesCleanup.service';
import UserModel, { USER_STATUS } from '../src/modules/user/model/user.model';
import config from '../src/config/config';
import { addMember, addPerson, asUser, createTree, rel, signUp, TestUser } from './helpers';
import { clearDatabase, startTestApp, stopTestApp } from './testApp';

const DAY = 24 * 60 * 60 * 1000;

describe('People (API)', () => {
  let app: INestApplication;
  let owner: TestUser;
  let editor: TestUser;
  let contributor: TestUser;
  let viewer: TestUser;
  let outsider: TestUser;
  let treeId: string;
  let me: string;
  const as = (u: TestUser, t = treeId) => asUser(app, u, t);

  beforeAll(async () => {
    app = await startTestApp();
  });
  beforeEach(async () => {
    await clearDatabase();
    owner = await signUp(app, 'Owner');
    editor = await signUp(app, 'Editor');
    contributor = await signUp(app, 'Contributor');
    viewer = await signUp(app, 'Viewer');
    outsider = await signUp(app, 'Outsider');
    treeId = await createTree(app, owner);
    await addMember(treeId, editor, 'EDITOR');
    await addMember(treeId, contributor, 'CONTRIBUTOR');
    await addMember(treeId, viewer, 'VIEWER');
    me = await addPerson(app, owner, treeId, 'Arjun', 'male', { lastName: 'Sharma', isSelf: true, birth: { date: { year: 1992, month: 3, day: 15 } } });
  });
  afterAll(async () => {
    await stopTestApp(app);
  });

  describe('create', () => {
    it('creates me, links my membership and counts people', async () => {
      const m = await MembershipModel.findOne({ tree: treeId, user: owner.userId }).lean();
      expect(String(m.person)).toBe(me);
      expect((await TreeModel.findById(treeId).lean()).peopleCount).toBe(1);
      const p = await PersonModel.findById(me).lean();
      expect(p).toMatchObject({ searchText: 'arjun sharma', birthSort: 19920315, isLiving: true });
      expect(await ActivityLogModel.countDocuments({ tree: treeId, action: 'person.created' })).toBe(1);
    });

    it('refuses a second "me" (rule 12)', async () => {
      const res = await as(owner).post('/api/people').send({ firstName: 'Again', gender: 'male', isSelf: true }).expect(409);
      expect(res.body.message).toMatch(/already linked/);
    });

    it('validates fields with clear messages', async () => {
      const cases: [any, RegExp][] = [
        [{ gender: 'male' }, /First name is required/],
        [{ firstName: 'A', gender: 'robot' }, /male, female, other or unknown/],
        [{ firstName: 'x'.repeat(61), gender: 'male' }, /1 to 60/],
        [{ firstName: 'A', gender: 'male', birth: { date: { year: 1990, month: 2, day: 30 } } }, /valid day/],
        [{ firstName: 'A', gender: 'male', birth: { date: { year: 2999 } } }, /future/],
        [{ firstName: 'A', gender: 'male', birth: { date: { year: 1990, accuracy: 'between' } } }, /second year/],
        [{ firstName: 'A', gender: 'male', isLiving: true, death: { place: 'Pune' } }, /has died/],
        [{ firstName: 'A', gender: 'male', isLiving: false, birth: { date: { year: 1950 } }, death: { date: { year: 1940 } } }, /on or after/],
        [{ firstName: 'A', gender: 'male', email: 'nope' }, /valid email/],
        [{ firstName: 'A', gender: 'male', phone: 'abc' }, /valid phone/],
        [{ firstName: 'A', gender: 'male', notes: 'n'.repeat(5001) }, /5,000/],
        [{ firstName: 'A', gender: 'male', hacker: true }, /should not exist/],
        [{ firstName: 'A', gender: 'male', relativeOf: { personId: me, relation: 'cousin' } }, /Father, Mother/],
      ];
      for (const [body, msg] of cases) {
        const res = await as(owner).post('/api/people').send(body);
        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(msg);
      }
    });

    it('defaults living from the birth year', async () => {
      const old = await addPerson(app, owner, treeId, 'Old', 'male', { birth: { date: { year: 1890 } } });
      expect((await PersonModel.findById(old).lean()).isLiving).toBe(false);
    });

    it('adds a father with my last name; adding a mother makes them a couple (rule 5)', async () => {
      const dad = await addPerson(app, owner, treeId, 'Suresh', 'male', rel(me, 'father'));
      expect((await PersonModel.findById(dad).lean()).lastName).toBe('Sharma');
      const mom = await addPerson(app, owner, treeId, 'Anita', 'female', rel(me, 'mother'));
      expect(await ParentChildModel.countDocuments({ child: me, isDeleted: false })).toBe(2);
      const couple = await PartnershipModel.findOne({ partners: { $all: [dad, mom] } }).lean();
      expect(couple.status).toBe('married');
    });

    it('a third biological parent is refused; adopted is allowed (rule 3)', async () => {
      await addPerson(app, owner, treeId, 'Suresh', 'male', rel(me, 'father'));
      await addPerson(app, owner, treeId, 'Anita', 'female', rel(me, 'mother'));
      const res = await as(owner).post('/api/people').send({ firstName: 'X', gender: 'male', ...rel(me, 'father') }).expect(409);
      expect(res.body.message).toMatch(/Adopted/);
      await addPerson(app, owner, treeId, 'Guardian', 'male', rel(me, 'father', { linkType: 'adopted' }));
      expect(await ParentChildModel.countDocuments({ child: me, isDeleted: false })).toBe(3);
    });

    it('adds a spouse and a son with the other parent (rule 6)', async () => {
      const wife = await addPerson(app, owner, treeId, 'Priya', 'female', rel(me, 'spouse'));
      expect(await PartnershipModel.countDocuments({ partners: { $all: [me, wife] } })).toBe(1);
      const son = await addPerson(app, owner, treeId, 'Aarav', 'male', rel(wife, 'son', { otherParentId: me }));
      const parents = await ParentChildModel.find({ child: son }).lean();
      expect(parents.map((l) => String(l.parent)).sort()).toEqual([me, wife].sort());
      expect((await PersonModel.findById(son).lean()).lastName).toBe('Sharma'); // father's last name
    });

    it('other parent must be a partner', async () => {
      const stranger = await addPerson(app, owner, treeId, 'Stranger', 'female');
      const res = await as(owner).post('/api/people').send({ firstName: 'Kid', gender: 'male', ...rel(me, 'son', { otherParentId: stranger }) }).expect(400);
      expect(res.body.message).toMatch(/partner/);
    });

    it('other parent can be a co-parent (parent of my other children) without a spouse link', async () => {
      const coParent = await addPerson(app, owner, treeId, 'Meena', 'female', { lastName: 'Parmar' });
      await addPerson(app, owner, treeId, 'First', 'male', rel(me, 'son'));
      const first = (await PersonModel.findOne({ firstName: 'First' }).lean())._id;
      await as(owner).post('/api/relationships/parent-child').send({ parentId: coParent, childId: first, otherParentId: null }).expect(201);
      const profile = (await as(owner).get(`/api/people/${me}`).expect(200)).body.data;
      expect(profile.family.partners).toEqual([]);
      expect(profile.family.coParents).toEqual([expect.objectContaining({ _id: coParent, name: 'Meena Parmar', sharedChildren: 1 })]);
      const second = await addPerson(app, owner, treeId, 'Second', 'male', rel(me, 'son', { otherParentId: coParent }));
      const parents = (await ParentChildModel.find({ child: second, isDeleted: false }).lean()).map((l) => String(l.parent)).sort();
      expect(parents).toEqual([me, coParent].sort());
      // Linking from my side offers her too.
      const third = await addPerson(app, owner, treeId, 'Third', 'male');
      await as(owner).post('/api/relationships/parent-child').send({ parentId: me, childId: third, otherParentId: coParent }).expect(201);
    });

    it("'I don't remember the name': saved as Unknown, flagged, listed and filterable; adding the name clears it", async () => {
      await as(owner).post('/api/people').send({ gender: 'male' }).expect(400);
      const res = await as(owner).post('/api/people').send({ gender: 'male', nameUnknown: true, ...rel(me, 'brother') }).expect(201);
      const id = res.body.data._id;
      expect(res.body.data).toMatchObject({ firstName: 'Unknown', lastName: 'Sharma', nameUnknown: true });
      const list = (await as(owner).get('/api/people?missing=name').expect(200)).body;
      expect(list.data.map((r) => [r.name, r.nameUnknown])).toEqual([['Unknown Sharma', true]]);
      expect(list.summary.nameUnknown).toBe(1);
      const view = (await as(owner).get('/api/tree-view').expect(200)).body.data;
      expect(view.nodes.find((n) => n._id === id).nameUnknown).toBe(true);
      const lone = await addPerson(app, owner, treeId, '', 'female', { nameUnknown: true });
      const view2 = (await as(owner).get('/api/tree-view').expect(200)).body.data;
      expect(view2.unconnected).toEqual([{ _id: lone, name: 'Unknown', years: '', nameUnknown: true }]);
      const found = (await as(owner).get('/api/people/search?q=unknown').expect(200)).body.data;
      expect(found.filter((r) => r.nameUnknown).map((r) => r._id).sort()).toEqual([id, lone].sort());
      // "Unknown father/mother" created automatically are placeholders, not "name not known".
      expect(found.filter((r) => !r.nameUnknown).map((r) => r.name).sort()).toEqual(['Unknown father Sharma', 'Unknown mother']);
      expect((await as(owner).get('/api/people/options?q=unknown').expect(200)).body.data[0].nameUnknown).toBe(true);
      // Can't clear the flag without giving a name; with a name it is saved normally.
      await as(owner).put(`/api/people/${id}`).send({ nameUnknown: false, firstName: '' }).expect(400);
      const fixed = await as(owner).put(`/api/people/${id}`).send({ nameUnknown: false, firstName: 'Ravi' }).expect(200);
      expect(fixed.body.data).toMatchObject({ firstName: 'Ravi', nameUnknown: false });
      expect((await as(owner).get('/api/people?missing=name').expect(200)).body.data.map((r) => r._id)).toEqual([lone]);
    });

    it('a sibling with no parents creates placeholder parents (rule 7)', async () => {
      const sis = await addPerson(app, owner, treeId, 'Kavya', 'female', rel(me, 'sister'));
      const placeholders = await PersonModel.find({ tree: treeId, isPlaceholder: true }).lean();
      expect(placeholders.map((p) => p.firstName).sort()).toEqual(['Unknown father', 'Unknown mother']);
      const sisParents = (await ParentChildModel.find({ child: sis }).lean()).map((l) => String(l.parent)).sort();
      const myParents = (await ParentChildModel.find({ child: me }).lean()).map((l) => String(l.parent)).sort();
      expect(sisParents).toEqual(myParents);
      expect((await TreeModel.findById(treeId).lean()).peopleCount).toBe(4);
      // A second sibling reuses the same parents.
      await addPerson(app, owner, treeId, 'Neel', 'male', rel(me, 'brother'));
      expect(await PersonModel.countDocuments({ tree: treeId, isPlaceholder: true })).toBe(2);
    });

    it('returns warnings (not errors) for odd dates (rule 8)', async () => {
      const res = await as(owner)
        .post('/api/people')
        .send({ firstName: 'Young', gender: 'male', birth: { date: { year: 1985 } }, ...rel(me, 'father') })
        .expect(201);
      expect(res.body.warnings.map((w) => w.code)).toContain('parent_too_young');
    });

    it('enforces the free plan limit (rule 11)', async () => {
      const keep = config.limits.freePeoplePerTree;
      config.limits.freePeoplePerTree = 2;
      try {
        await addPerson(app, owner, treeId, 'Two', 'male');
        const res = await as(owner).post('/api/people').send({ firstName: 'Three', gender: 'male' }).expect(409);
        expect(res.body.message).toMatch(/250|limit/);
      } finally {
        config.limits.freePeoplePerTree = keep;
      }
    });

    it('roles: editor can add; contributor and viewer cannot; outsider has no access', async () => {
      await addPerson(app, editor, treeId, 'ByEditor', 'male');
      await as(contributor).post('/api/people').send({ firstName: 'X', gender: 'male' }).expect(403);
      await as(viewer).post('/api/people').send({ firstName: 'X', gender: 'male' }).expect(403);
      await as(outsider).get('/api/people').expect(403);
      await as(viewer).get('/api/people').expect(200);
    });

    it("people of another tree are not found", async () => {
      const otherTree = await createTree(app, outsider, 'Other Tree');
      const theirs = await addPerson(app, outsider, otherTree, 'Theirs', 'male');
      await as(owner).get(`/api/people/${theirs}`).expect(404);
      await as(owner).put(`/api/people/${theirs}`).send({ firstName: 'X' }).expect(404);
      await as(owner).delete(`/api/people/${theirs}`).expect(404);
      await as(owner).post('/api/people').send({ firstName: 'X', gender: 'male', ...rel(theirs, 'son') }).expect(404);
      await as(owner).get('/api/people/not-an-id').expect(404);
    });
  });

  describe('profile', () => {
    it('returns family, timeline in date order, counts and my relation', async () => {
      const dad = await addPerson(app, owner, treeId, 'Suresh', 'male', { ...rel(me, 'father'), birth: { date: { year: 1965 } } });
      const mom = await addPerson(app, owner, treeId, 'Anita', 'female', rel(me, 'mother'));
      const wife = await addPerson(app, owner, treeId, 'Priya', 'female', rel(me, 'spouse'));
      await as(owner)
        .put(`/api/relationships/partnerships/${(await PartnershipModel.findOne({ partners: { $all: [me, wife] } }).lean())._id}`)
        .send({ start: { date: { year: 2018, month: 11, day: 20 }, place: 'Jaipur' } })
        .expect(200);
      await addPerson(app, owner, treeId, 'Aarav', 'male', { ...rel(me, 'son', { otherParentId: wife }), birth: { date: { year: 2021, month: 6 } } });
      await addPerson(app, owner, treeId, 'Kavya', 'female', rel(me, 'sister'));
      await as(owner).post(`/api/people/${me}/events`).send({ type: 'education', title: 'Graduated', date: { year: 2014, accuracy: 'about' } }).expect(201);

      const res = await as(owner).get(`/api/people/${me}`).expect(200);
      const d = res.body.data;
      expect(d.isMe).toBe(true);
      expect(d.relationToMe).toBe('You');
      expect(d.family.parents.map((p) => p.name).sort()).toEqual(['Anita', 'Suresh Sharma']);
      expect(d.family.partners[0]).toMatchObject({ name: 'Priya', status: 'married', relationToMe: 'Wife' });
      expect(d.family.children[0]).toMatchObject({ name: 'Aarav Sharma', otherParentId: wife, relationToMe: 'Son' });
      expect(d.family.siblings[0]).toMatchObject({ name: 'Kavya Sharma', half: false, relationToMe: 'Sister' });
      expect(d.timeline.map((t) => t.kind)).toEqual(['birth', 'lifeEvent', 'partnership', 'childBirth']);
      expect(d.timeline[1].dateText).toBe('about 2014');
      expect(d.counts).toEqual({ children: 1, grandchildren: 0 });
      expect(d.age.atDeath).toBe(false);
      expect(d.lastEdited.by).toBe('Owner');

      const dadView = (await as(owner).get(`/api/people/${dad}`).expect(200)).body.data;
      expect(dadView.relationToMe).toBe('Father');
      expect(dadView.counts.grandchildren).toBe(1);
      expect((await as(owner).get(`/api/people/${me}/relation?to=${mom}`).expect(200)).body.data).toMatchObject({ label: 'Mother', reverse: 'Son' });
    });

    it('half siblings are marked', async () => {
      const dad = await addPerson(app, owner, treeId, 'Suresh', 'male', rel(me, 'father'));
      await addPerson(app, owner, treeId, 'Anita', 'female', rel(me, 'mother'));
      const exWife = await addPerson(app, owner, treeId, 'Rekha', 'female', rel(dad, 'spouse', { status: 'divorced' }));
      await addPerson(app, owner, treeId, 'Neel', 'male', rel(dad, 'son', { otherParentId: exWife }));
      const sibs = (await as(owner).get(`/api/people/${me}`).expect(200)).body.data.family.siblings;
      expect(sibs[0]).toMatchObject({ name: 'Neel Sharma', half: true, relationToMe: 'Half-brother' });
    });
  });

  describe('update', () => {
    it('updates whitelisted fields, logs a field diff and returns warnings', async () => {
      const res = await as(editor)
        .put(`/api/people/${me}`)
        .send({ nickname: 'AJ', gotra: 'Bharadwaj', birth: { place: 'Jaipur' } })
        .expect(200);
      expect(res.body.data).toMatchObject({ nickname: 'AJ', gotra: 'Bharadwaj', searchText: 'arjun sharma aj' });
      expect(res.body.data.birth).toMatchObject({ place: 'Jaipur', date: { year: 1992, month: 3, day: 15 } });
      const log = await ActivityLogModel.findOne({ action: 'person.updated' }).lean();
      expect(log.changes.map((c) => c.field).sort()).toEqual(['birth.place', 'gotra', 'nickname']);
      expect(Array.isArray(res.body.warnings)).toBe(true);
    });

    it('marking deceased and back to living clears death details', async () => {
      await as(owner).put(`/api/people/${me}`).send({ isLiving: false, death: { date: { year: 2020 }, place: 'Pune' } }).expect(200);
      const back = await as(owner).put(`/api/people/${me}`).send({ isLiving: true }).expect(200);
      expect(back.body.data.death).toEqual({ date: null, place: '', finalRestPlace: '' });
    });

    it('rejects death before birth and empty first name', async () => {
      await as(owner).put(`/api/people/${me}`).send({ isLiving: false, death: { date: { year: 1980 } } }).expect(400);
      await as(owner).put(`/api/people/${me}`).send({ firstName: '' }).expect(400);
      await as(contributor).put(`/api/people/${me}`).send({ nickname: 'x' }).expect(403);
    });
  });

  describe('delete, bin and restore (rule 10)', () => {
    it('moves the person and links to the bin and restores them', async () => {
      const dad = await addPerson(app, owner, treeId, 'Suresh', 'male', rel(me, 'father'));
      const mom = await addPerson(app, owner, treeId, 'Anita', 'female', rel(me, 'mother'));
      await as(owner).post(`/api/people/${dad}/events`).send({ type: 'job', title: 'Teacher' }).expect(201);

      const del = await as(owner).delete(`/api/people/${dad}`).expect(200);
      expect(del.body.data.removed).toEqual({ parentLinks: 1, partnerships: 1, lifeEvents: 1, friendships: 0 });
      await as(owner).get(`/api/people/${dad}`).expect(404);
      expect((await TreeModel.findById(treeId).lean()).peopleCount).toBe(2);
      const bin = (await as(owner).get('/api/people/bin').expect(200)).body.data;
      expect(bin).toHaveLength(1);
      expect(bin[0]).toMatchObject({ name: 'Suresh Sharma', daysLeft: 30 });

      const res = await as(owner).post(`/api/people/${dad}/restore`).expect(200);
      expect(res.body.data.restoredLinks).toBe(2);
      expect(await ParentChildModel.countDocuments({ child: me, isDeleted: false })).toBe(2);
      expect(await PartnershipModel.countDocuments({ partners: { $all: [dad, mom] }, isDeleted: false })).toBe(1);
      expect(await LifeEventModel.countDocuments({ people: dad, isDeleted: false })).toBe(1);
      expect((await TreeModel.findById(treeId).lean()).peopleCount).toBe(3);
    });

    it('links to people still in the bin do not come back', async () => {
      const dad = await addPerson(app, owner, treeId, 'Suresh', 'male', rel(me, 'father'));
      await as(owner).delete(`/api/people/${me}`).expect(200);
      await as(owner).delete(`/api/people/${dad}`).expect(200);
      const res = await as(owner).post(`/api/people/${dad}/restore`).expect(200);
      expect(res.body.data.restoredLinks).toBe(0);
    });

    it('cannot restore after 30 days; editors can delete, contributors cannot', async () => {
      const temp = await addPerson(app, owner, treeId, 'Temp', 'male');
      await as(contributor).delete(`/api/people/${temp}`).expect(403);
      await as(editor).delete(`/api/people/${temp}`).expect(200);
      await PersonModel.updateOne({ _id: temp }, { $set: { deletedAt: new Date(Date.now() - 31 * DAY) } });
      expect((await as(owner).get('/api/people/bin').expect(200)).body.data).toHaveLength(0);
      await as(owner).post(`/api/people/${temp}/restore`).expect(400);
    });

    it('deleted trees are purged with their people', async () => {
      await addPerson(app, owner, treeId, 'Suresh', 'male', rel(me, 'father'));
      await TreeModel.updateOne({ _id: treeId }, { $set: { isDeleted: true, deletedAt: new Date(Date.now() - 31 * DAY) } });
      await app.get(TreesCleanupService).purgeDeletedTrees();
      expect(await PersonModel.countDocuments({ tree: treeId })).toBe(0);
      expect(await ParentChildModel.countDocuments({ tree: treeId })).toBe(0);
    });

    it("account deletion erases the user's own contact details", async () => {
      await as(owner).put(`/api/people/${me}`).send({ phone: '+91 98765 43210', email: 'a@b.com' }).expect(200);
      await UserModel.updateOne({ _id: owner.userId }, { $set: { status: USER_STATUS.PENDING_DELETION, deletionRequestedAt: new Date(Date.now() - 31 * DAY) } });
      await app.get(TreesCleanupService).processAccountDeletions();
      expect(await PersonModel.findById(me).lean()).toMatchObject({ phone: '', email: '', firstName: 'Arjun' });
    });
  });

  describe('list, search, options', () => {
    beforeEach(async () => {
      const dad = await addPerson(app, owner, treeId, 'Suresh', 'male', { ...rel(me, 'father'), birth: { date: { year: 1965 } }, gotra: 'Bharadwaj' });
      const mom = await addPerson(app, owner, treeId, 'Anita', 'female', { ...rel(me, 'mother'), lastName: 'Verma' });
      await addPerson(app, owner, treeId, 'Mohan', 'male', { ...rel(mom, 'father'), isLiving: false, lastName: 'Verma' });
      await addPerson(app, owner, treeId, 'Ramesh', 'male', { ...rel(dad, 'father'), isLiving: false, birth: { date: { year: 1938 } } });
      await addPerson(app, owner, treeId, 'Guru', 'male', { lastName: 'Ji' });
    });

    it('pages with meta and summary on page 1', async () => {
      const p1 = (await as(viewer).get('/api/people?limit=2&sortBy=birth').expect(200)).body;
      expect(p1.meta).toEqual({ currentPage: 1, recordsPerPage: 2, totalRecords: 6, totalPages: 3 });
      expect(p1.summary).toEqual({ total: 6, living: 4, deceased: 2, unconnected: 1, friends: 0, nameUnknown: 0 });
      expect(p1.data.map((r) => r.name)).toEqual(['Ramesh Sharma', 'Suresh Sharma']);
      expect(p1.filters.gotras).toEqual(['Bharadwaj']);
      const p2 = (await as(viewer).get('/api/people?limit=2&page=2&sortBy=birth').expect(200)).body;
      expect(p2.meta).toBeUndefined();
    });

    it('filters by search, living, gotra, generation, missing, unconnected and branch', async () => {
      const names = async (q: string) => (await as(owner).get(`/api/people?${q}`).expect(200)).body.data.map((r) => r.name).sort();
      expect(await names('search=verm')).toEqual(['Anita Verma', 'Mohan Verma']);
      expect(await names('living=false')).toEqual(['Mohan Verma', 'Ramesh Sharma']);
      expect(await names('gotra=bharadwaj')).toEqual(['Suresh Sharma']);
      expect(await names('generation=1')).toEqual(['Guru Ji', 'Mohan Verma', 'Ramesh Sharma']);
      expect(await names('unconnected=true')).toEqual(['Guru Ji']);
      expect(await names('missing=parents')).toEqual(['Guru Ji', 'Mohan Verma', 'Ramesh Sharma']);
      expect(await names('branch=father')).toEqual(['Ramesh Sharma', 'Suresh Sharma']);
      expect(await names('branch=mother')).toEqual(['Anita Verma', 'Mohan Verma']);
      const rows = (await as(owner).get('/api/people?search=mohan').expect(200)).body.data;
      expect(rows[0]).toMatchObject({ relationToMe: 'Grandfather', years: '', generation: 1 });
    });

    it('quick search returns at most 8 with relation; options exclude a person', async () => {
      const found = (await as(owner).get('/api/people/search?q=sharma').expect(200)).body.data;
      expect(found.map((f) => f.relationToMe).sort()).toEqual(['Father', 'Grandfather', 'You']);
      expect((await as(owner).get('/api/people/search?q=').expect(200)).body.data).toEqual([]);
      const opts = (await as(owner).get(`/api/people/options?q=sharma&exclude=${me}`).expect(200)).body.data;
      expect(opts.map((o) => o.name).sort()).toEqual(['Ramesh Sharma', 'Suresh Sharma']);
      // regex characters are safe
      await as(owner).get('/api/people/search?q=(.*').expect(200);
    });

    it('suggestions list values already in the tree', async () => {
      const res = (await as(owner).get('/api/people/suggestions').expect(200)).body.data;
      expect(res.gotra).toEqual(['Bharadwaj']);
    });
  });

  describe('order of brothers and sisters', () => {
    let wife: string;
    const kids: Record<string, string> = {};
    const add = async (name: string, year?: number) => {
      kids[name] = await addPerson(app, owner, treeId, name, 'male', {
        ...rel(me, 'son', { otherParentId: wife }),
        ...(year ? { birth: { date: { year } } } : {}),
      });
    };
    const names = (list: any[]) => list.map((c) => c.name.split(' ')[0]);

    beforeEach(async () => {
      wife = await addPerson(app, owner, treeId, 'Priya', 'female', rel(me, 'spouse'));
      await add('A');
      await add('B', 1996);
      await add('C');
      await add('D', 1992);
      await add('E');
    });

    it('dated children are in birth order; undated keep the place they were added', async () => {
      const children = (await as(owner).get(`/api/people/${me}`).expect(200)).body.data.family.children;
      expect(names(children)).toEqual(['A', 'D', 'C', 'B', 'E']);
    });

    it('saving a new order moves undated children; dated ones stay in birth order; both parents and the tree agree', async () => {
      const order = ['E', 'A', 'B', 'C', 'D'].map((n) => kids[n]);
      const res = await as(editor).put(`/api/people/${me}/children-order`).send({ childIds: order }).expect(200);
      expect(res.body.msg).toMatch(/birth order/);
      const expected = ['E', 'A', 'D', 'C', 'B'];
      expect(names((await as(owner).get(`/api/people/${me}`).expect(200)).body.data.family.children)).toEqual(expected);
      expect(names((await as(owner).get(`/api/people/${wife}`).expect(200)).body.data.family.children)).toEqual(expected);
      // A brother's view lists his siblings in the same order.
      expect(names((await as(owner).get(`/api/people/${kids.A}`).expect(200)).body.data.family.siblings)).toEqual(['E', 'D', 'C', 'B']);
      // The tree draws them left to right in this order.
      const view = (await as(owner).get(`/api/tree-view?focus=${me}&mode=descendants&generations=2`).expect(200)).body.data;
      const drawn = view.parentChild.filter((l) => l.parent === me).map((l) => view.nodes.find((n) => n._id === l.child).firstName);
      expect(drawn).toEqual(expected);
      expect(await ActivityLogModel.countDocuments({ action: 'person.childrenReordered' })).toBe(1);
    });

    it('rejects a list that is not exactly the children; viewers cannot reorder', async () => {
      const all = Object.values(kids);
      await as(owner).put(`/api/people/${me}/children-order`).send({ childIds: all.slice(1) }).expect(400);
      await as(owner).put(`/api/people/${me}/children-order`).send({ childIds: [...all.slice(1), wife] }).expect(400);
      await as(owner).put(`/api/people/${me}/children-order`).send({ childIds: [...all, all[0]] }).expect(400);
      await as(owner).put(`/api/people/${me}/children-order`).send({ childIds: ['x'] }).expect(400);
      await as(viewer).put(`/api/people/${me}/children-order`).send({ childIds: all }).expect(403);
    });
  });

  describe('life events', () => {
    it('create, update, delete with validation and roles', async () => {
      const created = await as(owner).post(`/api/people/${me}/events`).send({ type: 'job', title: 'Engineer', date: { year: 2015 } }).expect(201);
      const id = created.body.data._id;
      await as(owner).post(`/api/people/${me}/events`).send({ type: 'party' }).expect(400);
      await as(owner).post(`/api/people/${me}/events`).send({ type: 'job', date: { year: 2999 } }).expect(400);
      await as(viewer).post(`/api/people/${me}/events`).send({ type: 'job' }).expect(403);
      const updated = await as(editor).put(`/api/life-events/${id}`).send({ title: 'Senior Engineer', place: 'Pune' }).expect(200);
      expect(updated.body.data).toMatchObject({ title: 'Senior Engineer', place: 'Pune', type: 'job' });
      await as(owner).delete(`/api/life-events/${id}`).expect(200);
      await as(owner).delete(`/api/life-events/${id}`).expect(404);
    });
  });
});
