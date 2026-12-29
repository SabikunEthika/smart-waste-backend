import { Router } from "express";
import { requireAuth, requireRoles } from "../middleware/auth.js";
import { CollectionRequest, Payment } from "../models/index.js";

const router = Router();
router.use(requireAuth);
router.get("/", requireRoles("CUSTOMER"), async (request, response) => response.json(await Payment.find({ customerId: request.user!.id }).sort({ createdAt: -1 })));
router.post("/:requestId/checkout", requireRoles("CUSTOMER"), async (request, response) => {
  const item = await CollectionRequest.findOne({ _id: request.params.requestId, customerId: request.user!.id, status: "AWAITING_PAYMENT" });
  if (!item) return response.status(404).json({ message: "Payment is not available for this request" });
  if (item.paymentStatus === "PAID") return response.status(409).json({ message: "This request is already paid" });
  await Payment.create({ requestId: item.id, customerId: request.user!.id, amount: item.finalFee, method: "STRIPE", status: "PENDING" });
  return response.status(501).json({ message: "Stripe checkout will be enabled when STRIPE_SECRET_KEY is configured" });
});
export default router;
