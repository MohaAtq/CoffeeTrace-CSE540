# Gas Report

Measured with `npm run test:gas` (hardhat-gas-reporter) on the local Hardhat network.
Solidity 0.8.24, optimizer on (200 runs), EVM cancun. Same settings we used to deploy on Amoy.

| Function | Min | Max | Avg | Calls |
|---|---|---|---|---|
| `registerBatch` | 270,831 | 288,099 | 285,911 | 8 |
| `transferBatch` | 88,527 | 90,984 | 90,690 | 19 |
| `updateStatus` | 36,071 | 53,121 | 44,028 | 15 |
| `certifyBatch` | 102,540 | 119,640 | 115,365 | 4 |
| `recordCondition` | 102,223 | 119,695 | 115,977 | 5 |
| `grantRole` | 51,480 | 51,492 | 51,490 | 36 |
| **Deploy CoffeeTrace** | - | - | **2,498,159** | - |

Notes:
- `registerBatch` is the most expensive because it stores the strings (origin, GPS, variety),
  mints the ERC-721 token and starts the custody history.
- `recordCondition` costs more the first time (about 119k) because it creates a new storage
  slot for the array; later readings are about 102k.
- One full batch journey (register + 3 transfers + 3 status updates + certify + 2 readings + hand
  to customer) is about 286k + 4×91k + 3×44k + 115k + 2×116k ≈ **1.13M gas**.
- Before turning on the optimizer, deploying cost about 4.29M gas.
