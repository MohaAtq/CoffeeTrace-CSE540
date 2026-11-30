# Frontend

Plain HTML/JavaScript + Ethers.js v6 (loaded from a CDN), no build step.

- `index.html`: stakeholder page. Connect MetaMask, then register / transfer / update status
  depending on your role, and get the QR code for a batch.
- Certifying (Certifier) and sensor readings (Oracle) are sent from Remix with those accounts.
- `batch.html`: customer page (no wallet needed). Enter a batch ID or scan the QR code to see
  origin, map, status, custody history, sensor readings and the IPFS certificate.
- `names.json`: shows names (e.g. "Farmer") instead of raw addresses.
- `CoffeeTrace.abi.json`: ABI of the deployed contract.

Run it with the VS Code **Live Server** extension and open
`http://127.0.0.1:5500/frontend/index.html`. MetaMask must be on Polygon Amoy.
