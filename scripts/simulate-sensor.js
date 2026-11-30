// Simulated IoT sensor (Oracle) for CoffeeTrace.
//
// Runs on the local Hardhat network:  npx hardhat run scripts/simulate-sensor.js
//
// It deploys the contract, sets up the roles, registers one batch, ships it to the
// exporter and then sends a few fake temperature / humidity readings, like a sensor
// inside the shipping container would. On Amoy we send the same readings from the
// Oracle account through the web page (frontend/index.html).

const { ethers } = require("hardhat");

// random number between min and max
function random(min, max) {
  return Math.round(min + Math.random() * (max - min));
}

async function main() {
  const [admin, farmer, exporter, oracle] = await ethers.getSigners();

  const coffee = await ethers.deployContract("CoffeeTrace");
  await coffee.waitForDeployment();
  console.log("CoffeeTrace deployed to:", await coffee.getAddress());

  await coffee.grantRole(await coffee.FARMER_ROLE(), farmer.address);
  await coffee.grantRole(await coffee.EXPORTER_ROLE(), exporter.address);
  await coffee.grantRole(await coffee.ORACLE_ROLE(), oracle.address);

  const yesterday = Math.floor(Date.now() / 1000) - 86400;
  await coffee.connect(farmer).registerBatch("Finca El Paraiso, Colombia", "2.1167,-75.8833", "Arabica", 500, yesterday);
  await coffee.connect(farmer).transferBatch(1, exporter.address);
  await coffee.connect(exporter).updateStatus(1, 1); // Exported
  console.log("Batch 1 registered and shipped\n");

  // Send 5 readings. Values are x10 (215 = 21.5 C, 605 = 60.5 %)
  for (let i = 1; i <= 5; i++) {
    const temp = random(180, 250);    // 18.0 - 25.0 C
    const humidity = random(500, 750); // 50.0 - 75.0 %
    const tx = await coffee.connect(oracle).recordCondition(1, temp, humidity);
    const receipt = await tx.wait();
    const warning = humidity > 700 ? "  <-- humidity high for green coffee" : "";
    console.log(`Reading ${i}: ${temp / 10} C, ${humidity / 10} %  (gas used: ${receipt.gasUsed})${warning}`);
  }

  const readings = await coffee.getConditionReadings(1);
  console.log(`\nBatch 1 now has ${readings.length} readings stored on-chain`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
