import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, index: true },
  userEmail: { type: String, required: true },
  userName: { type: String, required: true },
  productName: { type: String, required: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "Inventory" },
  quantity: { type: Number, required: true },
  unitPrice: { type: Number },
  originalPrice: { type: Number },
  discountPercent: { type: Number, default: 0 },
  shippingFee: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true }, // PKR Amount
  paymentMethod: { type: String, required: true },
  transactionId: { type: String, required: true },
  isDemo: { type: Boolean, default: true },
  address: { type: String, required: true },
  status: { type: String, default: "Pending" }, // Pending, Approved, Processing, Shipped, Delivered, Cancelled
  date: { type: Date, default: Date.now },
});

export default mongoose.model("Order", orderSchema);
