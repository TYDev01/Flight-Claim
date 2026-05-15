import React, { useEffect, useState } from "react";
import { useWallet } from "../context/WalletContext";

const STACKS_API = import.meta.env.VITE_STACKS_NETWORK === "mainnet"
  ? "https://api.hiro.so"
  : "https://api.testnet.hiro.so";

export default function Wallet() {
  const { wallet, connect, refreshBalance } = useWallet();
  const [stxBalance, setStxBalance] = useState<number>(0);

  useEffect(() => {
    if (wallet.address) {
      refreshBalance(wallet.address);
      setStxBalance(wallet.stxBalance);
    }
  }, [wallet.address, wallet.stxBalance, refreshBalance]);

  if (!wallet.connected) {
    return (
      <div className="p-6 flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <p className="text-gray-400 text-lg">Connect your wallet to view balances</p>
        <button
          onClick={connect}
          className="bg-gradient-to-r from-green-400 to-emerald-500 text-black px-8 py-3 rounded-xl font-semibold hover:shadow-lg transition-all"
        >
          Connect Wallet
        </button>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-lg mx-auto space-y-6">
      <h1 className="text-3xl font-bold text-white">Wallet</h1>

      <div className="space-y-3">
        <div className="bg-gray-800/60 border border-gray-700 rounded-2xl p-5">
          <p className="text-gray-400 text-sm mb-1">Address</p>
          <p className="text-white font-mono text-sm break-all">{wallet.address}</p>
        </div>

        <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 border border-green-500/20 rounded-2xl p-5">
          <p className="text-gray-400 text-sm mb-1">STX Balance</p>
          <p className="text-3xl font-bold text-green-400">
            {(wallet.stxBalance / 1_000_000).toFixed(6)} STX
          </p>
        </div>

        <div className="bg-gray-800/60 border border-gray-700 rounded-2xl p-5">
          <p className="text-gray-400 text-sm mb-1">USDCx Balance</p>
          <p className="text-xl font-bold text-white">Coming soon</p>
          <p className="text-gray-500 text-xs mt-1">
            USDCx SIP-010 token integration in progress
          </p>
        </div>
      </div>

      <div className="bg-gray-800/60 border border-gray-700 rounded-2xl p-5 text-sm text-gray-400 space-y-1">
        <p className="text-white font-semibold mb-2">Network Info</p>
        <p>Network: <span className="text-green-400 capitalize">{import.meta.env.VITE_STACKS_NETWORK ?? "testnet"}</span></p>
        <p>API: <span className="text-gray-300">{STACKS_API}</span></p>
      </div>

      <button
        onClick={() => wallet.address && refreshBalance(wallet.address)}
        className="w-full bg-gray-800 text-white py-3 rounded-xl border border-gray-700 hover:border-green-500 transition-colors text-sm"
      >
        Refresh Balance
      </button>
    </div>
  );
}
