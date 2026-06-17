import { v4 as uuidv4 } from 'uuid'
import { getDb } from '../db/database.js'
import type { Notification } from '../../shared/types.js'

function rowToNotification(row: Record<string, unknown>): Notification {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    type: row.type as Notification['type'],
    title: row.title as string,
    message: row.message as string,
    relatedId: (row.related_id as string) || undefined,
    read: (row.read as number) === 1,
    createdAt: row.created_at as string,
  }
}

export async function listNotifications(userId: string): Promise<Notification[]> {
  const db = await getDb()
  const rows = db.prepare(
    'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC'
  ).all(userId) as Record<string, unknown>[]
  return rows.map(rowToNotification)
}

export async function markRead(id: string): Promise<Notification | null> {
  const db = await getDb()
  db.prepare('UPDATE notifications SET read = 1 WHERE id = ?').run(id)
  db.save()

  const row = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id) as Record<string, unknown> | undefined
  if (!row) return null
  return rowToNotification(row)
}

export async function markAllRead(userId: string): Promise<void> {
  const db = await getDb()
  db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ? AND read = 0').run(userId)
  db.save()
}

export async function createNotification(data: {
  userId: string
  type: string
  title: string
  message: string
  relatedId?: string
}): Promise<Notification> {
  const db = await getDb()
  const id = uuidv4()
  const now = new Date().toISOString()

  db.prepare(
    'INSERT INTO notifications (id, user_id, type, title, message, related_id, read, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)'
  ).run(id, data.userId, data.type, data.title, data.message, data.relatedId || null, now)

  db.save()

  return rowToNotification({
    id,
    user_id: data.userId,
    type: data.type,
    title: data.title,
    message: data.message,
    related_id: data.relatedId || null,
    read: 0,
    created_at: now,
  })
}
