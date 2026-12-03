-- Chay MOT LAN tren database stayhub da co san (khong chay lai lan 2).
-- Cai moi hoan toan thi chi can chay schema.sql, khong can file nay.
USE stayhub;
SET NAMES utf8mb4 COLLATE utf8mb4_0900_ai_ci;

ALTER TABLE users
  ADD COLUMN role ENUM('landlord','tenant') NOT NULL DEFAULT 'landlord' AFTER phone;

ALTER TABLE properties
  ADD COLUMN district VARCHAR(50) NULL AFTER description,
  ADD COLUMN ward VARCHAR(80) NULL AFTER district,
  ADD KEY idx_properties_area (district, ward);

ALTER TABLE rooms
  ADD COLUMN is_listed TINYINT(1) NOT NULL DEFAULT 0 AFTER operational_status,
  ADD KEY idx_rooms_listed (is_listed);

ALTER TABLE tenants
  ADD COLUMN user_id BIGINT UNSIGNED NULL AFTER owner_id,
  ADD CONSTRAINT fk_tenants_user FOREIGN KEY (user_id)
    REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL,
  ADD CONSTRAINT uq_tenant_owner_user UNIQUE (owner_id, user_id);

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
