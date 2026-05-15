import axios from "axios";
import dotenv from "dotenv";
import {
  makeContractCall,
  broadcastTransaction,
  stringAsciiCV,
  uintCV,
  AnchorMode,
  PostConditionMode,
} from "@stacks/transactions";
import { StacksTestnet, StacksMainnet } from "@stacks/network";

dotenv.config();

const AVIATIONSTACK_API_KEY = process.env.AVIATIONSTACK_API_KEY!;
const SIGNER_PRIVATE_KEY = process.env.SIGNER_PRIVATE_KEY!;
const STACKS_NETWORK = process.env.STACKS_NETWORK ?? "testnet";
const STACKS_API_URL = process.env.STACKS_API_URL ?? "https://api.testnet.hiro.so";
const FLIGHT_ORACLE_ADDRESS = process.env.FLIGHT_ORACLE_CONTRACT_ADDRESS!;
const FLIGHT_ORACLE_NAME = process.env.FLIGHT_ORACLE_CONTRACT_NAME ?? "flight-oracle";

const POLL_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_RETRIES = 3;

const network =
  STACKS_NETWORK === "mainnet"
    ? new StacksMainnet({ url: STACKS_API_URL })
    : new StacksTestnet({ url: STACKS_API_URL });

interface FlightData {
  flightId: number;
  round: number;
  flightIata: string;
}

interface AviationStackFlight {
  flight_status: string;
  arrival: {
    delay: number | null;
  };
}

// In production this list is loaded from the contract or a DB
const MONITORED_FLIGHTS: FlightData[] = [];

function log(msg: string, ...args: unknown[]) {
  console.log(`[${new Date().toISOString()}] ${msg}`, ...args);
}

async function fetchFlightData(flightIata: string): Promise<AviationStackFlight | null> {
  try {
    const url = `http://api.aviationstack.com/v1/flights`;
    const { data } = await axios.get(url, {
      params: { access_key: AVIATIONSTACK_API_KEY, flight_iata: flightIata },
      timeout: 10_000,
    });
    if (!data.data || data.data.length === 0) return null;
    return data.data[0] as AviationStackFlight;
  } catch (err) {
    log("AviationStack API error:", err);
    return null;
  }
}

async function submitFlightData(
  flightId: number,
  round: number,
  status: string,
  delayMinutes: number,
  attempt = 1
): Promise<void> {
  try {
    const txOptions = {
      contractAddress: FLIGHT_ORACLE_ADDRESS,
      contractName: FLIGHT_ORACLE_NAME,
      functionName: "submit-flight-data",
      functionArgs: [
        uintCV(flightId),
        uintCV(round),
        stringAsciiCV(status.slice(0, 20)),
        uintCV(delayMinutes),
      ],
      senderKey: SIGNER_PRIVATE_KEY,
      network,
      anchorMode: AnchorMode.Any,
      postConditionMode: PostConditionMode.Allow,
    };

    const tx = await makeContractCall(txOptions);
    const result = await broadcastTransaction({ transaction: tx, network });
    log(`Submitted flight ${flightId} round ${round}: status=${status} delay=${delayMinutes}min txid=${result.txid}`);
  } catch (err) {
    if (attempt < MAX_RETRIES) {
      const backoff = attempt * 2000;
      log(`Retry ${attempt}/${MAX_RETRIES} for flight ${flightId} in ${backoff}ms`);
      await sleep(backoff);
      await submitFlightData(flightId, round, status, delayMinutes, attempt + 1);
    } else {
      log(`Failed to submit flight ${flightId} after ${MAX_RETRIES} attempts:`, err);
    }
  }
}

async function processMonitoredFlights() {
  log(`Processing ${MONITORED_FLIGHTS.length} monitored flights`);
  for (const flight of MONITORED_FLIGHTS) {
    const data = await fetchFlightData(flight.flightIata);
    if (!data) {
      log(`No data for flight ${flight.flightIata}`);
      continue;
    }
    const status = data.flight_status ?? "unknown";
    const delayMinutes = data.arrival?.delay ?? 0;
    await submitFlightData(flight.flightId, flight.round, status, delayMinutes);
    await sleep(500); // rate limit between submissions
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  log("Oracle node started");
  // Initial poll
  await processMonitoredFlights();
  // Recurring poll
  setInterval(async () => {
    await processMonitoredFlights();
  }, POLL_INTERVAL_MS);
}

main().catch((err) => {
  log("Fatal error:", err);
  process.exit(1);
});
