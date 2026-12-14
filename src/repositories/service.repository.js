import database from "../database/connection.js";

export const FALLBACK_INTENT_CODE = "intent_tidak_dikenali";

function buildServiceFilterSql({ search = "", status = "all" }) {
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
  return { whereClause, params };
}

export const findServiceStats = async () => {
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

export const findServicesPaginated = async ({ search = "", status = "all", limit, offset }) => {
  const { whereClause, params } = buildServiceFilterSql({ search, status });

  const [countRow] = await database.query(
    `SELECT COUNT(*) AS total FROM service ${whereClause}`,
    params
  );
  const total = Number(countRow.total) || 0;

  const services = await database.query(
    `SELECT service_id, service_code, service_name, is_active, requirements, procedures, admin_id
     FROM service
     ${whereClause}
     ORDER BY service_id ASC
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { total, services };
};

export const findServiceById = async (serviceId) => {
  const rows = await database.query(
    `SELECT service_id, service_code, service_name, requirements, procedures, is_active, admin_id
     FROM service WHERE service_id = ?`,
    [serviceId]
  );
  return rows[0] || null;
};

export const findServiceByCode = async (serviceCode) => {
  const rows = await database.query(
    "SELECT service_id, service_name, requirements, procedures FROM service WHERE service_code = ? LIMIT 1",
    [serviceCode]
  );
  return rows[0] || null;
};

export const findAllServicesBrief = async () => {
  return database.query(
    `SELECT service_id, service_code, service_name, is_active
     FROM service
     ORDER BY service_name ASC`
  );
};

export const findAllServicesForExport = async () => {
  return database.query(`
    SELECT service_id, service_code, service_name, requirements, procedures, is_active
    FROM service
    ORDER BY service_id ASC
  `);
};

export const insertService = async ({
  service_code,
  service_name,
  requirements,
  procedures,
  is_active = 1,
  admin_id = 1,
}) => {
  const result = await database.query(
    `INSERT INTO service (service_code, service_name, requirements, procedures, is_active, admin_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [service_code, service_name, requirements, procedures, is_active, admin_id]
  );
  return result.insertId;
};

export const updateServiceById = async (
  serviceId,
  { service_code, service_name, requirements, procedures, is_active }
) => {
  await database.query(
    `UPDATE service
     SET service_code = ?, service_name = ?, requirements = ?, procedures = ?, is_active = ?
     WHERE service_id = ?`,
    [service_code, service_name, requirements, procedures, is_active, serviceId]
  );
};

export const deleteServiceById = async (serviceId) => {
  const result = await database.query("DELETE FROM service WHERE service_id = ?", [serviceId]);
  return result.affectedRows > 0;
};
