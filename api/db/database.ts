import initSqlJs from 'sql.js'
import type { Database as SqlJsDatabase, Statement as SqlJsStatement } from 'sql.js'
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs'
import { dirname } from 'path'

let SQL: initSqlJs.SqlJsStatic | null = null

async function getSqlJs(): Promise<initSqlJs.SqlJsStatic> {
  if (SQL) return SQL
  SQL = await initSqlJs()
  return SQL
}

class PreparedStatement {
  private stmt: SqlJsStatement
  private db: SqlJsDatabase
  private lastSql: string

  constructor(stmt: SqlJsStatement, db: SqlJsDatabase, sql: string) {
    this.stmt = stmt
    this.db = db
    this.lastSql = sql
  }

  all(...params: unknown[]): Record<string, unknown>[] {
    const result = this.db.exec(this.reconstructSql(params))
    if (!result || result.length === 0) return []
    const cols = result[0].columns
    return result[0].values.map(vals => {
      const obj: Record<string, unknown> = {}
      cols.forEach((c, i) => { obj[c] = vals[i] })
      return obj
    })
  }

  get(...params: unknown[]): Record<string, unknown> | undefined {
    const rows = this.all(...params)
    return rows[0]
  }

  private reconstructSql(params: unknown[]): string {
    let sql = this.lastSql
    let idx = 0
    return sql.replace(/\?/g, () => {
      const val = params[idx++]
      if (val === null || val === undefined) return 'NULL'
      if (typeof val === 'number') return String(val)
      if (typeof val === 'string') return "'" + val.replace(/'/g, "''") + "'"
      if (val instanceof Uint8Array) return "X'" + Array.from(val).map(b => b.toString(16).padStart(2, '0')).join('') + "'"
      return String(val)
    })
  }

  run(...params: unknown[]): { changes: number } {
    const sql = this.reconstructSql(params)
    this.db.run(sql)
    const changes = this.db.getRowsModified()
    return { changes }
  }

  free(): void {
    this.stmt.free()
  }
}

export class SqliteDatabase {
  private db: SqlJsDatabase
  private filePath: string | null

  constructor(db: SqlJsDatabase, filePath: string | null = null) {
    this.db = db
    this.filePath = filePath
  }

  static async openFile(filePath: string): Promise<SqliteDatabase> {
    const SQL = await getSqlJs()
    const dir = dirname(filePath)
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true })
    }
    let db: SqlJsDatabase
    if (existsSync(filePath)) {
      const buffer = readFileSync(filePath)
      db = new SQL.Database(buffer)
    } else {
      db = new SQL.Database()
    }
    return new SqliteDatabase(db, filePath)
  }

  static async createInMemory(): Promise<SqliteDatabase> {
    const SQL = await getSqlJs()
    const db = new SQL.Database()
    return new SqliteDatabase(db, null)
  }

  prepare(sql: string): PreparedStatement {
    const stmt = this.db.prepare(sql)
    return new PreparedStatement(stmt, this.db, sql)
  }

  exec(sql: string): void {
    this.db.run(sql)
  }

  pragma(pragma: string): void {
    this.db.run(`PRAGMA ${pragma}`)
  }

  save(): void {
    if (!this.filePath) return
    const data = this.db.export()
    const buffer = Buffer.from(data)
    writeFileSync(this.filePath, buffer)
  }

  close(): void {
    this.save()
    this.db.close()
  }

  transaction<T>(fn: () => T): T {
    this.db.run('BEGIN')
    try {
      const result = fn()
      this.db.run('COMMIT')
      return result
    } catch (err) {
      this.db.run('ROLLBACK')
      throw err
    }
  }
}

const DB_PATH = './data/bistudio.db'

let dbInstance: SqliteDatabase | null = null

export async function getDb(): Promise<SqliteDatabase> {
  if (dbInstance) return dbInstance

  dbInstance = await SqliteDatabase.openFile(DB_PATH)
  dbInstance.pragma('foreign_keys = ON')

  return dbInstance
}
