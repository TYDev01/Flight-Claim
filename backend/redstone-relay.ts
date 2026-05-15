import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { DataPackagesWrapper } from "@redstone-finance/sdk";

dotenv.config();

const PORT = parseInt(process.env.PORT ?? "3001", 10);
const DATA_SERVICE_ID = process.env.REDSTONE_DATA_SERVICE_ID ?? "redstone-main-demo";

const app = express();
app.use(cors());
app.use(express.json());

interface PricePackage {
  timestamp: number;
  price: number;
  entries: Array<{ dataFeedId: string; value: number }>;
  signature: string;
}

let cachedPackage: PricePackage | null = null;
let cacheExpiry = 0;
const CACHE_TTL_MS = 60_000; // 1 minute cache

async function fetchSTXPrice(): Promise<PricePackage> {
  const now = Date.now();
  if (cachedPackage && now < cacheExpiry) return cachedPackage;

  const wrapper = new DataPackagesWrapper({
    dataServiceId: DATA_SERVICE_ID,
    uniqueSignersCount: 3,
    dataFeeds: ["STX"],
  });

  const packages = await wrapper.getDataPackages();
  const pkg = packages["STX"]?.[0];
  if (!pkg) throw new Error("No STX price package returned");

  const result: PricePackage = {
    timestamp: pkg.dataPackage.timestampMilliseconds,
    price: pkg.dataPackage.dataPoints[0].value,
    entries: [
      {
        dataFeedId: "STX",
        value: pkg.dataPackage.dataPoints[0].value,
      },
    ],
    signature: pkg.signature,
  };

  cachedPackage = result;
  cacheExpiry = now + CACHE_TTL_MS;
  return result;
}

// GET /price/stx-usd
// Returns { timestamp, price, entries, signature } ready for on-chain verification
app.get("/price/stx-usd", async (_req, res) => {
  try {
    const pkg = await fetchSTXPrice();
    res.json({ ok: true, data: pkg });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ ok: false, error: message });
  }
});

// GET /health
app.get("/health", (_req, res) => {
  res.json({ ok: true, timestamp: Date.now() });
});

app.listen(PORT, () => {
  console.log(`[${new Date().toISOString()}] RedStone relay running on port ${PORT}`);
});
