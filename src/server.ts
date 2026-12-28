import cors from "cors";
import "dotenv/config";
import express from "express";

const app = express();
const port = Number(process.env.PORT ?? 5000);

app.use(cors({ origin: process.env.FRONTEND_URL ?? "http://localhost:3000" }));
app.use(express.json());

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

app.listen(port, () => {
  console.log(`Smart Waste API listening on http://localhost:${port}`);
});
