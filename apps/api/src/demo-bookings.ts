import { Router } from "express";
import { z } from "zod";
import { db } from "./db.js";

export const demoBookings = Router();

const booking = z.object({
  name: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  institution: z.string().trim().min(2).max(200),
  profile: z.enum(["Student", "Working in IT", "Working in non-IT", "Fresher", "Other"]),
  domain: z.string().trim().min(2).max(150),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s => {
    const d = new Date(s + "T00:00:00Z");
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "Choose a valid date."),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  confirmed: z.literal(true)
});

demoBookings.post("/student/demo-bookings", async (req, res) => {
  const { confirmed: _confirmed, ...data } = booking.parse(req.body);
  const row = await db.demoBooking.create({ data });
  res.status(201).json({ id: row.id });
});

demoBookings.get("/demo-bookings", async (_req, res) => {
  res.json(await db.demoBooking.findMany({ orderBy: { createdAt: "desc" } }));
});
