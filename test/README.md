# Tests

`CoffeeTrace.test.js` has 37 Hardhat tests (Mocha + Chai) that run on a local Hardhat network.

```bash
npm install
npx hardhat test        # run all tests
npm run test:gas        # same tests + gas used by each function
```

What is tested:

| Group | Normal case | Edge / failure cases |
|---|---|---|
| Deployment | deployer is admin, name/symbol, interfaces | non-admin can't grant roles |
| registerBatch | farmer registers, gets the NFT, event emitted | not a farmer, empty origin, empty GPS, weight 0, future harvest date |
| transferBatch | farmer -> exporter, custody history updated | wrong next role, zero address, send to self, not owner, batch doesn't exist |
| updateStatus | exporter marks Exported | skipping a step, going back, owner without the role, not owner, after Sold |
| certifyBatch | certifier stores IPFS CID | not a certifier, empty CID, certify twice, batch doesn't exist |
| recordCondition | oracle stores reading, negative temp, 100% humidity | not the oracle, humidity > 100%, reading after Sold |
| ERC-721 | - | `transferFrom` and `safeTransferFrom` are blocked |
| Full flow | farmer -> exporter -> roaster -> retailer -> customer | - |
| Read functions | - | getters revert for missing batch |
