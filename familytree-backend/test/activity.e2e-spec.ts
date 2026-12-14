import { INestApplication } from '@nestjs/common';
import { addMember, asUser, createTree, signUp } from './helpers';
import { clearDatabase, startTestApp, stopTestApp } from './testApp';

describe('Activity log (API)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startTestApp();
  });
  beforeEach(async () => {
    await clearDatabase();
  });
  afterAll(async () => {
    await stopTestApp(app);
  });

  it('lists this tree only, newest first, with actor name, paged', async () => {
    const owner = await signUp(app, 'Owner');
    const viewer = await signUp(app, 'Viewer');
    const treeId = await createTree(app, owner, 'Tree One');
    await createTree(app, owner, 'Tree Two');
    await addMember(treeId, viewer, 'VIEWER');
    await asUser(app, owner, treeId).put('/api/trees/current').send({ name: 'Tree One Renamed' }).expect(200);

    const res = await asUser(app, viewer, treeId).get('/api/activity?limit=1').expect(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ action: 'tree.updated', actor: { name: 'Owner' } });
    expect(res.body.meta).toEqual({ currentPage: 1, recordsPerPage: 1, totalRecords: 2, totalPages: 2 });

    const page2 = await asUser(app, viewer, treeId).get('/api/activity?limit=1&page=2').expect(200);
    expect(page2.body.data[0].action).toBe('tree.created');
    expect(page2.body.meta).toBeUndefined();
  });

  it('filters by action and ignores unsafe filter values', async () => {
    const owner = await signUp(app);
    const treeId = await createTree(app, owner);
    await asUser(app, owner, treeId).put('/api/trees/current').send({ description: 'Hello' }).expect(200);
    const res = await asUser(app, owner, treeId).get('/api/activity?action=tree.created&entityId=%7B%22%24gt%22%3A%22%22%7D').expect(200);
    expect(res.body.data.map((a) => a.action)).toEqual(['tree.created']);
  });

  it('outsiders cannot read it', async () => {
    const owner = await signUp(app);
    const outsider = await signUp(app);
    const treeId = await createTree(app, owner);
    await asUser(app, outsider, treeId).get('/api/activity').expect(403);
  });
});
