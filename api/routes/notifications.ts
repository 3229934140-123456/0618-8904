import { Router, type Request, type Response } from 'express'
import * as notifService from '../services/notification.service.js'

const router = Router()

router.get('/', async (req: Request, res: Response) => {
  try {
    const userId = (req.query.userId as string) || 'u-admin'
    const notifications = await notifService.listNotifications(userId)
    res.json({ success: true, data: notifications })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.put('/:id/read', async (req: Request, res: Response) => {
  try {
    const notification = await notifService.markRead(req.params.id)
    if (!notification) {
      res.status(404).json({ success: false, error: 'Notification not found' })
      return
    }
    res.json({ success: true, data: notification })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.put('/read-all', async (req: Request, res: Response) => {
  try {
    const userId = (req.body.userId as string) || 'u-admin'
    await notifService.markAllRead(userId)
    res.json({ success: true })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

export default router
