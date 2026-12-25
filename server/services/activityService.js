import Activity from '../models/Activity.js';

export const logActivity = (actor, action, entityType, entity, description) =>
  Activity.create({
    companyId: entity.companyId,
    departmentId: entity.departmentId,
    actor,
    action,
    relatedEntityType: entityType,
    relatedEntityId: entity._id,
    description,
  });
