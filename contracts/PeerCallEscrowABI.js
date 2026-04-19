// contracts/PeerCallEscrowABI.js
// ABI for PeerCallEscrow.sol — keep in sync with the Solidity source.
export const ESCROW_ABI = [
  // Events
  'event Deposited(address indexed user, uint256 amount, uint256 timestamp)',
  'event Withdrawn(address indexed user, uint256 amount)',

  // User functions
  'function deposit() payable',
  'function emergencyWithdraw()',
  'function escrowBalance(address user) view returns (uint256)',
  'function lastDeposit(address user) view returns (uint256)',

  // Operator functions
  'function operatorWithdraw(address user, uint256 amount)',
  'function operatorConsume(address user, uint256 amount)',

  // Admin
  'function setOperator(address _operator)',
  'function collectRevenue()',
  'function owner() view returns (address)',
  'function operator() view returns (address)',
]

// Chain config for Base Sepolia (testnet) and Base Mainnet
export const CHAIN_CONFIG = {
  84532: {
    name: 'Base Sepolia',
    rpcUrl: 'https://sepolia.base.org',
    explorer: 'https://sepolia.basescan.org',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  },
  8453: {
    name: 'Base',
    rpcUrl: 'https://mainnet.base.org',
    explorer: 'https://basescan.org',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  },
  137: {
    name: 'Polygon',
    rpcUrl: 'https://polygon-rpc.com',
    explorer: 'https://polygonscan.com',
    nativeCurrency: { name: 'MATIC', symbol: 'MATIC', decimals: 18 },
  },
}
