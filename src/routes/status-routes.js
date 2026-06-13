/**
 * System Status & Health Routes
 * GET /healthz  — liveness probe
 * GET /readyz   — readiness probe
 * GET /api/status — full system status
 */
import { config } from '../config.js'
import { pricingConfig } from '../pricing.config.js'
import { AGENTS } from '../agents/registry.js'

/**
 * @param {import('express').Application} app
 * @param {{ x402MiddlewareReady: boolean }} deps
 */
export function registerStatusRoutes(app, { x402MiddlewareReady }) {
  app.get('/healthz', (_req, res) => {
    res.json({
      status: 'ok',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    })
  })

  app.get('/readyz', (_req, res) => {
    const anthropicConfigured = !!config.anthropicApiKey
    const x402Enabled = !!config.serverAddress

    const components = {
      app: { ready: true, description: 'Core HTTP server initialized' },
      anthropic: {
        configured: anthropicConfigured,
        ready: anthropicConfigured,
        description: anthropicConfigured
          ? 'Anthropic API key is configured for Claude-powered agents'
          : 'Missing Anthropic API key; demo fallback responses are available',
      },
      x402: {
        enabled: x402Enabled,
        ready: !x402Enabled || (x402MiddlewareReady && !!config.facilitatorUrl),
        description: x402Enabled
          ? x402MiddlewareReady
            ? 'x402 payment middleware initialized'
            : 'x402 is enabled but middleware initialization failed'
          : 'x402 paywall is disabled; premium endpoints are not protected by payments',
      },
    }

    const ready = Object.values(components).every((c) => c.ready)
    const payload = { status: ready ? 'ready' : 'not_ready', ready, timestamp: new Date().toISOString(), components }
    res.status(ready ? 200 : 503).json(payload)
  })

  app.get('/api/status', (_req, res) => {
    const premiumEndpoints = pricingConfig
      .getAllPricingInfo()
      .map((info) => `${info.endpoint} (${info.price})`)

    res.json({
      name: 'FluxPay',
      version: '1.0.0',
      description: 'AI Agent Marketplace with x402 Micropayments on Stellar',
      status: 'online',
      network: config.network,
      facilitator: config.facilitatorUrl,
      agents: AGENTS.length,
      x402: {
        enabled: !!config.serverAddress,
        middleware: '@x402/express (paymentMiddlewareFromConfig)',
        client: '@x402/fetch (wrapFetchWithPayment + ExactStellarScheme)',
        premiumEndpoints,
        pricing: pricingConfig.getAllPricingInfo(),
        flow: '402 → wrapFetchWithPayment signs USDC tx → retry with X-PAYMENT → facilitator settles on-chain → 200',
      },
      wallets: {
        server: config.serverAddress ? `${config.serverAddress.slice(0, 8)}...` : 'not configured',
        orchestrator: config.orchestratorAddress ? `${config.orchestratorAddress.slice(0, 8)}...` : 'not configured',
        buyer: config.buyerAddress ? `${config.buyerAddress.slice(0, 8)}...` : 'not configured',
      },
      claudeEnabled: !!config.anthropicApiKey,
      runHistory: {
        storage: config.runHistoryStorage,
        file: config.runHistoryStorage === 'file' ? config.runHistoryFile : null,
        maxRuns: config.runHistoryMaxRuns,
      },
    })
  })
}
