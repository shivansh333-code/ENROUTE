
import crypto from "crypto";
import TripRequest from "../models/TripRequest.js";
import TripOTP from "../models/TripOTP.js";
import transporter from "../config/email.js";
import {
  sendSMS,
  generateOTP,
  hashOTP,
  normalizePhoneNumber,
} from "../config/sms.js";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL;

const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

const validateTripData = (data) => {
  const required = [
    "selectedRoute",
    "duration",
    "travelParty",
    "season",
    "pace",
    "priority",
    "stayPref",
    "contactPhone",
  ];

  return required.every((key) => String(data[key] ?? "").trim());
};

// STEP 1: SEND TRIP OTP TO PHONE
export const requestTripOTP = async (req, res) => {
  try {
    const rawTripData = req.body;

    if (!validateTripData(rawTripData)) {
      return res.status(400).json({
        success: false,
        message: "Please complete all required trip details.",
      });
    }

    const phone = normalizePhoneNumber(rawTripData.contactPhone);
    const otp = generateOTP();

    await TripOTP.deleteMany({ user: req.user._id });

    await TripOTP.create({
      user: req.user._id,
      phone,
      otpHash: hashOTP(otp),
      tripData: {
        ...rawTripData,
        contactPhone: phone,
      },
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    });

    try {
      await sendSMS(
        phone,
        `Your ENROUTE trip verification OTP is ${otp}. It expires in 5 minutes. Do not share this code.`
      );
    } catch (smsError) {
      await TripOTP.deleteMany({ user: req.user._id });

      console.error("Trip OTP SMS error:", smsError.message);

      return res.status(502).json({
        success: false,
        message: smsError.message || "Unable to send trip OTP.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Trip verification OTP sent to ${phone}.`,
    });
  } catch (error) {
    console.error("Request Trip OTP Error:", error.message);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to send trip verification OTP.",
    });
  }
};

// STEP 2: VERIFY OTP AND CREATE TRIP
export const verifyTripOTPAndCreateRequest = async (req, res) => {
  try {
    const { otp } = req.body;

    if (!/^\d{6}$/.test(String(otp || ""))) {
      return res.status(400).json({
        success: false,
        message: "Enter the 6-digit OTP.",
      });
    }

    const pending = await TripOTP.findOne({
      user: req.user._id,
    }).sort({ createdAt: -1 });

    if (!pending) {
      return res.status(400).json({
        success: false,
        message: "Trip verification request not found. Please request a new OTP.",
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
        message: "Too many incorrect attempts. Please request a new OTP.",
      });
    }

    const submittedHash = hashOTP(otp);

    const valid = crypto.timingSafeEqual(
      Buffer.from(submittedHash, "hex"),
      Buffer.from(pending.otpHash, "hex")
    );

    if (!valid) {
      pending.attempts += 1;
      await pending.save();

      return res.status(400).json({
        success: false,
        message: "Incorrect OTP. Please try again.",
      });
    }

    const d = pending.tripData;

    const trip = await TripRequest.create({
      user: req.user._id,
      selectedRoute: d.selectedRoute,
      duration: d.duration,
      travelParty: d.travelParty,
      season: d.season,
      pace: d.pace,
      priority: d.priority,
      stayPref: d.stayPref,
      notes: d.notes || "",
      contactName: req.user.name,
      contactEmail: req.user.email,
      contactPhone: d.contactPhone,
    });

    await pending.deleteOne();

    const requestId = trip._id.toString();

    const detailRows = [
      ["Request ID", requestId],
      ["Name", req.user.name],
      ["Email", req.user.email],
      ["Phone / WhatsApp", d.contactPhone],
      ["Route", d.selectedRoute],
      ["Duration", d.duration],
      ["Travellers", d.travelParty],
      ["Season", d.season],
      ["Travel pace", d.pace],
      ["Priority", d.priority],
      ["Stay preference", d.stayPref],
      ["Notes", d.notes || "None"],
    ]
      .map(
        ([label, value]) =>
          `<p><b>${label}:</b> ${escapeHtml(value)}</p>`
      )
      .join("");

    let adminEmailSent = false;
    let customerEmailSent = false;

    if (ADMIN_EMAIL) {
      try {
        await transporter.sendMail({
          from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
          to: ADMIN_EMAIL,
          subject: `New ENROUTE Trip Request - ${req.user.name}`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:650px;margin:auto">
              <h2>New verified ENROUTE trip request</h2>
              <p>A traveller verified their phone OTP and submitted a trip request.</p>
              ${detailRows}
            </div>
          `,
        });

        adminEmailSent = true;
      } catch (mailError) {
        console.error("Admin Trip Email Error:", mailError.message);
      }
    } else {
      console.error("ADMIN_EMAIL is not configured.");
    }

    try {
      await transporter.sendMail({
        from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
        to: req.user.email,
        subject: "Your ENROUTE Trip Request Has Been Received",
        html: `
          <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto">
            <h2>Hello ${escapeHtml(req.user.name)},</h2>
            <p>Your phone OTP has been verified and your ENROUTE trip request is received.</p>
            ${detailRows}
            <p>Our team will contact you to discuss availability, itinerary and pricing.</p>
            <p>This is an enquiry, not a final travel booking.</p>
            <p>Team ENROUTE</p>
          </div>
        `,
      });

      customerEmailSent = true;
    } catch (mailError) {
      console.error("Customer Trip Email Error:", mailError.message);
    }

    return res.status(201).json({
      success: true,
      message: "Phone OTP verified. Your trip request has been submitted.",
      requestId,
      adminEmailSent,
      customerEmailSent,
    });
  } catch (error) {
    console.error("Verify Trip OTP Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to verify OTP and submit trip request.",
    });
  }
};

