# CoffeeTrace: Blockchain-Based Coffee Supply Chain Provenance

**CSE 540: Engineering Blockchain Applications (Fall B 2026), Team 28**
Abdullah Alshahrani · Maharshi Saragadam · Mohammed Saeed M Alghamdi · Varshini Muniswaran

> **Status: Final (Dec 2026).** The contract is deployed on Polygon Amoy, the stakeholder and
> customer web pages work end to end, and there are 37 automated tests.

**Live contract (Polygon Amoy):** [`0x34E365615DD97DB3Ac295d0507466bc019762F75`](https://amoy.polygonscan.com/address/0x34E365615DD97DB3Ac295d0507466bc019762F75)

---

## 1. Project Description

Specialty coffee sells at a premium because of claims about **where and how it was grown**
(single origin, fair trade, organic). Between the farm and the cup, a coffee lot passes through
several independent companies, and none of them controls a shared, trusted record, so origin
fraud is easy and hard to detect.

**CoffeeTrace** records each coffee batch on a public blockchain, so its history cannot be
quietly changed:

```
Farmer  ──►  Exporter  ──►  Roaster  ──►  Retailer (store)  ──►  Customer
Harvested    Exported       Roasted       Sold
```

- Each batch is an **ERC-721 token** with a unique ID and an owner.
- Each stakeholder has a **role**. Only the current owner can move a batch, and only to the
  next stakeholder in the chain.
- **Fair-trade / organic certificates** are stored on **IPFS**; only their hash (CID) is kept
  on-chain, so any change to the file can be detected.
- A **simulated IoT sensor** records temperature and humidity during shipping.
- Each batch stores the farm's **GPS coordinates** (required by the EU Deforestation Regulation).
- Every action emits an **event**, which gives a permanent, public history. Customers can view it
  by scanning a QR code.

![Architecture](docs/architecture.png)

---

## 2. Repository Structure

```
.
├── contracts/
│   ├── CoffeeTrace.sol             # main smart contract (ERC-721 + role-based access control)
│   └── interfaces/
│       └── ICoffeeTrace.sol        # interface: data types, events, function signatures
├── docs/
│   ├── architecture.png            # system architecture (Fig. 1 of the proposal)
│   └── gas-report.md               # gas used by each function
├── frontend/
│   ├── index.html                  # stakeholder page (MetaMask)
│   ├── batch.html                  # customer page (no wallet, opened from the QR code)
│   ├── names.json                  # address -> name labels
│   └── CoffeeTrace.abi.json        # ABI of the deployed contract
├── scripts/
│   └── simulate-sensor.js          # simulated IoT sensor (Oracle) on local Hardhat
├── test/
│   └── CoffeeTrace.test.js         # 37 Hardhat tests
├── hardhat.config.js               # Hardhat setup (compile, tests, gas report)
└── package.json
```

---

## 3. Smart Contract Design

### Roles

| Role | Who | Can do |
|---|---|---|
| `DEFAULT_ADMIN_ROLE` | Deployer (team admin) | Grant / revoke all roles below |
| `FARMER_ROLE` | Coffee farm / cooperative | Register new batches |
| `EXPORTER_ROLE` | Exporter | Receive from farmer, mark **Exported** |
| `ROASTER_ROLE` | Roaster | Receive from exporter, mark **Roasted** |
| `RETAILER_ROLE` | Store | Receive from roaster, mark **Sold**, hand over to customer |
| `CERTIFIER_ROLE` | Fair-trade / organic certifier | Certify a batch with an IPFS CID |
| `ORACLE_ROLE` | Simulated IoT sensor | Record temperature / humidity |
| *(none)* | Customer / public | Read any batch (view functions) |

### Functions

| Function | Access | Description |
|---|---|---|
| `registerBatch(origin, geolocation, variety, weightKg, harvestDate)` | Farmer | Creates a batch, mints an ERC-721 token to the farmer |
| `transferBatch(batchId, to)` | Current owner | Hands the batch to the next stakeholder (recipient's role is checked) |
| `updateStatus(batchId, newStatus)` | Current owner with matching role | Moves the batch forward **one** stage |
| `certifyBatch(batchId, certificateCID)` | Certifier | Marks the batch certified and stores the IPFS CID |
| `recordCondition(batchId, temperatureX10, humidityX10)` | Oracle | Stores a sensor reading (e.g. `215` = 21.5 °C) |
| `getBatch(batchId)` | Anyone | Full batch record |
| `getCustodyHistory(batchId)` | Anyone | Every address that has held the batch, in order |
| `getConditionReadings(batchId)` | Anyone | All sensor readings |
| `totalBatches()` | Anyone | Number of registered batches |

### Events

`BatchRegistered` · `BatchTransferred` · `StatusUpdated` · `BatchCertified` · `ConditionRecorded`

### Safety rules enforced by the contract

- Status can only move **forward one step** (it can't skip from Harvested to Roasted or go backwards).
- A batch can only be transferred to an address with the **next role** in the chain.
- Standard ERC-721 `transferFrom` / `safeTransferFrom` are **disabled**, so the role checks can't be bypassed.
- A batch can only be certified **once**; sensor readings are rejected after the batch is **Sold**.
- Custom errors (e.g. `NotBatchOwner`, `InvalidStatusTransition`) explain why a transaction failed.

---

## 4. Dependencies

| Tool | Purpose |
|---|---|
| [Solidity](https://docs.soliditylang.org) `^0.8.24` | Smart contract language |
| [OpenZeppelin Contracts](https://docs.openzeppelin.com/contracts/5.x/) `5.x` | `ERC721`, `AccessControl` |
| [Remix IDE](https://remix.ethereum.org) | Compile and deploy to Amoy in the browser |
| [MetaMask](https://metamask.io) | One wallet per stakeholder |
| Polygon **Amoy** testnet + free **POL** test tokens | Deployment network |
| [Node.js](https://nodejs.org) 18+ and [Hardhat](https://hardhat.org) 2.x | Local compile, tests, gas report |
| [Ethers.js](https://docs.ethers.org/v6/) v6 | Web pages talk to the contract (loaded from a CDN) |
| VS Code **Live Server** extension | Serve the web pages locally |
| [IPFS](https://ipfs.tech) via [Pinata](https://pinata.cloud) | Certificate storage |

---

## 5. How to Deploy and Use (Remix + Polygon Amoy)

### A. Set up MetaMask
1. Install MetaMask and create **several accounts** (admin, farmer, exporter, roaster, retailer, certifier, oracle).
2. Add the **Polygon Amoy** network:

| Setting | Value |
|---|---|
| Network name | Polygon Amoy |
| RPC URL | `https://polygon-amoy-bor-rpc.publicnode.com` |
| Chain ID | `80002` |
| Currency symbol | `POL` |
| Block explorer | `https://amoy.polygonscan.com` |

3. Get free **POL** from a faucet and send a small amount (about 0.05 POL) to each stakeholder account.

> **Important:** Amoy needs a priority fee (tip) of at least **25 gwei**. If a transaction fails
> with *"gas tip cap ... minimum needed 25000000000"* (Remix may show a strange `indexOf` error
> instead), open the network fee in MetaMask → **Advanced** → set **Priority fee = 30** and
> **Max base fee = 60** gwei.

### B. Compile
1. Open [Remix](https://remix.ethereum.org) and create `CoffeeTrace.sol` and `interfaces/ICoffeeTrace.sol` with the code from `contracts/`.
2. In **Solidity Compiler**, select version **0.8.24 or newer**. Under *Advanced Configurations*, make sure the **EVM version is `cancun`** (or later). OpenZeppelin 5.x requires this. Also turn on the **optimizer (200 runs)**, which cut the deploy cost from about 4.3M to 2.5M gas.
3. Click **Compile CoffeeTrace.sol**. Remix downloads the OpenZeppelin imports automatically.

> For a quick test without MetaMask, choose **Remix VM (Cancun)** as the environment instead.

### C. Deploy
1. In **Deploy & Run Transactions**, set the environment to **Injected Provider – MetaMask** (Amoy).
2. Select `CoffeeTrace` and click **Deploy**. The deploying account becomes the admin.
3. To use our existing contract instead, open `CoffeeTrace.sol` in the editor, then in
   *Deployed Contracts* click **+ Add Contract** (older Remix: **At Address**) and paste
   `0x34E365615DD97DB3Ac295d0507466bc019762F75`.

### D. Example workflow
```text
# 1) Admin grants roles (copy the role hash from the FARMER_ROLE() getter, etc.)
grantRole(FARMER_ROLE,   <farmer address>)
grantRole(EXPORTER_ROLE, <exporter address>)
grantRole(ROASTER_ROLE,  <roaster address>)
grantRole(RETAILER_ROLE, <retailer address>)
grantRole(CERTIFIER_ROLE,<certifier address>)
grantRole(ORACLE_ROLE,   <oracle address>)

# 2) Farmer registers a batch  -> batchId = 1
registerBatch("Finca El Paraiso, Huila, Colombia", "2.1167,-75.8833", "Arabica", 500, 1761350400)

# 3) Batch moves along the chain (status values: 0 Harvested, 1 Exported, 2 Roasted, 3 Sold)
[farmer]    transferBatch(1, <exporter>)
[exporter]  updateStatus(1, 1)
[oracle]    recordCondition(1, 215, 605)             # 21.5 °C, 60.5 % humidity
[certifier] certifyBatch(1, "bafy...<IPFS CID>")
[exporter]  transferBatch(1, <roaster>)
[roaster]   updateStatus(1, 2)
[roaster]   transferBatch(1, <retailer>)
[retailer]  updateStatus(1, 3)

# 4) Anyone (customer) verifies the batch
getBatch(1) · getCustodyHistory(1) · getConditionReadings(1)
```


---

## 6. Running the Tests

```bash
git clone https://github.com/MohaAtq/CoffeeTrace-CSE540.git
cd CoffeeTrace-CSE540
npm install
npx hardhat test          # 37 tests, all should pass
npm run test:gas          # same tests + gas table (see docs/gas-report.md)
npm run sensor            # simulated IoT sensor on a local Hardhat network
```

The tests cover the full flow (farmer -> customer) and the failure cases: wrong role, skipping a
status, bad input, certifying twice, readings after Sold, and blocked direct ERC-721 transfers.
See [`test/README.md`](test/README.md).

---

## 7. Running the Web Pages

1. Open the repo folder in VS Code and install the **Live Server** extension.
2. Right-click `frontend/index.html` → **Open with Live Server**
   (`http://127.0.0.1:5500/frontend/index.html`). Use the browser where MetaMask is installed.
3. **Stakeholder page (`index.html`)**: click *Connect MetaMask*, switch MetaMask to the account you want
   (farmer, exporter, ...). The page shows your role and lets you register, transfer and update
   the status of batches, and shows a QR code for each batch. The admin account can also grant roles here.
4. **Customer page (`batch.html`)**: no wallet needed. Enter a batch ID or scan the QR code to
   see the origin and map, status, custody history, sensor readings and the certificate link.

---

## 8. Certificates on IPFS

The certificate PDF is stored on IPFS (uploaded with Pinata), and only its CID is saved on-chain
with `certifyBatch`. If anyone changes the file, its CID changes, so it no longer matches the
one on-chain.

| Batch | Certificate | CID |
|---|---|---|
| 2 | Sample fair-trade certificate | `bafkreiekoperkg7227iaxc2m3w5a5z6cyr3ay5ujoookgb5emxpbnrpygm` |

The customer page opens it through `https://gateway.pinata.cloud/ipfs/<CID>`.

---

## 9. Gas Costs

Measured with `npm run test:gas` (optimizer on, 200 runs). Full table in
[`docs/gas-report.md`](docs/gas-report.md).

| Action | Avg gas |
|---|---|
| Deploy contract | 2,498,159 |
| `registerBatch` | 285,911 |
| `transferBatch` | 90,690 |
| `updateStatus` | 44,028 |
| `certifyBatch` | 115,365 |
| `recordCondition` | 115,977 |
| `grantRole` | 51,490 |

---

## 10. References

1. W. Entriken, D. Shirley, J. Evans, N. Sachs, *ERC-721: Non-Fungible Token Standard*, EIP-721, 2018.
2. OpenZeppelin Contracts 5.x documentation: ERC721 and AccessControl.
3. J. Benet, *IPFS: Content Addressed, Versioned, P2P File System*, arXiv:1407.3561, 2014.
