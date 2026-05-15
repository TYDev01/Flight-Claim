import React from "react";
import { useNavigate } from "react-router-dom";
import { FaShieldAlt, FaCoins, FaRocket, FaClock, FaGlobe, FaWallet } from "react-icons/fa";

const features = [
  { icon: <FaShieldAlt />, title: "Flight Insurance", description: "Get affordable insurance that pays out automatically when delays are detected. No paperwork.", gradient: "from-emerald-500 to-green-600" },
  { icon: <FaCoins />, title: "Easy Claims", description: "Once a delay is confirmed by our oracle network, claim in just a few clicks.", gradient: "from-blue-500 to-cyan-600" },
  { icon: <FaRocket />, title: "STX Token Rewards", description: "Win STX by predicting a lucky number during your claim process.", gradient: "from-purple-500 to-pink-600" },
  { icon: <FaClock />, title: "Real-time Oracle", description: "Multi-signer oracle network monitors your flight every 10 minutes.", gradient: "from-orange-500 to-red-600" },
  { icon: <FaGlobe />, title: "Global Coverage", description: "Available for flights worldwide via AviationStack API.", gradient: "from-indigo-500 to-purple-600" },
  { icon: <FaWallet />, title: "Instant STX Payouts", description: "Compensation delivered directly to your Stacks wallet.", gradient: "from-green-500 to-emerald-600" },
];

export default function Home() {
  const navigate = useNavigate();

  return (
    <div className="bg-gradient-to-br from-gray-900 via-black to-gray-900 text-white min-h-screen font-sans">
      {/* Header */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-black/80 border-b border-gray-800/50">
        <div className="max-w-7xl mx-auto flex justify-between items-center px-6 py-4">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-to-r from-green-400 to-emerald-500 rounded-lg flex items-center justify-center text-lg">✈</div>
            <span className="text-2xl font-bold bg-gradient-to-r from-green-400 to-emerald-500 bg-clip-text text-transparent">FlightClaim</span>
          </div>
          <nav className="hidden md:flex space-x-8 text-sm">
            <a href="#features" className="hover:text-green-400 transition-colors font-medium">Features</a>
            <a href="#games" className="hover:text-green-400 transition-colors font-medium">Games</a>
            <a href="#faq" className="hover:text-green-400 transition-colors font-medium">FAQ</a>
          </nav>
          <button
            onClick={() => navigate("/dashboard")}
            className="bg-gradient-to-r from-green-400 to-emerald-500 text-black px-6 py-2.5 rounded-xl font-semibold text-sm hover:shadow-lg hover:shadow-green-500/25 transition-all"
          >
            Launch App
          </button>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-6 py-24 text-center space-y-6">
        <h1 className="text-5xl lg:text-7xl font-bold leading-tight">
          Flight Delays?{" "}
          <span className="bg-gradient-to-r from-green-400 to-emerald-500 bg-clip-text text-transparent">Get Insured on Stacks</span>
        </h1>
        <p className="text-xl text-gray-300 max-w-2xl mx-auto">
          FlightClaim is built on the Stacks blockchain — Bitcoin's smart contract layer.
          Powered by Clarity contracts, VRF randomness, and a multi-signer oracle for trustless flight verification.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button onClick={() => navigate("/insure-flight")} className="bg-gradient-to-r from-green-400 to-emerald-500 text-black px-8 py-4 rounded-xl font-semibold hover:shadow-lg hover:shadow-green-500/25 transition-all">
            Insure My Flight
          </button>
          <button onClick={() => navigate("/lucky-spin")} className="border-2 border-green-400 text-green-400 px-8 py-4 rounded-xl font-semibold hover:bg-green-400 hover:text-black transition-all">
            Play Games
          </button>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-7xl mx-auto px-6 py-20">
        <h2 className="text-4xl font-bold text-center mb-12">Why FlightClaim on Stacks?</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f, idx) => (
            <div key={idx} className={`bg-gradient-to-br ${f.gradient} p-px rounded-2xl`}>
              <div className="bg-gray-900 rounded-2xl p-6 h-full flex flex-col gap-3">
                <span className="text-3xl text-green-400">{f.icon}</span>
                <h3 className="text-white font-semibold text-lg">{f.title}</h3>
                <p className="text-gray-400 text-sm">{f.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Games section */}
      <section id="games" className="max-w-7xl mx-auto px-6 py-20">
        <h2 className="text-4xl font-bold text-center mb-4">Games Lounge</h2>
        <p className="text-center text-gray-400 mb-12">Win STX while you wait. All games use Bitcoin-anchored VRF + commit-reveal for provable fairness.</p>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-gradient-to-br from-purple-500/10 to-pink-500/10 border border-purple-500/20 rounded-2xl p-8 space-y-3">
            <h3 className="text-2xl font-bold text-white">🎰 Lucky Spin</h3>
            <p className="text-gray-400">Pick 5 numbers (1–20), stake up to 2 STX. Match 3 → 5x, 4 → 10x, 5 → 25x!</p>
            <button onClick={() => navigate("/lucky-spin")} className="bg-purple-500 text-white px-6 py-2.5 rounded-xl font-semibold hover:bg-purple-600 transition-colors">Play Now</button>
          </div>
          <div className="bg-gradient-to-br from-blue-500/10 to-cyan-500/10 border border-blue-500/20 rounded-2xl p-8 space-y-3">
            <h3 className="text-2xl font-bold text-white">🚀 BattleShip</h3>
            <p className="text-gray-400">Predict which box (0–15) a drone drops into. Correct prediction → 2x your STX!</p>
            <button onClick={() => navigate("/battle-ship")} className="bg-blue-500 text-white px-6 py-2.5 rounded-xl font-semibold hover:bg-blue-600 transition-colors">Play Now</button>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-4xl mx-auto px-6 py-20">
        <h2 className="text-4xl font-bold text-center mb-10">FAQ</h2>
        <div className="space-y-4 text-gray-300">
          {[
            { q: "Which wallet do I need?", a: "Any Stacks-compatible wallet such as Leather (formerly Hiro Wallet) or Xverse." },
            { q: "How does the oracle work?", a: "3-of-5 trusted oracle nodes each independently query AviationStack. The contract confirms status only when 3 agree." },
            { q: "What is the 30-minute threshold?", a: "If oracle confirms your flight delayed ≥30 minutes, you become eligible to claim 10% of your ticket price." },
            { q: "Are the games provably fair?", a: "Yes. Both Lucky Spin and BattleShip use Stacks VRF (anchored to Bitcoin) combined with a commit-reveal pattern." },
          ].map((item, idx) => (
            <div key={idx} className="bg-gray-800/60 border border-gray-700 rounded-xl p-5">
              <p className="text-white font-semibold mb-1">{item.q}</p>
              <p className="text-gray-400 text-sm">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="text-center py-8 text-gray-500 text-sm border-t border-gray-800">
        © {new Date().getFullYear()} FlightClaim — Built on Stacks (Bitcoin L2)
      </footer>
    </div>
  );
}
