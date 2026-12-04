CREATE TABLE IF NOT EXISTS `admin_activity_logs` (
  `id_activity` BIGINT NOT NULL AUTO_INCREMENT,
  `admin_user_id` INT DEFAULT NULL,
  `admin_name` VARCHAR(150) NOT NULL,
  `method` VARCHAR(10) NOT NULL,
  `resource` VARCHAR(255) NOT NULL,
  `status_code` SMALLINT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_activity`),
  KEY `idx_admin_activity_created` (`created_at`),
  KEY `idx_admin_activity_user` (`admin_user_id`),
  CONSTRAINT `fk_admin_activity_user` FOREIGN KEY (`admin_user_id`) REFERENCES `users` (`id_user`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
