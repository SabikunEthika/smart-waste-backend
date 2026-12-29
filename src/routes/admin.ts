import { Router } from "express";
import { Area, CollectionRequest, User } from "../models/index.js";
import { requireAuth, requireRoles } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireRoles("ADMIN"));
router.get("/overview", async (_request, response) => {
  const [customers, operators, requests, completed] = await Promise.all([User.countDocuments({ role: "CUSTOMER" }), User.countDocuments({ role: "OPERATOR" }), CollectionRequest.countDocuments(), CollectionRequest.countDocuments({ status: "COMPLETED" })]);
  const totals = await CollectionRequest.aggregate([{ $unwind: "$items" }, { $group: { _id: null, waste: { $sum: { $ifNull: ["$items.actualWeight", 0] } }, recycled: { $sum: { $ifNull: ["$items.recyclableWeight", 0] } }, revenue: { $sum: { $ifNull: ["$finalFee", 0] } } } }]);
  return response.json({ customers, operators, requests, completed, ...(totals[0] ?? { waste: 0, recycled: 0, revenue: 0 }) });
});
router.get("/operators", async (_request, response) => response.json(await User.find({ role: "OPERATOR" }).select("-passwordHash").sort({ createdAt: -1 })));
router.post("/operators", async (request, response) => response.status(201).json(await User.create({ ...request.body, role: "OPERATOR", isActive: true })));
router.get("/areas", async (_request, response) => response.json(await Area.find().sort({ name: 1 })));
router.post("/areas", async (request, response) => response.status(201).json(await Area.create(request.body)));
router.patch("/areas/:id", async (request, response) => response.json(await Area.findByIdAndUpdate(request.params.id, request.body, { new: true })));
router.get("/requests", async (_request, response) => response.json(await CollectionRequest.find().sort({ createdAt: -1 }).populate("customerId", "name email phone").populate("operatorId", "name email")));

export default router;
