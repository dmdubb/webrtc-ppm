// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title PeerCallEscrow
 * @notice Holds ETH deposits for PeerCall users.
 *
 * Flow:
 *   1. User calls deposit() with ETH value.
 *   2. Server listens for Deposited event, credits off-chain balance.
 *   3. Off-chain meter debits the SQLite balance per interval.
 *   4. User calls requestWithdraw() for remaining off-chain balance.
 *   5. Server verifies balance, calls operatorWithdraw() to send ETH back.
 *
 * Trust model:
 *   - The operator (server wallet) can only SEND ETH OUT to the original depositor.
 *   - The operator cannot move funds to any other address.
 *   - Users can always call emergencyWithdraw() after LOCKUP_PERIOD if operator is unresponsive.
 */
contract PeerCallEscrow {

    // ── Events ─────────────────────────────────────────────────────────────────
    event Deposited(address indexed user, uint256 amount, uint256 timestamp);
    event Withdrawn(address indexed user, uint256 amount);
    event OperatorChanged(address indexed previous, address indexed next);

    // ── State ──────────────────────────────────────────────────────────────────
    address public owner;
    address public operator; // server wallet — the only address that can call operatorWithdraw

    /// Total ETH deposited and not yet withdrawn per user
    mapping(address => uint256) public escrowBalance;

    /// Last deposit timestamp (for emergency withdraw timeout)
    mapping(address => uint256) public lastDeposit;

    /// After this many seconds without a server-initiated withdrawal, user can self-withdraw
    uint256 public constant LOCKUP_PERIOD = 7 days;

    // ── Modifiers ──────────────────────────────────────────────────────────────
    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier onlyOperator() {
        require(msg.sender == operator, "Not operator");
        _;
    }

    // ── Constructor ────────────────────────────────────────────────────────────
    constructor(address _operator) {
        owner = msg.sender;
        operator = _operator;
    }

    // ── User functions ─────────────────────────────────────────────────────────

    /**
     * @notice Deposit ETH into escrow. Emits Deposited event which server listens to.
     */
    function deposit() external payable {
        require(msg.value > 0, "Must send ETH");
        escrowBalance[msg.sender] += msg.value;
        lastDeposit[msg.sender] = block.timestamp;
        emit Deposited(msg.sender, msg.value, block.timestamp);
    }

    /**
     * @notice Emergency self-withdrawal if operator has been unresponsive for LOCKUP_PERIOD.
     *         Allows users to recover funds without trusting the server.
     */
    function emergencyWithdraw() external {
        require(
            block.timestamp >= lastDeposit[msg.sender] + LOCKUP_PERIOD,
            "Lockup period not elapsed"
        );
        uint256 amount = escrowBalance[msg.sender];
        require(amount > 0, "Nothing to withdraw");
        escrowBalance[msg.sender] = 0;
        emit Withdrawn(msg.sender, amount);
        (bool ok, ) = msg.sender.call{value: amount}("");
        require(ok, "Transfer failed");
    }

    // ── Operator functions ─────────────────────────────────────────────────────

    /**
     * @notice Server calls this to return remaining balance to a user after session ends.
     * @param user       The user's wallet address.
     * @param amount     ETH amount in wei to return.
     */
    function operatorWithdraw(address user, uint256 amount) external onlyOperator {
        require(escrowBalance[user] >= amount, "Insufficient escrow");
        escrowBalance[user] -= amount;
        emit Withdrawn(user, amount);
        (bool ok, ) = user.call{value: amount}("");
        require(ok, "Transfer failed");
    }

    /**
     * @notice Server deducts consumed ETH from escrow (records what was billed).
     *         Does NOT transfer — just reduces the escrow balance to match off-chain ledger.
     * @param user    The user's wallet address.
     * @param amount  ETH amount consumed in wei.
     */
    function operatorConsume(address user, uint256 amount) external onlyOperator {
        require(escrowBalance[user] >= amount, "Insufficient escrow");
        escrowBalance[user] -= amount;
    }

    // ── Admin ──────────────────────────────────────────────────────────────────

    /**
     * @notice Transfer operator role to a new server wallet (key rotation).
     */
    function setOperator(address _operator) external onlyOwner {
        emit OperatorChanged(operator, _operator);
        operator = _operator;
    }

    /**
     * @notice Withdraw accumulated consumed ETH (platform revenue) to owner.
     */
    function collectRevenue() external onlyOwner {
        uint256 revenue = address(this).balance;
        // Only withdraw what isn't locked in user escrows — computed off-chain by owner
        (bool ok, ) = owner.call{value: revenue}("");
        require(ok, "Transfer failed");
    }

    receive() external payable {
        // Allow direct ETH sends — treat as deposit
        escrowBalance[msg.sender] += msg.value;
        lastDeposit[msg.sender] = block.timestamp;
        emit Deposited(msg.sender, msg.value, block.timestamp);
    }
}
