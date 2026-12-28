import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { User } from "../models/index.js";
import { signUserToken } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();
const registration = z.object({ body: z.object({ name: z.string().min(2), email: z.string().email(), password: z.string().min(8), phone: z.string().min(5) }), params: z.object({}), query: z.object({}) });
const login = z.object({ body: z.object({ email: z.string().email(), password: z.string().min(1) }), params: z.object({}), query: z.object({}) });

router.post("/register", validate(registration), async (request, response) => {
  const { name, email, password, phone } = request.body;
  if (await User.exists({ email })) return response.status(409).json({ message: "Email is already registered" });
  const user = await User.create({ name, email, phone, passwordHash: await bcrypt.hash(password, 12), role: "CUSTOMER" });
  const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  return response.status(201).json({ user: safeUser, token: signUserToken(safeUser) });
});

router.post("/login", validate(login), async (request, response) => {
  const user = await User.findOne({ email: request.body.email });
  if (!user?.passwordHash || !(await bcrypt.compare(request.body.password, user.passwordHash))) return response.status(401).json({ message: "Email or password is incorrect" });
  if (!user.isActive) return response.status(403).json({ message: "This account is inactive" });
  const safeUser = { id: user.id, name: user.name, email: user.email, role: user.role };
  return response.json({ user: safeUser, token: signUserToken(safeUser) });
});

export default router;
