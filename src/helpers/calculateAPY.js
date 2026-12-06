const Web3 = require('web3');

const getCompoundAPY = async (cDAI_contract) => {
    // Reference -> https://compound.finance/docs#protocol-math

    const ethMantissa = 1e18
    const blocksPerDay = 6570 // 13.15 seconds per block
    const daysPerYear = 365

    const supplyRatePerBlock = await cDAI_contract.methods.supplyRatePerBlock().call()
    const apyNumber = ((((Math.pow((supplyRatePerBlock / ethMantissa * blocksPerDay) + 1, daysPerYear))) - 1) * 100) * ethMantissa
    const compAPY = Web3.utils.toBN(Math.floor(Number.isFinite(apyNumber) ? apyNumber : 0))

    return compAPY
}

const getAaveAPY = async (aaveLendingPool_contract, daiAddress) => {
    const DAI = daiAddress || '0x6b175474e89094c44da98b954eedeac495271d0f'

    const reserveData = await aaveLendingPool_contract.methods.getReserveData(DAI).call()
    const currentLiquidityRate = reserveData.currentLiquidityRate || reserveData[3]
    const aaveAPY = Web3.utils.toBN(Math.floor(Number(currentLiquidityRate) / 1e7))

    return aaveAPY
}

module.exports = {
    getCompoundAPY,
    getAaveAPY
}
