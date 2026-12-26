const fs = require('fs');
const path = require('path');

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

function readDB() {
  if (!fs.existsSync(DB_PATH)) {
    return { ...DEFAULT_DB };
  }
  const raw = fs.readFileSync(DB_PATH, 'utf-8').trim();
  if (!raw) {
    return { ...DEFAULT_DB };
  }
  return { ...DEFAULT_DB, ...JSON.parse(raw) };
}

function writeDB(data) {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

module.exports = {
  DB_PATH,
  readDB,
  writeDB
};
