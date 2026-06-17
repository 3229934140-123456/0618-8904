import { SqliteDatabase } from '../db/database.js'
import { getDataSource } from './datasource.service.js'
import type { DataSource, TableMeta, ColumnMeta } from '../../shared/types.js'

export function getDataSourceFilePath(ds: DataSource): string {
  if (ds.type === 'sqlite') {
    return ds.config.filePath || ds.config.database
  }
  return `./data/ds_${ds.id}.db`
}

export async function openDataSourceDb(dsId: string): Promise<SqliteDatabase> {
  const ds = await getDataSource(dsId)
  if (!ds) throw new Error('Data source not found')
  const filePath = getDataSourceFilePath(ds)
  if (!filePath) throw new Error('No file path configured for data source')
  return SqliteDatabase.openFile(filePath)
}

export async function getTables(dataSourceId: string): Promise<TableMeta[]> {
  const dsDb = await openDataSourceDb(dataSourceId)
  try {
    const tables = dsDb.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    ).all() as { name: string }[]

    return tables.map(t => {
      const countRow = dsDb.prepare(`SELECT COUNT(*) as cnt FROM "${t.name}"`).get() as { cnt: number }
      const columns = getColumnsInternal(dsDb, t.name)
      return {
        tableName: t.name,
        rowCount: countRow.cnt,
        columns,
      }
    })
  } finally {
    dsDb.close()
  }
}

function getColumnsInternal(db: SqliteDatabase, tableName: string): ColumnMeta[] {
  const cols = db.prepare(`PRAGMA table_info("${tableName}")`).all() as {
    name: string
    type: string
    notnull: number
    pk: number
    dflt_value: string | null
  }[]

  return cols.map(c => ({
    columnName: c.name,
    dataType: c.type || 'TEXT',
    nullable: c.notnull === 0,
    isPrimaryKey: c.pk > 0,
    defaultValue: c.dflt_value ?? undefined,
  }))
}

export async function getColumns(dataSourceId: string, tableName: string): Promise<ColumnMeta[]> {
  const dsDb = await openDataSourceDb(dataSourceId)
  try {
    return getColumnsInternal(dsDb, tableName)
  } finally {
    dsDb.close()
  }
}

export async function previewTable(dataSourceId: string, tableName: string): Promise<Record<string, unknown>[]> {
  const dsDb = await openDataSourceDb(dataSourceId)
  try {
    return dsDb.prepare(`SELECT * FROM "${tableName}" LIMIT 100`).all() as Record<string, unknown>[]
  } finally {
    dsDb.close()
  }
}

export async function rescanTables(dataSourceId: string): Promise<{ tables: TableMeta[]; message: string }> {
  const tables = await getTables(dataSourceId)
  const newTables = tables.length
  const totalColumns = tables.reduce((sum, t) => sum + t.columns.length, 0)
  return {
    tables,
    message: `扫描完成，共发现 ${newTables} 张表，${totalColumns} 个字段`,
  }
}
