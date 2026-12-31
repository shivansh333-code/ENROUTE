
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
      email: emailFor(user),
      phone: user.phone || "",
      profileImage: user.profileImage,
    },
  });
};

// The existing unique email index is also the login key for SMS-only
// accounts. Its reserved tel: namespace can never be a valid email address.
function contact(body = {}) {
  const channel = body.channel ?? "email";
  if (channel === "sms" && typeof body.phone === "string") {
    try {
      const phone = normalizePhoneNumber(body.phone);
      return { channel, phone, key: "tel:" + phone };
    } catch { return null; }
  }
  if (channel !== "email" || typeof body.email !== "string") return null;
  const key = body.email.trim().toLowerCase();
  if (key.startsWith("tel:") || key.length > 254 || !/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(key)) return null;
  return { channel, key, phone: "" };
}

const emailFor = user => user.email.startsWith("tel:") ? "" : user.email;
const unavailable = target => !process.env.JWT_SECRET || (target.phone && !verifyReady());
const fail = (res, status, message) => res.status(status).json({ success: false, message });
const wrong = res => fail(res, 400, "Invalid or expired code. Check the latest code or request another.");
const validPassword = value => typeof value === "string" && value.length >= 8 && Buffer.byteLength(value) <= 72;
const passwordHint = "Use at least 8 characters and at most 72 bytes for the password.";
const nextSend = new Map();
function allowSend(target) {
  const now = Date.now();
  for (const [key, bucket] of nextSend) if (bucket.end <= now) nextSend.delete(key);
  const limits = [[target.key, 1, 60000], [target.channel, 60, 3600000]];
  if (limits.some(([k, n]) => nextSend.get(k)?.count >= n)) return false;
  for (const [k, , ms] of limits) {
    const bucket = nextSend.get(k) || { count: 0, end: now + ms };
    bucket.count++;
    nextSend.set(k, bucket);
  }
  return true;
}

const digest = (purpose, target, otp) => crypto.createHmac("sha256", process.env.JWT_SECRET)
  .update(JSON.stringify([purpose, target.key, otp])).digest("hex");

async function deliver(target, purpose) {
  if (target.phone) return "sms:" + await startPhoneVerification(target.phone);
  const code = generateOTP();
  await transporter.sendMail({ to: target.key, code });
  return "email:" + digest(purpose, target, code);
}

async function consume(Model, filter, target, purpose, otp) {
  if (typeof otp !== "string" || !/^\d{6}$/.test(otp)) return null;
  const pending = await Model.findOneAndUpdate({ ...filter, attempts: { $lt: 5 },
    expiresAt: { $gt: new Date() } }, { $inc: { attempts: 1 } }, { new: true });
  if (!pending || (pending.phone || "") !== target.phone) return null;
  const [channel, proof] = pending.otpHash.split(":");
  if (channel !== target.channel) return null;
  if (target.phone) {
    if (!/^VE[0-9a-f]{32}$/i.test(proof) || !await checkPhoneVerification(target.phone, proof, otp)) return null;
  } else if (!/^[0-9a-f]{64}$/.test(proof) || !crypto.timingSafeEqual(
    Buffer.from(proof, "hex"), Buffer.from(digest(purpose, target, otp), "hex"))) return null;
  return Model.findOneAndDelete({ _id: pending._id, otpHash: pending.otpHash, expiresAt: { $gt: new Date() } });
}

function deliveryError(res, error, target) {
  console.error("Verification failed", target.channel, error.name, error.code || "");
  if (target.phone) return fail(res, 502, "SMS unavailable. Use a verified trial number or choose Email.");
  return fail(res, 502, "Email could not be sent. Try again in a minute.");
}

const identity = t => t.phone ? { $or: [{ email: t.key }, { phone: t.phone }] } : { email: t.key };
export const registerUser = async (req, res) => {
  const target = contact(req.body);
  const { name, password } = req.body || {};
  if (!target || typeof name !== "string" || !name.trim()) return fail(res, 400, "Enter your name and a valid email or mobile number.");
  if (!validPassword(password)) return fail(res, 400, passwordHint);
  if (unavailable(target)) return fail(res, 503, "Selected method unavailable. Choose another method.");
  if (!allowSend(target)) return fail(res, 429, "Please wait before requesting another code.");
  try {
    if (await User.exists(identity(target))) return fail(res, 409, "Already registered. Log in with your original sign-in method.");
    const passwordHash = await bcrypt.hash(password, 12);
    const otpHash = await deliver(target, "signup");
    await RegistrationOTP.deleteMany({ email: target.key });
    await RegistrationOTP.create({ name: name.trim(), email: target.key, phone: target.phone,
      password: passwordHash, otpHash, expiresAt: new Date(Date.now() + OTP_TTL_MS) });
    return res.json({ success: true, channel: target.channel });
  } catch (error) { return deliveryError(res, error, target); }
};

export const verifyRegistrationOTP = async (req, res) => {
  const target = contact(req.body);
  if (!target) return wrong(res);
  try {
    const pending = await consume(RegistrationOTP, { email: target.key }, target, "signup", req.body.otp);
    if (!pending) return wrong(res);
    if (await User.exists(identity(target))) return fail(res, 409, "Already registered. Please log in.");
    const user = await User.create({ name: pending.name, email: target.key, phone: target.phone,
      password: pending.password, isVerified: true });
    return sendToken(user, res, 201);
  } catch (error) {
    if (error.code === 11000) return fail(res, 409, "Already registered. Please log in.");
    return fail(res, 500, "Verification failed. Please try again.");
  }
};

export const loginUser = async (req, res) => {
  const target = contact(req.body);
  const password = req.body?.password;
  if (!target || typeof password !== "string" || !password) return fail(res, 400, "Check your login details.");
  try {
    const user = await User.findOne({ email: target.key }).select("+password");
    if (!user || !await bcrypt.compare(password, user.password)) return fail(res, 401, "Incorrect login details or sign-in method.");
    return sendToken(user, res);
  } catch { return fail(res, 500, "Unable to log in."); }
};

export const forgotPassword = async (req, res) => {
  const target = contact(req.body);
  if (!target) return fail(res, 400, "Enter the email or phone used to sign up.");
  if (unavailable(target)) return fail(res, 503, "Verification unavailable. Please try again later.");
  if (!allowSend(target)) return fail(res, 429, "Please wait before requesting another code.");
  try {
    const user = await User.findOne({ email: target.key });
    if (user) {
      const otpHash = await deliver(target, "reset");
      await PasswordResetOTP.findOneAndUpdate({ user: user._id }, { $set: {
        phone: target.phone, otpHash, attempts: 0, expiresAt: new Date(Date.now() + OTP_TTL_MS)
      } }, { upsert: true, runValidators: true });
    }
    return res.json({ success: true, message: "If the account exists, a reset code will be sent." });
  } catch (error) { return deliveryError(res, error, target); }
};

export const resetPassword = async (req, res) => {
  const target = contact(req.body);
  if (!target) return wrong(res);
  if (!validPassword(req.body.newPassword)) return fail(res, 400, passwordHint);
  try {
    const user = await User.findOne({ email: target.key }).select("+password");
    if (!user || !await consume(PasswordResetOTP, { user: user._id }, target, "reset", req.body.otp)) return wrong(res);
    user.password = await bcrypt.hash(req.body.newPassword, 12);
    await user.save();
    return res.json({ success: true, message: "Password updated. Please log in." });
  } catch { return fail(res, 500, "Unable to reset password. Please try again."); }
};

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
      email: emailFor(req.user),
      phone: req.user.phone || "",
      profileImage: req.user.profileImage,
    },
  });
};
