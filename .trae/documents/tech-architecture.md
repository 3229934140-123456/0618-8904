## 1. 架构设计

```mermaid
graph TB
    subgraph "前端层 Frontend"
        A["React 18 + TypeScript"]
        B["TailwindCSS"]
        C["Recharts 图表库"]
        D["dnd-kit 拖拽库"]
        E["Zustand 状态管理"]
    end

    subgraph "后端层 Backend"
        F["Express.js + TypeScript"]
        G["数据源管理服务"]
        H["元数据采集服务"]
        I["查询引擎服务"]
        J["报表管理服务"]
        K["权限管理服务"]
        L["定时任务服务"]
        M["通知服务"]
    end

    subgraph "数据层 Data"
        N["SQLite - 元数据库"]
        O["数据源A - MySQL"]
        P["数据源B - PostgreSQL"]
        Q["数据源C - SQLite"]
    end

    A --> F
    F --> G
    F --> H
    F --> I
    F --> J
    F --> K
    F --> L
    F --> M
    G --> N
    H --> N
    J --> N
    K --> N
    L --> N
    I --> O
    I --> P
    I --> Q
    H --> O
    H --> P
    H --> Q
    M --> N
```

## 2. 技术说明

- **前端**：React@18 + TailwindCSS@3 + Vite
- **初始化工具**：vite-init
- **后端**：Express@4 + TypeScript（ESM格式）
- **数据库**：SQLite（元数据存储）+ 多数据源支持（MySQL/PostgreSQL/SQLite）
- **图表库**：Recharts（React生态成熟图表库）
- **拖拽库**：@dnd-kit/core + @dnd-kit/sortable
- **状态管理**：Zustand
- **路由**：react-router-dom@6
- **定时任务**：node-cron
- **邮件发送**：nodemailer
- **数据库驱动**：better-sqlite3（元数据）、mysql2、pg

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| `/` | 首页/仪表盘，展示最近报表和快捷操作 |
| `/datasources` | 数据源管理，连接配置和元数据浏览 |
| `/datasources/:id` | 数据源详情，表结构和字段信息 |
| `/reports` | 报表中心，报表列表和搜索 |
| `/reports/designer` | 报表设计器，新建报表 |
| `/reports/designer/:id` | 报表设计器，编辑已有报表 |
| `/reports/view/:id` | 报表查看，图表渲染和下钻 |
| `/schedules` | 定时任务管理 |
| `/settings` | 用户与权限设置 |

## 4. API 定义

### 4.1 数据源管理

```typescript
interface DataSource {
  id: string;
  name: string;
  type: "mysql" | "postgresql" | "sqlite";
  config: {
    host?: string;
    port?: number;
    database: string;
    username?: string;
    password?: string;
    filePath?: string;
  };
  status: "connected" | "disconnected" | "error";
  createdAt: string;
  updatedAt: string;
}

// POST /api/datasources - 创建数据源
// GET /api/datasources - 获取数据源列表
// GET /api/datasources/:id - 获取数据源详情
// PUT /api/datasources/:id - 更新数据源
// DELETE /api/datasources/:id - 删除数据源
// POST /api/datasources/:id/test - 测试连接
// GET /api/datasources/:id/tables - 获取表列表
// GET /api/datasources/:id/tables/:tableName/columns - 获取字段列表
// GET /api/datasources/:id/tables/:tableName/preview - 预览表数据
```

### 4.2 元数据

```typescript
interface TableMeta {
  tableName: string;
  schema?: string;
  comment?: string;
  rowCount?: number;
  columns: ColumnMeta[];
}

interface ColumnMeta {
  columnName: string;
  dataType: string;
  comment?: string;
  nullable: boolean;
  isPrimaryKey: boolean;
  defaultValue?: string;
}
```

### 4.3 报表管理

```typescript
interface Report {
  id: string;
  title: string;
  description?: string;
  dataSourceId: string;
  tableName: string;
  config: ReportConfig;
  chartType: "bar" | "line" | "pie" | "area" | "scatter" | "table";
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

interface ReportConfig {
  dimensions: DimensionField[];
  measures: MeasureField[];
  filters: FilterCondition[];
  sorts: SortRule[];
  drillDown: DrillDownConfig;
  limit?: number;
}

interface DimensionField {
  column: string;
  alias?: string;
}

interface MeasureField {
  column: string;
  aggregation: "SUM" | "AVG" | "COUNT" | "MAX" | "MIN";
  alias?: string;
}

interface FilterCondition {
  column: string;
  operator: "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "like" | "not_like" | "in" | "not_in" | "between";
  value: string | number | string[] | number[];
}

interface SortRule {
  column: string;
  direction: "asc" | "desc";
}

interface DrillDownConfig {
  levels: DrillDownLevel[];
}

interface DrillDownLevel {
  column: string;
  label: string;
}

// POST /api/reports - 创建报表
// GET /api/reports - 获取报表列表
// GET /api/reports/:id - 获取报表详情
// PUT /api/reports/:id - 更新报表
// DELETE /api/reports/:id - 删除报表
// POST /api/reports/:id/execute - 执行报表查询
// POST /api/reports/:id/drilldown - 执行下钻查询
```

### 4.4 查询执行

```typescript
interface QueryRequest {
  dataSourceId: string;
  tableName: string;
  dimensions: DimensionField[];
  measures: MeasureField[];
  filters: FilterCondition[];
  sorts: SortRule[];
  limit?: number;
  drillDownFilters?: DrillDownFilter[];
}

interface DrillDownFilter {
  column: string;
  value: string | number;
}

interface QueryResponse {
  type: "sync" | "async";
  taskId?: string;
  data?: QueryResult;
}

interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  total: number;
  elapsed: number;
}

interface AsyncTask {
  id: string;
  reportId: string;
  status: "pending" | "running" | "completed" | "failed";
  result?: QueryResult;
  error?: string;
  createdAt: string;
  completedAt?: string;
}

// GET /api/tasks/:id - 获取异步任务状态
// GET /api/tasks - 获取任务列表
```

### 4.5 权限与分享

```typescript
interface ReportPermission {
  reportId: string;
  userId: string;
  permission: "view" | "edit";
}

interface ShareRequest {
  reportId: string;
  userIds: string[];
  permission: "view" | "edit";
}

// POST /api/reports/:id/share - 分享报表
// GET /api/reports/:id/permissions - 获取报表权限列表
// PUT /api/reports/:id/permissions - 更新报表权限
// DELETE /api/reports/:id/permissions/:userId - 移除权限
```

### 4.6 定时任务

```typescript
interface ScheduleTask {
  id: string;
  reportId: string;
  type: "refresh" | "email";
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

// POST /api/schedules - 创建定时任务
// GET /api/schedules - 获取任务列表
// PUT /api/schedules/:id - 更新任务
// DELETE /api/schedules/:id - 删除任务
// GET /api/schedules/:id/logs - 获取执行日志
```

### 4.7 通知

```typescript
interface Notification {
  id: string;
  userId: string;
  type: "query_complete" | "schedule_complete" | "share" | "system";
  title: string;
  message: string;
  relatedId?: string;
  read: boolean;
  createdAt: string;
}

// GET /api/notifications - 获取通知列表
// PUT /api/notifications/:id/read - 标记已读
// PUT /api/notifications/read-all - 全部标记已读
```

## 5. 服务端架构图

```mermaid
graph LR
    A["Controller 路由层"] --> B["Service 业务层"]
    B --> C["Repository 数据层"]
    C --> D["SQLite 元数据库"]
    C --> E["外部数据源"]
    B --> F["QueryEngine 查询引擎"]
    F --> E
    B --> G["Scheduler 定时调度"]
    G --> H["NodeCron"]
    B --> I["Notifier 通知器"]
    I --> J["WebSocket 推送"]
    I --> K["Nodemailer 邮件"]
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    "数据源" {
        string id PK
        string name
        string type
        string config
        string status
        datetime created_at
        datetime updated_at
    }

    "报表" {
        string id PK
        string title
        string description
        string data_source_id FK
        string table_name
        string config
        string chart_type
        string created_by
        datetime created_at
        datetime updated_at
    }

    "报表权限" {
        string id PK
        string report_id FK
        string user_id FK
        string permission
    }

    "用户" {
        string id PK
        string username
        string email
        string role
        datetime created_at
    }

    "异步任务" {
        string id PK
        string report_id FK
        string status
        string result
        string error
        datetime created_at
        datetime completed_at
    }

    "定时任务" {
        string id PK
        string report_id FK
        string type
        string cron_expression
        boolean enabled
        string email_config
        datetime last_run_at
        string last_run_status
        datetime created_at
    }

    "通知" {
        string id PK
        string user_id FK
        string type
        string title
        string message
        string related_id
        boolean read
        datetime created_at
    }

    "任务日志" {
        string id PK
        string schedule_id FK
        string status
        string message
        datetime executed_at
    }

    "数据源" ||--o{ "报表" : "拥有"
    "报表" ||--o{ "报表权限" : "拥有"
    "用户" ||--o{ "报表权限" : "持有"
    "报表" ||--o{ "异步任务" : "关联"
    "报表" ||--o{ "定时任务" : "关联"
    "用户" ||--o{ "通知" : "接收"
    "定时任务" ||--o{ "任务日志" : "记录"
```

### 6.2 数据定义语言

```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'viewer' CHECK(role IN ('admin', 'editor', 'viewer')),
  avatar_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE data_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('mysql', 'postgresql', 'sqlite')),
  config TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'disconnected' CHECK(status IN ('connected', 'disconnected', 'error')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  data_source_id TEXT NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  table_name TEXT NOT NULL,
  config TEXT NOT NULL,
  chart_type TEXT NOT NULL DEFAULT 'bar' CHECK(chart_type IN ('bar', 'line', 'pie', 'area', 'scatter', 'table')),
  created_by TEXT NOT NULL REFERENCES users(id),
  is_favorite INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE report_permissions (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission TEXT NOT NULL CHECK(permission IN ('view', 'edit')),
  UNIQUE(report_id, user_id)
);

CREATE TABLE async_tasks (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'running', 'completed', 'failed')),
  result TEXT,
  error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  completed_at TEXT
);

CREATE TABLE schedule_tasks (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK(type IN ('refresh', 'email')),
  cron_expression TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  email_config TEXT,
  last_run_at TEXT,
  last_run_status TEXT CHECK(last_run_status IN ('success', 'failed')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK(type IN ('query_complete', 'schedule_complete', 'share', 'system')),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  related_id TEXT,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE task_logs (
  id TEXT PRIMARY KEY,
  schedule_id TEXT NOT NULL REFERENCES schedule_tasks(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK(status IN ('success', 'failed')),
  message TEXT,
  executed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_reports_data_source ON reports(data_source_id);
CREATE INDEX idx_reports_created_by ON reports(created_by);
CREATE INDEX idx_report_permissions_report ON report_permissions(report_id);
CREATE INDEX idx_report_permissions_user ON report_permissions(user_id);
CREATE INDEX idx_async_tasks_report ON async_tasks(report_id);
CREATE INDEX idx_async_tasks_status ON async_tasks(status);
CREATE INDEX idx_schedule_tasks_report ON schedule_tasks(report_id);
CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_read ON notifications(user_id, read);
CREATE INDEX idx_task_logs_schedule ON task_logs(schedule_id);

-- 初始管理员用户 (密码: admin123)
INSERT INTO users (id, username, email, password_hash, role) VALUES
  ('u-admin', 'admin', 'admin@bistudio.com', '$2a$10$placeholder_hash_for_admin', 'admin');

-- 示例数据源
INSERT INTO data_sources (id, name, type, config, status) VALUES
  ('ds-demo', '示例数据库', 'sqlite', '{"filePath":"./data/demo.db"}', 'connected');
```
