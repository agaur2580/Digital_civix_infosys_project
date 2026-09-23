const mongoose = require("mongoose");

const AdminLogSchema = new mongoose.Schema({
  action: {
    type: String,
    required: true,
    trim: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  petition: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Petition",
    default: null
  },
  meta: {
    type: Object,
    default: {}
  },
}, {
  timestamps: true
});

module.exports = mongoose.model("AdminLog", AdminLogSchema);