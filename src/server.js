/**
 * FluxPay — Express Application Entry Point
 *
 * Responsibilities:
 *  - Load and validate configuration at startup
 *  - Compose middleware stack
 *  - Initialize x402 payment middleware
 *  - Set up SSE broadcast channel
 *  - Mount all route modules
 *  - Start the HTTP server
 */

import express from 'express'
import cors from 'cors'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

import { config } from './config.js'
import { logger } from './logger.js'
import { pricingConfig } from './pricing.config.js'
import { validateAll, formatValidationErrors } from './pricing.validator.js'
import { requestId, requestLogger, errorHandler } from './middleware/errorHandler.js'
import { orchestrateLimiter, defaultLimiter } from './middleware/rateLimiter.js'
import { createRunHistoryStore } from './storage/run-history.js'

import { registerPremiumRoutes } from './routes/premium-routes.js'
import { registerAgentRoutes } from './routes/agent-routes.js'
import { registerWalletRoutes } from './routes/wallet-routes.js'
import { registerOrchestratorRoutes } from './routes/orchestrator-routes.js'
import { registerStatusRoutes } from './routes/status-routes.js'
import { registerConfigRoutes } from './routes/config-routes.js'

import { runResearch, runSummary, runAnalysis, runCode } from './agents/services.js'

// x402 imports
import { paymentMiddlewareFromConfig } from '@x402/express'
import { HTTPFacilitatorClient } from '@x402/core/server'
import { ExactStellarScheme } from '@x402/stellar/exact/server'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// ─── Validate pricing config at startup ─────────────────────────────────────
const pricingValidation = validateAll(pricingConfig, {
  network: config.network,
  payTo: config.serverAddress,
})

if (!pricingValidation.valid) {
  logger.error('pricing_config_validation_failed', { errors: pricingValidation.errors })
  logger.error('pricing_config_validation_details', { details: formatValidationErrors(pricingValidation) })
  process.exit(1)
}
logger.info('pricing_config_validated')

// ─── App setup ───────────────────────────────────────────────────────────────
const app = express()

app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? false
    : ['http://localhost:3001', 'http://127.0.0.1:3001'],
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'X-Admin-Token', 'X-Request-Id'],
}))
app.use(express.json())
app.use(express.static(path.join(__dirname, '..', 'public')))
app.use(requestId)
app.use(requestLogger)

// ─── SSE broadcast channel ───────────────────────────────────────────────────
const sseClients = []

/**
 * Broadcast an event to all connected SSE clients.
 * @param {object} event
 */
function broadcast(event) {
  const data = JSON.stringify(event)
  sseClients.forEach((res) => res.write(`data: ${data}\n\n`))
}

app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  res.flushHeaders()
  res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() })}\n\n`)

  sseClients.push(res)
  req.on('close', () => {
    const idx = sseClients.indexOf(res)
    if (idx !== -1) sseClients.splice(idx, 1)
  })
})

// ─── x402 payment middleware ─────────────────────────────────────────────────
let x402MiddlewareReady = false

if (config.serverAddress) {
  try {
    const facilitatorClient = new HTTPFacilitatorClient({ url: config.facilitatorUrl })
    const stellarScheme = new ExactStellarScheme()
    const x402PricingConfig = pricingConfig.getX402Config({
      network: config.network,
      payTo: config.serverAddress,
    })
    app.use(paymentMiddlewareFromConfig(x402PricingConfig, facilitatorClient, [
      { network: config.network, server: stellarScheme },
    ]))
    x402MiddlewareReady = true
    logger.info('x402_middleware_active')
  } catch (err) {
    logger.warn('x402_middleware_init_failed', { error: err.message })
  }
} else {
  logger.warn('x402_paywall_disabled', { reason: 'SERVER_STELLAR_ADDRESS not configured' })
}

// ─── Run history store ────────────────────────────────────────────────────────
const runHistoryStore = await createRunHistoryStore(config)

// ─── Free internal agent endpoints (no paywall) ──────────────────────────────
app.get('/api/research', defaultLimiter, async (req, res, next) => {
  try {
    const topic = req.query.topic || 'AI payments'
    const result = await runResearch(topic)
    res.json({ agent: 'research-bot', topic, result, cost: '0.01 USDC' })
  } catch (err) { next(err) }
})

app.get('/api/summarize', defaultLimiter, async (req, res, next) => {
  try {
    const text = req.query.text || ''
    const result = await runSummary(text)
    res.json({ agent: 'summary-bot', result, cost: '0.01 USDC' })
  } catch (err) { next(err) }
})

app.get('/api/analyze', defaultLimiter, async (req, res, next) => {
  try {
    const topic = req.query.topic || ''
    const result = await runAnalysis(topic)
    res.json({ agent: 'analyst-bot', topic, result, cost: '0.05 USDC' })
  } catch (err) { next(err) }
})

app.get('/api/code', defaultLimiter, async (req, res, next) => {
  try {
    const prompt = req.query.prompt || ''
    const result = await runCode(prompt)
    res.json({ agent: 'code-bot', result, cost: '0.03 USDC' })
  } catch (err) { next(err) }
})

// ─── Route modules ────────────────────────────────────────────────────────────
registerPremiumRoutes(app, { broadcast })
registerAgentRoutes(app)
registerWalletRoutes(app)
registerOrchestratorRoutes(app, { broadcast, runHistoryStore })
registerStatusRoutes(app, { x402MiddlewareReady })
registerConfigRoutes(app)

// ─── Dashboard fallback ───────────────────────────────────────────────────────
app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'))
})

// ─── Centralized error handler (must be last) ─────────────────────────────────
app.use(errorHandler)

// ─── Start server ─────────────────────────────────────────────────────────────
const PORT = config.port
app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════╗
║         🧠 FluxPay – AI Agent Marketplace         ║
║         x402 Micropayments on Stellar Testnet     ║
╠═══════════════════════════════════════════════════╣
║  Dashboard:  http://localhost:${PORT}               ║
║  API:        http://localhost:${PORT}/api/status     ║
║  Agents:     http://localhost:${PORT}/api/agents     ║
║  Events:     http://localhost:${PORT}/api/events     ║
╠═══════════════════════════════════════════════════╣
║  Network:    ${config.network.padEnd(34)}║
║  Claude AI:  ${(config.anthropicApiKey ? '✅ Connected' : '❌ No API key').padEnd(34)}║
║  x402:       ${(config.serverAddress ? '✅ Active' : '⚠️  No wallet').padEnd(34)}║
╚═══════════════════════════════════════════════════╝
  `)
})
