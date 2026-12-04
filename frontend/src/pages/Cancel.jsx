import { useNavigate } from "react-router-dom";

function Cancel() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#020617] text-white p-4">
      <div className="bg-[#0f172a] p-6 sm:p-8 rounded-2xl border border-white/10 max-w-md w-full text-center space-y-4">
        <h2 className="text-2xl font-black">Checkout Cancelled</h2>
        <p className="text-sm text-gray-400 leading-relaxed">
          Your demo checkout was cancelled and no order was placed. You can return to your cart or continue browsing.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            onClick={() => navigate("/cart")}
            className="px-5 py-2.5 bg-cyan-600 hover:bg-cyan-500 rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer"
          >
            Return to Cart
          </button>
          <button
            onClick={() => navigate("/products")}
            className="px-5 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer"
          >
            Browse Marketplace
          </button>
        </div>
      </div>
    </div>
  );
}
export default Cancel;
