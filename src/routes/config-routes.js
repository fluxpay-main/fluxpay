/**
 * Configuration Routes
 * GET  /api/config/apikey — check if Anthropic key is set
 * POST /api/config/apikey — update Anthropic key at runtime
 */
import { config } from '../config.js'
import { setApiKey } from '../agents/services.js'
import { adminAuth } from '../middleware/auth.js'
import { apikeyLimiter } from '../middleware/rateLimiter.js'
import { validateConfigApiKey } from '../requestValidation.js'
import { logger } from '../logger.js'

/**
 * @param {import('express').Application} app
 */
export function registerConfigRoutes(app) {
  app.get('/api/config/apikey', apikeyLimiter, (_req, res) => {
    const key = config.anthropicApiKey || ''
    res.json({
      configured: !!key,
      masked: key ? `sk-ant-...${key.slice(-6)}` : null,
    })
  })

  app.post('/api/config/apikey', apikeyLimiter, adminAuth, validateConfigApiKey, (req, res, next) => {
    try {
      const { apiKey } = req.validated
      // Security: log only that a key was set — never log the key value itself
      logger.info('api_key_updated', { correlationId: req.requestId })
      setApiKey(apiKey)
      res.json({ success: true, masked: `sk-ant-...${apiKey.slice(-6)}` })
    } catch (err) {
      next(err)
    }
  })
}
