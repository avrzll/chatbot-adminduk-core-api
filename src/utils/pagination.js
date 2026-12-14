export const parsePagination = (
  query = {},
  { defaultLimit = 10, maxLimit = 100 } = {}
) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
};

export const buildPaginationMeta = (page, limit, total) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit) || 1,
});
