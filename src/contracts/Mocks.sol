pragma solidity ^0.5.16;

/**
 * Minimal local stand-ins for DAI / Compound cDAI / Aave V2 so the Aggregator
 * demo works without relying on deprecated mainnet markets.
 */

contract MockDAI {
    string public name = "Mock DAI";
    string public symbol = "DAI";
    uint8 public decimals = 18;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    uint256 public totalSupply;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    function mint(address to, uint256 amount) external returns (bool) {
        balanceOf[to] += amount;
        totalSupply += amount;
        emit Transfer(address(0), to, amount);
        return true;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        require(balanceOf[msg.sender] >= amount, "DAI: balance");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        emit Transfer(msg.sender, to, amount);
        return true;
    }

    function transferFrom(
        address from,
        address to,
        uint256 amount
    ) external returns (bool) {
        require(balanceOf[from] >= amount, "DAI: balance");
        require(allowance[from][msg.sender] >= amount, "DAI: allowance");
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
        return true;
    }
}

interface IMockDAI {
    function transferFrom(
        address from,
        address to,
        uint256 amount
    ) external returns (bool);

    function transfer(address to, uint256 amount) external returns (bool);

    function balanceOf(address account) external view returns (uint256);

    function approve(address spender, uint256 amount) external returns (bool);
}

contract MockCDAI {
    IMockDAI public dai;
    uint256 public supplyRatePerBlock;
    mapping(address => uint256) public balanceOf;
    uint256 public totalSupply;

    constructor(address _dai) public {
        dai = IMockDAI(_dai);
        // ~3% APY under the frontend's Compound math assumptions
        // dailyRate ≈ 8.1e-5 → per-block ≈ daily/6570 → * 1e18
        supplyRatePerBlock = 12338459148;
    }

    function setSupplyRatePerBlock(uint256 rate) external {
        supplyRatePerBlock = rate;
    }

    function mint(uint256 amount) external returns (uint256) {
        require(dai.transferFrom(msg.sender, address(this), amount), "cDAI: pull");
        balanceOf[msg.sender] += amount;
        totalSupply += amount;
        return 0; // Compound NO_ERROR
    }

    function redeem(uint256 amount) external returns (uint256) {
        require(balanceOf[msg.sender] >= amount, "cDAI: balance");
        balanceOf[msg.sender] -= amount;
        totalSupply -= amount;
        require(dai.transfer(msg.sender, amount), "cDAI: push");
        return 0;
    }
}

contract MockAToken {
    string public symbol = "aDAI";
    mapping(address => uint256) public balanceOf;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
    }

    function burn(address from, uint256 amount) external {
        require(balanceOf[from] >= amount, "aDAI: balance");
        balanceOf[from] -= amount;
    }
}

contract MockAaveLendingPool {
    IMockDAI public dai;
    MockAToken public aToken;
    uint128 public liquidityRate;

    constructor(address _dai, address _aToken) public {
        dai = IMockDAI(_dai);
        aToken = MockAToken(_aToken);
        // ~2% APY under the frontend's Aave scaling (rate / 1e7)
        liquidityRate = 2e25;
    }

    function setLiquidityRate(uint128 rate) external {
        liquidityRate = rate;
    }

    function deposit(
        address /* asset */,
        uint256 amount,
        address onBehalfOf,
        uint16 /* referralCode */
    ) external {
        require(dai.transferFrom(msg.sender, address(this), amount), "Aave: pull");
        aToken.mint(onBehalfOf, amount);
    }

    function withdraw(
        address /* asset */,
        uint256 amount,
        address to
    ) external {
        aToken.burn(msg.sender, amount);
        require(dai.transfer(to, amount), "Aave: push");
    }

    function getReserveData(address /* asset */)
        external
        view
        returns (
            uint256 configuration,
            uint128 liquidityIndex,
            uint128 variableBorrowIndex,
            uint128 currentLiquidityRate,
            uint128 currentVariableBorrowRate,
            uint128 currentStableBorrowRate,
            uint40 lastUpdateTimestamp,
            address aTokenAddress,
            address stableDebtTokenAddress,
            address variableDebtTokenAddress,
            address interestRateStrategyAddress,
            uint8 id
        )
    {
        return (
            0,
            0,
            0,
            liquidityRate,
            0,
            0,
            0,
            address(aToken),
            address(0),
            address(0),
            address(0),
            0
        );
    }
}
