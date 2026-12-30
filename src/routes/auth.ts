import { Router } from "express";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import { z } from "zod";
import { User } from "../models/index.js";
import { requireAuth, signUserToken } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import type { Role } from "../types.js";

const router = Router();
const registration = z.object({ body: z.object({ name: z.string().min(2), email: z.string().email(), password: z.string().min(8), phone: z.string().min(5) }), params: z.object({}), query: z.object({}) });
const login = z.object({ body: z.object({ email: z.string().email(), password: z.string().min(1) }), params: z.object({}), query: z.object({}) });
const googleClient = process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_CALLBACK_URL
  ? new OAuth2Client(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, process.env.GOOGLE_CALLBACK_URL)
  : null;
const normalizeRole = (role: unknown): Role => { const normalized = String(role ?? "CUSTOMER").toUpperCase(); return normalized === "ADMIN" || normalized === "OPERATOR" ? normalized : "CUSTOMER"; };

function frontendCallbackUrl(token: string, user: object) {
  const frontendUrl = process.env.FRONTEND_URL ?? "http://localhost:3000";
  return `${frontendUrl}/auth/google/callback#token=${encodeURIComponent(token)}&user=${encodeURIComponent(JSON.stringify(user))}`;
}

router.get("/google", (_request, response) => {
  if (!googleClient) return response.status(503).json({ message: "Google sign-in is not configured" });
  return response.redirect(googleClient.generateAuthUrl({ access_type: "offline", scope: ["openid", "email", "profile"], prompt: "select_account" }));
});

router.get("/google/callback", async (request, response) => {
  if (!googleClient) return response.status(503).send("Google sign-in is not configured");
  const code = typeof request.query.code === "string" ? request.query.code : "";
  if (!code) return response.status(400).send("Google authorization code is missing");
  try {
    const { tokens } = await googleClient.getToken(code);
    if (!tokens.id_token) return response.status(401).send("Google did not return an identity token");
    const ticket = await googleClient.verifyIdToken({ idToken: tokens.id_token, audience: process.env.GOOGLE_CLIENT_ID });
    const payload = ticket.getPayload();
    if (!payload?.email || payload.email_verified !== true) return response.status(401).send("Google email is not verified");

    let user = await User.findOne({ email: payload.email });
    if (!user) {
      user = await User.create({ name: payload.name ?? payload.email.split("@")[0], email: payload.email, avatarUrl: payload.picture, role: "CUSTOMER", isActive: true });
    }
    if (!user.isActive) return response.status(403).send("This account is inactive");
    const safeUser = { id: user.id, name: user.name, email: user.email, role: normalizeRole(user.role) };
    return response.redirect(frontendCallbackUrl(signUserToken(safeUser), safeUser));
  } catch (error) {
    console.error("Google sign-in failed", error);
    return response.status(401).send("Unable to sign in with Google");
  }
});

router.post("/register", validate(registration), async (request, response) => {
  const { name, email, password, phone } = request.body;
  if (await User.exists({ email })) return response.status(409).json({ message: "Email is already registered" });
  const user = await User.create({ name, email, phone, passwordHash: await bcrypt.hash(password, 12), role: "CUSTOMER" });
  const safeUser = { id: user.id, name: user.name, email: user.email, role: normalizeRole(user.role) };
  return response.status(201).json({ user: safeUser, token: signUserToken(safeUser) });
});

router.post("/login", validate(login), async (request, response) => {
  const user = await User.findOne({ email: request.body.email });
  if (!user?.passwordHash || !(await bcrypt.compare(request.body.password, user.passwordHash))) return response.status(401).json({ message: "Email or password is incorrect" });
  if (!user.isActive) return response.status(403).json({ message: "This account is inactive" });
  const safeUser = { id: user.id, name: user.name, email: user.email, role: normalizeRole(user.role) };
  return response.json({ user: safeUser, token: signUserToken(safeUser) });
});

router.get("/me", requireAuth, async (request, response) => response.json(await User.findById(request.user!.id).select("-passwordHash")));
router.patch("/me", requireAuth, async (request, response) => {
  const input = z.object({ name: z.string().min(2), phone: z.string().min(5), avatarUrl: z.string().url().optional() }).parse(request.body);
  return response.json(await User.findByIdAndUpdate(request.user!.id, input, { new: true }).select("-passwordHash"));
});

export default router;
