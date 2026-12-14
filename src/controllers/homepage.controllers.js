import { getSystemHealth } from "../services/index.js";
import { response } from "../utils/index.js";

export const homepageController = (_req, res) => {
  return res.redirect("/dashboard");
};

export const healthController = async (_req, res) => {
  const { healthy, payload } = await getSystemHealth();
  if (healthy) {
    return response(res, 200, true, "Server sehat", payload);
  }
  return response(res, 503, false, "Layanan tidak sehat: koneksi database bermasalah", payload);
};
