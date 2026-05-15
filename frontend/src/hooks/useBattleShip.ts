import { useCallback, useState } from "react";
import { openContractCall } from "@stacks/connect";
import {
  uintCV,
  bufferCV,
  AnchorMode,
  PostConditionMode,
} from "@stacks/transactions";
import { CONTRACTS, network, getBattleShipCommit } from "../utils/stacksClient";
import {
  generateUserSecret,
  storeSecret,
  loadSecret,
  clearSecret,
  computeCommitment,
} from "../utils/redstoneClient";
import { userSession } from "./useStacksWallet";

const BATTLE_SHIP_SECRET_KEY = "flightclaim_battleship_secret";

export function useBattleShip() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingReveal, setPendingReveal] = useState(false);

  // Step 1: Commit
  const commitDrop = useCallback(async (
    prediction: number,
    stakeAmount: number,
    currentBlockVrfSeed: Uint8Array
  ) => {
    setLoading(true);
    setError(null);
    try {
      const secret = generateUserSecret();
      storeSecret(BATTLE_SHIP_SECRET_KEY, secret);
      const commitment = await computeCommitment(secret, currentBlockVrfSeed);
      await openContractCall({
        contractAddress: CONTRACTS.battleShip.address,
        contractName: CONTRACTS.battleShip.name,
        functionName: "commit-drop",
        functionArgs: [
          bufferCV(Buffer.from(commitment)),
          uintCV(prediction),
          uintCV(stakeAmount),
        ],
        network,
        anchorMode: AnchorMode.Any,
        postConditionMode: PostConditionMode.Allow,
        appDetails: { name: "FlightClaim", icon: "/favicon.ico" },
        userSession,
        onFinish: (data) => {
          console.log("commitDrop tx:", data.txId);
          setPendingReveal(true);
        },
        onCancel: () => {
          clearSecret(BATTLE_SHIP_SECRET_KEY);
          setLoading(false);
        },
      });
    } catch (err) {
      clearSecret(BATTLE_SHIP_SECRET_KEY);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  // Step 2: Reveal
  const revealDrop = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const secret = loadSecret(BATTLE_SHIP_SECRET_KEY);
      if (!secret) throw new Error("No pending drop secret found");
      await openContractCall({
        contractAddress: CONTRACTS.battleShip.address,
        contractName: CONTRACTS.battleShip.name,
        functionName: "reveal-drop",
        functionArgs: [bufferCV(Buffer.from(secret))],
        network,
        anchorMode: AnchorMode.Any,
        postConditionMode: PostConditionMode.Allow,
        appDetails: { name: "FlightClaim", icon: "/favicon.ico" },
        userSession,
        onFinish: (data) => {
          console.log("revealDrop tx:", data.txId);
          clearSecret(BATTLE_SHIP_SECRET_KEY);
          setPendingReveal(false);
        },
        onCancel: () => setLoading(false),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const claimWins = useCallback(async (amount: number) => {
    setLoading(true);
    setError(null);
    try {
      await openContractCall({
        contractAddress: CONTRACTS.battleShip.address,
        contractName: CONTRACTS.battleShip.name,
        functionName: "claim-wins",
        functionArgs: [uintCV(amount)],
        network,
        anchorMode: AnchorMode.Any,
        postConditionMode: PostConditionMode.Allow,
        appDetails: { name: "FlightClaim", icon: "/favicon.ico" },
        userSession,
        onFinish: (data) => console.log("claimWins tx:", data.txId),
        onCancel: () => setLoading(false),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    loading,
    error,
    pendingReveal,
    commitDrop,
    revealDrop,
    claimWins,
    getPendingCommit: getBattleShipCommit,
    hasPendingSecret: () => !!localStorage.getItem(BATTLE_SHIP_SECRET_KEY),
  };
}
