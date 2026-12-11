import database from "../database/connection.js";

/**
 * Get core stats for dashboard summary cards.
 *
 * @returns {Promise<Object>}
 */
export const getDashboardStats = async () => {
  const [servicesStats] = await database.query(`
    SELECT
      COUNT(*) AS total_services,
      SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active_services,
      SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) AS inactive_services
    FROM service
  `);

  const [chatCountRow] = await database.query(
    "SELECT COUNT(*) AS total_chats FROM chat_history"
  );
  const [chatTodayRow] = await database.query(
    "SELECT COUNT(*) AS chats_today FROM chat_history WHERE DATE(timestamp) = CURDATE()"
  );
  const [userCountRow] = await database.query(
    "SELECT COUNT(DISTINCT whatsapp_id) AS total_users FROM chat_history"
  );
  const [unrepliedCountRow] = await database.query(
    "SELECT COUNT(*) AS unreplied_chats FROM chat_history WHERE status = 'failed' OR (status = 'pending' AND timestamp < DATE_SUB(NOW(), INTERVAL 1 MINUTE)) OR (status IS NULL AND (system_msg IS NULL OR system_msg = ''))"
  );
  const [unrepliedContactsRow] = await database.query(`
    SELECT COUNT(DISTINCT ch.whatsapp_id) AS unreplied_contacts
    FROM chat_history ch
    JOIN (
      SELECT whatsapp_id, MAX(history_id) AS max_id
      FROM chat_history
      GROUP BY whatsapp_id
    ) latest ON ch.history_id = latest.max_id
    WHERE (ch.status = 'failed' OR (ch.status = 'pending' AND ch.timestamp < DATE_SUB(NOW(), INTERVAL 1 MINUTE)) OR ch.system_msg IS NULL OR ch.system_msg = '')
  `);

  return {
    totalServices: Number(servicesStats.total_services) || 0,
    activeServices: Number(servicesStats.active_services) || 0,
    inactiveServices: Number(servicesStats.inactive_services) || 0,
    totalChats: Number(chatCountRow.total_chats) || 0,
    chatsToday: Number(chatTodayRow.chats_today) || 0,
    totalUsers: Number(userCountRow.total_users) || 0,
    unrepliedChats: Number(unrepliedCountRow.unreplied_chats) || 0,
    unrepliedContacts: Number(unrepliedContactsRow?.unreplied_contacts) || 0,
  };
};

/**
 * Get daily chat volume trends (last 7 days) and top intent distribution.
 *
 * @returns {Promise<{ trends: Array, intents: Array }>}
 */
export const getChatCharts = async () => {
  const chatTrend = await database.query(`
    SELECT DATE(timestamp) AS date, COUNT(*) AS count
    FROM chat_history
    WHERE timestamp >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
    GROUP BY DATE(timestamp)
    ORDER BY date ASC
  `);

  // Fill missing dates to guarantee a full 7-day array
  const trends = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];
    const match = chatTrend.find((row) => {
      const rowDate =
        row.date instanceof Date
          ? row.date.toISOString().split("T")[0]
          : String(row.date);
      return rowDate.startsWith(dateStr);
    });
    trends.push({ date: dateStr, count: match ? Number(match.count) : 0 });
  }

  const intents = await database.query(`
    SELECT s.service_name, COUNT(c.history_id) AS count
    FROM chat_history c
    JOIN service s ON c.service_id = s.service_id
    GROUP BY s.service_id
    ORDER BY count DESC
    LIMIT 5
  `);

  return {
    trends,
    intents: intents.map((row) => ({
      name: row.service_name,
      count: Number(row.count),
    })),
  };
};

const STATUS_SQL_MAP = {
  unreplied: (col) =>
    `(${col("status")} = 'failed' OR (${col("status")} = 'pending' AND ${col("timestamp")} < DATE_SUB(NOW(), INTERVAL 1 MINUTE)) OR ${col("system_msg")} IS NULL)`,
  unanswered: (col) =>
    `(${col("status")} = 'failed' OR (${col("status")} = 'pending' AND ${col("timestamp")} < DATE_SUB(NOW(), INTERVAL 1 MINUTE)) OR ${col("system_msg")} IS NULL)`,
  replied: (col) =>
    `(${col("status")} = 'replied' OR (${col("system_msg")} IS NOT NULL AND ${col("system_msg")} != ''))`,
  failed: (col) => `${col("status")} = 'failed'`,
  pending: (col) =>
    `(${col("status")} = 'pending' OR (${col("status")} IS NULL AND ${col("system_msg")} IS NULL))`,
};

/**
 * Build SQL WHERE conditions and params for date range and service filters.
 */
function buildChatHistoryFilterSql({ alias = "", startDate = "", endDate = "", serviceId = "" }) {
  const col = (name) => (alias ? `${alias}.${name}` : name);
  const clauses = [];
  const params = [];

  if (startDate) {
    clauses.push(`${col("timestamp")} >= ?`);
    params.push(`${startDate} 00:00:00`);
  }
  if (endDate) {
    clauses.push(`${col("timestamp")} <= ?`);
    params.push(`${endDate} 23:59:59`);
  }
  if (serviceId === "unclassified") {
    clauses.push(`${col("service_id")} IS NULL`);
  } else if (serviceId !== "" && serviceId !== null && serviceId !== undefined) {
    const numericServiceId = Number(serviceId);
    if (Number.isInteger(numericServiceId) && numericServiceId > 0) {
      clauses.push(`${col("service_id")} = ?`);
      params.push(numericServiceId);
    }
  }

  return { clauses, params };
}

/**
 * Build SQL condition for chat status filter.
 */
function buildStatusConditionSql(alias, status) {
  const builder = STATUS_SQL_MAP[status];
  if (!builder) return "";
  const col = (name) => (alias ? `${alias}.${name}` : name);
  return builder(col);
}

/**
 * Get all services for chat filter dropdown.
 *
 * @returns {Promise<Array>}
 */
export const getChatFilterServices = async () => {
  return database.query(
    `SELECT service_id, service_code, service_name, is_active
     FROM service
     ORDER BY service_name ASC`
  );
};

/**
 * Get a paginated list of unique chat sessions (one row per WhatsApp ID).
 *
 * @param {{ search?: string, page?: number, limit?: number, status?: string, startDate?: string, endDate?: string, serviceId?: string|number }} options
 * @returns {Promise<{ sessions: Array, pagination: Object }>}
 */
export const getChatSessions = async ({
  search = "",
  page = 1,
  limit = 10,
  status = "",
  startDate = "",
  endDate = "",
  serviceId = "",
}) => {
  const offset = (page - 1) * limit;
  const searchTerm = `%${search}%`;

  const innerFilter = buildChatHistoryFilterSql({ startDate, endDate, serviceId });
  const innerWhereSql = innerFilter.clauses.length
    ? `WHERE ${innerFilter.clauses.join(" AND ")}`
    : "";

  const statusCond = buildStatusConditionSql("ch", status);
  const statusFilterSql = statusCond ? `AND ${statusCond}` : "";

  const latestSubquery = `
    SELECT whatsapp_id, MAX(history_id) AS max_id
    FROM chat_history
    ${innerWhereSql}
    GROUP BY whatsapp_id
  `;

  const [countRow] = await database.query(
    `SELECT COUNT(DISTINCT ch.whatsapp_id) AS total
     FROM chat_history ch
     JOIN (${latestSubquery}) latest ON ch.history_id = latest.max_id
     WHERE ch.whatsapp_id LIKE ? ${statusFilterSql}`,
    [...innerFilter.params, searchTerm]
  );
  const total = Number(countRow?.total) || 0;

  const sessions = await database.query(
    `SELECT ch.whatsapp_id, ch.user_msg AS last_message,
            ch.timestamp AS last_message_at, s.service_name AS last_intent,
            COALESCE(ch.status, IF(ch.system_msg IS NOT NULL AND ch.system_msg != '', 'replied', 'pending')) AS last_status,
            ch.error_msg AS last_error
     FROM chat_history ch
     JOIN (${latestSubquery}) latest ON ch.history_id = latest.max_id
     LEFT JOIN service s ON ch.service_id = s.service_id
     WHERE ch.whatsapp_id LIKE ? ${statusFilterSql}
     ORDER BY ch.timestamp DESC
     LIMIT ? OFFSET ?`,
    [...innerFilter.params, searchTerm, limit, offset]
  );

  const [unrepliedRow] = await database.query(`
    SELECT COUNT(DISTINCT ch.whatsapp_id) AS unreplied_contacts
    FROM chat_history ch
    JOIN (
      SELECT whatsapp_id, MAX(history_id) AS max_id
      FROM chat_history
      GROUP BY whatsapp_id
    ) latest ON ch.history_id = latest.max_id
    WHERE (ch.status = 'failed' OR (ch.status = 'pending' AND ch.timestamp < DATE_SUB(NOW(), INTERVAL 1 MINUTE)) OR ch.system_msg IS NULL OR ch.system_msg = '')
  `);
  const unrepliedContacts = Number(unrepliedRow?.unreplied_contacts) || 0;

  return {
    sessions: sessions.map((s) => ({
      whatsapp_id: s.whatsapp_id,
      last_message: s.last_message,
      last_message_at: s.last_message_at,
      last_intent: s.last_intent || "Tidak Dikenali",
      last_status: s.last_status || "replied",
      last_error: s.last_error || null,
    })),
    unrepliedContacts,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
      unrepliedContacts,
    },
  };
};

/**
 * Get the conversation history for a specific WhatsApp ID (optionally filtered by date/service).
 *
 * @param {string} whatsappId
 * @param {{ startDate?: string, endDate?: string, serviceId?: string|number }} [filters]
 * @returns {Promise<Array>}
 */
export const getChatSessionMessages = async (
  whatsappId,
  { startDate = "", endDate = "", serviceId = "" } = {}
) => {
  const filter = buildChatHistoryFilterSql({ alias: "c", startDate, endDate, serviceId });
  const conditions = ["c.whatsapp_id = ?", ...filter.clauses];
  const params = [whatsappId, ...filter.params];

  return database.query(
    `SELECT c.history_id, c.whatsapp_id, c.user_msg, c.system_msg, c.timestamp,
            COALESCE(c.status, IF(c.system_msg IS NOT NULL AND c.system_msg != '', 'replied', 'pending')) AS status,
            c.reply_type,
            c.error_msg,
            s.service_code, s.service_name
     FROM chat_history c
     LEFT JOIN service s ON c.service_id = s.service_id
     WHERE ${conditions.join(" AND ")}
     ORDER BY c.timestamp ASC`,
    params
  );
};

/**
 * Get data for analytical reports (summary + per-service breakdown).
 *
 * @returns {Promise<{ summary: Object, services: Array }>}
 */
export const getReportData = async () => {
  const stats = await getDashboardStats();

  const serviceDistribution = await database.query(`
    SELECT s.service_name, s.service_code,
           COUNT(c.history_id) AS total_requests,
           SUM(CASE WHEN DATE(c.timestamp) = CURDATE() THEN 1 ELSE 0 END) AS requests_today
    FROM chat_history c
    JOIN service s ON c.service_id = s.service_id
    GROUP BY s.service_id
    ORDER BY total_requests DESC
  `);

  return {
    summary: {
      totalMessages: stats.totalChats,
      totalUsers: stats.totalUsers,
      avgMessagesPerUser:
        stats.totalUsers > 0
          ? Number((stats.totalChats / stats.totalUsers).toFixed(1))
          : 0,
      totalServices: stats.totalServices,
      chatsToday: stats.chatsToday,
    },
    services: serviceDistribution.map((s) => ({
      name: s.service_name,
      code: s.service_code,
      total: Number(s.total_requests),
      today: Number(s.requests_today),
    })),
  };
};

/**
 * Get chat history records formatted for CSV export (supports optional filters).
 *
 * @param {{ search?: string, status?: string, startDate?: string, endDate?: string, serviceId?: string|number }} [filters]
 * @returns {Promise<Array>}
 */
export const getAllChatHistoryForExport = async ({
  search = "",
  status = "",
  startDate = "",
  endDate = "",
  serviceId = "",
} = {}) => {
  const filter = buildChatHistoryFilterSql({ alias: "c", startDate, endDate, serviceId });
  const conditions = [...filter.clauses];
  const params = [...filter.params];

  if (search) {
    conditions.push("c.whatsapp_id LIKE ?");
    params.push(`%${search}%`);
  }

  const statusCond = buildStatusConditionSql("c", status);
  if (statusCond) {
    conditions.push(statusCond);
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  return database.query(
    `SELECT
      c.history_id AS ID,
      c.whatsapp_id AS WhatsApp_Number,
      c.user_msg AS User_Message,
      c.system_msg AS Bot_Response,
      IF(c.reply_type = 'manual', 'Balasan Manual', 'Balasan Chatbot') AS Tipe_Balasan,
      c.status AS Status,
      c.error_msg AS Error_Reason,
      DATE_FORMAT(c.timestamp, '%Y-%m-%d %H:%i:%s') AS Timestamp,
      s.service_code AS Service_Code,
      s.service_name AS Service_Name
    FROM chat_history c
    LEFT JOIN service s ON c.service_id = s.service_id
    ${whereSql}
    ORDER BY c.timestamp DESC`,
    params
  );
};

/**
 * Get all service records formatted for CSV export.
 *
 * @returns {Promise<Array>}
 */
export const getAllServicesForExport = async () => {
  const services = await database.query(`
    SELECT service_id, service_code, service_name, requirements, procedures, is_active
    FROM service
    ORDER BY service_id ASC
  `);

  return services.map((s) => ({
    ID: s.service_id,
    Kode_Layanan: s.service_code,
    Nama_Layanan: s.service_name,
    Persyaratan: s.requirements,
    Prosedur: s.procedures,
    Status: s.is_active ? "Aktif" : "Nonaktif",
  }));
};

/**
 * Record a manual WhatsApp reply for a chat session and mark it as replied in database.
 *
 * @param {{ targetId: string|number, replyMessage: string, serviceId?: number }} options
 * @returns {Promise<Object>}
 */
export const recordManualReply = async ({ targetId, replyMessage, serviceId }) => {
  if (!replyMessage || !replyMessage.trim()) {
    throw new Error("Pesan balasan manual wajib diisi untuk pencatatan di database");
  }

  const trimmedReply = replyMessage.trim();

  // Determine whether targetId is a numeric history_id or whatsapp_id
  const isNumericHistoryId = !isNaN(Number(targetId)) && String(targetId).length < 10;

  let targetHistoryId = null;
  let whatsappId = null;

  if (isNumericHistoryId) {
    const rows = await database.query(
      "SELECT history_id, whatsapp_id, service_id, status FROM chat_history WHERE history_id = ?",
      [Number(targetId)]
    );
    if (!rows || rows.length === 0) {
      throw new Error(`Riwayat chat dengan ID ${targetId} tidak ditemukan`);
    }
    targetHistoryId = rows[0].history_id;
    whatsappId = rows[0].whatsapp_id;
  } else {
    whatsappId = String(targetId);
    // Find latest unreplied message for this whatsapp_id
    const unrepliedRows = await database.query(
      `SELECT history_id, service_id
       FROM chat_history
       WHERE whatsapp_id = ?
         AND (status = 'failed' OR (status = 'pending' AND timestamp < DATE_SUB(NOW(), INTERVAL 1 MINUTE)) OR system_msg IS NULL OR system_msg = '')
       ORDER BY history_id DESC
       LIMIT 1`,
      [whatsappId]
    );

    if (unrepliedRows && unrepliedRows.length > 0) {
      targetHistoryId = unrepliedRows[0].history_id;
    } else {
      // If no unreplied row, take the latest row for this contact
      const latestRows = await database.query(
        "SELECT history_id, service_id FROM chat_history WHERE whatsapp_id = ? ORDER BY history_id DESC LIMIT 1",
        [whatsappId]
      );
      if (latestRows && latestRows.length > 0) {
        targetHistoryId = latestRows[0].history_id;
      }
    }
  }

  // Fallback service if needed
  let effectiveServiceId = serviceId || null;
  if (!effectiveServiceId) {
    const [fallbackRow] = await database.query(
      "SELECT service_id FROM service WHERE service_code = 'intent_tidak_dikenali' LIMIT 1"
    );
    effectiveServiceId = fallbackRow?.service_id || null;
  }

  if (targetHistoryId) {
    await database.query(
      `UPDATE chat_history
       SET system_msg = ?,
           status = 'replied',
           reply_type = 'manual',
           error_msg = NULL,
           service_id = COALESCE(service_id, ?)
       WHERE history_id = ?`,
      [trimmedReply, effectiveServiceId, targetHistoryId]
    );

    // Also mark any older unreplied messages for the same contact as resolved
    if (whatsappId) {
      await database.query(
        `UPDATE chat_history
         SET status = 'replied',
             reply_type = 'manual',
             error_msg = NULL,
             system_msg = COALESCE(system_msg, ?)
         WHERE whatsapp_id = ?
           AND history_id != ?
           AND (status = 'failed' OR status = 'pending' OR system_msg IS NULL OR system_msg = '')`,
        [trimmedReply, whatsappId, targetHistoryId]
      );
    }
  } else {
    // If no history row existed, insert new manual reply record
    const insertRes = await database.query(
      `INSERT INTO chat_history (whatsapp_id, user_msg, system_msg, timestamp, service_id, status, reply_type)
       VALUES (?, '(Pesan WhatsApp)', ?, NOW(), ?, 'replied', 'manual')`,
      [whatsappId, trimmedReply, effectiveServiceId]
    );
    targetHistoryId = insertRes.insertId;
  }

  const [updatedRecord] = await database.query(
    `SELECT ch.history_id, ch.whatsapp_id, ch.user_msg, ch.system_msg, ch.timestamp, ch.status, ch.reply_type,
            s.service_name, s.service_code
     FROM chat_history ch
     LEFT JOIN service s ON ch.service_id = s.service_id
     WHERE ch.history_id = ?`,
    [targetHistoryId]
  );

  return updatedRecord;
};
