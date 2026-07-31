import express from 'express'
import db from '../db.js'

const router = express.Router()

// GET /api/v1/account/benefits
router.get('/account/benefits', async (req, res) => {
  res.json(await db.all('benefits'))
})

// GET /api/v1/account/benefit-flow
router.get('/account/benefit-flow', async (req, res) => {
  res.json(await db.all('benefitFlow'))
})

export default router
