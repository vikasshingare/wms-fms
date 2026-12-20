-- Additive Service360 marketplace schema. Existing WMS/FSM tables are preserved.
CREATE TABLE IF NOT EXISTS marketplace_accounts (
 user_id INT PRIMARY KEY, account_type ENUM('MERCHANT','SERVICE_MAN') NOT NULL,
 network ENUM('COMPANY','INDEPENDENT') NOT NULL DEFAULT 'INDEPENDENT',
 approval ENUM('PENDING','APPROVED','SUSPENDED') NOT NULL DEFAULT 'PENDING',
 phone VARCHAR(16) NOT NULL, business_name VARCHAR(180), service_ids JSON NOT NULL,
 pincodes JSON NOT NULL, available BOOLEAN NOT NULL DEFAULT FALSE,
 commission_bps INT NOT NULL DEFAULT 0, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS marketplace_services (
 id INT AUTO_INCREMENT PRIMARY KEY, category VARCHAR(100) NOT NULL, name VARCHAR(180) NOT NULL,
 description TEXT, price_paise INT NOT NULL, tax_bps INT NOT NULL DEFAULT 0,
 duration_minutes INT NOT NULL DEFAULT 60, pincodes JSON NOT NULL,
 active BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS marketplace_bookings (
 id CHAR(36) PRIMARY KEY, reference VARCHAR(48) UNIQUE NOT NULL, merchant_id INT NOT NULL,
 professional_id INT NULL, customer_id INT NULL, site_id INT NULL, asset_id INT NULL,
 service_id INT NOT NULL, service_name VARCHAR(180) NOT NULL,
 address VARCHAR(600) NOT NULL, city VARCHAR(100) NOT NULL, pincode CHAR(6) NOT NULL,
 scheduled_at DATETIME NOT NULL, status VARCHAR(40) NOT NULL DEFAULT 'SEARCHING',
 base_paise INT NOT NULL, tax_paise INT NOT NULL, total_paise INT NOT NULL,
 commission_bps INT NOT NULL DEFAULT 0, payment_status VARCHAR(30) NOT NULL DEFAULT 'UNPAID',
 idempotency_key VARCHAR(120) NOT NULL, payload_hash CHAR(64) NOT NULL,
 completion_notes TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY marketplace_request(merchant_id,idempotency_key),
 KEY marketplace_dispatch(status,scheduled_at), KEY marketplace_customer_history(customer_id,created_at), FOREIGN KEY(merchant_id) REFERENCES users(id),
 CONSTRAINT marketplace_booking_customer_fk FOREIGN KEY(customer_id) REFERENCES customers(id),
 CONSTRAINT marketplace_booking_site_fk FOREIGN KEY(site_id) REFERENCES sites(id),
 CONSTRAINT marketplace_booking_asset_fk FOREIGN KEY(asset_id) REFERENCES assets(id),
 FOREIGN KEY(professional_id) REFERENCES users(id), FOREIGN KEY(service_id) REFERENCES marketplace_services(id)
);
CREATE TABLE IF NOT EXISTS marketplace_offers (
 id CHAR(36) PRIMARY KEY, booking_id CHAR(36) NOT NULL, professional_id INT NOT NULL,
 status VARCHAR(20) NOT NULL DEFAULT 'PENDING', expires_at DATETIME NOT NULL,
 UNIQUE KEY marketplace_offer(booking_id,professional_id),
 FOREIGN KEY(booking_id) REFERENCES marketplace_bookings(id), FOREIGN KEY(professional_id) REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS marketplace_events (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, booking_id CHAR(36) NULL, actor_id INT NOT NULL,
 action VARCHAR(60) NOT NULL, details JSON NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(actor_id) REFERENCES users(id), FOREIGN KEY(booking_id) REFERENCES marketplace_bookings(id)
);
CREATE TABLE IF NOT EXISTS marketplace_addons (
 id CHAR(36) PRIMARY KEY, booking_id CHAR(36) NOT NULL, description VARCHAR(500) NOT NULL,
 amount_paise INT NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
 FOREIGN KEY(booking_id) REFERENCES marketplace_bookings(id)
);
CREATE TABLE IF NOT EXISTS marketplace_feedback (
 id INT AUTO_INCREMENT PRIMARY KEY, booking_id CHAR(36) NOT NULL, kind ENUM('REVIEW','COMPLAINT') NOT NULL,
 rating INT NULL, message VARCHAR(2000) NOT NULL, status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
 UNIQUE KEY marketplace_feedback_once(booking_id,kind), FOREIGN KEY(booking_id) REFERENCES marketplace_bookings(id)
);
