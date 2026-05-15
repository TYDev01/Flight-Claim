import React from "react";
import { useWallet } from "../context/WalletContext";

export default function WalletButton() {
  const { wallet, connect, disconnect } = useWallet();

  const shortAddr = (addr: string) => `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  const stxDisplay = (wallet.stxBalance / 1_000_000).toFixed(4);

  if (!wallet.connected) {
    return (
      <button
        onClick={connect}
        className="bg-gradient-to-r from-green-400 to-emerald-500 text-black px-5 py-2.5 rounded-xl font-semibold text-sm hover:shadow-lg hover:shadow-green-500/25 transition-all duration-200"
      >
        Connect Wallet
      </button>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <div className="bg-gray-800 rounded-xl px-4 py-2 text-sm">
        <span className="text-gray-400 mr-1">STX:</span>
        <span className="text-green-400 font-semibold">{stxDisplay}</span>
      </div>
      <div className="bg-gray-800 rounded-xl px-4 py-2 text-sm text-gray-300">
        {shortAddr(wallet.address!)}
      </div>
      <button
        onClick={disconnect}
        className="text-gray-500 hover:text-red-400 text-sm transition-colors"
      >
        Disconnect
      </button>
    </div>
  );
}
