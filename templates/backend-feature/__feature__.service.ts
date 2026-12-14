import { Injectable } from '@nestjs/common';
import config from '../../config/config';
import { buildMeta, isValidObjectId, pick, readPageQuery, searchRegex } from '../../shared/utils/common';
import messages from '../../shared/utils/messages';
import { sendBadRequest, sendNotFound } from '../../shared/utils/response';
import __Feature__Model from './model/__feature__.model';

const EDITABLE_FIELDS = ['name', 'description'];
const FILTER_FIELDS = [];
const SORT_FIELDS = ['name', 'createdAt'];

@Injectable()
export class __Feature__Service {
  async list(tree: string, rawQuery: Record<string, any>) {
    const { page, limit, skip, sortBy, search } = readPageQuery(
      rawQuery,
      { size: config.pagination.size, maxSize: config.pagination.maxSize, sortBy: '-_id' },
      SORT_FIELDS,
    );
    const filter: Record<string, any> = { ...pick(rawQuery, FILTER_FIELDS), tree, isDeleted: false };
    if (search) filter.$or = [{ name: searchRegex(search) }];
    const data = await __Feature__Model.find(filter).sort(sortBy).skip(skip).limit(limit).lean();
    let meta;
    if (page === 1) meta = buildMeta(page, limit, await __Feature__Model.countDocuments(filter));
    return { data, meta, msg: messages.__feature__.list };
  }

  async getOne(tree: string, id: string) {
    if (!isValidObjectId(id)) sendBadRequest(messages.common.invalid_id);
    const data = await __Feature__Model.findOne({ _id: id, tree, isDeleted: false }).lean();
    if (!data) sendNotFound(messages.common.not_found);
    return { data, msg: messages.__feature__.details };
  }

  async create(body: any, _req: any) {
    const data = await __Feature__Model.create({ ...pick(body, EDITABLE_FIELDS), tree: body.tree, createdBy: body.createdBy });
    // TODO(activity): log with ActivityLogService once it exists (Phase 0).
    return { data, msg: messages.__feature__.created };
  }

  async update(tree: string, id: string, body: any, req: any) {
    if (!isValidObjectId(id)) sendBadRequest(messages.common.invalid_id);
    const data = await __Feature__Model.findOneAndUpdate(
      { _id: id, tree, isDeleted: false },
      { $set: { ...pick(body, EDITABLE_FIELDS), updatedBy: req.headers.user_id } },
      { new: true },
    ).lean();
    if (!data) sendNotFound(messages.common.not_found);
    return { data, msg: messages.__feature__.updated };
  }

  async remove(tree: string, id: string, req: any) {
    if (!isValidObjectId(id)) sendBadRequest(messages.common.invalid_id);
    const data = await __Feature__Model.findOneAndUpdate(
      { _id: id, tree, isDeleted: false },
      { $set: { isDeleted: true, deletedAt: new Date(), updatedBy: req.headers.user_id } },
      { new: true },
    ).lean();
    if (!data) sendNotFound(messages.common.not_found);
    return { data: { _id: id }, msg: messages.__feature__.deleted };
  }
}
