import { Router } from "express";
import { Area } from "../models/index.js";

const router = Router();
router.get("/", async (_request, response) => response.json(await Area.find({ isActive: true }).sort({ name: 1 })));
export default router;
