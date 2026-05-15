import React, { useState } from "react";
import { useInsurance } from "../hooks/useInsurance";
import { useWallet } from "../context/WalletContext";
import Swal from "sweetalert2";

export default function Claims() {
  const { wallet } = useWallet();
  const { claimInsurance, loading, error } = useInsurance();

  const [flightId, setFlightId] = useState(0);
  const [flightNo, setFlightNo] = useState("");
  const [predictedNumber, setPredictedNumber] = useState(0);
  const [passengerIndex, setPassengerIndex] = useState(0);
  const [usdcMode, setUsdcMode] = useState(false);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wallet.connected) {
      Swal.fire("Error", "Connect your wallet first", "error");
      return;
    }
    try {
      await claimInsurance(flightId, flightNo, predictedNumber, passengerIndex, usdcMode);
      Swal.fire("Submitted!", "Your claim is being processed.", "success");
    } catch (err) {
      Swal.fire("Error", String(err), "error");
    }
  };

  return (
    <div className="p-6 max-w-xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white">Claim Insurance</h1>
      <p className="text-gray-400">
        If your flight was delayed 30+ minutes, claim your 10% ticket compensation here.
        Optionally predict a number (1–20) to win a 2 STX bonus.
      </p>

      <form onSubmit={handleClaim} className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-gray-400 mb-1 block">Flight ID</label>
            <input
              type="number"
              min={0}
              className="w-full bg-gray-800 text-white px-4 py-3 rounded-xl border border-gray-700 focus:border-green-500 outline-none"
              value={flightId}
              onChange={(e) => setFlightId(Number(e.target.value))}
              required
            />
          </div>
          <div>
            <label className="text-sm text-gray-400 mb-1 block">Flight Number</label>
            <input
              className="w-full bg-gray-800 text-white px-4 py-3 rounded-xl border border-gray-700 focus:border-green-500 outline-none"
              value={flightNo}
              onChange={(e) => setFlightNo(e.target.value)}
              placeholder="e.g. BA2490"
              maxLength={20}
              required
            />
          </div>
        </div>

        <div>
          <label className="text-sm text-gray-400 mb-1 block">
            Prediction Number (0 = skip game, 1–20 = play)
          </label>
          <input
            type="number"
            min={0}
            max={20}
            className="w-full bg-gray-800 text-white px-4 py-3 rounded-xl border border-gray-700 focus:border-green-500 outline-none"
            value={predictedNumber}
            onChange={(e) => setPredictedNumber(Number(e.target.value))}
          />
          <p className="text-xs text-gray-500 mt-1">
            Correct: +2 STX bonus. Wrong: lose 50% of base payout.
          </p>
        </div>

        <div>
          <label className="text-sm text-gray-400 mb-1 block">Passenger Index</label>
          <input
            type="number"
            min={0}
            className="w-full bg-gray-800 text-white px-4 py-3 rounded-xl border border-gray-700 focus:border-green-500 outline-none"
            value={passengerIndex}
            onChange={(e) => setPassengerIndex(Number(e.target.value))}
          />
        </div>

        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            id="usdcMode"
            checked={usdcMode}
            onChange={(e) => setUsdcMode(e.target.checked)}
            className="w-4 h-4 accent-green-500"
          />
          <label htmlFor="usdcMode" className="text-gray-300 text-sm">
            Receive payout in USDCx (if sufficient balance; falls back to STX)
          </label>
        </div>

        {error && <p className="text-red-400 text-sm">{error}</p>}

        <button
          type="submit"
          disabled={loading || !wallet.connected}
          className="w-full bg-gradient-to-r from-green-400 to-emerald-500 text-black py-4 rounded-xl font-semibold text-lg hover:shadow-lg hover:shadow-green-500/25 transition-all duration-200 disabled:opacity-50"
        >
          {loading ? "Processing..." : "Claim Insurance"}
        </button>
      </form>
    </div>
  );
}
