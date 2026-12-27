const fs = require('fs');
const path = require('path');
const mysqlAdapter = require('./mysql.adapter');

const DB_PATH = path.resolve(__dirname, '..', '..', 'data', 'db.json');

const DEFAULT_DB = {
  users: [],
  memberships: [],
  courses: [],
  progress: {},
  orders: [],
  certificates: [],
  mockExams: [],
  emailFunnelLogs: [],
  affiliates: [],
  eventLogs: [],
  securityLogs: [],
  analyticsSeed: {}
};

let storageEngine = 'json'; // 'mysql' | 'json'
let memoryCache = null;
let mysqlSyncQueue = Promise.resolve();

function readJsonFile() {
  if (!fs.existsSync(DB_PATH)) {
    return { ...DEFAULT_DB };
  }
  const raw = fs.readFileSync(DB_PATH, 'utf-8').trim();
  if (!raw) {
    return { ...DEFAULT_DB };
  }
  return { ...DEFAULT_DB, ...JSON.parse(raw) };
}

function writeJsonFile(data) {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

async function initDB() {
  const preferMySQL = (process.env.DB_CLIENT || 'mysql').toLowerCase() === 'mysql';
  if (!preferMySQL) {
    storageEngine = 'json';
    memoryCache = readJsonFile();
    console.log('[DB] Đang dùng JSON file (data/db.json).');
    return { engine: storageEngine };
  }

  try {
    await mysqlAdapter.ensureDatabaseAndTables();
    let snapshot = await mysqlAdapter.loadSnapshotFromMySQL();

    // Nếu MySQL mới tạo bảng còn trống thì tự nạp dữ liệu ban đầu từ data/db.json
    if (!snapshot.courses.length && fs.existsSync(DB_PATH)) {
      const seedData = readJsonFile();
      if (seedData.courses && seedData.courses.length > 0) {
        await mysqlAdapter.saveSnapshotToMySQL(seedData);
        snapshot = await mysqlAdapter.loadSnapshotFromMySQL();
        console.log('[DB] Đã tự động nạp dữ liệu khởi tạo từ data/db.json vào MySQL.');
      }
    }

    const cfg = mysqlAdapter.getConfig();
    storageEngine = 'mysql';
    memoryCache = { ...DEFAULT_DB, ...snapshot };
    console.log(
      `[DB] Đã kết nối MySQL thành công: ${cfg.user}@${cfg.host}:${cfg.port}/${cfg.database} ` +
      `(${memoryCache.courses.length} khóa học, ${memoryCache.users.length} users, ${memoryCache.orders.length} đơn hàng).`
    );
    return { engine: storageEngine, database: cfg.database };
  } catch (err) {
    storageEngine = 'json';
    memoryCache = readJsonFile();
    console.warn(`[DB] Không thể kết nối MySQL (${err.message}). Tạm chạy fallback data/db.json.`);
    console.warn('[DB] Hãy kiểm tra DB_PASSWORD trong file .env rồi khởi động lại server.');
    return { engine: storageEngine, error: err.message };
  }
}

function readDB() {
  if (storageEngine === 'mysql' && memoryCache) {
    return memoryCache;
  }
  return readJsonFile();
}

function writeDB(data) {
  const normalized = { ...DEFAULT_DB, ...data };
  memoryCache = normalized;

  if (storageEngine === 'mysql') {
    // Đồng bộ tuần tự vào 13 bảng MySQL trong transaction
    const snapshotCopy = JSON.parse(JSON.stringify(normalized));
    mysqlSyncQueue = mysqlSyncQueue
      .then(() => mysqlAdapter.saveSnapshotToMySQL(snapshotCopy))
      .catch(err => console.error('[MySQL Sync Error]', err.message));
  } else {
    writeJsonFile(normalized);
  }
}

function getStorageEngine() {
  return storageEngine;
}

async function flushMySQL() {
  await mysqlSyncQueue;
}

module.exports = {
  DB_PATH,
  initDB,
  readDB,
  writeDB,
  getStorageEngine,
  flushMySQL
};
