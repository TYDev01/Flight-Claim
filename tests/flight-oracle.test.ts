import { describe, it, expect } from "vitest";
import { Cl, ClarityType } from "@stacks/transactions";
import { initSimnet } from "@hirosystems/clarinet-sdk";

const simnet = await initSimnet();
const accounts = simnet.getAccounts();
const deployer = accounts.get("deployer")!;
const wallet1 = accounts.get("wallet_1")!;
const wallet2 = accounts.get("wallet_2")!;
const wallet3 = accounts.get("wallet_3")!;
const wallet4 = accounts.get("wallet_4")!;

const CONTRACT = "flight-oracle";

describe("flight-oracle", () => {
  it("deployer is a trusted signer by default", () => {
    const result = simnet.callReadOnlyFn(
      CONTRACT, "is-trusted-signer", [Cl.standardPrincipal(deployer)], deployer
    );
    expect(result.result).toBeBool(true);
  });

  it("non-trusted signer cannot submit data", () => {
    const result = simnet.callPublicFn(
      CONTRACT, "submit-flight-data",
      [Cl.uint(10), Cl.uint(1), Cl.stringAscii("scheduled"), Cl.uint(0)],
      wallet1 // not trusted
    );
    expect(result.result).toBeErr(Cl.uint(403)); // ERR-NOT-TRUSTED
  });

  it("owner can add a signer", () => {
    const result = simnet.callPublicFn(
      CONTRACT, "add-signer", [Cl.standardPrincipal(wallet1)], deployer
    );
    expect(result.result).toBeOk(Cl.bool(true));
    const isTrusted = simnet.callReadOnlyFn(
      CONTRACT, "is-trusted-signer", [Cl.standardPrincipal(wallet1)], deployer
    );
    expect(isTrusted.result).toBeBool(true);
  });

  it("non-owner cannot add a signer", () => {
    const result = simnet.callPublicFn(
      CONTRACT, "add-signer", [Cl.standardPrincipal(wallet2)], wallet1
    );
    expect(result.result).toBeErr(Cl.uint(401)); // ERR-UNAUTHORIZED
  });

  it("returns error if consensus not reached", () => {
    const result = simnet.callReadOnlyFn(
      CONTRACT, "get-verified-flight-status", [Cl.uint(99), Cl.uint(1)], deployer
    );
    expect(result.result).toBeErr(Cl.uint(102)); // ERR-NO-CONSENSUS
  });

  it("returns status when 3 signers agree", () => {
    // Add signers
    simnet.callPublicFn(CONTRACT, "add-signer", [Cl.standardPrincipal(wallet1)], deployer);
    simnet.callPublicFn(CONTRACT, "add-signer", [Cl.standardPrincipal(wallet2)], deployer);

    // Submit from deployer + wallet1 + wallet2
    simnet.callPublicFn(CONTRACT, "submit-flight-data", [
      Cl.uint(5), Cl.uint(1), Cl.stringAscii("delayed"), Cl.uint(45)
    ], deployer);
    simnet.callPublicFn(CONTRACT, "submit-flight-data", [
      Cl.uint(5), Cl.uint(1), Cl.stringAscii("delayed"), Cl.uint(45)
    ], wallet1);
    simnet.callPublicFn(CONTRACT, "submit-flight-data", [
      Cl.uint(5), Cl.uint(1), Cl.stringAscii("delayed"), Cl.uint(45)
    ], wallet2);

    const result = simnet.callReadOnlyFn(
      CONTRACT, "get-verified-flight-status", [Cl.uint(5), Cl.uint(1)], deployer
    );
    expect(result.result.type).toBe(ClarityType.ResponseOk);
  });

  it("does not reach consensus if signers disagree", () => {
    simnet.callPublicFn(CONTRACT, "add-signer", [Cl.standardPrincipal(wallet3)], deployer);
    simnet.callPublicFn(CONTRACT, "add-signer", [Cl.standardPrincipal(wallet4)], deployer);

    // Two say "delayed", one says "scheduled" — only 2 agree, threshold is 3
    simnet.callPublicFn(CONTRACT, "submit-flight-data", [
      Cl.uint(6), Cl.uint(1), Cl.stringAscii("delayed"), Cl.uint(35)
    ], deployer);
    simnet.callPublicFn(CONTRACT, "submit-flight-data", [
      Cl.uint(6), Cl.uint(1), Cl.stringAscii("delayed"), Cl.uint(35)
    ], wallet3);
    simnet.callPublicFn(CONTRACT, "submit-flight-data", [
      Cl.uint(6), Cl.uint(1), Cl.stringAscii("scheduled"), Cl.uint(0) // disagrees
    ], wallet4);

    const result = simnet.callReadOnlyFn(
      CONTRACT, "get-verified-flight-status", [Cl.uint(6), Cl.uint(1)], deployer
    );
    expect(result.result).toBeErr(Cl.uint(102)); // ERR-NO-CONSENSUS
  });

  it("trusted signer cannot submit twice for same flight+round", () => {
    simnet.callPublicFn(CONTRACT, "submit-flight-data", [
      Cl.uint(7), Cl.uint(1), Cl.stringAscii("scheduled"), Cl.uint(0)
    ], deployer);

    const result2 = simnet.callPublicFn(CONTRACT, "submit-flight-data", [
      Cl.uint(7), Cl.uint(1), Cl.stringAscii("scheduled"), Cl.uint(0)
    ], deployer);
    expect(result2.result).toBeErr(Cl.uint(420)); // ERR-ALREADY-SUBMITTED
  });
});
