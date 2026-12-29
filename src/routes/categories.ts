import { Router } from "express";
import { z } from "zod";
import { Category } from "../models/index.js";
import { requireAuth, requireRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();
const categoryBody = z.object({ body: z.object({ name: z.string().min(2), description: z.string().min(5), imageUrl: z.string().url(), examples: z.array(z.string()).default([]), pricePerKg: z.number().nonnegative(), isActive: z.boolean().default(true) }), params: z.object({}), query: z.object({}) });

router.get("/", async (_request, response) => response.json(await Category.find({ isActive: true }).sort({ name: 1 })));
router.get("/admin", requireAuth, requireRoles("ADMIN"), async (_request, response) => response.json(await Category.find().sort({ createdAt: -1 })));
router.post("/", requireAuth, requireRoles("ADMIN"), validate(categoryBody), async (request, response) => response.status(201).json(await Category.create(request.body)));
router.patch("/:id", requireAuth, requireRoles("ADMIN"), async (request, response) => response.json(await Category.findByIdAndUpdate(request.params.id, request.body, { new: true })));
router.delete("/:id", requireAuth, requireRoles("ADMIN"), async (request, response) => response.json(await Category.findByIdAndUpdate(request.params.id, { isActive: false }, { new: true })));

export default router;
