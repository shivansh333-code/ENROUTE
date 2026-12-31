import User from "../models/User.js";
import RegistrationOTP from "../models/RegistrationOTP.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import transporter from "../config/email.js";

const OTP_TTL_MS = 5 * 60 * 1000;

const hashOTP = (otp) =>
  crypto.createHash("sha256").update(String(otp)).digest("hex");

const sendToken = (user, res, statusCode = 200) => {
  const token = jwt.sign(
    { id: user._id },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return res.status(statusCode).json({
    success: true,
    message: "Authentication successful",
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      profileImage: user.profileImage,
    },
  });
};

// REGISTER: send OTP to email
export const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide name, email and password.",
      });
    }

    if (String(password).length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters long.",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        code: "ALREADY_REGISTERED",
        message: "You are already registered. Please login.",
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const hashedPassword = await bcrypt.hash(password, 12);

    await RegistrationOTP.deleteOne({ email: normalizedEmail });

    await RegistrationOTP.create({
      name: String(name).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      otpHash: hashOTP(otp),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    try {
      await transporter.sendMail({
        from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
        to: normalizedEmail,
        subject: "ENROUTE Email Verification",
        text: `Your ENROUTE OTP is ${otp}. It expires in 5 minutes. Do not share this OTP.`,
        html: `
          <div style="font-family:Arial;padding:24px">
            <h2>Welcome to ENROUTE, ${String(name).replace(/[<>]/g, "")}</h2>
            <p>Your verification code is:</p>
            <h1 style="letter-spacing:8px">${otp}</h1>
            <p>This OTP expires in 5 minutes. Do not share it.</p>
          </div>
        `,
      });
    } catch (emailError) {
      await RegistrationOTP.deleteOne({ email: normalizedEmail });
      console.error("Registration email error:", emailError.message);

      return res.status(502).json({
        success: false,
        message: "Unable to send OTP. Please try again.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `OTP sent to ${normalizedEmail}`,
    });
  } catch (error) {
    console.error("Register Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Registration failed.",
    });
  }
};

// VERIFY REGISTRATION OTP
export const verifyRegistrationOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp || !/^\d{6}$/.test(String(otp))) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid 6-digit OTP and email.",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const pending = await RegistrationOTP.findOne({
      email: normalizedEmail,
    });

    if (!pending) {
      return res.status(400).json({
        success: false,
        message: "Registration request not found or expired. Please register again.",
      });
    }

    if (pending.expiresAt.getTime() < Date.now()) {
      await pending.deleteOne();

      return res.status(400).json({
        success: false,
        message: "OTP expired. Please register again.",
      });
    }

    if (pending.attempts >= 5) {
      await pending.deleteOne();

      return res.status(429).json({
        success: false,
        message: "Too many incorrect attempts. Please register again.",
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

    const existingUser = await User.findOne({ email: normalizedEmail });

    if (existingUser) {
      await pending.deleteOne();

      return res.status(409).json({
        success: false,
        code: "ALREADY_REGISTERED",
        message: "You are already registered. Please login.",
      });
    }

    const user = await User.create({
      name: pending.name,
      email: pending.email,
      password: pending.password,
      isVerified: true,
    });

    await pending.deleteOne();

    return sendToken(user, res, 201);
  } catch (error) {
    console.error("OTP Verification Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "OTP verification failed.",
    });
  }
};

// LOGIN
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

// LOGOUT
export const logoutUser = async (req, res) => {
  res.cookie("token", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    expires: new Date(0),
  });

  return res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};

// CURRENT USER
export const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      profileImage: req.user.profileImage,
    },
  });
};