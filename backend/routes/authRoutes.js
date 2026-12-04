import express from "express";
import { upload, handleUpload } from "../config/cloudinary.js";

import {
  registerUser,
  loginUser,
  getAuthConfig,
  googleAuth,
  forgotPassword,
  verifyResetToken,
  resetPassword,
  changePassword,
  claimMonthlyReward,
  getProfile,
  updateProfile,
  getAllUsers,
  adminUpdateUser,
  deleteUser,
} from "../controllers/authController.js";

const router = express.Router();

router.get("/config", getAuthConfig);
router.post("/register", registerUser);
router.post("/login", loginUser);
router.post("/google", googleAuth);

router.post("/forgot-password", forgotPassword);
router.get("/reset-password/:token", verifyResetToken);
router.post("/reset-password/:token", resetPassword);
router.put("/change-password/:id", changePassword);
router.post("/claim-reward/:id", claimMonthlyReward);

router.get("/profile/:id", getProfile);
router.put("/profile/:id", handleUpload(upload.single("image")), updateProfile);

// ADMIN – ALL USERS
router.get("/users", getAllUsers);
router.put("/users/:id", adminUpdateUser);
router.delete("/users/:id", deleteUser);

export default router;
