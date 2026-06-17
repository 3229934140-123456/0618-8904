import { Router, type Request, type Response } from 'express'
import * as dsService from '../services/datasource.service.js'
import * as metaService from '../services/metadata.service.js'

const router = Router()

router.get('/', async (_req: Request, res: Response) => {
  try {
    const dataSources = await dsService.listDataSources()
    res.json({ success: true, data: dataSources })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const ds = await dsService.getDataSource(req.params.id)
    if (!ds) {
      res.status(404).json({ success: false, error: 'Data source not found' })
      return
    }
    res.json({ success: true, data: ds })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.post('/', async (req: Request, res: Response) => {
  try {
    const ds = await dsService.createDataSource(req.body)
    res.status(201).json({ success: true, data: ds })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.put('/:id', async (req: Request, res: Response) => {
  try {
    const ds = await dsService.updateDataSource(req.params.id, req.body)
    if (!ds) {
      res.status(404).json({ success: false, error: 'Data source not found' })
      return
    }
    res.json({ success: true, data: ds })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const deleted = await dsService.deleteDataSource(req.params.id)
    if (!deleted) {
      res.status(404).json({ success: false, error: 'Data source not found' })
      return
    }
    res.json({ success: true })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.post('/:id/test', async (req: Request, res: Response) => {
  try {
    const result = await dsService.testConnection(req.params.id)
    if (!result.success) {
      res.status(400).json({ success: false, error: result.message })
      return
    }
    res.json({ success: true, data: result })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.get('/:id/tables', async (req: Request, res: Response) => {
  try {
    const tables = await metaService.getTables(req.params.id)
    res.json({ success: true, data: tables })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.get('/:id/tables/:tableName/columns', async (req: Request, res: Response) => {
  try {
    const columns = await metaService.getColumns(req.params.id, req.params.tableName)
    res.json({ success: true, data: columns })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.get('/:id/tables/:tableName/preview', async (req: Request, res: Response) => {
  try {
    const rows = await metaService.previewTable(req.params.id, req.params.tableName)
    res.json({ success: true, data: rows })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

router.post('/:id/rescan', async (req: Request, res: Response) => {
  try {
    const result = await metaService.rescanTables(req.params.id)
    res.json({ success: true, data: result })
  } catch (err: unknown) {
    res.status(500).json({ success: false, error: (err as Error).message })
  }
})

export default router
