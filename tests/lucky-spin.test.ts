import { describe, it, expect } from "vitest";
import { Cl, ClarityType } from "@stacks/transactions";
import { initSimnet } from "@hirosystems/clarinet-sdk";

const simnet = await initSimnet();
const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;

const CONTRACT = "lucky-spin";

describe("lucky-spin", () => {
  const validPredictions = Cl.list([
    Cl.uint(1), Cl.uint(5), Cl.uint(10), Cl.uint(15), Cl.uint(20),
  ]);
  const mockCommitment = Cl.buffer(new Uint8Array(32).fill(1));
  const mockSecret = Cl.buffer(new Uint8Array(32).fill(1));
  const stake = 1_000_000; // 1 STX

  it("commit phase stores hash correctly", () => {
    const result = simnet.callPublicFn(
      CONTRACT,
      "commit-spin",
      [mockCommitment, validPredictions, Cl.uint(stake)],
      wallet1
    );
    expect(result.result).toBeOk(Cl.bool(true));

    const commit = simnet.callReadOnlyFn(
      CONTRACT, "get-pending-commit", [Cl.standardPrincipal(wallet1)], wallet1
    );
    expect(commit.result.type).toBe(ClarityType.OptionalSome);
  });

  it("cannot commit twice without revealing", () => {
    simnet.callPublicFn(CONTRACT, "commit-spin", [
      mockCommitment, validPredictions, Cl.uint(stake)
    ], wallet1);

    const result2 = simnet.callPublicFn(CONTRACT, "commit-spin", [
      mockCommitment, validPredictions, Cl.uint(stake)
    ], wallet1);
    expect(result2.result).toBeErr(Cl.uint(434)); // ERR-ALREADY-COMMITTED
  });

  it("cannot reveal before committing", () => {
    const result = simnet.callPublicFn(
      CONTRACT, "reveal-spin", [mockSecret], deployer
    );
    expect(result.result).toBeErr(Cl.uint(435)); // ERR-NOT-COMMITTED
  });

  it("cannot reveal in same block as commit", () => {
    simnet.callPublicFn(CONTRACT, "commit-spin", [
      mockCommitment, validPredictions, Cl.uint(stake)
    ], deployer);

    // Same block reveal — should fail with ERR-TOO-EARLY
    const reveal = simnet.callPublicFn(CONTRACT, "reveal-spin", [mockSecret], deployer);
    expect(reveal.result).toBeErr(Cl.uint(437)); // ERR-TOO-EARLY
  });

  it("rejects predictions out of range", () => {
    const badPredictions = Cl.list([
      Cl.uint(0), Cl.uint(5), Cl.uint(10), Cl.uint(15), Cl.uint(21), // 0 and 21 invalid
    ]);
    const result = simnet.callPublicFn(
      CONTRACT, "commit-spin", [mockCommitment, badPredictions, Cl.uint(stake)], wallet1
    );
    expect(result.result).toBeErr(Cl.uint(433)); // ERR-OUT-OF-RANGE
  });

  it("rejects wrong prediction count", () => {
    const tooFew = Cl.list([Cl.uint(1), Cl.uint(2), Cl.uint(3)]);
    const result = simnet.callPublicFn(
      CONTRACT, "commit-spin", [mockCommitment, tooFew, Cl.uint(stake)], wallet1
    );
    expect(result.result).toBeErr(Cl.uint(432)); // ERR-WRONG-COUNT
  });

  it("rejects stake above max", () => {
    const result = simnet.callPublicFn(
      CONTRACT, "commit-spin", [
        mockCommitment, validPredictions, Cl.uint(3_000_000) // 3 STX > max
      ], wallet1
    );
    expect(result.result).toBeErr(Cl.uint(431)); // ERR-MAX-STAKE
  });

  it("get-unpaid-wins returns 0 for new user", () => {
    const result = simnet.callReadOnlyFn(
      CONTRACT, "get-unpaid-wins", [Cl.standardPrincipal(wallet1)], wallet1
    );
    expect(result.result).toBeUint(0);
  });
});
