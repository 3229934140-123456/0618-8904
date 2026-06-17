import { SqliteDatabase, getDb } from './database.js'

const DEMO_DB_PATH = './data/demo.db'
const MYSQL_DB_PATH = './data/ds_ds-mysql.db'
const PG_DB_PATH = './data/ds_ds-postgresql.db'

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

  db.prepare(`
    INSERT INTO data_sources (id, name, type, config, status)
    VALUES ('ds-mysql', '电商订单库(MySQL)', 'mysql', '{"host":"127.0.0.1","port":3306,"database":"ecommerce","username":"root","password":""}', 'connected')
  `).run()

  db.prepare(`
    INSERT INTO data_sources (id, name, type, config, status)
    VALUES ('ds-postgresql', '客户分析库(PostgreSQL)', 'postgresql', '{"host":"127.0.0.1","port":5432,"database":"crm","username":"postgres","password":""}', 'connected')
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

async function createMysqlDb() {
  const db = await SqliteDatabase.openFile(MYSQL_DB_PATH)
  const exists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='orders'").get()
  if (exists) { db.close(); return }

  db.exec(`
    CREATE TABLE orders (
      order_id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_no TEXT NOT NULL,
      customer_id INTEGER NOT NULL,
      status TEXT NOT NULL,
      channel TEXT NOT NULL,
      total_amount REAL NOT NULL,
      pay_amount REAL NOT NULL,
      freight REAL DEFAULT 0,
      created_at TEXT NOT NULL,
      pay_at TEXT,
      ship_at TEXT
    );
    CREATE TABLE order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      sku_code TEXT NOT NULL,
      sku_name TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      qty INTEGER NOT NULL,
      amount REAL NOT NULL
    );
    CREATE TABLE customers (
      customer_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      mobile TEXT,
      gender TEXT,
      age INTEGER,
      city TEXT NOT NULL,
      level TEXT NOT NULL,
      register_date TEXT NOT NULL,
      total_spent REAL DEFAULT 0,
      order_count INTEGER DEFAULT 0
    );
  `)

  const customers = [
    { name: '张伟', mobile: '13800138001', gender: '男', age: 32, city: '北京', level: 'VIP', register_date: '2023-01-15', total_spent: 58600, order_count: 42 },
    { name: '李娜', mobile: '13800138002', gender: '女', age: 28, city: '上海', level: 'VIP', register_date: '2023-02-20', total_spent: 42300, order_count: 31 },
    { name: '王强', mobile: '13800138003', gender: '男', age: 35, city: '深圳', level: '普通', register_date: '2023-03-10', total_spent: 8900, order_count: 12 },
    { name: '赵敏', mobile: '13800138004', gender: '女', age: 26, city: '广州', level: 'VIP', register_date: '2023-04-05', total_spent: 76500, order_count: 58 },
    { name: '刘洋', mobile: '13800138005', gender: '男', age: 40, city: '杭州', level: '普通', register_date: '2023-05-18', total_spent: 3200, order_count: 5 },
    { name: '陈静', mobile: '13800138006', gender: '女', age: 30, city: '成都', level: 'VIP', register_date: '2023-06-01', total_spent: 35800, order_count: 27 },
    { name: '杨帆', mobile: '13800138007', gender: '男', age: 29, city: '武汉', level: '普通', register_date: '2023-07-12', total_spent: 5600, order_count: 8 },
    { name: '黄丽', mobile: '13800138008', gender: '女', age: 34, city: '南京', level: 'VIP', register_date: '2023-08-22', total_spent: 92000, order_count: 65 },
  ]
  const insCustomer = db.prepare('INSERT INTO customers (name, mobile, gender, age, city, level, register_date, total_spent, order_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
  db.transaction(() => { for (const c of customers) insCustomer.run(c.name, c.mobile, c.gender, c.age, c.city, c.level, c.register_date, c.total_spent, c.order_count) })

  const statuses = ['已完成', '已完成', '已完成', '已发货', '待付款', '已取消']
  const channels = ['微信小程序', '淘宝', '京东', '抖音', '官网', 'App']
  const categories = ['数码产品', '服装鞋帽', '美妆护肤', '食品生鲜', '家居日用', '图书音像']
  const insOrder = db.prepare('INSERT INTO orders (order_no, customer_id, status, channel, total_amount, pay_amount, freight, created_at, pay_at, ship_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  const insItem = db.prepare('INSERT INTO order_items (order_id, sku_code, sku_name, category, price, qty, amount) VALUES (?, ?, ?, ?, ?, ?, ?)')
  db.transaction(() => {
    for (let i = 1; i <= 60; i++) {
      const cid = (i % customers.length) + 1
      const st = statuses[i % statuses.length]
      const ch = channels[i % channels.length]
      const total = 99 + (i * 137) % 9999
      const pay = total - (i % 3 === 0 ? 50 : 0)
      const created = `2025-${String(((i % 12) + 1)).padStart(2, '0')}-${String(((i % 27) + 1)).padStart(2, '0')} 10:${String(i % 60).padStart(2, '0')}:00`
      insOrder.run(`SO${String(100000 + i)}`, cid, st, ch, total, pay, i % 5 === 0 ? 0 : 10, created, st !== '待付款' ? created : null, ['已发货', '已完成'].includes(st) ? created : null)
      const cat = categories[i % categories.length]
      insItem.run(i, `SKU${100 + i}`, `${cat}商品${i}号`, cat, Math.floor(total / ((i % 3) + 1)), (i % 3) + 1, total)
    }
  })
  db.close()
}

async function createPostgresqlDb() {
  const db = await SqliteDatabase.openFile(PG_DB_PATH)
  const exists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='customer_behavior'").get()
  if (exists) { db.close(); return }

  db.exec(`
    CREATE TABLE customer_behavior (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      event_date TEXT NOT NULL,
      event_type TEXT NOT NULL,
      source_channel TEXT NOT NULL,
      page_views INTEGER DEFAULT 0,
      stay_seconds INTEGER DEFAULT 0,
      clicks INTEGER DEFAULT 0,
      cart_adds INTEGER DEFAULT 0,
      orders INTEGER DEFAULT 0,
      gmv REAL DEFAULT 0
    );
    CREATE TABLE marketing_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_name TEXT NOT NULL,
      campaign_type TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      budget REAL NOT NULL,
      spent REAL DEFAULT 0,
      impressions INTEGER DEFAULT 0,
      clicks INTEGER DEFAULT 0,
      conversions INTEGER DEFAULT 0,
      revenue REAL DEFAULT 0,
      status TEXT NOT NULL
    );
    CREATE TABLE product_performance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      category TEXT NOT NULL,
      stat_date TEXT NOT NULL,
      views INTEGER DEFAULT 0,
      detail_views INTEGER DEFAULT 0,
      add_to_cart INTEGER DEFAULT 0,
      favorites INTEGER DEFAULT 0,
      orders INTEGER DEFAULT 0,
      units_sold INTEGER DEFAULT 0,
      revenue REAL DEFAULT 0,
      returns INTEGER DEFAULT 0
    );
  `)

  const events = ['浏览', '加购', '下单', '支付', '收藏']
  const sources = ['搜索', '推荐', '广告', '活动页', '直接访问', '社交分享']
  const insBeh = db.prepare('INSERT INTO customer_behavior (customer_id, event_date, event_type, source_channel, page_views, stay_seconds, clicks, cart_adds, orders, gmv) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  db.transaction(() => {
    for (let i = 1; i <= 80; i++) {
      const custId = 1000 + (i % 50)
      const ev = events[i % events.length]
      const src = sources[i % sources.length]
      insBeh.run(custId, `2025-${String(((i % 6) + 1)).padStart(2, '0')}-${String(((i % 27) + 1)).padStart(2, '0')}`, ev, src, 5 + (i * 7) % 100, 30 + (i * 13) % 600, 2 + (i * 3) % 20, (i % 5), (i % 7 === 0 ? 1 : 0), (i % 7 === 0 ? (99 + (i * 53) % 2000) : 0))
    }
  })

  const ctypes = ['满减券', '折扣券', '赠品活动', '秒杀', '拼团', '会员专享']
  const cstatuses = ['进行中', '进行中', '已结束', '未开始']
  const insCamp = db.prepare('INSERT INTO marketing_campaigns (campaign_name, campaign_type, start_date, end_date, budget, spent, impressions, clicks, conversions, revenue, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  db.transaction(() => {
    for (let i = 1; i <= 20; i++) {
      const ctype = ctypes[i % ctypes.length]
      const st = cstatuses[i % cstatuses.length]
      const budget = 10000 + (i * 2300)
      insCamp.run(`${ctype}活动${i}月`, ctype, `2025-${String(((i % 6) + 1)).padStart(2, '0')}-01`, `2025-${String(((i % 6) + 1)).padStart(2, '0')}-28`, budget, Math.floor(budget * (0.4 + (i % 6) / 10)), 50000 + i * 10000, 2000 + i * 500, 200 + i * 30, 10000 + i * 3000, st)
    }
  })

  const cats = ['手机数码', '家用电器', '美妆个护', '服饰箱包', '食品饮料', '母婴玩具']
  const insPerf = db.prepare('INSERT INTO product_performance (product_id, product_name, category, stat_date, views, detail_views, add_to_cart, favorites, orders, units_sold, revenue, returns) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  db.transaction(() => {
    for (let i = 1; i <= 50; i++) {
      const cat = cats[i % cats.length]
      insPerf.run(i, `${cat}产品${i}号`, cat, `2025-${String(((i % 6) + 1)).padStart(2, '0')}-15`, 1000 + i * 123, 400 + i * 56, 150 + i * 22, 80 + i * 13, 20 + i * 4, 30 + i * 5, 5000 + i * 900, i % 9 === 0 ? 1 : 0)
    }
  })

  db.close()
}

export async function initDatabase() {
  const db = await getDb()
  createTables(db)
  createIndexes(db)
  seedData(db)
  db.save()
  await createDemoDb()
  await createMysqlDb()
  await createPostgresqlDb()
}
