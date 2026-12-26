// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title BlueCarbonVault
 * @notice Telemetry-gated escrow vault for Project MANGRO-CARBON
 *         (Jaro Floodway & Brgy. Hinactacan / Brgy. Bito-on Delta, Iloilo City).
 * @dev Corporate ESG sponsors deposit POL/ETH conservation funds. Quarterly
 *      conservation dividends are released to the coastal fisherfolk steward
 *      treasury ONLY when the authorized satellite oracle attests
 *      zeroNetLossVerified == true.
 */
contract BlueCarbonVault is Ownable, ReentrancyGuard {
    // ── Custom Errors ────────────────────────────────────────────────────────
    error ZeroDeposit();
    error InvalidAddress();
    error UnauthorizedOracle();
    error StaleTelemetry(uint64 providedTimestamp, uint64 lastTimestamp);
    error CanopyLossDetected();
    error InsufficientVaultBalance(uint256 requested, uint256 available);
    error PayoutIntervalNotReached(uint256 nextAllowedTime);
    error TransferFailed();

    // ── Data Structures (mirrors /api/v1/oracle-payload) ─────────────────────
    struct TelemetryAttestation {
        uint64 reportTimestamp;       // Unix timestamp from satellite engine
        uint256 totalCo2eTonsScaled;  // CO2e metric tons * 100
        uint256 meanNdviScaled;       // Mean NDVI * 10000
        bool zeroNetLossVerified;     // True iff encroachment_alert_count == 0
    }

    // ── State Variables ──────────────────────────────────────────────────────
    address public oracle;
    address public stewardTreasury;
    uint256 public quarterlyDividendAmount;
    uint256 public payoutCooldown; // e.g., 90 days in production, configurable for demo
    uint256 public lastPayoutTimestamp;
    uint256 public totalSponsored;
    uint256 public totalDisbursed;

    TelemetryAttestation public latestAttestation;

    mapping(address => uint256) public sponsorContributions;

    // ── Events ───────────────────────────────────────────────────────────────
    event SponsorDeposited(address indexed sponsor, uint256 amount, uint256 totalContribution);
    event TelemetryRecorded(
        uint64 indexed reportTimestamp,
        uint256 totalCo2eTonsScaled,
        uint256 meanNdviScaled,
        bool zeroNetLossVerified
    );
    event DividendDisbursed(
        address indexed treasury,
        uint256 amount,
        uint64 attestedTimestamp,
        uint256 totalDisbursed
    );
    event OracleUpdated(address indexed previousOracle, address indexed newOracle);
    event StewardTreasuryUpdated(address indexed previousTreasury, address indexed newTreasury);
    event PayoutTermsUpdated(uint256 dividendAmount, uint256 cooldownSeconds);

    // ── Modifiers ────────────────────────────────────────────────────────────
    modifier onlyOracle() {
        if (msg.sender != oracle) revert UnauthorizedOracle();
        _;
    }

    // ── Constructor ──────────────────────────────────────────────────────────
    constructor(
        address initialOwner,
        address initialOracle,
        address initialStewardTreasury,
        uint256 initialDividendAmount,
        uint256 initialCooldownSeconds
    ) Ownable(initialOwner) {
        if (initialOracle == address(0) || initialStewardTreasury == address(0)) {
            revert InvalidAddress();
        }
        oracle = initialOracle;
        stewardTreasury = initialStewardTreasury;
        quarterlyDividendAmount = initialDividendAmount;
        payoutCooldown = initialCooldownSeconds;
    }

    // ── Sponsor Functions ────────────────────────────────────────────────────
    receive() external payable {
        _recordDeposit(msg.sender, msg.value);
    }

    function depositSponsorship() external payable {
        _recordDeposit(msg.sender, msg.value);
    }

    function _recordDeposit(address sponsor, uint256 amount) internal {
        if (amount == 0) revert ZeroDeposit();
        sponsorContributions[sponsor] += amount;
        totalSponsored += amount;
        emit SponsorDeposited(sponsor, amount, sponsorContributions[sponsor]);
    }

    // ── Oracle Attestation ───────────────────────────────────────────────────
    function submitTelemetry(
        uint64 reportTimestamp,
        uint256 totalCo2eTonsScaled,
        uint256 meanNdviScaled,
        bool zeroNetLossVerified
    ) external onlyOracle {
        if (reportTimestamp <= latestAttestation.reportTimestamp) {
            revert StaleTelemetry(reportTimestamp, latestAttestation.reportTimestamp);
        }

        latestAttestation = TelemetryAttestation({
            reportTimestamp: reportTimestamp,
            totalCo2eTonsScaled: totalCo2eTonsScaled,
            meanNdviScaled: meanNdviScaled,
            zeroNetLossVerified: zeroNetLossVerified
        });

        emit TelemetryRecorded(
            reportTimestamp,
            totalCo2eTonsScaled,
            meanNdviScaled,
            zeroNetLossVerified
        );
    }

    // ── Telemetry-Gated Dividend Disbursement ────────────────────────────────
    function disburseDividend() external nonReentrant {
        if (!latestAttestation.zeroNetLossVerified) {
            revert CanopyLossDetected();
        }

        if (lastPayoutTimestamp != 0 && block.timestamp < lastPayoutTimestamp + payoutCooldown) {
            revert PayoutIntervalNotReached(lastPayoutTimestamp + payoutCooldown);
        }

        uint256 balance = address(this).balance;
        if (balance < quarterlyDividendAmount) {
            revert InsufficientVaultBalance(quarterlyDividendAmount, balance);
        }

        // Checks-Effects-Interactions
        lastPayoutTimestamp = block.timestamp;
        totalDisbursed += quarterlyDividendAmount;

        emit DividendDisbursed(
            stewardTreasury,
            quarterlyDividendAmount,
            latestAttestation.reportTimestamp,
            totalDisbursed
        );

        (bool success, ) = payable(stewardTreasury).call{value: quarterlyDividendAmount}("");
        if (!success) revert TransferFailed();
    }

    // ── Admin Configuration ──────────────────────────────────────────────────
    function setOracle(address newOracle) external onlyOwner {
        if (newOracle == address(0)) revert InvalidAddress();
        emit OracleUpdated(oracle, newOracle);
        oracle = newOracle;
    }

    function setStewardTreasury(address newTreasury) external onlyOwner {
        if (newTreasury == address(0)) revert InvalidAddress();
        emit StewardTreasuryUpdated(stewardTreasury, newTreasury);
        stewardTreasury = newTreasury;
    }

    function setPayoutTerms(uint256 newDividendAmount, uint256 newCooldownSeconds) external onlyOwner {
        quarterlyDividendAmount = newDividendAmount;
        payoutCooldown = newCooldownSeconds;
        emit PayoutTermsUpdated(newDividendAmount, newCooldownSeconds);
    }

    // ── View Helpers ─────────────────────────────────────────────────────────
    function getVaultBalance() external view returns (uint256) {
        return address(this).balance;
    }
}