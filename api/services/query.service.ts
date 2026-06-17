import { v4 as uuidv4 } from 'uuid'
import { SqliteDatabase, getDb } from '../db/database.js'
import { getDataSource } from './datasource.service.js'
import { getDataSourceFilePath } from './metadata.service.js'
import * as notificationService from './notification.service.js'
import type {
  QueryRequest,
  QueryResponse,
  QueryResult,
  AsyncTask,
  FilterCondition,
} from '../../shared/types.js'

async function openDataSourceDb(dsId: string): Promise<SqliteDatabase> {
  const ds = await getDataSource(dsId)
  if (!ds) throw new Error('Data source not found')
  const filePath = getDataSourceFilePath(ds)
  if (!filePath) throw new Error('No file path configured for data source')
  return SqliteDatabase.openFile(filePath)
}

function buildWhereClause(filters: FilterCondition[], drillDownFilters?: { column: string; value: string | number }[]): {
  sql: string
  params: unknown[]
} {
  const conditions: string[] = []
  const params: unknown[] = []

  for (const f of filters) {
    const col = `"${f.column}"`
    switch (f.operator) {
      case 'eq':
        conditions.push(`${col} = ?`)
        params.push(f.value)
        break
      case 'neq':
        conditions.push(`${col} != ?`)
        params.push(f.value)
        break
      case 'gt':
        conditions.push(`${col} > ?`)
        params.push(f.value)
        break
      case 'gte':
        conditions.push(`${col} >= ?`)
        params.push(f.value)
        break
      case 'lt':
        conditions.push(`${col} < ?`)
        params.push(f.value)
        break
      case 'lte':
        conditions.push(`${col} <= ?`)
        params.push(f.value)
        break
      case 'like':
        conditions.push(`${col} LIKE ?`)
        params.push(f.value)
        break
      case 'not_like':
        conditions.push(`${col} NOT LIKE ?`)
        params.push(f.value)
        break
      case 'in': {
        const vals = Array.isArray(f.value) ? f.value : [f.value]
        const placeholders = vals.map(() => '?').join(', ')
        conditions.push(`${col} IN (${placeholders})`)
        params.push(...vals)
        break
      }
      case 'not_in': {
        const vals = Array.isArray(f.value) ? f.value : [f.value]
        const placeholders = vals.map(() => '?').join(', ')
        conditions.push(`${col} NOT IN (${placeholders})`)
        params.push(...vals)
        break
      }
      case 'between': {
        const vals = Array.isArray(f.value) ? f.value : [f.value]
        if (vals.length >= 2) {
          conditions.push(`${col} BETWEEN ? AND ?`)
          params.push(vals[0], vals[1])
        }
        break
      }
    }
  }

  if (drillDownFilters) {
    for (const df of drillDownFilters) {
      conditions.push(`"${df.column}" = ?`)
      params.push(df.value)
    }
  }

  const sql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
  return { sql, params }
}

function buildSql(request: QueryRequest): { sql: string; params: unknown[] } {
  const { tableName, dimensions, measures, filters, sorts, limit, drillDownFilters } = request

  const selectParts: string[] = []
  const groupByParts: string[] = []

  for (const d of dimensions) {
    const alias = d.alias || d.column
    selectParts.push(`"${d.column}" AS "${alias}"`)
    groupByParts.push(`"${d.column}"`)
  }

  for (const m of measures) {
    const alias = m.alias || `${m.aggregation}_${m.column}`
    selectParts.push(`${m.aggregation}("${m.column}") AS "${alias}"`)
  }

  const { sql: whereSql, params } = buildWhereClause(filters, drillDownFilters)

  let sql = `SELECT ${selectParts.join(', ')} FROM "${tableName}"`
  if (whereSql) sql += ` ${whereSql}`

  if (groupByParts.length > 0 && measures.length > 0) {
    sql += ` GROUP BY ${groupByParts.join(', ')}`
  }

  if (sorts && sorts.length > 0) {
    const orderParts = sorts.map(s => `"${s.column}" ${s.direction.toUpperCase()}`)
    sql += ` ORDER BY ${orderParts.join(', ')}`
  }

  const effectiveLimit = limit ?? 1000
  sql += ` LIMIT ${effectiveLimit}`

  return { sql, params }
}

function executeSql(dsDb: SqliteDatabase, sql: string, params: unknown[]): QueryResult {
  const start = Date.now()
  const stmt = dsDb.prepare(sql)
  const rows = stmt.all(...params) as Record<string, unknown>[]
  const elapsed = Date.now() - start

  const columns = rows.length > 0 ? Object.keys(rows[0]) : []

  return {
    columns,
    rows,
    total: rows.length,
    elapsed,
  }
}

export async function executeQuery(request: QueryRequest & { userId?: string; reportId?: string }): Promise<QueryResponse> {
  const dsDb = await openDataSourceDb(request.dataSourceId)
  try {
    const countRow = dsDb.prepare(`SELECT COUNT(*) as cnt FROM "${request.tableName}"`).get() as { cnt: number }

    if (countRow.cnt > 10000) {
      return executeAsyncQuery(request)
    }

    const { sql, params } = buildSql(request)
    const result = executeSql(dsDb, sql, params)

    return { type: 'sync', data: result }
  } finally {
    dsDb.close()
  }
}

async function executeAsyncQuery(request: QueryRequest & { userId?: string; reportId?: string }): Promise<QueryResponse> {
  const db = await getDb()
  const taskId = uuidv4()
  const now = new Date().toISOString()
  const reportId = request.reportId || ''
  const userId = request.userId || 'u-admin'

  db.prepare(
    'INSERT INTO async_tasks (id, report_id, user_id, status, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(taskId, reportId, userId, 'pending', now)

  db.save()

  setTimeout(async () => {
    try {
      db.prepare('UPDATE async_tasks SET status = ? WHERE id = ?').run('running', taskId)
      db.save()

      const dsDb = await openDataSourceDb(request.dataSourceId)
      try {
        const { sql, params } = buildSql(request)
        const result = executeSql(dsDb, sql, params)

        const summary = `${result.total} 条数据，${result.columns.length} 个字段，耗时 ${result.elapsed.toFixed(2)}ms`

        db.prepare(
          'UPDATE async_tasks SET status = ?, result = ?, summary = ?, completed_at = ? WHERE id = ?'
        ).run('completed', JSON.stringify(result), summary, new Date().toISOString(), taskId)
        db.save()

        await notificationService.createNotification({
          userId,
          type: 'query_complete',
          title: '查询完成',
          message: `大数据量报表查询已完成，共 ${result.total} 条结果`,
          relatedId: `${reportId}?taskId=${taskId}`,
        })
      } finally {
        dsDb.close()
      }
    } catch (err: unknown) {
      const errorMsg = (err as Error).message
      db.prepare(
        'UPDATE async_tasks SET status = ?, error = ?, completed_at = ? WHERE id = ?'
      ).run('failed', errorMsg, new Date().toISOString(), taskId)
      db.save()

      await notificationService.createNotification({
        userId,
        type: 'query_complete',
        title: '查询失败',
        message: `大数据量报表查询失败：${errorMsg}`,
        relatedId: `${reportId}?taskId=${taskId}`,
      })
    }
  }, 0)

  return { type: 'async', taskId }
}

export async function getAsyncTask(taskId: string): Promise<AsyncTask | null> {
  const db = await getDb()
  const row = db.prepare('SELECT * FROM async_tasks WHERE id = ?').get(taskId) as Record<string, unknown> | undefined
  if (!row) return null

  const task: AsyncTask = {
    id: row.id as string,
    reportId: row.report_id as string,
    userId: (row.user_id as string) || '',
    status: row.status as AsyncTask['status'],
    summary: (row.summary as string) || undefined,
    createdAt: row.created_at as string,
    completedAt: (row.completed_at as string) || undefined,
  }

  if (row.result) {
    task.result = JSON.parse(row.result as string)
  }
  if (row.error) {
    task.error = row.error as string
  }

  return task
}

export async function listAsyncTasks(): Promise<AsyncTask[]> {
  const db = await getDb()
  const rows = db.prepare('SELECT * FROM async_tasks ORDER BY created_at DESC').all() as Record<string, unknown>[]

  return rows.map(row => {
    const task: AsyncTask = {
      id: row.id as string,
      reportId: row.report_id as string,
      userId: (row.user_id as string) || '',
      status: row.status as AsyncTask['status'],
      summary: (row.summary as string) || undefined,
      createdAt: row.created_at as string,
      completedAt: (row.completed_at as string) || undefined,
    }
    if (row.result) task.result = JSON.parse(row.result as string)
    if (row.error) task.error = row.error as string
    return task
  })
}

export async function listAsyncTasksByReport(reportId: string, userId: string, limit = 20): Promise<AsyncTask[]> {
  const db = await getDb()
  const rows = db.prepare(
    'SELECT * FROM async_tasks WHERE report_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT ?'
  ).all(reportId, userId, limit) as Record<string, unknown>[]

  return rows.map(row => {
    const task: AsyncTask = {
      id: row.id as string,
      reportId: row.report_id as string,
      userId: (row.user_id as string) || '',
      status: row.status as AsyncTask['status'],
      summary: (row.summary as string) || undefined,
      createdAt: row.created_at as string,
      completedAt: (row.completed_at as string) || undefined,
    }
    if (row.result) task.result = JSON.parse(row.result as string)
    if (row.error) task.error = row.error as string
    return task
  })
}
