import { Router, type Request, type Response } from 'express'
import * as scheduleService from '../services/schedule.service.js'
import * as permissionService from '../services/permission.service.js'
import { getDb } from '../db/database.js'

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
    const userId = (req.body.userId as string) || (req.query.userId as string) || 'u-admin'
    const reportId = req.body.reportId as string
    if (!reportId) {
      res.status(400).json({ success: false, error: 'reportId is required' })
      return
    }
    const canEdit = await permissionService.canEdit(reportId, userId)
    if (!canEdit) {
      res.status(403).json({ success: false, error: '无编辑权限，无法创建定时任务' })
      return
    }
    const schedule = await scheduleService.createSchedule(req.body)
    res.status(201).json({ success: true, data: schedule })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

async function getScheduleReportId(scheduleId: string): Promise<string | null> {
  const db = await getDb()
  const row = db.prepare('SELECT report_id FROM schedule_tasks WHERE id = ?').get(scheduleId) as { report_id: string } | undefined
  return row?.report_id || null
}

router.put('/:id', async (req: Request, res: Response) => {
  try {
    const userId = (req.body.userId as string) || (req.query.userId as string) || 'u-admin'
    const reportId = await getScheduleReportId(req.params.id)
    if (!reportId) {
      res.status(404).json({ success: false, error: 'Schedule not found' })
      return
    }
    const canEdit = await permissionService.canEdit(reportId, userId)
    if (!canEdit) {
      res.status(403).json({ success: false, error: '无编辑权限，无法修改定时任务' })
      return
    }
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
    const userId = (req.query.userId as string) || 'u-admin'
    const reportId = await getScheduleReportId(req.params.id)
    if (!reportId) {
      res.status(404).json({ success: false, error: 'Schedule not found' })
      return
    }
    const canEdit = await permissionService.canEdit(reportId, userId)
    if (!canEdit) {
      res.status(403).json({ success: false, error: '无编辑权限，无法删除定时任务' })
      return
    }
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
    const userId = (req.query.userId as string) || 'u-admin'
    const reportId = await getScheduleReportId(req.params.id)
    if (!reportId) {
      res.status(404).json({ success: false, error: 'Schedule not found' })
      return
    }
    const canView = await permissionService.canView(reportId, userId)
    if (!canView) {
      res.status(403).json({ success: false, error: '无查看权限' })
      return
    }
    const logs = await scheduleService.getScheduleLogs(req.params.id)
    res.json({ success: true, data: logs })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

export default router
