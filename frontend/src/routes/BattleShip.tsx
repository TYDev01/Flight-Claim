import React, { useState } from "react";
import { useBattleShip } from "../hooks/useBattleShip";
import { useWallet } from "../context/WalletContext";
import Swal from "sweetalert2";

const BOXES = Array.from({ length: 16 }, (_, i) => i);

export default function BattleShip() {
  const { wallet } = useWallet();
  const { commitDrop, revealDrop, claimWins, loading, error, hasPendingSecret } = useBattleShip();

  const [prediction, setPrediction] = useState<number | null>(null);
  const [stake, setStake] = useState(0.5);
  const [stage, setStage] = useState<"commit" | "reveal">(
    hasPendingSecret() ? "reveal" : "commit"
  );

  const handleCommit = async () => {
    if (!wallet.connected) {
      Swal.fire("Error", "Connect your wallet first", "error");
      return;
    }
    if (prediction === null) {
      Swal.fire("Error", "Select a box (0–15)", "error");
      return;
    }
    const stakeAmount = Math.floor(stake * 1_000_000);
    const placeholderVrfSeed = new Uint8Array(32);
    crypto.getRandomValues(placeholderVrfSeed);
    await commitDrop(prediction, stakeAmount, placeholderVrfSeed);
    setStage("reveal");
  };

  const handleReveal = async () => {
    await revealDrop();
    setStage("commit");
    Swal.fire("Done!", "Drone dropped! Check your wallet.", "success");
  };

  return (
    <div className="p-6 max-w-xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white">BattleShip</h1>
      <p className="text-gray-400">
        Predict which box (0–15) the drone will drop into. Correct prediction doubles your STX!
      </p>

      {stage === "commit" && (
        <div className="space-y-5">
          <div>
            <label className="text-sm text-gray-400 mb-2 block">Select a Box (0–15)</label>
            <div className="grid grid-cols-4 gap-2">
              {BOXES.map((box) => (
                <button
                  key={box}
                  onClick={() => setPrediction(box)}
                  className={`h-16 rounded-xl font-bold text-lg transition-all duration-200 border ${
                    prediction === box
                      ? "bg-blue-500 text-white border-blue-400 shadow-lg shadow-blue-500/30"
                      : "bg-gray-800 text-gray-300 border-gray-700 hover:border-blue-500"
                  }`}
                >
                  {box}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-sm text-gray-400 mb-1 block">Stake (STX, max 2)</label>
            <input
              type="number"
              step={0.1}
              min={0.000001}
              max={2}
              className="w-full bg-gray-800 text-white px-4 py-3 rounded-xl border border-gray-700 focus:border-blue-500 outline-none"
              value={stake}
              onChange={(e) => setStake(Number(e.target.value))}
            />
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button
            onClick={handleCommit}
            disabled={loading || prediction === null}
            className="w-full bg-gradient-to-r from-blue-500 to-cyan-600 text-white py-4 rounded-xl font-semibold text-lg hover:shadow-lg transition-all duration-200 disabled:opacity-50"
          >
            {loading ? "Committing..." : "Drop the Drone (Commit)"}
          </button>
        </div>
      )}

      {stage === "reveal" && (
        <div className="space-y-5">
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-5">
            <p className="text-yellow-400 font-semibold">Drone Launched!</p>
            <p className="text-gray-400 text-sm mt-1">
              Wait one block (~10 seconds), then reveal to see where it landed.
            </p>
          </div>

          {error && <p className="text-red-400 text-sm">{error}</p>}

          <button
            onClick={handleReveal}
            disabled={loading}
            className="w-full bg-gradient-to-r from-green-400 to-emerald-500 text-black py-4 rounded-xl font-semibold text-lg hover:shadow-lg transition-all duration-200 disabled:opacity-50"
          >
            {loading ? "Revealing..." : "Reveal Drop"}
          </button>

          <button
            onClick={() => setStage("commit")}
            className="w-full text-gray-400 text-sm hover:underline"
          >
            ← Back
          </button>
        </div>
      )}

      <div className="bg-gray-800/60 rounded-2xl p-5 border border-gray-700 text-sm text-gray-400">
        <p className="text-white font-semibold mb-2">How it works</p>
        <ul className="list-disc list-inside space-y-1">
          <li>Select a box (0–15) and stake up to 2 STX</li>
          <li>Commit seals your prediction</li>
          <li>Reveal in the next block to resolve the drop</li>
          <li>Correct prediction: 2x your stake</li>
        </ul>
      </div>
    </div>
  );
}
