import React from "react";
import { NavLink } from "react-router-dom";
import { FaShieldAlt, FaPlane, FaListAlt, FaGamepad, FaChess, FaWallet } from "react-icons/fa";
import { MdDashboard } from "react-icons/md";

const links = [
  { to: "/dashboard", label: "Dashboard", icon: <MdDashboard /> },
  { to: "/insure-flight", label: "Insure Flight", icon: <FaPlane /> },
  { to: "/insured-flights", label: "My Flights", icon: <FaShieldAlt /> },
  { to: "/claims", label: "Claims", icon: <FaListAlt /> },
  { to: "/lucky-spin", label: "Lucky Spin", icon: <FaGamepad /> },
  { to: "/battle-ship", label: "BattleShip", icon: <FaChess /> },
  { to: "/wallet", label: "Wallet", icon: <FaWallet /> },
];

export default function Sidebar() {
  return (
    <aside className="w-64 min-h-screen bg-gray-900 border-r border-gray-800 flex flex-col py-6 px-4">
      <div className="flex items-center space-x-2 mb-10 px-2">
        <div className="w-8 h-8 bg-gradient-to-r from-green-400 to-emerald-500 rounded-lg flex items-center justify-center">
          <span className="text-lg">✈</span>
        </div>
        <span className="text-xl font-bold bg-gradient-to-r from-green-400 to-emerald-500 bg-clip-text text-transparent">
          FlightClaim
        </span>
      </div>
      <nav className="flex flex-col space-y-1">
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                isActive
                  ? "bg-green-500/20 text-green-400 border border-green-500/30"
                  : "text-gray-400 hover:text-white hover:bg-gray-800"
              }`
            }
          >
            <span className="text-lg">{link.icon}</span>
            {link.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
