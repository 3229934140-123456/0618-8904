import { SqliteDatabase, getDb } from './database.js'

const DEMO_DB_PATH = './data/demo.db'

function createTables(db: SqliteDatabase) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'viewer' CHECK(role IN ('admin', 'editor', 'viewer')),
      avatar_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS data_sources (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('mysql', 'postgresql', 'sqlite')),
      config TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'disconnected' CHECK(status IN ('connected', 'disconnected', 'error')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reports (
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

    CREATE TABLE IF NOT EXISTS report_permissions (
      id TEXT PRIMARY KEY,
      report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      permission TEXT NOT NULL CHECK(permission IN ('view', 'edit')),
      UNIQUE(report_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS async_tasks (
      id TEXT PRIMARY KEY,
      report_id TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'running', 'completed', 'failed')),
      result TEXT,
      error TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS schedule_tasks (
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

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK(type IN ('query_complete', 'schedule_complete', 'share', 'system')),
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      related_id TEXT,
      read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS task_logs (
      id TEXT PRIMARY KEY,
      schedule_id TEXT NOT NULL REFERENCES schedule_tasks(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK(status IN ('success', 'failed')),
      message TEXT,
      executed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `)
}

function createIndexes(db: SqliteDatabase) {
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_reports_data_source ON reports(data_source_id);
    CREATE INDEX IF NOT EXISTS idx_reports_created_by ON reports(created_by);
    CREATE INDEX IF NOT EXISTS idx_report_permissions_report ON report_permissions(report_id);
    CREATE INDEX IF NOT EXISTS idx_report_permissions_user ON report_permissions(user_id);
    CREATE INDEX IF NOT EXISTS idx_async_tasks_report ON async_tasks(report_id);
    CREATE INDEX IF NOT EXISTS idx_async_tasks_status ON async_tasks(status);
    CREATE INDEX IF NOT EXISTS idx_schedule_tasks_report ON schedule_tasks(report_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications(user_id, read);
    CREATE INDEX IF NOT EXISTS idx_task_logs_schedule ON task_logs(schedule_id);
  `)
}

function seedData(db: SqliteDatabase) {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users WHERE id = ?').get('u-admin') as { count: number } | undefined
  if (userCount && userCount.count > 0) return

  db.prepare(`
    INSERT INTO users (id, username, email, password_hash, role)
    VALUES ('u-admin', 'admin', 'admin@bistudio.com', 'admin123', 'admin')
  `).run()

  db.prepare(`
    INSERT INTO data_sources (id, name, type, config, status)
    VALUES ('ds-demo', '示例数据库', 'sqlite', '{"filePath":"./data/demo.db"}', 'connected')
  `).run()

  db.save()
}

async function createDemoDb() {
  const demoDb = await SqliteDatabase.openFile(DEMO_DB_PATH)

  demoDb.exec(`
    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      region TEXT NOT NULL,
      province TEXT NOT NULL,
      city TEXT NOT NULL,
      product TEXT NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      quantity INTEGER NOT NULL,
      sale_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      stock INTEGER NOT NULL
    );
  `)

  const productCount = demoDb.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number } | undefined
  if (productCount && productCount.count > 0) {
    demoDb.close()
    return
  }

  const products = [
    { name: '智能笔记本Pro', category: '电子产品', price: 6999, stock: 120 },
    { name: '无线蓝牙耳机', category: '电子产品', price: 399, stock: 500 },
    { name: '4K显示器', category: '电子产品', price: 2599, stock: 80 },
    { name: '机械键盘', category: '电子产品', price: 599, stock: 300 },
    { name: '纯棉T恤', category: '服装', price: 129, stock: 1000 },
    { name: '商务西装', category: '服装', price: 1599, stock: 200 },
    { name: '运动跑鞋', category: '服装', price: 699, stock: 450 },
    { name: '有机牛奶', category: '食品', price: 68, stock: 2000 },
    { name: '进口红酒', category: '食品', price: 298, stock: 150 },
    { name: '精品咖啡豆', category: '食品', price: 128, stock: 600 },
  ]

  const salesData: [string, string, string, string, string, number, number, string][] = [
    ['华东', '上海', '上海', '智能笔记本Pro', '电子产品', 6999, 2, '2025-01-05'],
    ['华东', '上海', '上海', '无线蓝牙耳机', '电子产品', 399, 5, '2025-01-08'],
    ['华东', '上海', '上海', '纯棉T恤', '服装', 129, 10, '2025-01-10'],
    ['华东', '江苏', '南京', '4K显示器', '电子产品', 2599, 1, '2025-01-12'],
    ['华东', '江苏', '南京', '机械键盘', '电子产品', 599, 3, '2025-01-14'],
    ['华东', '江苏', '苏州', '运动跑鞋', '服装', 699, 2, '2025-01-15'],
    ['华东', '江苏', '苏州', '有机牛奶', '食品', 68, 20, '2025-01-16'],
    ['华东', '浙江', '杭州', '智能笔记本Pro', '电子产品', 6999, 3, '2025-01-18'],
    ['华东', '浙江', '杭州', '进口红酒', '食品', 298, 6, '2025-01-20'],
    ['华东', '浙江', '宁波', '精品咖啡豆', '食品', 128, 8, '2025-01-22'],
    ['华南', '广东', '广州', '商务西装', '服装', 1599, 1, '2025-02-01'],
    ['华南', '广东', '广州', '无线蓝牙耳机', '电子产品', 399, 8, '2025-02-03'],
    ['华南', '广东', '深圳', '智能笔记本Pro', '电子产品', 6999, 5, '2025-02-05'],
    ['华南', '广东', '深圳', '4K显示器', '电子产品', 2599, 2, '2025-02-07'],
    ['华南', '广东', '深圳', '精品咖啡豆', '食品', 128, 15, '2025-02-09'],
    ['华南', '广东', '东莞', '纯棉T恤', '服装', 129, 20, '2025-02-10'],
    ['华南', '福建', '厦门', '运动跑鞋', '服装', 699, 4, '2025-02-12'],
    ['华南', '福建', '福州', '有机牛奶', '食品', 68, 30, '2025-02-14'],
    ['华南', '福建', '泉州', '机械键盘', '电子产品', 599, 6, '2025-02-15'],
    ['华北', '北京', '北京', '智能笔记本Pro', '电子产品', 6999, 4, '2025-02-20'],
    ['华北', '北京', '北京', '进口红酒', '食品', 298, 10, '2025-02-22'],
    ['华北', '北京', '北京', '商务西装', '服装', 1599, 3, '2025-02-24'],
    ['华北', '天津', '天津', '4K显示器', '电子产品', 2599, 1, '2025-03-01'],
    ['华北', '天津', '天津', '有机牛奶', '食品', 68, 25, '2025-03-03'],
    ['华北', '河北', '石家庄', '纯棉T恤', '服装', 129, 15, '2025-03-05'],
    ['华北', '河北', '石家庄', '运动跑鞋', '服装', 699, 3, '2025-03-07'],
    ['华北', '河北', '唐山', '无线蓝牙耳机', '电子产品', 399, 7, '2025-03-09'],
    ['华中', '湖北', '武汉', '智能笔记本Pro', '电子产品', 6999, 2, '2025-03-12'],
    ['华中', '湖北', '武汉', '机械键盘', '电子产品', 599, 5, '2025-03-14'],
    ['华中', '湖北', '宜昌', '精品咖啡豆', '食品', 128, 12, '2025-03-16'],
    ['华中', '湖南', '长沙', '商务西装', '服装', 1599, 2, '2025-03-18'],
    ['华中', '湖南', '长沙', '纯棉T恤', '服装', 129, 25, '2025-03-20'],
    ['华中', '河南', '郑州', '4K显示器', '电子产品', 2599, 3, '2025-03-22'],
    ['华中', '河南', '郑州', '进口红酒', '食品', 298, 8, '2025-03-24'],
    ['华中', '河南', '洛阳', '有机牛奶', '食品', 68, 35, '2025-03-26'],
    ['西南', '四川', '成都', '智能笔记本Pro', '电子产品', 6999, 3, '2025-04-01'],
    ['西南', '四川', '成都', '运动跑鞋', '服装', 699, 6, '2025-04-03'],
    ['西南', '四川', '成都', '精品咖啡豆', '食品', 128, 10, '2025-04-05'],
    ['西南', '重庆', '重庆', '无线蓝牙耳机', '电子产品', 399, 12, '2025-04-07'],
    ['西南', '重庆', '重庆', '纯棉T恤', '服装', 129, 30, '2025-04-09'],
    ['西南', '云南', '昆明', '进口红酒', '食品', 298, 5, '2025-04-11'],
    ['西南', '云南', '昆明', '有机牛奶', '食品', 68, 40, '2025-04-13'],
    ['东北', '辽宁', '沈阳', '机械键盘', '电子产品', 599, 8, '2025-04-15'],
    ['东北', '辽宁', '大连', '4K显示器', '电子产品', 2599, 2, '2025-04-17'],
    ['东北', '辽宁', '大连', '商务西装', '服装', 1599, 1, '2025-04-19'],
    ['东北', '吉林', '长春', '智能笔记本Pro', '电子产品', 6999, 1, '2025-04-21'],
    ['东北', '吉林', '长春', '运动跑鞋', '服装', 699, 5, '2025-04-23'],
    ['东北', '黑龙江', '哈尔滨', '纯棉T恤', '服装', 129, 20, '2025-04-25'],
    ['东北', '黑龙江', '哈尔滨', '有机牛奶', '食品', 68, 50, '2025-04-27'],
    ['西北', '陕西', '西安', '智能笔记本Pro', '电子产品', 6999, 2, '2025-05-01'],
    ['西北', '陕西', '西安', '无线蓝牙耳机', '电子产品', 399, 10, '2025-05-03'],
  ]

  const insertProduct = demoDb.prepare(
    'INSERT INTO products (name, category, price, stock) VALUES (?, ?, ?, ?)'
  )

  const insertSale = demoDb.prepare(
    'INSERT INTO sales (region, province, city, product, category, amount, quantity, sale_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  )

  demoDb.transaction(() => {
    for (const p of products) {
      insertProduct.run(p.name, p.category, p.price, p.stock)
    }
  })

  demoDb.transaction(() => {
    for (const s of salesData) {
      insertSale.run(...s)
    }
  })

  demoDb.close()
}

export async function initDatabase() {
  const db = await getDb()
  createTables(db)
  createIndexes(db)
  seedData(db)
  db.save()
  await createDemoDb()
}
