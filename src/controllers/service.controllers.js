import { logger, response } from "../utils/index.js";
import {
  getServiceStats,
  getServices,
  getServiceById,
  createService,
  updateService,
  deleteService,
} from "../services/service.service.js";

export const listServices = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 5));
    const search = req.query.search?.trim() || "";
    const status = req.query.status || "all";

    const [stats, { services, pagination }] = await Promise.all([
      getServiceStats(),
      getServices({ search, status, page, limit }),
    ]);

    return response(res, 200, true, "Data layanan berhasil diambil", {
      stats,
      services,
      pagination,
    });
  } catch (error) {
    logger.error(`Failed to list services: ${error.message}`);
    return response(res, 500, false, "Gagal mengambil data layanan");
  }
};

export const getService = async (req, res) => {
  try {
    const service = await getServiceById(req.params.id);
    if (!service) {
      return response(res, 404, false, "Layanan tidak ditemukan");
    }
    return response(res, 200, true, "Detail layanan berhasil diambil", service);
  } catch (error) {
    logger.error(`Failed to get service: ${error.message}`);
    return response(res, 500, false, "Gagal mengambil detail layanan");
  }
};

export const addService = async (req, res) => {
  const { service_code, service_name, requirements, procedures } = req.body;

  if (!service_code || !service_name || !requirements || !procedures) {
    return response(res, 400, false, "Kode, nama, persyaratan, dan prosedur wajib diisi");
  }

  try {
    const service = await createService(req.body);
    return response(res, 201, true, "Layanan berhasil ditambahkan", service);
  } catch (error) {
    logger.error(`Failed to create service: ${error.message}`);
    if (error.code === "ER_DUP_ENTRY") {
      return response(res, 409, false, "Kode layanan sudah digunakan");
    }
    return response(res, 500, false, "Gagal menambahkan layanan");
  }
};

export const editService = async (req, res) => {
  const { service_code, service_name, requirements, procedures } = req.body;

  if (!service_code || !service_name || !requirements || !procedures) {
    return response(res, 400, false, "Kode, nama, persyaratan, dan prosedur wajib diisi");
  }

  try {
    const existing = await getServiceById(req.params.id);
    if (!existing) {
      return response(res, 404, false, "Layanan tidak ditemukan");
    }

    const service = await updateService(req.params.id, {
      ...req.body,
      is_active: req.body.is_active ?? existing.is_active,
    });
    return response(res, 200, true, "Layanan berhasil diperbarui", service);
  } catch (error) {
    logger.error(`Failed to update service: ${error.message}`);
    if (error.code === "ER_DUP_ENTRY") {
      return response(res, 409, false, "Kode layanan sudah digunakan");
    }
    return response(res, 500, false, "Gagal memperbarui layanan");
  }
};

export const removeService = async (req, res) => {
  try {
    const deleted = await deleteService(req.params.id);
    if (!deleted) {
      return response(res, 404, false, "Layanan tidak ditemukan");
    }
    return response(res, 200, true, "Layanan berhasil dihapus");
  } catch (error) {
    logger.error(`Failed to delete service: ${error.message}`);
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return response(res, 409, false, "Layanan tidak dapat dihapus karena memiliki riwayat chat");
    }
    return response(res, 500, false, "Gagal menghapus layanan");
  }
};
