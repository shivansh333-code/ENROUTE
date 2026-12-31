
import mongoose from "mongoose";

const passwordResetOTPSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    phone: {
      type: String,
      required: true,
    },
    otpHash: {
      type: String,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    expiresAt: {
      type: Date,
      required: true,
      expires: 0,
    },
  },
  { timestamps: true }
);

passwordResetOTPSchema.index({ user: 1 }, { unique: true });

export default mongoose.model(
  "PasswordResetOTP",
  passwordResetOTPSchema
);
