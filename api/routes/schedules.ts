import { Router, type Request, type Response } from 'express'
import * as scheduleService from '../services/schedule.service.js'

const router = Router()

router.get('/', async (_req: Request, res: Response) => {
  try {
    const schedules = await scheduleService.listSchedules()
    res.json({ success: true, data: schedules })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.post('/', async (req: Request, res: Response) => {
  try {
    const schedule = await scheduleService.createSchedule(req.body)
    res.status(201).json({ success: true, data: schedule })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.put('/:id', async (req: Request, res: Response) => {
  try {
    const schedule = await scheduleService.updateSchedule(req.params.id, req.body)
    if (!schedule) {
      res.status(404).json({ success: false, error: 'Schedule not found' })
      return
    }
    res.json({ success: true, data: schedule })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const deleted = await scheduleService.deleteSchedule(req.params.id)
    if (!deleted) {
      res.status(404).json({ success: false, error: 'Schedule not found' })
      return
    }
    res.json({ success: true })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.get('/:id/logs', async (req: Request, res: Response) => {
  try {
    const logs = await scheduleService.getScheduleLogs(req.params.id)
    res.json({ success: true, data: logs })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

export default router
