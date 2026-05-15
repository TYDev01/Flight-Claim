import { useCallback, useState } from "react";
import { openContractCall } from "@stacks/connect";
import {
  uintCV,
  stringAsciiCV,
  listCV,
  tupleCV,
  standardPrincipalCV,
  boolCV,
  bufferCV,
  AnchorMode,
  PostConditionMode,
} from "@stacks/transactions";
import { CONTRACTS, network, getFlightDetails, canClaim, getInsuredFlightsCount } from "../utils/stacksClient";
import { fetchSTXUSDPrice } from "../utils/redstoneClient";
import { userSession } from "./useStacksWallet";

interface Passenger {
  wallet: string;
  ticketType: string;
  ticketPrice: number;
}

export function useInsurance() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const insureFlight = useCallback(async (
    aircraftIcao: string,
    flightNo: string,
    passengers: Passenger[],
    oracleFlightId: number,
    oracleRound: number,
    totalCostMicroSTX: number
  ) => {
    setLoading(true);
    setError(null);
    try {
      // Fetch signed RedStone price package and attach to call
      const pricePackage = await fetchSTXUSDPrice();
      const passengersCV = listCV(
        passengers.map((p) =>
          tupleCV({
            wallet: standardPrincipalCV(p.wallet),
            "ticket-type": stringAsciiCV(p.ticketType.slice(0, 30)),
            "ticket-price": uintCV(p.ticketPrice),
          })
        )
      );
      await openContractCall({
        contractAddress: CONTRACTS.insuredFlights.address,
        contractName: CONTRACTS.insuredFlights.name,
        functionName: "insure-flight",
        functionArgs: [
          stringAsciiCV(aircraftIcao.slice(0, 10)),
          stringAsciiCV(flightNo.slice(0, 20)),
          passengersCV,
          uintCV(oracleFlightId),
          uintCV(oracleRound),
          uintCV(totalCostMicroSTX),
        ],
        network,
        anchorMode: AnchorMode.Any,
        postConditionMode: PostConditionMode.Allow,
        appDetails: { name: "FlightClaim", icon: "/favicon.ico" },
        userSession,
        onFinish: (data) => {
          console.log("insureFlight tx:", data.txId);
        },
        onCancel: () => setLoading(false),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const checkFlightDelay = useCallback(async (
    flightId: number,
    oracleRound: number
  ) => {
    setLoading(true);
    setError(null);
    try {
      await openContractCall({
        contractAddress: CONTRACTS.insuredFlights.address,
        contractName: CONTRACTS.insuredFlights.name,
        functionName: "check-flight-delay",
        functionArgs: [uintCV(flightId), uintCV(oracleRound)],
        network,
        anchorMode: AnchorMode.Any,
        postConditionMode: PostConditionMode.Allow,
        appDetails: { name: "FlightClaim", icon: "/favicon.ico" },
        userSession,
        onFinish: (data) => console.log("checkFlightDelay tx:", data.txId),
        onCancel: () => setLoading(false),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const claimInsurance = useCallback(async (
    flightId: number,
    flightNo: string,
    predictedNumber: number,
    passengerIndex: number,
    usdcMode: boolean
  ) => {
    setLoading(true);
    setError(null);
    try {
      await openContractCall({
        contractAddress: CONTRACTS.insuredFlights.address,
        contractName: CONTRACTS.insuredFlights.name,
        functionName: "claim-insurance",
        functionArgs: [
          uintCV(flightId),
          stringAsciiCV(flightNo.slice(0, 20)),
          uintCV(predictedNumber),
          uintCV(passengerIndex),
          boolCV(usdcMode),
        ],
        network,
        anchorMode: AnchorMode.Any,
        postConditionMode: PostConditionMode.Allow,
        appDetails: { name: "FlightClaim", icon: "/favicon.ico" },
        userSession,
        onFinish: (data) => console.log("claimInsurance tx:", data.txId),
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
    insureFlight,
    checkFlightDelay,
    claimInsurance,
    getFlightDetails,
    canClaim,
    getInsuredFlightsCount,
  };
}
