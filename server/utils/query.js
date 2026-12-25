/** Treat user search text literally inside a regular expression. */
export const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function pagination(query) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
}

export async function paginate(Model, filter, query, { sort = { createdAt: -1 }, populate = [] } = {}) {
  const { page, limit, skip } = pagination(query);
  const [items, total] = await Promise.all([
    Model.find(filter).sort(sort).skip(skip).limit(limit).populate(populate),
    Model.countDocuments(filter),
  ]);
  return { data: items, meta: { page, limit, total, pages: Math.max(Math.ceil(total / limit), 1) } };
}
