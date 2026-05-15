import axios from "axios";

const RELAY_URL = import.meta.env.VITE_REDSTONE_RELAY_URL ?? "http://localhost:3001";

export interface STXPricePackage {
  timestamp: number;
  price: number;
  entries: Array<{ dataFeedId: string; value: number }>;
  signature: string;
}

export async function fetchSTXUSDPrice(): Promise<STXPricePackage> {
  const { data } = await axios.get<{ ok: boolean; data: STXPricePackage }>(
    `${RELAY_URL}/price/stx-usd`
  );
  if (!data.ok) throw new Error("Failed to fetch STX/USD price");
  return data.data;
}

// Generate a cryptographically random 32-byte secret for commit-reveal
export function generateUserSecret(): Uint8Array {
  const secret = new Uint8Array(32);
  crypto.getRandomValues(secret);
  return secret;
}

export function secretToHex(secret: Uint8Array): string {
  return Array.from(secret)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function hexToUint8Array(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

export function storeSecret(key: string, secret: Uint8Array) {
  localStorage.setItem(key, secretToHex(secret));
}

export function loadSecret(key: string): Uint8Array | null {
  const hex = localStorage.getItem(key);
  if (!hex) return null;
  return hexToUint8Array(hex);
}

export function clearSecret(key: string) {
  localStorage.removeItem(key);
}

// Compute sha256(concat(secret, vrfSeed)) for commit-reveal commitment
export async function computeCommitment(
  secret: Uint8Array,
  vrfSeed: Uint8Array
): Promise<Uint8Array> {
  const combined = new Uint8Array(secret.length + vrfSeed.length);
  combined.set(secret, 0);
  combined.set(vrfSeed, secret.length);
  const digest = await crypto.subtle.digest("SHA-256", combined);
  return new Uint8Array(digest);
}
