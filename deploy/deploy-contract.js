#!/usr/bin/env node
// deploy/deploy-contract.js
// Deploy PeerCallEscrow.sol to Base Sepolia (or any EVM chain).
//
// Requirements:
//   npm install ethers solc   (or: bun add ethers solc)
//
// Usage:
//   DEPLOYER_PRIVATE_KEY=0x... OPERATOR_ADDRESS=0x... \
//     RPC_URL=https://sepolia.base.org node deploy/deploy-contract.js
//
// After deployment, update .env:
//   NUXT_PUBLIC_ESCROW_CONTRACT_ADDRESS=<deployed address>

import { ethers } from 'ethers'
import { readFileSync, writeFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import solc from 'solc'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(__dirname, '..')

// ── Config ────────────────────────────────────────────────────────────────────
const {
  DEPLOYER_PRIVATE_KEY,
  OPERATOR_ADDRESS,
  RPC_URL = 'https://sepolia.base.org',
} = process.env

if (!DEPLOYER_PRIVATE_KEY) {
  console.error('❌  DEPLOYER_PRIVATE_KEY env var required')
  process.exit(1)
}
if (!OPERATOR_ADDRESS || !ethers.isAddress(OPERATOR_ADDRESS)) {
  console.error('❌  OPERATOR_ADDRESS env var required (a valid Ethereum address)')
  process.exit(1)
}

// ── Compile ───────────────────────────────────────────────────────────────────
console.log('🔨 Compiling PeerCallEscrow.sol …')

const contractPath = resolve(ROOT, 'contracts/PeerCallEscrow.sol')
const source = readFileSync(contractPath, 'utf8')

const solcInput = {
  language: 'Solidity',
  sources: { 'PeerCallEscrow.sol': { content: source } },
  settings: {
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
    optimizer: { enabled: true, runs: 200 },
  },
}

const compiled = JSON.parse(solc.compile(JSON.stringify(solcInput)))

if (compiled.errors?.some(e => e.severity === 'error')) {
  console.error('❌  Compilation errors:')
  compiled.errors.forEach(e => console.error(e.formattedMessage))
  process.exit(1)
}

const contract = compiled.contracts['PeerCallEscrow.sol']['PeerCallEscrow']
const abi = contract.abi
const bytecode = '0x' + contract.evm.bytecode.object

console.log('✅ Compiled successfully')

// ── Deploy ────────────────────────────────────────────────────────────────────
console.log(`\n🚀 Deploying to ${RPC_URL} …`)

const provider = new ethers.JsonRpcProvider(RPC_URL)
const wallet = new ethers.Wallet(DEPLOYER_PRIVATE_KEY, provider)

console.log(`   Deployer: ${wallet.address}`)
console.log(`   Operator: ${OPERATOR_ADDRESS}`)

const balance = await provider.getBalance(wallet.address)
console.log(`   Balance:  ${ethers.formatEther(balance)} ETH`)

if (balance === 0n) {
  console.error('❌  Deployer wallet has no ETH. Fund it at https://www.coinbase.com/faucets/base-ethereum-goerli-faucet')
  process.exit(1)
}

const factory = new ethers.ContractFactory(abi, bytecode, wallet)
const deployTx = await factory.deploy(OPERATOR_ADDRESS)
console.log(`\n   Tx hash: ${deployTx.deploymentTransaction().hash}`)
console.log('   Waiting for 2 confirmations …')

await deployTx.waitForDeployment()
const address = await deployTx.getAddress()

console.log(`\n✅ PeerCallEscrow deployed at: ${address}`)

// ── Write ABI + address ───────────────────────────────────────────────────────
const abiOutPath = resolve(ROOT, 'contracts/PeerCallEscrow.abi.json')
writeFileSync(abiOutPath, JSON.stringify(abi, null, 2))
console.log(`   ABI saved to: contracts/PeerCallEscrow.abi.json`)

console.log(`
─────────────────────────────────────────────────────
Add this to your .env:

  NUXT_PUBLIC_ESCROW_CONTRACT_ADDRESS=${address}

─────────────────────────────────────────────────────
`)
