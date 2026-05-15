import { describe, it, expect } from "vitest";
import { Cl, ClarityType } from "@stacks/transactions";
import { initSimnet } from "@hirosystems/clarinet-sdk";

const simnet = await initSimnet();
const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;

const CONTRACT = "battle-ship";

describe("battle-ship", () => {
  const mockCommitment = Cl.buffer(new Uint8Array(32).fill(2));
  const mockSecret = Cl.buffer(new Uint8Array(32).fill(2));
  const stake = 1_000_000; // 1 STX

  it("commit-drop stores the pending commit", () => {
    const result = simnet.callPublicFn(
      CONTRACT, "commit-drop",
      [mockCommitment, Cl.uint(7), Cl.uint(stake)],
      wallet1
    );
    expect(result.result).toBeOk(Cl.bool(true));

    const commit = simnet.callReadOnlyFn(
      CONTRACT, "get-pending-commit", [Cl.standardPrincipal(wallet1)], wallet1
    );
    expect(commit.result.type).toBe(ClarityType.OptionalSome);
  });

  it("cannot commit twice without revealing", () => {
    simnet.callPublicFn(CONTRACT, "commit-drop", [mockCommitment, Cl.uint(7), Cl.uint(stake)], wallet1);
    const result2 = simnet.callPublicFn(CONTRACT, "commit-drop", [mockCommitment, Cl.uint(3), Cl.uint(stake)], wallet1);
    expect(result2.result).toBeErr(Cl.uint(453)); // ERR-ALREADY-COMMITTED
  });

  it("cannot reveal without committing first", () => {
    const result = simnet.callPublicFn(CONTRACT, "reveal-drop", [mockSecret], deployer);
    expect(result.result).toBeErr(Cl.uint(454)); // ERR-NOT-COMMITTED
  });

  it("cannot reveal in same block as commit", () => {
    simnet.callPublicFn(CONTRACT, "commit-drop", [mockCommitment, Cl.uint(5), Cl.uint(stake)], deployer);
    const reveal = simnet.callPublicFn(CONTRACT, "reveal-drop", [mockSecret], deployer);
    expect(reveal.result).toBeErr(Cl.uint(456)); // ERR-TOO-EARLY
  });

  it("rejects prediction out of range (>15)", () => {
    const result = simnet.callPublicFn(
      CONTRACT, "commit-drop", [mockCommitment, Cl.uint(16), Cl.uint(stake)], wallet1
    );
    expect(result.result).toBeErr(Cl.uint(452)); // ERR-OUT-OF-RANGE
  });

  it("rejects stake above max (2 STX)", () => {
    const result = simnet.callPublicFn(
      CONTRACT, "commit-drop", [mockCommitment, Cl.uint(7), Cl.uint(3_000_000)], wallet1
    );
    expect(result.result).toBeErr(Cl.uint(451)); // ERR-MAX-STAKE
  });

  it("get-unpaid-wins returns 0 for new user", () => {
    const result = simnet.callReadOnlyFn(
      CONTRACT, "get-unpaid-wins", [Cl.standardPrincipal(wallet1)], wallet1
    );
    expect(result.result).toBeUint(0);
  });

  it("get-battle-count returns 0 initially", () => {
    const result = simnet.callReadOnlyFn(
      CONTRACT, "get-battle-count", [Cl.standardPrincipal(wallet1)], wallet1
    );
    expect(result.result).toBeUint(0);
  });
});
