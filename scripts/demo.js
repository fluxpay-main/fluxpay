/**
 * FluxPay â€” Demo Script
 * Runs a full end-to-end demo: registers agents, submits tasks, shows payments
 * Run: npm run demo
 */

import { config } from '../src/config.js'
import { AGENTS } from '../src/agents/registry.js'
import { orchestrate } from '../src/agents/orchestrator.js'
import { getBalance, getTransactions } from '../src/stellar/wallet.js'

async function main() {
  console.log(`
â•”â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•—
â•‘       ðŸ§  FluxPay â€” Full Demo                  â•‘
â•‘       AI Agent Marketplace with x402              â•‘
â•šâ•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  `)

  // Step 1: Show registered agents
  console.log('ðŸ¤– Registered Agents:')
  console.log('â”€'.repeat(60))
  for (const agent of AGENTS) {
    console.log(`  ${agent.name}`)
    console.log(`    Capability: ${agent.capability}`)
    console.log(`    Price: ${agent.price} ${agent.currency} | Model: ${agent.model}`)
    console.log()
  }

  // Step 2: Show wallet balances
  if (config.orchestratorAddress) {
    console.log('ðŸ’° Wallet Balances:')
    console.log('â”€'.repeat(60))
    const oBal = await getBalance(config.orchestratorAddress)
    console.log(`  Orchestrator: ${JSON.stringify(oBal)}`)
    if (config.serverAddress) {
      const sBal = await getBalance(config.serverAddress)
      console.log(`  Server:       ${JSON.stringify(sBal)}`)
    }
    console.log()
  }

  // Step 3: Run orchestration tasks
  const demoTasks = [
    {
      task: 'Research the latest trends in AI-powered payments on blockchain networks',
      budget: 0.15,
    },
    { task: 'Analyze the competitive landscape of decentralized agent marketplaces', budget: 0.1 },
    { task: 'Research quantum computing impact on cryptography', budget: 0.02 }, // Budget test!
  ]

  const allTxHashes = []

  for (let i = 0; i < demoTasks.length; i++) {
    const { task, budget } = demoTasks[i]
    console.log(`\n${'â•'.repeat(60)}`)
    console.log(`ðŸ“‹ Demo Task ${i + 1}/${demoTasks.length}`)
    console.log(`   Task:   "${task}"`)
    console.log(`   Budget: ${budget} USDC`)
    console.log('â•'.repeat(60))

    const logEvent = (event) => {
      const prefix =
        {
          orchestrator_start: 'ðŸŽ¯',
          orchestrator_plan: 'ðŸ“‹',
          agent_call: 'âš¡',
          agent_response: 'âœ…',
          payment: 'ðŸ’¸',
          x402_payment: 'ðŸ§¾',
          x402_retry: 'âš ï¸',
          budget_limit: 'ðŸ›‘',
          orchestrator_complete: 'ðŸ',
        }[event.type] || 'ðŸ“¡'
      console.log(`  ${prefix} ${event.type}: ${JSON.stringify(event).substring(0, 120)}`)
    }

    try {
      const result = await orchestrate(task, budget, logEvent)

      console.log(`\n  ðŸ“Š Result Summary:`)
      console.log(`     Agents used: ${result.agentsUsed}`)
      console.log(`     Total spent: ${result.totalSpent} USDC`)
      console.log(`     Payment protocol: ${result.paymentProtocol}`)
      console.log(`     x402 payments: ${result.x402PaymentCount}`)
      console.log(`     XLM fallback payments: ${result.xlmFallbackCount}`)
      console.log(`     Unpaid calls: ${result.unpaidCount}`)
      console.log(`     TX count:    ${result.txCount}`)
      console.log(`     Budget exhausted: ${result.budgetExhausted}`)
      console.log(`     Time: ${result.elapsed}`)

      // Collect TX hashes
      for (const p of result.payments) {
        if (p.txHash && p.txHash !== 'simulated') {
          allTxHashes.push(p.txHash)
          console.log(`     ðŸ”— TX: ${p.explorerUrl}`)
        }
      }
    } catch (err) {
      console.error(`  âŒ Task failed: ${err.message}`)
    }
  }

  // Step 4: Print all TX hashes
  console.log(`\n${'â•'.repeat(60)}`)
  console.log('ðŸ“œ All Stellar Testnet Transaction Hashes:')
  console.log('â”€'.repeat(60))
  if (allTxHashes.length > 0) {
    allTxHashes.forEach((hash, i) => {
      console.log(`  ${i + 1}. ${hash}`)
      console.log(`     https://stellar.expert/explorer/testnet/tx/${hash}`)
    })
  } else {
    console.log('  No real transactions (wallets may not be configured in .env)')
  }

  console.log(`\nâœ… Demo complete! ${allTxHashes.length} real Stellar transactions.`)
}

main().catch((err) => {
  console.error('Demo failed:', err)
  process.exit(1)
})
