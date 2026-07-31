import express from 'express'
import db from '../db.js'

const router = express.Router()

// GET /api/v1/dashboard/overview
router.get('/dashboard/overview', async (req, res) => {
  res.json(await db.get('dashboardOverview'))
})

export default router
