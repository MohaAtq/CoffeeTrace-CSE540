// Tests for CoffeeTrace.sol
// Run with:  npx hardhat test
//
// We test the normal flow (farmer -> exporter -> roaster -> retailer -> customer)
// and the edge cases that should fail (wrong role, skipping a status, bad input, etc).

const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

// Status enum in the contract: 0 Harvested, 1 Exported, 2 Roasted, 3 Sold
const Harvested = 0;
const Exported = 1;
const Roasted = 2;
const Sold = 3;

const SAMPLE_CID = "bafkreigh2akiscaildcqabsyg3dfr6chu3fgpregiymsck7e7aqa4s52zy";

describe("CoffeeTrace", function () {
  // Deploys the contract and gives each test account its role.
  async function deployFixture() {
    const [admin, farmer, exporter, roaster, retailer, certifier, oracle, customer, other] =
      await ethers.getSigners();

    const CoffeeTrace = await ethers.getContractFactory("CoffeeTrace");
    const coffee = await CoffeeTrace.deploy();

    await coffee.grantRole(await coffee.FARMER_ROLE(), farmer.address);
    await coffee.grantRole(await coffee.EXPORTER_ROLE(), exporter.address);
    await coffee.grantRole(await coffee.ROASTER_ROLE(), roaster.address);
    await coffee.grantRole(await coffee.RETAILER_ROLE(), retailer.address);
    await coffee.grantRole(await coffee.CERTIFIER_ROLE(), certifier.address);
    await coffee.grantRole(await coffee.ORACLE_ROLE(), oracle.address);

    const harvestDate = (await time.latest()) - 86400; // yesterday

    return { coffee, admin, farmer, exporter, roaster, retailer, certifier, oracle, customer, other, harvestDate };
  }

  // Same as above but batch 1 is already registered by the farmer.
  async function batchFixture() {
    const f = await deployFixture();
    await f.coffee
      .connect(f.farmer)
      .registerBatch("Finca El Paraiso, Colombia", "2.1167,-75.8833", "Arabica", 500, f.harvestDate);
    return f;
  }

  // Moves batch 1 all the way to Sold and leaves it with the retailer.
  async function soldFixture() {
    const f = await batchFixture();
    const { coffee, farmer, exporter, roaster, retailer } = f;
    await coffee.connect(farmer).transferBatch(1, exporter.address);
    await coffee.connect(exporter).updateStatus(1, Exported);
    await coffee.connect(exporter).transferBatch(1, roaster.address);
    await coffee.connect(roaster).updateStatus(1, Roasted);
    await coffee.connect(roaster).transferBatch(1, retailer.address);
    await coffee.connect(retailer).updateStatus(1, Sold);
    return f;
  }

  // ------------------------------------------------------------------
  describe("Deployment", function () {
    it("makes the deployer the admin", async function () {
      const { coffee, admin } = await loadFixture(deployFixture);
      expect(await coffee.hasRole(await coffee.DEFAULT_ADMIN_ROLE(), admin.address)).to.equal(true);
    });

    it("has the right token name and symbol and starts with 0 batches", async function () {
      const { coffee } = await loadFixture(deployFixture);
      expect(await coffee.name()).to.equal("CoffeeTrace Batch");
      expect(await coffee.symbol()).to.equal("COFFEE");
      expect(await coffee.totalBatches()).to.equal(0);
    });

    it("supports the ERC-721 and AccessControl interfaces", async function () {
      const { coffee } = await loadFixture(deployFixture);
      expect(await coffee.supportsInterface("0x80ac58cd")).to.equal(true); // ERC-721
      expect(await coffee.supportsInterface("0x7965db0b")).to.equal(true); // AccessControl
    });

    it("only the admin can grant roles", async function () {
      const { coffee, other } = await loadFixture(deployFixture);
      const farmerRole = await coffee.FARMER_ROLE();
      await expect(coffee.connect(other).grantRole(farmerRole, other.address))
        .to.be.revertedWithCustomError(coffee, "AccessControlUnauthorizedAccount");
    });
  });

  // ------------------------------------------------------------------
  describe("registerBatch", function () {
    it("farmer can register a batch and gets the NFT", async function () {
      const { coffee, farmer, harvestDate } = await loadFixture(deployFixture);

      await expect(
        coffee.connect(farmer).registerBatch("Finca El Paraiso", "2.1167,-75.8833", "Arabica", 500, harvestDate)
      )
        .to.emit(coffee, "BatchRegistered")
        .withArgs(1, farmer.address, "Finca El Paraiso", 500);

      const batch = await coffee.getBatch(1);
      expect(batch.origin).to.equal("Finca El Paraiso");
      expect(batch.geolocation).to.equal("2.1167,-75.8833");
      expect(batch.weightKg).to.equal(500);
      expect(batch.status).to.equal(Harvested);
      expect(batch.certified).to.equal(false);

      expect(await coffee.ownerOf(1)).to.equal(farmer.address);
      expect(await coffee.getCustodyHistory(1)).to.deep.equal([farmer.address]);
      expect(await coffee.totalBatches()).to.equal(1);
    });

    it("batch IDs go up by one", async function () {
      const { coffee, farmer, harvestDate } = await loadFixture(batchFixture);
      await coffee.connect(farmer).registerBatch("Finca La Esperanza", "2.2,-75.6", "Bourbon", 300, harvestDate);
      expect(await coffee.totalBatches()).to.equal(2);
      expect((await coffee.getBatch(2)).variety).to.equal("Bourbon");
    });

    it("fails if the caller is not a farmer", async function () {
      const { coffee, exporter, harvestDate } = await loadFixture(deployFixture);
      await expect(
        coffee.connect(exporter).registerBatch("Farm", "1,1", "Arabica", 100, harvestDate)
      ).to.be.revertedWithCustomError(coffee, "AccessControlUnauthorizedAccount");
    });

    it("fails with empty origin", async function () {
      const { coffee, farmer, harvestDate } = await loadFixture(deployFixture);
      await expect(coffee.connect(farmer).registerBatch("", "1,1", "Arabica", 100, harvestDate))
        .to.be.revertedWithCustomError(coffee, "InvalidInput")
        .withArgs("origin is empty");
    });

    it("fails with empty geolocation", async function () {
      const { coffee, farmer, harvestDate } = await loadFixture(deployFixture);
      await expect(coffee.connect(farmer).registerBatch("Farm", "", "Arabica", 100, harvestDate))
        .to.be.revertedWithCustomError(coffee, "InvalidInput")
        .withArgs("geolocation is empty");
    });

    it("fails with weight 0", async function () {
      const { coffee, farmer, harvestDate } = await loadFixture(deployFixture);
      await expect(coffee.connect(farmer).registerBatch("Farm", "1,1", "Arabica", 0, harvestDate))
        .to.be.revertedWithCustomError(coffee, "InvalidInput")
        .withArgs("weight must be > 0");
    });

    it("fails with a harvest date in the future", async function () {
      const { coffee, farmer } = await loadFixture(deployFixture);
      const nextWeek = (await time.latest()) + 7 * 86400;
      await expect(coffee.connect(farmer).registerBatch("Farm", "1,1", "Arabica", 100, nextWeek))
        .to.be.revertedWithCustomError(coffee, "InvalidInput")
        .withArgs("harvest date is in the future");
    });
  });

  // ------------------------------------------------------------------
  describe("transferBatch", function () {
    it("farmer can transfer to an exporter", async function () {
      const { coffee, farmer, exporter } = await loadFixture(batchFixture);

      await expect(coffee.connect(farmer).transferBatch(1, exporter.address))
        .to.emit(coffee, "BatchTransferred")
        .withArgs(1, farmer.address, exporter.address);

      expect(await coffee.ownerOf(1)).to.equal(exporter.address);
      expect(await coffee.getCustodyHistory(1)).to.deep.equal([farmer.address, exporter.address]);
    });

    it("fails if the recipient does not have the next role", async function () {
      const { coffee, farmer, roaster } = await loadFixture(batchFixture);
      // Harvested batch must go to an exporter, not a roaster
      await expect(coffee.connect(farmer).transferBatch(1, roaster.address))
        .to.be.revertedWithCustomError(coffee, "InvalidRecipient")
        .withArgs(roaster.address);
    });

    it("fails if sent to the zero address or to yourself", async function () {
      const { coffee, farmer } = await loadFixture(batchFixture);
      await expect(coffee.connect(farmer).transferBatch(1, ethers.ZeroAddress))
        .to.be.revertedWithCustomError(coffee, "InvalidRecipient");
      await expect(coffee.connect(farmer).transferBatch(1, farmer.address))
        .to.be.revertedWithCustomError(coffee, "InvalidRecipient");
    });

    it("fails if the caller is not the owner", async function () {
      const { coffee, exporter, other } = await loadFixture(batchFixture);
      await expect(coffee.connect(other).transferBatch(1, exporter.address))
        .to.be.revertedWithCustomError(coffee, "NotBatchOwner")
        .withArgs(1, other.address);
    });

    it("fails for a batch that does not exist", async function () {
      const { coffee, farmer, exporter } = await loadFixture(batchFixture);
      await expect(coffee.connect(farmer).transferBatch(0, exporter.address))
        .to.be.revertedWithCustomError(coffee, "BatchDoesNotExist")
        .withArgs(0);
      await expect(coffee.connect(farmer).transferBatch(99, exporter.address))
        .to.be.revertedWithCustomError(coffee, "BatchDoesNotExist")
        .withArgs(99);
    });

    it("after Sold the retailer can hand it to a customer with no role", async function () {
      const { coffee, retailer, customer } = await loadFixture(soldFixture);
      await coffee.connect(retailer).transferBatch(1, customer.address);
      expect(await coffee.ownerOf(1)).to.equal(customer.address);
    });
  });

  // ------------------------------------------------------------------
  describe("updateStatus", function () {
    it("exporter can mark the batch as Exported", async function () {
      const { coffee, farmer, exporter } = await loadFixture(batchFixture);
      await coffee.connect(farmer).transferBatch(1, exporter.address);

      await expect(coffee.connect(exporter).updateStatus(1, Exported))
        .to.emit(coffee, "StatusUpdated")
        .withArgs(1, Exported, exporter.address);

      expect((await coffee.getBatch(1)).status).to.equal(Exported);
    });

    it("cannot skip a step (Harvested -> Roasted)", async function () {
      const { coffee, farmer, exporter } = await loadFixture(batchFixture);
      await coffee.connect(farmer).transferBatch(1, exporter.address);
      await expect(coffee.connect(exporter).updateStatus(1, Roasted))
        .to.be.revertedWithCustomError(coffee, "InvalidStatusTransition")
        .withArgs(Harvested, Roasted);
    });

    it("cannot go backwards or stay the same", async function () {
      const { coffee, farmer, exporter } = await loadFixture(batchFixture);
      await coffee.connect(farmer).transferBatch(1, exporter.address);
      await coffee.connect(exporter).updateStatus(1, Exported);

      await expect(coffee.connect(exporter).updateStatus(1, Harvested))
        .to.be.revertedWithCustomError(coffee, "InvalidStatusTransition");
      await expect(coffee.connect(exporter).updateStatus(1, Exported))
        .to.be.revertedWithCustomError(coffee, "InvalidStatusTransition");
    });

    it("owner without the matching role cannot update (farmer -> Exported)", async function () {
      const { coffee, farmer } = await loadFixture(batchFixture);
      await expect(coffee.connect(farmer).updateStatus(1, Exported))
        .to.be.revertedWithCustomError(coffee, "MissingRoleForStatus")
        .withArgs(Exported, farmer.address);
    });

    it("someone who is not the owner cannot update", async function () {
      const { coffee, exporter } = await loadFixture(batchFixture);
      // exporter has the role but does not hold the batch yet
      await expect(coffee.connect(exporter).updateStatus(1, Exported))
        .to.be.revertedWithCustomError(coffee, "NotBatchOwner");
    });

    it("cannot update after Sold", async function () {
      const { coffee, retailer } = await loadFixture(soldFixture);
      await expect(coffee.connect(retailer).updateStatus(1, Sold)).to.be.reverted;
    });
  });

  // ------------------------------------------------------------------
  describe("certifyBatch", function () {
    it("certifier can certify a batch with an IPFS CID", async function () {
      const { coffee, certifier } = await loadFixture(batchFixture);

      await expect(coffee.connect(certifier).certifyBatch(1, SAMPLE_CID))
        .to.emit(coffee, "BatchCertified")
        .withArgs(1, certifier.address, SAMPLE_CID);

      const batch = await coffee.getBatch(1);
      expect(batch.certified).to.equal(true);
      expect(batch.certificateCID).to.equal(SAMPLE_CID);
    });

    it("fails if the caller is not a certifier", async function () {
      const { coffee, farmer } = await loadFixture(batchFixture);
      await expect(coffee.connect(farmer).certifyBatch(1, SAMPLE_CID))
        .to.be.revertedWithCustomError(coffee, "AccessControlUnauthorizedAccount");
    });

    it("fails with an empty CID", async function () {
      const { coffee, certifier } = await loadFixture(batchFixture);
      await expect(coffee.connect(certifier).certifyBatch(1, ""))
        .to.be.revertedWithCustomError(coffee, "InvalidInput")
        .withArgs("CID is empty");
    });

    it("cannot certify the same batch twice", async function () {
      const { coffee, certifier } = await loadFixture(batchFixture);
      await coffee.connect(certifier).certifyBatch(1, SAMPLE_CID);
      await expect(coffee.connect(certifier).certifyBatch(1, "bafyanother"))
        .to.be.revertedWithCustomError(coffee, "AlreadyCertified")
        .withArgs(1);
    });

    it("fails for a batch that does not exist", async function () {
      const { coffee, certifier } = await loadFixture(batchFixture);
      await expect(coffee.connect(certifier).certifyBatch(5, SAMPLE_CID))
        .to.be.revertedWithCustomError(coffee, "BatchDoesNotExist");
    });
  });

  // ------------------------------------------------------------------
  describe("recordCondition (IoT oracle)", function () {
    it("oracle can record a reading", async function () {
      const { coffee, oracle } = await loadFixture(batchFixture);

      await expect(coffee.connect(oracle).recordCondition(1, 215, 605)).to.emit(coffee, "ConditionRecorded");

      const readings = await coffee.getConditionReadings(1);
      expect(readings.length).to.equal(1);
      expect(readings[0].temperatureX10).to.equal(215); // 21.5 C
      expect(readings[0].humidityX10).to.equal(605); // 60.5 %
    });

    it("accepts negative temperatures and 100% humidity", async function () {
      const { coffee, oracle } = await loadFixture(batchFixture);
      await coffee.connect(oracle).recordCondition(1, -50, 1000);
      const readings = await coffee.getConditionReadings(1);
      expect(readings[0].temperatureX10).to.equal(-50);
      expect(readings[0].humidityX10).to.equal(1000);
    });

    it("rejects humidity over 100%", async function () {
      const { coffee, oracle } = await loadFixture(batchFixture);
      await expect(coffee.connect(oracle).recordCondition(1, 215, 1001))
        .to.be.revertedWithCustomError(coffee, "InvalidInput")
        .withArgs("humidity must be 0-100%");
    });

    it("fails if the caller is not the oracle", async function () {
      const { coffee, farmer } = await loadFixture(batchFixture);
      await expect(coffee.connect(farmer).recordCondition(1, 215, 605))
        .to.be.revertedWithCustomError(coffee, "AccessControlUnauthorizedAccount");
    });

    it("rejects readings after the batch is Sold", async function () {
      const { coffee, oracle } = await loadFixture(soldFixture);
      await expect(coffee.connect(oracle).recordCondition(1, 215, 605))
        .to.be.revertedWithCustomError(coffee, "BatchAlreadySold")
        .withArgs(1);
    });
  });

  // ------------------------------------------------------------------
  describe("Direct ERC-721 transfers are blocked", function () {
    it("transferFrom reverts", async function () {
      const { coffee, farmer, exporter } = await loadFixture(batchFixture);
      await expect(coffee.connect(farmer).transferFrom(farmer.address, exporter.address, 1))
        .to.be.revertedWithCustomError(coffee, "DirectTransferDisabled");
    });

    it("safeTransferFrom reverts too", async function () {
      const { coffee, farmer, exporter } = await loadFixture(batchFixture);
      await expect(
        coffee.connect(farmer)["safeTransferFrom(address,address,uint256)"](farmer.address, exporter.address, 1)
      ).to.be.revertedWithCustomError(coffee, "DirectTransferDisabled");
    });
  });

  // ------------------------------------------------------------------
  describe("Full supply chain flow", function () {
    it("farmer -> exporter -> roaster -> retailer -> customer", async function () {
      const { coffee, farmer, exporter, roaster, retailer, certifier, oracle, customer } =
        await loadFixture(batchFixture);

      await coffee.connect(farmer).transferBatch(1, exporter.address);
      await coffee.connect(exporter).updateStatus(1, Exported);
      await coffee.connect(oracle).recordCondition(1, 215, 605);
      await coffee.connect(certifier).certifyBatch(1, SAMPLE_CID);
      await coffee.connect(exporter).transferBatch(1, roaster.address);
      await coffee.connect(roaster).updateStatus(1, Roasted);
      await coffee.connect(oracle).recordCondition(1, 198, 550);
      await coffee.connect(roaster).transferBatch(1, retailer.address);
      await coffee.connect(retailer).updateStatus(1, Sold);
      await coffee.connect(retailer).transferBatch(1, customer.address);

      const batch = await coffee.getBatch(1);
      expect(batch.status).to.equal(Sold);
      expect(batch.certified).to.equal(true);
      expect(await coffee.ownerOf(1)).to.equal(customer.address);
      expect(await coffee.getCustodyHistory(1)).to.deep.equal([
        farmer.address,
        exporter.address,
        roaster.address,
        retailer.address,
        customer.address,
      ]);
      expect((await coffee.getConditionReadings(1)).length).to.equal(2);
    });
  });

  // ------------------------------------------------------------------
  describe("Read functions", function () {
    it("getters revert for a batch that does not exist", async function () {
      const { coffee } = await loadFixture(deployFixture);
      await expect(coffee.getBatch(1)).to.be.revertedWithCustomError(coffee, "BatchDoesNotExist");
      await expect(coffee.getCustodyHistory(1)).to.be.revertedWithCustomError(coffee, "BatchDoesNotExist");
      await expect(coffee.getConditionReadings(1)).to.be.revertedWithCustomError(coffee, "BatchDoesNotExist");
    });
  });
});
