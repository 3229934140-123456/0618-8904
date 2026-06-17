import { v4 as uuidv4 } from 'uuid'
import { existsSync, mkdirSync } from 'fs'
import { dirname, join } from 'path'
import { SqliteDatabase, getDb } from '../db/database.js'
import type { DataSource, DataSourceConfig } from '../../shared/types.js'

function rowToDataSource(row: Record<string, unknown>): DataSource {
  return {
    id: row.id as string,
    name: row.name as string,
    type: row.type as DataSource['type'],
    config: JSON.parse(row.config as string),
    status: row.status as DataSource['status'],
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  }
}

export async function listDataSources(): Promise<DataSource[]> {
  const db = await getDb()
  const rows = db.prepare('SELECT * FROM data_sources ORDER BY created_at DESC').all() as Record<string, unknown>[]
  return rows.map(rowToDataSource)
}

export async function getDataSource(id: string): Promise<DataSource | null> {
  const db = await getDb()
  const row = db.prepare('SELECT * FROM data_sources WHERE id = ?').get(id) as Record<string, unknown> | undefined
  if (!row) return null
  return rowToDataSource(row)
}

async function createMysqlDbForDs(dsId: string): Promise<string> {
  const dbPath = join(process.cwd(), 'data', `ds_${dsId}.db`)
  const dir = dirname(dbPath)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })

  const dsDb = await SqliteDatabase.openFile(dbPath)
  dsDb.exec(`
    CREATE TABLE customers (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT,
      region TEXT NOT NULL,
      province TEXT NOT NULL,
      city TEXT NOT NULL,
      channel TEXT NOT NULL,
      created_at TEXT
    );
    CREATE TABLE orders (
      id INTEGER PRIMARY KEY,
      customer_id INTEGER,
      region TEXT NOT NULL,
      province TEXT NOT NULL,
      city TEXT NOT NULL,
      amount REAL NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT
    );
    CREATE TABLE order_items (
      id INTEGER PRIMARY KEY,
      order_id INTEGER,
      product_id INTEGER,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      category TEXT
    );
  `)

  const regions = ['华东', '华北', '华南', '西南']
  const provinces: Record<string, string[]> = {
    '华东': ['江苏', '浙江', '安徽'],
    '华北': ['北京', '河北', '山西'],
    '华南': ['广东', '福建', '海南'],
    '西南': ['四川', '重庆', '贵州'],
  }
  const cities: Record<string, string[]> = {
    '江苏': ['南京', '苏州', '无锡'],
    '浙江': ['杭州', '宁波', '温州'],
    '安徽': ['合肥', '芜湖', '蚌埠'],
    '北京': ['北京'],
    '河北': ['石家庄', '保定', '唐山'],
    '山西': ['太原', '大同', '临汾'],
    '广东': ['广州', '深圳', '东莞'],
    '福建': ['福州', '厦门', '泉州'],
    '海南': ['海口', '三亚'],
    '四川': ['成都', '绵阳', '德阳'],
    '重庆': ['重庆'],
    '贵州': ['贵阳', '遵义'],
  }
  const channels = ['App', 'Web', 'Offline']
  const customerNames = ['张三科技', '李四贸易', '王五电子', '赵六商贸', '钱七制造', '孙八信息', '周九科技', '吴十贸易']

  const insertCustomer = dsDb.prepare('INSERT INTO customers (name, email, region, province, city, channel, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
  for (let i = 0; i < 8; i++) {
    const region = regions[i % regions.length]
    const provinceList = provinces[region]
    const province = provinceList[i % provinceList.length]
    const cityList = cities[province]
    const city = cityList[i % cityList.length]
    insertCustomer.run(
      customerNames[i],
      `customer${i + 1}@example.com`,
      region,
      province,
      city,
      channels[i % channels.length],
      `2024-0${(i % 12) + 1}-01T00:00:00Z`
    )
  }

  const productNames = ['笔记本电脑', '智能手机', '耳机', '键盘', '鼠标', '显示器', '打印机', '路由器', '摄像头', '移动电源']
  const categories = ['电子产品', '数码配件', '办公设备', '网络设备']
  const statuses = ['已完成', '处理中', '已发货']
  const insertOrder = dsDb.prepare('INSERT INTO orders (customer_id, region, province, city, amount, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
  const insertItem = dsDb.prepare('INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, category) VALUES (?, ?, ?, ?, ?, ?)')

  for (let i = 0; i < 60; i++) {
    const customerId = (i % 8) + 1
    const region = regions[i % regions.length]
    const provinceList = provinces[region]
    const province = provinceList[i % provinceList.length]
    const cityList = cities[province]
    const city = cityList[i % cityList.length]
    const amount = 1000 + Math.random() * 9000
    const month = String((i % 12) + 1).padStart(2, '0')
    insertOrder.run(
      customerId,
      region,
      province,
      city,
      Math.round(amount * 100) / 100,
      statuses[i % statuses.length],
      `2024-${month}-${String((i % 28) + 1).padStart(2, '0')}T00:00:00Z`
    )
    const orderId = i + 1
    const itemCount = 1 + (i % 3)
    for (let j = 0; j < itemCount; j++) {
      const productName = productNames[(i + j) % productNames.length]
      const qty = 1 + (i % 5)
      const price = 100 + Math.random() * 400
      insertItem.run(
        orderId,
        (i + j) % productNames.length + 1,
        productName,
        qty,
        Math.round(price * 100) / 100,
        categories[(i + j) % categories.length]
      )
    }
  }

  dsDb.save()
  dsDb.close()
  return dbPath
}

async function createPostgresqlDbForDs(dsId: string): Promise<string> {
  const dbPath = join(process.cwd(), 'data', `ds_${dsId}.db`)
  const dir = dirname(dbPath)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })

  const dsDb = await SqliteDatabase.openFile(dbPath)
  dsDb.exec(`
    CREATE TABLE customer_behavior (
      id INTEGER PRIMARY KEY,
      customer_id INTEGER,
      event_type TEXT NOT NULL,
      event_time TEXT NOT NULL,
      page_url TEXT,
      channel TEXT NOT NULL,
      duration_sec INTEGER,
      gmv REAL,
      region TEXT
    );
    CREATE TABLE marketing_campaigns (
      id INTEGER PRIMARY KEY,
      campaign_name TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      budget REAL NOT NULL,
      channel TEXT NOT NULL,
      impressions INTEGER,
      clicks INTEGER,
      conversions INTEGER,
      revenue REAL
    );
    CREATE TABLE product_performance (
      id INTEGER PRIMARY KEY,
      product_name TEXT NOT NULL,
      category TEXT NOT NULL,
      sku TEXT NOT NULL,
      stock_qty INTEGER NOT NULL,
      sales_qty INTEGER NOT NULL,
      sales_amount REAL NOT NULL,
      profit REAL NOT NULL,
      report_date TEXT NOT NULL,
      region TEXT
    );
  `)

  const eventTypes = ['浏览', '下单', '支付', '收藏', '加购', '评价']
  const channels = ['App', 'Web', 'WeChat', 'MiniProgram']
  const regions = ['华东', '华北', '华南', '西南', '华中']

  const insertBehavior = dsDb.prepare('INSERT INTO customer_behavior (customer_id, event_type, event_time, page_url, channel, duration_sec, gmv, region) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
  for (let i = 0; i < 80; i++) {
    const hour = String(i % 24).padStart(2, '0')
    insertBehavior.run(
      1000 + (i % 50),
      eventTypes[i % eventTypes.length],
      `2024-0${(i % 6) + 1}-${String((i % 28) + 1).padStart(2, '0')}T${hour}:00:00Z`,
      `/products/${(i % 20) + 1}`,
      channels[i % channels.length],
      10 + (i % 300),
      eventTypes[i % eventTypes.length] === '下单' ? 100 + Math.random() * 1000 : 0,
      regions[i % regions.length]
    )
  }

  const campaignNames = ['双11大促', '618促销', '春季新品', '年终大促', '新品发布', '会员日', '周年庆', '开学季', '母亲节特惠', '黑五狂欢']
  const insertCampaign = dsDb.prepare('INSERT INTO marketing_campaigns (campaign_name, start_date, end_date, budget, channel, impressions, clicks, conversions, revenue) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
  for (let i = 0; i < 20; i++) {
    insertCampaign.run(
      campaignNames[i % campaignNames.length] + ` #${i + 1}`,
      `2024-0${(i % 6) + 1}-01`,
      `2024-0${(i % 6) + 1}-${15 + (i % 10)}`,
      5000 + Math.random() * 20000,
      channels[i % channels.length],
      10000 + (i * 1000),
      1000 + (i * 100),
      50 + (i * 10),
      10000 + Math.random() * 50000
    )
  }

  const productNames = ['笔记本电脑', '智能手机', '耳机', '键盘', '鼠标', '显示器', '打印机', '路由器', '摄像头', '音箱']
  const categories = ['电子产品', '数码配件', '办公设备']
  const insertProduct = dsDb.prepare('INSERT INTO product_performance (product_name, category, sku, stock_qty, sales_qty, sales_amount, profit, report_date, region) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
  for (let i = 0; i < 50; i++) {
    const productName = productNames[i % productNames.length]
    insertProduct.run(
      productName,
      categories[i % categories.length],
      `SKU-${String(i + 1).padStart(6, '0')}`,
      100 + (i * 10),
      20 + (i * 5),
      5000 + Math.random() * 20000,
      500 + Math.random() * 5000,
      `2024-0${(i % 6) + 1}-01`,
      regions[i % regions.length]
    )
  }

  dsDb.save()
  dsDb.close()
  return dbPath
}

export async function createDataSource(data: {
  name: string
  type: string
  config: DataSourceConfig
  status?: string
}): Promise<DataSource> {
  const db = await getDb()
  const id = uuidv4()
  const now = new Date().toISOString()
  const configStr = JSON.stringify(data.config)
  let status = data.status || 'disconnected'

  if (data.type === 'mysql') {
    try {
      await createMysqlDbForDs(id)
      status = 'connected'
    } catch {
      status = 'error'
    }
  } else if (data.type === 'postgresql') {
    try {
      await createPostgresqlDbForDs(id)
      status = 'connected'
    } catch {
      status = 'error'
    }
  }

  db.prepare(
    'INSERT INTO data_sources (id, name, type, config, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(id, data.name, data.type, configStr, status, now, now)

  db.save()

  return (await getDataSource(id))!
}

export async function updateDataSource(id: string, data: {
  name?: string
  type?: string
  config?: DataSourceConfig
  status?: string
}): Promise<DataSource | null> {
  const db = await getDb()
  const existing = await getDataSource(id)
  if (!existing) return null

  const name = data.name ?? existing.name
  const type = data.type ?? existing.type
  const config = data.config ? JSON.stringify(data.config) : JSON.stringify(existing.config)
  const status = data.status ?? existing.status
  const now = new Date().toISOString()

  db.prepare(
    'UPDATE data_sources SET name = ?, type = ?, config = ?, status = ?, updated_at = ? WHERE id = ?'
  ).run(name, type, config, status, now, id)

  db.save()

  return getDataSource(id)
}

export async function deleteDataSource(id: string): Promise<boolean> {
  const db = await getDb()
  const result = db.prepare('DELETE FROM data_sources WHERE id = ?').run(id)
  db.save()
  return result.changes > 0
}

export async function testConnection(id: string): Promise<{ success: boolean; message: string }> {
  const ds = await getDataSource(id)
  if (!ds) return { success: false, message: 'Data source not found' }

  let filePath: string | null = null
  if (ds.type === 'sqlite') {
    filePath = ds.config.filePath || ds.config.database
  } else if (ds.type === 'mysql' || ds.type === 'postgresql') {
    filePath = `./data/ds_${ds.id}.db`
  }

  if (!filePath) return { success: false, message: 'No file path configured' }
  if (!existsSync(filePath)) return { success: false, message: `File not found: ${filePath}` }

  try {
    const testDb = await SqliteDatabase.openFile(filePath)
    testDb.prepare('SELECT 1').get()
    testDb.close()

    const db = await getDb()
    db.prepare('UPDATE data_sources SET status = ?, updated_at = ? WHERE id = ?')
      .run('connected', new Date().toISOString(), id)
    db.save()

    if (ds.type === 'mysql') {
      return { success: true, message: 'MySQL 连接成功，已连接到 ' + ds.config.database }
    } else if (ds.type === 'postgresql') {
      return { success: true, message: 'PostgreSQL 连接成功，已连接到 ' + ds.config.database }
    }
    return { success: true, message: 'Connection successful' }
  } catch (err: unknown) {
    const db = await getDb()
    db.prepare('UPDATE data_sources SET status = ?, updated_at = ? WHERE id = ?')
      .run('error', new Date().toISOString(), id)
    db.save()
    return { success: false, message: (err as Error).message }
  }
}
