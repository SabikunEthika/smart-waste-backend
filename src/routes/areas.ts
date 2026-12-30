import { Router } from "express";
import { Area } from "../models/index.js";

const router = Router();
const defaultAreas = [
  { name: "Dhanmondi", city: "Dhaka", description: "Residential pickup coverage around Dhanmondi.", isActive: true },
  { name: "Banani", city: "Dhaka", description: "Residential and commercial pickup coverage around Banani.", isActive: true },
  { name: "Gulshan", city: "Dhaka", description: "Residential and commercial pickup coverage around Gulshan.", isActive: true },
  { name: "Mirpur", city: "Dhaka", description: "Pickup coverage across Mirpur neighborhoods.", isActive: true },
];

router.get("/", async (_request, response) => {
  let areas = await Area.find({ isActive: true }).sort({ name: 1 });
  if (areas.length === 0) {
    await Area.insertMany(defaultAreas);
    areas = await Area.find({ isActive: true }).sort({ name: 1 });
  }
  return response.json(areas);
});
export default router;
