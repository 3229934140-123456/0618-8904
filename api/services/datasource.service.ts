import { v4 as uuidv4 } from 'uuid'
import { existsSync } from 'fs'
import { SqliteDatabase, getDb } from '../db/database.js'
import type { DataSource, DataSourceConfig } from '../../shared/types.js'

function rowToDataSource(row: Record<string, unknown>): DataSource {
  return {
    id: row.id as string,
    name: row.name as string,
    type: row.type as DataSource['type'],
    config: JSON.parse(row.config as string),
    status: row.status as DataSource['status'],
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  }
}

export async function listDataSources(): Promise<DataSource[]> {
  const db = await getDb()
  const rows = db.prepare('SELECT * FROM data_sources ORDER BY created_at DESC').all() as Record<string, unknown>[]
  return rows.map(rowToDataSource)
}

export async function getDataSource(id: string): Promise<DataSource | null> {
  const db = await getDb()
  const row = db.prepare('SELECT * FROM data_sources WHERE id = ?').get(id) as Record<string, unknown> | undefined
  if (!row) return null
  return rowToDataSource(row)
}

export async function createDataSource(data: {
  name: string
  type: string
  config: DataSourceConfig
  status?: string
}): Promise<DataSource> {
  const db = await getDb()
  const id = uuidv4()
  const now = new Date().toISOString()
  const configStr = JSON.stringify(data.config)
  const status = data.status || 'disconnected'

  db.prepare(
    'INSERT INTO data_sources (id, name, type, config, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, data.name, data.type, configStr, status, now, now)

  db.save()

  return (await getDataSource(id))!
}

export async function updateDataSource(id: string, data: {
  name?: string
  type?: string
  config?: DataSourceConfig
  status?: string
}): Promise<DataSource | null> {
  const db = await getDb()
  const existing = await getDataSource(id)
  if (!existing) return null

  const name = data.name ?? existing.name
  const type = data.type ?? existing.type
  const config = data.config ? JSON.stringify(data.config) : JSON.stringify(existing.config)
  const status = data.status ?? existing.status
  const now = new Date().toISOString()

  db.prepare(
    'UPDATE data_sources SET name = ?, type = ?, config = ?, status = ?, updated_at = ? WHERE id = ?'
  ).run(name, type, config, status, now, id)

  db.save()

  return getDataSource(id)
}

export async function deleteDataSource(id: string): Promise<boolean> {
  const db = await getDb()
  const result = db.prepare('DELETE FROM data_sources WHERE id = ?').run(id)
  db.save()
  return result.changes > 0
}

export async function testConnection(id: string): Promise<{ success: boolean; message: string }> {
  const ds = await getDataSource(id)
  if (!ds) return { success: false, message: 'Data source not found' }

  if (ds.type === 'sqlite') {
    const filePath = ds.config.filePath || ds.config.database
    if (!filePath) return { success: false, message: 'No file path configured' }
    if (!existsSync(filePath)) return { success: false, message: `File not found: ${filePath}` }
    try {
      const testDb = await SqliteDatabase.openFile(filePath)
      testDb.prepare('SELECT 1').get()
      testDb.close()

      const db = await getDb()
      db.prepare('UPDATE data_sources SET status = ?, updated_at = ? WHERE id = ?')
        .run('connected', new Date().toISOString(), id)
      db.save()

      return { success: true, message: 'Connection successful' }
    } catch (err: unknown) {
      const db = await getDb()
      db.prepare('UPDATE data_sources SET status = ?, updated_at = ? WHERE id = ?')
        .run('error', new Date().toISOString(), id)
      db.save()
      return { success: false, message: (err as Error).message }
    }
  }

  return { success: false, message: `Unsupported data source type: ${ds.type}` }
}
