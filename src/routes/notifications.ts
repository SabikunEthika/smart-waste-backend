import { Router } from "express";
import { Notification } from "../models/index.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);
router.get("/", async (request, response) => response.json(await Notification.find({ userId: request.user!.id }).sort({ createdAt: -1 }).limit(30)));
router.patch("/:id/read", async (request, response) => response.json(await Notification.findOneAndUpdate({ _id: request.params.id, userId: request.user!.id }, { isRead: true }, { new: true })));
export default router;
