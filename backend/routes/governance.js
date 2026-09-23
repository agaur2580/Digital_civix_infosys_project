const express = require("express");
const router = express.Router();

const { getPetitionsForOfficial, respondToPetition } = require("../controllers/governanceController");

const auth = require("../middleware/auth");
const roles = require("../middleware/roles");

router.get("/petitions", auth, roles("official"), getPetitionsForOfficial);
router.post("/petitions/:id/respond", auth, roles("official"), respondToPetition);

module.exports = router;
