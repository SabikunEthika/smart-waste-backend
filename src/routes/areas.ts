import { Router } from "express";
import { Area } from "../models/index.js";

const router = Router();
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

router.get("/", async (_request, response) => {
  await Area.bulkWrite(defaultAreas.map((area) => ({ updateOne: { filter: { name: area.name, city: area.city }, update: { $setOnInsert: area }, upsert: true } })));
  const areas = await Area.find({ isActive: true }).sort({ name: 1 });
  return response.json(areas);
});
export default router;
