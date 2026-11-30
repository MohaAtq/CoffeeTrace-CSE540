// Hardhat config, used for compiling and running the tests locally.
// (We deployed to Polygon Amoy with Remix, so no network settings are needed here.)
require("@nomicfoundation/hardhat-toolbox");

module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      evmVersion: "cancun", // needed by OpenZeppelin 5.x
      optimizer: { enabled: true, runs: 200 }, // same settings we used in Remix for Amoy
    },
  },
  // Run "npm run test:gas" to print the gas used by each function (used in our report)
  gasReporter: {
    enabled: process.env.REPORT_GAS ? true : false,
    currency: "USD",
  },
};
