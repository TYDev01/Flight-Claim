import { useCallback, useState } from "react";
import { openContractCall } from "@stacks/connect";
import {
  uintCV,
  listCV,
  bufferCV,
  AnchorMode,
  PostConditionMode,
} from "@stacks/transactions";
import { CONTRACTS, network, getLuckySpinCommit } from "../utils/stacksClient";
import {
  generateUserSecret,
  storeSecret,
  loadSecret,
  clearSecret,
  computeCommitment,
} from "../utils/redstoneClient";
import { userSession } from "./useStacksWallet";

const LUCKY_SPIN_SECRET_KEY = "flightclaim_lucky_spin_secret";

export function useLuckySpin() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingReveal, setPendingReveal] = useState(false);

  // Step 1: Commit
  const commitSpin = useCallback(async (
    predictions: number[],
    stakeAmount: number,
    currentBlockVrfSeed: Uint8Array
  ) => {
    setLoading(true);
    setError(null);
    try {
      const secret = generateUserSecret();
      storeSecret(LUCKY_SPIN_SECRET_KEY, secret);
      const commitment = await computeCommitment(secret, currentBlockVrfSeed);
      await openContractCall({
        contractAddress: CONTRACTS.luckySpin.address,
        contractName: CONTRACTS.luckySpin.name,
        functionName: "commit-spin",
        functionArgs: [
          bufferCV(Buffer.from(commitment)),
          listCV(predictions.map((p) => uintCV(p))),
          uintCV(stakeAmount),
        ],
        network,
        anchorMode: AnchorMode.Any,
        postConditionMode: PostConditionMode.Allow,
        appDetails: { name: "FlightClaim", icon: "/favicon.ico" },
        userSession,
        onFinish: (data) => {
          console.log("commitSpin tx:", data.txId);
          setPendingReveal(true);
        },
        onCancel: () => {
          clearSecret(LUCKY_SPIN_SECRET_KEY);
          setLoading(false);
        },
      });
    } catch (err) {
      clearSecret(LUCKY_SPIN_SECRET_KEY);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  // Step 2: Reveal (call after at least 1 block has passed)
  const revealSpin = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const secret = loadSecret(LUCKY_SPIN_SECRET_KEY);
      if (!secret) throw new Error("No pending spin secret found");
      await openContractCall({
        contractAddress: CONTRACTS.luckySpin.address,
        contractName: CONTRACTS.luckySpin.name,
        functionName: "reveal-spin",
        functionArgs: [bufferCV(Buffer.from(secret))],
        network,
        anchorMode: AnchorMode.Any,
        postConditionMode: PostConditionMode.Allow,
        appDetails: { name: "FlightClaim", icon: "/favicon.ico" },
        userSession,
        onFinish: (data) => {
          console.log("revealSpin tx:", data.txId);
          clearSecret(LUCKY_SPIN_SECRET_KEY);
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
        contractAddress: CONTRACTS.luckySpin.address,
        contractName: CONTRACTS.luckySpin.name,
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
    commitSpin,
    revealSpin,
    claimWins,
    getPendingCommit: getLuckySpinCommit,
    hasPendingSecret: () => !!localStorage.getItem(LUCKY_SPIN_SECRET_KEY),
  };
}
