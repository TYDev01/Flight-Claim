import React, { createContext, useContext } from "react";
import { useStacksWallet } from "../hooks/useStacksWallet";

interface WalletContextType {
  wallet: { connected: boolean; address: string | null; stxBalance: number };
  connect: () => void;
  disconnect: () => void;
  refreshBalance: (address: string) => Promise<void>;
}

const WalletContext = createContext<WalletContextType | null>(null);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const walletState = useStacksWallet();
  return (
    <WalletContext.Provider value={walletState}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error("useWallet must be used within WalletProvider");
  return ctx;
}
