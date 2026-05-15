import React, { useEffect, useState } from "react";
import { useWallet } from "../context/WalletContext";
import { getInsuredFlightsCount, getSTXBalance } from "../utils/stacksClient";
import { Link } from "react-router-dom";
import { FaShieldAlt, FaGamepad, FaChess, FaWallet } from "react-icons/fa";

export default function Dashboard() {
  const { wallet } = useWallet();
  const [flightCount, setFlightCount] = useState<number>(0);

  useEffect(() => {
    getInsuredFlightsCount().then((v) => setFlightCount(Number(v) || 0)).catch(() => {});
  }, []);

  const cards = [
    {
      title: "Insure a Flight",
      description: "Purchase flight delay insurance and protect your journey.",
      to: "/insure-flight",
      icon: <FaShieldAlt className="text-3xl text-green-400" />,
      gradient: "from-green-500/10 to-emerald-500/10",
    },
    {
      title: "Lucky Spin",
      description: "Stake STX and spin to win up to 25x your stake.",
      to: "/lucky-spin",
      icon: <FaGamepad className="text-3xl text-purple-400" />,
      gradient: "from-purple-500/10 to-pink-500/10",
    },
    {
      title: "BattleShip",
      description: "Predict the drone drop box and double your STX.",
      to: "/battle-ship",
      icon: <FaChess className="text-3xl text-blue-400" />,
      gradient: "from-blue-500/10 to-cyan-500/10",
    },
    {
      title: "Wallet",
      description: "View your STX balance and manage your assets.",
      to: "/wallet",
      icon: <FaWallet className="text-3xl text-orange-400" />,
      gradient: "from-orange-500/10 to-yellow-500/10",
    },
  ];

  return (
    <div className="p-6 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">Dashboard</h1>
        <p className="text-gray-400 mt-1">
          {wallet.connected
            ? `Welcome, ${wallet.address?.slice(0, 10)}...`
            : "Connect your wallet to get started"}
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-gray-800/60 rounded-2xl p-5 border border-gray-700">
          <p className="text-gray-400 text-sm">Total Insured Flights</p>
          <p className="text-3xl font-bold text-white mt-1">{flightCount}</p>
        </div>
        <div className="bg-gray-800/60 rounded-2xl p-5 border border-gray-700">
          <p className="text-gray-400 text-sm">Your STX Balance</p>
          <p className="text-3xl font-bold text-green-400 mt-1">
            {wallet.connected
              ? `${(wallet.stxBalance / 1_000_000).toFixed(4)} STX`
              : "—"}
          </p>
        </div>
        <div className="bg-gray-800/60 rounded-2xl p-5 border border-gray-700">
          <p className="text-gray-400 text-sm">Network</p>
          <p className="text-3xl font-bold text-blue-400 mt-1 capitalize">
            {import.meta.env.VITE_STACKS_NETWORK ?? "testnet"}
          </p>
        </div>
      </div>

      {/* Feature cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        {cards.map((card) => (
          <Link
            key={card.to}
            to={card.to}
            className={`bg-gradient-to-br ${card.gradient} border border-gray-700 rounded-2xl p-6 flex flex-col gap-4 hover:scale-105 transition-transform duration-200`}
          >
            {card.icon}
            <div>
              <h3 className="text-white font-semibold text-lg">{card.title}</h3>
              <p className="text-gray-400 text-sm mt-1">{card.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
