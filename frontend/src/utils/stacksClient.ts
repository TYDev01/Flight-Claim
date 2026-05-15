import {
  StacksTestnet,
  StacksMainnet,
  StacksNetwork,
} from "@stacks/network";
import {
  callReadOnlyFunction,
  cvToValue,
  ClarityValue,
  standardPrincipalCV,
  uintCV,
  stringAsciiCV,
  contractPrincipalCV,
} from "@stacks/transactions";

const NETWORK_ENV = import.meta.env.VITE_STACKS_NETWORK ?? "testnet";
const CONTRACT_ADDRESS =
  import.meta.env.VITE_CONTRACT_ADDRESS ?? "STDBEG5X8XD50SPM1JJH0E5CTXGDV5NJTJTTH7YB";

export const network: StacksNetwork =
  NETWORK_ENV === "mainnet" ? new StacksMainnet() : new StacksTestnet();

export const CONTRACTS = {
  insuredFlights: {
    address: CONTRACT_ADDRESS,
    name: "insured-flights-agency",
  },
  luckySpin: {
    address: CONTRACT_ADDRESS,
    name: "lucky-spin",
  },
  battleShip: {
    address: CONTRACT_ADDRESS,
    name: "battle-ship",
  },
  flightOracle: {
    address: CONTRACT_ADDRESS,
    name: "flight-oracle",
  },
  redstoneFeed: {
    address: CONTRACT_ADDRESS,
    name: "redstone-price-feed",
  },
};

export async function readOnly(
  contractAddress: string,
  contractName: string,
  functionName: string,
  functionArgs: ClarityValue[],
  senderAddress?: string
): Promise<unknown> {
  const result = await callReadOnlyFunction({
    contractAddress,
    contractName,
    functionName,
    functionArgs,
    network,
    senderAddress: senderAddress ?? contractAddress,
  });
  return cvToValue(result);
}

export async function getSTXBalance(address: string): Promise<number> {
  const url = `${NETWORK_ENV === "mainnet"
    ? "https://api.hiro.so"
    : "https://api.testnet.hiro.so"}/v2/accounts/${address}`;
  const res = await fetch(url);
  const data = await res.json();
  return parseInt(data.balance ?? "0", 16);
}

export async function getFlightDetails(flightId: number) {
  return readOnly(
    CONTRACTS.insuredFlights.address,
    CONTRACTS.insuredFlights.name,
    "get-flight",
    [uintCV(flightId)]
  );
}

export async function canClaim(flightId: number, wallet: string) {
  return readOnly(
    CONTRACTS.insuredFlights.address,
    CONTRACTS.insuredFlights.name,
    "can-claim",
    [uintCV(flightId), standardPrincipalCV(wallet)]
  );
}

export async function getInsuredFlightsCount() {
  return readOnly(
    CONTRACTS.insuredFlights.address,
    CONTRACTS.insuredFlights.name,
    "get-insured-flights-count",
    []
  );
}

export async function getOracleFlightStatus(flightId: number, round: number) {
  return readOnly(
    CONTRACTS.flightOracle.address,
    CONTRACTS.flightOracle.name,
    "get-verified-flight-status",
    [uintCV(flightId), uintCV(round)]
  );
}

export async function getLuckySpinCommit(player: string) {
  return readOnly(
    CONTRACTS.luckySpin.address,
    CONTRACTS.luckySpin.name,
    "get-pending-commit",
    [standardPrincipalCV(player)]
  );
}

export async function getBattleShipCommit(player: string) {
  return readOnly(
    CONTRACTS.battleShip.address,
    CONTRACTS.battleShip.name,
    "get-pending-commit",
    [standardPrincipalCV(player)]
  );
}

export { uintCV, stringAsciiCV, standardPrincipalCV, contractPrincipalCV };
