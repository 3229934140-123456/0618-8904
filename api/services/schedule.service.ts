import { v4 as uuidv4 } from 'uuid'
import cron from 'node-cron'
import { getDb } from '../db/database.js'
import { getReport } from './report.service.js'
import { executeQuery } from './query.service.js'
import type { ScheduleTask, TaskLog } from '../../shared/types.js'

const scheduledJobs = new Map<string, cron.ScheduledTask>()

async function rowToScheduleTask(row: Record<string, unknown>): Promise<ScheduleTask> {
  const task: ScheduleTask = {
    id: row.id as string,
    reportId: row.report_id as string,
    type: row.type as ScheduleTask['type'],
    cronExpression: row.cron_expression as string,
    enabled: (row.enabled as number) === 1,
    lastRunAt: (row.last_run_at as string) || undefined,
    lastRunStatus: (row.last_run_status as 'success' | 'failed') || undefined,
    createdAt: row.created_at as string,
  }

  if (row.email_config) {
    task.emailConfig = JSON.parse(row.email_config as string)
  }

  const report = await getReport(row.report_id as string)
  if (report) {
    task.reportTitle = report.title
  }

  return task
}

async function runScheduleTask(scheduleId: string, reportId: string) {
  const db = await getDb()
  const logId = uuidv4()
  const now = new Date().toISOString()

  try {
    const report = await getReport(reportId)
    if (!report) throw new Error('Report not found')

    const request = {
      dataSourceId: report.dataSourceId,
      tableName: report.tableName,
      dimensions: report.config.dimensions,
      measures: report.config.measures,
      filters: report.config.filters,
      sorts: report.config.sorts,
      limit: report.config.limit,
    }

    await executeQuery(request)

    db.prepare(
      'INSERT INTO task_logs (id, schedule_id, status, message, executed_at) VALUES (?, ?, ?, ?, ?)'
    ).run(logId, scheduleId, 'success', 'Schedule executed successfully', now)

    db.prepare(
      'UPDATE schedule_tasks SET last_run_at = ?, last_run_status = ? WHERE id = ?'
    ).run(now, 'success', scheduleId)

    db.save()
  } catch (err: unknown) {
    db.prepare(
      'INSERT INTO task_logs (id, schedule_id, status, message, executed_at) VALUES (?, ?, ?, ?, ?)'
    ).run(logId, scheduleId, 'failed', (err as Error).message, now)

    db.prepare(
      'UPDATE schedule_tasks SET last_run_at = ?, last_run_status = ? WHERE id = ?'
    ).run(now, 'failed', scheduleId)

    db.save()
  }
}

function scheduleJob(task: ScheduleTask) {
  const existing = scheduledJobs.get(task.id)
  if (existing) {
    existing.stop()
    scheduledJobs.delete(task.id)
  }

  if (!task.enabled) return

  if (!cron.validate(task.cronExpression)) return

  const job = cron.schedule(task.cronExpression, () => {
    runScheduleTask(task.id, task.reportId)
  })

  scheduledJobs.set(task.id, job)
}

export async function createSchedule(data: {
  reportId: string
  type: string
  cronExpression: string
  enabled?: boolean
  emailConfig?: { recipients: string[]; format: 'html' | 'pdf' }
}): Promise<ScheduleTask> {
  const db = await getDb()
  const id = uuidv4()
  const now = new Date().toISOString()
  const enabled = data.enabled !== false ? 1 : 0
  const emailConfig = data.emailConfig ? JSON.stringify(data.emailConfig) : null

  db.prepare(
    'INSERT INTO schedule_tasks (id, report_id, type, cron_expression, enabled, email_config, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, data.reportId, data.type, data.cronExpression, enabled, emailConfig, now)

  db.save()

  const task = await rowToScheduleTask({ id, report_id: data.reportId, type: data.type, cron_expression: data.cronExpression, enabled, email_config: emailConfig, last_run_at: null, last_run_status: null, created_at: now })
  scheduleJob(task)

  return task
}

export async function listSchedules(): Promise<ScheduleTask[]> {
  const db = await getDb()
  const rows = db.prepare('SELECT * FROM schedule_tasks ORDER BY created_at DESC').all() as Record<string, unknown>[]
  return Promise.all(rows.map(rowToScheduleTask))
}

export async function updateSchedule(id: string, data: {
  cronExpression?: string
  enabled?: boolean
  emailConfig?: { recipients: string[]; format: 'html' | 'pdf' }
}): Promise<ScheduleTask | null> {
  const db = await getDb()
  const existing = db.prepare('SELECT * FROM schedule_tasks WHERE id = ?').get(id) as Record<string, unknown> | undefined
  if (!existing) return null

  const cronExpression = data.cronExpression ?? (existing.cron_expression as string)
  const enabledVal = data.enabled !== undefined ? (data.enabled ? 1 : 0) : (existing.enabled as number)
  const emailConfig = data.emailConfig ? JSON.stringify(data.emailConfig) : (existing.email_config as string | null)

  db.prepare(
    'UPDATE schedule_tasks SET cron_expression = ?, enabled = ?, email_config = ? WHERE id = ?'
  ).run(cronExpression, enabledVal, emailConfig, id)

  db.save()

  const task = await rowToScheduleTask({
    ...existing,
    cron_expression: cronExpression,
    enabled: enabledVal,
    email_config: emailConfig,
  })
  scheduleJob(task)

  return task
}

export async function deleteSchedule(id: string): Promise<boolean> {
  const db = await getDb()
  const job = scheduledJobs.get(id)
  if (job) {
    job.stop()
    scheduledJobs.delete(id)
  }

  const result = db.prepare('DELETE FROM schedule_tasks WHERE id = ?').run(id)
  db.save()
  return result.changes > 0
}

export async function getScheduleLogs(scheduleId: string): Promise<TaskLog[]> {
  const db = await getDb()
  const rows = db.prepare(
    'SELECT * FROM task_logs WHERE schedule_id = ? ORDER BY executed_at DESC'
  ).all(scheduleId) as Record<string, unknown>[]

  return rows.map(row => ({
    id: row.id as string,
    scheduleId: row.schedule_id as string,
    status: row.status as 'success' | 'failed',
    message: (row.message as string) || '',
    executedAt: row.executed_at as string,
  }))
}

export async function startScheduler() {
  const db = await getDb()
  const rows = db.prepare('SELECT * FROM schedule_tasks WHERE enabled = 1').all() as Record<string, unknown>[]

  for (const row of rows) {
    const task = await rowToScheduleTask(row)
    scheduleJob(task)
  }
}
