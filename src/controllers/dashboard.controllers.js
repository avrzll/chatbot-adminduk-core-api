import { logger, response, jsonToCsv } from "../utils/index.js";
import {
  getDashboardStats,
  getChatCharts,
  getChatSessions,
  getChatSessionMessages,
  getReportData,
  getAllChatHistoryForExport,
  getAllServicesForExport,
  recordManualReply,
} from "../services/dashboard.service.js";

export const getStats = async (req, res) => {
  try {
    const stats = await getDashboardStats();
    return response(res, 200, true, "Statistik dashboard berhasil diambil", stats);
  } catch (error) {
    logger.error(`Failed to get dashboard stats: ${error.message}`);
    return response(res, 500, false, "Gagal mengambil data statistik");
  }
};

export const getCharts = async (req, res) => {
  try {
    const charts = await getChatCharts();
    return response(res, 200, true, "Data grafik dashboard berhasil diambil", charts);
  } catch (error) {
    logger.error(`Failed to get dashboard charts: ${error.message}`);
    return response(res, 500, false, "Gagal mengambil data grafik");
  }
};

export const getSessions = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const search = req.query.search?.trim() || "";
    const status = req.query.status?.trim() || "";

    const result = await getChatSessions({ search, page, limit, status });
    return response(res, 200, true, "Data sesi chat berhasil diambil", result);
  } catch (error) {
    logger.error(`Failed to get chat sessions: ${error.message}`);
    return response(res, 500, false, "Gagal mengambil data sesi chat");
  }
};

export const getSessionMessages = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return response(res, 400, false, "WhatsApp ID wajib diisi");
    }
    const messages = await getChatSessionMessages(id);
    return response(res, 200, true, "Detail riwayat chat berhasil diambil", messages);
  } catch (error) {
    logger.error(`Failed to get session messages: ${error.message}`);
    return response(res, 500, false, "Gagal mengambil detail riwayat chat");
  }
};

export const manualReplyChat = async (req, res) => {
  try {
    const { id } = req.params;
    const { replyMessage, historyId, serviceId } = req.body || {};

    const targetId = historyId || id;
    if (!targetId) {
      return response(res, 400, false, "ID riwayat chat atau nomor WhatsApp wajib disertakan");
    }

    if (!replyMessage || !replyMessage.trim()) {
      return response(
        res,
        400,
        false,
        "Isi pesan balasan manual wajib diisi sebelum menandai telah dibalas"
      );
    }

    const updated = await recordManualReply({
      targetId,
      replyMessage,
      serviceId,
    });

    return response(
      res,
      200,
      true,
      "Balasan manual berhasil dicatat dan status chat berhasil ditandai telah dibalas",
      updated
    );
  } catch (error) {
    logger.error(`Failed to record manual reply: ${error.message}`);
    return response(res, 500, false, error.message || "Gagal mencatat balasan manual");
  }
};

export const getReports = async (req, res) => {
  try {
    const reportData = await getReportData();
    return response(res, 200, true, "Data laporan berhasil diambil", reportData);
  } catch (error) {
    logger.error(`Failed to get report data: ${error.message}`);
    return response(res, 500, false, "Gagal mengambil data laporan");
  }
};

export const exportChats = async (req, res) => {
  try {
    const chatLogs = await getAllChatHistoryForExport();
    if (!chatLogs || chatLogs.length === 0) {
      return res.status(404).send("Tidak ada data chat untuk diekspor");
    }
    const csvContent = jsonToCsv(chatLogs);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=riwayat-chat-siladuk-${Date.now()}.csv`
    );
    return res.status(200).send(csvContent);
  } catch (error) {
    logger.error(`Failed to export chats: ${error.message}`);
    return res.status(500).send("Gagal mengekspor riwayat chat");
  }
};

export const exportServices = async (req, res) => {
  try {
    const services = await getAllServicesForExport();
    if (!services || services.length === 0) {
      return res.status(404).send("Tidak ada data layanan untuk diekspor");
    }
    const csvContent = jsonToCsv(services);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=daftar-layanan-siladuk-${Date.now()}.csv`
    );
    return res.status(200).send(csvContent);
  } catch (error) {
    logger.error(`Failed to export services: ${error.message}`);
    return res.status(500).send("Gagal mengekspor daftar layanan");
  }
};
