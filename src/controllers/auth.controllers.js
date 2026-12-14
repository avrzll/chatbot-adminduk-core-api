import { authenticateAdmin } from "../services/index.js";
import { asyncHandler, HttpError, logger, response } from "../utils/index.js";

export const loginAdmin = asyncHandler(async (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    throw new HttpError(400, "Username dan password wajib diisi");
  }

  const { token, cookieOptions, admin } = await authenticateAdmin({ username, password });
  res.cookie("token", token, cookieOptions);
  logger.info({ username: admin.username }, "Admin login successful");

  return response(res, 200, true, "Login berhasil", admin);
}, "Terjadi kesalahan pada server saat login");

export const logoutAdmin = (_req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    sameSite: "strict",
  });
  return response(res, 200, true, "Logout berhasil");
};

export const getCurrentAdmin = (req, res) => {
  return response(res, 200, true, "Data profil berhasil diambil", req.admin);
};
