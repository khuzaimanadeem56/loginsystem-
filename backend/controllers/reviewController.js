import Review from "../models/Review.js";
import connectDB, { isDbConnected } from "../config/db.js";

// GET all reviews (optional ?userId=... filter for My Reviews)
export const getReviews = async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const { userId } = req.query;
    const filter = userId ? { userId } : {};
    const reviews = await Review.find(filter).sort({ createdAt: -1 }).lean();
    res.json(reviews);
  } catch (err) {
    console.error("[Get Reviews Error]:", err);
    res.status(500).json({ message: err.message });
  }
};

// POST a review
export const addReview = async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const { userId, name, title, comment, rating } = req.body || {};

    if (!name || !title || !comment || !rating) {
      return res
        .status(400)
        .json({ message: "Please complete all fields and select a rating." });
    }

    const review = await Review.create({
      userId: userId || undefined,
      name: String(name).trim(),
      title: String(title).trim(),
      comment: String(comment).trim(),
      rating: Number(rating),
    });

    res.status(201).json({ message: "Review submitted successfully!", review });
  } catch (err) {
    console.error("[Add Review Error]:", err);
    res.status(500).json({ message: err.message });
  }
};

// DELETE a review (Admin moderation)
export const deleteReview = async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const deleted = await Review.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: "Review not found." });
    }
    res.json({ message: "Review deleted successfully.", id: req.params.id });
  } catch (err) {
    console.error("[Delete Review Error]:", err);
    res.status(500).json({ message: err.message || "Failed to delete review." });
  }
};
