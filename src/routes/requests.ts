import { Router } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Area, Category, CollectionRequest, Notification, User } from "../models/index.js";
import { requireAuth, requireRoles } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();
const createSchema = z.object({ body: z.object({ items: z.array(z.object({ categoryId: z.string(), estimatedWeight: z.number().positive(), description: z.string().optional(), wasteImageUrl: z.string().url().optional() })).min(1), areaId: z.string(), pickupAddress: z.string().min(5), city: z.string().min(2), preferredDate: z.coerce.date(), preferredTimeSlot: z.string().min(2), instructions: z.string().optional() }), params: z.object({}), query: z.object({}) });
const projected = (request: any) => ({ ...request.toObject(), id: request.id });
const notify = (userId: unknown, title: string, message: string, type = "REQUEST") => Notification.create({ userId, title, message, type });

router.use(requireAuth);
router.get("/", async (request, response) => {
  const query = request.user!.role === "CUSTOMER" ? { customerId: request.user!.id } : request.user!.role === "OPERATOR" ? { operatorId: request.user!.id } : {};
  const requests = await CollectionRequest.find(query).sort({ createdAt: -1 }).populate("customerId", "name email phone").populate("operatorId", "name email phone");
  return response.json(requests.map(projected));
});
router.get("/:id", async (request, response) => {
  const item = await CollectionRequest.findById(request.params.id).populate("customerId", "name email phone").populate("operatorId", "name email phone");
  if (!item) return response.status(404).json({ message: "Request not found" });
  if (request.user!.role === "CUSTOMER" && String((item.customerId as any)._id ?? item.customerId) !== request.user!.id) return response.status(403).json({ message: "You can only view your own requests" });
  if (request.user!.role === "OPERATOR" && String((item.operatorId as any)?._id ?? item.operatorId) !== request.user!.id) return response.status(403).json({ message: "This request is not assigned to you" });
  return response.json(projected(item));
});
router.post("/", requireRoles("CUSTOMER"), validate(createSchema), async (request, response) => {
  const [area, categories] = await Promise.all([Area.findOne({ _id: request.body.areaId, isActive: true }), Category.find({ _id: { $in: request.body.items.map((item: any) => item.categoryId) }, isActive: true })]);
  if (!area || categories.length !== request.body.items.length) return response.status(400).json({ message: "Choose active categories and an active collection area" });
  const items = request.body.items.map((item: any) => {
    const category = categories.find((candidate) => String(candidate._id) === item.categoryId);
    if (!category) throw new Error("Category lookup failed");
    return { ...item, categoryName: category.name, pricePerKg: category.pricePerKg };
  });
  const estimatedFee = items.reduce((total: number, item: any) => total + item.estimatedWeight * item.pricePerKg, 0);
  const item = await CollectionRequest.create({ ...request.body, items, customerId: request.user!.id, requestNumber: `GW-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`, estimatedFee, status: "REQUESTED", paymentStatus: "UNPAID" });
  await notify(request.user!.id, "Request submitted", `Your request ${item.requestNumber} is waiting for admin review.`);
  return response.status(201).json(projected(item));
});
router.post("/:id/cancel", requireRoles("CUSTOMER", "ADMIN"), async (request, response) => {
  const item = await CollectionRequest.findOne({ _id: request.params.id, ...(request.user!.role === "CUSTOMER" ? { customerId: request.user!.id } : {}) });
  if (!item) return response.status(404).json({ message: "Request not found" });
  if (!["REQUESTED", "APPROVED", "SCHEDULED"].includes(item.status)) return response.status(400).json({ message: "This request can no longer be cancelled" });
  item.status = "CANCELLED"; await item.save(); await notify(item.customerId, "Request cancelled", `${item.requestNumber} was cancelled.`); return response.json(projected(item));
});
router.patch("/:id/approve", requireRoles("ADMIN"), async (request, response) => {
  const operator = await User.findOne({ _id: request.body.operatorId, role: { $regex: /^OPERATOR$/i }, isActive: true });
  if (!operator) return response.status(400).json({ message: "Choose an active operator" });
  const item = await CollectionRequest.findByIdAndUpdate(request.params.id, { operatorId: operator.id, status: "APPROVED", rejectionReason: undefined }, { new: true });
  if (!item) return response.status(404).json({ message: "Request not found" });
  await Promise.all([notify(item.customerId, "Request approved", `${item.requestNumber} has been approved and assigned.`), notify(operator.id, "New assignment", `You have been assigned ${item.requestNumber}.`) ]);
  return response.json(projected(item));
});
router.patch("/:id/reject", requireRoles("ADMIN"), async (request, response) => {
  const reason = z.string().min(3).parse(request.body.reason);
  const item = await CollectionRequest.findByIdAndUpdate(request.params.id, { status: "REJECTED", rejectionReason: reason }, { new: true });
  if (!item) return response.status(404).json({ message: "Request not found" });
  await notify(item.customerId, "Request rejected", `${item.requestNumber}: ${reason}`); return response.json(projected(item));
});
router.patch("/:id/schedule", requireRoles("OPERATOR"), async (request, response) => {
  const input = z.object({ confirmedDate: z.coerce.date(), confirmedTimeSlot: z.string().min(2) }).parse(request.body);
  const item = await CollectionRequest.findOneAndUpdate({ _id: request.params.id, operatorId: request.user!.id, status: "APPROVED" }, { ...input, status: "SCHEDULED" }, { new: true });
  if (!item) return response.status(404).json({ message: "Assigned approved request not found" }); await notify(item.customerId, "Pickup scheduled", `${item.requestNumber} is scheduled for collection.`); return response.json(projected(item));
});
router.patch("/:id/collect", requireRoles("OPERATOR"), async (request, response) => {
  const items = z.array(z.object({ categoryId: z.string(), actualWeight: z.number().nonnegative(), pricePerKg: z.number().nonnegative(), categoryName: z.string().optional(), estimatedWeight: z.number().optional(), recyclableWeight: z.number().nonnegative().optional(), nonRecyclableWeight: z.number().nonnegative().optional() })).min(1).parse(request.body.items);
  const item = await CollectionRequest.findOne({ _id: request.params.id, operatorId: request.user!.id, status: "SCHEDULED" });
  if (!item) return response.status(404).json({ message: "Assigned scheduled request not found" });
  item.items = items as any; item.collectionDate = new Date(); item.collectionProofUrl = request.body.collectionProofUrl; item.collectionNotes = request.body.collectionNotes; item.finalFee = items.reduce((total, entry) => total + entry.actualWeight * entry.pricePerKg, 0); item.status = item.paymentStatus === "PAID" ? "PAID" : "AWAITING_PAYMENT"; await item.save(); await notify(item.customerId, "Waste collected", `${item.requestNumber} was collected. Your final fee is ready.`); return response.json(projected(item));
});
router.patch("/:id/recycle", requireRoles("OPERATOR"), async (request, response) => {
  const items = z.array(z.object({ categoryId: z.string(), actualWeight: z.number().nonnegative(), recyclableWeight: z.number().nonnegative(), nonRecyclableWeight: z.number().nonnegative(), categoryName: z.string().optional(), pricePerKg: z.number().nonnegative().optional() })).min(1).parse(request.body.items);
  for (const entry of items) if (Math.abs(entry.recyclableWeight + entry.nonRecyclableWeight - entry.actualWeight) > 0.001) return response.status(400).json({ message: "Recyclable and non-recyclable weights must equal actual weight" });
  const item = await CollectionRequest.findOne({ _id: request.params.id, operatorId: request.user!.id, status: "PAID" });
  if (!item) return response.status(404).json({ message: "Only paid assigned requests can be processed" });
  item.items = items.map((entry) => ({ ...entry, processingStatus: "PROCESSED" })) as any; item.recyclingCenter = request.body.recyclingCenter; item.processingNotes = request.body.processingNotes; item.status = "COMPLETED"; await item.save(); await notify(item.customerId, "Recycling completed", `${item.requestNumber} has been processed and completed.`); return response.json(projected(item));
});

export default router;
