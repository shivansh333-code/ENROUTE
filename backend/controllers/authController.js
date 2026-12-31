
import User from "../models/User.js";
import RegistrationOTP from "../models/RegistrationOTP.js";
import PasswordResetOTP from "../models/PasswordResetOTP.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import transporter from "../config/email.js";
import {
  generateOTP,
  startPhoneVerification,
  checkPhoneVerification,
  verifyReady,
  hashOTP,
  normalizePhoneNumber,
} from "../config/sms.js";

const OTP_TTL_MS = 5 * 60 * 1000;

// Generate authentication token
const sendToken = (user, res, statusCode = 200) => {
  const token = jwt.sign(
    { id: user._id },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite:
      process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return res.status(statusCode).json({
    success: true,
    message: "Authentication successful",
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone || "",
      profileImage: user.profileImage,
    },
  });
};

// Registration requires proof of both destinations, even for older clients.
const registrationHash = (email, phone, emailCode, verificationSid) =>
  crypto.createHmac("sha256", process.env.JWT_SECRET)
    .update(JSON.stringify(["registration-v3", email, phone, emailCode, verificationSid]))
    .digest("hex");

// Per-process limits for this single-instance service. Expire unused entries.
const sends = new Map();
function reserveSend(email, phone, ip) {
  const now = Date.now();
  for (const [key, value] of sends) if (value.until <= now) sends.delete(key);
  const buckets = [["email:" + email, 1, 60000], ["phone:" + phone, 1, 60000],
    ["ip:" + ip, 12, 600000], ["global", 60, 3600000]];
  if (buckets.some(([key, max]) => (sends.get(key)?.count || 0) >= max)) return false;
  for (const [key, , windowMs] of buckets) {
    const slot = sends.get(key) || { count: 0, until: now + windowMs };
    slot.count++;
    sends.set(key, slot);
  }
  return true;
}

export const registerUser = async (req, res) => {
  const fail = (status, message) => res.status(status).json({ success: false, message });
  const { name, email, password, phone } = req.body || {};
  if (![name, email, password, phone].every(v => typeof v === "string" && v.trim()))
    return fail(400, "Enter your name, email, phone and password.");
  const address = email.trim().toLowerCase();
  if (address.length > 254 || !/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(address))
    return fail(400, "Enter a valid email address.");
  if (password.length < 8 || Buffer.byteLength(password) > 72)
    return fail(400, "Use at least 8 characters and at most 72 bytes for the password.");
  let number;
  try { number = normalizePhoneNumber(phone); }
  catch { return fail(400, "Enter a valid mobile number with country code."); }
  if (!verifyReady())
    return fail(503, "Phone verification is temporarily unavailable. New registration is paused. Existing users can log in.");
  if (!reserveSend(address, number, req.ip))
    return fail(429, "Too many requests. Please wait before requesting new codes.");
  try {
    const identity = { $or: [{ email: address }, { phone: number }] };
    if (await User.exists(identity)) return fail(409, "Email or phone already registered. Please log in.");
    const emailCode = generateOTP();
    const passwordHash = await bcrypt.hash(password, 12);
    const verificationSid = await startPhoneVerification(number);
    await RegistrationOTP.deleteMany(identity);
    await transporter.sendMail({ to: address, code: emailCode });
    await RegistrationOTP.create({ name: name.trim(), email: address, phone: number,
      password: passwordHash, otpHash: verificationSid + ":" + registrationHash(address, number, emailCode, verificationSid),
      expiresAt: new Date(Date.now() + OTP_TTL_MS) });
    return res.json({ success: true, message: "Check your email and SMS for both codes." });
  } catch (error) {
    console.error("Registration delivery failed", error.name, error.code || "");
    if ([21608, 572005].includes(error.code)) return fail(400, "Use a phone verified on this Twilio trial account.");
    if ([60203, 60212, 20429].includes(error.code)) return fail(429, "SMS limit reached. Please try again later.");
    if (error.name === "TimeoutError") return fail(504, "Verification timed out. Please retry in a minute.");
    if (Number.isInteger(error.code)) return fail(502, "SMS could not be sent. Trial accounts can only reach verified numbers.");
    return fail(502, "Registration could not finish. Discard any codes and retry in a minute.");
  }
};

export const verifyRegistrationOTP = async (req, res) => {
  const { email, otp, smsOtp } = req.body || {};
  const fail = (status, message) => res.status(status).json({ success: false, message });
  if (typeof email !== "string" || ![otp, smsOtp].every(v => typeof v === "string" && /^\d{6}$/.test(v)))
    return fail(400, "Enter both 6-digit codes from email and SMS.");
  try {
    const pending = await RegistrationOTP.findOneAndUpdate({
      email: email.trim().toLowerCase(), attempts: { $lt: 5 }, expiresAt: { $gt: new Date() }
    }, { $inc: { attempts: 1 } }, { new: true });
    if (!pending) return fail(400, "Codes expired or attempts exhausted. Start registration again.");
    const [sid, digest] = pending.otpHash.split(":");
    if (!/^VE[0-9a-f]{32}$/i.test(sid) || !/^[0-9a-f]{64}$/.test(digest || ""))
      return fail(400, "Please request fresh verification codes.");
    const actual = registrationHash(pending.email, pending.phone, otp, sid);
    if (!crypto.timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(digest, "hex")) ||
        !(await checkPhoneVerification(pending.phone, sid, smsOtp)))
      return fail(400, "Invalid email or SMS code. Check both codes.");
    const claimed = await RegistrationOTP.findOneAndDelete({ _id: pending._id, expiresAt: { $gt: new Date() } });
    if (!claimed) return fail(400, "Codes expired or already used.");
    if (await User.exists({ $or: [{ email: claimed.email }, { phone: claimed.phone }] }))
      return fail(409, "Email or phone already registered. Please log in.");
    const user = await User.create({ name: claimed.name, email: claimed.email,
      phone: claimed.phone, password: claimed.password, isVerified: true });
    return sendToken(user, res, 201);
  } catch (error) {
    if (error.code === 11000) return fail(409, "Account already registered.");
    return fail(500, "Unable to complete registration. Please try again.");
  }
};

// ==========================================
// LOGIN
// ==========================================

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide email and password.",
      });
    }

    const user = await User.findOne({
      email: String(email).trim().toLowerCase(),
    }).select("+password");

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    return sendToken(user, res);
  } catch (error) {
    console.error("Login Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Login failed.",
    });
  }
};

// ==========================================
// FORGOT PASSWORD - SEND OTP TO EMAIL
// ==========================================

export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Please enter your registered email address.",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
    });

    // Generic response to avoid revealing account existence.
    if (!user) {
      return res.status(200).json({
        success: true,
        message:
          "If an account exists with this email, a reset OTP will be sent.",
      });
    }

    const otp = generateOTP();

    await PasswordResetOTP.deleteOne({
      user: user._id,
    });

    await PasswordResetOTP.create({
      user: user._id,
      phone: user.phone,
      otpHash: hashOTP(otp),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    try {
      await transporter.sendMail({ to: user.email, code: otp });
    } catch (emailError) {
      await PasswordResetOTP.deleteOne({
        user: user._id,
      });

      console.error(
        "Password Reset Email Error:",
        emailError.message
      );

      return res.status(502).json({
        success: false,
        message: "Unable to send password reset OTP email.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Password reset OTP sent to ${user.email}.`,
    });
  } catch (error) {
    console.error("Forgot Password Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to process password reset request.",
    });
  }
};

// ==========================================
// RESET PASSWORD
// ==========================================

export const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (
      !email ||
      !/^\d{6}$/.test(String(otp || "")) ||
      !newPassword
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Email, 6-digit OTP and new password are required.",
      });
    }

    if (String(newPassword).length < 8) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 8 characters long.",
      });
    }

    const user = await User.findOne({
      email: String(email).trim().toLowerCase(),
    }).select("+password");

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired password reset request.",
      });
    }

    const pending = await PasswordResetOTP.findOne({
      user: user._id,
    });

    if (!pending) {
      return res.status(400).json({
        success: false,
        message:
          "Reset OTP not found or expired. Please request a new OTP.",
      });
    }

    if (pending.expiresAt.getTime() < Date.now()) {
      await pending.deleteOne();

      return res.status(400).json({
        success: false,
        message: "OTP expired. Please request a new one.",
      });
    }

    if (pending.attempts >= 5) {
      await pending.deleteOne();

      return res.status(429).json({
        success: false,
        message:
          "Too many incorrect attempts. Request a new OTP.",
      });
    }

    const submittedHash = hashOTP(otp);

    const correct = crypto.timingSafeEqual(
      Buffer.from(submittedHash, "hex"),
      Buffer.from(pending.otpHash, "hex")
    );

    if (!correct) {
      pending.attempts += 1;
      await pending.save();

      return res.status(400).json({
        success: false,
        message: "Invalid OTP.",
      });
    }

    user.password = await bcrypt.hash(newPassword, 12);

    await user.save();
    await pending.deleteOne();

    return res.status(200).json({
      success: true,
      message:
        "Password reset successfully. Please login with your new password.",
    });
  } catch (error) {
    console.error("Reset Password Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to reset password.",
    });
  }
};

// ==========================================
// LOGOUT
// ==========================================

export const logoutUser = async (req, res) => {
  res.cookie("token", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite:
      process.env.NODE_ENV === "production" ? "none" : "lax",
    expires: new Date(0),
  });

  return res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};

// ==========================================
// CURRENT USER
// ==========================================

export const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      phone: req.user.phone || "",
      profileImage: req.user.profileImage,
    },
  });
};
