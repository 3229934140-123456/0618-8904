import { v4 as uuidv4 } from 'uuid'
import { getDb } from '../db/database.js'
import type { ReportPermission, PermissionLevel, PermissionDetails } from '../../shared/types.js'

function rowToPermission(row: Record<string, unknown>): ReportPermission {
  return {
    id: row.id as string,
    reportId: row.report_id as string,
    userId: row.user_id as string,
    permission: row.permission as PermissionLevel,
    username: (row.username as string) || undefined,
    email: (row.email as string) || undefined,
  }
}

export async function shareReport(reportId: string, userIds: string[], permission: PermissionLevel): Promise<ReportPermission[]> {
  const db = await getDb()
  const insertStmt = db.prepare(
    'INSERT OR IGNORE INTO report_permissions (id, report_id, user_id, permission) VALUES (?, ?, ?, ?)'
  )

  const results: ReportPermission[] = []

  db.transaction(() => {
    for (const userId of userIds) {
      const id = uuidv4()
      insertStmt.run(id, reportId, userId, permission)

      const row = db.prepare(`
        SELECT rp.*, u.username, u.email
        FROM report_permissions rp
        LEFT JOIN users u ON rp.user_id = u.id
        WHERE rp.report_id = ? AND rp.user_id = ?
      `).get(reportId, userId) as Record<string, unknown> | undefined

      if (row) results.push(rowToPermission(row))
    }
  })

  db.save()

  return results
}

export async function getReportPermissions(reportId: string): Promise<ReportPermission[]> {
  const db = await getDb()
  const rows = db.prepare(`
    SELECT rp.*, u.username, u.email
    FROM report_permissions rp
    LEFT JOIN users u ON rp.user_id = u.id
    WHERE rp.report_id = ?
  `).all(reportId) as Record<string, unknown>[]

  return rows.map(rowToPermission)
}

export async function updatePermission(id: string, permission: PermissionLevel): Promise<ReportPermission | null> {
  const db = await getDb()
  db.prepare('UPDATE report_permissions SET permission = ? WHERE id = ?').run(permission, id)
  db.save()

  const row = db.prepare(`
    SELECT rp.*, u.username, u.email
    FROM report_permissions rp
    LEFT JOIN users u ON rp.user_id = u.id
    WHERE rp.id = ?
  `).get(id) as Record<string, unknown> | undefined

  if (!row) return null
  return rowToPermission(row)
}

export async function removePermission(id: string): Promise<boolean> {
  const db = await getDb()
  const result = db.prepare('DELETE FROM report_permissions WHERE id = ?').run(id)
  db.save()
  return result.changes > 0
}

export async function canView(reportId: string, userId: string): Promise<boolean> {
  const db = await getDb()
  const row = db.prepare(`
    SELECT 1 FROM reports r
    LEFT JOIN report_permissions rp ON r.id = rp.report_id
    WHERE r.id = ? AND (r.created_by = ? OR rp.user_id = ?)
    LIMIT 1
  `).get(reportId, userId, userId)
  return !!row
}

export async function canEdit(reportId: string, userId: string): Promise<boolean> {
  const db = await getDb()
  const report = db.prepare('SELECT created_by FROM reports WHERE id = ?').get(reportId) as { created_by: string } | undefined
  if (!report) return false
  if (report.created_by === userId) return true

  const row = db.prepare(
    "SELECT 1 FROM report_permissions WHERE report_id = ? AND user_id = ? AND permission = 'edit' LIMIT 1"
  ).get(reportId, userId)
  return !!row
}

export async function canExecute(reportId: string, userId: string): Promise<boolean> {
  return canView(reportId, userId)
}

export async function canShare(reportId: string, userId: string): Promise<boolean> {
  return canEdit(reportId, userId)
}

export async function canSchedule(reportId: string, userId: string): Promise<boolean> {
  return canEdit(reportId, userId)
}

export async function getPermissionDetails(reportId: string, userId: string): Promise<PermissionDetails> {
  const [canViewResult, canEditResult] = await Promise.all([
    canView(reportId, userId),
    canEdit(reportId, userId),
  ])

  return {
    canView: canViewResult,
    canExecute: canViewResult,
    canEdit: canEditResult,
    canShare: canEditResult,
    canSchedule: canEditResult,
  }
}
