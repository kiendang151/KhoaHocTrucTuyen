const { readDB, writeDB } = require('./db.repository');

function addEvent({
  eventName,
  userId = null,
  courseId = null,
  orderId = null,
  amount = null,
  utmSource = 'direct',
  utmCampaign = null,
  refCode = null,
  deviceType = 'desktop',
  path = '/'
}) {
  const db = readDB();
  if (!Array.isArray(db.eventLogs)) db.eventLogs = [];

  const entry = {
    id: 'EVT-' + String(db.eventLogs.length + 1).padStart(5, '0'),
    eventName,
    userId,
    courseId,
    orderId,
    amount,
    utmSource,
    utmCampaign,
    refCode,
    deviceType,
    path,
    createdAt: new Date().toISOString()
  };

  db.eventLogs.push(entry);
  writeDB(db);
  return entry;
}

function findEvents({ eventName = null, utmSource = null, deviceType = null, limit = 200 } = {}) {
  const db = readDB();
  let logs = Array.isArray(db.eventLogs) ? [...db.eventLogs] : [];

  if (eventName) logs = logs.filter(e => e.eventName === eventName);
  if (utmSource) logs = logs.filter(e => e.utmSource === utmSource);
  if (deviceType) logs = logs.filter(e => e.deviceType === deviceType);

  logs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return logs.slice(0, Number(limit) || 200);
}

module.exports = {
  addEvent,
  findEvents
};
