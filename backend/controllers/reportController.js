const Petition = require("../models/Petition");
const Signature = require("../models/Signature");
const Poll = require("../models/Poll");
const AdminLog = require("../models/AdminLog");

// ---------------- Helpers ----------------
const parseDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

const buildDateRange = (startDate, endDate) => {
  const start = parseDate(startDate);
  const end = parseDate(endDate);

  if (!start && !end) return null;

  const range = {};
  if (start) range.$gte = start;

  if (end) {
    const endCopy = new Date(end);
    endCopy.setHours(23, 59, 59, 999);
    range.$lte = endCopy;
  }

  return range;
};

const escapeRegex = (s) => String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const escapeCSV = (v) => {
  const s = String(v ?? "");
  if (/[,"\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

const normalize = (s) => String(s || "").trim();

// ---------------- GET /api/reports ----------------
exports.getReports = async (req, res) => {
  try {
    // role check handled in route (roles("official")), but keeping safe:
    if (req.user?.role !== "official") {
      return res.status(403).json({ message: "Officials only" });
    }

    const userLoc = normalize(req.user?.location);
    const requestedLoc = normalize(req.query.location);
    const location = requestedLoc || userLoc;

    if (!location) {
      return res.status(400).json({
        message: "Location missing. Please set official location or pass ?location=",
      });
    }

    // ✅ Restrict officials to their own location
    if (requestedLoc && userLoc && requestedLoc.toLowerCase() !== userLoc.toLowerCase()) {
      return res.status(403).json({
        message: "Officials can generate reports only for their own location",
      });
    }

    const startDate = req.query.startDate || req.query.from;
    const endDate = req.query.endDate || req.query.to;

    const createdAtRange = buildDateRange(startDate, endDate);
    const locRegex = { $regex: `^${escapeRegex(location)}$`, $options: "i" };

    // 1) Petition counts by status
    const petitionFilter = { location: locRegex };
    if (createdAtRange) petitionFilter.createdAt = createdAtRange;

    const [total, active, under_review, closed] = await Promise.all([
      Petition.countDocuments(petitionFilter),
      Petition.countDocuments({ ...petitionFilter, status: "active" }),
      Petition.countDocuments({ ...petitionFilter, status: "under_review" }),
      Petition.countDocuments({ ...petitionFilter, status: "closed" }),
    ]);

    // 2) Poll count (Poll schema uses targetLocation)
    const pollFilter = { targetLocation: locRegex };
    if (createdAtRange) pollFilter.createdAt = createdAtRange;

    const polls = await Poll.find(pollFilter).select("options").lean();
    const totalPolls = polls.length;

    // ✅ 3) Total votes (no Vote model) — sum Poll.options[].votes
    const totalVotes = polls.reduce((sum, poll) => {
      const v = (poll.options || []).reduce((s, o) => s + Number(o.votes || 0), 0);
      return sum + v;
    }, 0);

    // 4) Signatures count for petitions in this location (and date range)
    const petitionIds = await Petition.find({ location: locRegex }, { _id: 1 }).lean();
    const petitionIdList = petitionIds.map((p) => p._id);

    const signatureFilter = petitionIdList.length
      ? { petition: { $in: petitionIdList } }
      : { petition: { $in: [] } };

    if (createdAtRange) signatureFilter.createdAt = createdAtRange;
    const totalSignatures = await Signature.countDocuments(signatureFilter);

    // ✅ Admin log (report generation)
    await AdminLog.create({
      action: `Report generated for location "${location}"`,
      user: req.user.id || req.user._id,
      petition: null,
    });

    return res.status(200).json({
      success: true,
      data: {
        petitions: { total, active, under_review, closed },
        totals: { totalSignatures, totalVotes, totalPolls },
      },
    });
  } catch (err) {
    console.error("Reports error:", err);
    return res.status(500).json({ message: "Failed to fetch reports" });
  }
};

// ---------------- GET /api/reports/export ----------------
exports.exportReportsCSV = async (req, res) => {
  try {
    if (req.user?.role !== "official") {
      return res.status(403).json({ message: "Officials only" });
    }

    const userLoc = normalize(req.user?.location);
    const requestedLoc = normalize(req.query.location);
    const location = requestedLoc || userLoc;

    if (!location) {
      return res.status(400).json({ message: "Location missing for export" });
    }

    // ✅ Restrict officials to their own location
    if (requestedLoc && userLoc && requestedLoc.toLowerCase() !== userLoc.toLowerCase()) {
      return res.status(403).json({
        message: "Officials can export reports only for their own location",
      });
    }

    const startDate = req.query.startDate || req.query.from;
    const endDate = req.query.endDate || req.query.to;

    const createdAtRange = buildDateRange(startDate, endDate);
    const locRegex = { $regex: `^${escapeRegex(location)}$`, $options: "i" };

    const petitionFilter = { location: locRegex };
    if (createdAtRange) petitionFilter.createdAt = createdAtRange;

    const [total, active, under_review, closed] = await Promise.all([
      Petition.countDocuments(petitionFilter),
      Petition.countDocuments({ ...petitionFilter, status: "active" }),
      Petition.countDocuments({ ...petitionFilter, status: "under_review" }),
      Petition.countDocuments({ ...petitionFilter, status: "closed" }),
    ]);

    const pollFilter = { targetLocation: locRegex };
    if (createdAtRange) pollFilter.createdAt = createdAtRange;

    const polls = await Poll.find(pollFilter).select("options").lean();
    const totalPolls = polls.length;

    const totalVotes = polls.reduce((sum, poll) => {
      const v = (poll.options || []).reduce((s, o) => s + Number(o.votes || 0), 0);
      return sum + v;
    }, 0);

    const petitionIds = await Petition.find({ location: locRegex }, { _id: 1 }).lean();
    const petitionIdList = petitionIds.map((p) => p._id);

    const signatureFilter = petitionIdList.length
      ? { petition: { $in: petitionIdList } }
      : { petition: { $in: [] } };

    if (createdAtRange) signatureFilter.createdAt = createdAtRange;
    const totalSignatures = await Signature.countDocuments(signatureFilter);

    const csvRows = [
      ["Metric", "Value"],
      ["Location", location],
      ["Start Date", startDate || ""],
      ["End Date", endDate || ""],
      ["Total Petitions", total],
      ["Active Petitions", active],
      ["Under Review Petitions", under_review],
      ["Closed Petitions", closed],
      ["Total Polls", totalPolls],
      ["Total Votes", totalVotes],
      ["Total Signatures", totalSignatures],
    ];

    const csv = csvRows.map((row) => row.map(escapeCSV).join(",")).join("\n");

    // ✅ Admin log (export)
    await AdminLog.create({
      action: `Report exported (CSV) for location "${location}"`,
      user: req.user.id || req.user._id,
      petition: null,
    });

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="reports.csv"');
    return res.status(200).send(csv);
  } catch (err) {
    console.error("Export error:", err);
    return res.status(500).json({ message: "Export failed" });
  }
};
