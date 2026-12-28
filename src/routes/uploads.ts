import { Router } from "express";
import crypto from "node:crypto";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.post("/signature", requireAuth, (_request, response) => {
  const timestamp = Math.round(Date.now() / 1000);
  if (!process.env.CLOUDINARY_API_SECRET || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_CLOUD_NAME) return response.json({ mode: "development", timestamp, message: "Cloudinary is not configured" });
  const folder = "greenloop";
  const signature = crypto.createHash("sha1").update(`folder=${folder}&timestamp=${timestamp}${process.env.CLOUDINARY_API_SECRET}`).digest("hex");
  return response.json({ timestamp, folder, signature, apiKey: process.env.CLOUDINARY_API_KEY, cloudName: process.env.CLOUDINARY_CLOUD_NAME });
});
export default router;
