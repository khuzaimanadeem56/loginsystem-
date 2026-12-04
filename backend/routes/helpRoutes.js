import express from "express";
import ChatMessage from "../models/ChatMessage.js";
import connectDB, { isDbConnected } from "../config/db.js";

const router = express.Router();

// Post a new message (from user or admin)
router.post("/message", async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();

    const { userEmail, userName, message, from } = req.body || {};
    if (!userEmail || !message || !String(message).trim()) {
      return res.status(400).json({ error: "Missing fields" });
    }

    const sender = from === "admin" ? "admin" : "user";
    const cleanEmail = String(userEmail).trim();

    // Check if this is the user's first message in the thread before saving
    let isFirstUserMessage = false;
    if (sender === "user") {
      const priorUserCount = await ChatMessage.countDocuments({
        userEmail: cleanEmail,
        from: "user",
      });
      isFirstUserMessage = priorUserCount === 0;
    }

    const msg = new ChatMessage({
      userEmail: cleanEmail,
      userName: userName || (sender === "admin" ? "Admin" : "Guest"),
      message: String(message).trim(),
      from: sender,
    });
    await msg.save();

    // Send a helpful one-time auto-reply on the user's first message without disturbing admin replies
    let autoReply = null;
    if (isFirstUserMessage) {
      autoReply = new ChatMessage({
        userEmail: cleanEmail,
        userName: "Khuzi Support",
        message:
          "Thank you for reaching out! We have received your message and our support team will reply to you shortly.",
        from: "admin",
        createdAt: new Date(Date.now() + 250),
      });
      await autoReply.save();
    }

    res.json({ ok: true, msg, autoReply });
  } catch (err) {
    console.error("Help message save error", err);
    res.status(500).json({ error: "Unable to save message" });
  }
});

// Get messages for a user (query ?email=...)
router.get("/messages", async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const { email } = req.query;
    if (!email) return res.status(400).json({ error: "Missing email" });
    const messages = await ChatMessage.find({ userEmail: email })
      .sort({ createdAt: 1 })
      .lean();
    res.json(messages);
  } catch (err) {
    console.error("Help messages fetch error", err);
    res.status(500).json({ error: "Unable to fetch messages" });
  }
});

// Admin: list all recent threads (grouped by userEmail)
router.get("/threads", async (_req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const threads = await ChatMessage.aggregate([
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$userEmail",
          lastMessage: { $first: "$$ROOT" },
          count: { $sum: 1 },
        },
      },
      { $sort: { "lastMessage.createdAt": -1 } },
    ]);
    res.json(threads);
  } catch (err) {
    console.error("Help threads error", err);
    res.status(500).json({ error: "Unable to fetch threads" });
  }
});

// Admin: get messages for a specific thread
router.get("/thread/:email", async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const email = req.params.email;
    const messages = await ChatMessage.find({ userEmail: email })
      .sort({ createdAt: 1 })
      .lean();
    res.json(messages);
  } catch (err) {
    console.error("Help thread fetch error", err);
    res.status(500).json({ error: "Unable to fetch thread" });
  }
});

export default router;
