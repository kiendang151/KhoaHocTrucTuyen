const fs = require('fs');
const path = require('path');

let mysql = null;
try {
  mysql = require('mysql2/promise');
} catch {
  mysql = null;
}

const SCHEMA_PATH = path.resolve(__dirname, '..', '..', 'database', 'schema.sql');

function getConfig() {
  return {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD !== undefined ? process.env.DB_PASSWORD : '',
    database: process.env.DB_NAME || 'eduprep_db'
  };
}

let pool = null;

async function ensureDatabaseAndTables() {
  if (!mysql) {
    throw new Error('Chưa cài package mysql2 (chạy: npm install).');
  }

  const cfg = getConfig();
  const bootstrapConn = await mysql.createConnection({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    multipleStatements: true,
    allowPublicKeyRetrieval: true
  });

  try {
    const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf-8').replace(/\beduprep_db\b/g, cfg.database);
    await bootstrapConn.query(schemaSql);
  } finally {
    await bootstrapConn.end();
  }

  if (!pool) {
    pool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      waitForConnections: true,
      connectionLimit: 10,
      allowPublicKeyRetrieval: true
    });
  }
  return pool;
}

async function batchInsert(conn, table, columns, rows, chunkSize = 200) {
  if (!rows || rows.length === 0) return;
  const colSql = columns.map(c => `\`${c}\``).join(', ');
  const rowPlaceholder = `(${columns.map(() => '?').join(', ')})`;

  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const placeholders = chunk.map(() => rowPlaceholder).join(', ');
    const values = [];
    for (const r of chunk) {
      for (const v of r) values.push(v === undefined ? null : v);
    }
    await conn.query(`INSERT INTO \`${table}\` (${colSql}) VALUES ${placeholders}`, values);
  }
}

async function saveSnapshotToMySQL(data) {
  if (!pool) await ensureDatabaseAndTables();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');

    const tablesToReset = [
      'security_logs',
      'event_logs',
      'email_funnel_logs',
      'mock_exams',
      'certificates',
      'orders',
      'affiliates',
      'user_progress',
      'user_purchased_materials',
      'study_materials',
      'user_purchased_courses',
      'lessons',
      'courses',
      'memberships',
      'users'
    ];
    for (const t of tablesToReset) {
      await conn.query(`DELETE FROM \`${t}\``);
    }

    // 1. users
    await batchInsert(
      conn,
      'users',
      [
        'id', 'name', 'email', 'password', 'role', 'membership',
        'active_device_id', 'last_heartbeat', 'source', 'ref_code',
        'trial_started', 'has_renewed', 'renewal_count', 'created_at'
      ],
      (data.users || []).map(u => [
        u.id,
        u.name,
        u.email,
        u.password,
        u.role === 'admin' ? 'admin' : 'student',
        ['monthly', 'yearly'].includes(u.membership) ? u.membership : 'none',
        u.activeDeviceId || null,
        Number(u.lastHeartbeat) || 0,
        u.source || 'direct',
        u.refCode || null,
        u.trialStarted ? 1 : 0,
        u.hasRenewed ? 1 : 0,
        Number(u.renewalCount) || 0,
        u.createdAt || new Date().toISOString()
      ])
    );

    // 2. memberships
    await batchInsert(
      conn,
      'memberships',
      ['id', 'name', 'price', 'duration_days', 'features_json'],
      (data.memberships || []).map(m => [
        m.id,
        m.name,
        Number(m.price) || 0,
        Number(m.durationDays) || 30,
        JSON.stringify(m.features || [])
      ])
    );

    // 3. courses & 4. lessons
    const lessonRows = [];
    await batchInsert(
      conn,
      'courses',
      ['id', 'title', 'level', 'category', 'product_type', 'price', 'monthly_price', 'yearly_price', 'instructor', 'description'],
      (data.courses || []).map(c => {
        (c.lessons || []).forEach((l, idx) => {
          lessonRows.push([c.id, l.id, l.title, l.duration || '15:00', idx + 1]);
        });
        const mPrice = Number(c.monthlyPrice || c.price) || 0;
        const yPrice = Number(c.yearlyPrice) || Math.round(mPrice * 8);
        return [
          c.id,
          c.title,
          c.level || null,
          c.category || 'IELTS Nền tảng',
          c.productType || 'course',
          mPrice,
          mPrice,
          yPrice,
          c.instructor || 'Giảng viên EduPrep',
          c.description || ''
        ];
      })
    );
    await batchInsert(conn, 'lessons', ['course_id', 'id', 'title', 'duration', 'sort_order'], lessonRows);

    // 5. user_purchased_courses
    const validCourseIds = new Set((data.courses || []).map(c => c.id));
    const upcRows = [];
    for (const u of (data.users || [])) {
      const seen = new Set();
      for (const cid of (u.purchasedCourses || [])) {
        if (validCourseIds.has(cid) && !seen.has(cid)) {
          seen.add(cid);
          upcRows.push([u.id, cid]);
        }
      }
    }
    await batchInsert(conn, 'user_purchased_courses', ['user_id', 'course_id'], upcRows);

    // 5b. study_materials & user_purchased_materials
    const materialsList = Array.isArray(data.materials) ? data.materials : [];
    await batchInsert(
      conn,
      'study_materials',
      ['id', 'title', 'category', 'level', 'format', 'pages', 'price', 'author', 'description', 'sample_pdf_key'],
      materialsList.map(m => [
        m.id,
        m.title,
        m.category || 'IELTS Writing',
        m.level || null,
        m.format || 'Ebook PDF',
        Number(m.pages) || 80,
        Number(m.price) || 99000,
        m.author || 'Hội đồng Học thuật EduPrep VN',
        m.description || '',
        m.samplePdfKey || 'c1-l1'
      ])
    );

    const validMaterialIds = new Set(materialsList.map(m => m.id));
    const upmRows = [];
    for (const u of (data.users || [])) {
      const seen = new Set();
      for (const mid of (u.purchasedMaterials || [])) {
        if (validMaterialIds.has(mid) && !seen.has(mid)) {
          seen.add(mid);
          upmRows.push([u.id, mid]);
        }
      }
    }
    await batchInsert(conn, 'user_purchased_materials', ['user_id', 'material_id'], upmRows);

    // 6. user_progress
    const progRows = [];
    const progressObj = data.progress || {};
    for (const [uid, courseMap] of Object.entries(progressObj)) {
      if (!courseMap || typeof courseMap !== 'object') continue;
      for (const [cid, lessonIds] of Object.entries(courseMap)) {
        if (!validCourseIds.has(cid) || !Array.isArray(lessonIds)) continue;
        const seen = new Set();
        for (const lid of lessonIds) {
          if (!seen.has(lid)) {
            seen.add(lid);
            progRows.push([uid, cid, lid]);
          }
        }
      }
    }
    await batchInsert(conn, 'user_progress', ['user_id', 'course_id', 'lesson_id'], progRows);

    // 7. affiliates
    await batchInsert(
      conn,
      'affiliates',
      ['ref_code', 'partner_name', 'clicks', 'conversions', 'commission_rate', 'total_earned'],
      (data.affiliates || []).map(a => [
        a.refCode,
        a.partnerName,
        Number(a.clicks) || 0,
        Number(a.conversions) || 0,
        Number(a.commissionRate) || 0.2,
        Number(a.totalEarned) || 0
      ])
    );

    // 8. orders
    await batchInsert(
      conn,
      'orders',
      [
        'id', 'user_id', 'type', 'billing_cycle', 'item_id', 'item_name', 'category',
        'product_type', 'amount', 'status', 'payment_method', 'ref_code', 'utm_source',
        'is_renewal', 'vietqr_json', 'integrity_hash', 'cancel_reason',
        'created_at', 'paid_at', 'cancelled_at'
      ],
      (data.orders || []).map(o => [
        o.id,
        o.userId,
        o.type,
        o.billingCycle || null,
        o.itemId,
        o.itemName || null,
        o.category || null,
        o.productType || null,
        Number(o.amount) || 0,
        ['pending', 'paid', 'cancelled'].includes(o.status) ? o.status : 'pending',
        o.paymentMethod || 'vietqr',
        o.refCode || null,
        o.utmSource || null,
        o.isRenewal ? 1 : 0,
        o.vietqr ? JSON.stringify(o.vietqr) : null,
        o.integrityHash || null,
        o.cancelReason || null,
        o.createdAt || new Date().toISOString(),
        o.paidAt || null,
        o.cancelledAt || null
      ])
    );

    // 9. certificates
    await batchInsert(
      conn,
      'certificates',
      ['cert_code', 'user_id', 'user_name', 'course_id', 'course_title', 'issued_at'],
      (data.certificates || [])
        .filter(c => validCourseIds.has(c.courseId))
        .map(c => [
          c.certCode,
          c.userId,
          c.userName,
          c.courseId,
          c.courseTitle,
          c.issuedAt || new Date().toISOString()
        ])
    );

    // 10. mock_exams
    await batchInsert(
      conn,
      'mock_exams',
      ['id', 'title', 'slug', 'category', 'target_keyword', 'duration_minutes', 'seo_description', 'questions_json'],
      (data.mockExams || []).map(ex => [
        ex.id,
        ex.title,
        ex.slug || ex.id,
        ex.category || null,
        ex.targetKeyword || null,
        Number(ex.durationMinutes) || 15,
        ex.seoDescription || '',
        JSON.stringify(ex.questions || [])
      ])
    );

    // 11. email_funnel_logs
    await batchInsert(
      conn,
      'email_funnel_logs',
      ['id', 'email', 'stage', 'subject', 'sent_at'],
      (data.emailFunnelLogs || []).map(ef => [
        ef.id,
        ef.email,
        ef.stage,
        ef.subject,
        ef.sentAt || new Date().toISOString()
      ])
    );

    // 12. event_logs
    await batchInsert(
      conn,
      'event_logs',
      ['id', 'event_name', 'user_id', 'course_id', 'order_id', 'amount', 'utm_source', 'utm_campaign', 'ref_code', 'device_type', 'path', 'created_at'],
      (data.eventLogs || []).map(e => [
        e.id,
        e.eventName,
        e.userId || null,
        e.courseId || null,
        e.orderId || null,
        e.amount !== undefined && e.amount !== null ? Number(e.amount) : null,
        e.utmSource || null,
        e.utmCampaign || null,
        e.refCode || null,
        e.deviceType || null,
        e.path || '/',
        e.createdAt || new Date().toISOString()
      ])
    );

    // 13. security_logs
    await batchInsert(
      conn,
      'security_logs',
      ['id', 'type', 'severity', 'user_id', 'email', 'ip', 'path', 'detail', 'created_at'],
      (data.securityLogs || []).map(s => [
        s.id,
        s.type,
        ['low', 'medium', 'high'].includes(s.severity) ? s.severity : 'medium',
        s.userId || null,
        s.email || null,
        s.ip || '127.0.0.1',
        s.path || '',
        s.detail || '',
        s.createdAt || new Date().toISOString()
      ])
    );

    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

function parseJsonCol(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

async function loadSnapshotFromMySQL() {
  if (!pool) await ensureDatabaseAndTables();

  const [
    [userRows],
    [membershipRows],
    [courseRows],
    [lessonRows],
    [upcRows],
    [materialRows],
    [upmRows],
    [progRows],
    [affRows],
    [orderRows],
    [certRows],
    [examRows],
    [efRows],
    [evtRows],
    [secRows]
  ] = await Promise.all([
    pool.query('SELECT * FROM users'),
    pool.query('SELECT * FROM memberships'),
    pool.query('SELECT * FROM courses'),
    pool.query('SELECT * FROM lessons ORDER BY course_id, sort_order'),
    pool.query('SELECT * FROM user_purchased_courses'),
    pool.query('SELECT * FROM study_materials ORDER BY id'),
    pool.query('SELECT * FROM user_purchased_materials'),
    pool.query('SELECT * FROM user_progress'),
    pool.query('SELECT * FROM affiliates'),
    pool.query('SELECT * FROM orders ORDER BY created_at'),
    pool.query('SELECT * FROM certificates'),
    pool.query('SELECT * FROM mock_exams'),
    pool.query('SELECT * FROM email_funnel_logs'),
    pool.query('SELECT * FROM event_logs'),
    pool.query('SELECT * FROM security_logs')
  ]);

  const purchasedByUser = new Map();
  for (const r of upcRows) {
    if (!purchasedByUser.has(r.user_id)) purchasedByUser.set(r.user_id, []);
    purchasedByUser.get(r.user_id).push(r.course_id);
  }

  const purchasedMaterialsByUser = new Map();
  for (const r of upmRows) {
    if (!purchasedMaterialsByUser.has(r.user_id)) purchasedMaterialsByUser.set(r.user_id, []);
    purchasedMaterialsByUser.get(r.user_id).push(r.material_id);
  }

  const lessonsByCourse = new Map();
  for (const l of lessonRows) {
    if (!lessonsByCourse.has(l.course_id)) lessonsByCourse.set(l.course_id, []);
    lessonsByCourse.get(l.course_id).push({
      id: l.id,
      title: l.title,
      duration: l.duration
    });
  }

  const progress = {};
  for (const p of progRows) {
    if (!progress[p.user_id]) progress[p.user_id] = {};
    if (!progress[p.user_id][p.course_id]) progress[p.user_id][p.course_id] = [];
    progress[p.user_id][p.course_id].push(p.lesson_id);
  }

  return {
    users: userRows.map(u => ({
      id: u.id,
      name: u.name,
      email: u.email,
      password: u.password,
      role: u.role,
      membership: u.membership,
      purchasedCourses: purchasedByUser.get(u.id) || [],
      purchasedMaterials: purchasedMaterialsByUser.get(u.id) || [],
      activeDeviceId: u.active_device_id,
      lastHeartbeat: Number(u.last_heartbeat) || 0,
      source: u.source,
      refCode: u.ref_code,
      trialStarted: Boolean(u.trial_started),
      hasRenewed: Boolean(u.has_renewed),
      renewalCount: Number(u.renewal_count) || 0,
      createdAt: u.created_at
    })),
    memberships: membershipRows.map(m => ({
      id: m.id,
      name: m.name,
      price: Number(m.price),
      durationDays: Number(m.duration_days),
      features: parseJsonCol(m.features_json, [])
    })),
    courses: courseRows.map(c => ({
      id: c.id,
      title: c.title,
      level: c.level,
      category: c.category,
      productType: c.product_type,
      price: Number(c.price),
      monthlyPrice: Number(c.monthly_price),
      yearlyPrice: Number(c.yearly_price),
      instructor: c.instructor,
      description: c.description,
      lessons: lessonsByCourse.get(c.id) || []
    })),
    materials: materialRows.map(m => ({
      id: m.id,
      title: m.title,
      category: m.category,
      level: m.level,
      format: m.format,
      pages: Number(m.pages) || 80,
      price: Number(m.price) || 0,
      author: m.author,
      description: m.description,
      productType: 'material',
      samplePdfKey: m.sample_pdf_key || 'c1-l1'
    })),
    progress,
    orders: orderRows.map(o => ({
      id: o.id,
      userId: o.user_id,
      type: o.type,
      billingCycle: o.billing_cycle,
      itemId: o.item_id,
      itemName: o.item_name,
      category: o.category,
      productType: o.product_type,
      amount: Number(o.amount),
      status: o.status,
      paymentMethod: o.payment_method,
      refCode: o.ref_code,
      utmSource: o.utm_source,
      isRenewal: Boolean(o.is_renewal),
      vietqr: parseJsonCol(o.vietqr_json, null),
      integrityHash: o.integrity_hash,
      cancelReason: o.cancel_reason,
      createdAt: o.created_at,
      paidAt: o.paid_at,
      cancelledAt: o.cancelled_at
    })),
    certificates: certRows.map(c => ({
      certCode: c.cert_code,
      userId: c.user_id,
      userName: c.user_name,
      courseId: c.course_id,
      courseTitle: c.course_title,
      issuedAt: c.issued_at
    })),
    mockExams: examRows.map(ex => ({
      id: ex.id,
      title: ex.title,
      slug: ex.slug,
      category: ex.category,
      targetKeyword: ex.target_keyword,
      durationMinutes: Number(ex.duration_minutes),
      seoDescription: ex.seo_description,
      questions: parseJsonCol(ex.questions_json, [])
    })),
    emailFunnelLogs: efRows.map(ef => ({
      id: ef.id,
      email: ef.email,
      stage: ef.stage,
      subject: ef.subject,
      sentAt: ef.sent_at
    })),
    affiliates: affRows.map(a => ({
      refCode: a.ref_code,
      partnerName: a.partner_name,
      clicks: Number(a.clicks),
      conversions: Number(a.conversions),
      commissionRate: Number(a.commission_rate),
      totalEarned: Number(a.total_earned)
    })),
    eventLogs: evtRows.map(e => ({
      id: e.id,
      eventName: e.event_name,
      userId: e.user_id,
      courseId: e.course_id,
      orderId: e.order_id,
      amount: e.amount !== null ? Number(e.amount) : null,
      utmSource: e.utm_source,
      utmCampaign: e.utm_campaign,
      refCode: e.ref_code,
      deviceType: e.device_type,
      path: e.path,
      createdAt: e.created_at
    })),
    securityLogs: secRows.map(s => ({
      id: s.id,
      type: s.type,
      severity: s.severity,
      userId: s.user_id,
      email: s.email,
      ip: s.ip,
      path: s.path,
      detail: s.detail,
      createdAt: s.created_at
    }))
  };
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = {
  getConfig,
  ensureDatabaseAndTables,
  loadSnapshotFromMySQL,
  saveSnapshotToMySQL,
  closePool
};
