import { randomBytes } from "node:crypto";

// Public deployment address, never a credential. MailApp only accepts a
// short-lived ticket, then retrieves the fixed OTP payload from this service.
const endpoint = process.env.GMAIL_SCRIPT_URL || "https://script.google.com/macros/s/AKfycbylJqwvx9lEBxXVugIe0HntOAJEhRKWHSvleeOXH1mqAPnyWl5s5FMvjwgFhH8Khk_RnQ/exec";
const pending = new Map();

function claimDelivery(ticket) {
  if (typeof ticket !== "string" || ticket.length !== 64) return null;
  const item = pending.get(ticket);
  pending.delete(ticket);
  if (!item || item.expires <= Date.now()) return null;
  return { email: item.email, code: item.code };
}

async function sendMail({ to, code, text }) {
  // Support older controllers during a rolling deployment.
  code ??= /^Your ENROUTE (?:registration |password reset )?OTP is (\d{6})\./.exec(text)?.[1];
  if (typeof code !== "string" || !/^\d{6}$/.test(code) || typeof to !== "string" || to.length > 254 ||
      !/^[^\s,;<>@]+@[^\s,;<>@]+\.[^\s,;<>@]+$/.test(to)) {
    throw new Error("Invalid verification request");
  }
  const ticket = randomBytes(32).toString("hex");
  pending.set(ticket, { email: to, code, expires: Date.now() + 25000 });
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket }),
      signal: AbortSignal.timeout(30000)
    });
    const result = (await response.text()).trim();
    if (!response.ok || pending.has(ticket) || result !== "sent") {
      const reason = ["quota", "denied", "invalid", "failed"].includes(result) ? result : "unexpected response";
      throw new Error("Gmail delivery: " + reason + " (HTTP " + response.status + ")");
    }
    console.info("ENROUTE Gmail accepted verification email");
    return { accepted: [to] };
  } finally {
    pending.delete(ticket);
  }
}

export default { sendMail, claimDelivery };
