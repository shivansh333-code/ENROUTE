
import { verifyReady } from "../config/sms.js";
import express from "express";
import mailer from "../config/email.js";

import {
  registerUser,
  verifyRegistrationOTP,
  loginUser,
  logoutUser,
  getMe,
  forgotPassword,
  resetPassword,
} from "../controllers/authController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// A ticket can be claimed once, only during the outbound Gmail request.
router.post("/claim-delivery", (req, res) => {
  res.set("Cache-Control", "no-store");
  const delivery = mailer.claimDelivery?.(req.body?.ticket);
  if (!delivery) return res.sendStatus(404);
  return res.json(delivery);
});

router.get("/registration-status", (_req, res) => {
  const email = Boolean(process.env.JWT_SECRET?.trim());
  const sms = verifyReady();
  res.set("Cache-Control", "no-store").json({ available: email || sms, email, sms });
});

router.post("/register", registerUser);
router.post("/verify-otp", verifyRegistrationOTP);

router.post("/login", loginUser);
router.post("/logout", logoutUser);
router.get("/me", protect, getMe);

// Password reset routes
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

export default router;
