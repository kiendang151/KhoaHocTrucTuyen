const { loadEnv } = require('../src/utils/env');
loadEnv();

const fs = require('fs');
const path = require('path');
const mysqlAdapter = require('../src/repositories/mysql.adapter');

const DB_JSON_PATH = path.resolve(__dirname, '..', 'data', 'db.json');

(async () => {
  const cfg = mysqlAdapter.getConfig();
  console.log(`Đang kết nối MySQL: ${cfg.user}@${cfg.host}:${cfg.port}/${cfg.database}...`);

  if (!fs.existsSync(DB_JSON_PATH)) {
    throw new Error('Không tìm thấy data/db.json. Hãy chạy "npm run seed" trước.');
  }

  const data = JSON.parse(fs.readFileSync(DB_JSON_PATH, 'utf-8'));
  await mysqlAdapter.ensureDatabaseAndTables();
  await mysqlAdapter.saveSnapshotToMySQL(data);
  const loaded = await mysqlAdapter.loadSnapshotFromMySQL();
  await mysqlAdapter.closePool();

  console.log('=== ĐỒNG BỘ DỮ LIỆU VÀO MYSQL THÀNH CÔNG ===');
  console.log(`- Database:      ${cfg.database}`);
  console.log(`- Users:         ${loaded.users.length}`);
  console.log(`- Courses:       ${loaded.courses.length}`);
  console.log(`- Orders:        ${loaded.orders.length}`);
  console.log(`- Certificates:  ${loaded.certificates.length}`);
  console.log(`- EventLogs:     ${loaded.eventLogs.length}`);
  console.log(`- SecurityLogs:  ${loaded.securityLogs.length}`);
})().catch(err => {
  console.error('[LỖI KẾT NỐI MYSQL]', err.message);
  console.error('Kiểm tra lại DB_HOST, DB_PORT, DB_USER, DB_PASSWORD trong file .env!');
  process.exit(1);
});
