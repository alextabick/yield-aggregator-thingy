const Web3 = require('web3');
const web3 = new Web3('http://127.0.0.1:7545');

const MockDAI = require('../src/abis/MockDAI.json');

async function main() {
    const accounts = await web3.eth.getAccounts();
    const networkId = await web3.eth.net.getId();
    const deployed = MockDAI.networks[networkId];

    if (!deployed) {
        throw new Error(
            `MockDAI not deployed on network ${networkId}. Run: npm run ganache && npm run migrate`
        );
    }

    const daiContract = new web3.eth.Contract(MockDAI.abi, deployed.address);
    const numbDaiToMint = web3.utils.toWei('1000', 'ether');

    await daiContract.methods.mint(accounts[0], numbDaiToMint).send({
        from: accounts[0],
        gas: 200000
    });

    console.log('Mock DAI mint success');
    const balanceOf = await daiContract.methods.balanceOf(accounts[0]).call();
    console.log('DAI amount in first Ganache account wallet:', balanceOf / 1e18);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
