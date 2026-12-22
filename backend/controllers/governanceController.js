const Petition = require("../models/Petition");
const Signature = require("../models/Signature");
const AdminLog = require("../models/AdminLog");

async function writeAdminLog(entry) {
  try {
    await AdminLog.create(entry);
  } catch (error) {
    console.error("Audit log write failed:", error?.message || error);
  }
}

const normalize = (s) => String(s || "").trim();
const escapeRegex = (s) => String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

exports.getPetitionsForOfficial = async (req, res) => {
  try {
    if (!req.user || !req.user.location) {
      return res.status(400).json({
        success: false,
        message: "User location missing in token",
      });
    }

    const { status } = req.query;
    const loc = normalize(req.user.location);

    const filter = {
      location: { $regex: `^${escapeRegex(loc)}$`, $options: "i" },
    };

    // ✅ Validate status filter to allowed enum only
    const allowed = ["active", "under_review", "closed"];
    if (status) {
      if (!allowed.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid status. Use active, under_review, or closed",
        });
      }
      filter.status = status;
    }

    const [petitions, statusRows] = await Promise.all([
      Petition.find(filter)
        .populate("creator", "name email role location")
        .sort({ createdAt: -1 }),
      Petition.aggregate([
        { $match: { location: { $regex: `^${escapeRegex(loc)}$`, $options: "i" } } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    const ids = petitions.map((petition) => petition._id);
    const signatureRows = ids.length
      ? await Signature.aggregate([
          { $match: { petition: { $in: ids } } },
          { $group: { _id: "$petition", count: { $sum: 1 } } },
        ])
      : [];
    const countById = new Map(signatureRows.map((row) => [String(row._id), row.count]));
    const data = petitions.map((petition) => ({
      ...petition.toObject(),
      signatureCount: countById.get(String(petition._id)) || 0,
    }));

    const byStatus = Object.fromEntries(statusRows.map((row) => [row._id, row.count]));
    const summary = {
      total: (byStatus.active || 0) + (byStatus.under_review || 0) + (byStatus.closed || 0),
      active: byStatus.active || 0,
      under_review: byStatus.under_review || 0,
      closed: byStatus.closed || 0,
    };

    return res.status(200).json({
      success: true,
      count: data.length,
      summary,
      data,
    });
  } catch (error) {
    console.error("Error fetching governance petitions:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch petitions for official",
    });
  }
};

exports.respondToPetition = async (req, res) => {
  try {
    if (!req.user || !req.user.location) {
      return res.status(400).json({
        success: false,
        message: "User location missing in token",
      });
    }

    const { id } = req.params;
    const { comment, status } = req.body;

    const petition = await Petition.findById(id);
    if (!petition) {
      return res.status(404).json({ success: false, message: "Petition not found" });
    }

    const loc = normalize(req.user.location);

    // ✅ Location-level authorization (case-insensitive exact match)
    if (normalize(petition.location).toLowerCase() !== loc.toLowerCase()) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to respond to this petition",
      });
    }

    // ✅ Validate status (Milestone-4: under_review or closed)
    const allowedStatus = ["under_review", "closed"];
    if (status && !allowedStatus.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be under_review or closed",
      });
    }

    const responseText = String(comment || "").trim();
    if (!responseText) {
      return res.status(400).json({
        success: false,
        message: "Response comment is required",
      });
    }

    const responderId = req.user.id || req.user._id;
    const now = new Date();

    // ✅ Save structured response
    petition.officialResponse = {
      comment: responseText,
      respondedBy: responderId,
      respondedAt: now,
    };

    // ✅ Keep flat fields in sync (non-breaking + supports UI/report reads)
    petition.officialResponseText = responseText;
    petition.respondedBy = responderId;
    petition.respondedAt = now;

    // ✅ Update status
    petition.status = status || petition.status;

    await petition.save();

    await writeAdminLog({
      action: `Official responded to petition (status: ${petition.status})`,
      user: responderId,
      petition: petition._id,
    });

    // ✅ Return updated petition
    return res.status(200).json({
      success: true,
      message: "Petition responded successfully",
      data: petition,
    });
  } catch (error) {
    console.error("Error responding to petition:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to respond to petition",
    });
  }
};
