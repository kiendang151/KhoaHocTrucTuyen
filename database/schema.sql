-- ============================================================================
-- EduPrep VN — MySQL 8.0 Relational Database Schema (13 bảng chuẩn ERD)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS eduprep_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE eduprep_db;

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(32) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('student', 'admin') NOT NULL DEFAULT 'student',
  membership ENUM('none', 'monthly', 'yearly') NOT NULL DEFAULT 'none',
  active_device_id VARCHAR(64) NULL,
  last_heartbeat BIGINT NOT NULL DEFAULT 0,
  source VARCHAR(64) NOT NULL DEFAULT 'direct',
  ref_code VARCHAR(32) NULL,
  trial_started TINYINT(1) NOT NULL DEFAULT 0,
  has_renewed TINYINT(1) NOT NULL DEFAULT 0,
  renewal_count INT NOT NULL DEFAULT 0,
  created_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS memberships (
  id VARCHAR(32) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  price INT NOT NULL,
  duration_days INT NOT NULL,
  features_json JSON NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS courses (
  id VARCHAR(32) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  level VARCHAR(64) NULL,
  category VARCHAR(100) NOT NULL,
  product_type VARCHAR(32) NOT NULL DEFAULT 'course',
  price INT NOT NULL,
  monthly_price INT NOT NULL,
  yearly_price INT NOT NULL,
  instructor VARCHAR(150) NOT NULL,
  description TEXT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS lessons (
  course_id VARCHAR(32) NOT NULL,
  id VARCHAR(32) NOT NULL,
  title VARCHAR(255) NOT NULL,
  duration VARCHAR(32) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  PRIMARY KEY (course_id, id),
  CONSTRAINT fk_lessons_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_purchased_courses (
  user_id VARCHAR(32) NOT NULL,
  course_id VARCHAR(32) NOT NULL,
  PRIMARY KEY (user_id, course_id),
  CONSTRAINT fk_upc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_upc_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS study_materials (
  id VARCHAR(32) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL,
  level VARCHAR(64) NULL,
  format VARCHAR(64) NOT NULL DEFAULT 'Ebook PDF',
  pages INT NOT NULL DEFAULT 80,
  price INT NOT NULL,
  author VARCHAR(150) NOT NULL,
  description TEXT NULL,
  sample_pdf_key VARCHAR(32) NULL,
  INDEX idx_materials_category (category)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_purchased_materials (
  user_id VARCHAR(32) NOT NULL,
  material_id VARCHAR(32) NOT NULL,
  PRIMARY KEY (user_id, material_id),
  CONSTRAINT fk_upm_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_upm_material FOREIGN KEY (material_id) REFERENCES study_materials(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS user_progress (
  user_id VARCHAR(32) NOT NULL,
  course_id VARCHAR(32) NOT NULL,
  lesson_id VARCHAR(32) NOT NULL,
  PRIMARY KEY (user_id, course_id, lesson_id),
  CONSTRAINT fk_progress_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_progress_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS affiliates (
  ref_code VARCHAR(32) PRIMARY KEY,
  partner_name VARCHAR(150) NOT NULL,
  clicks INT NOT NULL DEFAULT 0,
  conversions INT NOT NULL DEFAULT 0,
  commission_rate DECIMAL(5,2) NOT NULL DEFAULT 0.20,
  total_earned BIGINT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(32) PRIMARY KEY,
  user_id VARCHAR(32) NOT NULL,
  type VARCHAR(32) NOT NULL,
  billing_cycle VARCHAR(32) NULL,
  item_id VARCHAR(64) NOT NULL,
  item_name VARCHAR(255) NULL,
  category VARCHAR(100) NULL,
  product_type VARCHAR(32) NULL,
  amount INT NOT NULL,
  status ENUM('pending', 'paid', 'cancelled') NOT NULL DEFAULT 'pending',
  payment_method VARCHAR(32) NOT NULL DEFAULT 'vietqr',
  ref_code VARCHAR(32) NULL,
  utm_source VARCHAR(64) NULL,
  is_renewal TINYINT(1) NOT NULL DEFAULT 0,
  vietqr_json JSON NULL,
  integrity_hash VARCHAR(128) NULL,
  cancel_reason VARCHAR(255) NULL,
  created_at VARCHAR(40) NOT NULL,
  paid_at VARCHAR(40) NULL,
  cancelled_at VARCHAR(40) NULL,
  INDEX idx_orders_user (user_id),
  INDEX idx_orders_status (status),
  INDEX idx_orders_created (created_at),
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS certificates (
  cert_code VARCHAR(40) PRIMARY KEY,
  user_id VARCHAR(32) NOT NULL,
  user_name VARCHAR(150) NOT NULL,
  course_id VARCHAR(32) NOT NULL,
  course_title VARCHAR(255) NOT NULL,
  issued_at VARCHAR(40) NOT NULL,
  INDEX idx_cert_user (user_id),
  CONSTRAINT fk_cert_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_cert_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS mock_exams (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  slug VARCHAR(150) NOT NULL UNIQUE,
  category VARCHAR(100) NULL,
  target_keyword VARCHAR(100) NULL,
  duration_minutes INT NOT NULL DEFAULT 15,
  seo_description TEXT NULL,
  questions_json JSON NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS email_funnel_logs (
  id VARCHAR(32) PRIMARY KEY,
  email VARCHAR(190) NOT NULL,
  stage VARCHAR(64) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  sent_at VARCHAR(40) NOT NULL,
  INDEX idx_ef_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS event_logs (
  id VARCHAR(32) PRIMARY KEY,
  event_name VARCHAR(64) NOT NULL,
  user_id VARCHAR(32) NULL,
  course_id VARCHAR(32) NULL,
  order_id VARCHAR(32) NULL,
  amount INT NULL,
  utm_source VARCHAR(64) NULL,
  utm_campaign VARCHAR(120) NULL,
  ref_code VARCHAR(32) NULL,
  device_type VARCHAR(32) NULL,
  path VARCHAR(255) NULL,
  created_at VARCHAR(40) NOT NULL,
  INDEX idx_evt_name (event_name),
  INDEX idx_evt_utm (utm_source),
  INDEX idx_evt_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS security_logs (
  id VARCHAR(32) PRIMARY KEY,
  type VARCHAR(64) NOT NULL,
  severity ENUM('low', 'medium', 'high') NOT NULL DEFAULT 'medium',
  user_id VARCHAR(32) NULL,
  email VARCHAR(190) NULL,
  ip VARCHAR(64) NULL,
  path VARCHAR(255) NULL,
  detail TEXT NULL,
  created_at VARCHAR(40) NOT NULL,
  INDEX idx_sec_type (type),
  INDEX idx_sec_severity (severity),
  INDEX idx_sec_created (created_at)
) ENGINE=InnoDB;
