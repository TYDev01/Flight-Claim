import { useState, useCallback, useEffect } from "react";
import { showConnect, AppConfig, UserSession } from "@stacks/connect";
import { getSTXBalance } from "../utils/stacksClient";

const appConfig = new AppConfig(["store_write", "publish_data"]);
export const userSession = new UserSession({ appConfig });

interface WalletState {
  connected: boolean;
  address: string | null;
  stxBalance: number;
}

export function useStacksWallet() {
  const [wallet, setWallet] = useState<WalletState>({
    connected: false,
    address: null,
    stxBalance: 0,
  });

  const refreshBalance = useCallback(async (address: string) => {
    try {
      const bal = await getSTXBalance(address);
      setWallet((prev) => ({ ...prev, stxBalance: bal }));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (userSession.isUserSignedIn()) {
      const userData = userSession.loadUserData();
      const address =
        userData.profile?.stxAddress?.testnet ??
        userData.profile?.stxAddress?.mainnet ??
        null;
      if (address) {
        setWallet({ connected: true, address, stxBalance: 0 });
        refreshBalance(address);
      }
    }
  }, [refreshBalance]);

  const connect = useCallback(() => {
    showConnect({
      appDetails: {
        name: "FlightClaim",
        icon: window.location.origin + "/favicon.ico",
      },
      onFinish: () => {
        const userData = userSession.loadUserData();
        const address =
          userData.profile?.stxAddress?.testnet ??
          userData.profile?.stxAddress?.mainnet ??
          null;
        if (address) {
          setWallet({ connected: true, address, stxBalance: 0 });
          refreshBalance(address);
        }
      },
      userSession,
    });
  }, [refreshBalance]);

  const disconnect = useCallback(() => {
    userSession.signUserOut();
    setWallet({ connected: false, address: null, stxBalance: 0 });
  }, []);

  return { wallet, connect, disconnect, refreshBalance };
}
