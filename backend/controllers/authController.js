
import User from "../models/User.js";
import RegistrationOTP from "../models/RegistrationOTP.js";
import PasswordResetOTP from "../models/PasswordResetOTP.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import transporter from "../config/email.js";
import {
  generateOTP,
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

// ==========================================
// REGISTER - SEND OTP TO EMAIL
// ==========================================

export const registerUser = async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password || !phone) {
      return res.status(400).json({
        success: false,
        message:
          "Please provide name, email, password and phone number.",
      });
    }

    if (String(password).length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters long.",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedPhone = normalizePhoneNumber(phone);

    const existingUser = await User.findOne({
      $or: [
        { email: normalizedEmail },
        { phone: normalizedPhone },
      ],
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        code: "ALREADY_REGISTERED",
        message: "You are already registered. Please login.",
      });
    }

    const otp = generateOTP();
    const hashedPassword = await bcrypt.hash(password, 12);

    await RegistrationOTP.deleteOne({
      email: normalizedEmail,
    });

    await RegistrationOTP.create({
      name: String(name).trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
      password: hashedPassword,
      otpHash: hashOTP(otp),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    });

    try {
      await transporter.sendMail({
        from:
          process.env.EMAIL_FROM || process.env.EMAIL_USER,
        to: normalizedEmail,
        subject: "ENROUTE Registration OTP",
        text: `Your ENROUTE registration OTP is ${otp}. It expires in 5 minutes. Do not share this code.`,
        html: `
          <div style="font-family: Arial, sans-serif;">
            <h2>Welcome to ENROUTE!</h2>
            <p>Your registration OTP is:</p>
            <h1 style="letter-spacing: 5px;">${otp}</h1>
            <p>This OTP expires in 5 minutes.</p>
            <p>Do not share this code with anyone.</p>
          </div>
        `,
      });
    } catch (emailError) {
      await RegistrationOTP.deleteOne({
        email: normalizedEmail,
      });

      console.error(
        "Registration Email Error:",
        emailError.message
      );

      return res.status(502).json({
        success: false,
        message: "Unable to send registration OTP email.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Verification OTP sent to ${normalizedEmail}.`,
    });
  } catch (error) {
    console.error("Register Error:", error.message);

    return res.status(500).json({
      success: false,
      message: error.message || "Registration failed.",
    });
  }
};

// ==========================================
// VERIFY REGISTRATION OTP
// ==========================================

export const verifyRegistrationOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !/^\d{6}$/.test(String(otp || ""))) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email and 6-digit OTP.",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    const pending = await RegistrationOTP.findOne({
      email: normalizedEmail,
    });

    if (!pending) {
      return res.status(400).json({
        success: false,
        message:
          "Registration request not found or expired. Please register again.",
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
        message:
          "Too many incorrect attempts. Please register again.",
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

    const existingUser = await User.findOne({
      $or: [
        { email: pending.email },
        { phone: pending.phone },
      ],
    });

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
      phone: pending.phone,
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
      await transporter.sendMail({
        from:
          process.env.EMAIL_FROM || process.env.EMAIL_USER,
        to: user.email,
        subject: "ENROUTE Password Reset OTP",
        text: `Your ENROUTE password reset OTP is ${otp}. It expires in 5 minutes. Do not share this code.`,
        html: `
          <div style="font-family: Arial, sans-serif;">
            <h2>ENROUTE Password Reset</h2>
            <p>Your password reset OTP is:</p>
            <h1 style="letter-spacing: 5px;">${otp}</h1>
            <p>This OTP expires in 5 minutes.</p>
            <p>Do not share this code with anyone.</p>
          </div>
        `,
      });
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
