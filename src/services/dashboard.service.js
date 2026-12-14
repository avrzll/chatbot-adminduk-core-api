import { buildPaginationMeta, HttpError } from "../utils/index.js";
import {
  FALLBACK_INTENT_CODE,
  findServiceStats,
  findAllServicesBrief,
  findAllServicesForExport,
  findServiceByCode,
  findChatSummaryCounts,
  countUnrepliedContacts,
  findChatTrendLastDays,
  findTopServicesUsage,
  findServiceRequestDistribution,
  findChatSessionsPaginated,
  findSessionMessages,
  findAllChatsForExport,
  findChatByHistoryId,
  findLatestUnrepliedByWhatsappId,
  findLatestChatByWhatsappId,
  updateManualReplyById,
  resolveRemainingUnrepliedByWhatsappId,
  insertManualReplyRecord,
  findChatDetailByHistoryId,
} from "../repositories/index.js";

export const getDashboardStats = async () => {
  const [servicesStats, chatCounts, unrepliedContacts] = await Promise.all([
    findServiceStats(),
    findChatSummaryCounts(),
    countUnrepliedContacts(),
  ]);

  return {
    totalServices: servicesStats.total,
    activeServices: servicesStats.active,
    inactiveServices: servicesStats.inactive,
    totalChats: chatCounts.totalChats,
    chatsToday: chatCounts.chatsToday,
    totalUsers: chatCounts.totalUsers,
    unrepliedChats: chatCounts.unrepliedChats,
    unrepliedContacts,
  };
};

export const getChatCharts = async () => {
  const [chatTrend, topIntents] = await Promise.all([
    findChatTrendLastDays(6),
    findTopServicesUsage(5),
  ]);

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

  return {
    trends,
    intents: topIntents.map((row) => ({
      name: row.service_name,
      count: Number(row.count),
    })),
  };
};

export const getChatFilterServices = () => findAllServicesBrief();

export const getChatSessions = async ({
  search = "",
  page = 1,
  limit = 10,
  offset,
  status = "",
  startDate = "",
  endDate = "",
  serviceId = "",
}) => {
  const effectiveOffset = offset ?? (page - 1) * limit;

  const [{ total, sessions }, unrepliedContacts] = await Promise.all([
    findChatSessionsPaginated({
      search,
      status,
      startDate,
      endDate,
      serviceId,
      limit,
      offset: effectiveOffset,
    }),
    countUnrepliedContacts(),
  ]);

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
      ...buildPaginationMeta(page, limit, total),
      unrepliedContacts,
    },
  };
};

export const getChatSessionMessages = (whatsappId, filters = {}) => {
  return findSessionMessages(whatsappId, filters);
};

export const getReportData = async () => {
  const [stats, serviceDistribution] = await Promise.all([
    getDashboardStats(),
    findServiceRequestDistribution(),
  ]);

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

export const getAllChatHistoryForExport = (filters = {}) => {
  return findAllChatsForExport(filters);
};

export const getAllServicesForExport = async () => {
  const services = await findAllServicesForExport();
  return services.map((s) => ({
    ID: s.service_id,
    Kode_Layanan: s.service_code,
    Nama_Layanan: s.service_name,
    Persyaratan: s.requirements,
    Prosedur: s.procedures,
    Status: s.is_active ? "Aktif" : "Nonaktif",
  }));
};

export const recordManualReply = async ({ targetId, replyMessage, serviceId }) => {
  if (!replyMessage || !replyMessage.trim()) {
    throw new HttpError(400, "Pesan balasan manual wajib diisi untuk pencatatan di database");
  }

  const trimmedReply = replyMessage.trim();
  // Shorter numeric IDs (< 10 digits) denote history_id, while longer digits represent phone numbers
  const isNumericHistoryId = !isNaN(Number(targetId)) && String(targetId).length < 10;

  let targetHistoryId = null;
  let whatsappId = null;

  if (isNumericHistoryId) {
    const existing = await findChatByHistoryId(Number(targetId));
    if (!existing) {
      throw new HttpError(404, `Riwayat chat dengan ID ${targetId} tidak ditemukan`);
    }
    targetHistoryId = existing.history_id;
    whatsappId = existing.whatsapp_id;
  } else {
    whatsappId = String(targetId);
    const unreplied = await findLatestUnrepliedByWhatsappId(whatsappId);
    const latest = unreplied || (await findLatestChatByWhatsappId(whatsappId));
    if (latest) {
      targetHistoryId = latest.history_id;
    }
  }

  let effectiveServiceId = serviceId || null;
  if (!effectiveServiceId) {
    const fallbackService = await findServiceByCode(FALLBACK_INTENT_CODE);
    effectiveServiceId = fallbackService?.service_id || null;
  }

  if (targetHistoryId) {
    await updateManualReplyById(targetHistoryId, {
      replyMessage: trimmedReply,
      serviceId: effectiveServiceId,
    });

    if (whatsappId) {
      await resolveRemainingUnrepliedByWhatsappId(whatsappId, targetHistoryId, trimmedReply);
    }
  } else {
    targetHistoryId = await insertManualReplyRecord(whatsappId, trimmedReply, effectiveServiceId);
  }

  return findChatDetailByHistoryId(targetHistoryId);
};
