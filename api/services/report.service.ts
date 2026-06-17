import { v4 as uuidv4 } from 'uuid'
import { getDb } from '../db/database.js'
import { executeQuery } from './query.service.js'
import type { Report, ReportConfig, QueryRequest, QueryResponse, DrillDownFilter } from '../../shared/types.js'

function rowToReport(row: Record<string, unknown>): Report {
  return {
    id: row.id as string,
    title: row.title as string,
    description: (row.description as string) || undefined,
    dataSourceId: row.data_source_id as string,
    tableName: row.table_name as string,
    config: JSON.parse(row.config as string) as ReportConfig,
    chartType: row.chart_type as Report['chartType'],
    createdBy: row.created_by as string,
    isFavorite: (row.is_favorite as number) === 1,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  }
}

export async function listReports(userId: string): Promise<Report[]> {
  const db = await getDb()
  const rows = db.prepare(`
    SELECT r.* FROM reports r
    LEFT JOIN report_permissions rp ON r.id = rp.report_id
    WHERE r.created_by = ? OR rp.user_id = ?
    GROUP BY r.id
    ORDER BY r.updated_at DESC
  `).all(userId, userId) as Record<string, unknown>[]

  return rows.map(rowToReport)
}

export async function getReport(id: string): Promise<Report | null> {
  const db = await getDb()
  const row = db.prepare('SELECT * FROM reports WHERE id = ?').get(id) as Record<string, unknown> | undefined
  if (!row) return null
  return rowToReport(row)
}

export async function createReport(data: {
  title: string
  description?: string
  dataSourceId: string
  tableName: string
  config: ReportConfig
  chartType: string
  createdBy: string
}): Promise<Report> {
  const db = await getDb()
  const id = uuidv4()
  const now = new Date().toISOString()
  const configStr = JSON.stringify(data.config)

  db.prepare(
    'INSERT INTO reports (id, title, description, data_source_id, table_name, config, chart_type, created_by, is_favorite, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)'
  ).run(id, data.title, data.description || null, data.dataSourceId, data.tableName, configStr, data.chartType, data.createdBy, now, now)

  db.save()

  return (await getReport(id))!
}

export async function updateReport(id: string, data: {
  title?: string
  description?: string
  tableName?: string
  config?: ReportConfig
  chartType?: string
}): Promise<Report | null> {
  const db = await getDb()
  const existing = await getReport(id)
  if (!existing) return null

  const title = data.title ?? existing.title
  const description = data.description ?? existing.description
  const tableName = data.tableName ?? existing.tableName
  const config = data.config ? JSON.stringify(data.config) : JSON.stringify(existing.config)
  const chartType = data.chartType ?? existing.chartType
  const now = new Date().toISOString()

  db.prepare(
    'UPDATE reports SET title = ?, description = ?, table_name = ?, config = ?, chart_type = ?, updated_at = ? WHERE id = ?'
  ).run(title, description || null, tableName, config, chartType, now, id)

  db.save()

  return getReport(id)
}

export async function deleteReport(id: string): Promise<boolean> {
  const db = await getDb()
  const result = db.prepare('DELETE FROM reports WHERE id = ?').run(id)
  db.save()
  return result.changes > 0
}

export async function toggleFavorite(reportId: string, userId: string): Promise<Report | null> {
  const db = await getDb()
  const report = await getReport(reportId)
  if (!report) return null

  const newValue = report.isFavorite ? 0 : 1
  db.prepare('UPDATE reports SET is_favorite = ?, updated_at = ? WHERE id = ?')
    .run(newValue, new Date().toISOString(), reportId)

  db.save()

  return getReport(reportId)
}

export async function executeReport(reportId: string, drillDownFilters?: DrillDownFilter[]): Promise<QueryResponse> {
  const report = await getReport(reportId)
  if (!report) throw new Error('Report not found')

  const request: QueryRequest = {
    dataSourceId: report.dataSourceId,
    tableName: report.tableName,
    dimensions: report.config.dimensions,
    measures: report.config.measures,
    filters: report.config.filters,
    sorts: report.config.sorts,
    limit: report.config.limit,
    drillDownFilters,
  }

  return executeQuery(request)
}
