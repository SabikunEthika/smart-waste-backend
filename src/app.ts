import cors from "cors";
import "dotenv/config";
import express from "express";
import authRoutes from "./routes/auth.js";
import categoryRoutes from "./routes/categories.js";
import requestRoutes from "./routes/requests.js";
import adminRoutes from "./routes/admin.js";
import aiRoutes from "./routes/ai.js";
import paymentRoutes from "./routes/payments.js";
import uploadRoutes from "./routes/uploads.js";
import notificationRoutes from "./routes/notifications.js";
import areaRoutes from "./routes/areas.js";

const app = express();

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
app.use("/api/areas", areaRoutes);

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

app.use((error: unknown, _request: express.Request, response: express.Response, next: express.NextFunction) => {
  if (response.headersSent) return next(error);
  if (error instanceof SyntaxError) return response.status(400).json({ message: "Request body must be valid JSON" });
  console.error("Unhandled API error", error);
  return response.status(500).json({ message: "Internal server error" });
});

app.use((_request, response) => response.status(404).json({ message: "API route not found" }));

export default app;
