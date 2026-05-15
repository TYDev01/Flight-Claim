import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { WalletProvider } from "./context/WalletContext";
import Sidebar from "./components/Sidebar";
import WalletButton from "./components/WalletButton";
import Home from "./routes/Home";
import Dashboard from "./routes/Dashboard";
import InsureFlight from "./routes/InsureFlight";
import Claims from "./routes/Claims";
import LuckySpin from "./routes/LuckySpin";
import BattleShip from "./routes/BattleShip";
import Wallet from "./routes/Wallet";

function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-gray-950 text-white">
      <Sidebar />
      <div className="flex-1 flex flex-col">
        <header className="flex justify-end items-center px-6 py-4 border-b border-gray-800/60">
          <WalletButton />
        </header>
        <main className="flex-1 overflow-auto">{children}</main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <WalletProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route
            path="/dashboard"
            element={<AppLayout><Dashboard /></AppLayout>}
          />
          <Route
            path="/insure-flight"
            element={<AppLayout><InsureFlight /></AppLayout>}
          />
          <Route
            path="/claims"
            element={<AppLayout><Claims /></AppLayout>}
          />
          <Route
            path="/lucky-spin"
            element={<AppLayout><LuckySpin /></AppLayout>}
          />
          <Route
            path="/battle-ship"
            element={<AppLayout><BattleShip /></AppLayout>}
          />
          <Route
            path="/wallet"
            element={<AppLayout><Wallet /></AppLayout>}
          />
        </Routes>
      </BrowserRouter>
    </WalletProvider>
  );
}
