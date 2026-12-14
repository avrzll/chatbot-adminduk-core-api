import database from "../database/connection.js";

const colSelector = (alias) => (name) => (alias ? `${alias}.${name}` : name);

const buildUnrepliedCondition = (col) =>
  `(${col("status")} = 'failed' OR (${col("status")} = 'pending' AND ${col("timestamp")} < DATE_SUB(NOW(), INTERVAL 1 MINUTE)) OR ${col("system_msg")} IS NULL OR ${col("system_msg")} = '')`;

const STATUS_SQL_MAP = {
  unreplied: buildUnrepliedCondition,
  unanswered: buildUnrepliedCondition,
  replied: (col) =>
    `(${col("status")} = 'replied' OR (${col("system_msg")} IS NOT NULL AND ${col("system_msg")} != ''))`,
  failed: (col) => `${col("status")} = 'failed'`,
  pending: (col) =>
    `(${col("status")} = 'pending' OR (${col("status")} IS NULL AND ${col("system_msg")} IS NULL))`,
};

function buildChatHistoryFilterSql({ alias = "", startDate = "", endDate = "", serviceId = "" }) {
  const col = colSelector(alias);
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

function buildStatusConditionSql(alias, status) {
  const builder = STATUS_SQL_MAP[status];
  return builder ? builder(colSelector(alias)) : "";
}

export const insertPendingChat = async (whatsappId, userMessage) => {
  const result = await database.query(
    `INSERT INTO chat_history (whatsapp_id, user_msg, system_msg, timestamp, service_id, status)
     VALUES (?, ?, NULL, NOW(), NULL, 'pending')`,
    [whatsappId, userMessage]
  );
  return result.insertId;
};

export const updateChatAsReplied = async (historyId, botReply, serviceId) => {
  await database.query(
    `UPDATE chat_history
     SET system_msg = ?, service_id = ?, status = 'replied', error_msg = NULL
     WHERE history_id = ?`,
    [botReply, serviceId, historyId]
  );
};

export const updateChatAsFailed = async (historyId, errorMessage) => {
  await database.query(
    `UPDATE chat_history
     SET status = 'failed', error_msg = ?
     WHERE history_id = ?`,
    [errorMessage, historyId]
  );
};

export const insertChatHistory = async (
  whatsappId,
  userMessage,
  botReply,
  serviceId,
  status = "replied"
) => {
  const result = await database.query(
    `INSERT INTO chat_history (whatsapp_id, user_msg, system_msg, timestamp, service_id, status)
     VALUES (?, ?, ?, NOW(), ?, ?)`,
    [whatsappId, userMessage, botReply, serviceId, status]
  );
  return result.insertId;
};

export const findChatSummaryCounts = async () => {
  const [counts] = await database.query(`
    SELECT
      COUNT(*) AS total_chats,
      SUM(CASE WHEN DATE(timestamp) = CURDATE() THEN 1 ELSE 0 END) AS chats_today,
      COUNT(DISTINCT whatsapp_id) AS total_users,
      SUM(CASE
        WHEN status = 'failed'
          OR (status = 'pending' AND timestamp < DATE_SUB(NOW(), INTERVAL 1 MINUTE))
          OR (status IS NULL AND (system_msg IS NULL OR system_msg = ''))
        THEN 1 ELSE 0
      END) AS unreplied_chats
    FROM chat_history
  `);

  return {
    totalChats: Number(counts.total_chats) || 0,
    chatsToday: Number(counts.chats_today) || 0,
    totalUsers: Number(counts.total_users) || 0,
    unrepliedChats: Number(counts.unreplied_chats) || 0,
  };
};

export const countUnrepliedContacts = async () => {
  const condition = buildUnrepliedCondition(colSelector("ch"));
  const [row] = await database.query(`
    SELECT COUNT(DISTINCT ch.whatsapp_id) AS unreplied_contacts
    FROM chat_history ch
    JOIN (
      SELECT whatsapp_id, MAX(history_id) AS max_id
      FROM chat_history
      GROUP BY whatsapp_id
    ) latest ON ch.history_id = latest.max_id
    WHERE ${condition}
  `);

  return Number(row?.unreplied_contacts) || 0;
};

export const findChatTrendLastDays = async (days = 6) => {
  return database.query(
    `SELECT DATE(timestamp) AS date, COUNT(*) AS count
     FROM chat_history
     WHERE timestamp >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
     GROUP BY DATE(timestamp)
     ORDER BY date ASC`,
    [days]
  );
};

export const findTopServicesUsage = async (limit = 5) => {
  return database.query(
    `SELECT s.service_name, COUNT(c.history_id) AS count
     FROM chat_history c
     JOIN service s ON c.service_id = s.service_id
     GROUP BY s.service_id
     ORDER BY count DESC
     LIMIT ?`,
    [limit]
  );
};

export const findServiceRequestDistribution = async () => {
  return database.query(`
    SELECT s.service_name, s.service_code,
           COUNT(c.history_id) AS total_requests,
           SUM(CASE WHEN DATE(c.timestamp) = CURDATE() THEN 1 ELSE 0 END) AS requests_today
    FROM chat_history c
    JOIN service s ON c.service_id = s.service_id
    GROUP BY s.service_id
    ORDER BY total_requests DESC
  `);
};

export const findChatSessionsPaginated = async ({
  search = "",
  status = "",
  startDate = "",
  endDate = "",
  serviceId = "",
  limit,
  offset,
}) => {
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

  return { total, sessions };
};

export const findSessionMessages = async (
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

export const findAllChatsForExport = async ({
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

export const findChatByHistoryId = async (historyId) => {
  const rows = await database.query(
    "SELECT history_id, whatsapp_id, service_id, status FROM chat_history WHERE history_id = ? LIMIT 1",
    [historyId]
  );
  return rows[0] || null;
};

export const findLatestUnrepliedByWhatsappId = async (whatsappId) => {
  const unrepliedCondition = buildUnrepliedCondition(colSelector(""));
  const rows = await database.query(
    `SELECT history_id, service_id
     FROM chat_history
     WHERE whatsapp_id = ? AND ${unrepliedCondition}
     ORDER BY history_id DESC
     LIMIT 1`,
    [whatsappId]
  );
  return rows[0] || null;
};

export const findLatestChatByWhatsappId = async (whatsappId) => {
  const rows = await database.query(
    "SELECT history_id, service_id FROM chat_history WHERE whatsapp_id = ? ORDER BY history_id DESC LIMIT 1",
    [whatsappId]
  );
  return rows[0] || null;
};

export const updateManualReplyById = async (historyId, { replyMessage, serviceId }) => {
  await database.query(
    `UPDATE chat_history
     SET system_msg = ?,
         status = 'replied',
         reply_type = 'manual',
         error_msg = NULL,
         service_id = COALESCE(service_id, ?)
     WHERE history_id = ?`,
    [replyMessage, serviceId, historyId]
  );
};

export const resolveRemainingUnrepliedByWhatsappId = async (
  whatsappId,
  excludeHistoryId,
  fallbackReply
) => {
  await database.query(
    `UPDATE chat_history
     SET status = 'replied',
         reply_type = 'manual',
         error_msg = NULL,
         system_msg = COALESCE(system_msg, ?)
     WHERE whatsapp_id = ?
       AND history_id != ?
       AND (status = 'failed' OR status = 'pending' OR system_msg IS NULL OR system_msg = '')`,
    [fallbackReply, whatsappId, excludeHistoryId]
  );
};

export const insertManualReplyRecord = async (whatsappId, replyMessage, serviceId) => {
  const result = await database.query(
    `INSERT INTO chat_history (whatsapp_id, user_msg, system_msg, timestamp, service_id, status, reply_type)
     VALUES (?, '(Pesan WhatsApp)', ?, NOW(), ?, 'replied', 'manual')`,
    [whatsappId, replyMessage, serviceId]
  );
  return result.insertId;
};

export const findChatDetailByHistoryId = async (historyId) => {
  const [row] = await database.query(
    `SELECT ch.history_id, ch.whatsapp_id, ch.user_msg, ch.system_msg, ch.timestamp, ch.status, ch.reply_type,
            s.service_name, s.service_code
     FROM chat_history ch
     LEFT JOIN service s ON ch.service_id = s.service_id
     WHERE ch.history_id = ?`,
    [historyId]
  );
  return row || null;
};
