import { buildPaginationMeta, HttpError } from "../utils/index.js";
import {
  findServiceStats,
  findServicesPaginated,
  findServiceById,
  insertService,
  updateServiceById,
  deleteServiceById,
} from "../repositories/index.js";

export const getServiceStats = () => findServiceStats();

export const getServices = async ({ search = "", status = "all", page = 1, limit = 5, offset }) => {
  const effectiveOffset = offset ?? (page - 1) * limit;
  const { total, services } = await findServicesPaginated({
    search,
    status,
    limit,
    offset: effectiveOffset,
  });

  return {
    services,
    pagination: buildPaginationMeta(page, limit, total),
  };
};

export const getServiceById = async (id) => {
  const service = await findServiceById(id);
  if (!service) {
    throw new HttpError(404, "Layanan tidak ditemukan");
  }
  return service;
};

export const createService = async (data) => {
  try {
    const insertId = await insertService({
      service_code: data.service_code,
      service_name: data.service_name,
      requirements: data.requirements,
      procedures: data.procedures,
      is_active: data.is_active ?? 1,
      admin_id: data.admin_id ?? 1,
    });
    return findServiceById(insertId);
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      throw new HttpError(409, "Kode layanan sudah digunakan");
    }
    throw error;
  }
};

export const updateService = async (id, data) => {
  const existing = await findServiceById(id);
  if (!existing) {
    throw new HttpError(404, "Layanan tidak ditemukan");
  }

  try {
    await updateServiceById(id, {
      service_code: data.service_code,
      service_name: data.service_name,
      requirements: data.requirements,
      procedures: data.procedures,
      is_active: data.is_active ?? existing.is_active,
    });
    return findServiceById(id);
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      throw new HttpError(409, "Kode layanan sudah digunakan");
    }
    throw error;
  }
};

export const deleteService = async (id) => {
  try {
    const deleted = await deleteServiceById(id);
    if (!deleted) {
      throw new HttpError(404, "Layanan tidak ditemukan");
    }
    return true;
  } catch (error) {
    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      throw new HttpError(409, "Layanan tidak dapat dihapus karena memiliki riwayat chat");
    }
    throw error;
  }
};
