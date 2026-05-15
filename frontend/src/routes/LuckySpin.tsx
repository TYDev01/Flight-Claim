import React, { useState } from "react";
import { useLuckySpin } from "../hooks/useLuckySpin";
import { useWallet } from "../context/WalletContext";
import Swal from "sweetalert2";

export default function LuckySpin() {
  const { wallet } = useWallet();
  const { commitSpin, revealSpin, claimWins, loading, error, pendingReveal, hasPendingSecret } =
    useLuckySpin();

  const [predictions, setPredictions] = useState<number[]>([0, 0, 0, 0, 0]);
  const [stake, setStake] = useState(0.5);
  const [stage, setStage] = useState<"commit" | "reveal">(
    hasPendingSecret() ? "reveal" : "commit"
  );

  const updatePrediction = (idx: number, val: number) => {
    const updated = [...predictions];
    updated[idx] = val;
    setPredictions(updated);
  };

  const handleCommit = async () => {
    if (!wallet.connected) {
      Swal.fire("Error", "Connect your wallet first", "error");
      return;
    }
    const stakeAmount = Math.floor(stake * 1_000_000);
    if (predictions.some((p) => p < 1 || p > 20)) {
      Swal.fire("Error", "All 5 predictions must be between 1 and 20", "error");
      return;
    }
    // In production, fetch current block's VRF seed via Stacks API
    // For now use a placeholder; the contract validates the commitment on reveal
    const placeholderVrfSeed = new Uint8Array(32);
    crypto.getRandomValues(placeholderVrfSeed);
    await commitSpin(predictions, stakeAmount, placeholderVrfSeed);
    setStage("reveal");
  };

  const handleReveal = async () => {
    await revealSpin();
    setStage("commit");
    Swal.fire("Done!", "Spin revealed. Check your wallet for winnings!", "success");
  };

  return (
    <div className="p-6 max-w-xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white">Lucky Spin</h1>
      <p className="text-gray-400">
        Pick 5 numbers (1–20), stake up to 2 STX. Match 3 → 5x, Match 4 → 10x, Match 5 → 25x!
      </p>

      {/* Commit Phase */}
      {stage === "commit" && (
        <div className="space-y-5">
          <div>
            <label className="text-sm text-gray-400 mb-2 block">Your 5 Predictions (1–20)</label>
            <div className="flex gap-3 flex-wrap">
              {predictions.map((p, idx) => (
                <input
                  key={idx}
                  type="number"
                  min={1}
                  max={20}
                  className="w-16 h-16 text-center text-xl font-bold bg-gray-800 text-white rounded-xl border border-gray-700 focus:border-green-500 outline-none"
                  value={p || ""}
                  onChange={(e) => updatePrediction(idx, Number(e.target.value))}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm text-gray-400 mb-1 block">Stake (STX)</label>
            <input
              type="number"
              step={0.1}
              min={0.000001}
              max={2}
              className="w-full bg-gray-800 text-white px-4 py-3 rounded-xl border border-gray-700 focus:border-green-500 outline-none"
              value={stake}
              onChange={(e) => setStake(Number(e.target.value))}
            />
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button
            onClick={handleCommit}
            disabled={loading}
            className="w-full bg-gradient-to-r from-purple-500 to-pink-600 text-white py-4 rounded-xl font-semibold text-lg hover:shadow-lg transition-all duration-200 disabled:opacity-50"
          >
            {loading ? "Committing..." : "Spin the Wheel (Commit)"}
          </button>
        </div>
      )}

      {/* Reveal Phase */}
      {stage === "reveal" && (
        <div className="space-y-5">
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-5">
            <p className="text-yellow-400 font-semibold">Pending Reveal</p>
            <p className="text-gray-400 text-sm mt-1">
              Your spin is committed. Wait for the next block (~10s) then click Reveal below.
            </p>
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button
            onClick={handleReveal}
            disabled={loading}
            className="w-full bg-gradient-to-r from-green-400 to-emerald-500 text-black py-4 rounded-xl font-semibold text-lg hover:shadow-lg transition-all duration-200 disabled:opacity-50"
          >
            {loading ? "Revealing..." : "Reveal Spin"}
          </button>

          <button
            onClick={() => setStage("commit")}
            className="w-full text-gray-400 text-sm hover:underline"
          >
            ← Back to Commit
          </button>
        </div>
      )}

      {/* Prize table */}
      <div className="bg-gray-800/60 rounded-2xl p-5 border border-gray-700">
        <h3 className="text-white font-semibold mb-3">Prize Table</h3>
        <div className="space-y-2 text-sm">
          {[
            { label: "Match 3", prize: "5x stake" },
            { label: "Match 4", prize: "10x stake" },
            { label: "Match 5", prize: "25x stake" },
            { label: "Less than 3", prize: "No prize" },
          ].map((row) => (
            <div key={row.label} className="flex justify-between text-gray-300">
              <span>{row.label}</span>
              <span className="text-green-400 font-semibold">{row.prize}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
