import mongoose from "mongoose";

const tripRequestSchema = new mongoose.Schema(
  {
    selectedRoute: {
      type: String,
      required: true,
    },
    duration: {
      type: String,
      required: true,
    },
    travelParty: {
      type: String,
      required: true,
    },
    season: {
      type: String,
      required: true,
    },
    pace: {
      type: String,
      required: true,
    },
    priority: {
      type: String,
      required: true,
    },
    stayPref: {
      type: String,
      required: true,
    },
    notes: {
      type: String,
      default: "",
      maxlength: 1500,
    },
    contactName: {
      type: String,
      required: true,
      trim: true,
    },
    contactEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    contactPhone: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ["new", "contacted", "planning", "confirmed", "closed"],
      default: "new",
    },
  },
  {
    timestamps: true,
  }
);

const TripRequest = mongoose.model("TripRequest", tripRequestSchema);

export default TripRequest;