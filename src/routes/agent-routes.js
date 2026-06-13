/**
 * Agent Registry Routes
 * GET /api/agents        — list all agents
 * GET /api/agents/discover/:capability — search by capability
 * GET /api/agents/:id   — get agent by ID
 */
import { AGENTS, discoverAgents, getAgentById } from '../agents/registry.js'

/**
 * @param {import('express').Application} app
 */
export function registerAgentRoutes(app) {
  app.get('/api/agents', (_req, res) => {
    res.json(AGENTS)
  })

  app.get('/api/agents/discover/:capability', (req, res) => {
    const results = discoverAgents(req.params.capability)
    res.json(results)
  })

  app.get('/api/agents/:id', (req, res, next) => {
    const agent = getAgentById(req.params.id)
    if (!agent) {
      const err = new Error('Agent not found')
      err.status = 404
      err.code = 'NOT_FOUND'
      return next(err)
    }
    res.json(agent)
  })
}
