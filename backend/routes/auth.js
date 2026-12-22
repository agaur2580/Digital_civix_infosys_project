const router = require("express").Router();
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const auth = require("../middleware/auth");

const ALLOWED_ROLES = ["citizen", "official"];

const normalizeLocation = (s) =>
  String(s || "")
    .trim()
    .replace(/\s+/g, " "); // collapse spaces

const normalizeEmail = (s) => String(s || "").trim().toLowerCase();
const MIN_PASSWORD_LENGTH = 6;

const cookieOptions = () => {
  const sameSite = String(process.env.COOKIE_SAME_SITE || "lax").toLowerCase();
  return {
    httpOnly: true,
    sameSite,
    // SameSite=None requires Secure; production deployments also default to Secure.
    secure: sameSite === "none" || process.env.NODE_ENV === "production",
  };
};

const signToken = (user) =>
  jwt.sign(
    {
      id: user._id,
      role: user.role,
      location: user.location, // already normalized in DB
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "1h" }
  );

const sanitizeUser = (user) => ({
  id: user._id,
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  location: user.location,
  isVerified: user.isVerified,
});

/* ======================
   REGISTER
====================== */
router.post("/register", async (req, res) => {
  try {
    let {
      name,
      email,
      password,
      role,
      location,
      govtIdNumber = "",
      verificationDocument = "",
    } = req.body;

    if (!name || !email || !password || !role || !location) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (!ALLOWED_ROLES.includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }
    if (String(password).length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    // ✅ Normalize inputs (non-breaking)
    name = String(name).trim();
    email = normalizeEmail(email);
    location = normalizeLocation(location);

    const exists = await User.findOne({ email });
    if (exists) {
      return res.status(400).json({ message: "Email already exists" });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const user = await User.create({
      name,
      email,
      passwordHash,
      role,
      location,
      govtIdNumber: String(govtIdNumber || "").trim(),
      verificationDocument: String(verificationDocument || "").trim(),
    });

    const token = signToken(user);

    res.cookie("token", token, cookieOptions());

    res.status(201).json({
      message: "User registered successfully",
      user: sanitizeUser(user),
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ message: err.message });
  }
});

/* ======================
   LOGIN
====================== */
router.post("/login", async (req, res) => {
  try {
    let { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    email = normalizeEmail(email);

    const user = await User.findOne({ email });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    // ✅ Ensure token always contains normalized location
    const token = signToken(user);

    res.cookie("token", token, cookieOptions());

    res.json({
      message: "Login successful",
      user: sanitizeUser(user),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

/* ======================
   SESSION (Milestone-1 REQUIRED)
====================== */
router.get("/me", auth, async (req, res) => {
  const user = await User.findById(req.user.id).select("-passwordHash -resetPasswordTokenHash");
  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }
  return res.json({ user: sanitizeUser(user) });
});

/* ======================
   UPDATE PROFILE
====================== */
router.put("/profile", auth, async (req, res) => {
  try {
    const { name, email, location } = req.body;
    const userId = req.user.id;

    // Validate input
    if (!name || !email || !location) {
      return res.status(400).json({ message: "Name, email, and location are required" });
    }

    // Check if email is already taken by another user
    const existingUser = await User.findOne({ email, _id: { $ne: userId } });
    if (existingUser) {
      return res.status(400).json({ message: "Email already exists" });
    }

    // Normalize location
    const normalizedLocation = normalizeLocation(location);

    // Update user
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        name: String(name).trim(),
        email: normalizeEmail(email),
        location: normalizedLocation,
      },
      { new: true }
    );

    if (!updatedUser) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({
      message: "Profile updated successfully",
      user: sanitizeUser(updatedUser),
    });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ message: err.message });
  }
});

/* ======================
   FORGOT PASSWORD
====================== */
router.post("/forgot-password", async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const user = await User.findOne({ email });

    // Always return generic success message to avoid account enumeration.
    const genericResponse = {
      message: "If the email is registered, a reset link has been generated.",
    };

    if (!user) {
      return res.json(genericResponse);
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    user.resetPasswordTokenHash = tokenHash;
    user.resetPasswordExpiresAt = expiresAt;
    await user.save();

    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const resetUrl = `${frontendUrl}/reset-password?token=${rawToken}`;

    // Only expose the reset URL in local development. Production must deliver it
    // through a trusted email provider instead of returning the token to callers.
    if (process.env.NODE_ENV !== "production") {
      return res.json({ ...genericResponse, resetUrl });
    }

    return res.json(genericResponse);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

/* ======================
   RESET PASSWORD
====================== */
router.post("/reset-password", async (req, res) => {
  try {
    const { token, password, confirmPassword } = req.body || {};
    if (!token || !password) {
      return res.status(400).json({ message: "Token and new password are required" });
    }

    if (String(password).length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ message: "Passwords do not match" });
    }

    const tokenHash = crypto.createHash("sha256").update(String(token)).digest("hex");

    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: "Reset token is invalid or expired" });
    }

    user.passwordHash = String(password);
    user.resetPasswordTokenHash = "";
    user.resetPasswordExpiresAt = null;
    await user.save();

    return res.json({ message: "Password reset successful. Please login." });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

/* ======================
   CHANGE PASSWORD
====================== */
router.put("/change-password", auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Current and new password are required" });
    }
    if (String(newPassword).length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const user = await User.findById(req.user.id);
    if (!user || !(await user.comparePassword(currentPassword))) {
      return res.status(401).json({ message: "Current password is incorrect" });
    }

    user.passwordHash = String(newPassword);
    await user.save();
    return res.json({ message: "Password updated successfully" });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

/* ======================
   DELETE ACCOUNT
====================== */
router.delete("/account", auth, async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.clearCookie("token", cookieOptions());
    return res.json({ message: "Account deleted" });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

/* ======================
   LOGOUT
====================== */
router.post("/logout", (req, res) => {
  res.clearCookie("token", cookieOptions());
  res.json({ message: "Logged out successfully" });
});

module.exports = router;
