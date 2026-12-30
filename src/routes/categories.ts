import { Router } from "express";
import { z } from "zod";
import { Category } from "../models/index.js";
import { requireAuth, requireRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();
const categoryBody = z.object({ body: z.object({ name: z.string().min(2), description: z.string().min(5), imageUrl: z.string().url(), examples: z.array(z.string()).default([]), pricePerKg: z.number().nonnegative(), isActive: z.boolean().default(true) }), params: z.object({}), query: z.object({}) });
const defaultCategories = [
  { name: "Plastic", description: "Bottles, containers, packaging, and clean rigid plastic.", imageUrl: "https://placehold.co/800x500/png?text=Plastic", examples: ["PET bottles", "Containers", "Packaging"], pricePerKg: 42, isActive: true },
  { name: "Paper & Cardboard", description: "Clean paper, cartons, newspapers, and flattened boxes.", imageUrl: "https://placehold.co/800x500/png?text=Paper+%26+Cardboard", examples: ["Cartons", "Newspapers", "Office paper"], pricePerKg: 28, isActive: true },
  { name: "Glass", description: "Bottles and jars separated from other materials.", imageUrl: "https://placehold.co/800x500/png?text=Glass", examples: ["Bottles", "Jars", "Glass containers"], pricePerKg: 35, isActive: true },
  { name: "Metal", description: "Aluminium cans, tins, and small household metal items.", imageUrl: "https://placehold.co/800x500/png?text=Metal", examples: ["Cans", "Tins", "Small metal items"], pricePerKg: 65, isActive: true },
  { name: "Organic", description: "Compostable food scraps and other suitable organic material.", imageUrl: "https://placehold.co/800x500/png?text=Organic", examples: ["Food scraps", "Garden waste", "Compostables"], pricePerKg: 20, isActive: true },
];

router.get("/", async (_request, response) => {
  await Category.bulkWrite(defaultCategories.map((category) => ({ updateOne: { filter: { name: category.name }, update: { $setOnInsert: category }, upsert: true } })));
  return response.json(await Category.find({ isActive: true }).sort({ name: 1 }));
});
router.get("/admin", requireAuth, requireRoles("ADMIN"), async (_request, response) => response.json(await Category.find().sort({ createdAt: -1 })));
router.post("/", requireAuth, requireRoles("ADMIN"), validate(categoryBody), async (request, response) => response.status(201).json(await Category.create(request.body)));
router.patch("/:id", requireAuth, requireRoles("ADMIN"), async (request, response) => response.json(await Category.findByIdAndUpdate(request.params.id, request.body, { new: true })));
router.delete("/:id", requireAuth, requireRoles("ADMIN"), async (request, response) => response.json(await Category.findByIdAndUpdate(request.params.id, { isActive: false }, { new: true })));

export default router;
