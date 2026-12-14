import { Injectable } from '@nestjs/common';
import messages from '../../shared/utils/messages';
import ActivityLogModel from '../activityLog/model/activityLog.model';
import PersonModel from '../people/model/person.model';
import { computeGenerations } from '../treeGraph/graph.helpers';
import { TreeGraphService } from '../treeGraph/treeGraph.service';
import MembershipModel from '../trees/model/membership.model';
import { suggestionsFor, upcomingDates } from './dashboard.helpers';

@Injectable()
export class DashboardService {
  constructor(private readonly graphs: TreeGraphService) {}

  async summary(treeId: string, req: any) {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const { graph, ix } = await this.graphs.loadGraph(treeId);
    const [members, addedThisMonth, recent] = await Promise.all([
      MembershipModel.countDocuments({ tree: treeId, isDeleted: false }),
      PersonModel.countDocuments({ tree: treeId, isDeleted: false, createdAt: { $gte: monthStart } }),
      ActivityLogModel.find({ tree: treeId }).sort('-createdAt').limit(5).populate('actor', 'name').lean(),
    ]);
    const gens = computeGenerations(ix);
    const years = graph.persons.map((p) => p.birth?.date?.year).filter((y): y is number => Boolean(y));
    const me = this.graphs.mePerson(ix, req);

    return {
      data: {
        stats: {
          people: graph.persons.length,
          peopleThisMonth: addedThisMonth,
          generations: gens.size ? Math.max(...gens.values()) : 0,
          earliestYear: years.length ? Math.min(...years) : null,
          members,
        },
        me,
        suggestions: suggestionsFor(ix, gens, me, now),
        recentActivity: recent.map((a: any) => ({
          _id: a._id,
          action: a.action,
          description: a.description,
          entityType: a.entityType,
          entityId: a.entityId,
          actor: a.actor ? { _id: a.actor._id, name: a.actor.name } : null,
          createdAt: a.createdAt,
        })),
        upcoming: upcomingDates(
          graph.persons as any,
          graph.partnerships.map((p) => ({ partners: p.partners.map(String), status: p.status, start: p.start })),
          now,
        ),
      },
      msg: messages.dashboard.details,
    };
  }
}
