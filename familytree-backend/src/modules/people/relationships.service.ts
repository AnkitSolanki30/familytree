import { Injectable } from '@nestjs/common';
import { isValidObjectId, pick } from '../../shared/utils/common';
import messages from '../../shared/utils/messages';
import { cleanPartialDate, validatePartialDate } from '../../shared/utils/partialDate';
import { sendBadRequest, sendConflict, sendNotFound } from '../../shared/utils/response';
import { diffChanges } from '../activityLog/activityLog.helpers';
import { ActivityLogService } from '../activityLog/activityLog.service';
import { TreeGraphService } from '../treeGraph/treeGraph.service';
import FriendshipModel from './model/friendship.model';
import ParentChildModel from './model/parentChild.model';
import PartnershipModel from './model/partnership.model';
import { fullName } from './people.helpers';
import { PeopleService } from './people.service';
import { checkFriendship, checkParentLink, checkPartnership, defaultOtherParent, LinkProblem, sortedPair } from './relationships.helpers';
import { childrenOf, parentsOf, partnersOf } from '../treeGraph/graph.helpers';

@Injectable()
export class RelationshipsService {
  constructor(
    private readonly activity: ActivityLogService,
    private readonly graphs: TreeGraphService,
    private readonly people: PeopleService,
  ) {}

  private fail(problem: LinkProblem) {
    const text = messages.relationships[problem.code];
    if (problem.status === 400) sendBadRequest(text);
    sendConflict(text);
  }

  private async findLink(treeId: string, id: string) {
    if (!isValidObjectId(id)) sendNotFound(messages.relationships.not_found);
    const link = await ParentChildModel.findOne({ _id: id, tree: treeId, isDeleted: false }).lean();
    if (!link) sendNotFound(messages.relationships.not_found);
    return link;
  }

  private async findPartnership(treeId: string, id: string) {
    if (!isValidObjectId(id)) sendNotFound(messages.relationships.not_found);
    const p = await PartnershipModel.findOne({ _id: id, tree: treeId, isDeleted: false }).lean();
    if (!p) sendNotFound(messages.relationships.not_found);
    return p;
  }

  private checkDates(body: any) {
    for (const [label, d] of [
      ['start date', body.start?.date],
      ['end date', body.end?.date],
    ]) {
      const err = validatePartialDate(d, label as string);
      if (err) sendBadRequest(err);
    }
  }

  // ───────── parent–child ─────────

  /**
   * Links a parent and a child. The parent's spouse is linked as the other parent too
   * (body.otherParentId: left out → current spouse if exactly one, null → nobody, id → that partner).
   * If the other parent can't be linked (already a parent, two biological parents, loop) it is skipped with a note.
   */
  async addParentChild(treeId: string, body: { parentId: string; childId: string; type?: string; otherParentId?: string | null }, req: any) {
    const type = body.type || 'biological';
    if (body.parentId === body.childId) this.fail({ status: 400, code: 'self_link' });
    const parent = await this.people.findPerson(treeId, body.parentId);
    const child = await this.people.findPerson(treeId, body.childId);
    const { ix } = await this.graphs.loadGraph(treeId);
    const existing = await ParentChildModel.find({ tree: treeId, child: body.childId, isDeleted: false }).lean();
    const problem = checkParentLink(
      ix,
      body.parentId,
      body.childId,
      type,
      existing.map((l) => ({ parent: String(l.parent), type: l.type })),
    );
    if (problem) this.fail(problem);

    let otherId: string | null = null;
    if (typeof body.otherParentId === 'string') {
      const coParent = childrenOf(ix, body.parentId).some((c) => parentsOf(ix, c).includes(body.otherParentId as string));
      if (!partnersOf(ix, body.parentId).includes(body.otherParentId) && !coParent) sendBadRequest(messages.people.other_parent_not_partner);
      otherId = body.otherParentId;
    } else if (body.otherParentId === undefined) {
      otherId = defaultOtherParent(ix, body.parentId);
    }

    const order = await ParentChildModel.countDocuments({ tree: treeId, parent: body.parentId, isDeleted: false });
    const link = await ParentChildModel.create({
      tree: treeId,
      parent: body.parentId,
      child: body.childId,
      type,
      order,
      createdBy: req.headers.user_id,
    });
    await this.activity.log(req, {
      action: 'relationship.created',
      entityType: 'parentChild',
      entityId: link._id,
      description: `Linked ${fullName(parent)} as parent of ${fullName(child)}`,
    });

    const notes: { code: string; message: string }[] = [];
    let alsoLinked: { _id: string; name: string } | null = null;
    if (otherId) {
      const other = await this.people.findPerson(treeId, otherId);
      const now = existing.map((l) => ({ parent: String(l.parent), type: l.type })).concat([{ parent: body.parentId, type }]);
      const otherProblem = checkParentLink(ix, otherId, body.childId, type, now);
      if (otherProblem) {
        const why =
          otherProblem.code === 'duplicate'
            ? 'they are already a parent'
            : otherProblem.code === 'max_parents'
              ? `${fullName(child)} already has two biological parents`
              : 'it would make a person their own ancestor';
        notes.push({ code: 'other_parent_skipped', message: `${fullName(other)} was not linked as a parent: ${why}.` });
      } else {
        const otherOrder = await ParentChildModel.countDocuments({ tree: treeId, parent: otherId, isDeleted: false });
        const second = await ParentChildModel.create({ tree: treeId, parent: otherId, child: body.childId, type, order: otherOrder, createdBy: req.headers.user_id });
        await this.activity.log(req, {
          action: 'relationship.created',
          entityType: 'parentChild',
          entityId: second._id,
          description: `Linked ${fullName(other)} as parent of ${fullName(child)}`,
        });
        alsoLinked = { _id: otherId, name: fullName(other) };
      }
    }

    const warnings = [...notes, ...(await this.people.warningsFor(treeId, body.childId))];
    const msg = alsoLinked ? messages.relationships.linked_both(alsoLinked.name) : messages.relationships.linked;
    return { data: { ...link.toObject(), alsoLinked }, warnings, msg };
  }

  async updateParentChild(treeId: string, id: string, body: { type?: string; order?: number }, req: any) {
    const before = await this.findLink(treeId, id);
    const update = pick(body, ['type', 'order']) as Record<string, any>;
    if (update.type === 'biological' && before.type !== 'biological') {
      const bio = await ParentChildModel.countDocuments({ tree: treeId, child: before.child, type: 'biological', isDeleted: false });
      if (bio >= 2) this.fail({ status: 409, code: 'max_parents' });
    }
    const after = await ParentChildModel.findByIdAndUpdate(id, { $set: update }, { new: true }).lean();
    const changes = diffChanges(before, after, ['type', 'order']);
    if (changes.length) {
      await this.activity.log(req, { action: 'relationship.updated', entityType: 'parentChild', entityId: id, description: 'Changed a parent link', changes });
    }
    return { data: after, msg: messages.relationships.updated };
  }

  async removeParentChild(treeId: string, id: string, req: any) {
    const link = await this.findLink(treeId, id);
    await ParentChildModel.updateOne({ _id: id }, { $set: { isDeleted: true, deletedAt: new Date() } });
    await this.activity.log(req, {
      action: 'relationship.removed',
      entityType: 'parentChild',
      entityId: id,
      description: 'Removed a parent link',
      changes: [{ field: 'parent', from: String(link.parent), to: null }],
    });
    return { data: { _id: id }, msg: messages.relationships.removed };
  }

  // ───────── friendships ─────────

  /** Links two people as friends. A person who has no family links yet is marked as a family friend. */
  async addFriendship(treeId: string, body: { personAId: string; personBId: string }, req: any) {
    if (body.personAId === body.personBId) this.fail({ status: 400, code: 'self_link' });
    const a = await this.people.findPerson(treeId, body.personAId);
    const b = await this.people.findPerson(treeId, body.personBId);
    const { ix } = await this.graphs.loadGraph(treeId);
    const problem = checkFriendship(ix, body.personAId, body.personBId);
    if (problem) this.fail(problem);
    const friendship = await FriendshipModel.create({
      tree: treeId,
      people: sortedPair(body.personAId, body.personBId),
      createdBy: req.headers.user_id,
    });
    await this.activity.log(req, {
      action: 'relationship.created',
      entityType: 'friendship',
      entityId: friendship._id,
      description: `Linked ${fullName(a)} and ${fullName(b)} as friends`,
    });
    return { data: friendship.toObject(), warnings: [], msg: messages.relationships.linked };
  }

  async removeFriendship(treeId: string, id: string, req: any) {
    if (!isValidObjectId(id)) sendNotFound(messages.relationships.not_found);
    const f = await FriendshipModel.findOne({ _id: id, tree: treeId, isDeleted: false }).lean();
    if (!f) sendNotFound(messages.relationships.not_found);
    await FriendshipModel.updateOne({ _id: id }, { $set: { isDeleted: true, deletedAt: new Date() } });
    await this.activity.log(req, { action: 'relationship.removed', entityType: 'friendship', entityId: id, description: 'Removed a friendship' });
    return { data: { _id: id }, msg: messages.relationships.removed };
  }

  // ───────── partnerships ─────────

  async addPartnership(treeId: string, body: Record<string, any>, req: any) {
    if (body.personAId === body.personBId) this.fail({ status: 400, code: 'self_link' });
    const a = await this.people.findPerson(treeId, body.personAId);
    const b = await this.people.findPerson(treeId, body.personBId);
    const { ix } = await this.graphs.loadGraph(treeId);
    const problem = checkPartnership(ix, body.personAId, body.personBId);
    if (problem) this.fail(problem);
    this.checkDates(body);
    const order = body.order ?? (await PartnershipModel.countDocuments({ tree: treeId, partners: body.personAId, isDeleted: false }));
    const partnership = await PartnershipModel.create({
      tree: treeId,
      partners: sortedPair(body.personAId, body.personBId),
      status: body.status || 'married',
      start: { date: cleanPartialDate(body.start?.date), place: body.start?.place ?? '' },
      end: { date: cleanPartialDate(body.end?.date) },
      order,
      createdBy: req.headers.user_id,
    });
    await this.activity.log(req, {
      action: 'relationship.created',
      entityType: 'partnership',
      entityId: partnership._id,
      description: `Linked ${fullName(a)} and ${fullName(b)} as partners`,
    });
    const warnings = [
      ...(await this.people.warningsFor(treeId, body.personAId)),
      ...(await this.people.warningsFor(treeId, body.personBId)),
    ];
    return { data: partnership.toObject(), warnings, msg: messages.relationships.linked };
  }

  async updatePartnership(treeId: string, id: string, body: Record<string, any>, req: any) {
    const before = await this.findPartnership(treeId, id);
    this.checkDates(body);
    const update: Record<string, any> = {};
    if (body.status !== undefined) update.status = body.status;
    if (body.order !== undefined) update.order = body.order;
    if (body.start !== undefined) {
      update.start = {
        date: body.start.date !== undefined ? cleanPartialDate(body.start.date) : before.start?.date ?? null,
        place: body.start.place !== undefined ? body.start.place : before.start?.place ?? '',
      };
    }
    if (body.end !== undefined) update.end = { date: cleanPartialDate(body.end.date) };
    const after = await PartnershipModel.findByIdAndUpdate(id, { $set: update }, { new: true }).lean();
    const changes = diffChanges(before, after, ['status', 'start', 'end', 'order']);
    if (changes.length) {
      await this.activity.log(req, { action: 'relationship.updated', entityType: 'partnership', entityId: id, description: 'Changed a partnership', changes });
    }
    const warnings = [];
    for (const pid of after.partners) warnings.push(...(await this.people.warningsFor(treeId, String(pid))));
    return { data: after, warnings, msg: messages.relationships.updated };
  }

  async removePartnership(treeId: string, id: string, req: any) {
    await this.findPartnership(treeId, id);
    await PartnershipModel.updateOne({ _id: id }, { $set: { isDeleted: true, deletedAt: new Date() } });
    await this.activity.log(req, { action: 'relationship.removed', entityType: 'partnership', entityId: id, description: 'Removed a partnership' });
    return { data: { _id: id }, msg: messages.relationships.removed };
  }
}
