
import crypto from "crypto";

const normalizePhone = (phone) => {
  let value = String(phone || "").trim().replace(/[\s()-]/g, "");

  // Automatically add India's country code to a 10-digit number.
  if (/^\d{10}$/.test(value)) {
    value = `+91${value}`;
  }

  if (!/^\+[1-9]\d{7,14}$/.test(value)) {
    throw new Error("Enter a valid phone number with country code.");
  }

  return value;
};

export const sendSMS = async (to, message) => {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;

  if (!sid || !token || !from) {
    throw new Error("Twilio credentials are not configured.");
  }

  const phone = normalizePhone(to);
  const fromNumber = normalizePhone(from);

  const body = new URLSearchParams({
    To: phone,
    From: fromNumber,
    Body: message,
  });

  const credentials = Buffer.from(`${sid}:${token}`).toString("base64");

  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: `Basic ${credentials}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    }
  );

  const result = await response.json();

  if (!response.ok || !result.sid || ["failed", "undelivered", "canceled"].includes(result.status)) {
    // Never log phone numbers, OTPs or provider message bodies.
    console.error("Twilio delivery rejected", response.status, result.code || result.error_code);
    throw new Error("SMS delivery failed");
  }

  return result;
};

export const generateOTP = () =>
  crypto.randomInt(100000, 1000000).toString();

export const hashOTP = (otp) =>
  crypto.createHash("sha256").update(String(otp)).digest("hex");

export const normalizePhoneNumber = normalizePhone;
