import express from "express";
import { homepageController, healthController } from "../controllers/index.js";

const homepage = express.Router();
homepage.get("/", homepageController);
homepage.get("/health", healthController);

export { homepage };
