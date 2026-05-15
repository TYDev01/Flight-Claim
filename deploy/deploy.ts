import dotenv from "dotenv";
import {
  makeContractDeploy,
  broadcastTransaction,
  AnchorMode,
  PostConditionMode,
  makeContractCall,
  uintCV,
  standardPrincipalCV,
} from "@stacks/transactions";
import { StacksTestnet, StacksMainnet } from "@stacks/network";
import * as fs from "fs";
import * as path from "path";

dotenv.config({ path: path.join(__dirname, "../backend/.env") });

const DEPLOYER_PRIVATE_KEY = process.env.SIGNER_PRIVATE_KEY!;
const STACKS_NETWORK = process.env.STACKS_NETWORK ?? "testnet";
const STACKS_API_URL = process.env.STACKS_API_URL ?? "https://api.testnet.hiro.so";

const network =
  STACKS_NETWORK === "mainnet"
    ? new StacksMainnet({ url: STACKS_API_URL })
    : new StacksTestnet({ url: STACKS_API_URL });

// Oracle signer addresses to register after deployment
const ORACLE_SIGNER_ADDRESSES: string[] = (process.env.ORACLE_SIGNERS ?? "").split(",").filter(Boolean);

const CONTRACTS_DIR = path.join(__dirname, "../contracts");

// Deployment order matters: dependencies first
const DEPLOY_ORDER = [
  "redstone-price-feed",
  "flight-oracle",
  "insured-flights-agency",
  "lucky-spin",
  "battle-ship",
];

async function deployContract(name: string, nonce: number): Promise<{ txid: string; nonce: number }> {
  const clarFile = path.join(CONTRACTS_DIR, `${name}.clar`);
  const code = fs.readFileSync(clarFile, "utf-8");
  console.log(`\nDeploying ${name}...`);

  const tx = await makeContractDeploy({
    contractName: name,
    codeBody: code,
    senderKey: DEPLOYER_PRIVATE_KEY,
    network,
    anchorMode: AnchorMode.Any,
    postConditionMode: PostConditionMode.Allow,
    nonce,
    fee: 100_000, // 0.1 STX fee per deploy
  });

  const result = await broadcastTransaction({ transaction: tx, network });
  if ("error" in result) throw new Error(`Deploy ${name} failed: ${JSON.stringify(result)}`);
  console.log(`  ✓ ${name} → txid: ${result.txid}`);
  return { txid: result.txid, nonce: nonce + 1 };
}

async function addOracleSigner(signerAddress: string, nonce: number): Promise<number> {
  const contractAddress = process.env.FLIGHT_ORACLE_CONTRACT_ADDRESS!;
  const tx = await makeContractCall({
    contractAddress,
    contractName: "flight-oracle",
    functionName: "add-signer",
    functionArgs: [standardPrincipalCV(signerAddress)],
    senderKey: DEPLOYER_PRIVATE_KEY,
    network,
    anchorMode: AnchorMode.Any,
    postConditionMode: PostConditionMode.Allow,
    nonce,
    fee: 10_000,
  });
  const result = await broadcastTransaction({ transaction: tx, network });
  if ("error" in result) throw new Error(`Add signer failed: ${JSON.stringify(result)}`);
  console.log(`  ✓ Added oracle signer ${signerAddress} → txid: ${result.txid}`);
  return nonce + 1;
}

async function main() {
  console.log(`\n=== FlightClaim Deployment ===`);
  console.log(`Network: ${STACKS_NETWORK}`);
  console.log(`API: ${STACKS_API_URL}`);
  console.log(`Contracts: ${DEPLOY_ORDER.join(", ")}\n`);

  let nonce = 0; // In production: fetch current nonce from API

  for (const contractName of DEPLOY_ORDER) {
    const { nonce: newNonce } = await deployContract(contractName, nonce);
    nonce = newNonce;
    // Wait between deploys to avoid nonce collisions
    await sleep(2000);
  }

  // Register oracle signers
  if (ORACLE_SIGNER_ADDRESSES.length > 0) {
    console.log(`\nRegistering ${ORACLE_SIGNER_ADDRESSES.length} oracle signer(s)...`);
    for (const signer of ORACLE_SIGNER_ADDRESSES) {
      nonce = await addOracleSigner(signer, nonce);
      await sleep(1000);
    }
  }

  console.log("\n=== Deployment Complete ===\n");
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

main().catch((err) => {
  console.error("Deployment failed:", err);
  process.exit(1);
});
