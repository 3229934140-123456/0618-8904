import { v4 as uuidv4 } from 'uuid'
import cron from 'node-cron'
import { writeFileSync, mkdirSync, existsSync } from 'fs'
import { dirname, join } from 'path'
import { getDb } from '../db/database.js'
import { getReport } from './report.service.js'
import { executeQuery, getAsyncTask } from './query.service.js'
import * as notificationService from './notification.service.js'
import type { ScheduleTask, TaskLog, QueryResult, AsyncTask } from '../../shared/types.js'

const scheduledJobs = new Map<string, cron.ScheduledTask>()
const EMAIL_OUTBOX_DIR = join(process.cwd(), 'data', 'email_outbox')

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

async function waitForAsyncTask(taskId: string, timeoutMs = 120000): Promise<AsyncTask> {
  const startTime = Date.now()
  while (Date.now() - startTime < timeoutMs) {
    const task = await getAsyncTask(taskId)
    if (!task) throw new Error('异步任务不存在')
    if (task.status === 'completed') return task
    if (task.status === 'failed') throw new Error(task.error || '异步查询失败')
    await new Promise(r => setTimeout(r, 2000))
  }
  throw new Error('异步查询超时（2分钟）')
}

async function runScheduleTask(scheduleId: string, reportId: string) {
  const db = await getDb()
  const logId = uuidv4()
  const now = new Date().toISOString()

  let taskType: ScheduleTask['type'] = 'refresh'
  let reportTitle = '未知报表'
  let createdBy = 'u-admin'
  let finalStatus: 'success' | 'failed' = 'success'
  let finalMessage = ''

  try {
    const scheduleRow = db.prepare(
      'SELECT * FROM schedule_tasks WHERE id = ?'
    ).get(scheduleId) as Record<string, unknown> | undefined
    if (!scheduleRow) throw new Error('Schedule not found')
    taskType = scheduleRow.type as ScheduleTask['type']

    const report = await getReport(reportId)
    if (!report) throw new Error('报表不存在')
    reportTitle = report.title
    createdBy = report.createdBy

    const request = {
      dataSourceId: report.dataSourceId,
      tableName: report.tableName,
      dimensions: report.config.dimensions,
      measures: report.config.measures,
      filters: report.config.filters,
      sorts: report.config.sorts,
      limit: report.config.limit,
      userId: report.createdBy,
      reportId: reportId,
    }

    let queryResult: QueryResult | undefined

    const response = await executeQuery(request)
    if (response.type === 'sync' && response.data) {
      queryResult = response.data as QueryResult
    } else if (response.type === 'async' && response.taskId) {
      finalMessage = '检测到大数据量，等待异步查询完成...'
      const task = await waitForAsyncTask(response.taskId)
      queryResult = task.result
      if (!queryResult) throw new Error('异步查询返回空结果')
    } else {
      throw new Error('查询未返回有效结果')
    }

    if (taskType === 'email') {
      if (!scheduleRow.email_config) {
        throw new Error('邮件任务缺少邮件配置')
      }
      const emailConfig = JSON.parse(scheduleRow.email_config as string) as { recipients: string[]; format: 'html' | 'pdf' }
      if (!emailConfig.recipients || emailConfig.recipients.length === 0) {
        throw new Error('收件人列表为空，请检查定时任务配置')
      }

      const emailFile = await sendReportEmail(report.title, emailConfig.recipients, queryResult, scheduleId)
      finalMessage = `邮件发送成功，共 ${emailConfig.recipients.length} 位收件人，快照已保存: ${emailFile}`
      finalStatus = 'success'

      await notificationService.createNotification({
        userId: report.createdBy,
        type: 'schedule_complete',
        title: '定时邮件发送成功',
        message: `报表"${report.title}"快照已发送至 ${emailConfig.recipients.length} 个邮箱`,
        relatedId: reportId,
      })
    } else {
      finalMessage = `定时刷新完成，共 ${queryResult.total} 条数据`
      finalStatus = 'success'
    }
  } catch (err: unknown) {
    finalStatus = 'failed'
    const errorMsg = (err as Error).message
    if (errorMsg.includes('异步查询超时')) {
      finalMessage = `失败：异步查询超时（2分钟） - ${errorMsg}`
    } else if (errorMsg.includes('异步查询失败')) {
      finalMessage = `失败：报表查询执行失败 - ${errorMsg}`
    } else if (errorMsg.includes('收件人列表为空')) {
      finalMessage = `失败：${errorMsg}`
    } else if (errorMsg.includes('邮件配置') || errorMsg.includes('缺少')) {
      finalMessage = `失败：配置错误 - ${errorMsg}`
    } else if (errorMsg.includes('报表不存在')) {
      finalMessage = `失败：报表已被删除`
    } else {
      finalMessage = `失败：${errorMsg}`
    }

    try {
      await notificationService.createNotification({
        userId: createdBy,
        type: 'schedule_complete',
        title: '定时任务执行失败',
        message: `报表"${reportTitle}"定时任务失败: ${finalMessage}`,
        relatedId: reportId,
      })
    } catch { /* ignore */ }
  }

  db.prepare(
    'INSERT INTO task_logs (id, schedule_id, status, message, executed_at) VALUES (?, ?, ?, ?, ?)'
  ).run(logId, scheduleId, finalStatus, finalMessage, now)

  db.prepare(
    'UPDATE schedule_tasks SET last_run_at = ?, last_run_status = ? WHERE id = ?'
  ).run(now, finalStatus, scheduleId)

  db.save()
}

function buildReportHtml(title: string, result: QueryResult | undefined): string {
  const rows = result?.rows ?? []
  const cols = result?.columns ?? []
  const tbody = rows.length > 0
    ? rows.slice(0, 100).map(r => `<tr>${cols.map(c => `<td>${r[c] ?? ''}</td>`).join('')}</tr>`).join('')
    : `<tr><td colspan="${cols.length || 1}" style="text-align:center;color:#999">暂无数据</td></tr>`
  const thead = cols.length > 0 ? `<tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr>` : ''
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>${title} - 报表快照</title>
<style>
body { font-family: -apple-system, "Segoe UI", Arial, sans-serif; color:#334155; padding:24px; background:#f8fafc; }
h1 { font-size:18px; color:#0f172a; margin:0 0 8px 0; }
.meta { font-size:12px; color:#64748b; margin-bottom:16px; }
table { border-collapse:collapse; width:100%; background:white; box-shadow:0 1px 3px rgba(0,0,0,0.1); }
th, td { border:1px solid #e2e8f0; padding:8px 12px; text-align:left; font-size:13px; }
th { background:#f1f5f9; font-weight:600; color:#0f172a; }
tr:nth-child(even) { background:#f8fafc; }
.footer { margin-top:16px; font-size:11px; color:#94a3b8; text-align:center; }
</style></head>
<body>
<h1>📊 ${title}</h1>
<div class="meta">生成时间：${new Date().toLocaleString('zh-CN')}　数据条数：${result?.total ?? 0}</div>
<table><thead>${thead}</thead><tbody>${tbody}</tbody></table>
${rows.length > 100 ? `<div style="margin-top:8px;font-size:12px;color:#64748b">提示：共 ${rows.length} 条，仅展示前 100 条</div>` : ''}
<div class="footer">—— 商业智能自助报表平台 · 定时邮件快照 ——</div>
</body></html>`
}

async function sendReportEmail(title: string, recipients: string[], result: QueryResult | undefined, scheduleId: string): Promise<string> {
  if (!existsSync(EMAIL_OUTBOX_DIR)) {
    mkdirSync(EMAIL_OUTBOX_DIR, { recursive: true })
  }
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const fileName = `${scheduleId}_${timestamp}.html`
  const filePath = join(EMAIL_OUTBOX_DIR, fileName)
  const html = buildReportHtml(title, result)
  writeFileSync(filePath, html, 'utf-8')
  const logFile = join(EMAIL_OUTBOX_DIR, '_send_log.txt')
  const logLine = `[${new Date().toLocaleString('zh-CN')}] TO: ${recipients.join(';')} | FILE: ${fileName}\n`
  try { writeFileSync(logFile, logLine, { flag: 'a' }) } catch { /* ignore */ }
  return fileName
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

export { runScheduleTask, waitForAsyncTask }
