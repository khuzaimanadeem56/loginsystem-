import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, default: "" },
    email: { type: String, required: true, trim: true, lowercase: true },
    password: {
      type: String,
      required: function () {
        return this.authProvider !== "google";
      },
    },

    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },

    authProvider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },
    googleId: { type: String, default: "" },

    gender: { type: String, default: "Not Specified" },
    bio: { type: String, default: "" },
    phone: { type: String, default: "" },
    image: { type: String, default: "" },

    // Password reset fields
    resetPasswordToken: { type: String, default: undefined },
    resetPasswordExpires: { type: Date, default: undefined },

    // Loyalty rewards (real user tracking — starts at 0 for new accounts)
    loyaltyPoints: { type: Number, default: 0 },
    lastRewardClaimedMonth: { type: String, default: "" },
  },
  { collection: "users", timestamps: true }
);

export default mongoose.model("User", userSchema);
