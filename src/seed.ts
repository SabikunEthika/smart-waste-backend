import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { User } from "./models/index.js";

const demoAccounts = [
  { name: "GreenLoop Admin", email: "admin@greenloop.eco", phone: "+880 1700 000000", role: "ADMIN", password: process.env.ADMIN_DEMO_PASSWORD ?? "GreenLoopAdmin#2026" },
  { name: "Rafiq Hasan", email: "operator@greenloop.eco", phone: "+880 1700 111222", role: "OPERATOR", password: process.env.OPERATOR_DEMO_PASSWORD ?? "GreenLoopOperator#2026" },
  { name: "Sabikun Alam", email: "customer@greenloop.eco", phone: "+880 1700 000000", role: "CUSTOMER", password: process.env.CUSTOMER_DEMO_PASSWORD ?? "GreenLoopCustomer#2026" },
];

async function seed() {
  if (process.env.DEMO_SEED !== "true") throw new Error("Set DEMO_SEED=true in .env before running the demo seed.");
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
  await mongoose.connect(process.env.MONGODB_URI);
  for (const account of demoAccounts) {
    const { password, ...profile } = account;
    await User.findOneAndUpdate(
      { email: account.email },
      { ...profile, passwordHash: await bcrypt.hash(password, 12), isActive: true },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    console.log(`Seeded ${account.role}: ${account.email}`);
  }
  await mongoose.disconnect();
}

seed().catch(async (error) => { console.error(error); await mongoose.disconnect(); process.exit(1); });
