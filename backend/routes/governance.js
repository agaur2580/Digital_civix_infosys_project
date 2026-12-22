const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const { getPetitionsForOfficial, respondToPetition } = require("../controllers/governanceController");

const auth = require("../middleware/auth");
const roles = require("../middleware/roles");

router.param("id", (req, res, next, id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: "Invalid petition id" });
  }
  return next();
});

router.get("/petitions", auth, roles("official"), getPetitionsForOfficial);
router.post("/petitions/:id/respond", auth, roles("official"), respondToPetition);

module.exports = router;
