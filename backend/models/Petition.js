const mongoose = require("mongoose");

const PetitionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    category: { type: String, required: true, index: true },
    location: { type: String, required: true, index: true },

    goal: { type: Number, default: 100 },
    signatureCount: { type: Number, default: 0 },

    status: {
      type: String,
      enum: ["active", "under_review", "closed"],
      default: "active",
      index: true,
    },

    // ✅ Milestone 4: structured official response
    officialResponse: {
      comment: { type: String, trim: true, default: "" },
      respondedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
      respondedAt: { type: Date, default: null },
    },

    // ✅ Milestone 4: flat aliases (safe + non-breaking)
    officialResponseText: { type: String, trim: true, default: "" },
    respondedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    respondedAt: { type: Date, default: null },

    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

// ✅ One safe field for UI consumption (public/official)
PetitionSchema.virtual("officialResponseReadable").get(function () {
  return this.officialResponse?.comment || this.officialResponseText || "";
});

PetitionSchema.set("toJSON", { virtuals: true });
PetitionSchema.set("toObject", { virtuals: true });

module.exports = mongoose.model("Petition", PetitionSchema);
