
import TripRequest from "../models/TripRequest.js";
import transporter from "../config/email.js";

const ADMIN_EMAIL =
  process.env.ADMIN_EMAIL || "shivanshkaushal21@gmail.com";

const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });

export const createTripRequest = async (req, res) => {
  try {
    const {
      selectedRoute,
      duration,
      travelParty,
      season,
      pace,
      priority,
      stayPref,
      notes,
      contactPhone,
    } = req.body;

    // Get name and email directly from the logged-in account.
    const contactName = req.user.name;
    const normalizedEmail = req.user.email.trim().toLowerCase();

    // Validate required trip details.
    if (
      !selectedRoute ||
      !duration ||
      !travelParty ||
      !season ||
      !pace ||
      !priority ||
      !stayPref ||
      !contactPhone
    ) {
      return res.status(400).json({
        success: false,
        message: "Please complete all required trip details.",
      });
    }

    if (!normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: "Your registered email address was not found.",
      });
    }

    if (String(contactName || "").trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "Your account name is invalid.",
      });
    }

    if (String(contactPhone).trim().length < 7) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid phone number.",
      });
    }

    // Save request in MongoDB.
    const tripRequest = await TripRequest.create({
      user: req.user._id,

      selectedRoute,
      duration,
      travelParty,
      season,
      pace,
      priority,
      stayPref,
      notes: notes || "",

      contactName: String(contactName).trim(),
      contactEmail: normalizedEmail,
      contactPhone: String(contactPhone).trim(),
    });

    const requestId = tripRequest._id.toString();

    const from =
      process.env.EMAIL_FROM || process.env.EMAIL_USER;

    // Admin notification email.
    const adminHtml = `
      <div style="font-family:Arial,sans-serif;color:#1b2a20;max-width:650px;margin:auto;">
        <h2 style="color:#243d2d;">New ENROUTE Trip Request</h2>

        <p>A traveller has submitted a new trip enquiry.</p>

        <div style="background:#f2f5f0;padding:18px;border-radius:10px;">
          <h3>Traveller Details</h3>

          <p><b>Name:</b> ${escapeHtml(contactName)}</p>
          <p><b>Email:</b> ${escapeHtml(normalizedEmail)}</p>
          <p><b>Phone / WhatsApp:</b> ${escapeHtml(contactPhone)}</p>

          <hr />

          <h3>Trip Preferences</h3>

          <p><b>Request ID:</b> ${escapeHtml(requestId)}</p>
          <p><b>Route:</b> ${escapeHtml(selectedRoute)}</p>
          <p><b>Duration:</b> ${escapeHtml(duration)}</p>
          <p><b>Travellers:</b> ${escapeHtml(travelParty)}</p>
          <p><b>Season:</b> ${escapeHtml(season)}</p>
          <p><b>Travel Pace:</b> ${escapeHtml(pace)}</p>
          <p><b>Priority:</b> ${escapeHtml(priority)}</p>
          <p><b>Stay Preference:</b> ${escapeHtml(stayPref)}</p>
          <p><b>Additional Notes:</b> ${escapeHtml(notes || "None")}</p>
        </div>

        <p style="margin-top:20px;">
          Please contact the traveller within 30 minutes.
        </p>
      </div>
    `;

    // Customer confirmation email.
    const customerHtml = `
      <div style="font-family:Arial,sans-serif;color:#26352b;max-width:600px;margin:auto;">

        <div style="background:#16221c;padding:25px;border-radius:12px;color:#faf8f2;">
          <p style="letter-spacing:4px;color:#a3b899;">WELCOME TO</p>
          <h1 style="font-family:Georgia,serif;">ENROUTE</h1>
        </div>

        <div style="padding:22px 5px;">

          <h2>Hello ${escapeHtml(contactName)},</h2>

          <p>
            Thank you for sharing your travel preferences with ENROUTE.
            We have successfully received your trip request.
          </p>

          <div style="background:#f2f5f0;padding:18px;border-radius:10px;">
            <h3>Your Request Details</h3>

            <p><b>Request ID:</b> ${escapeHtml(requestId)}</p>
            <p><b>Route:</b> ${escapeHtml(selectedRoute)}</p>
            <p><b>Duration:</b> ${escapeHtml(duration)}</p>
            <p><b>Travellers:</b> ${escapeHtml(travelParty)}</p>
            <p><b>Season:</b> ${escapeHtml(season)}</p>
          </div>

          <h3>What happens next?</h3>

          <p>
            An ENROUTE trip curator will review your preferences and
            call you within <b>30 minutes</b> to discuss your journey,
            availability and trip details.
          </p>

          <p>
            This is a trip enquiry, not a confirmed booking.
            Your trip will be confirmed after you discuss and agree
            on the itinerary and pricing with our team.
          </p>

          <p>Thank you for choosing ENROUTE. The road is waiting.</p>

          <p style="color:#68766b;">Team ENROUTE</p>
        </div>
      </div>
    `;

    let adminEmailSent = false;
    let customerEmailSent = false;

    // Send admin notification.
    try {
      await transporter.sendMail({
        from,
        to: ADMIN_EMAIL,
        subject: `New ENROUTE Trip Request - ${contactName}`,
        html: adminHtml,
      });

      adminEmailSent = true;
    } catch (emailError) {
      console.error(
        "Admin Trip Email Error:",
        emailError.message
      );
    }

    // Send confirmation to the registered Gmail.
    try {
      await transporter.sendMail({
        from,
        to: normalizedEmail,
        subject: "Your ENROUTE Trip Request Has Been Received",
        html: customerHtml,
      });

      customerEmailSent = true;
    } catch (emailError) {
      console.error(
        "Customer Confirmation Email Error:",
        emailError.message
      );
    }

    return res.status(201).json({
      success: true,
      message: customerEmailSent
        ? "Trip request submitted successfully. Confirmation email sent to your registered email."
        : "Trip request saved successfully, but confirmation email could not be sent.",
      requestId,
      adminEmailSent,
      customerEmailSent,
    });

  } catch (error) {
    console.error("Trip Request Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to submit your trip request. Please try again.",
    });
  }
};
