import express from "express";
import Order from "../models/Order.js";
import connectDB, { isDbConnected } from "../config/db.js";

const router = express.Router();

// Helper to generate readable sequential Order IDs like ORD-2026-0001
async function generateNextOrderNumber() {
  const year = new Date().getFullYear();
  const count = await Order.countDocuments();
  const seq = String(count + 1).padStart(4, "0");
  return `ORD-${year}-${seq}`;
}

// Create order (called from paymentService / Checkout / Cart)
router.post("/", async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();

    const body = req.body || {};
    const orderNumber = body.orderNumber || (await generateNextOrderNumber());

    const newOrder = new Order({
      ...body,
      orderNumber,
      isDemo: body.isDemo !== undefined ? Boolean(body.isDemo) : true,
      date: body.date ? new Date(body.date) : new Date(),
    });
    await newOrder.save();

    res.status(201).json({
      message: newOrder.isDemo
        ? "Demo order placed successfully (Test Mode)"
        : "Order placed successfully",
      order: newOrder,
    });
  } catch (error) {
    console.error("Order save error:", error);
    res.status(400).json({
      error: error.message || "Unable to save order. Please check your details.",
    });
  }
});

// Get orders for a specific user (?email=...) OR all orders if no email passed
router.get("/", async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const { email } = req.query;
    const filter = email
      ? { userEmail: { $regex: `^${String(email).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } }
      : {};
    const orders = await Order.find(filter).sort({ date: -1 }).lean();
    res.json(orders);
  } catch (error) {
    console.error("Error fetching orders:", error);
    res.status(500).json({ error: "Error fetching orders" });
  }
});

// Admin: fetch all orders
router.get("/admin/all", async (_req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const orders = await Order.find().sort({ date: -1 }).lean();
    res.json(orders);
  } catch (error) {
    console.error("Error fetching all orders:", error);
    res.status(500).json({ error: "Error fetching all orders" });
  }
});

// Get single order by ID
router.get("/:id", async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ error: "Order not found" });
    res.json(order);
  } catch (error) {
    console.error("Error fetching order detail:", error);
    res.status(500).json({ error: "Error fetching order detail" });
  }
});

// Admin: update order status (supports both PUT /orders/status/:id and PUT /orders/:id)
const handleStatusUpdate = async (req, res) => {
  try {
    if (!isDbConnected()) await connectDB();
    const { status } = req.body || {};
    if (!status) {
      return res.status(400).json({ error: "Status is required" });
    }
    const updated = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ error: "Order not found" });
    }
    res.json({
      message: `Order status updated to ${status}`,
      order: updated,
    });
  } catch (error) {
    console.error("Order status update failed:", error);
    res.status(500).json({ error: "Update failed" });
  }
};

router.put("/status/:id", handleStatusUpdate);
router.put("/:id", handleStatusUpdate);

export default router;
