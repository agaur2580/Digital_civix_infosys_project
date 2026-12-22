const express = require("express");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const router = express.Router();
const Petition = require("../models/Petition");
const Signature = require("../models/Signature");
const auth = require("../middleware/auth");
const { isOfficial, isCitizen } = require("../middleware/roles");
const User = require("../models/User");

const AdminLog = require("../models/AdminLog"); // add at top with other requires

router.param("id", (req, res, next, id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: "Invalid petition id" });
  }
  return next();
});

async function writeAdminLog(entry) {
  try {
    await AdminLog.create(entry);
  } catch (error) {
    console.error("Audit log write failed:", error?.message || error);
  }
}

const getUserIdFromRequest = (req) => {
  const cookieToken =
    req.cookies?.token || req.cookies?.jwt || req.cookies?.accessToken;
  const authHeader = req.headers.authorization || req.header("Authorization");
  let headerToken = null;
  if (authHeader) {
    headerToken = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7)
      : authHeader;
  }

  const token = cookieToken || headerToken;
  if (!token) return null;

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return decoded.id || decoded._id || null;
  } catch {
    return null;
  }
};

const escapeRegex = (value) => String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function optionalAuth(req, _res, next) {
  try {
    const userId = getUserIdFromRequest(req);
    if (!userId) return next();
    const user = await User.findById(userId).select("_id name email role location");
    if (user) {
      req.user = {
        id: user._id,
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        location: user.location,
      };
    }
    return next();
  } catch {
    return next();
  }
}

async function withSignatureCounts(petitions) {
  const ids = petitions.map((petition) => petition._id);
  const counts = ids.length
    ? await Signature.aggregate([
        { $match: { petition: { $in: ids } } },
        { $group: { _id: "$petition", count: { $sum: 1 } } },
      ])
    : [];
  const countById = new Map(counts.map((row) => [String(row._id), row.count]));
  return petitions.map((petition) => {
    const plain = petition.toObject ? petition.toObject() : petition;
    return {
      ...plain,
      signatureCount: countById.get(String(petition._id)) || 0,
    };
  });
}

/* ==========================
   8. RESPOND TO PETITION (OFFICIAL)
   POST /api/petitions/:id/respond
   Official only + location restricted
========================== */
router.post("/:id/respond", auth, isOfficial, async (req, res) => {
  try {
    const { comment, status } = req.body;

    const petition = await Petition.findById(req.params.id);
    if (!petition) return res.status(404).json({ message: "Petition not found" });

    const officialLocation = String(req.user.location || "").toLowerCase().trim();
    const petitionLocation = String(petition.location || "").toLowerCase().trim();

    if (!petitionLocation || petitionLocation !== officialLocation) {
      return res.status(403).json({
        message: "Access denied. You can respond only to petitions in your location.",
      });
    }

    const cleanedComment = String(comment || "").trim();
    if (!cleanedComment) {
      return res.status(400).json({ message: "Response comment is required" });
    }

    if (status && !["active", "under_review", "closed"].includes(status)) {
      return res.status(400).json({ message: "Invalid status value" });
    }

    // Save structured response
    petition.officialResponse = petition.officialResponse || {};
    petition.officialResponse.comment = cleanedComment;
    petition.officialResponse.respondedBy = req.user.id;
    petition.officialResponse.respondedAt = new Date();

    // Save flat aliases (non-breaking)
    petition.officialResponseText = cleanedComment;
    petition.respondedBy = req.user.id;
    petition.respondedAt = new Date();

    if (status) petition.status = status;

    await petition.save();

    // Log action (Milestone 4)
    await writeAdminLog({
      action: "PETITION_RESPONDED",
      user: req.user.id,
      petition: petition._id,
      meta: { status: petition.status },
    });

    return res.json({ message: "Response saved successfully", petition });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});


/* ==========================
   1. CREATE PETITION
   POST /api/petitions
   Citizen only
========================== */
router.post("/", auth, isCitizen, async (req, res) => {
  try {
    let { title, description, category, location, goal } = req.body;

    if (!title || !description || !category || !location) {
      return res.status(400).json({ message: "All fields are required" });
    }

    // Handle location object (frontend may send { label: "...", value: "..." })
    if (typeof location === "object" && location.label) {
      location = location.label;
    }

    const petition = await Petition.create({
      title,
      description,
      category,
      location,
      goal: goal || 100,
      creator: req.user.id,
      status: "active",
    });

    return res.status(201).json(petition);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

/* ==========================
   2. GET ALL PETITIONS (FILTER)
   GET /api/petitions
   Public endpoint
========================== */
router.get("/", optionalAuth, async (req, res) => {
  try {
    const { location, category, status, page, limit } = req.query;
    const query = {};
    const safePage = Math.max(parseInt(page, 10) || 1, 1);
    const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 100, 1), 100);
    const usePaging = page !== undefined || limit !== undefined;

    const allowedStatuses = ["active", "under_review", "closed"];
    const normalizedStatus = typeof status === "string" ? status.trim().toLowerCase() : "";
    if (status !== undefined && !allowedStatuses.includes(normalizedStatus)) {
      return res.status(400).json({
        message: "Invalid status. Use active, under_review, or closed.",
      });
    }

    if (req.user?.role === "official") {
      query.location = { $regex: `^${escapeRegex(req.user.location)}$`, $options: "i" };
    } else if (location) {
      query.location = { $regex: escapeRegex(location), $options: "i" };
    }
    if (category) query.category = category;
    if (normalizedStatus) query.status = normalizedStatus;

    let finder = Petition.find(query)
      .populate("creator", "name role")
      .sort({ createdAt: -1 });
    if (usePaging) {
      finder = finder.skip((safePage - 1) * safeLimit).limit(safeLimit);
    }
    const petitions = await finder;

    return res.json(await withSignatureCounts(petitions));
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

/* ==========================
   2B. OFFICIAL LOCAL PETITIONS
   GET /api/petitions/local
   Official only
========================== */
router.get("/local", auth, isOfficial, async (req, res) => {
  try {
    const officialLocation = req.user.location;
    const { category, status } = req.query;
    const query = {
      location: { $regex: `^${escapeRegex(officialLocation)}$`, $options: "i" },
    };

    if (category) query.category = category;
    if (status) query.status = status;

    const petitions = await Petition.find(query)
      .populate("creator", "name role")
      .sort({ createdAt: -1 });

    return res.json(await withSignatureCounts(petitions));
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

/* ==========================
   3. GET PETITION BY ID
   GET /api/petitions/:id
   Includes accurate signatureCount
========================== */
router.get("/:id", optionalAuth, async (req, res) => {
  try {
    const petition = await Petition.findById(req.params.id).populate(
      "creator",
      "name role location"
    );

    if (!petition) {
      return res.status(404).json({ message: "Petition not found" });
    }

    if (req.user?.role === "official") {
      const officialLocation = String(req.user.location || "").toLowerCase().trim();
      const petitionLocation = String(petition.location || "").toLowerCase().trim();
      if (!petitionLocation || petitionLocation !== officialLocation) {
        return res.status(403).json({
          message: "Officials can view petitions only in their location.",
        });
      }
    }

    const count = await Signature.countDocuments({ petition: petition._id });
    const currentUserId = getUserIdFromRequest(req);
    let signedByMe = false;

    if (currentUserId) {
      signedByMe = Boolean(
        await Signature.exists({ petition: petition._id, user: currentUserId })
      );
    }

    return res.json({
      ...petition.toObject(),
      signatureCount: count,
      signedByMe,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

/* ==========================
   4. SIGN PETITION
   POST /api/petitions/:id/sign
   Citizen only
========================== */
router.post("/:id/sign", auth, isCitizen, async (req, res) => {
  try {
    const petition = await Petition.findById(req.params.id);
    if (!petition) {
      return res.status(404).json({ message: "Petition not found" });
    }

    if (petition.status !== "active") {
      return res.status(400).json({ message: "Petition is not active" });
    }

    if (String(petition.creator) === String(req.user.id)) {
      return res
        .status(400)
        .json({ message: "You cannot sign your own petition" });
    }

    await Signature.create({
      petition: petition._id,
      user: req.user.id,
    });

    // Signature records are the source of truth; compute from them rather than
    // maintaining a second counter that can drift if a write is interrupted.
    const signatureCount = await Signature.countDocuments({ petition: petition._id });

    return res.json({
      message: "Petition signed successfully",
      signatureCount,
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: "You already signed this petition" });
    }
    return res.status(500).json({ message: err.message });
  }
});

/* ==========================
   5. EDIT PETITION
   PUT /api/petitions/:id
   Citizen + creator only
========================== */
router.put("/:id", auth, async (req, res) => {
  try {
    if (req.user.role !== "citizen") {
      return res
        .status(403)
        .json({ message: "Only citizens can edit petitions" });
    }

    const petition = await Petition.findById(req.params.id);
    if (!petition) {
      return res.status(404).json({ message: "Petition not found" });
    }

    if (String(petition.creator) !== String(req.user.id)) {
      return res
        .status(403)
        .json({ message: "You can edit only your own petitions" });
    }

    if (petition.status === "closed") {
      return res.status(400).json({ message: "Closed petitions cannot be edited" });
    }

    let { title, description, category, location, goal } = req.body;

    if (typeof location === "object" && location.label) {
      location = location.label;
    }

    if (title !== undefined && !title) {
      return res.status(400).json({ message: "Title cannot be empty" });
    }
    if (description !== undefined && !description) {
      return res.status(400).json({ message: "Description cannot be empty" });
    }
    if (category !== undefined && !category) {
      return res.status(400).json({ message: "Category cannot be empty" });
    }
    if (location !== undefined && !location) {
      return res.status(400).json({ message: "Location cannot be empty" });
    }

    if (title !== undefined) petition.title = title;
    if (description !== undefined) petition.description = description;
    if (category !== undefined) petition.category = category;
    if (location !== undefined) petition.location = location;
    if (goal !== undefined) petition.goal = goal;

    await petition.save();

    return res.json({
      message: "Petition updated successfully",
      petition,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

/* ==========================
   6. DELETE PETITION
   DELETE /api/petitions/:id
   Citizen + creator only
========================== */
router.delete("/:id", auth, async (req, res) => {
  try {
    if (req.user.role !== "citizen") {
      return res
        .status(403)
        .json({ message: "Only citizens can delete petitions" });
    }

    const petition = await Petition.findById(req.params.id);
    if (!petition) {
      return res.status(404).json({ message: "Petition not found" });
    }

    if (String(petition.creator) !== String(req.user.id)) {
      return res
        .status(403)
        .json({ message: "You can delete only your own petitions" });
    }

    await Signature.deleteMany({ petition: petition._id });
    await Petition.deleteOne({ _id: petition._id });

    return res.json({ message: "Petition deleted successfully" });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

/* ==========================
   7. UPDATE PETITION STATUS (OFFICIAL)
   PATCH /api/petitions/:id/status
   Official only + location restricted
========================== */
router.patch("/:id/status", auth, isOfficial, async (req, res) => {
  try {
    const { status } = req.body;

    if (!["active", "under_review", "closed"].includes(status)) {
      return res.status(400).json({ message: "Invalid status value" });
    }

    const petition = await Petition.findById(req.params.id);
    if (!petition) {
      return res.status(404).json({ message: "Petition not found" });
    }

    const officialLocation = req.user.location || "";
    if (
      !petition.location ||
      petition.location.toLowerCase() !== officialLocation.toLowerCase()
    ) {
      return res.status(403).json({
        message: "Access denied. You can update petitions only in your location.",
      });
    }

    petition.status = status;
    await petition.save();

    return res.json({
      message: "Status updated successfully",
      petition,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;
