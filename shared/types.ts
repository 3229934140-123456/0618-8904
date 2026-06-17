export type DataSourceType = "mysql" | "postgresql" | "sqlite";
export type DataSourceStatus = "connected" | "disconnected" | "error";
export type ChartType = "bar" | "line" | "pie" | "area" | "scatter" | "table";
export type AggregationType = "SUM" | "AVG" | "COUNT" | "MAX" | "MIN";
export type FilterOperator = "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "like" | "not_like" | "in" | "not_in" | "between";
export type SortDirection = "asc" | "desc";
export type PermissionLevel = "view" | "edit";
export type UserRole = "admin" | "editor" | "viewer";
export type AsyncTaskStatus = "pending" | "running" | "completed" | "failed";
export type ScheduleType = "refresh" | "email";
export type NotificationType = "query_complete" | "schedule_complete" | "share" | "system";

export interface PermissionDetails {
  canView: boolean;
  canExecute: boolean;
  canEdit: boolean;
  canShare: boolean;
  canSchedule: boolean;
}

export interface DataSource {
  id: string;
  name: string;
  type: DataSourceType;
  config: DataSourceConfig;
  status: DataSourceStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DataSourceConfig {
  host?: string;
  port?: number;
  database: string;
  username?: string;
  password?: string;
  filePath?: string;
}

export interface TableMeta {
  tableName: string;
  schema?: string;
  comment?: string;
  rowCount?: number;
  columns: ColumnMeta[];
}

export interface ColumnMeta {
  columnName: string;
  dataType: string;
  comment?: string;
  nullable: boolean;
  isPrimaryKey: boolean;
  defaultValue?: string;
}

export interface Report {
  id: string;
  title: string;
  description?: string;
  dataSourceId: string;
  tableName: string;
  config: ReportConfig;
  chartType: ChartType;
  createdBy: string;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReportConfig {
  dimensions: DimensionField[];
  measures: MeasureField[];
  filters: FilterCondition[];
  sorts: SortRule[];
  drillDown: DrillDownConfig;
  limit?: number;
}

export interface DimensionField {
  column: string;
  alias?: string;
}

export interface MeasureField {
  column: string;
  aggregation: AggregationType;
  alias?: string;
}

export interface FilterCondition {
  column: string;
  operator: FilterOperator;
  value: string | number | string[] | number[];
}

export interface SortRule {
  column: string;
  direction: SortDirection;
}

export interface DrillDownConfig {
  levels: DrillDownLevel[];
}

export interface DrillDownLevel {
  column: string;
  label: string;
}

export interface QueryRequest {
  dataSourceId: string;
  tableName: string;
  dimensions: DimensionField[];
  measures: MeasureField[];
  filters: FilterCondition[];
  sorts: SortRule[];
  limit?: number;
  drillDownFilters?: DrillDownFilter[];
}

export interface DrillDownFilter {
  column: string;
  value: string | number;
}

export interface QueryResponse {
  type: "sync" | "async";
  taskId?: string;
  data?: QueryResult;
}

export interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  total: number;
  elapsed: number;
}

export interface AsyncTask {
  id: string;
  reportId: string;
  userId: string;
  status: AsyncTaskStatus;
  result?: QueryResult;
  error?: string;
  summary?: string;
  createdAt: string;
  completedAt?: string;
}

export interface ReportPermission {
  id: string;
  reportId: string;
  userId: string;
  permission: PermissionLevel;
  username?: string;
  email?: string;
}

export interface ShareRequest {
  reportId: string;
  userIds: string[];
  permission: PermissionLevel;
}

export interface ScheduleTask {
  id: string;
  reportId: string;
  reportTitle?: string;
  type: ScheduleType;
  cronExpression: string;
  enabled: boolean;
  emailConfig?: {
    recipients: string[];
    format: "html" | "pdf";
  };
  lastRunAt?: string;
  lastRunStatus?: "success" | "failed";
  createdAt: string;
}

export interface TaskLog {
  id: string;
  scheduleId: string;
  status: "success" | "failed";
  message: string;
  executedAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedId?: string;
  read: boolean;
  createdAt: string;
}

export interface User {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  createdAt: string;
}
