import { Router } from "express";
import express from "express";
import Stripe from "stripe";
import mongoose from "mongoose";
import { requireAuth, requireRoles } from "../middleware/auth.js";
import { CollectionRequest, Payment } from "../models/index.js";

const router = Router();
const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;

router.post("/demo-checkout", async (request, response) => {
  if (process.env.ENABLE_DEMO_CHECKOUT !== "true") return response.status(404).json({ message: "Demo checkout is disabled" });
  if (!stripe) return response.status(503).json({ message: "Stripe is not configured on the backend" });
  const amount = Number(request.body.amount ?? 1240);
  const requestNumber = String(request.body.requestNumber ?? "GW-2026-8B2D7C");
  if (!Number.isFinite(amount) || amount <= 0) return response.status(400).json({ message: "A valid payment amount is required" });
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{ price_data: { currency: "bdt", product_data: { name: `GreenLoop collection ${requestNumber}` }, unit_amount: Math.round(amount * 100) }, quantity: 1 }],
      metadata: { demo: "true", requestNumber },
      success_url: `${process.env.FRONTEND_URL}/dashboard/payments?payment=success`,
      cancel_url: `${process.env.FRONTEND_URL}/dashboard/payments?payment=cancelled`,
    });
    return response.json({ checkoutUrl: session.url, sessionId: session.id });
  } catch (error) {
    return response.status(502).json({ message: error instanceof Error ? error.message : "Unable to create Stripe checkout" });
  }
});

router.post("/webhook", express.raw({ type: "application/json" }), async (request, response) => {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) return response.status(503).json({ message: "Stripe webhook is not configured" });
  try {
    const event = stripe.webhooks.constructEvent(request.body, request.header("stripe-signature") ?? "", process.env.STRIPE_WEBHOOK_SECRET);
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const payment = await Payment.findOneAndUpdate({ gatewaySessionId: session.id, status: { $ne: "PAID" } }, { status: "PAID", transactionId: String(session.payment_intent ?? session.id), paidAt: new Date() }, { new: true });
      if (payment) await CollectionRequest.findByIdAndUpdate(payment.requestId, { paymentStatus: "PAID", status: "PAID" });
    }
    if (event.type === "checkout.session.expired") {
      const session = event.data.object as Stripe.Checkout.Session;
      await Payment.findOneAndUpdate({ gatewaySessionId: session.id, status: "PENDING" }, { status: "FAILED" });
    }
    return response.json({ received: true });
  } catch (error) { return response.status(400).json({ message: error instanceof Error ? error.message : "Invalid webhook" }); }
});

router.use(requireAuth);
router.get("/", requireRoles("CUSTOMER"), async (request, response) => response.json(await Payment.find({ customerId: request.user!.id }).populate("requestId", "requestNumber").sort({ createdAt: -1 })));
router.post("/:requestId/checkout", requireRoles("CUSTOMER"), async (request, response) => {
  if (!mongoose.isValidObjectId(request.params.requestId)) return response.status(400).json({ message: "Invalid collection request ID" });
  const item = await CollectionRequest.findOne({ _id: request.params.requestId, customerId: request.user!.id, status: { $in: ["REQUESTED", "APPROVED", "SCHEDULED", "AWAITING_PAYMENT"] } });
  if (!item) return response.status(404).json({ message: "Payment is not available for this request" });
  if (item.paymentStatus === "PAID") return response.status(409).json({ message: "This request is already paid" });
  const amount = item.finalFee ?? item.estimatedFee;
  const payment = await Payment.findOneAndUpdate({ requestId: item.id, customerId: request.user!.id, status: "PENDING" }, { amount, method: "STRIPE" }, { new: true, upsert: true, setDefaultsOnInsert: true });
  if (!stripe) return response.json({ mode: "development", paymentId: payment.id, message: "Stripe is not configured. Add STRIPE_SECRET_KEY to enable checkout." });
  const session = await stripe.checkout.sessions.create({ mode: "payment", line_items: [{ price_data: { currency: "bdt", product_data: { name: `GreenLoop collection ${item.requestNumber}` }, unit_amount: Math.round(amount * 100) }, quantity: 1 }], metadata: { paymentId: payment.id, requestId: item.id }, success_url: `${process.env.FRONTEND_URL}/dashboard/payments?payment=success`, cancel_url: `${process.env.FRONTEND_URL}/dashboard/payments?payment=cancelled` });
  payment.gatewaySessionId = session.id; await payment.save();
  return response.json({ checkoutUrl: session.url, sessionId: session.id });
});
export default router;
