import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.post("/chat", requireAuth, async (request, response) => {
  const message = String(request.body.message ?? "").trim();
  if (!message) return response.status(400).json({ message: "Message is required" });
  if (!process.env.GEMINI_API_KEY) return response.json({ reply: "I’m your GreenLoop recycling assistant. Add a Gemini API key to enable live answers. For now: separate paper, plastic, glass, and metal, keep food waste away from recyclables, and request a pickup from your dashboard." });
  return response.status(501).json({ message: "Gemini adapter is ready for configuration", reply: "The AI provider has not been connected yet." });
});
export default router;
