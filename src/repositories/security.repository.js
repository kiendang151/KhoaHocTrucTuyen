const { readDB, writeDB } = require('./db.repository');

function addLog({ type, severity = 'medium', userId = null, email = null, ip = '127.0.0.1', path = '', detail = '' }) {
  const db = readDB();
  if (!Array.isArray(db.securityLogs)) db.securityLogs = [];

  const logEntry = {
    id: 'SEC-' + String(db.securityLogs.length + 1).padStart(4, '0'),
    type,
    severity, // 'low' | 'medium' | 'high'
    userId,
    email,
    ip,
    path,
    detail,
    createdAt: new Date().toISOString()
  };

  db.securityLogs.push(logEntry);
  writeDB(db);
  return logEntry;
}

function findLogs({ type = null, severity = null, limit = 100 } = {}) {
  const db = readDB();
  let logs = Array.isArray(db.securityLogs) ? [...db.securityLogs] : [];

  if (type) {
    logs = logs.filter(l => l.type === type);
  }
  if (severity) {
    logs = logs.filter(l => l.severity === severity);
  }

  logs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return logs.slice(0, Number(limit) || 100);
}

module.exports = {
  addLog,
  findLogs
};
