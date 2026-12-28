import { Router } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Area, Category, CollectionRequest, Notification, User } from "../models/index.js";
import { requireAuth, requireRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();
const createSchema = z.object({ body: z.object({ items: z.array(z.object({ categoryId: z.string(), estimatedWeight: z.number().positive(), description: z.string().optional(), wasteImageUrl: z.string().optional() })).min(1), areaId: z.string(), pickupAddress: z.string().min(5), city: z.string().min(2), preferredDate: z.coerce.date(), preferredTimeSlot: z.string().min(2), instructions: z.string().optional() }), params: z.object({}), query: z.object({}) });
const projected = (request: any) => ({ ...request.toObject(), id: request.id });

router.use(requireAuth);
router.get("/", async (request, response) => {
  const query = request.user!.role === "CUSTOMER" ? { customerId: request.user!.id } : request.user!.role === "OPERATOR" ? { operatorId: request.user!.id } : {};
  const requests = await CollectionRequest.find(query).sort({ createdAt: -1 }).populate("customerId", "name email phone").populate("operatorId", "name email phone");
  return response.json(requests.map(projected));
});
router.get("/:id", async (request, response) => {
  const item = await CollectionRequest.findById(request.params.id).populate("customerId", "name email phone").populate("operatorId", "name email phone");
  if (!item) return response.status(404).json({ message: "Request not found" });
  if (request.user!.role === "CUSTOMER" && item.customerId.toString() !== request.user!.id) return response.status(403).json({ message: "You can only view your own requests" });
  if (request.user!.role === "OPERATOR" && item.operatorId?.toString() !== request.user!.id) return response.status(403).json({ message: "This request is not assigned to you" });
  return response.json(projected(item));
});
router.post("/", requireRoles("CUSTOMER"), validate(createSchema), async (request, response) => {
  const [area, categories] = await Promise.all([Area.findOne({ _id: request.body.areaId, isActive: true }), Category.find({ _id: { $in: request.body.items.map((item: any) => item.categoryId) }, isActive: true })]);
  if (!area || categories.length !== request.body.items.length) return response.status(400).json({ message: "Choose active categories and an active collection area" });
  const items = request.body.items.map((item: any) => { const category = categories.find((candidate) => candidate.id === item.categoryId)!; return { ...item, categoryName: category.name, pricePerKg: category.pricePerKg }; });
  const estimatedFee = items.reduce((total: number, item: any) => total + item.estimatedWeight * item.pricePerKg, 0);
  const item = await CollectionRequest.create({ ...request.body, items, customerId: request.user!.id, requestNumber: `GW-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`, estimatedFee, status: "REQUESTED", paymentStatus: "UNPAID" });
  await Notification.create({ userId: request.user!.id, title: "Request submitted", message: `Your request ${item.requestNumber} is waiting for admin review.`, type: "REQUEST" });
  return response.status(201).json(projected(item));
});
router.post("/:id/cancel", requireRoles("CUSTOMER", "ADMIN"), async (request, response) => {
  const item = await CollectionRequest.findById(request.params.id);
  if (!item) return response.status(404).json({ message: "Request not found" });
  if (!["REQUESTED", "APPROVED", "SCHEDULED"].includes(item.status)) return response.status(400).json({ message: "This request can no longer be cancelled" });
  item.status = "CANCELLED"; await item.save(); return response.json(projected(item));
});
router.patch("/:id/approve", requireRoles("ADMIN"), async (request, response) => {
  const { operatorId } = request.body;
  const operator = await User.findOne({ _id: operatorId, role: "OPERATOR", isActive: true });
  if (!operator) return response.status(400).json({ message: "Choose an active operator" });
  const item = await CollectionRequest.findByIdAndUpdate(request.params.id, { operatorId, status: "APPROVED" }, { new: true });
  if (!item) return response.status(404).json({ message: "Request not found" });
  await Notification.insertMany([{ userId: item.customerId, title: "Request approved", message: `${item.requestNumber} has been approved.`, type: "REQUEST" }, { userId: operator.id, title: "New assignment", message: `You have been assigned ${item.requestNumber}.`, type: "REQUEST" }]);
  return response.json(projected(item));
});
router.patch("/:id/schedule", requireRoles("OPERATOR"), async (request, response) => {
  const item = await CollectionRequest.findOneAndUpdate({ _id: request.params.id, operatorId: request.user!.id }, { confirmedDate: request.body.confirmedDate, confirmedTimeSlot: request.body.confirmedTimeSlot, status: "SCHEDULED" }, { new: true });
  if (!item) return response.status(404).json({ message: "Assigned request not found" }); return response.json(projected(item));
});
router.patch("/:id/collect", requireRoles("OPERATOR"), async (request, response) => {
  const item = await CollectionRequest.findOne({ _id: request.params.id, operatorId: request.user!.id });
  if (!item) return response.status(404).json({ message: "Assigned request not found" });
  item.items = request.body.items; item.collectionDate = new Date(); item.collectionProofUrl = request.body.collectionProofUrl; item.collectionNotes = request.body.collectionNotes; item.finalFee = item.items.reduce((total: number, entry: any) => total + (entry.actualWeight ?? 0) * entry.pricePerKg, 0); item.status = "AWAITING_PAYMENT"; await item.save(); return response.json(projected(item));
});
router.patch("/:id/recycle", requireRoles("OPERATOR"), async (request, response) => {
  const item = await CollectionRequest.findOne({ _id: request.params.id, operatorId: request.user!.id });
  if (!item) return response.status(404).json({ message: "Assigned request not found" });
  for (const entry of request.body.items) if (entry.recyclableWeight + entry.nonRecyclableWeight !== entry.actualWeight) return response.status(400).json({ message: "Recyclable and non-recyclable weights must equal actual weight" });
  item.items = request.body.items; item.recyclingCenter = request.body.recyclingCenter; item.processingNotes = request.body.processingNotes; item.status = "COMPLETED"; await item.save(); return response.json(projected(item));
});

export default router;
