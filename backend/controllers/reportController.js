const Petition = require("../models/Petition");
const Signature = require("../models/Signature");
const Poll = require("../models/Poll");
const Vote = require("../models/Vote");
const AdminLog = require("../models/AdminLog");

async function writeAdminLog(entry) {
  try {
    await AdminLog.create(entry);
  } catch (error) {
    console.error("Audit log write failed:", error?.message || error);
  }
}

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
    endCopy.setUTCHours(23, 59, 59, 999);
    range.$lte = endCopy;
  }

  return range;
};

const escapeRegex = (s) => String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const escapeCSV = (v) => {
  let s = String(v ?? "");
  // Prevent spreadsheet formula execution for user-controlled CSV values.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[,"\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

const normalize = (s) => String(s || "").trim();
const hasInvalidDateFilter = (startDate, endDate) =>
  Boolean((startDate && !parseDate(startDate)) || (endDate && !parseDate(endDate)));

const monthExpr = { $dateToString: { format: "%Y-%m", date: "$createdAt" } };

async function buildReport({ location, startDate, endDate }) {
  const createdAtRange = buildDateRange(startDate, endDate);
  const locRegex = { $regex: `^${escapeRegex(location)}$`, $options: "i" };

  const petitionFilter = { location: locRegex };
  if (createdAtRange) petitionFilter.createdAt = createdAtRange;

  const statusRows = await Petition.aggregate([
    { $match: petitionFilter },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const byStatus = Object.fromEntries(statusRows.map((row) => [row._id, row.count]));
  const active = byStatus.active || 0;
  const under_review = byStatus.under_review || 0;
  const closed = byStatus.closed || 0;
  const total = active + under_review + closed;

  // A period's resolved count is based on when the official responded/closed it,
  // while pending is the current backlog at the selected location.
  const [currentStatusRows, resolved] = await Promise.all([
    Petition.aggregate([
      { $match: { location: locRegex } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Petition.countDocuments({
      location: locRegex,
      status: "closed",
      ...(createdAtRange ? { respondedAt: createdAtRange } : {}),
    }),
  ]);
  const currentByStatus = Object.fromEntries(
    currentStatusRows.map((row) => [row._id, row.count])
  );
  const pending = (currentByStatus.active || 0) + (currentByStatus.under_review || 0);

  const categoryRows = await Petition.aggregate([
    { $match: petitionFilter },
    { $group: { _id: "$category", value: { $sum: 1 } } },
    { $project: { _id: 0, name: { $ifNull: ["$_id", "Uncategorized"] }, value: 1 } },
    { $sort: { value: -1 } },
  ]);

  const petitionMonths = await Petition.aggregate([
    { $match: petitionFilter },
    { $group: { _id: monthExpr, petitions: { $sum: 1 } } },
  ]);

  const petitionIds = await Petition.find({ location: locRegex }).distinct("_id");
  const signatureFilter = { petition: { $in: petitionIds } };
  if (createdAtRange) signatureFilter.createdAt = createdAtRange;

  const signatureRows = await Signature.aggregate([
    { $match: signatureFilter },
    { $group: { _id: "$petition", count: { $sum: 1 } } },
  ]);
  const totalSignatures = signatureRows.reduce((sum, row) => sum + row.count, 0);

  const signatureMonths = await Signature.aggregate([
    { $match: signatureFilter },
    { $group: { _id: monthExpr, signatures: { $sum: 1 } } },
  ]);

  const pollQuery = { targetLocation: locRegex };
  const pollIds = await Poll.find(pollQuery).distinct("_id");
  const totalPolls = await Poll.countDocuments({
    ...pollQuery,
    ...(createdAtRange ? { createdAt: createdAtRange } : {}),
  });
  const voteFilter = { poll: { $in: pollIds } };
  if (createdAtRange) voteFilter.createdAt = createdAtRange;

  const voteRows = await Vote.aggregate([
    { $match: voteFilter },
    {
      $lookup: {
        from: "polls",
        localField: "poll",
        foreignField: "_id",
        as: "pollDoc",
      },
    },
    { $unwind: "$pollDoc" },
    { $group: { _id: "$pollDoc.targetLocation", votes: { $sum: 1 } } },
  ]);
  const totalVotes = voteRows.reduce((sum, row) => sum + row.votes, 0);
  const voteMonths = await Vote.aggregate([
    { $match: voteFilter },
    { $group: { _id: monthExpr, votes: { $sum: 1 } } },
  ]);

  const months = new Map();
  const addMonth = (rows, key) => {
    rows.forEach((row) => {
      const current = months.get(row._id) || { month: row._id, petitions: 0, signatures: 0, votes: 0 };
      current[key] = row[key];
      months.set(row._id, current);
    });
  };
  addMonth(petitionMonths, "petitions");
  addMonth(signatureMonths, "signatures");
  addMonth(voteMonths, "votes");

  return {
    petitions: { total, active, under_review, closed, pending, resolved },
    totals: { totalSignatures, totalVotes, totalPolls },
    categories: categoryRows,
    monthly: [...months.values()].sort((a, b) => String(a.month).localeCompare(String(b.month))),
  };
}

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
    if (hasInvalidDateFilter(startDate, endDate)) {
      return res.status(400).json({ message: "Invalid report date filter" });
    }
    const data = await buildReport({ location, startDate, endDate });

    await writeAdminLog({
      action: `Report generated for location "${location}"`,
      user: req.user.id || req.user._id,
      petition: null,
      meta: { startDate: startDate || "", endDate: endDate || "" },
    });

    return res.status(200).json({
      success: true,
      data,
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
    if (hasInvalidDateFilter(startDate, endDate)) {
      return res.status(400).json({ message: "Invalid report date filter" });
    }
    const data = await buildReport({ location, startDate, endDate });
    const { petitions, totals } = data;

    const csvRows = [
      ["Metric", "Value"],
      ["Location", location],
      ["Start Date", startDate || ""],
      ["End Date", endDate || ""],
      ["Total Petitions", petitions.total],
      ["Active Petitions", petitions.active],
      ["Pending Petitions", petitions.pending],
      ["Under Review Petitions", petitions.under_review],
      ["Resolved Petitions", petitions.closed],
      ["Total Polls", totals.totalPolls],
      ["Total Votes", totals.totalVotes],
      ["Total Signatures", totals.totalSignatures],
    ];

    const csv = csvRows.map((row) => row.map(escapeCSV).join(",")).join("\n");

    // ✅ Admin log (export)
    await writeAdminLog({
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
