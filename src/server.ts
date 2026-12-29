import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";
const port = Number(process.env.PORT ?? 5000);

async function start() {
  if (process.env.MONGODB_URI) await mongoose.connect(process.env.MONGODB_URI);
  app.listen(port, () => console.log(`Smart Waste API listening on http://localhost:${port}`));
}

start().catch((error) => { console.error("Unable to start API", error); process.exit(1); });
