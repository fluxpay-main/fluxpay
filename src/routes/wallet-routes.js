/**
 * Wallet Routes
 * GET /api/wallet/balances      — balances for all configured wallets
 * GET /api/wallet/transactions  — paginated transaction history
 */
import { config } from '../config.js'
import { getBalance, getTransactions } from '../stellar/wallet.js'
import { validateWalletTransactions } from '../requestValidation.js'

/**
 * @param {import('express').Application} app
 */
export function registerWalletRoutes(app) {
  app.get('/api/wallet/balances', async (_req, res, next) => {
    try {
      const wallets = {}

      if (config.serverAddress) {
        wallets.server = {
          address: config.serverAddress,
          balances: await getBalance(config.serverAddress),
        }
      }
      if (config.orchestratorAddress) {
        wallets.orchestrator = {
          address: config.orchestratorAddress,
          balances: await getBalance(config.orchestratorAddress),
        }
      }
      if (config.buyerAddress) {
        wallets.buyer = {
          address: config.buyerAddress,
          balances: await getBalance(config.buyerAddress),
        }
      }

      res.json(wallets)
    } catch (err) {
      next(err)
    }
  })

  app.get('/api/wallet/transactions', validateWalletTransactions, async (req, res, next) => {
    try {
      const address = req.query.address || config.orchestratorAddress || config.serverAddress
      if (!address) return res.json([])

      // Validate and clamp limit
      let limit = 20
      if (req.query.limit !== undefined) {
        const parsedLimit = parseInt(req.query.limit, 10)
        if (isNaN(parsedLimit) || parsedLimit <= 0 || String(parsedLimit) !== String(req.query.limit)) {
          const err = new Error('Invalid query parameter "limit". Must be a positive integer.')
          err.status = 400
          err.code = 'INVALID_LIMIT'
          return next(err)
        }
        limit = Math.max(1, Math.min(200, parsedLimit))
      }

      // Validate order/direction
      let order = 'desc'
      const directionParam = req.query.direction || req.query.order
      if (directionParam !== undefined) {
        const normalizedDir = String(directionParam).toLowerCase()
        if (normalizedDir !== 'asc' && normalizedDir !== 'desc') {
          const err = new Error('Invalid query parameter "direction"/"order". Must be "asc" or "desc".')
          err.status = 400
          err.code = 'INVALID_DIRECTION'
          return next(err)
        }
        order = normalizedDir
      }

      // Validate cursor/page
      const cursor = req.query.cursor || req.query.page || null
      if (cursor !== null && typeof cursor !== 'string') {
        const err = new Error('Invalid query parameter "cursor"/"page". Must be a string.')
        err.status = 400
        err.code = 'INVALID_CURSOR'
        return next(err)
      }

      const txs = await getTransactions(address, limit, cursor, order)
      res.json(txs)
    } catch (err) {
      next(err)
    }
  })
}
