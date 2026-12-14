import {
  getDashboardStats,
  getChatCharts,
  getChatFilterServices,
  getChatSessions,
  getChatSessionMessages,
  getReportData,
  getAllChatHistoryForExport,
  getAllServicesForExport,
  recordManualReply,
} from "../services/index.js";
import {
  asyncHandler,
  HttpError,
  isValidDate,
  jsonToCsv,
  parsePagination,
  response,
} from "../utils/index.js";

function parseChatFilterParams(query = {}) {
  const search = query.search?.trim() || "";
  const status = query.status?.trim() || "";
  const startDate = query.startDate?.trim() || "";
  const endDate = query.endDate?.trim() || "";
  const serviceId = query.serviceId?.trim() || "";

  if (startDate && !isValidDate(startDate)) {
    throw new HttpError(400, "Format tanggal awal tidak valid (gunakan YYYY-MM-DD)");
  }
  if (endDate && !isValidDate(endDate)) {
    throw new HttpError(400, "Format tanggal akhir tidak valid (gunakan YYYY-MM-DD)");
  }
  if (startDate && endDate && startDate > endDate) {
    throw new HttpError(400, "Tanggal awal tidak boleh lebih besar dari tanggal akhir");
  }
  if (
    serviceId &&
    serviceId !== "unclassified" &&
    (!Number.isInteger(Number(serviceId)) || Number(serviceId) <= 0)
  ) {
    throw new HttpError(400, "Filter layanan tidak valid");
  }

  return { search, status, startDate, endDate, serviceId };
}

function sendCsvResponse(res, rows, filePrefix, emptyMessage) {
  if (!rows || rows.length === 0) {
    throw new HttpError(404, emptyMessage);
  }
  const csvContent = jsonToCsv(rows);
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename=${filePrefix}-${Date.now()}.csv`);
  return res.status(200).send(csvContent);
}

export const getStats = asyncHandler(async (_req, res) => {
  const stats = await getDashboardStats();
  return response(res, 200, true, "Statistik dashboard berhasil diambil", stats);
}, "Gagal mengambil data statistik");

export const getCharts = asyncHandler(async (_req, res) => {
  const charts = await getChatCharts();
  return response(res, 200, true, "Data grafik dashboard berhasil diambil", charts);
}, "Gagal mengambil data grafik");

export const getFilterServices = asyncHandler(async (_req, res) => {
  const services = await getChatFilterServices();
  return response(res, 200, true, "Daftar layanan filter berhasil diambil", services);
}, "Gagal mengambil daftar layanan");

export const getSessions = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query, { defaultLimit: 10, maxLimit: 100 });
  const filters = parseChatFilterParams(req.query);

  const result = await getChatSessions({ page, limit, offset, ...filters });
  return response(res, 200, true, "Data sesi chat berhasil diambil", result);
}, "Gagal mengambil data sesi chat");

export const getSessionMessages = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!id) {
    throw new HttpError(400, "WhatsApp ID wajib diisi");
  }

  const filters = parseChatFilterParams(req.query);
  const messages = await getChatSessionMessages(id, filters);
  return response(res, 200, true, "Detail riwayat chat berhasil diambil", messages);
}, "Gagal mengambil detail riwayat chat");

export const manualReplyChat = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { replyMessage, historyId, serviceId } = req.body || {};

  const targetId = historyId || id;
  if (!targetId) {
    throw new HttpError(400, "ID riwayat chat atau nomor WhatsApp wajib disertakan");
  }

  if (!replyMessage || !replyMessage.trim()) {
    throw new HttpError(400, "Isi pesan balasan manual wajib diisi sebelum menandai telah dibalas");
  }

  const updated = await recordManualReply({ targetId, replyMessage, serviceId });
  return response(
    res,
    200,
    true,
    "Balasan manual berhasil dicatat dan status chat berhasil ditandai telah dibalas",
    updated
  );
}, "Gagal mencatat balasan manual");

export const getReports = asyncHandler(async (_req, res) => {
  const reportData = await getReportData();
  return response(res, 200, true, "Data laporan berhasil diambil", reportData);
}, "Gagal mengambil data laporan");

export const exportChats = asyncHandler(
  async (req, res) => {
    const filters = parseChatFilterParams(req.query);
    const chatLogs = await getAllChatHistoryForExport(filters);
    return sendCsvResponse(res, chatLogs, "riwayat-chat-siladuk", "Tidak ada data chat untuk diekspor");
  },
  "Gagal mengekspor riwayat chat",
  { asText: true }
);

export const exportServices = asyncHandler(
  async (_req, res) => {
    const services = await getAllServicesForExport();
    return sendCsvResponse(
      res,
      services,
      "daftar-layanan-siladuk",
      "Tidak ada data layanan untuk diekspor"
    );
  },
  "Gagal mengekspor daftar layanan",
  { asText: true }
);
