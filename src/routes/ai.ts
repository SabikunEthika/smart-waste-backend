import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.post("/chat", requireAuth, async (request, response) => {
  const message = String(request.body.message ?? "").trim();
  if (!message) return response.status(400).json({ message: "Message is required" });
  if (!process.env.GEMINI_API_KEY) return response.json({ reply: "I’m your GreenLoop recycling assistant. Add a Gemini API key to enable live answers. For now: separate paper, plastic, glass, and metal, keep food waste away from recyclables, and request a pickup from your dashboard." });
  try {
    const model = process.env.GEMINI_MODEL ?? "gemini-2.0-flash";
    const result = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ systemInstruction: { parts: [{ text: "You are GreenLoop's concise recycling assistant. Answer general recycling questions. Never invent platform records, payments, prices, or statistics. If information is platform-specific, tell the customer to check their dashboard." }] }, contents: [{ role: "user", parts: [{ text: message }] }] }) });
    if (!result.ok) return response.status(502).json({ message: "The AI provider returned an error" });
    const data = await result.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    return response.json({ reply: data.candidates?.[0]?.content?.parts?.[0]?.text ?? "I couldn’t generate an answer right now." });
  } catch { return response.status(502).json({ message: "The AI provider is unavailable" }); }
});
export default router;
