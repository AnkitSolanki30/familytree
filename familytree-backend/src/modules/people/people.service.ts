import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import config from '../../config/config';
import { buildMeta, escapeRegex, isValidObjectId, pick, readPageQuery } from '../../shared/utils/common';
import messages from '../../shared/utils/messages';
import { compareDates, formatPartialDate, PartialDate } from '../../shared/utils/partialDate';
import { sendBadRequest, sendConflict, sendNotFound } from '../../shared/utils/response';
import { diffChanges } from '../activityLog/activityLog.helpers';
import { ActivityLogService } from '../activityLog/activityLog.service';
import ActivityLogModel from '../activityLog/model/activityLog.model';
import { branchIds, childrenOf, computeGenerations, displayName, familyFriendIds, parentsOf, partnersOf, Side, unconnectedIds } from '../treeGraph/graph.helpers';
import { GraphIndex } from '../treeGraph/graph.types';
import { relationOrNone } from '../treeGraph/relation.helpers';
import { TreeGraphService } from '../treeGraph/treeGraph.service';
import MembershipModel from '../trees/model/membership.model';
import TreeModel from '../trees/model/tree.model';
import { canRestore, daysLeftToRestore, planLimits } from '../trees/trees.helpers';
import FriendshipModel from './model/friendship.model';
import LifeEventModel from './model/lifeEvent.model';
import ParentChildModel from './model/parentChild.model';
import PartnershipModel from './model/partnership.model';
import PersonModel, { IPerson } from './model/person.model';
import {
  ageOf,
  completeness,
  fullName,
  initials,
  lifeYears,
  missingKeys,
  PERSON_FIELDS,
  personWarnings,
  preparePerson,
  SUGGEST_FIELDS,
  Warning,
} from './people.helpers';
import { orderChildren, Relation, sortedPair } from './relationships.helpers';

const RELATION_WORDS: Record<Relation, string> = {
  father: 'father',
  mother: 'mother',
  spouse: 'spouse',
  son: 'son',
  daughter: 'daughter',
  brother: 'brother',
  sister: 'sister',
  friend: 'friend',
};

const LIST_SORTS = ['name', 'birth', 'recent', 'generation'];
const CIRCLES = ['family', 'friends'];

@Injectable()
export class PeopleService {
  constructor(
    private readonly activity: ActivityLogService,
    private readonly graphs: TreeGraphService,
  ) {}

  // ───────────────────────── shared helpers ─────────────────────────

  async findPerson(treeId: string, id: string): Promise<IPerson> {
    if (!isValidObjectId(id)) sendNotFound(messages.people.not_found);
    const person = await PersonModel.findOne({ _id: id, tree: treeId, isDeleted: false }).lean<IPerson>();
    if (!person) sendNotFound(messages.people.not_found);
    return person;
  }

  /** Keeps tree.peopleCount equal to the real count (used for usage and limits). */
  async syncCount(treeId: string): Promise<number> {
    const count = await PersonModel.countDocuments({ tree: treeId, isDeleted: false });
    await TreeModel.updateOne({ _id: treeId }, { $set: { peopleCount: count } });
    return count;
  }

  async assertRoom(treeId: string, adding: number) {
    const tree = await TreeModel.findById(treeId).select('plan').lean();
    const limit = planLimits(tree?.plan).people;
    if (limit === null) return;
    const count = await PersonModel.countDocuments({ tree: treeId, isDeleted: false });
    if (count + adding > limit) sendConflict(messages.people.limit_reached);
  }

  /** Warnings for one person based on parents, children and partnerships stored now. */
  async warningsFor(treeId: string, personId: string): Promise<Warning[]> {
    const person = await PersonModel.findById(personId).lean();
    if (!person) return [];
    const [parentLinks, childLinks, partnerships] = await Promise.all([
      ParentChildModel.find({ tree: treeId, child: personId, isDeleted: false }).lean(),
      ParentChildModel.find({ tree: treeId, parent: personId, isDeleted: false }).lean(),
      PartnershipModel.find({ tree: treeId, partners: personId, isDeleted: false }).lean(),
    ]);
    const ids = [...parentLinks.map((l) => l.parent), ...childLinks.map((l) => l.child)];
    const others = await PersonModel.find({ _id: { $in: ids }, isDeleted: false }).select('firstName birth death isLiving').lean();
    const byId = new Map(others.map((o) => [String(o._id), o]));
    const asFather = person.gender !== 'female';
    return personWarnings(person, {
      parents: parentLinks.map((l) => byId.get(String(l.parent))).filter(Boolean),
      children: childLinks.map((l) => byId.get(String(l.child))).filter(Boolean).map((c) => ({ person: c, asFather })),
      partnerships,
    });
  }

  private async log(req: any, action: string, personId: any, description: string, extra: Record<string, any> = {}) {
    await this.activity.log(req, { action, entityType: 'person', entityId: personId, description, ...extra });
  }

  private async createLink(treeId: string, parent: any, child: any, type: string, req: any, order = 0) {
    return ParentChildModel.create({ tree: treeId, parent, child, type, order, createdBy: req.headers.user_id });
  }

  private async coupleIfNeeded(treeId: string, a: string, b: string, req: any) {
    const pair = sortedPair(a, b);
    const exists = await PartnershipModel.exists({ tree: treeId, partners: { $all: pair }, isDeleted: false });
    if (exists) return;
    await PartnershipModel.create({ tree: treeId, partners: pair, status: 'married', createdBy: req.headers.user_id });
  }

  // ───────────────────────── create ─────────────────────────

  async create(treeId: string, body: Record<string, any>, req: any) {
    const { relativeOf, isSelf, ...input } = body;
    const fields: Record<string, any> = pick(input, PERSON_FIELDS);

    if (isSelf && req.headers.member_person) {
      const linked = await PersonModel.exists({ _id: req.headers.member_person, tree: treeId, isDeleted: false });
      if (linked) sendConflict(messages.people.self_already_linked);
    }

    let anchor: IPerson | null = null;
    let otherParent: IPerson | null = null;
    const relation: Relation | undefined = relativeOf?.relation;
    const linkType = relativeOf?.linkType || 'biological';
    let anchorParentLinks: any[] = [];
    let extraPeople = 0;

    if (relativeOf) {
      anchor = await this.findPerson(treeId, relativeOf.personId);
      const anchorId = String(anchor._id);
      if (relation === 'father' || relation === 'mother') {
        anchorParentLinks = await ParentChildModel.find({ tree: treeId, child: anchorId, isDeleted: false }).lean();
        if (linkType === 'biological' && anchorParentLinks.filter((l) => l.type === 'biological').length >= 2) {
          sendConflict(messages.people.has_two_parents);
        }
      }
      if ((relation === 'son' || relation === 'daughter') && relativeOf.otherParentId) {
        const isPartner = await PartnershipModel.exists({
          tree: treeId,
          partners: { $all: [anchorId, relativeOf.otherParentId] },
          isDeleted: false,
        });
        // A co-parent (already a parent of this person's other children) is accepted too.
        const isCoParent =
          !isPartner &&
          (await ParentChildModel.exists({
            tree: treeId,
            parent: relativeOf.otherParentId,
            isDeleted: false,
            child: { $in: (await ParentChildModel.find({ tree: treeId, parent: anchorId, isDeleted: false }).select('child').lean()).map((l) => l.child) },
          }));
        if (!isPartner && !isCoParent) sendBadRequest(messages.people.other_parent_not_partner);
        otherParent = await this.findPerson(treeId, relativeOf.otherParentId);
      }
      if (relation === 'brother' || relation === 'sister') {
        anchorParentLinks = await ParentChildModel.find({ tree: treeId, child: anchorId, isDeleted: false }).lean();
        if (!anchorParentLinks.length) extraPeople = 2;
      }
      // Last name defaults: children take the father's, siblings and fathers take the anchor's.
      if (!fields.lastName) {
        if (relation === 'son' || relation === 'daughter') {
          const father = [anchor, otherParent].find((p) => p?.gender === 'male') ?? anchor;
          fields.lastName = father?.lastName ?? '';
        } else if (relation === 'brother' || relation === 'sister' || relation === 'father') {
          fields.lastName = anchor.lastName ?? '';
        }
      }
    }

    if (relation === 'friend') fields.isFamilyFriend = true;
    const { value, error } = preparePerson(fields);
    if (error) sendBadRequest(error);
    await this.assertRoom(treeId, 1 + extraPeople);

    const batchId = randomUUID();
    const person = await PersonModel.create({ ...value, tree: treeId, createdBy: req.headers.user_id, updatedBy: req.headers.user_id });
    const id = String(person._id);

    if (anchor) {
      const anchorId = String(anchor._id);
      switch (relation) {
        case 'father':
        case 'mother': {
          await this.createLink(treeId, id, anchorId, linkType, req);
          if (anchorParentLinks.length === 1) await this.coupleIfNeeded(treeId, id, String(anchorParentLinks[0].parent), req);
          break;
        }
        case 'son':
        case 'daughter': {
          const order = await ParentChildModel.countDocuments({ tree: treeId, parent: anchorId, isDeleted: false });
          await this.createLink(treeId, anchorId, id, linkType, req, order);
          if (otherParent) await this.createLink(treeId, String(otherParent._id), id, linkType, req, order);
          break;
        }
        case 'spouse': {
          const order = await PartnershipModel.countDocuments({ tree: treeId, partners: anchorId, isDeleted: false });
          await PartnershipModel.create({
            tree: treeId,
            partners: sortedPair(anchorId, id),
            status: relativeOf.status || 'married',
            order,
            createdBy: req.headers.user_id,
          });
          break;
        }
        case 'brother':
        case 'sister': {
          let parentIds: string[];
          if (anchorParentLinks.length) {
            const bio = anchorParentLinks.filter((l) => l.type === 'biological');
            parentIds = (bio.length ? bio : anchorParentLinks).slice(0, 2).map((l) => String(l.parent));
          } else {
            // Rule 7: no parents yet → placeholder parents so the siblings share a family.
            const base = { tree: treeId, isPlaceholder: true, isLiving: true, createdBy: req.headers.user_id, updatedBy: req.headers.user_id };
            const father = await PersonModel.create({
              ...base,
              firstName: 'Unknown father',
              lastName: anchor.lastName ?? '',
              gender: 'male',
              searchText: 'unknown father',
            });
            const mother = await PersonModel.create({ ...base, firstName: 'Unknown mother', gender: 'female', searchText: 'unknown mother' });
            parentIds = [String(father._id), String(mother._id)];
            for (const p of parentIds) await this.createLink(treeId, p, anchorId, 'biological', req);
            await this.coupleIfNeeded(treeId, parentIds[0], parentIds[1], req);
          }
          for (const p of parentIds) await this.createLink(treeId, p, id, linkType, req);
          break;
        }
        case 'friend': {
          await FriendshipModel.create({ tree: treeId, people: sortedPair(anchorId, id), createdBy: req.headers.user_id });
          break;
        }
      }
    }

    if (isSelf) {
      await MembershipModel.updateOne({ _id: req.headers.membership_id }, { $set: { person: id } });
    }

    await this.syncCount(treeId);
    const description = anchor
      ? `Added ${fullName(value)} as ${RELATION_WORDS[relation]} of ${fullName(anchor)}`
      : `Added ${fullName(value)}`;
    await this.log(req, 'person.created', id, description, { batchId });
    const warnings = await this.warningsFor(treeId, id);
    return { data: { ...person.toObject(), years: lifeYears(value) }, warnings, msg: messages.people.created };
  }

  // ───────────────────────── read ─────────────────────────

  async profile(treeId: string, id: string, req: any) {
    const person = await this.findPerson(treeId, id);
    const { graph, ix } = await this.graphs.loadGraph(treeId);
    const linkOrder = new Map(graph.parentChild.map((l) => [`${l.parent}>${l.child}`, l.order ?? 0]));
    const [parentLinks, childLinks, partnerships, lifeEvents, lastLog, friendships] = await Promise.all([
      ParentChildModel.find({ tree: treeId, child: id, isDeleted: false }).lean(),
      ParentChildModel.find({ tree: treeId, parent: id, isDeleted: false }).lean(),
      PartnershipModel.find({ tree: treeId, partners: id, isDeleted: false }).sort('order').lean(),
      LifeEventModel.find({ tree: treeId, people: id, isDeleted: false }).lean(),
      ActivityLogModel.findOne({ tree: treeId, entityType: 'person', entityId: id }).sort('-createdAt').populate('actor', 'name').lean(),
      FriendshipModel.find({ tree: treeId, people: id, isDeleted: false }).lean(),
    ]);
    const others = new Set<string>([
      ...parentLinks.map((l) => String(l.parent)),
      ...childLinks.map((l) => String(l.child)),
      ...partnerships.flatMap((p) => p.partners.map(String)),
      ...friendships.flatMap((f) => f.people.map(String)),
      ...childLinks.flatMap((l) => parentsOf(ix, String(l.child))),
    ]);
    const siblingsRaw = new Map<string, Set<string>>();
    for (const parent of parentsOf(ix, id)) {
      for (const sib of childrenOf(ix, parent)) {
        if (sib === id) continue;
        if (!siblingsRaw.has(sib)) siblingsRaw.set(sib, new Set());
        siblingsRaw.get(sib).add(parent);
        others.add(sib);
      }
    }
    const people = await PersonModel.find({ _id: { $in: [...others] }, isDeleted: false })
      .select('firstName middleName lastName gender isLiving isPlaceholder birth death birthSort')
      .lean();
    const byId = new Map(people.map((p) => [String(p._id), p]));
    const me = this.graphs.mePerson(ix, req);
    const card = (pid: string) => {
      const p = byId.get(pid);
      if (!p) return null;
      return {
        _id: pid,
        name: fullName(p),
        initials: initials(p),
        gender: p.gender,
        years: lifeYears(p),
        isLiving: p.isLiving,
        isPlaceholder: p.isPlaceholder,
        birthSort: p.birthSort,
        relationToMe: me ? relationOrNone(ix, me, pid) : null,
      };
    };

    const myParents = parentsOf(ix, id);
    const family = {
      parents: parentLinks
        .map((l) => ({ ...card(String(l.parent)), linkId: l._id, type: l.type }))
        .filter((c) => c._id),
      partners: partnerships
        .map((p) => {
          const other = p.partners.map(String).find((x) => x !== id);
          return { ...card(other), partnershipId: p._id, status: p.status, start: p.start, end: p.end, order: p.order };
        })
        .filter((c) => c._id),
      children: orderChildren(
        childLinks
          .map((l) => {
            const childId = String(l.child);
            const otherParentId = parentsOf(ix, childId).find((x) => x !== id) ?? null;
            return { ...card(childId), linkId: l._id, type: l.type, order: l.order, otherParentId };
          })
          .filter((c) => c._id),
      ),
      // Other parents of this person's children who are not linked as a spouse/partner.
      coParents: [
        ...new Set(
          childLinks.flatMap((l) => parentsOf(ix, String(l.child)).filter((x) => x !== id && !partnersOf(ix, id).includes(x))),
        ),
      ]
        .map((pid) => ({ ...card(pid), sharedChildren: childLinks.filter((l) => parentsOf(ix, String(l.child)).includes(pid)).length }))
        .filter((c) => c._id),
      friends: friendships
        .map((f) => {
          const other = f.people.map(String).find((x) => x !== id);
          return { ...card(other), friendshipId: f._id };
        })
        .filter((c) => c._id),
      siblings: orderChildren(
        [...siblingsRaw.entries()]
          .map(([sid, shared]) => {
            // Position among the shared parent's children (the first of my parents they share).
            const parent = myParents.find((x) => shared.has(x)) ?? [...shared][0];
            return { ...card(sid), half: myParents.length > 1 && shared.size < myParents.length, order: linkOrder.get(`${parent}>${sid}`) ?? 0 };
          })
          .filter((c) => c._id),
      ),
    };

    const grandchildren = new Set(childrenOf(ix, id).flatMap((c) => childrenOf(ix, c)));
    const generation = computeGenerations(ix).get(id) ?? 1;

    // Timeline: birth, partnerships, children's births, life events, death (undated last).
    type Item = { kind: string; date: PartialDate | null; title: string; place?: string; refId?: any; description?: string; type?: string };
    const items: Item[] = [];
    if (person.birth?.date || person.birth?.place) items.push({ kind: 'birth', date: person.birth.date, title: 'Born', place: person.birth.place });
    for (const p of family.partners) {
      if (p.start?.date) items.push({ kind: 'partnership', date: p.start.date, title: `${p.status === 'married' ? 'Married' : 'Partnered with'} ${p.name}`, place: p.start.place, refId: p.partnershipId });
    }
    for (const c of family.children) {
      const child = byId.get(String(c._id));
      if (child?.birth?.date) items.push({ kind: 'childBirth', date: child.birth.date, title: `${c.name} was born`, refId: c._id });
    }
    for (const e of lifeEvents) {
      items.push({ kind: 'lifeEvent', date: e.date, title: e.title || e.type, place: e.place, refId: e._id, description: e.description, type: e.type });
    }
    if (!person.isLiving) items.push({ kind: 'death', date: person.death?.date ?? null, title: 'Died', place: person.death?.place });
    const timeline = items
      .map((item, index) => ({ item, index }))
      .sort((a, b) => {
        // Death always last among undated; birth always first among undated.
        const c = compareDates(a.item.date, b.item.date);
        return c !== 0 ? c : a.index - b.index;
      })
      .map(({ item }) => ({ ...item, dateText: formatPartialDate(item.date) }));

    const actor: any = lastLog?.actor;
    return {
      data: {
        person: { ...person, years: lifeYears(person), initials: initials(person), name: fullName(person) },
        relationToMe: me ? relationOrNone(ix, me, id) : null,
        isMe: me === id,
        generation,
        age: ageOf(person),
        family,
        lifeEvents,
        timeline,
        counts: { children: family.children.length, grandchildren: grandchildren.size },
        completeness: completeness(person, { parents: family.parents.length, partners: family.partners.length, children: family.children.length }),
        lastEdited: { by: actor?.name ?? null, at: lastLog?.createdAt ?? person.updatedAt },
        warnings: await this.warningsFor(treeId, id),
      },
      msg: messages.people.details,
    };
  }

  /**
   * Saves the order of a person's children (the "Change order" list). childIds must be exactly their children.
   * The order is stored on the links from this person and from each child's other parent if they are partners,
   * so the couple's children show in the same order from either parent.
   */
  async reorderChildren(treeId: string, id: string, childIds: string[], req: any) {
    const person = await this.findPerson(treeId, id);
    const links = await ParentChildModel.find({ tree: treeId, parent: id, isDeleted: false }).lean();
    const current = links.map((l) => String(l.child)).sort();
    const given = [...new Set((childIds || []).map(String))];
    if (given.length !== childIds.length || given.length !== current.length || [...given].sort().join() !== current.join()) {
      sendBadRequest(messages.people.children_changed);
    }
    const partners = await PartnershipModel.find({ tree: treeId, partners: id, isDeleted: false }).lean();
    const parents = [id, ...partners.flatMap((p) => p.partners.map(String)).filter((x) => x !== id)];
    await Promise.all(
      given.map((childId, index) =>
        ParentChildModel.updateMany({ tree: treeId, child: childId, parent: { $in: parents }, isDeleted: false }, { $set: { order: index } }),
      ),
    );
    await this.log(req, 'person.childrenReordered', id, `Changed the order of ${fullName(person)}'s children`);
    return { data: { _id: id, childIds: given }, msg: messages.people.children_reordered };
  }

  // ───────────────────────── update ─────────────────────────

  async update(treeId: string, id: string, body: Record<string, any>, req: any) {
    const before = await this.findPerson(treeId, id);
    const changes = pick(body, PERSON_FIELDS) as Record<string, any>;
    const merged: Record<string, any> = { ...pick(before, PERSON_FIELDS), ...changes };
    if (changes.birth) merged.birth = { ...before.birth, ...changes.birth };
    if (changes.death) merged.death = { ...before.death, ...changes.death };
    // Becoming living clears death details instead of failing.
    if (changes.isLiving === true && !changes.death) merged.death = { date: null, place: '', finalRestPlace: '' };
    const { value, error } = preparePerson(merged);
    if (error) sendBadRequest(error);

    const after = await PersonModel.findByIdAndUpdate(
      id,
      { $set: { ...value, updatedBy: req.headers.user_id } },
      { new: true },
    ).lean();
    const diff = diffChanges(before, after, PERSON_FIELDS);
    if (diff.length) await this.log(req, 'person.updated', id, `Updated ${fullName(after)}`, { changes: diff });
    const warnings = await this.warningsFor(treeId, id);
    return { data: { ...after, years: lifeYears(after) }, warnings, msg: messages.people.updated };
  }

  // ───────────────────────── delete / bin / restore ─────────────────────────

  async remove(treeId: string, id: string, req: any) {
    const person = await this.findPerson(treeId, id);
    const batch = randomUUID();
    const stamp = { isDeleted: true, deletedAt: new Date(), deleteBatch: batch };
    const [links, partnerships, events, friendships] = await Promise.all([
      ParentChildModel.updateMany({ tree: treeId, isDeleted: false, $or: [{ parent: id }, { child: id }] }, { $set: stamp }),
      PartnershipModel.updateMany({ tree: treeId, isDeleted: false, partners: id }, { $set: stamp }),
      LifeEventModel.updateMany({ tree: treeId, isDeleted: false, people: [id] }, { $set: stamp }),
      FriendshipModel.updateMany({ tree: treeId, isDeleted: false, people: id }, { $set: stamp }),
    ]);
    await PersonModel.updateOne({ _id: id }, { $set: { ...stamp, updatedBy: req.headers.user_id } });
    await this.syncCount(treeId);
    await this.log(req, 'person.deleted', id, `Deleted ${fullName(person)}`, { batchId: batch });
    return {
      data: {
        _id: id,
        name: fullName(person),
        removed: {
          parentLinks: links.modifiedCount,
          partnerships: partnerships.modifiedCount,
          lifeEvents: events.modifiedCount,
          friendships: friendships.modifiedCount,
        },
      },
      msg: messages.people.deleted,
    };
  }

  async bin(treeId: string) {
    const deleted = await PersonModel.find({ tree: treeId, isDeleted: true }).sort('-deletedAt').lean();
    const data = deleted
      .filter((p) => canRestore(p.deletedAt))
      .map((p) => ({ _id: p._id, name: fullName(p), years: lifeYears(p), gender: p.gender, deletedAt: p.deletedAt, daysLeft: daysLeftToRestore(p.deletedAt) }));
    return { data, msg: messages.people.bin };
  }

  async restore(treeId: string, id: string, req: any) {
    if (!isValidObjectId(id)) sendNotFound(messages.people.not_found);
    const person = await PersonModel.findOne({ _id: id, tree: treeId, isDeleted: true }).lean();
    if (!person) sendNotFound(messages.people.not_found);
    if (!canRestore(person.deletedAt)) sendBadRequest(messages.people.restore_expired);
    await this.assertRoom(treeId, 1);

    const batch = person.deleteBatch;
    const unstamp = { $set: { isDeleted: false }, $unset: { deletedAt: 1, deleteBatch: 1 } };
    await PersonModel.updateOne({ _id: id }, { ...unstamp, $set: { isDeleted: false, updatedBy: req.headers.user_id } });

    const alive = async (pid: any) => Boolean(await PersonModel.exists({ _id: pid, tree: treeId, isDeleted: false }));
    let restoredLinks = 0;
    const links = batch ? await ParentChildModel.find({ tree: treeId, deleteBatch: batch }).lean() : [];
    for (const link of links) {
      const other = String(link.parent) === id ? link.child : link.parent;
      if (!(await alive(other))) continue;
      const active = await ParentChildModel.find({ tree: treeId, child: link.child, isDeleted: false }).lean();
      if (active.some((l) => String(l.parent) === String(link.parent))) continue;
      if (link.type === 'biological' && active.filter((l) => l.type === 'biological').length >= 2) continue;
      await ParentChildModel.updateOne({ _id: link._id }, unstamp);
      restoredLinks += 1;
    }
    const partnerships = batch ? await PartnershipModel.find({ tree: treeId, deleteBatch: batch }).lean() : [];
    for (const p of partnerships) {
      const other = p.partners.map(String).find((x) => x !== id);
      if (!(await alive(other))) continue;
      if (await PartnershipModel.exists({ tree: treeId, partners: { $all: p.partners }, isDeleted: false })) continue;
      await PartnershipModel.updateOne({ _id: p._id }, unstamp);
      restoredLinks += 1;
    }
    const friendships = batch ? await FriendshipModel.find({ tree: treeId, deleteBatch: batch }).lean() : [];
    for (const f of friendships) {
      const other = f.people.map(String).find((x) => x !== id);
      if (!(await alive(other))) continue;
      if (await FriendshipModel.exists({ tree: treeId, people: { $all: f.people }, isDeleted: false })) continue;
      await FriendshipModel.updateOne({ _id: f._id }, unstamp);
      restoredLinks += 1;
    }
    if (batch) await LifeEventModel.updateMany({ tree: treeId, deleteBatch: batch }, unstamp);

    await this.syncCount(treeId);
    await this.log(req, 'person.restored', id, `Restored ${fullName(person)}`, { batchId: batch });
    return { data: { _id: id, restoredLinks }, msg: messages.people.restored };
  }

  // ───────────────────────── list / search / options ─────────────────────────

  async list(treeId: string, query: Record<string, any>, req: any) {
    const { page, limit, skip, sortBy, search } = readPageQuery(
      query,
      { size: config.pagination.size, maxSize: config.pagination.maxSize, sortBy: 'name' },
      LIST_SORTS,
    );
    const { ix } = await this.graphs.loadGraph(treeId);
    const persons = await PersonModel.find({ tree: treeId, isDeleted: false }).select('-notes').lean();
    const gens = computeGenerations(ix);
    const me = this.graphs.mePerson(ix, req);
    const unconnected = new Set(unconnectedIds(ix));
    const loneFriends = new Set(familyFriendIds(ix));

    let rows = persons;
    const summary = {
      total: persons.length,
      living: persons.filter((p) => p.isLiving).length,
      deceased: 0,
      unconnected: unconnected.size,
      friends: persons.filter((p) => p.isFamilyFriend).length,
      nameUnknown: persons.filter((p) => p.nameUnknown).length,
    };
    summary.deceased = summary.total - summary.living;

    if (search) {
      const rx = new RegExp(escapeRegex(search.trim().toLowerCase()));
      rows = rows.filter((p) => rx.test(p.searchText || '') || rx.test((p.birth?.place || '').toLowerCase()));
    }
    if (query.living === 'true' || query.living === 'false') rows = rows.filter((p) => p.isLiving === (query.living === 'true'));
    if (query.gender && typeof query.gender === 'string') rows = rows.filter((p) => p.gender === query.gender);
    if (query.gotra && typeof query.gotra === 'string') {
      const g = query.gotra.trim().toLowerCase();
      rows = rows.filter((p) => (p.gotra || '').toLowerCase() === g);
    }
    if (query.generation) {
      const g = parseInt(query.generation, 10);
      rows = rows.filter((p) => gens.get(String(p._id)) === g);
    }
    if (CIRCLES.includes(query.circle)) rows = rows.filter((p) => Boolean(p.isFamilyFriend) === (query.circle === 'friends'));
    if (query.unconnected === 'true') rows = rows.filter((p) => unconnected.has(String(p._id)));
    if (typeof query.missing === 'string' && query.missing) {
      const key = query.missing;
      // Family friends are not expected to have parents in this tree.
      rows = rows.filter((p) => !(key === 'parents' && p.isFamilyFriend) && missingKeys(p, parentsOf(ix, String(p._id)).length).includes(key));
    }
    if (['father', 'mother', 'spouse'].includes(query.branch)) {
      const ids = me ? branchIds(ix, me, query.branch as Side) : new Set<string>();
      rows = rows.filter((p) => ids.has(String(p._id)));
    }

    const desc = sortBy.startsWith('-');
    const field = sortBy.replace(/^-/, '');
    const cmp = (a: any, b: any): number => {
      switch (field) {
        case 'birth': {
          const x = a.birthSort ?? Infinity;
          const y = b.birthSort ?? Infinity;
          return x - y;
        }
        case 'recent':
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        case 'generation':
          return (gens.get(String(a._id)) ?? 0) - (gens.get(String(b._id)) ?? 0);
        default:
          return fullName(a).localeCompare(fullName(b));
      }
    };
    rows = [...rows].sort((a, b) => (desc ? -cmp(a, b) : cmp(a, b)) || fullName(a).localeCompare(fullName(b)));

    const pageRows = rows.slice(skip, skip + limit).map((p) => {
      const pid = String(p._id);
      return {
        _id: pid,
        name: fullName(p),
        initials: initials(p),
        gender: p.gender,
        years: lifeYears(p),
        isLiving: p.isLiving,
        isPlaceholder: p.isPlaceholder,
        birthPlace: p.birth?.place ?? '',
        gotra: p.gotra,
        generation: loneFriends.has(pid) ? null : gens.get(pid) ?? 1,
        relationToMe: me ? relationOrNone(ix, me, pid) : null,
        unconnected: unconnected.has(pid),
        isFamilyFriend: Boolean(p.isFamilyFriend),
        nameUnknown: Boolean(p.nameUnknown),
        inTree: !loneFriends.has(pid),
        completeness: completeness(p, {
          parents: parentsOf(ix, pid).length,
          partners: partnersOf(ix, pid).length,
          children: childrenOf(ix, pid).length,
        }),
        updatedAt: p.updatedAt,
      };
    });
    const meta = page === 1 ? buildMeta(page, limit, rows.length) : undefined;
    const filters =
      page === 1
        ? {
            gotras: [...new Set(persons.map((p) => p.gotra).filter(Boolean))].sort(),
            generations: [...new Set([...gens.values()])].sort((a, b) => a - b),
          }
        : undefined;
    return { data: pageRows, meta, summary, filters, msg: messages.people.list };
  }

  private shortRow(ix: GraphIndex, me: string | null, p: any) {
    const pid = String(p._id);
    return {
      _id: pid,
      name: fullName(p),
      years: lifeYears(p),
      gender: p.gender,
      initials: initials(p),
      nameUnknown: Boolean(p.nameUnknown),
      relationToMe: me ? relationOrNone(ix, me, pid) : null,
    };
  }

  async search(treeId: string, q: string, req: any) {
    const text = typeof q === 'string' ? q.trim().toLowerCase().slice(0, 100) : '';
    if (!text) return { data: [], msg: messages.people.search };
    const found = await PersonModel.find({ tree: treeId, isDeleted: false, searchText: { $regex: escapeRegex(text) } })
      .select('firstName middleName lastName gender isLiving birth death nameUnknown')
      .limit(8)
      .lean();
    const { ix } = await this.graphs.loadGraph(treeId);
    const me = this.graphs.mePerson(ix, req);
    return { data: found.map((p) => this.shortRow(ix, me, p)), msg: messages.people.search };
  }

  async options(treeId: string, query: Record<string, any>) {
    const filter: Record<string, any> = { tree: treeId, isDeleted: false };
    const q = typeof query.q === 'string' ? query.q.trim().toLowerCase().slice(0, 100) : '';
    if (q) filter.searchText = { $regex: escapeRegex(q) };
    if (isValidObjectId(query.exclude)) filter._id = { $ne: query.exclude };
    const found = await PersonModel.find(filter)
      .select('firstName middleName lastName gender isLiving birth death nameUnknown')
      .sort('firstName')
      .limit(20)
      .lean();
    return { data: found.map((p) => ({ _id: p._id, name: fullName(p), years: lifeYears(p), gender: p.gender, nameUnknown: Boolean(p.nameUnknown) })), msg: messages.people.options };
  }

  /** Distinct culture values already used in the tree, for typeahead suggestions. */
  async suggestions(treeId: string) {
    const data: Record<string, string[]> = {};
    for (const field of SUGGEST_FIELDS) {
      const values = await PersonModel.distinct(field, { tree: treeId, isDeleted: false });
      data[field] = values.filter(Boolean).sort().slice(0, 50) as string[];
    }
    return { data, msg: messages.people.options };
  }

  /** How `to` is related to `id` (and the reverse). */
  async relation(treeId: string, id: string, to: string) {
    await this.findPerson(treeId, id);
    await this.findPerson(treeId, to);
    const { ix } = await this.graphs.loadGraph(treeId);
    return {
      data: {
        from: id,
        to,
        label: relationOrNone(ix, id, to),
        reverse: relationOrNone(ix, to, id),
        fromName: displayName(ix.persons.get(id)),
        toName: displayName(ix.persons.get(to)),
      },
      msg: messages.people.relation_result,
    };
  }
}
