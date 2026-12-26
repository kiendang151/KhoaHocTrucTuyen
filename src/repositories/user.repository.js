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

function getProgressByUserId(userId) {
  const db = readDB();
  return (db.progress && db.progress[userId]) || {};
}

function getCertificatesByUserId(userId) {
  return readDB().certificates.filter(c => c.userId === userId);
}

module.exports = {
  findById,
  findByEmail,
  create,
  getProgressByUserId,
  getCertificatesByUserId
};
