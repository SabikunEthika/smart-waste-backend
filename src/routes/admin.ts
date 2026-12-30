import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { Area, CollectionRequest, Notification, User } from "../models/index.js";
import { requireAuth, requireRoles } from "../middleware/auth.js";

const router = Router();
const operatorSchema = z.object({ name: z.string().min(2), email: z.string().email(), phone: z.string().min(5), password: z.string().min(8) });
const operatorRoleFilter = { role: { $regex: /^OPERATOR$/i } };
const areaSchema = z.object({ name: z.string().min(2), city: z.string().min(2), description: z.string().optional(), isActive: z.boolean().optional() });
const defaultAreas = [
  { name: "Dhanmondi", city: "Dhaka", description: "Residential pickup coverage around Dhanmondi.", isActive: true },
  { name: "Dhanmondi 27", city: "Dhaka", description: "Pickup coverage around Dhanmondi 27.", isActive: true },
  { name: "Banani", city: "Dhaka", description: "Residential and commercial pickup coverage around Banani.", isActive: true },
  { name: "Gulshan", city: "Dhaka", description: "Residential and commercial pickup coverage around Gulshan.", isActive: true },
  { name: "Mirpur", city: "Dhaka", description: "Pickup coverage across Mirpur neighborhoods.", isActive: true },
  { name: "Mirpur 1", city: "Dhaka", description: "Pickup coverage around Mirpur 1.", isActive: true },
  { name: "Banasree", city: "Dhaka", description: "Residential pickup coverage around Banasree.", isActive: true },
  { name: "Rampura", city: "Dhaka", description: "Residential pickup coverage around Rampura.", isActive: true },
  { name: "Uttara", city: "Dhaka", description: "Residential and commercial pickup coverage around Uttara.", isActive: true },
  { name: "Mohakhali", city: "Dhaka", description: "Pickup coverage around Mohakhali.", isActive: true },
  { name: "Bashundhara", city: "Dhaka", description: "Residential pickup coverage around Bashundhara.", isActive: true },
];
router.get("/areas", async (_request, response) => {
  await Area.bulkWrite(defaultAreas.map((area) => ({ updateOne: { filter: { name: area.name, city: area.city }, update: { $setOnInsert: area }, upsert: true } })));
  const areas = await Area.find({ isActive: true }).sort({ name: 1 });
  return response.json(areas);
});
router.use(requireAuth, requireRoles("ADMIN"));

router.get("/overview", async (_request, response) => {
  const [customers, operators, requests, pending, scheduled, completed] = await Promise.all([
    User.countDocuments({ role: "CUSTOMER" }), User.countDocuments(operatorRoleFilter), CollectionRequest.countDocuments(),
    CollectionRequest.countDocuments({ status: { $in: ["REQUESTED", "APPROVED"] } }), CollectionRequest.countDocuments({ status: "SCHEDULED" }), CollectionRequest.countDocuments({ status: "COMPLETED" }),
  ]);
  const [totals, monthly] = await Promise.all([
    CollectionRequest.aggregate([{ $unwind: "$items" }, { $group: { _id: null, waste: { $sum: { $ifNull: ["$items.actualWeight", 0] } }, recycled: { $sum: { $ifNull: ["$items.recyclableWeight", 0] } }, revenue: { $sum: { $cond: [{ $eq: ["$paymentStatus", "PAID"] }, { $ifNull: ["$finalFee", 0] }, 0] } } } }]),
    CollectionRequest.aggregate([{ $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, requests: { $sum: 1 }, revenue: { $sum: { $ifNull: ["$finalFee", 0] } } } }, { $sort: { "_id": 1 } }, { $limit: 12 }]),
  ]);
  return response.json({ customers, operators, requests, pending, scheduled, completed, ...(totals[0] ?? { waste: 0, recycled: 0, revenue: 0 }), monthly });
});

router.get("/operators", async (_request, response) => {
  await User.updateMany(operatorRoleFilter, { $set: { role: "OPERATOR" } });
  return response.json(await User.find({ role: "OPERATOR" }).select("-passwordHash").sort({ createdAt: -1 }));
});
router.post("/operators", async (request, response) => {
  const input = operatorSchema.parse(request.body);
  if (await User.exists({ email: input.email.toLowerCase() })) return response.status(409).json({ message: "Email is already registered" });
  const user = await User.create({ ...input, email: input.email.toLowerCase(), passwordHash: await bcrypt.hash(input.password, 12), role: "OPERATOR", isActive: true });
  return response.status(201).json(await User.findById(user.id).select("-passwordHash"));
});
router.patch("/operators/:id", async (request, response) => response.json(await User.findOneAndUpdate({ _id: request.params.id, ...operatorRoleFilter }, { $set: request.body }, { new: true }).select("-passwordHash")));
router.delete("/operators/:id", async (request, response) => response.json(await User.findOneAndUpdate({ _id: request.params.id, ...operatorRoleFilter }, { isActive: false }, { new: true }).select("-passwordHash")));

router.get("/areas", async (_request, response) => response.json(await Area.find().sort({ name: 1 })));
router.post("/areas", async (request, response) => response.status(201).json(await Area.create(areaSchema.parse(request.body))));
router.patch("/areas/:id", async (request, response) => response.json(await Area.findByIdAndUpdate(request.params.id, areaSchema.partial().parse(request.body), { new: true })));
router.delete("/areas/:id", async (request, response) => response.json(await Area.findByIdAndUpdate(request.params.id, { isActive: false }, { new: true })));

router.get("/requests", async (request, response) => {
  const filter: Record<string, unknown> = {};
  if (typeof request.query.status === "string" && request.query.status !== "ALL") filter.status = request.query.status;
  if (typeof request.query.paymentStatus === "string" && request.query.paymentStatus !== "ALL") filter.paymentStatus = request.query.paymentStatus;
  const data = await CollectionRequest.find(filter).sort({ createdAt: -1 }).populate("customerId", "name email phone").populate("operatorId", "name email phone");
  return response.json(data.map((item) => ({ ...item.toObject(), id: item.id })));
});
router.post("/notifications", async (request, response) => response.status(201).json(await Notification.create(request.body)));

export default router;
