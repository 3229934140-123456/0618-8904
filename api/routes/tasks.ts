import { Router, type Request, type Response } from 'express'
import * as queryService from '../services/query.service.js'

const router = Router()

router.get('/', async (_req: Request, res: Response) => {
  try {
    const tasks = await queryService.listAsyncTasks()
    res.json({ success: true, data: tasks })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const task = await queryService.getAsyncTask(req.params.id)
    if (!task) {
      res.status(404).json({ success: false, error: 'Task not found' })
      return
    }
    res.json({ success: true, data: task })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

export default router
