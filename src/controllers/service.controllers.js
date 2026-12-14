import {
  getServiceStats,
  getServices,
  getServiceById,
  createService,
  updateService,
  deleteService,
} from "../services/index.js";
import { asyncHandler, HttpError, parsePagination, response } from "../utils/index.js";

function assertRequiredServiceFields(body = {}) {
  const { service_code, service_name, requirements, procedures } = body;
  if (!service_code || !service_name || !requirements || !procedures) {
    throw new HttpError(400, "Kode, nama, persyaratan, dan prosedur wajib diisi");
  }
}

export const listServices = asyncHandler(async (req, res) => {
  const { page, limit, offset } = parsePagination(req.query, { defaultLimit: 5, maxLimit: 50 });
  const search = req.query.search?.trim() || "";
  const status = req.query.status || "all";

  const [stats, { services, pagination }] = await Promise.all([
    getServiceStats(),
    getServices({ search, status, page, limit, offset }),
  ]);

  return response(res, 200, true, "Data layanan berhasil diambil", {
    stats,
    services,
    pagination,
  });
}, "Gagal mengambil data layanan");

export const getService = asyncHandler(async (req, res) => {
  const service = await getServiceById(req.params.id);
  return response(res, 200, true, "Detail layanan berhasil diambil", service);
}, "Gagal mengambil detail layanan");

export const addService = asyncHandler(async (req, res) => {
  assertRequiredServiceFields(req.body);
  const service = await createService(req.body);
  return response(res, 201, true, "Layanan berhasil ditambahkan", service);
}, "Gagal menambahkan layanan");

export const editService = asyncHandler(async (req, res) => {
  assertRequiredServiceFields(req.body);
  const service = await updateService(req.params.id, req.body);
  return response(res, 200, true, "Layanan berhasil diperbarui", service);
}, "Gagal memperbarui layanan");

export const removeService = asyncHandler(async (req, res) => {
  await deleteService(req.params.id);
  return response(res, 200, true, "Layanan berhasil dihapus");
}, "Gagal menghapus layanan");
