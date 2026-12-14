import { Injectable } from '@nestjs/common';
import { isValidObjectId, pick } from '../../shared/utils/common';
import messages from '../../shared/utils/messages';
import { cleanPartialDate, validatePartialDate } from '../../shared/utils/partialDate';
import { sendBadRequest, sendNotFound } from '../../shared/utils/response';
import { diffChanges } from '../activityLog/activityLog.helpers';
import { ActivityLogService } from '../activityLog/activityLog.service';
import LifeEventModel from './model/lifeEvent.model';
import { fullName } from './people.helpers';
import { PeopleService } from './people.service';

const FIELDS = ['type', 'title', 'date', 'place', 'description'];

@Injectable()
export class LifeEventsService {
  constructor(
    private readonly activity: ActivityLogService,
    private readonly people: PeopleService,
  ) {}

  private clean(body: Record<string, any>) {
    const value = pick(body, FIELDS) as Record<string, any>;
    if (body.date !== undefined) {
      const err = validatePartialDate(body.date, 'event date');
      if (err) sendBadRequest(err);
      value.date = cleanPartialDate(body.date);
    }
    return value;
  }

  private async find(treeId: string, id: string) {
    if (!isValidObjectId(id)) sendNotFound(messages.lifeEvents.not_found);
    const event = await LifeEventModel.findOne({ _id: id, tree: treeId, isDeleted: false }).lean();
    if (!event) sendNotFound(messages.lifeEvents.not_found);
    return event;
  }

  async create(treeId: string, personId: string, body: Record<string, any>, req: any) {
    const person = await this.people.findPerson(treeId, personId);
    const value = this.clean(body);
    const event = await LifeEventModel.create({ ...value, tree: treeId, people: [personId], createdBy: req.headers.user_id });
    await this.activity.log(req, {
      action: 'lifeEvent.created',
      entityType: 'person',
      entityId: personId,
      description: `Added a life event for ${fullName(person)}`,
    });
    return { data: event.toObject(), msg: messages.lifeEvents.created };
  }

  async update(treeId: string, id: string, body: Record<string, any>, req: any) {
    const before = await this.find(treeId, id);
    const value = this.clean(body);
    const after = await LifeEventModel.findByIdAndUpdate(id, { $set: value }, { new: true }).lean();
    const changes = diffChanges(before, after, FIELDS);
    if (changes.length) {
      await this.activity.log(req, {
        action: 'lifeEvent.updated',
        entityType: 'person',
        entityId: before.people[0],
        description: 'Updated a life event',
        changes,
      });
    }
    return { data: after, msg: messages.lifeEvents.updated };
  }

  async remove(treeId: string, id: string, req: any) {
    const event = await this.find(treeId, id);
    await LifeEventModel.updateOne({ _id: id }, { $set: { isDeleted: true, deletedAt: new Date() } });
    await this.activity.log(req, {
      action: 'lifeEvent.deleted',
      entityType: 'person',
      entityId: event.people[0],
      description: `Deleted the life event "${event.title || event.type}"`,
    });
    return { data: { _id: id }, msg: messages.lifeEvents.removed };
  }
}
