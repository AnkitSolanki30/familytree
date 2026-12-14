import { INestApplication } from '@nestjs/common';
import ActivityLogModel from '../src/modules/activityLog/model/activityLog.model';
import MembershipModel from '../src/modules/trees/model/membership.model';
import TreeModel from '../src/modules/trees/model/tree.model';
import { TreesCleanupService } from '../src/modules/trees/treesCleanup.service';
import UserModel from '../src/modules/user/model/user.model';
import { addMember, api, asUser, createTree, signUp, TestUser } from './helpers';
import { clearDatabase, startTestApp, stopTestApp } from './testApp';

const DAY = 24 * 60 * 60 * 1000;

describe('Trees, roles and members (API)', () => {
  let app: INestApplication;
  let owner: TestUser;
  let editor: TestUser;
  let contributor: TestUser;
  let viewer: TestUser;
  let outsider: TestUser;
  let treeId: string;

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
    treeId = await createTree(app, owner, 'Sharma Parivar');
    await addMember(treeId, editor, 'EDITOR');
    await addMember(treeId, contributor, 'CONTRIBUTOR');
    await addMember(treeId, viewer, 'VIEWER');
  });
  afterAll(async () => {
    await stopTestApp(app);
  });

  describe('create and list', () => {
    it('creates a tree with the creator as Owner and records activity', async () => {
      const res = await asUser(app, owner).post('/api/trees').send({ name: '  Verma   Family ', description: 'Mum’s side' }).expect(201);
      expect(res.body.data).toMatchObject({ name: 'Verma Family', role: 'OWNER', plan: 'free' });
      expect(res.body.data.usage).toMatchObject({ people: 0, peopleLimit: 250 });
      const membership = await MembershipModel.findOne({ tree: res.body.data._id }).lean();
      expect(membership.role).toBe('OWNER');
      expect(await ActivityLogModel.exists({ tree: res.body.data._id, action: 'tree.created' })).toBeTruthy();
      expect(String((await UserModel.findById(owner.userId).lean()).lastTreeId)).toBe(res.body.data._id);
    });

    it('validates name and refuses a duplicate name for the same owner (any case)', async () => {
      await asUser(app, owner).post('/api/trees').send({ name: 'ab' }).expect(400);
      await asUser(app, owner).post('/api/trees').send({ name: 'x'.repeat(61) }).expect(400);
      await asUser(app, owner).post('/api/trees').send({ name: 'Valid', description: 'x'.repeat(501) }).expect(400);
      expect((await asUser(app, owner).post('/api/trees').send({ name: 'sharma parivar' }).expect(409)).body.message).toMatch(/already have/);
      // another user may use the same name
      await asUser(app, outsider).post('/api/trees').send({ name: 'Sharma Parivar' }).expect(201);
    });

    it('lists only my trees with my role', async () => {
      const res = await asUser(app, viewer).get('/api/trees').expect(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0]).toMatchObject({ name: 'Sharma Parivar', role: 'VIEWER' });
      expect(res.body.data[0].permissions).not.toContain('people.create');
      expect((await asUser(app, outsider).get('/api/trees').expect(200)).body.data).toHaveLength(0);
    });

    it('requires sign-in', async () => {
      await api(app).post('/api/trees').send({ name: 'Anon Tree' }).expect(401);
      await api(app).get('/api/trees').expect(401);
    });
  });

  describe('tree access guard', () => {
    it('GET /trees/current returns role, permissions and usage for each member', async () => {
      for (const [user, role] of [
        [owner, 'OWNER'],
        [editor, 'EDITOR'],
        [contributor, 'CONTRIBUTOR'],
        [viewer, 'VIEWER'],
      ] as Array<[TestUser, string]>) {
        const res = await asUser(app, user, treeId).get('/api/trees/current').expect(200);
        expect(res.body.data.role).toBe(role);
      }
    });

    it('missing or bad X-Tree-Id → 400; not a member → 403; removed member → 403', async () => {
      await asUser(app, owner).get('/api/trees/current').expect(400);
      await asUser(app, owner, 'not-an-id').get('/api/trees/current').expect(400);
      const res = await asUser(app, outsider, treeId).get('/api/trees/current').expect(403);
      expect(res.body.message).toBe('You are not a member of this family tree.');
      await MembershipModel.updateOne({ tree: treeId, user: viewer.userId }, { $set: { isDeleted: true } });
      await asUser(app, viewer, treeId).get('/api/trees/current').expect(403);
    });

    it('updates lastActiveAt at most hourly', async () => {
      await asUser(app, viewer, treeId).get('/api/trees/current').expect(200);
      await new Promise((r) => setTimeout(r, 50));
      const first = (await MembershipModel.findOne({ tree: treeId, user: viewer.userId }).lean()).lastActiveAt;
      expect(first).toBeTruthy();
      await asUser(app, viewer, treeId).get('/api/trees/current').expect(200);
      await new Promise((r) => setTimeout(r, 50));
      const second = (await MembershipModel.findOne({ tree: treeId, user: viewer.userId }).lean()).lastActiveAt;
      expect(second.getTime()).toBe(first.getTime());
    });
  });

  describe('update', () => {
    it('Owner renames; activity records the change', async () => {
      const res = await asUser(app, owner, treeId).put('/api/trees/current').send({ name: 'Sharma Family' }).expect(200);
      expect(res.body.data.name).toBe('Sharma Family');
      const log = await ActivityLogModel.findOne({ tree: treeId, action: 'tree.updated' }).lean();
      expect(log.changes).toEqual([{ field: 'name', from: 'Sharma Parivar', to: 'Sharma Family' }]);
    });

    it('Editor, Contributor and Viewer cannot rename (403)', async () => {
      for (const user of [editor, contributor, viewer]) {
        await asUser(app, user, treeId).put('/api/trees/current').send({ name: 'Hacked' }).expect(403);
      }
    });

    it('renaming to another of my tree names → 409; same name → ok', async () => {
      await createTree(app, owner, 'Second Tree');
      await asUser(app, owner, treeId).put('/api/trees/current').send({ name: 'second tree' }).expect(409);
      await asUser(app, owner, treeId).put('/api/trees/current').send({ name: 'Sharma Parivar' }).expect(200);
    });

    it('home person must belong to the tree', async () => {
      await asUser(app, owner, treeId).put('/api/trees/current/home-person').send({ personId: '507f1f77bcf86cd799439011' }).expect(400);
      await asUser(app, owner, treeId).put('/api/trees/current/home-person').send({ personId: null }).expect(200);
      await asUser(app, viewer, treeId).put('/api/trees/current/home-person').send({ personId: null }).expect(403);
      await asUser(app, viewer, treeId).put('/api/trees/current/my-home-person').send({ personId: null }).expect(200);
    });
  });

  describe('delete and restore', () => {
    it('needs the exact name; then the tree is closed to everyone and listed as restorable', async () => {
      await asUser(app, owner, treeId).delete('/api/trees/current').send({ confirmName: 'sharma parivar' }).expect(400);
      await asUser(app, editor, treeId).delete('/api/trees/current').send({ confirmName: 'Sharma Parivar' }).expect(403);
      await asUser(app, owner, treeId).delete('/api/trees/current').send({ confirmName: 'Sharma Parivar' }).expect(200);
      await asUser(app, owner, treeId).get('/api/trees/current').expect(403);
      await asUser(app, editor, treeId).get('/api/trees/current').expect(403);
      expect((await asUser(app, owner).get('/api/trees').expect(200)).body.data).toHaveLength(0);
      const deleted = await asUser(app, owner).get('/api/trees?deleted=true').expect(200);
      expect(deleted.body.data).toEqual([expect.objectContaining({ name: 'Sharma Parivar', daysLeft: 30 })]);
      expect((await asUser(app, editor).get('/api/trees?deleted=true').expect(200)).body.data).toHaveLength(0);
    });

    it('only the Owner restores, within 30 days', async () => {
      await asUser(app, owner, treeId).delete('/api/trees/current').send({ confirmName: 'Sharma Parivar' }).expect(200);
      await asUser(app, editor).post(`/api/trees/${treeId}/restore`).expect(404);
      await asUser(app, owner).post(`/api/trees/not-an-id/restore`).expect(400);
      await asUser(app, owner).post(`/api/trees/${treeId}/restore`).expect(200);
      await asUser(app, editor, treeId).get('/api/trees/current').expect(200);
      await asUser(app, owner, treeId).delete('/api/trees/current').send({ confirmName: 'Sharma Parivar' }).expect(200);
      await TreeModel.updateOne({ _id: treeId }, { $set: { deletedAt: new Date(Date.now() - 31 * DAY) } });
      expect((await asUser(app, owner).post(`/api/trees/${treeId}/restore`).expect(400)).body.message).toMatch(/more than 30 days/);
    });

    it('daily clean-up purges trees deleted over 30 days ago with all their data', async () => {
      const keepId = await createTree(app, owner, 'Keep Me');
      await asUser(app, owner, treeId).delete('/api/trees/current').send({ confirmName: 'Sharma Parivar' }).expect(200);
      await TreeModel.updateOne({ _id: treeId }, { $set: { deletedAt: new Date(Date.now() - 31 * DAY) } });
      const purged = await app.get(TreesCleanupService).purgeDeletedTrees();
      expect(purged).toBe(1);
      expect(await TreeModel.exists({ _id: treeId })).toBeNull();
      expect(await MembershipModel.countDocuments({ tree: treeId })).toBe(0);
      expect(await ActivityLogModel.countDocuments({ tree: treeId })).toBe(0);
      expect(await TreeModel.exists({ _id: keepId })).toBeTruthy();
    });
  });

  describe('ownership, leaving and members', () => {
    it('transfers ownership to an Editor only, with the exact name', async () => {
      const editorMembership = await MembershipModel.findOne({ tree: treeId, user: editor.userId }).lean();
      const viewerMembership = await MembershipModel.findOne({ tree: treeId, user: viewer.userId }).lean();
      await asUser(app, owner, treeId)
        .post('/api/trees/current/transfer')
        .send({ membershipId: String(viewerMembership._id), confirmName: 'Sharma Parivar' })
        .expect(400);
      await asUser(app, owner, treeId)
        .post('/api/trees/current/transfer')
        .send({ membershipId: String(editorMembership._id), confirmName: 'wrong' })
        .expect(400);
      await asUser(app, editor, treeId)
        .post('/api/trees/current/transfer')
        .send({ membershipId: String(editorMembership._id), confirmName: 'Sharma Parivar' })
        .expect(403);
      await asUser(app, owner, treeId)
        .post('/api/trees/current/transfer')
        .send({ membershipId: String(editorMembership._id), confirmName: 'Sharma Parivar' })
        .expect(200);
      expect((await asUser(app, editor, treeId).get('/api/trees/current')).body.data.role).toBe('OWNER');
      expect((await asUser(app, owner, treeId).get('/api/trees/current')).body.data.role).toBe('EDITOR');
      expect(await MembershipModel.countDocuments({ tree: treeId, role: 'OWNER', isDeleted: false })).toBe(1);
      expect(String((await TreeModel.findById(treeId).lean()).owner)).toBe(editor.userId);
    });

    it('Owner cannot leave; others can, and then lose access', async () => {
      await asUser(app, owner, treeId).post('/api/trees/current/leave').expect(400);
      await asUser(app, viewer, treeId).post('/api/trees/current/leave').expect(200);
      await asUser(app, viewer, treeId).get('/api/trees/current').expect(403);
    });

    it('members list for everyone; only Owner changes roles or removes', async () => {
      const list = await asUser(app, viewer, treeId).get('/api/trees/current/members').expect(200);
      expect(list.body.data.map((m) => m.role)).toEqual(['OWNER', 'EDITOR', 'CONTRIBUTOR', 'VIEWER']);
      expect(JSON.stringify(list.body.data)).not.toContain(viewer.phone);
      const viewerM = list.body.data.find((m) => m.role === 'VIEWER');
      const ownerM = list.body.data.find((m) => m.role === 'OWNER');

      await asUser(app, editor, treeId).put(`/api/trees/current/members/${viewerM._id}`).send({ role: 'EDITOR' }).expect(403);
      await asUser(app, owner, treeId).put(`/api/trees/current/members/${viewerM._id}`).send({ role: 'OWNER' }).expect(400);
      await asUser(app, owner, treeId).put(`/api/trees/current/members/${ownerM._id}`).send({ role: 'VIEWER' }).expect(403);
      await asUser(app, owner, treeId).put(`/api/trees/current/members/${viewerM._id}`).send({ role: 'EDITOR' }).expect(200);
      expect((await asUser(app, viewer, treeId).get('/api/trees/current')).body.data.role).toBe('EDITOR');

      await asUser(app, owner, treeId).delete(`/api/trees/current/members/${ownerM._id}`).expect(403);
      await asUser(app, owner, treeId).delete(`/api/trees/current/members/${viewerM._id}`).expect(200);
      await asUser(app, viewer, treeId).get('/api/trees/current').expect(403);
      await asUser(app, owner, treeId).delete('/api/trees/current/members/507f1f77bcf86cd799439011').expect(404);
    });

    it("cannot touch another tree's members", async () => {
      const otherTree = await createTree(app, outsider, 'Other Tree');
      const otherOwner = await MembershipModel.findOne({ tree: otherTree }).lean();
      await asUser(app, owner, treeId).delete(`/api/trees/current/members/${otherOwner._id}`).expect(404);
    });
  });

  describe('account deletion clean-up', () => {
    it('passes ownership to the longest-serving Editor, or deletes the tree when there is none', async () => {
      const soloTree = await createTree(app, owner, 'Solo Tree');
      await UserModel.updateOne({ _id: owner.userId }, { $set: { status: 'pendingDeletion', deletionRequestedAt: new Date(Date.now() - 31 * DAY) } });
      const count = await app.get(TreesCleanupService).processAccountDeletions();
      expect(count).toBe(1);
      expect(String((await TreeModel.findById(treeId).lean()).owner)).toBe(editor.userId);
      expect((await TreeModel.findById(soloTree).lean()).isDeleted).toBe(true);
      const gone = await UserModel.findById(owner.userId).lean();
      expect(gone).toMatchObject({ name: 'Deleted user', status: 'deleted' });
      expect(gone.phone).toBeUndefined();
      await asUser(app, owner).get('/api/users/me').expect(401);
    });

    it('does nothing before 30 days', async () => {
      await UserModel.updateOne({ _id: owner.userId }, { $set: { status: 'pendingDeletion', deletionRequestedAt: new Date(Date.now() - 5 * DAY) } });
      expect(await app.get(TreesCleanupService).processAccountDeletions()).toBe(0);
    });
  });
});
