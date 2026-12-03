CREATE DATABASE IF NOT EXISTS stayhub CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE stayhub;
SET NAMES utf8mb4 COLLATE utf8mb4_0900_ai_ci;

-- Tai khoan chu tro (da co san)
CREATE TABLE IF NOT EXISTS users (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 full_name VARCHAR(150) NOT NULL,
 email VARCHAR(190) NOT NULL UNIQUE,
 phone VARCHAR(20) NULL,
 role ENUM('landlord','tenant') NOT NULL DEFAULT 'landlord',
 password_hash VARCHAR(255) NOT NULL,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Khu tro cua chu tro (1 chu tro co nhieu khu tro).
CREATE TABLE IF NOT EXISTS properties (
  property_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  property_name VARCHAR(150) NOT NULL,
  address VARCHAR(300) NULL,
  description VARCHAR(500) NULL,
  district VARCHAR(50) NULL,
  ward VARCHAR(80) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_properties_area (district, ward),
  CONSTRAINT fk_properties_owner FOREIGN KEY (owner_id)
    REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT uq_property_owner_name UNIQUE (owner_id, property_name)
) ENGINE=InnoDB;

-- Phong tro. operational_status la trang thai van hanh; trang thai thue duoc suy ra tu hop dong.
CREATE TABLE IF NOT EXISTS rooms (
  room_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  property_id BIGINT UNSIGNED NOT NULL,
  room_name VARCHAR(50) NOT NULL,
  floor INT NULL,
  area DECIMAL(6,2) NULL,
  listed_rent DECIMAL(12,2) NOT NULL DEFAULT 0,
  default_deposit DECIMAL(12,2) NOT NULL DEFAULT 0,
  max_occupants TINYINT UNSIGNED NULL,
  operational_status ENUM('active','maintenance','inactive') NOT NULL DEFAULT 'active',
  is_listed TINYINT(1) NOT NULL DEFAULT 0,
  note VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rooms_property FOREIGN KEY (property_id)
    REFERENCES properties(property_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT uq_room_property_name UNIQUE (property_id, room_name),
  CONSTRAINT chk_room_money CHECK (listed_rent >= 0 AND default_deposit >= 0),
  KEY idx_rooms_status (operational_status),
  KEY idx_rooms_listed (is_listed)
) ENGINE=InnoDB;

-- Nguoi thue thuoc ve mot chu tro.
CREATE TABLE IF NOT EXISTS tenants (
  tenant_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  owner_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NULL,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(20) NULL,
  email VARCHAR(190) NULL,
  id_number VARCHAR(30) NULL,
  date_of_birth DATE NULL,
  permanent_address VARCHAR(300) NULL,
  note VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_tenants_owner FOREIGN KEY (owner_id)
    REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_tenants_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT uq_tenant_owner_user UNIQUE (owner_id, user_id),
  CONSTRAINT uq_tenant_owner_idnumber UNIQUE (owner_id, id_number),
  KEY idx_tenants_name (full_name),
  KEY idx_tenants_phone (phone)
) ENGINE=InnoDB;

-- Hop dong thue. holding = giu cho/dat coc, active = dang thue, ended = ket thuc, cancelled = huy.
CREATE TABLE IF NOT EXISTS contracts (
  contract_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_id BIGINT UNSIGNED NOT NULL,
  tenant_id BIGINT UNSIGNED NOT NULL,
  contract_created_date DATE NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NULL,
  terminated_on DATE NULL,
  rent_amount DECIMAL(12,2) NOT NULL,
  deposit_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  billing_cycle_months TINYINT UNSIGNED NOT NULL DEFAULT 1,
  status ENUM('holding','active','ended','cancelled') NOT NULL DEFAULT 'active',
  note VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_contracts_room FOREIGN KEY (room_id)
    REFERENCES rooms(room_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_contracts_tenant FOREIGN KEY (tenant_id)
    REFERENCES tenants(tenant_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_contract_dates CHECK (end_date IS NULL OR end_date >= start_date),
  CONSTRAINT chk_contract_money CHECK (rent_amount >= 0 AND deposit_amount >= 0),
  CONSTRAINT chk_contract_cycle CHECK (billing_cycle_months BETWEEN 1 AND 12),
  KEY idx_contracts_room_status (room_id, status),
  KEY idx_contracts_tenant (tenant_id),
  KEY idx_contracts_end (end_date)
) ENGINE=InnoDB;

-- Dich vu cua khu tro: metered = tinh theo chi so (dien, nuoc), fixed = co dinh theo thang (internet, rac...).
CREATE TABLE IF NOT EXISTS services (
  service_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  property_id BIGINT UNSIGNED NOT NULL,
  service_name VARCHAR(100) NOT NULL,
  unit VARCHAR(30) NOT NULL,
  unit_price DECIMAL(12,2) NOT NULL DEFAULT 0,
  calc_type ENUM('metered','fixed') NOT NULL DEFAULT 'metered',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_services_property FOREIGN KEY (property_id)
    REFERENCES properties(property_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT uq_service_property_name UNIQUE (property_id, service_name),
  CONSTRAINT chk_service_price CHECK (unit_price >= 0)
) ENGINE=InnoDB;

-- Chi so dien nuoc theo phong va ky.
CREATE TABLE IF NOT EXISTS utility_readings (
  reading_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_id BIGINT UNSIGNED NOT NULL,
  service_id BIGINT UNSIGNED NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  previous_reading DECIMAL(12,3) NOT NULL DEFAULT 0,
  current_reading DECIMAL(12,3) NOT NULL DEFAULT 0,
  consumption DECIMAL(12,3) GENERATED ALWAYS AS (current_reading - previous_reading) STORED,
  note VARCHAR(300) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_readings_room FOREIGN KEY (room_id)
    REFERENCES rooms(room_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_readings_service FOREIGN KEY (service_id)
    REFERENCES services(service_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT uq_reading_room_service_period UNIQUE (room_id, service_id, period_start, period_end),
  CONSTRAINT chk_reading_period CHECK (period_end >= period_start),
  CONSTRAINT chk_reading_values CHECK (
    previous_reading >= 0 AND current_reading >= previous_reading
  ),
  KEY idx_readings_period (period_start, period_end)
) ENGINE=InnoDB;

-- Hoa don theo hop dong va ky thu.
CREATE TABLE IF NOT EXISTS invoices (
  invoice_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_code VARCHAR(40) NOT NULL,
  contract_id BIGINT UNSIGNED NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  issue_date DATE NOT NULL,
  due_date DATE NOT NULL,
  status ENUM('unpaid','partially_paid','paid','cancelled') NOT NULL DEFAULT 'unpaid',
  note VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_invoice_code UNIQUE (invoice_code),
  CONSTRAINT uq_invoice_contract_period UNIQUE (contract_id, period_start, period_end),
  CONSTRAINT fk_invoices_contract FOREIGN KEY (contract_id)
    REFERENCES contracts(contract_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_invoice_period CHECK (period_end >= period_start),
  CONSTRAINT chk_invoice_due CHECK (due_date >= issue_date),
  KEY idx_invoice_status_due (status, due_date),
  KEY idx_invoice_contract (contract_id)
) ENGINE=InnoDB;

-- Chi tiet cac khoan thu trong hoa don. quantity * unit_price la thanh tien.
CREATE TABLE IF NOT EXISTS invoice_items (
  invoice_item_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_id BIGINT UNSIGNED NOT NULL,
  service_id BIGINT UNSIGNED NULL,
  reading_id BIGINT UNSIGNED NULL,
  item_name VARCHAR(150) NOT NULL,
  unit VARCHAR(30) NOT NULL,
  quantity DECIMAL(12,3) NOT NULL DEFAULT 1,
  unit_price DECIMAL(12,2) NOT NULL DEFAULT 0,
  amount DECIMAL(14,2) GENERATED ALWAYS AS (ROUND(quantity * unit_price, 2)) STORED,
  CONSTRAINT fk_invoice_items_invoice FOREIGN KEY (invoice_id)
    REFERENCES invoices(invoice_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_invoice_items_service FOREIGN KEY (service_id)
    REFERENCES services(service_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_invoice_items_reading FOREIGN KEY (reading_id)
    REFERENCES utility_readings(reading_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_invoice_item_quantity CHECK (quantity >= 0),
  CONSTRAINT chk_invoice_item_price CHECK (unit_price >= 0),
  KEY idx_invoice_items_invoice (invoice_id)
) ENGINE=InnoDB;

-- Mot hoa don co the duoc thu nhieu lan.
CREATE TABLE IF NOT EXISTS payments (
  payment_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_id BIGINT UNSIGNED NOT NULL,
  paid_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  amount DECIMAL(12,2) NOT NULL,
  method ENUM('cash','bank_transfer','e_wallet','other') NOT NULL DEFAULT 'cash',
  reference_code VARCHAR(100) NULL,
  note VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_invoice FOREIGN KEY (invoice_id)
    REFERENCES invoices(invoice_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_payment_amount CHECK (amount > 0),
  UNIQUE KEY uq_payment_reference (reference_code),
  KEY idx_payments_invoice_date (invoice_id, paid_at)
) ENGINE=InnoDB;

-- Anh phong (link Cloudinary), phong dau tien (sort_order nho nhat) la anh bia.
CREATE TABLE IF NOT EXISTS room_images (
  image_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_id BIGINT UNSIGNED NOT NULL,
  url VARCHAR(500) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_room_images_room FOREIGN KEY (room_id)
    REFERENCES rooms(room_id) ON UPDATE CASCADE ON DELETE CASCADE,
  KEY idx_room_images_room (room_id, sort_order)
) ENGINE=InnoDB;

-- Yeu cau thue phong do nguoi thue (tai khoan role tenant) gui toi chu tro. Cung la "cuoc tro chuyen".
CREATE TABLE IF NOT EXISTS rental_requests (
  request_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_id BIGINT UNSIGNED NOT NULL,
  tenant_user_id BIGINT UNSIGNED NOT NULL,
  message VARCHAR(500) NULL,
  desired_move_in DATE NULL,
  status ENUM('pending','accepted','rejected','cancelled') NOT NULL DEFAULT 'pending',
  responded_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_requests_room FOREIGN KEY (room_id)
    REFERENCES rooms(room_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_requests_user FOREIGN KEY (tenant_user_id)
    REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  KEY idx_requests_user (tenant_user_id, status),
  KEY idx_requests_room (room_id, status)
) ENGINE=InnoDB;

-- Tin nhan chat giua chu tro va nguoi thue trong mot yeu cau thue.
CREATE TABLE IF NOT EXISTS messages (
  message_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_id BIGINT UNSIGNED NOT NULL,
  sender_id BIGINT UNSIGNED NOT NULL,
  body VARCHAR(2000) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  read_at DATETIME NULL,
  CONSTRAINT fk_messages_request FOREIGN KEY (request_id)
    REFERENCES rental_requests(request_id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_messages_sender FOREIGN KEY (sender_id)
    REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  KEY idx_messages_request (request_id, message_id),
  KEY idx_messages_unread (request_id, sender_id, read_at)
) ENGINE=InnoDB;

-- Tong phat sinh, da thu, con lai; trang thai thu duoc suy ra.
CREATE OR REPLACE VIEW v_invoice_summary AS
SELECT i.invoice_id, i.invoice_code, i.contract_id,
       i.period_start, i.period_end, i.issue_date, i.due_date, i.status,
       COALESCE(x.total_amount, 0) AS total_amount,
       COALESCE(p.paid_amount, 0) AS paid_amount,
       COALESCE(x.total_amount, 0) - COALESCE(p.paid_amount, 0) AS balance,
       CASE
         WHEN i.status = 'cancelled' THEN 'cancelled'
         WHEN COALESCE(x.total_amount, 0) <= COALESCE(p.paid_amount, 0) THEN 'paid'
         WHEN COALESCE(p.paid_amount, 0) > 0 THEN 'partially_paid'
         ELSE 'unpaid'
       END AS payment_status,
       CASE WHEN CURRENT_DATE() < i.due_date THEN 'not_due'
            ELSE 'due' END AS collection_timing
FROM invoices i
LEFT JOIN (
  SELECT invoice_id, SUM(amount) total_amount
  FROM invoice_items GROUP BY invoice_id
) x ON x.invoice_id = i.invoice_id
LEFT JOIN (
  SELECT invoice_id, SUM(amount) paid_amount
  FROM payments GROUP BY invoice_id
) p ON p.invoice_id = i.invoice_id;

-- Tong quan phong: tinh trang hop dong, het han/sap het han va cong no.
-- Muc sap het han mac dinh 30 ngay; co the dieu chinh theo quy tac cua giao dien.
CREATE OR REPLACE VIEW v_room_overview AS
SELECT r.room_id, r.property_id, r.room_name, r.listed_rent, r.default_deposit,
       r.operational_status,
       c.contract_id, c.tenant_id, c.contract_created_date,
       c.start_date, c.end_date, c.rent_amount, c.deposit_amount,
       c.billing_cycle_months, c.status AS contract_status,
       CASE
         WHEN r.operational_status = 'maintenance' THEN 'maintenance'
         WHEN r.operational_status = 'inactive' THEN 'inactive'
         WHEN c.status = 'holding' THEN 'holding'
         WHEN c.status = 'active' AND c.end_date IS NOT NULL
              AND c.end_date < CURRENT_DATE() THEN 'expired'
         WHEN c.status = 'active' AND c.end_date IS NOT NULL
              AND c.end_date <= DATE_ADD(CURRENT_DATE(), INTERVAL 30 DAY) THEN 'expiring'
         WHEN c.status = 'active' THEN 'occupied'
         ELSE 'vacant'
       END AS display_room_status,
       COALESCE(debt.total_debt, 0) AS outstanding_debt
FROM rooms r
LEFT JOIN contracts c
  ON c.room_id = r.room_id AND c.status IN ('holding','active')
LEFT JOIN (
  SELECT contract_id, SUM(balance) total_debt
  FROM v_invoice_summary
  WHERE payment_status IN ('unpaid','partially_paid') AND status <> 'cancelled'
  GROUP BY contract_id
) debt ON debt.contract_id = c.contract_id;

-- QUY TAC CAN XU LY TRONG BACKEND/TRANSACTION (da cai dat trong server/src/controllers):
-- * Dam bao khong co 2 hop dong holding/active chong thoi gian tren cung phong.
-- * Khi lap hoa don, snapshot don gia va so luong vao invoice_items.
-- * Khi thanh toan, khoa hoa don (SELECT ... FOR UPDATE), khong cho tong thu vuot tong phat sinh.
-- * Cap nhat trang thai hop dong/phong va invoice trong transaction; giu lich su, khong xoa hoa don da phat sinh.
