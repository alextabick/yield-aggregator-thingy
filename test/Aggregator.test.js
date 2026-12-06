const Aggregator = artifacts.require("./Aggregator")
const MockDAI = artifacts.require("./MockDAI")
const MockCDAI = artifacts.require("./MockCDAI")
const MockAToken = artifacts.require("./MockAToken")
const MockAaveLendingPool = artifacts.require("./MockAaveLendingPool")
const getAPY = require("../src/helpers/calculateAPY")

require('chai')
    .use(require('chai-as-promised'))
    .should()

contract('Aggregator', ([deployer, user2]) => {

    let aggregator, dai, cDai, aToken, pool
    let daiContract, cDAI_contract, aaveLendingPool_contract

    beforeEach(async () => {
        dai = await MockDAI.new()
        cDai = await MockCDAI.new(dai.address)
        aToken = await MockAToken.new()
        pool = await MockAaveLendingPool.new(dai.address, aToken.address)
        aggregator = await Aggregator.new(dai.address, cDai.address, aToken.address, pool.address)

        daiContract = new web3.eth.Contract(dai.abi, dai.address)
        cDAI_contract = new web3.eth.Contract(cDai.abi, cDai.address)
        aaveLendingPool_contract = new web3.eth.Contract(pool.abi, pool.address)
    })

    describe('deployment', () => {

        it('passes the smoke test', async () => {
            const result = await aggregator.name()
            result.should.equal("Yield Aggregator")
        })

        it('stores protocol addresses', async () => {
            ;(await aggregator.dai()).should.equal(dai.address)
            ;(await aggregator.cDai()).should.equal(cDai.address)
            ;(await aggregator.aDai()).should.equal(aToken.address)
            ;(await aggregator.aaveLendingPool()).should.equal(pool.address)
        })
    })

    describe('exchange rates', async () => {

        it('fetches compound exchange rate', async () => {
            let result = await getAPY.getCompoundAPY(cDAI_contract)
            console.log(result.toString())
            result.toString().should.not.equal('0')
        })

        it('fetches aave exchange rate', async () => {
            let result = await getAPY.getAaveAPY(aaveLendingPool_contract, dai.address)
            console.log(result.toString())
            result.toString().should.not.equal('0')
        })
    })

    describe('deposits', async () => {

        let amount = 10
        let amountInWei
        let compAPY, aaveAPY
        let result

        beforeEach(() => {
            amountInWei = web3.utils.toWei(amount.toString(), 'ether')
        })

        describe('success', async () => {
            beforeEach(async () => {
                compAPY = await getAPY.getCompoundAPY(cDAI_contract)
                aaveAPY = await getAPY.getAaveAPY(aaveLendingPool_contract, dai.address)

                await dai.mint(deployer, amountInWei)
                await dai.approve(aggregator.address, amountInWei, { from: deployer })

                result = await aggregator.deposit(amountInWei, compAPY, aaveAPY, { from: deployer })
            })

            it('tracks the dai amount', async () => {
                let balance = await aggregator.amountDeposited.call()
                balance.toString().should.equal(amountInWei.toString())
            })

            it('tracks where dai is stored', async () => {
                // Default mock rates: Compound APY > Aave APY
                result = await aggregator.balanceWhere.call()
                result.should.equal(cDai.address)
            })

            it('emits deposit event', async () => {
                const log = result.logs[0]
                log.event.should.equal('Deposit')
            })
        })

        describe('failure', async () => {

            beforeEach(async () => {
                compAPY = await getAPY.getCompoundAPY(cDAI_contract)
                aaveAPY = await getAPY.getAaveAPY(aaveLendingPool_contract, dai.address)
            })

            it('fails when transfer is not approved', async () => {
                await dai.mint(deployer, amountInWei)
                await aggregator.deposit(amountInWei, compAPY, aaveAPY, { from: deployer }).should.be.rejected
            })

            it('fails when amount is 0', async () => {
                await aggregator.deposit(0, compAPY, aaveAPY, { from: deployer }).should.be.rejected
            })

        })

    })

    describe('withdraws', async () => {

        let amount = 10
        let amountInWei
        let compAPY, aaveAPY
        let result

        describe('success', async () => {
            beforeEach(async () => {
                amountInWei = web3.utils.toWei(amount.toString(), 'ether')
                compAPY = await getAPY.getCompoundAPY(cDAI_contract)
                aaveAPY = await getAPY.getAaveAPY(aaveLendingPool_contract, dai.address)

                await dai.mint(deployer, amountInWei)
                await dai.approve(aggregator.address, amountInWei, { from: deployer })
                await aggregator.deposit(amountInWei, compAPY, aaveAPY, { from: deployer })
            })

            it('emits withdraw event', async () => {
                result = await aggregator.withdraw({ from: deployer })
                const log = result.logs[0]
                log.event.should.equal('Withdraw')
            })

            it('updates the user contract balance', async () => {
                await aggregator.withdraw({ from: deployer })
                result = await aggregator.amountDeposited.call()
                result.toString().should.equal("0")
            })

        })

        describe('failure', async () => {

            it('fails if user has no balance', async () => {
                await aggregator.withdraw({ from: deployer }).should.be.rejected
            })

            it('fails if a different user attempts to withdraw', async () => {
                await aggregator.withdraw({ from: user2 }).should.be.rejected
            })

        })

    })

    describe('rebalance', async () => {

        it('moves funds when the higher APY protocol changes', async () => {
            const amountInWei = web3.utils.toWei('10', 'ether')
            let compAPY = await getAPY.getCompoundAPY(cDAI_contract)
            let aaveAPY = await getAPY.getAaveAPY(aaveLendingPool_contract, dai.address)

            await dai.mint(deployer, amountInWei)
            await dai.approve(aggregator.address, amountInWei, { from: deployer })
            await aggregator.deposit(amountInWei, compAPY, aaveAPY, { from: deployer })

            ;(await aggregator.balanceWhere()).should.equal(cDai.address)

            // Make Aave more attractive than Compound
            await cDai.setSupplyRatePerBlock(1)
            await pool.setLiquidityRate('5' + '0'.repeat(25))

            compAPY = await getAPY.getCompoundAPY(cDAI_contract)
            aaveAPY = await getAPY.getAaveAPY(aaveLendingPool_contract, dai.address)

            await aggregator.rebalance(compAPY, aaveAPY, { from: deployer })
            ;(await aggregator.balanceWhere()).should.equal(pool.address)
        })

        it('fails if user has no balance', async () => {
            const compAPY = await getAPY.getCompoundAPY(cDAI_contract)
            const aaveAPY = await getAPY.getAaveAPY(aaveLendingPool_contract, dai.address)
            await aggregator.rebalance(compAPY, aaveAPY, { from: deployer }).should.be.rejected
        })

    })

})
