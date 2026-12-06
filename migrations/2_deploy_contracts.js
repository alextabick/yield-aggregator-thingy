const Aggregator = artifacts.require("Aggregator");
const MockDAI = artifacts.require("MockDAI");
const MockCDAI = artifacts.require("MockCDAI");
const MockAToken = artifacts.require("MockAToken");
const MockAaveLendingPool = artifacts.require("MockAaveLendingPool");

module.exports = async function (deployer, network, accounts) {
  await deployer.deploy(MockDAI);
  const dai = await MockDAI.deployed();

  await deployer.deploy(MockCDAI, dai.address);
  const cDai = await MockCDAI.deployed();

  await deployer.deploy(MockAToken);
  const aToken = await MockAToken.deployed();

  await deployer.deploy(MockAaveLendingPool, dai.address, aToken.address);
  const pool = await MockAaveLendingPool.deployed();

  await deployer.deploy(
    Aggregator,
    dai.address,
    cDai.address,
    aToken.address,
    pool.address
  );

  // Seed the deployer with mock DAI for local demos / tests
  await dai.mint(accounts[0], web3.utils.toWei("10000", "ether"));
};
