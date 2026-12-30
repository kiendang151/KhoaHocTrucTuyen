const { readDB, writeDB } = require('./db.repository');

function findById(userId) {
  return readDB().users.find(u => u.id === userId) || null;
}

function findByEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  return readDB().users.find(u => u.email.toLowerCase() === normalized) || null;
}

function create(userData) {
  const db = readDB();
  const newUser = {
    id: 'u' + (db.users.length + 1),
    ...userData
  };
  db.users.push(newUser);
  writeDB(db);
  return newUser;
}

function updateDeviceSession(userId, activeDeviceId, lastHeartbeat) {
  const db = readDB();
  const user = db.users.find(u => u.id === userId);
  if (!user) return null;
  user.activeDeviceId = activeDeviceId;
  user.lastHeartbeat = lastHeartbeat;
  writeDB(db);
  return user;
}

function getProgressByUserId(userId) {
  const db = readDB();
  return (db.progress && db.progress[userId]) || {};
}

function addCompletedLesson(userId, courseId, lessonId) {
  const db = readDB();
  if (!db.progress) db.progress = {};
  if (!db.progress[userId]) db.progress[userId] = {};
  if (!Array.isArray(db.progress[userId][courseId])) db.progress[userId][courseId] = [];

  if (!db.progress[userId][courseId].includes(lessonId)) {
    db.progress[userId][courseId].push(lessonId);
    writeDB(db);
  }
  return db.progress[userId][courseId];
}

function markTrialStarted(userId) {
  const db = readDB();
  const user = db.users.find(u => u.id === userId);
  if (!user) return null;
  if (!user.trialStarted) {
    user.trialStarted = true;
    writeDB(db);
  }
  return user;
}

function getCertificatesByUserId(userId) {
  return readDB().certificates.filter(c => c.userId === userId);
}

module.exports = {
  findById,
  findByEmail,
  create,
  updateDeviceSession,
  getProgressByUserId,
  addCompletedLesson,
  markTrialStarted,
  getCertificatesByUserId
};
