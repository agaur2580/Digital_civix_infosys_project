const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();

const auth = require("../middleware/auth");
const { isCitizen, isOfficial } = require("../middleware/roles");
const pollController = require("../controllers/pollController");

const voteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many vote attempts. Please try again later." },
});

router.post("/", auth, isOfficial, pollController.createPoll);
router.get("/", auth, pollController.getPolls);
router.get("/:id", auth, pollController.getPollById);
router.post("/:id/vote", voteLimiter, auth, isCitizen, pollController.voteOnPoll);

module.exports = router;
