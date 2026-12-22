const mongoose = require("mongoose");
const Poll = require("../models/Poll");
const Vote = require("../models/Vote");
const AdminLog = require("../models/AdminLog");

async function writeAdminLog(entry) {
  try {
    await AdminLog.create(entry);
  } catch (error) {
    // The civic action has already been saved; a log outage must not report it as failed.
    console.error("Audit log write failed:", error?.message || error);
  }
}

const normalize = (value) => String(value || "").trim().replace(/\s+/g, " ");

const samePlace = (a, b) => normalize(a).toLowerCase() === normalize(b).toLowerCase();

function optionLabel(option) {
  if (typeof option === "string") return normalize(option);
  return normalize(option?.text);
}

function assertObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

async function buildResults(poll) {
  const labels = (poll.options || []).map(optionLabel).filter(Boolean);
  const grouped = await Vote.aggregate([
    { $match: { poll: poll._id } },
    { $group: { _id: "$selectedOption", count: { $sum: 1 } } },
  ]);

  const counts = new Map(grouped.map((row) => [normalize(row._id), row.count]));
  let totalVotes = grouped.reduce((sum, row) => sum + row.count, 0);

  if (totalVotes === 0) {
    (poll.options || []).forEach((option) => {
      const embedded = Number(option?.votes || 0);
      if (embedded > 0) {
        counts.set(optionLabel(option), embedded);
        totalVotes += embedded;
      }
    });
  }

  const options = labels.map((text, index) => {
    const votes = counts.get(text) || 0;
    return {
      id: index,
      text,
      votes,
      percentage: totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0,
    };
  });

  return { options, totalVotes };
}

exports.createPoll = async (req, res) => {
  try {
    const title = normalize(req.body.title);
    const targetLocation = normalize(req.body.targetLocation || req.user.location);
    const rawOptions = Array.isArray(req.body.options) ? req.body.options : [];
    const options = [...new Set(rawOptions.map((option) => normalize(optionLabel(option))).filter(Boolean))];

    if (!title || !targetLocation) {
      return res.status(400).json({ message: "Title and target location are required" });
    }
    if (options.length < 2) {
      return res.status(400).json({ message: "Poll must have at least 2 options" });
    }
    if (options.some((option) => option.length > 100)) {
      return res.status(400).json({ message: "Each option must be 100 characters or fewer" });
    }

    const poll = await Poll.create({
      title,
      options,
      targetLocation,
      createdBy: req.user.id,
      status: "active",
    });

    await writeAdminLog({
      action: "POLL_CREATED",
      user: req.user.id,
      meta: { poll: poll._id, title: poll.title, targetLocation: poll.targetLocation },
    });

    return res.status(201).json(poll);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.getPolls = async (req, res) => {
  try {
    const userLocation = normalize(req.user.location);
    if (!userLocation) {
      return res.status(400).json({ message: "Your account has no location" });
    }

    const query = {
      targetLocation: { $regex: `^${userLocation.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
    };
    const statusFilter = normalize(req.query.status).toLowerCase();
    if (statusFilter && statusFilter !== "all") query.status = statusFilter;

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    const usePaging = req.query.page !== undefined || req.query.limit !== undefined;

    let finder = Poll.find(query).populate("createdBy", "name role").sort({ createdAt: -1 });
    if (usePaging) finder = finder.skip((page - 1) * limit).limit(limit);

    const polls = await finder;
    const withCounts = await Promise.all(
      polls.map(async (poll) => {
        const results = await buildResults(poll);
        return {
          _id: poll._id,
          title: poll.title,
          targetLocation: poll.targetLocation,
          status: poll.status,
          createdAt: poll.createdAt,
          createdBy: poll.createdBy,
          totalVotes: results.totalVotes,
        };
      })
    );

    return res.json(withCounts);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.getPollById = async (req, res) => {
  try {
    if (!assertObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid poll id" });
    }

    const poll = await Poll.findById(req.params.id).populate("createdBy", "name role");
    if (!poll) return res.status(404).json({ message: "Poll not found" });

    if (!samePlace(poll.targetLocation, req.user.location)) {
      return res.status(403).json({ message: "This poll is outside your location" });
    }

    const results = await buildResults(poll);
    const hasVoted = Boolean(await Vote.exists({ poll: poll._id, user: req.user.id }));

    return res.json({
      id: poll._id,
      question: poll.title,
      location: poll.targetLocation,
      createdBy: poll.createdBy?.name || "Unknown",
      creatorRole: poll.createdBy?.role || "official",
      status: poll.status,
      createdAt: poll.createdAt,
      hasVoted,
      totalVotes: results.totalVotes,
      options: results.options,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};

exports.voteOnPoll = async (req, res) => {
  try {
    if (!assertObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid poll id" });
    }

    const poll = await Poll.findById(req.params.id);
    if (!poll) return res.status(404).json({ message: "Poll not found" });
    if (poll.status !== "active") {
      return res.status(400).json({ message: "Poll is closed" });
    }
    if (!samePlace(poll.targetLocation, req.user.location)) {
      return res.status(403).json({ message: "You can vote only on polls for your location" });
    }

    const labels = (poll.options || []).map(optionLabel).filter(Boolean);
    let selectedOption = normalize(req.body.selectedOption);
    if (!selectedOption && req.body.optionIndex !== undefined) {
      selectedOption = labels[Number(req.body.optionIndex)] || "";
    }
    if (!labels.includes(selectedOption)) {
      return res.status(400).json({ message: "Invalid option selected" });
    }

    try {
      await Vote.create({
        poll: poll._id,
        user: req.user.id,
        selectedOption,
      });
    } catch (err) {
      if (err.code === 11000) {
        return res.status(400).json({ message: "You have already voted" });
      }
      throw err;
    }

    await writeAdminLog({
      action: "POLL_VOTE",
      user: req.user.id,
      meta: { poll: poll._id, selectedOption },
    });

    const results = await buildResults(poll);
    return res.json({
      message: "Vote recorded",
      totalVotes: results.totalVotes,
      options: results.options,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
};
