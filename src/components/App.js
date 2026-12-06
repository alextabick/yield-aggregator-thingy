import Web3 from 'web3'

import React, { Component } from 'react';
import logo from '../logo.png';
import './App.css';

import Aggregator from '../abis/Aggregator.json'
import DAI_ABI from '../helpers/dai-abi.json'
import cDAI_ABI from '../helpers/cDai-abi.json'
import AAVE_ABI from '../helpers/aaveLendingPool-abi.json'
import { getCompoundAPY, getAaveAPY } from '../helpers/calculateAPY'

// Import components
import NavBar from './Navbar'

class App extends Component {

	constructor() {
		super();
		this.state = {
			web3: null,
			aggregator: null,
			dai: null,
			dai_address: null,
			cDAI_contract: null,
			cDAI_address: null,
			aaveLendingPool_contract: null,
			aaveLendingPool_address: null,
			account: "0x0",
			walletBalance: "0",
			aggregatorBalance: "0",
			activeProtocol: "None",
			amountToDeposit: "0",
			loading: true,
			error: null
		};

		// Binding methods here
		this.depositHandler = this.depositHandler.bind(this)
		this.withdrawHandler = this.withdrawHandler.bind(this)
		this.rebalanceHandler = this.rebalanceHandler.bind(this)

	}

	componentDidMount() {
		this.loadWeb3()
	}

	async loadWeb3() {
		try {
			if (window.ethereum) {
				window.web3 = new Web3(window.ethereum)
				await window.ethereum.request({ method: 'eth_requestAccounts' })
				await this.loadBlockchainData()
			} else if (window.web3) {
				window.web3 = new Web3(window.web3.currentProvider)
				await this.loadBlockchainData()
			} else {
				this.setState({
					loading: false,
					error: 'Non-ethereum browser detected. Install MetaMask to use this dapp.'
				})
			}
		} catch (err) {
			console.error(err)
			this.setState({
				loading: false,
				error: err.message || 'Failed to connect wallet'
			})
		}
	}

	async loadBlockchainData() {
		const web3 = new Web3(window.ethereum || window.web3.currentProvider)

		const networkId = await web3.eth.net.getId()
		const accounts = await web3.eth.getAccounts()
		const account = accounts[0]

		const networkData = Aggregator.networks[networkId]
		if (!networkData) {
			this.setState({
				web3,
				account,
				loading: false,
				error: `Aggregator smart contract not detected on network ${networkId}. Run npm run ganache, npm run migrate, then connect MetaMask to that network.`
			})
			return
		}

		const aggregator = new web3.eth.Contract(Aggregator.abi, networkData.address)

		const dai_address = await aggregator.methods.dai().call()
		const cDAI_address = await aggregator.methods.cDai().call()
		const aaveLendingPool_address = await aggregator.methods.aaveLendingPool().call()

		const dai = new web3.eth.Contract(DAI_ABI, dai_address)
		const cDAI_contract = new web3.eth.Contract(cDAI_ABI, cDAI_address)
		const aaveLendingPool_contract = new web3.eth.Contract(AAVE_ABI, aaveLendingPool_address)

		this.setState({
			web3,
			account,
			aggregator,
			dai,
			dai_address,
			cDAI_contract,
			cDAI_address,
			aaveLendingPool_contract,
			aaveLendingPool_address,
			error: null
		})

		await this.loadAccountInfo({ web3, account, aggregator, dai, cDAI_address })
		this.setState({ loading: false })
	}

	async loadAccountInfo({ web3, account, aggregator, dai, cDAI_address } = {}) {
		const _web3 = web3 || this.state.web3
		const _account = account || this.state.account
		const _aggregator = aggregator || this.state.aggregator
		const _dai = dai || this.state.dai
		const _cDAI_address = cDAI_address || this.state.cDAI_address

		if (!_web3 || !_aggregator || !_dai) {
			return
		}

		let walletBalance = await _dai.methods.balanceOf(_account).call()
		let aggregatorBalance = await _aggregator.methods.amountDeposited().call()

		walletBalance = _web3.utils.fromWei(walletBalance, 'ether')
		aggregatorBalance = _web3.utils.fromWei(aggregatorBalance, 'ether')

		let activeProtocol = "None"
		if (aggregatorBalance !== "0") {
			const location = await _aggregator.methods.balanceWhere().call()
			activeProtocol = location.toLowerCase() === (_cDAI_address || '').toLowerCase()
				? "Compound"
				: "Aave"
		}

		this.setState({ walletBalance, aggregatorBalance, activeProtocol })
	}

	async depositHandler() {
		if (this.state.walletBalance === "0") {
			window.alert('No funds in wallet')
			return
		}

		if (Number(this.state.amountToDeposit) > Number(this.state.walletBalance)) {
			window.alert('Insufficient funds')
			return
		}

		if (Number(this.state.amountToDeposit) <= 0) {
			window.alert('Cannot be 0 or negative')
			return
		}

		try {
			const amount = this.state.web3.utils.toWei(this.state.amountToDeposit.toString(), 'ether')
			const compAPY = await getCompoundAPY(this.state.cDAI_contract)
			const aaveAPY = await getAaveAPY(this.state.aaveLendingPool_contract, this.state.dai_address)

			await this.state.dai.methods.approve(this.state.aggregator._address, amount)
				.send({ from: this.state.account })

			await this.state.aggregator.methods.deposit(amount, compAPY, aaveAPY)
				.send({ from: this.state.account })

			await this.loadAccountInfo()
		} catch (err) {
			console.error(err)
			window.alert(err.message || 'Deposit failed')
		}
	}

	async rebalanceHandler() {
		if (this.state.aggregatorBalance === "0") {
			window.alert('No funds in contract')
			return
		}

		try {
			const compAPY = await getCompoundAPY(this.state.cDAI_contract)
			const aaveAPY = await getAaveAPY(this.state.aaveLendingPool_contract, this.state.dai_address)

			if ((compAPY > aaveAPY) && (this.state.activeProtocol === "Compound")) {
				window.alert('Funds are already in the higher protocol')
				return
			}

			if ((aaveAPY > compAPY) && (this.state.activeProtocol === "Aave")) {
				window.alert('Funds are already in the higher protocol')
				return
			}

			await this.state.aggregator.methods.rebalance(compAPY, aaveAPY)
				.send({ from: this.state.account })

			await this.loadAccountInfo()
		} catch (err) {
			console.error(err)
			window.alert(err.message || 'Rebalance failed')
		}
	}

	async withdrawHandler() {
		if (this.state.aggregatorBalance === "0") {
			window.alert('No funds in contract')
			return
		}

		try {
			await this.state.aggregator.methods.withdraw()
				.send({ from: this.state.account })

			await this.loadAccountInfo()
		} catch (err) {
			console.error(err)
			window.alert(err.message || 'Withdraw failed')
		}
	}

	render() {
		return (
			<div>
				<NavBar account={this.state.account} />
				<div className="container-fluid">
					<main role="main" className="col-lg-12 text-center">
						<div className="row">
							<div className="col">
								<h1 className="my-5">Yield Aggregator</h1>
								<a
									href="http://www.dappuniversity.com/bootcamp"
									target="_blank"
									rel="noopener noreferrer"
								>
									<img src={logo} className="App-logo" alt="logo" />
								</a>
							</div>
						</div>
						{this.state.error && (
							<div className="row">
								<div className="col">
									<p className="text-danger">{this.state.error}</p>
								</div>
							</div>
						)}
						{this.state.loading ? (
							<div className="row">
								<div className="col">
									<p>Connecting to wallet...</p>
								</div>
							</div>
						) : !this.state.error && (
							<div className="row content">
								<div className="col user-controls">

									<form onSubmit={(e) => {
										e.preventDefault()
										this.depositHandler()
									}}>
										<input type="number" placeholder="Amount" onChange={(e) => this.setState({ amountToDeposit: e.target.value })} />
										<button type="submit">Deposit</button>
									</form>

									<button onClick={this.rebalanceHandler}>Rebalance</button>

									<button onClick={this.withdrawHandler}>Withdraw</button>

								</div>
								<div className="col user-stats">
									<p>Current Wallet Balance (DAI): {this.state.walletBalance}</p>
									<p>Amount Deposited to Aggregator (DAI): {this.state.aggregatorBalance}</p>
									<p>Active Protocol: {this.state.activeProtocol}</p>
								</div>
							</div>
						)}
					</main>

				</div>
			</div>
		);
	}
}

export default App;
