const mongoose = require("mongoose");

const pollSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    // Stored as option text. Older polls may still contain { text, votes }.
    options: {
      type: [mongoose.Schema.Types.Mixed],
      required: true,
      validate: {
        validator(value) {
          return Array.isArray(value) && value.map((item) => (typeof item === "string" ? item : item?.text)).filter(Boolean).length >= 2;
        },
        message: "A poll needs at least 2 options",
      },
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    targetLocation: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    voters: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    status: {
      type: String,
      enum: ["active", "closed"],
      default: "active",
      index: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Poll", pollSchema);
