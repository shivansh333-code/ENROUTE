
import User from "../models/User.js";
import RegistrationOTP from "../models/RegistrationOTP.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import transporter from "../config/email.js";

// Generate JWT and send cookie
const sendToken = (user, res, statusCode = 200) => {
  const token = jwt.sign(
    { id: user._id },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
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

// REGISTER USER - SEND OTP
export const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide name, email and password",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters long",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "User already exists with this email",
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();

    const otpHash = crypto
      .createHash("sha256")
      .update(otp)
      .digest("hex");

    const hashedPassword = await bcrypt.hash(password, 12);

    await RegistrationOTP.deleteOne({
      email: normalizedEmail,
    });

    await RegistrationOTP.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      otpHash,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    });

    try {
      await transporter.sendMail({
        from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
        to: normalizedEmail,
        subject: "ENROUTE Email Verification",
        text: `Your ENROUTE OTP is ${otp}. It expires in 5 minutes. Do not share this OTP.`,
        html: `
          <div style="font-family: Arial; padding: 20px;">
            <h2>Welcome to ENROUTE!</h2>
            <p>Your email verification code is:</p>
            <h1 style="letter-spacing: 8px;">${otp}</h1>
            <p>This OTP expires in 5 minutes.</p>
            <p>Please do not share this code with anyone.</p>
          </div>
        `,
      });
    } catch (mailError) {
      await RegistrationOTP.deleteOne({
        email: normalizedEmail,
      });

      console.error("Email Error:", mailError.message);

      return res.status(500).json({
        success: false,
        message: "Unable to send OTP email",
      });
    }

    return res.status(200).json({
      success: true,
      message: "OTP sent successfully to your email",
    });

  } catch (error) {
    console.error("Register Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Registration failed",
    });
  }
};

// VERIFY OTP AND CREATE USER
export const verifyRegistrationOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp || !/^\d{6}$/.test(String(otp))) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid 6-digit OTP and email",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const pendingRegistration = await RegistrationOTP.findOne({
      email: normalizedEmail,
    });

    if (!pendingRegistration) {
      return res.status(400).json({
        success: false,
        message: "Registration request not found or expired",
      });
    }

    if (pendingRegistration.expiresAt.getTime() < Date.now()) {
      await RegistrationOTP.deleteOne({
        _id: pendingRegistration._id,
      });

      return res.status(400).json({
        success: false,
        message: "OTP expired. Please register again.",
      });
    }

    if (pendingRegistration.attempts >= 5) {
      await RegistrationOTP.deleteOne({
        _id: pendingRegistration._id,
      });

      return res.status(429).json({
        success: false,
        message: "Too many incorrect attempts. Please register again.",
      });
    }

    const submittedHash = crypto
      .createHash("sha256")
      .update(String(otp))
      .digest("hex");

    const isCorrect = crypto.timingSafeEqual(
      Buffer.from(submittedHash, "hex"),
      Buffer.from(pendingRegistration.otpHash, "hex")
    );

    if (!isCorrect) {
      pendingRegistration.attempts += 1;
      await pendingRegistration.save();

      return res.status(400).json({
        success: false,
        message: "Invalid OTP",
      });
    }

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      await RegistrationOTP.deleteOne({
        _id: pendingRegistration._id,
      });

      return res.status(409).json({
        success: false,
        message: "User already exists with this email",
      });
    }

    const user = await User.create({
      name: pendingRegistration.name,
      email: pendingRegistration.email,
      password: pendingRegistration.password,
      isVerified: true,
    });

    await RegistrationOTP.deleteOne({
      _id: pendingRegistration._id,
    });

    return sendToken(user, res, 201);

  } catch (error) {
    console.error("OTP Verification Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "OTP verification failed",
    });
  }
};

// LOGIN USER
export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide email and password",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    return sendToken(user, res);

  } catch (error) {
    console.error("Login Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
};

// LOGOUT USER
export const logoutUser = async (req, res) => {
  try {
    res.cookie("token", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: new Date(0),
    });

    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });

  } catch (error) {
    console.error("Logout Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Logout failed",
    });
  }
};

// GET CURRENT USER
export const getMe = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        profileImage: req.user.profileImage,
      },
    });

  } catch (error) {
    console.error("Get Me Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch user",
    });
  }
};
