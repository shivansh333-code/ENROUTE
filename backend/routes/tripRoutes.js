
import express from "express";

import { createTripRequest } from "../controllers/tripController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Only authenticated users can submit trip requests.
router.post("/", protect, createTripRequest);

export default router;
