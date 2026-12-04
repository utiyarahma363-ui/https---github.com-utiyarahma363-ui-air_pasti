-- AIR PASTI courier and recruitment migration
-- Additive migration: backup database before execution.

ALTER TABLE users
  MODIFY role ENUM('pembeli','penjual','kurir','admin') NOT NULL DEFAULT 'pembeli';

CREATE TABLE IF NOT EXISTS courier_profiles (
  id_courier_profile BIGINT NOT NULL AUTO_INCREMENT,
  id_user INT NOT NULL,
  address TEXT NOT NULL,
  provinsi VARCHAR(100) NULL,
  kabupaten_kota VARCHAR(100) NULL,
  kecamatan VARCHAR(100) NULL,
  kelurahan VARCHAR(100) NULL,
  latitude DECIMAL(10,7) NULL,
  longitude DECIMAL(10,7) NULL,
  vehicle_type ENUM('motor','mobil','angkut') NOT NULL,
  vehicle_brand VARCHAR(100) NULL,
  vehicle_plate VARCHAR(30) NULL,
  vehicle_capacity VARCHAR(100) NULL,
  work_type ENUM('sampingan','paruh_waktu','fleksibel','jadwal') NOT NULL DEFAULT 'fleksibel',
  available_schedules JSON NULL,
  delivery_radius_km DECIMAL(5,2) NOT NULL DEFAULT 10.00,
  photo_url VARCHAR(500) NULL,
  vehicle_photo_url VARCHAR(500) NULL,
  identity_document_url VARCHAR(500) NULL,
  supporting_document_url VARCHAR(500) NULL,
  status_verifikasi ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  availability_status ENUM('tersedia','tidak_tersedia') NOT NULL DEFAULT 'tidak_tersedia',
  rejection_reason TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_courier_profile),
  UNIQUE KEY uq_courier_user (id_user),
  KEY idx_courier_verification_availability (status_verifikasi,availability_status),
  CONSTRAINT fk_courier_profile_user FOREIGN KEY (id_user) REFERENCES users(id_user) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS courier_jobs (
  id_job BIGINT NOT NULL AUTO_INCREMENT,
  id_depot INT NOT NULL,
  title VARCHAR(150) NOT NULL,
  description TEXT NULL,
  vehicle_type ENUM('motor','mobil','angkut','semua') NOT NULL DEFAULT 'semua',
  work_type ENUM('sampingan','paruh_waktu','fleksibel','jadwal') NOT NULL DEFAULT 'fleksibel',
  schedules JSON NULL,
  delivery_area VARCHAR(255) NOT NULL,
  payment_type ENUM('per_pengantaran','harian','mingguan','kesepakatan') NOT NULL,
  payment_details VARCHAR(255) NULL,
  required_couriers INT NOT NULL DEFAULT 1,
  requirements TEXT NULL,
  status ENUM('open','closed','cancelled') NOT NULL DEFAULT 'open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_job),
  KEY idx_job_depot_status (id_depot,status),
  CONSTRAINT fk_job_depot FOREIGN KEY (id_depot) REFERENCES depot_penjual(id_depot) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS courier_applications (
  id_application BIGINT NOT NULL AUTO_INCREMENT,
  id_job BIGINT NOT NULL,
  id_courier_profile BIGINT NOT NULL,
  status ENUM('pending','reviewed','accepted','rejected','withdrawn') NOT NULL DEFAULT 'pending',
  application_note TEXT NULL,
  reviewed_by INT NULL,
  review_note TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_application),
  UNIQUE KEY uq_application_job_courier (id_job,id_courier_profile),
  KEY idx_application_status (status),
  CONSTRAINT fk_application_job FOREIGN KEY (id_job) REFERENCES courier_jobs(id_job) ON DELETE CASCADE,
  CONSTRAINT fk_application_courier FOREIGN KEY (id_courier_profile) REFERENCES courier_profiles(id_courier_profile) ON DELETE CASCADE,
  CONSTRAINT fk_application_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id_user) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS depot_couriers (
  id_depot_courier BIGINT NOT NULL AUTO_INCREMENT,
  id_depot INT NOT NULL,
  id_courier_profile BIGINT NOT NULL,
  status ENUM('active','inactive','suspended') NOT NULL DEFAULT 'active',
  joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_depot_courier),
  UNIQUE KEY uq_depot_courier (id_depot,id_courier_profile),
  CONSTRAINT fk_depot_courier_depot FOREIGN KEY (id_depot) REFERENCES depot_penjual(id_depot) ON DELETE CASCADE,
  CONSTRAINT fk_depot_courier_profile FOREIGN KEY (id_courier_profile) REFERENCES courier_profiles(id_courier_profile) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS courier_assignments (
  id_assignment BIGINT NOT NULL AUTO_INCREMENT,
  id_transaksi INT NOT NULL,
  id_depot INT NOT NULL,
  id_courier_profile BIGINT NOT NULL,
  status ENUM('waiting_courier','offered','accepted','picked_up','on_delivery','delivered','failed','cancelled') NOT NULL DEFAULT 'waiting_courier',
  offered_at TIMESTAMP NULL,
  accepted_at TIMESTAMP NULL,
  picked_up_at TIMESTAMP NULL,
  delivered_at TIMESTAMP NULL,
  failure_reason TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_assignment),
  UNIQUE KEY uq_assignment_order (id_transaksi),
  KEY idx_assignment_courier_status (id_courier_profile,status),
  CONSTRAINT fk_assignment_order FOREIGN KEY (id_transaksi) REFERENCES transaksi(id_transaksi) ON DELETE CASCADE,
  CONSTRAINT fk_assignment_depot FOREIGN KEY (id_depot) REFERENCES depot_penjual(id_depot) ON DELETE CASCADE,
  CONSTRAINT fk_assignment_courier FOREIGN KEY (id_courier_profile) REFERENCES courier_profiles(id_courier_profile) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS courier_delivery_history (
  id_history BIGINT NOT NULL AUTO_INCREMENT,
  id_assignment BIGINT NOT NULL,
  status ENUM('waiting_courier','offered','accepted','picked_up','on_delivery','delivered','failed','cancelled') NOT NULL,
  note TEXT NULL,
  actor_id INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_history),
  KEY idx_history_assignment (id_assignment,created_at),
  CONSTRAINT fk_history_assignment FOREIGN KEY (id_assignment) REFERENCES courier_assignments(id_assignment) ON DELETE CASCADE,
  CONSTRAINT fk_history_actor FOREIGN KEY (actor_id) REFERENCES users(id_user) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS courier_earnings (
  id_earning BIGINT NOT NULL AUTO_INCREMENT,
  id_courier_profile BIGINT NOT NULL,
  id_assignment BIGINT NULL,
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  status ENUM('pending','approved','paid','cancelled') NOT NULL DEFAULT 'pending',
  description VARCHAR(255) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_earning),
  KEY idx_earning_courier_status (id_courier_profile,status),
  CONSTRAINT fk_earning_courier FOREIGN KEY (id_courier_profile) REFERENCES courier_profiles(id_courier_profile) ON DELETE CASCADE,
  CONSTRAINT fk_earning_assignment FOREIGN KEY (id_assignment) REFERENCES courier_assignments(id_assignment) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
