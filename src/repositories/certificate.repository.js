const { readDB, writeDB } = require('./db.repository');

function findByUserId(userId) {
  return readDB().certificates.filter(c => c.userId === userId);
}

function findByUserAndCourse(userId, courseId) {
  return readDB().certificates.find(c => c.userId === userId && c.courseId === courseId) || null;
}

function findByCode(code) {
  const normalized = String(code || '').trim().toUpperCase();
  return readDB().certificates.find(c => c.certCode.toUpperCase() === normalized) || null;
}

function findAll() {
  return readDB().certificates;
}

function create(certData) {
  const db = readDB();
  db.certificates.push(certData);
  writeDB(db);
  return certData;
}

module.exports = {
  findByUserId,
  findByUserAndCourse,
  findByCode,
  findAll,
  create
};
