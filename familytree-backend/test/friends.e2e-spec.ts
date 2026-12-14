import { INestApplication } from '@nestjs/common';
import FriendshipModel from '../src/modules/people/model/friendship.model';
import PersonModel from '../src/modules/people/model/person.model';
import { addMember, addPerson, asUser, createTree, rel, signUp, TestUser } from './helpers';
import { clearDatabase, startTestApp, stopTestApp } from './testApp';

describe('Family friends (API)', () => {
  let app: INestApplication;
  let owner: TestUser;
  let viewer: TestUser;
  let treeId: string;
  let me: string;
  let dad: string;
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
    me = await addPerson(app, owner, treeId, 'Arjun', 'male', { isSelf: true, lastName: 'Sharma' });
    dad = await addPerson(app, owner, treeId, 'Suresh', 'male', rel(me, 'father'));
  });
  afterAll(async () => {
    await stopTestApp(app);
  });

  it('adding a Friend of someone creates a family friend and the friendship (no last name copied)', async () => {
    const res = await as().post('/api/people').send({ firstName: 'Mitra', gender: 'male', ...rel(me, 'friend') }).expect(201);
    const id = res.body.data._id;
    expect(res.body.data).toMatchObject({ isFamilyFriend: true, lastName: '' });
    expect(await FriendshipModel.countDocuments({ tree: treeId, people: { $all: [me, id] } })).toBe(1);

    const profile = (await as().get(`/api/people/${id}`).expect(200)).body.data;
    expect(profile.relationToMe).toBe('Friend');
    expect(profile.family.friends[0]).toMatchObject({ _id: me, name: 'Arjun Sharma' });
    const mine = (await as().get(`/api/people/${me}`).expect(200)).body.data;
    expect(mine.family.friends[0]).toMatchObject({ _id: id, relationToMe: 'Friend' });
  });

  it('family friends are kept out of the tree and the "not linked" list, and listed separately', async () => {
    const mitra = await addPerson(app, owner, treeId, 'Mitra', 'male', rel(me, 'friend'));
    const pandit = await addPerson(app, owner, treeId, 'Pandit', 'male', { isFamilyFriend: true });
    const loner = await addPerson(app, owner, treeId, 'Loner', 'male');
    const view = (await as().get('/api/tree-view').expect(200)).body.data;
    expect(view.nodes.map((n) => n._id).sort()).toEqual([me, dad].sort());
    expect(view.unconnected.map((u) => u._id)).toEqual([loner]);
    expect(view.friends).toEqual([
      { _id: mitra, name: 'Mitra', years: '', nameUnknown: false, friendOf: [{ _id: me, name: 'Arjun Sharma' }] },
      { _id: pandit, name: 'Pandit', years: '', nameUnknown: false, friendOf: [] },
    ]);
    await as().get(`/api/tree-view?focus=${mitra}`).expect(400);

    const list = (await as().get('/api/people?circle=friends').expect(200)).body;
    expect(list.data.map((r) => r.name).sort()).toEqual(['Mitra', 'Pandit']);
    expect(list.data[0]).toMatchObject({ isFamilyFriend: true, inTree: false, generation: null });
    expect(list.summary).toMatchObject({ total: 5, friends: 2, unconnected: 1 });
    const family = (await as().get('/api/people?circle=family').expect(200)).body.data.map((r) => r.name).sort();
    expect(family).toEqual(['Arjun Sharma', 'Loner', 'Suresh Sharma']);
    const noParents = (await as().get('/api/people?missing=parents').expect(200)).body.data.map((r) => r.name);
    expect(noParents).not.toContain('Mitra');
    const pRel = (await as().get(`/api/people/${pandit}`).expect(200)).body.data.relationToMe;
    expect(pRel).toBe('Family friend');
  });

  it('link and unlink friends with rules and roles', async () => {
    const pandit = await addPerson(app, owner, treeId, 'Pandit', 'male', { isFamilyFriend: true });
    const res = await as().post('/api/relationships/friends').send({ personAId: pandit, personBId: dad }).expect(201);
    await as().post('/api/relationships/friends').send({ personAId: dad, personBId: pandit }).expect(409);
    await as().post('/api/relationships/friends').send({ personAId: dad, personBId: dad }).expect(400);
    await as(viewer).post('/api/relationships/friends').send({ personAId: pandit, personBId: me }).expect(403);
    expect((await as().get(`/api/people/${dad}/relation?to=${pandit}`).expect(200)).body.data.label).toBe('Friend');
    await as().delete(`/api/relationships/friends/${res.body.data._id}`).expect(200);
    await as().delete(`/api/relationships/friends/${res.body.data._id}`).expect(404);
  });

  it('a family friend can later become family (edit flag) and then appears in the tree when linked', async () => {
    const mitra = await addPerson(app, owner, treeId, 'Mitra', 'female', rel(me, 'friend'));
    await as().put(`/api/people/${mitra}`).send({ isFamilyFriend: false }).expect(200);
    await as().post('/api/relationships/partnerships').send({ personAId: me, personBId: mitra }).expect(201);
    const view = (await as().get('/api/tree-view').expect(200)).body.data;
    expect(view.nodes.map((n) => n._id)).toContain(mitra);
    expect(view.friends).toEqual([]);
    expect((await PersonModel.findById(mitra).lean()).isFamilyFriend).toBe(false);
  });

  it('deleting removes friendships with the person; restoring brings them back', async () => {
    const mitra = await addPerson(app, owner, treeId, 'Mitra', 'male', rel(me, 'friend'));
    const del = await as().delete(`/api/people/${mitra}`).expect(200);
    expect(del.body.data.removed.friendships).toBe(1);
    expect(await FriendshipModel.countDocuments({ tree: treeId, isDeleted: false })).toBe(0);
    const res = await as().post(`/api/people/${mitra}/restore`).expect(200);
    expect(res.body.data.restoredLinks).toBe(1);
    expect(await FriendshipModel.countDocuments({ tree: treeId, isDeleted: false })).toBe(1);
  });

  it('a tree of only family friends has no focus but lists them', async () => {
    const other = await createTree(app, owner, 'Friends Only');
    await addPerson(app, owner, other, 'Pandit', 'male', { isFamilyFriend: true });
    const view = (await asUser(app, owner, other).get('/api/tree-view').expect(200)).body.data;
    expect(view).toMatchObject({ focusId: null, nodes: [], total: 1 });
    expect(view.friends).toHaveLength(1);
  });
});
