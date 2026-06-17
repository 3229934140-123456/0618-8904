import { Router, type Request, type Response } from 'express'
import * as reportService from '../services/report.service.js'
import * as permissionService from '../services/permission.service.js'
import * as queryService from '../services/query.service.js'
import type { DrillDownFilter, PermissionLevel, QueryRequest } from '../../shared/types.js'

const router = Router()

router.post('/execute', async (req: Request, res: Response) => {
  try {
    const result = await queryService.executeQuery(req.body as QueryRequest)
    res.json(result)
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.get('/', async (req: Request, res: Response) => {
  try {
    const userId = (req.query.userId as string) || 'u-admin'
    const reports = await reportService.listReports(userId)
    res.json({ success: true, data: reports })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const userId = (req.query.userId as string) || 'u-admin'
    const report = await reportService.getReport(req.params.id)
    if (!report) {
      res.status(404).json({ success: false, error: 'Report not found' })
      return
    }
    const ok = await permissionService.canView(req.params.id, userId)
    if (!ok) {
      res.status(403).json({ success: false, error: '无查看权限' })
      return
    }
    res.json({ success: true, data: report })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.post('/', async (req: Request, res: Response) => {
  try {
    const data = { ...req.body, createdBy: req.body.createdBy || 'u-admin' }
    const report = await reportService.createReport(data)
    res.status(201).json({ success: true, data: report })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.put('/:id', async (req: Request, res: Response) => {
  try {
    const userId = (req.query.userId as string) || (req.body.userId as string) || 'u-admin'
    const ok = await permissionService.canEdit(req.params.id, userId)
    if (!ok) {
      res.status(403).json({ success: false, error: '无编辑权限' })
      return
    }
    const report = await reportService.updateReport(req.params.id, req.body)
    if (!report) {
      res.status(404).json({ success: false, error: 'Report not found' })
      return
    }
    res.json({ success: true, data: report })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const userId = (req.query.userId as string) || 'u-admin'
    const ok = await permissionService.canEdit(req.params.id, userId)
    if (!ok) {
      res.status(403).json({ success: false, error: '无编辑权限' })
      return
    }
    const deleted = await reportService.deleteReport(req.params.id)
    if (!deleted) {
      res.status(404).json({ success: false, error: 'Report not found' })
      return
    }
    res.json({ success: true })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.post('/:id/favorite', async (req: Request, res: Response) => {
  try {
    const userId = (req.body.userId as string) || 'u-admin'
    const report = await reportService.toggleFavorite(req.params.id, userId)
    if (!report) {
      res.status(404).json({ success: false, error: 'Report not found' })
      return
    }
    res.json({ success: true, data: report })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.post('/:id/execute', async (req: Request, res: Response) => {
  try {
    const userId = (req.body.userId as string) || 'u-admin'
    const ok = await permissionService.canView(req.params.id, userId)
    if (!ok) {
      res.status(403).json({ success: false, error: '无查看权限' })
      return
    }
    const drillDownFilters = req.body.drillDownFilters as DrillDownFilter[] | undefined
    const result = await reportService.executeReport(req.params.id, drillDownFilters)
    res.json({ success: true, data: result })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.post('/:id/drilldown', async (req: Request, res: Response) => {
  try {
    const userId = (req.body.userId as string) || 'u-admin'
    const ok = await permissionService.canView(req.params.id, userId)
    if (!ok) {
      res.status(403).json({ success: false, error: '无查看权限' })
      return
    }
    const drillDownFilters = req.body.drillDownFilters as DrillDownFilter[]
    if (!drillDownFilters || !Array.isArray(drillDownFilters)) {
      res.status(400).json({ success: false, error: 'drillDownFilters is required' })
      return
    }
    const result = await reportService.executeReport(req.params.id, drillDownFilters)
    res.json({ success: true, data: result })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.post('/:id/share', async (req: Request, res: Response) => {
  try {
    const userId = (req.query.userId as string) || (req.body.userId as string) || 'u-admin'
    const ok = await permissionService.canEdit(req.params.id, userId)
    if (!ok) {
      res.status(403).json({ success: false, error: '无编辑权限' })
      return
    }
    const { userIds, permission } = req.body as { userIds: string[]; permission: PermissionLevel }
    if (!userIds || !Array.isArray(userIds) || !permission) {
      res.status(400).json({ success: false, error: 'userIds and permission are required' })
      return
    }
    const permissions = await permissionService.shareReport(req.params.id, userIds, permission)
    res.json({ success: true, data: permissions })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.get('/:id/permissions', async (req: Request, res: Response) => {
  try {
    const userId = (req.query.userId as string) || 'u-admin'
    const ok = await permissionService.canView(req.params.id, userId)
    if (!ok) {
      res.status(403).json({ success: false, error: '无查看权限' })
      return
    }
    const permissions = await permissionService.getReportPermissions(req.params.id)
    res.json({ success: true, data: permissions })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.get('/:id/permission', async (req: Request, res: Response) => {
  try {
    const userId = (req.query.userId as string) || 'u-admin'
    const details = await permissionService.getPermissionDetails(req.params.id, userId)
    if (!details.canView) {
      res.status(403).json({ success: false, error: '无查看权限' })
      return
    }
    res.json({ success: true, data: details })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.get('/:id/tasks', async (req: Request, res: Response) => {
  try {
    const userId = (req.query.userId as string) || 'u-admin'
    const limit = parseInt(req.query.limit as string) || 20
    const ok = await permissionService.canView(req.params.id, userId)
    if (!ok) {
      res.status(403).json({ success: false, error: '无查看权限' })
      return
    }
    const tasks = await queryService.listAsyncTasksByReport(req.params.id, userId, limit)
    res.json({ success: true, data: tasks })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.put('/:id/permissions/:permId', async (req: Request, res: Response) => {
  try {
    const userId = (req.body.userId as string) || (req.query.userId as string) || 'u-admin'
    const ok = await permissionService.canEdit(req.params.id, userId)
    if (!ok) {
      res.status(403).json({ success: false, error: '无编辑权限' })
      return
    }
    const { permission } = req.body as { permission: PermissionLevel }
    if (!permission) {
      res.status(400).json({ success: false, error: 'permission is required' })
      return
    }
    const updated = await permissionService.updatePermission(req.params.permId, permission)
    if (!updated) {
      res.status(404).json({ success: false, error: 'Permission not found' })
      return
    }
    res.json({ success: true, data: updated })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.delete('/:id/permissions/:permId', async (req: Request, res: Response) => {
  try {
    const userId = (req.query.userId as string) || 'u-admin'
    const ok = await permissionService.canEdit(req.params.id, userId)
    if (!ok) {
      res.status(403).json({ success: false, error: '无编辑权限' })
      return
    }
    const removed = await permissionService.removePermission(req.params.permId)
    if (!removed) {
      res.status(404).json({ success: false, error: 'Permission not found' })
      return
    }
    res.json({ success: true })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

export default router
