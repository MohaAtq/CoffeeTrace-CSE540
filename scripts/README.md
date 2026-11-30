# Scripts

- `simulate-sensor.js`: simulated IoT sensor (Oracle). Deploys the contract on the local
  Hardhat network, ships one batch and sends 5 random temperature / humidity readings.

```bash
npx hardhat run scripts/simulate-sensor.js
```

The Amoy contract was deployed with Remix (see the main README), so there is no deploy script.
