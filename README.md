# Project MANGRO-CARBON

**Coastal Biogeochemistry, Multispectral Remote Sensing & Tokenized Blue Carbon Escrow**

[![Status](https://img.shields.io/badge/Status-Active%20Prototype-10b981.svg)]()
[![Python](https://img.shields.io/badge/Satellite%20Engine-Python%203.12%20%7C%20FastAPI-3776AB.svg)]()
[![Solidity](https://img.shields.io/badge/Smart%20Contracts-Solidity%20%7C%20Hardhat%203%20%7C%20Viem-363636.svg)]()
[![Next.js](https://img.shields.io/badge/Web%20Portal-Next.js%2016%20%7C%20TypeScript%20%7C%20Leaflet-000000.svg)]()

> **Research & Academic Anchor:** Developed by **Mark Justine Gardose Catamin** (BS Information Systems, West Visayas State University – College of Information and Communications Technology, Iloilo City, Philippines).

---

## Executive Summary

**Project MANGRO-CARBON** bridges satellite earth observation with automated green finance to protect the **Jaro Floodway & Brgy. Hinactacan / Brgy. Bito-on Mangrove Delta** (`10.7285° N, 122.5835° E`) in Iloilo City, Philippines.

Peer-reviewed remote sensing studies on the Jaro Floodway documented an extraordinary **~400% mangrove expansion** (from **8.98 ha in 2005** to **42.98 ha by 2018**, expanding at **8.08 ha/yr**). MANGRO-CARBON turns this ecological asset into verifiable, conservation-gated climate finance—directly supporting:

- **Iloilo City’s 100-meter coastal no-build zone** & **Hinactacan Mangrove Eco-Park**
- **PhilSA & DENR-BMB** National Mangrove Map initiative
- **DOST-ASTI Dumangas Ground Receiving Station (GRS)** telemetry alignment
- **UN SDGs:** SDG 13 (Climate Action), SDG 14 (Life Below Water), SDG 1 (No Poverty), and SDG 16 (Transparent Institutions)

---

## System Architecture

```mermaid
flowchart LR
    subgraph S1 ["1. Remote Sensing Engine (/satellite-engine)"]
        S2["Sentinel-2 L2A\nCOPERNICUS/S2_SR_HARMONIZED\n(Bands B4, B5, B8)"]
        GEE["Google Earth Engine\nNDVI / NDRE & Allometric AGB\n(+ Deterministic Offline Fallback)"]
        API["FastAPI Telemetry Server\n/api/v1/telemetry\n/api/v1/oracle-payload"]
        S2 --> GEE --> API
    end

    subgraph S2C ["2. On-Chain Escrow (/smart-contracts)"]
        ORACLE["Authorized Oracle\n(submitTelemetry)"]
        VAULT["BlueCarbonVault.sol\nPolygon Amoy Testnet\nZero-Net-Loss Gate"]
        STEWARD["Coastal Fisherfolk\nSteward Treasury"]
        API --> ORACLE --> VAULT --> STEWARD
    end

    subgraph S3 ["3. Spatial Command Portal (/web-portal)"]
        ESG["Corporate ESG Sponsors\n(Web2.5 UX)"]
        UI["Next.js App Router\nLeaflet GIS Map & KPIs"]
        API --> UI
        ESG --> UI --> VAULT
    end
```
