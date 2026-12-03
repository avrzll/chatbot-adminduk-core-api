import database from "../database/connection.js";

export const getServiceStats = async () => {
  const [row] = await database.query(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active,
      SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) AS inactive
    FROM service
  `);
  return {
    total: Number(row.total) || 0,
    active: Number(row.active) || 0,
    inactive: Number(row.inactive) || 0,
  };
};

export const getServices = async ({ search = "", status = "all", page = 1, limit = 5 }) => {
  const offset = (page - 1) * limit;
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push("(service_code LIKE ? OR service_name LIKE ?)");
    const term = `%${search}%`;
    params.push(term, term);
  }

  if (status === "active") {
    conditions.push("is_active = 1");
  } else if (status === "inactive") {
    conditions.push("is_active = 0");
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const countQuery = `SELECT COUNT(*) AS total FROM service ${whereClause}`;
  const [countRow] = await database.query(countQuery, params);
  const total = Number(countRow.total) || 0;

  const dataQuery = `
    SELECT service_id, service_code, service_name, is_active, requirements, procedures, admin_id
    FROM service
    ${whereClause}
    ORDER BY service_id ASC
    LIMIT ? OFFSET ?
  `;
  const services = await database.query(dataQuery, [...params, limit, offset]);

  return {
    services,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
};

export const getServiceById = async (id) => {
  const rows = await database.query(
    `SELECT service_id, service_code, service_name, requirements, procedures, is_active, admin_id
     FROM service WHERE service_id = ?`,
    [id]
  );
  return rows[0] || null;
};

export const createService = async (data) => {
  const { service_code, service_name, requirements, procedures, is_active, admin_id } = data;
  const result = await database.query(
    `INSERT INTO service (service_code, service_name, requirements, procedures, is_active, admin_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [service_code, service_name, requirements, procedures, is_active ?? 1, admin_id ?? 1]
  );
  return getServiceById(result.insertId);
};

export const updateService = async (id, data) => {
  const { service_code, service_name, requirements, procedures, is_active } = data;
  await database.query(
    `UPDATE service
     SET service_code = ?, service_name = ?, requirements = ?, procedures = ?, is_active = ?
     WHERE service_id = ?`,
    [service_code, service_name, requirements, procedures, is_active, id]
  );
  return getServiceById(id);
};

export const deleteService = async (id) => {
  const result = await database.query("DELETE FROM service WHERE service_id = ?", [id]);
  return result.affectedRows > 0;
};
