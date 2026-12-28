import cors from "cors";
import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.js";
import categoryRoutes from "./routes/categories.js";
import requestRoutes from "./routes/requests.js";
import adminRoutes from "./routes/admin.js";
import aiRoutes from "./routes/ai.js";
import paymentRoutes from "./routes/payments.js";
import uploadRoutes from "./routes/uploads.js";
import notificationRoutes from "./routes/notifications.js";

const app = express();
const port = Number(process.env.PORT ?? 5000);

app.use(cors({ origin: process.env.FRONTEND_URL ?? "http://localhost:3000" }));
app.use("/api/payments/webhook", express.raw({ type: "application/json" }));
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/notifications", notificationRoutes);

app.get("/api/health", (_request, response) => {
  response.json({ service: "smart-waste-backend", status: "ok" });
});

app.get("/api/workflow/statuses", (_request, response) => {
  response.json({
    requestStatuses: ["REQUESTED", "APPROVED", "REJECTED", "SCHEDULED", "COLLECTED", "AWAITING_PAYMENT", "PAID", "COMPLETED", "CANCELLED"],
    paymentStatuses: ["UNPAID", "PENDING", "PAID", "FAILED"],
    processingStatuses: ["PENDING", "PROCESSED"],
  });
});

app.use((_request, response) => response.status(404).json({ message: "API route not found" }));

async function start() {
  if (process.env.MONGODB_URI) await mongoose.connect(process.env.MONGODB_URI);
  app.listen(port, () => console.log(`Smart Waste API listening on http://localhost:${port}`));
}

start().catch((error) => { console.error("Unable to start API", error); process.exit(1); });
