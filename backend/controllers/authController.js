import User from "../models/User.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { OAuth2Client } from "google-auth-library";
import connectDB, { isDbConnected } from "../config/db.js";
import { uploadToCloudinary, deleteFromCloudinary } from "../config/cloudinary.js";
import {
  isEmailConfigured,
  sendPasswordResetEmail,
} from "../utils/emailService.js";

const ROOT_ADMIN_EMAIL = "khuzi56@gmail.com";

let ephemeralDevJwtSecret = null;

// Strict JWT Secret reader — NEVER uses a hardcoded fallback secret in production
const getJwtSecret = () => {
  const secret = (process.env.JWT_SECRET || process.env.JWT_KEY || "").trim();
  if (secret) return secret;

  const isProd =
    process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
  if (isProd) {
    throw new Error(
      "Server configuration error: JWT_SECRET environment variable is missing. Please set JWT_SECRET in Vercel Project Settings → Environment Variables."
    );
  }

  if (!ephemeralDevJwtSecret) {
    ephemeralDevJwtSecret = crypto.randomBytes(32).toString("hex");
    console.warn(
      "[Auth Warning] JWT_SECRET is not set in local .env — using an ephemeral random secret for this dev session."
    );
  }
  return ephemeralDevJwtSecret;
};

// Generate JWT Helper (rememberMe: 30d vs session: 1d)
const generateToken = (userId, role, rememberMe = true) => {
  return jwt.sign(
    { id: userId, role: role || "user" },
    getJwtSecret(),
    { expiresIn: rememberMe ? "30d" : "1d" }
  );
};

// Strong Password Policy (enforced on backend AND frontend)
export const validatePasswordPolicy = (password) => {
  if (typeof password !== "string" || password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (!/[A-Za-z]/.test(password)) {
    return "Password must include at least one letter (A-Z or a-z).";
  }
  if (!/[0-9]/.test(password)) {
    return "Password must include at least one number (0-9).";
  }
  return null;
};

// Sanitize user document before returning to frontend
const sanitizeUser = (user) => {
  if (!user) return null;
  const u = typeof user.toObject === "function" ? user.toObject() : { ...user };
  const cleanGender =
    !u.gender || u.gender === "undefined" || u.gender === "null"
      ? "Not Specified"
      : u.gender;

  return {
    _id: u._id,
    name: u.name || "User",
    email: u.email,
    role:
      u.role ||
      (String(u.email || "").toLowerCase() === ROOT_ADMIN_EMAIL ? "admin" : "user"),
    gender: cleanGender,
    bio: u.bio && u.bio !== "undefined" ? u.bio : "",
    phone: u.phone && u.phone !== "undefined" ? u.phone : "",
    image: u.image || "",
    authProvider: u.authProvider || "local",
    loyaltyPoints: Number(u.loyaltyPoints) || 0,
    lastRewardClaimedMonth: u.lastRewardClaimedMonth || "",
    createdAt: u.createdAt,
  };
};

// Resolve safe frontend URL for reset links (no hardcoded localhost in production)
const resolveClientOrigin = (req) => {
  const configured = (
    process.env.CLIENT_URL ||
    process.env.FRONTEND_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");

  if (configured && !(process.env.NODE_ENV === "production" && configured.includes("localhost"))) {
    return configured;
  }

  const origin = (req.headers.origin || "").trim().replace(/\/+$/, "");
  if (origin) return origin;

  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const proto = req.headers["x-forwarded-proto"] || (req.secure ? "https" : "http");
  if (host) return `${proto}://${host}`;

  return configured || "";
};

// ==========================================
// REGISTER USER
// ==========================================
export const registerUser = async (req, res) => {
  const { name, email, password, confirmPassword } = req.body || {};

  try {
    if (!isDbConnected()) {
      await connectDB();
    }

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const cleanEmail = String(email).trim().toLowerCase();
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    // Enforce strong password policy on backend
    const passwordError = validatePasswordPolicy(password);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({
        message: "Passwords do not match.",
      });
    }

    const cleanName = name ? String(name).trim() : cleanEmail.split("@")[0];

    const exist = await User.findOne({ email: cleanEmail });
    if (exist) {
      return res.status(400).json({
        message: "User with this email already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const role = cleanEmail === ROOT_ADMIN_EMAIL ? "admin" : "user";

    const user = await User.create({
      name: cleanName,
      email: cleanEmail,
      password: hashedPassword,
      role,
      authProvider: "local",
      gender: "Not Specified",
      bio: "",
      phone: "",
      loyaltyPoints: 0,
    });

    const token = generateToken(user._id, user.role, false);

    return res.status(201).json({
      message: "Registered successfully",
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error("[Register Error]:", error);

    if (error.code === 11000) {
      return res.status(400).json({
        message: "An account with this email already exists.",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: Object.values(error.errors).map((e) => e.message).join(", "),
      });
    }

    if (
      error.name === "MongoServerSelectionError" ||
      error.name === "MongoNetworkError" ||
      error.message?.includes("buffering timed out")
    ) {
      return res.status(503).json({
        message:
          "Database connection error. Please verify MongoDB Atlas Network Access whitelist (0.0.0.0/0) and MONGO_URI.",
      });
    }

    return res.status(500).json({
      message: error.message || "Internal server error during registration.",
    });
  }
};

// ==========================================
// LOGIN USER
// ==========================================
export const loginUser = async (req, res) => {
  const { email, password, rememberMe = false } = req.body || {};

  try {
    if (!isDbConnected()) {
      await connectDB();
    }

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    if (!user.password) {
      return res.status(400).json({
        message:
          "This account was created with Google Sign-In. Please sign in with Google or use Forgot Password to set a password.",
      });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const token = generateToken(user._id, user.role, Boolean(rememberMe));

    return res.status(200).json({
      message: "Login successful",
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error("[Login Error]:", error);

    if (
      error.name === "MongoServerSelectionError" ||
      error.name === "MongoNetworkError" ||
      error.message?.includes("buffering timed out")
    ) {
      return res.status(503).json({
        message:
          "Database connection error. Please verify MongoDB Atlas Network Access whitelist (0.0.0.0/0) and MONGO_URI.",
      });
    }

    return res.status(500).json({
      message: error.message || "Internal server error during login.",
    });
  }
};

// ==========================================
// PUBLIC AUTH CONFIG (RUNTIME GOOGLE CLIENT ID)
// ==========================================
export const getAuthConfig = (req, res) => {
  const googleClientId = (
    process.env.GOOGLE_CLIENT_ID ||
    process.env.VITE_GOOGLE_CLIENT_ID ||
    ""
  ).trim();

  res.setHeader("Cache-Control", "public, max-age=300");
  return res.status(200).json({
    googleEnabled: Boolean(googleClientId),
    googleClientId,
  });
};

// ==========================================
// GOOGLE OAUTH LOGIN / REGISTER
// ==========================================
export const googleAuth = async (req, res) => {
  const { credential, accessToken, rememberMe = true } = req.body || {};

  try {
    if (!isDbConnected()) {
      await connectDB();
    }

    const googleClientId = (
      process.env.GOOGLE_CLIENT_ID ||
      process.env.VITE_GOOGLE_CLIENT_ID ||
      ""
    ).trim();

    if (!credential && !accessToken) {
      return res.status(400).json({
        message: "Google authentication token is missing. Please try again.",
      });
    }

    let googleProfile = null;

    if (credential) {
      if (!googleClientId) {
        return res.status(503).json({
          message:
            "Google OAuth is not configured on the server. Please set GOOGLE_CLIENT_ID in environment variables.",
        });
      }
      const client = new OAuth2Client(googleClientId);
      const ticket = await client.verifyIdToken({
        idToken: credential,
        audience: googleClientId,
      });
      const payload = ticket.getPayload();
      if (!payload || !payload.email) {
        return res.status(401).json({ message: "Unable to verify Google account." });
      }
      if (payload.email_verified === false) {
        return res.status(401).json({ message: "Google email is not verified." });
      }
      googleProfile = {
        googleId: payload.sub,
        email: payload.email.trim().toLowerCase(),
        name: payload.name || payload.email.split("@")[0],
        picture: payload.picture || "",
      };
    } else if (accessToken) {
      // Verify access token audience if GOOGLE_CLIENT_ID is set
      if (googleClientId) {
        const tokenInfoRes = await fetch(
          `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
        );
        if (!tokenInfoRes.ok) {
          return res.status(401).json({
            message: "Google session token is invalid or expired. Please try again.",
          });
        }
        const tokenInfo = await tokenInfoRes.json();
        const aud = tokenInfo.aud || tokenInfo.azp;
        if (aud && aud !== googleClientId) {
          return res.status(401).json({
            message: "Google token audience mismatch. Please check GOOGLE_CLIENT_ID configuration.",
          });
        }
      }

      const userInfoRes = await fetch(
        "https://www.googleapis.com/oauth2/v3/userinfo",
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      if (!userInfoRes.ok) {
        return res.status(401).json({
          message: "Failed to fetch profile from Google. Please try again.",
        });
      }

      const profile = await userInfoRes.json();
      if (!profile || !profile.email) {
        return res.status(401).json({ message: "Google account did not return an email address." });
      }
      if (profile.email_verified === false) {
        return res.status(401).json({ message: "Google email address is not verified." });
      }

      googleProfile = {
        googleId: profile.sub,
        email: profile.email.trim().toLowerCase(),
        name: profile.name || profile.email.split("@")[0],
        picture: profile.picture || "",
      };
    }

    // Find existing user or create a new one
    let user = await User.findOne({ email: googleProfile.email });

    if (user) {
      let changed = false;
      if (!user.googleId) {
        user.googleId = googleProfile.googleId;
        changed = true;
      }
      if (!user.image && googleProfile.picture) {
        user.image = googleProfile.picture;
        changed = true;
      }
      if (!user.name && googleProfile.name) {
        user.name = googleProfile.name;
        changed = true;
      }
      if (changed) {
        await user.save();
      }
    } else {
      const role = googleProfile.email === ROOT_ADMIN_EMAIL ? "admin" : "user";
      user = await User.create({
        name: googleProfile.name,
        email: googleProfile.email,
        googleId: googleProfile.googleId,
        image: googleProfile.picture,
        authProvider: "google",
        role,
        gender: "Not Specified",
        bio: "",
        phone: "",
        loyaltyPoints: 0,
      });
    }

    const token = generateToken(user._id, user.role, Boolean(rememberMe));

    return res.status(200).json({
      message: "Google sign-in successful",
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error("[Google Auth Error]:", error);
    return res.status(401).json({
      message: error.message || "Google authentication failed. Please try again.",
    });
  }
};

// ==========================================
// FORGOT PASSWORD (SEND RESET LINK)
// ==========================================
export const forgotPassword = async (req, res) => {
  const { email } = req.body || {};

  try {
    if (!isDbConnected()) {
      await connectDB();
    }

    if (!email || !String(email).trim()) {
      return res.status(400).json({ message: "Please enter your email address." });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({ message: "Please enter a valid email address." });
    }

    const user = await User.findOne({ email: cleanEmail });
    if (!user) {
      return res.status(404).json({
        message: "No account was found with this email address.",
      });
    }

    // Generate secure 32-byte token (store SHA-256 hash in DB, expire in 30 minutes)
    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    const origin = resolveClientOrigin(req);
    const resetUrl = `${origin}/reset-password/${rawToken}`;

    if (!isEmailConfigured()) {
      return res.status(503).json({
        emailConfigured: false,
        message:
          "Password reset token was created, but the email delivery service is not configured yet. Please ask the site administrator to add RESEND_API_KEY (or SMTP credentials) to the server environment variables.",
      });
    }

    await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl,
    });

    return res.status(200).json({
      emailConfigured: true,
      message:
        "A password reset link has been sent to your email address. Please check your inbox and spam folder (link expires in 30 minutes).",
    });
  } catch (error) {
    console.error("[Forgot Password Error]:", error);
    return res.status(500).json({
      message: error.message || "Failed to process password reset request.",
    });
  }
};

// ==========================================
// VERIFY RESET PASSWORD TOKEN
// ==========================================
export const verifyResetToken = async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();

    const { token } = req.params;
    if (!token) {
      return res.status(400).json({ valid: false, message: "Reset token is missing." });
    }

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        valid: false,
        message: "This password reset link is invalid or has expired. Please request a new one.",
      });
    }

    return res.status(200).json({
      valid: true,
      email: user.email,
    });
  } catch (error) {
    console.error("[Verify Reset Token Error]:", error);
    return res.status(500).json({
      valid: false,
      message: "Unable to verify reset link right now.",
    });
  }
};

// ==========================================
// RESET PASSWORD (SET NEW PASSWORD)
// ==========================================
export const resetPassword = async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();

    const { token } = req.params;
    const { password, confirmPassword } = req.body || {};

    if (!token) {
      return res.status(400).json({ message: "Reset token is required." });
    }

    const passwordError = validatePasswordPolicy(password);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ message: "Passwords do not match." });
    }

    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        message: "This password reset link is invalid or has expired. Please request a new one.",
      });
    }

    user.password = await bcrypt.hash(password, 10);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    return res.status(200).json({
      message: "Your password has been reset successfully. You can now sign in.",
    });
  } catch (error) {
    console.error("[Reset Password Error]:", error);
    return res.status(500).json({
      message: error.message || "Failed to reset password.",
    });
  }
};

// ==========================================
// CHANGE PASSWORD (FROM SETTINGS)
// ==========================================
export const changePassword = async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const { currentPassword, newPassword, confirmPassword } = req.body || {};

    const passwordError = validatePasswordPolicy(newPassword);
    if (passwordError) {
      return res.status(400).json({ message: passwordError });
    }
    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({ message: "New passwords do not match." });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    if (user.password) {
      if (!currentPassword) {
        return res.status(400).json({ message: "Current password is required." });
      }
      const match = await bcrypt.compare(currentPassword, user.password);
      if (!match) {
        return res.status(400).json({ message: "Current password is incorrect." });
      }
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    return res.json({ message: "Password updated successfully." });
  } catch (error) {
    console.error("[Change Password Error]:", error);
    return res.status(500).json({ message: error.message || "Failed to update password." });
  }
};

// ==========================================
// GET PROFILE
// ==========================================
export const getProfile = async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const user = await User.findById(req.params.id).select(
      "-password -resetPasswordToken -resetPasswordExpires"
    );
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }
    res.json(sanitizeUser(user));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ==========================================
// UPDATE PROFILE
// ==========================================
export const updateProfile = async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const { name, gender, bio, phone } = req.body || {};
    const updateData = {};
    if (name !== undefined && name !== "undefined") updateData.name = String(name).trim();
    if (gender !== undefined) {
      const cleanGender = String(gender || "").trim();
      updateData.gender =
        !cleanGender || cleanGender === "undefined" || cleanGender === "null"
          ? "Not Specified"
          : cleanGender;
    }
    if (bio !== undefined) {
      updateData.bio = bio === "undefined" || bio === "null" ? "" : String(bio);
    }
    if (phone !== undefined) {
      updateData.phone = phone === "undefined" || phone === "null" ? "" : String(phone);
    }

    if (req.file) {
      const uploadResult = await uploadToCloudinary(req.file.buffer, {
        folder: "profiles",
        filename: req.file.originalname,
        mimetype: req.file.mimetype,
      });

      try {
        const existingUser = await User.findById(req.params.id);
        if (existingUser?.image && existingUser.image.includes("cloudinary.com")) {
          deleteFromCloudinary(existingUser.image).catch(() => { });
        }
      } catch {
        // Non-fatal
      }

      updateData.image = uploadResult.secure_url || uploadResult.url;
    }

    const user = await User.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
    }).select("-password -resetPasswordToken -resetPasswordExpires");

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    return res.json({
      message: "Profile updated successfully",
      user: sanitizeUser(user),
    });
  } catch (error) {
    console.error("[Update Profile Error]:", error);
    return res.status(500).json({
      message: error.message || "Failed to update profile.",
    });
  }
};

// ==========================================
// CLAIM MONTHLY REWARD (REAL POINTS PERSISTENCE)
// ==========================================
export const claimMonthlyReward = async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    if (user.lastRewardClaimedMonth === currentMonthKey) {
      return res.status(400).json({
        alreadyClaimed: true,
        loyaltyPoints: Number(user.loyaltyPoints) || 0,
        message: "You have already claimed your monthly reward for this month.",
      });
    }

    const REWARD_POINTS = 100;
    user.loyaltyPoints = (Number(user.loyaltyPoints) || 0) + REWARD_POINTS;
    user.lastRewardClaimedMonth = currentMonthKey;
    await user.save();

    return res.json({
      claimed: true,
      pointsAdded: REWARD_POINTS,
      loyaltyPoints: user.loyaltyPoints,
      user: sanitizeUser(user),
      message: `Success! +${REWARD_POINTS} loyalty points added to your account.`,
    });
  } catch (error) {
    console.error("[Claim Reward Error]:", error);
    return res.status(500).json({ message: error.message || "Failed to claim reward." });
  }
};

// ==========================================
// ADMIN: GET ALL USERS
// ==========================================
export const getAllUsers = async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const users = await User.find()
      .select("-password -resetPasswordToken -resetPasswordExpires")
      .sort({ createdAt: -1 })
      .lean();
    res.json(users.map(sanitizeUser));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ==========================================
// ADMIN: UPDATE USER (INCLUDING ROLE)
// ==========================================
export const adminUpdateUser = async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const { name, email, phone, gender, bio, role } = req.body || {};

    const updateData = {};
    if (name !== undefined) updateData.name = String(name).trim();
    if (email !== undefined) updateData.email = String(email).trim().toLowerCase();
    if (phone !== undefined) updateData.phone = String(phone || "").trim();
    if (gender !== undefined) {
      const g = String(gender || "").trim();
      updateData.gender = !g || g === "undefined" ? "Not Specified" : g;
    }
    if (bio !== undefined) updateData.bio = String(bio || "");
    if (role !== undefined && ["user", "admin"].includes(role)) {
      updateData.role = role;
    }

    const user = await User.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
    }).select("-password -resetPasswordToken -resetPasswordExpires");

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    res.json({
      message: "User updated successfully",
      user: sanitizeUser(user),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ==========================================
// ADMIN: DELETE USER
// ==========================================
export const deleteUser = async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    await User.findByIdAndDelete(req.params.id);

    res.json({
      message: "User deleted successfully",
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
