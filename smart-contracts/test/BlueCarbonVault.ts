import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { network } from "hardhat";
import { parseEther } from "viem";

describe("BlueCarbonVault", async () => {
  const { viem } = await network.connect();
  const publicClient = await viem.getPublicClient();
  const [owner, oracle, sponsor, stewardTreasury, attacker] =
    await viem.getWalletClients();

  const DIVIDEND_AMOUNT = parseEther("1.0");
  const COOLDOWN_SECONDS = 60n; // Short cooldown for unit tests

  async function deployFixture() {
    const vault = await viem.deployContract("BlueCarbonVault", [
      owner.account.address,
      oracle.account.address,
      stewardTreasury.account.address,
      DIVIDEND_AMOUNT,
      COOLDOWN_SECONDS,
    ]);
    return { vault };
  }

  it("records corporate ESG sponsorships accurately", async () => {
    const { vault } = await deployFixture();
    const depositAmount = parseEther("2.5");

    const hash = await vault.write.depositSponsorship({
      account: sponsor.account,
      value: depositAmount,
    });
    await publicClient.waitForTransactionReceipt({ hash });

    assert.equal(await vault.read.getVaultBalance(), depositAmount);
    assert.equal(await vault.read.totalSponsored(), depositAmount);
    assert.equal(
      await vault.read.sponsorContributions([sponsor.account.address]),
      depositAmount,
    );
  });

  it("rejects telemetry submissions from unauthorized callers", async () => {
    const { vault } = await deployFixture();

    await assert.rejects(async () => {
      await vault.write.submitTelemetry([1798326006n, 1237447n, 6864n, true], {
        account: attacker.account,
      });
    }, /UnauthorizedOracle/);
  });

  it("disburses dividend when satellite telemetry verifies zero net loss", async () => {
    const { vault } = await deployFixture();

    await vault.write.depositSponsorship({
      account: sponsor.account,
      value: parseEther("3.0"),
    });

    // Matches actual output from /api/v1/oracle-payload (Module 1)
    await vault.write.submitTelemetry([1798326006n, 1237447n, 6864n, true], {
      account: oracle.account,
    });

    const beforeBalance = await publicClient.getBalance({
      address: stewardTreasury.account.address,
    });

    const txHash = await vault.write.disburseDividend({
      account: owner.account,
    });
    await publicClient.waitForTransactionReceipt({ hash: txHash });

    const afterBalance = await publicClient.getBalance({
      address: stewardTreasury.account.address,
    });

    assert.equal(afterBalance - beforeBalance, DIVIDEND_AMOUNT);
    assert.equal(await vault.read.totalDisbursed(), DIVIDEND_AMOUNT);
    assert.equal(await vault.read.getVaultBalance(), parseEther("2.0"));
  });

  it("blocks dividend release when encroachment / canopy loss is detected", async () => {
    const { vault } = await deployFixture();

    await vault.write.depositSponsorship({
      account: sponsor.account,
      value: parseEther("2.0"),
    });

    await vault.write.submitTelemetry([1798326050n, 1185000n, 5910n, false], {
      account: oracle.account,
    });

    await assert.rejects(async () => {
      await vault.write.disburseDividend({ account: owner.account });
    }, /CanopyLossDetected/);
  });
});
