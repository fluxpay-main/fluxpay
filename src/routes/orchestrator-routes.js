/**
 * Orchestrator Routes
 * POST /api/orchestrate — run a multi-agent task
 * GET  /api/orchestrate — same, for easy browser testing
 * GET  /api/runs        — list recent run history
 */
import { orchestrate } from '../agents/orchestrator.js'
import { validateOrchestrate } from '../requestValidation.js'
import { logger } from '../logger.js'

/**
 * @param {import('express').Application} app
 * @param {{ broadcast: Function, runHistoryStore: object }} deps
 */
export function registerOrchestratorRoutes(app, { broadcast, runHistoryStore }) {
  /**
   * Run orchestration — POST is the canonical method.
   * Accepts { task: string, budget?: number } in the request body.
   */
  app.post('/api/orchestrate', validateOrchestrate, async (req, res, next) => {
    try {
      const { task, budget } = req.validated
      const budgetNum = parseFloat(budget) || 0.15

      const run = await runHistoryStore.createRun({ task, budget: budgetNum, source: 'POST /api/orchestrate' })
      const runBroadcast = (event) => {
        const eventWithRun = { ...event, runId: run.id }
        broadcast(eventWithRun)
        runHistoryStore.appendEvent(run.id, eventWithRun).catch((err) => {
          logger.warn('run_history_append_failed', { runId: run.id, error: err.message })
        })
      }

      let result
      try {
        result = await orchestrate(task, budgetNum, runBroadcast, { correlationId: req.requestId })
        await runHistoryStore.completeRun(run.id, result)
      } catch (err) {
        await runHistoryStore.failRun(run.id, err)
        throw err
      }

      result.runId = run.id
      res.json(result)
    } catch (err) {
      next(err)
    }
  })

  /** GET variant — convenient for browser testing and demos. */
  app.get('/api/orchestrate', validateOrchestrate, async (req, res, next) => {
    try {
      const task = req.validated.task || 'Research AI payments'
      const budget = parseFloat(req.validated.budget) || 0.15

      const run = await runHistoryStore.createRun({ task, budget, source: 'GET /api/orchestrate' })
      const runBroadcast = (event) => {
        const eventWithRun = { ...event, runId: run.id }
        broadcast(eventWithRun)
        runHistoryStore.appendEvent(run.id, eventWithRun).catch((err) => {
          logger.warn('run_history_append_failed', { runId: run.id, error: err.message })
        })
      }

      let result
      try {
        result = await orchestrate(task, budget, runBroadcast, { correlationId: req.requestId })
        await runHistoryStore.completeRun(run.id, result)
      } catch (err) {
        await runHistoryStore.failRun(run.id, err)
        throw err
      }

      result.runId = run.id
      res.json(result)
    } catch (err) {
      next(err)
    }
  })

  /** List recent orchestration runs. */
  app.get('/api/runs', async (req, res, next) => {
    try {
      const limit = req.query.limit || 20
      const runs = await runHistoryStore.listRecent(limit)
      res.json({ count: runs.length, runs })
    } catch (err) {
      next(err)
    }
  })
}
