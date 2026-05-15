import React, { useState } from "react";
import { useWallet } from "../context/WalletContext";
import { useInsurance } from "../hooks/useInsurance";
import Swal from "sweetalert2";

interface Passenger {
  wallet: string;
  ticketType: string;
  ticketPrice: number;
}

export default function InsureFlight() {
  const { wallet } = useWallet();
  const { insureFlight, loading, error } = useInsurance();

  const [aircraftIcao, setAircraftIcao] = useState("");
  const [flightNo, setFlightNo] = useState("");
  const [oracleFlightId, setOracleFlightId] = useState(0);
  const [oracleRound, setOracleRound] = useState(0);
  const [passengers, setPassengers] = useState<Passenger[]>([
    { wallet: wallet.address ?? "", ticketType: "economy", ticketPrice: 0 },
  ]);

  const addPassenger = () => {
    setPassengers([...passengers, { wallet: "", ticketType: "economy", ticketPrice: 0 }]);
  };

  const updatePassenger = (idx: number, field: keyof Passenger, value: string | number) => {
    const updated = [...passengers];
    updated[idx] = { ...updated[idx], [field]: value };
    setPassengers(updated);
  };

  const totalCostMicroSTX = () => {
    const sum = passengers.reduce((acc, p) => acc + (p.ticketPrice * 10) / 100, 0);
    const base = 1_000_000; // 1 STX base fee
    return Math.floor(sum + base);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wallet.connected) {
      Swal.fire("Error", "Please connect your wallet first", "error");
      return;
    }
    try {
      await insureFlight(
        aircraftIcao,
        flightNo,
        passengers.map((p) => ({
          wallet: p.wallet,
          ticketType: p.ticketType,
          ticketPrice: p.ticketPrice,
        })),
        oracleFlightId,
        oracleRound,
        totalCostMicroSTX()
      );
      Swal.fire("Success", "Flight insurance purchase submitted!", "success");
    } catch (err) {
      Swal.fire("Error", String(err), "error");
    }
  };

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white">Insure a Flight</h1>
      <p className="text-gray-400">
        Purchase flight delay insurance. Premium = 10% of each ticket price + 1 STX base fee.
      </p>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-gray-400 mb-1 block">Aircraft ICAO</label>
            <input
              className="w-full bg-gray-800 text-white px-4 py-3 rounded-xl border border-gray-700 focus:border-green-500 outline-none"
              value={aircraftIcao}
              onChange={(e) => setAircraftIcao(e.target.value)}
              placeholder="e.g. B77W"
              maxLength={10}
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

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm text-gray-400 mb-1 block">Oracle Flight ID</label>
            <input
              type="number"
              className="w-full bg-gray-800 text-white px-4 py-3 rounded-xl border border-gray-700 focus:border-green-500 outline-none"
              value={oracleFlightId}
              onChange={(e) => setOracleFlightId(Number(e.target.value))}
              min={0}
              required
            />
          </div>
          <div>
            <label className="text-sm text-gray-400 mb-1 block">Oracle Round</label>
            <input
              type="number"
              className="w-full bg-gray-800 text-white px-4 py-3 rounded-xl border border-gray-700 focus:border-green-500 outline-none"
              value={oracleRound}
              onChange={(e) => setOracleRound(Number(e.target.value))}
              min={0}
              required
            />
          </div>
        </div>

        {/* Passengers */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-white font-semibold">Passengers</h2>
            <button
              type="button"
              onClick={addPassenger}
              className="text-green-400 text-sm hover:underline"
            >
              + Add Passenger
            </button>
          </div>
          {passengers.map((p, idx) => (
            <div key={idx} className="bg-gray-800/60 rounded-xl p-4 space-y-3 border border-gray-700">
              <p className="text-gray-400 text-xs">Passenger {idx + 1}</p>
              <input
                className="w-full bg-gray-900 text-white px-3 py-2 rounded-lg border border-gray-700 text-sm"
                placeholder="Wallet address (STX)"
                value={p.wallet}
                onChange={(e) => updatePassenger(idx, "wallet", e.target.value)}
                required
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  className="bg-gray-900 text-white px-3 py-2 rounded-lg border border-gray-700 text-sm"
                  value={p.ticketType}
                  onChange={(e) => updatePassenger(idx, "ticketType", e.target.value)}
                >
                  <option value="economy">Economy</option>
                  <option value="business">Business</option>
                  <option value="first">First Class</option>
                </select>
                <input
                  type="number"
                  className="bg-gray-900 text-white px-3 py-2 rounded-lg border border-gray-700 text-sm"
                  placeholder="Ticket price (µSTX)"
                  value={p.ticketPrice || ""}
                  onChange={(e) => updatePassenger(idx, "ticketPrice", Number(e.target.value))}
                  min={0}
                  required
                />
              </div>
            </div>
          ))}
        </div>

        <div className="bg-gray-800/60 rounded-xl p-4 border border-gray-700">
          <p className="text-gray-400 text-sm">Total Premium</p>
          <p className="text-2xl font-bold text-green-400">
            {(totalCostMicroSTX() / 1_000_000).toFixed(6)} STX
          </p>
        </div>

        {error && <p className="text-red-400 text-sm">{error}</p>}

        <button
          type="submit"
          disabled={loading || !wallet.connected}
          className="w-full bg-gradient-to-r from-green-400 to-emerald-500 text-black py-4 rounded-xl font-semibold text-lg hover:shadow-lg hover:shadow-green-500/25 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? "Processing..." : "Purchase Insurance"}
        </button>
      </form>
    </div>
  );
}
