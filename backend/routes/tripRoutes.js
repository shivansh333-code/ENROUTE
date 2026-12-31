import express from "express";
import {
  requestTripOTP,
  verifyTripOTPAndCreateRequest,
} from "../controllers/tripController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/request-otp", protect, requestTripOTP);
router.post("/verify-otp", protect, verifyTripOTPAndCreateRequest);

export default router;