import express from "express";
import {
  listServices,
  getService,
  addService,
  editService,
  removeService,
} from "../controllers/service.controllers.js";

const service = express.Router();

service.get("/", listServices);
service.get("/:id", getService);
service.post("/", addService);
service.put("/:id", editService);
service.delete("/:id", removeService);

export { service };
