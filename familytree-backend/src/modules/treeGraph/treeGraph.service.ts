import { Injectable } from '@nestjs/common';
import { isValidObjectId } from '../../shared/utils/common';
import messages from '../../shared/utils/messages';
import { sendBadRequest, sendNotFound } from '../../shared/utils/response';
import FriendshipModel from '../people/model/friendship.model';
import ParentChildModel from '../people/model/parentChild.model';
import PartnershipModel from '../people/model/partnership.model';
import PersonModel from '../people/model/person.model';
import { initials, lifeYears } from '../people/people.helpers';
import { orderChildren } from '../people/relationships.helpers';
import { sortKey } from '../../shared/utils/partialDate';
import MembershipModel from '../trees/model/membership.model';
import TreeModel from '../trees/model/tree.model';
import { buildIndex, computeGenerations, MAX_GENERATIONS, displayName, familyFriendIds, friendsOf, subGraph, unconnectedIds, ViewMode } from './graph.helpers';
import { Graph, GraphIndex } from './graph.types';

const GRAPH_FIELDS = 'firstName middleName lastName nickname gender isLiving isPlaceholder isFamilyFriend nameUnknown birth death updatedAt';
export const VIEW_MODES: ViewMode[] = ['family', 'pedigree', 'descendants', 'immediate'];

/** Loads a whole tree's people and links as an in-memory graph (fast: lean, few fields). */
@Injectable()
export class TreeGraphService {
  async loadGraph(treeId: string, personFields = GRAPH_FIELDS): Promise<{ graph: Graph; ix: GraphIndex }> {
    const [persons, parentChild, partnerships, friendships] = await Promise.all([
      PersonModel.find({ tree: treeId, isDeleted: false }).select(personFields).lean(),
      ParentChildModel.find({ tree: treeId, isDeleted: false }).select('parent child type order').lean(),
      PartnershipModel.find({ tree: treeId, isDeleted: false }).select('partners status start end order').lean(),
      FriendshipModel.find({ tree: treeId, isDeleted: false }).select('people').lean(),
    ]);
    const graph: Graph = {
      persons: persons.map((p: any) => ({ ...p, _id: String(p._id) })),
      parentChild: parentChild.map((l: any) => ({ _id: String(l._id), parent: String(l.parent), child: String(l.child), type: l.type, order: l.order ?? 0 })),
      partnerships: partnerships.map((p: any) => ({
        _id: String(p._id),
        partners: p.partners.map(String),
        status: p.status,
        start: p.start,
        order: p.order,
      })),
      friendships: friendships.map((f: any) => ({ _id: String(f._id), people: f.people.map(String) })),
    };
    return { graph, ix: buildIndex(graph) };
  }

  /** The person the current member sees as "me": linked person if present in the tree. */
  mePerson(ix: GraphIndex, req: any): string | null {
    const me = req.headers.member_person;
    return me && ix.persons.has(me) ? me : null;
  }

  /** Focus default: member's home person → tree home person → my person → oldest person. */
  async defaultFocus(treeId: string, ix: GraphIndex, req: any): Promise<string | null> {
    const [membership, tree] = await Promise.all([
      MembershipModel.findById(req.headers.membership_id).select('homePerson person').lean(),
      TreeModel.findById(treeId).select('homePerson').lean(),
    ]);
    const candidates = [membership?.homePerson, tree?.homePerson, membership?.person].map((id) => (id ? String(id) : null));
    for (const id of candidates) if (id && ix.persons.has(id) && !this.isLoneFriend(ix, id)) return id;
    let oldest: string | null = null;
    let oldestKey = Infinity;
    for (const [id, p] of ix.persons) {
      if (this.isLoneFriend(ix, id)) continue;
      const y = p.birth?.date?.year ?? Infinity;
      if (oldest === null || y < oldestKey) {
        oldest = id;
        oldestKey = y;
      }
    }
    return oldest;
  }

  /** A family friend with no family links is shown beside the tree, never as its focus. */
  isLoneFriend(ix: GraphIndex, id: string): boolean {
    return familyFriendIds(ix).includes(id);
  }

  async treeView(treeId: string, query: Record<string, any>, req: any) {
    const mode = (query.mode || 'family') as ViewMode;
    if (!VIEW_MODES.includes(mode)) sendBadRequest('Choose family, pedigree or descendants.');
    const asked = query.generations === undefined || query.generations === '' ? null : Number(query.generations);
    if (asked !== null && (!Number.isInteger(asked) || asked < 2 || asked > MAX_GENERATIONS)) {
      sendBadRequest(`Generations must be 2 to ${MAX_GENERATIONS}.`);
    }

    const { graph, ix } = await this.loadGraph(treeId);
    let focusId: string | null = null;
    if (query.focus) {
      if (!isValidObjectId(query.focus) || !ix.persons.has(String(query.focus))) sendNotFound(messages.people.not_found);
      if (this.isLoneFriend(ix, String(query.focus))) sendBadRequest(messages.treeView.friend_focus);
      focusId = String(query.focus);
    } else {
      focusId = await this.defaultFocus(treeId, ix, req);
    }

    const gens = computeGenerations(ix);
    // How many generations the tree has (family friends who are not relatives don't count).
    const loneFriends = new Set(familyFriendIds(ix));
    const totalGenerations = Math.max(0, ...[...gens.entries()].filter(([id]) => !loneFriends.has(id)).map(([, g]) => g));
    // By default show every generation the tree has.
    const generations = asked ?? Math.min(Math.max(totalGenerations, 2), MAX_GENERATIONS);
    const me = this.mePerson(ix, req);
    const node = (id: string) => {
      const p = ix.persons.get(id);
      return {
        _id: id,
        name: displayName(p),
        firstName: p.firstName,
        lastName: p.lastName ?? '',
        initials: initials(p),
        years: lifeYears(p),
        gender: p.gender,
        isLiving: p.isLiving,
        isSelf: id === me,
        isPlaceholder: Boolean(p.isPlaceholder),
        isFamilyFriend: Boolean(p.isFamilyFriend),
        nameUnknown: Boolean(p.nameUnknown),
        generation: gens.get(id) ?? 1,
      };
    };
    const unconnected = unconnectedIds(ix).map((id) => ({
      _id: id,
      name: displayName(ix.persons.get(id)),
      years: lifeYears(ix.persons.get(id)),
      nameUnknown: Boolean(ix.persons.get(id)?.nameUnknown),
    }));
    const friends = familyFriendIds(ix).map((id) => ({
      _id: id,
      name: displayName(ix.persons.get(id)),
      years: lifeYears(ix.persons.get(id)),
      nameUnknown: Boolean(ix.persons.get(id)?.nameUnknown),
      friendOf: friendsOf(ix, id).map((f) => ({ _id: f, name: displayName(ix.persons.get(f)) })),
    }));

    if (!focusId) {
      return {
        data: { focusId: null, mode, generations, totalGenerations, roots: [], nodes: [], parentChild: [], partnerships: [], unconnected, friends, total: ix.persons.size },
        msg: messages.treeView.details,
      };
    }

    const { nodeIds, roots } = subGraph(ix, focusId, mode, generations);
    const nodes = [...nodeIds].map(node);
    // Links are sent grouped by parent with children in sibling order (birth order, then the saved order),
    // so the tree draws brothers and sisters left to right in that order.
    const byParent = new Map<string, typeof graph.parentChild>();
    for (const l of graph.parentChild) {
      if (!nodeIds.has(l.parent) || !nodeIds.has(l.child)) continue;
      if (!byParent.has(l.parent)) byParent.set(l.parent, []);
      byParent.get(l.parent).push(l);
    }
    const parentChild = [...byParent.values()].flatMap((links) =>
      orderChildren(links.map((l) => ({ ...l, birthSort: sortKey(ix.persons.get(l.child)?.birth?.date) }))).map((l) => ({
        _id: l._id,
        parent: l.parent,
        child: l.child,
        type: l.type,
        order: l.order ?? 0,
      })),
    );
    const partnerships = graph.partnerships
      .filter((p) => nodeIds.has(String(p.partners[0])) && nodeIds.has(String(p.partners[1])))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((p) => ({ _id: p._id, partners: p.partners, status: p.status, order: p.order ?? 0 }));

    return {
      data: { focusId, mode, generations, totalGenerations, roots, nodes, parentChild, partnerships, unconnected, friends, total: ix.persons.size },
      msg: messages.treeView.details,
    };
  }
}
