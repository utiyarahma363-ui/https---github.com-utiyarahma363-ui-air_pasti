-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: localhost:3306
-- Generation Time: Nov 03, 2026 at 02:41 PM
-- Server version: 8.4.3
-- PHP Version: 8.3.33

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `air_pasti`
--

CREATE DATABASE IF NOT EXISTS `air_pasti`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE `air_pasti`;

-- --------------------------------------------------------

--
-- Table structure for table `langganan`
--

CREATE TABLE IF NOT EXISTS `langganan` (
  `id_langganan` int NOT NULL AUTO_INCREMENT,
  `id_pelanggan` int NOT NULL,
  `id_paket` int NOT NULL,
  `tanggal_mulai` date NOT NULL,
  `tanggal_selesai` date DEFAULT NULL,
  `status` enum('aktif','berhenti','ditunda') COLLATE utf8mb4_unicode_ci DEFAULT 'aktif',
  `catatan` text COLLATE utf8mb4_unicode_ci,
  PRIMARY KEY (`id_langganan`),
  KEY `id_pelanggan` (`id_pelanggan`),
  KEY `id_paket` (`id_paket`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `langganan`
--

INSERT IGNORE INTO `langganan` (`id_langganan`, `id_pelanggan`, `id_paket`, `tanggal_mulai`, `tanggal_selesai`, `status`, `catatan`) VALUES
(1, 1, 1, '2026-11-01', NULL, 'aktif', NULL),
(2, 2, 1, '2026-11-01', NULL, 'aktif', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `paket_layanan`
--

CREATE TABLE IF NOT EXISTS `paket_layanan` (
  `id_paket` int NOT NULL AUTO_INCREMENT,
  `nama_paket` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `jenis` enum('galon','bor','filter') COLLATE utf8mb4_unicode_ci NOT NULL,
  `harga` decimal(12,2) NOT NULL,
  `satuan` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `keterangan` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_paket`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `paket_layanan`
--

INSERT IGNORE INTO `paket_layanan` (`id_paket`, `nama_paket`, `jenis`, `harga`, `satuan`, `keterangan`, `created_at`) VALUES
(1, 'Galon Mingguan', 'galon', 20000.00, 'per galon', NULL, '2026-11-03 13:57:22'),
(2, 'Bor Sumur + Filter', 'bor', 5000000.00, 'per paket', NULL, '2026-11-03 13:57:22'),
(3, 'Filter Tahunan', 'filter', 500000.00, 'per tahun', NULL, '2026-11-03 13:57:22'),
(4, 'Galon Mingguan', 'galon', 20000.00, 'per galon', NULL, '2026-11-03 13:59:58'),
(5, 'Bor Sumur + Filter', 'bor', 5000000.00, 'per paket', NULL, '2026-11-03 13:59:58'),
(6, 'Filter Tahunan', 'filter', 500000.00, 'per tahun', NULL, '2026-11-03 13:59:58');

-- --------------------------------------------------------

--
-- Table structure for table `pelanggan`
--

CREATE TABLE IF NOT EXISTS `pelanggan` (
  `id_pelanggan` int NOT NULL AUTO_INCREMENT,
  `nama` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `id_titik` int DEFAULT NULL,
  `alamat` text COLLATE utf8mb4_unicode_ci,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `paket_langganan` enum('harian','mingguan','bulanan') COLLATE utf8mb4_unicode_ci DEFAULT 'mingguan',
  `status_aktif` tinyint(1) DEFAULT '1',
  PRIMARY KEY (`id_pelanggan`),
  KEY `id_titik` (`id_titik`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `pelanggan`
--

INSERT IGNORE INTO `pelanggan` (`id_pelanggan`, `nama`, `id_titik`, `alamat`, `latitude`, `longitude`, `paket_langganan`, `status_aktif`) VALUES
(1, 'Hery', 4, 'Perumahan Graha Arwana, Air Ruai', -1.8700000, 106.1200000, 'mingguan', 1),
(2, 'Iwan', 4, 'Cokro, Sungailiat', -1.8680000, 106.1180000, 'mingguan', 1);

-- --------------------------------------------------------

--
-- Table structure for table `pengiriman`
--

CREATE TABLE IF NOT EXISTS `pengiriman` (
  `id_kirim` int NOT NULL AUTO_INCREMENT,
  `id_pelanggan` int DEFAULT NULL,
  `tanggal_kirim` date DEFAULT NULL,
  `jumlah_galon` int DEFAULT NULL,
  `status` enum('terkirim','tertunda','gagal') COLLATE utf8mb4_unicode_ci DEFAULT 'terkirim',
  PRIMARY KEY (`id_kirim`),
  KEY `id_pelanggan` (`id_pelanggan`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `pesaing`
--

CREATE TABLE IF NOT EXISTS `pesaing` (
  `id_pesaing` int NOT NULL AUTO_INCREMENT,
  `nama_pesaing` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `jenis` enum('depot_isi_ulang','amdk','pengeboran','filter') COLLATE utf8mb4_unicode_ci NOT NULL,
  `radius_layanan_km` decimal(5,2) DEFAULT NULL,
  `catatan` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id_pesaing`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `pesaing`
--

INSERT IGNORE INTO `pesaing` (`id_pesaing`, `nama_pesaing`, `latitude`, `longitude`, `jenis`, `radius_layanan_km`, `catatan`) VALUES
(1, 'Depot Rosihan Water', -2.1300000, 106.1100000, 'depot_isi_ulang', NULL, 'Girimaya, Pangkalpinang'),
(2, 'Depot Mata Air Surga', -2.1200000, 106.1000000, 'depot_isi_ulang', NULL, 'Perumahan Paradise B');

-- --------------------------------------------------------

--
-- Table structure for table `sumber_air`
--

CREATE TABLE IF NOT EXISTS `sumber_air` (
  `id_sumber` int NOT NULL AUTO_INCREMENT,
  `id_titik` int DEFAULT NULL,
  `nama_sumber` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `jenis` enum('sumur_bor','kolong','sungai','mata_air','PDAM') COLLATE utf8mb4_unicode_ci NOT NULL,
  `kedalaman_meter` int DEFAULT NULL,
  `kualitas_air` enum('layak','perlu_olah','tidak_layak') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `debit_liter_per_detik` decimal(8,2) DEFAULT NULL,
  PRIMARY KEY (`id_sumber`),
  KEY `id_titik` (`id_titik`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `sumber_air`
--

INSERT IGNORE INTO `sumber_air` (`id_sumber`, `id_titik`, `nama_sumber`, `latitude`, `longitude`, `jenis`, `kedalaman_meter`, `kualitas_air`, `debit_liter_per_detik`) VALUES
(3, 1, 'Sumur Bor TNI Penutuk', -2.5500000, 106.1500000, 'sumur_bor', 30, 'layak', NULL),
(4, 3, 'Kolong Bekas Tambang Kemuja', -2.0215000, 106.0090000, 'kolong', NULL, 'perlu_olah', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `titik_prioritas`
--

CREATE TABLE IF NOT EXISTS `titik_prioritas` (
  `id_titik` int NOT NULL AUTO_INCREMENT,
  `nama_lokasi` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `kecamatan` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `kabupaten` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `latitude` decimal(10,7) NOT NULL,
  `longitude` decimal(10,7) NOT NULL,
  `tingkat_krisis` enum('ringan','sedang','berat') COLLATE utf8mb4_unicode_ci NOT NULL,
  `jumlah_rumah_terdampak` int DEFAULT NULL,
  `skor_kelayakan` decimal(5,2) DEFAULT NULL,
  `status_verifikasi` enum('belum','sudah') COLLATE utf8mb4_unicode_ci DEFAULT 'belum',
  `keterangan` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_titik`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `titik_prioritas`
--

INSERT IGNORE INTO `titik_prioritas` (`id_titik`, `nama_lokasi`, `kecamatan`, `kabupaten`, `latitude`, `longitude`, `tingkat_krisis`, `jumlah_rumah_terdampak`, `skor_kelayakan`, `status_verifikasi`, `keterangan`, `created_at`) VALUES
(1, 'Desa Terak', 'Simpang Katis', 'Bangka Tengah', -2.1745800, 106.0779700, 'berat', 150, NULL, 'belum', 'Warga ambil air dari sumur tua di hutan >5 bulan', '2026-11-03 13:49:03'),
(2, 'Desa Nibung', 'Puding Besar', 'Bangka', -2.0676000, 105.8439000, 'berat', NULL, NULL, 'belum', 'Sumur & kolong pemandian kering', '2026-11-03 13:49:03'),
(3, 'Desa Kemuja', 'Mendo Barat', 'Bangka', -2.0212760, 106.0086282, 'sedang', NULL, NULL, 'belum', 'Sumur kering, mandi di kolong tambang', '2026-11-03 13:49:03'),
(4, 'Sungailiat', 'Sungailiat', 'Bangka', -1.8667000, 106.1167000, 'berat', 10000, NULL, 'belum', 'Pemutusan total 10.000 pelanggan PDAM', '2026-11-03 13:49:03');

-- Keep legacy foreign keys when importing into an older installation without
-- attempting to add duplicate constraints on repeat imports.
DELIMITER $$
DROP PROCEDURE IF EXISTS `air_pasti_ensure_legacy_fk`$$
CREATE PROCEDURE `air_pasti_ensure_legacy_fk`(
  IN p_table VARCHAR(64),
  IN p_column VARCHAR(64),
  IN p_ref_table VARCHAR(64),
  IN p_ref_column VARCHAR(64)
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
    WHERE CONSTRAINT_SCHEMA = DATABASE()
      AND TABLE_NAME = p_table
      AND COLUMN_NAME = p_column
      AND REFERENCED_TABLE_NAME = p_ref_table
      AND REFERENCED_COLUMN_NAME = p_ref_column
  ) THEN
    SET @air_pasti_fk_sql = CONCAT(
      'ALTER TABLE `', p_table, '` ADD CONSTRAINT `fk_air_pasti_', p_table, '_', p_column,
      '` FOREIGN KEY (`', p_column, '`) REFERENCES `', p_ref_table, '` (`', p_ref_column, '`)'
    );
    PREPARE air_pasti_fk_statement FROM @air_pasti_fk_sql;
    EXECUTE air_pasti_fk_statement;
    DEALLOCATE PREPARE air_pasti_fk_statement;
  END IF;
END$$
DELIMITER ;

CALL `air_pasti_ensure_legacy_fk`('langganan', 'id_pelanggan', 'pelanggan', 'id_pelanggan');
CALL `air_pasti_ensure_legacy_fk`('langganan', 'id_paket', 'paket_layanan', 'id_paket');
CALL `air_pasti_ensure_legacy_fk`('pelanggan', 'id_titik', 'titik_prioritas', 'id_titik');
CALL `air_pasti_ensure_legacy_fk`('pengiriman', 'id_pelanggan', 'pelanggan', 'id_pelanggan');
CALL `air_pasti_ensure_legacy_fk`('sumber_air', 'id_titik', 'titik_prioritas', 'id_titik');
DROP PROCEDURE `air_pasti_ensure_legacy_fk`;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;

-- Marketplace extensions. Existing geospatial and subscriber tables above are
-- retained so this file can initialize both the legacy and current application.
CREATE TABLE IF NOT EXISTS `users` (
  `id_user` INT NOT NULL AUTO_INCREMENT,
  `full_name` VARCHAR(150) NOT NULL,
  `phone_number` VARCHAR(30) NOT NULL,
  `email` VARCHAR(190) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('pembeli', 'penjual', 'kurir', 'admin') NOT NULL DEFAULT 'pembeli',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_user`),
  UNIQUE KEY `uq_users_phone` (`phone_number`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role_active` (`role`, `is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `depot_penjual` (
  `id_depot` INT NOT NULL AUTO_INCREMENT,
  `id_user` INT NOT NULL,
  `nama_depot` VARCHAR(150) NOT NULL,
  `jenis_depot` ENUM('depot_isi_ulang', 'amdk', 'pengeboran', 'filter') NOT NULL DEFAULT 'depot_isi_ulang',
  `alamat` TEXT NOT NULL,
  `kecamatan` VARCHAR(100) NOT NULL,
  `latitude` DECIMAL(10,7) NOT NULL,
  `longitude` DECIMAL(10,7) NOT NULL,
  `radius_maksimal_km` DECIMAL(5,2) NOT NULL DEFAULT 10.00,
  `izin_dinkes` VARCHAR(100) DEFAULT NULL,
  `sertifikat_halal` VARCHAR(100) DEFAULT NULL,
  `status_verifikasi` ENUM('pending', 'verified', 'rejected') NOT NULL DEFAULT 'pending',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_depot`),
  UNIQUE KEY `uq_depot_user` (`id_user`),
  KEY `idx_depot_geo_status` (`status_verifikasi`, `latitude`, `longitude`),
  CONSTRAINT `fk_depot_user` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `uji_kualitas` (
  `id_uji` INT NOT NULL AUTO_INCREMENT,
  `id_depot` INT NOT NULL,
  `tanggal_uji` DATE NOT NULL,
  `ph` DECIMAL(4,2) NOT NULL,
  `tds` INT NOT NULL,
  `hasil` ENUM('layak', 'perlu_olah', 'tidak_layak') NOT NULL,
  `laboratorium` VARCHAR(150) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_uji`),
  KEY `idx_quality_depot_date` (`id_depot`, `tanggal_uji`),
  CONSTRAINT `fk_quality_depot` FOREIGN KEY (`id_depot`) REFERENCES `depot_penjual` (`id_depot`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A package is a seller-owned catalogue item. This preserves existing
-- paket_layanan IDs and lets old subscription records remain valid.
CREATE TABLE IF NOT EXISTS `seller_products` (
  `id_product` INT NOT NULL AUTO_INCREMENT,
  `id_depot` INT NOT NULL,
  `id_paket` INT NOT NULL,
  `category` VARCHAR(80) NOT NULL DEFAULT 'air-minum',
  `image_url` VARCHAR(500) DEFAULT NULL,
  `weight_gram` INT NOT NULL DEFAULT 19000,
  `stock` INT NOT NULL DEFAULT 0,
  `promo_price` DECIMAL(12,2) DEFAULT NULL,
  `payment_methods` VARCHAR(120) NOT NULL DEFAULT 'transfer_bank,qris,e_wallet,cod',
  `delivery_mode` ENUM('kurir_depot', 'ambil_di_depot', 'keduanya') NOT NULL DEFAULT 'keduanya',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_product`),
  UNIQUE KEY `uq_seller_package` (`id_depot`, `id_paket`),
  KEY `idx_product_active_category` (`is_active`, `category`),
  CONSTRAINT `fk_product_depot` FOREIGN KEY (`id_depot`) REFERENCES `depot_penjual` (`id_depot`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_product_package` FOREIGN KEY (`id_paket`) REFERENCES `paket_layanan` (`id_paket`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `customer_addresses` (
  `id_address` INT NOT NULL AUTO_INCREMENT,
  `id_user` INT NOT NULL,
  `label` VARCHAR(60) NOT NULL DEFAULT 'Rumah',
  `recipient_name` VARCHAR(150) NOT NULL,
  `phone_number` VARCHAR(30) NOT NULL,
  `address` TEXT NOT NULL,
  `kecamatan` VARCHAR(100) NOT NULL,
  `latitude` DECIMAL(10,7) NOT NULL,
  `longitude` DECIMAL(10,7) NOT NULL,
  `is_default` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id_address`),
  KEY `idx_address_user` (`id_user`),
  CONSTRAINT `fk_address_user` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `pos_customers` (
  `id_customer` INT NOT NULL AUTO_INCREMENT,
  `created_by` INT NOT NULL,
  `full_name` VARCHAR(150) NOT NULL,
  `phone_number` VARCHAR(30) NOT NULL,
  `address` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_customer`),
  UNIQUE KEY `uq_pos_customer_phone` (`created_by`, `phone_number`),
  CONSTRAINT `fk_pos_customer_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id_user`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `transaksi` (
  `id_transaksi` INT NOT NULL AUTO_INCREMENT,
  `kode_transaksi` VARCHAR(50) NOT NULL,
  `id_user` INT NOT NULL,
  `id_depot` INT NOT NULL,
  `id_paket` INT NOT NULL,
  `jumlah_galon` INT NOT NULL DEFAULT 1,
  `id_pos_customer` INT DEFAULT NULL,
  `tipe_galon` ENUM('tukar_galon', 'beli_galon_baru') NOT NULL DEFAULT 'tukar_galon',
  `biaya_galon_baru` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `slot_waktu` VARCHAR(50) DEFAULT 'Pagi (08:00 - 11:00)',
  `sales_channel` ENUM('online', 'pos') NOT NULL DEFAULT 'online',
  `metode_bayar` ENUM('transfer_bank', 'qris', 'e_wallet', 'cod', 'tunai') NOT NULL DEFAULT 'transfer_bank',
  `subtotal` DECIMAL(12,2) NOT NULL,
  `ongkir` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `diskon` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total_bayar` DECIMAL(12,2) NOT NULL,
  `bukti_transfer` VARCHAR(500) DEFAULT NULL,
  `status_bayar` ENUM('menunggu_bukti', 'menunggu_verifikasi', 'lunas', 'ditolak') NOT NULL DEFAULT 'menunggu_bukti',
  `status_pengiriman` ENUM('menunggu', 'diproses', 'diantar', 'selesai', 'dibatalkan') NOT NULL DEFAULT 'menunggu',
  `id_kurir` INT DEFAULT NULL,
  `batch_qr_code` VARCHAR(100) DEFAULT NULL,
  `rating_rasa` INT DEFAULT NULL,
  `ulasan_rasa` TEXT DEFAULT NULL,
  `alamat_antar` TEXT NOT NULL,
  `latitude_antar` DECIMAL(10,7) NOT NULL,
  `longitude_antar` DECIMAL(10,7) NOT NULL,
  `catatan` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_transaksi`),
  UNIQUE KEY `uq_transaction_code` (`kode_transaksi`),
  KEY `idx_order_user_date` (`id_user`, `created_at`),
  KEY `idx_order_depot_status` (`id_depot`, `status_pengiriman`),
  KEY `idx_order_payment_date` (`status_bayar`, `created_at`),
  KEY `idx_order_pos_customer` (`id_pos_customer`),
  CONSTRAINT `fk_transaction_user` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`),
  CONSTRAINT `fk_transaction_depot` FOREIGN KEY (`id_depot`) REFERENCES `depot_penjual` (`id_depot`),
  CONSTRAINT `fk_transaction_package` FOREIGN KEY (`id_paket`) REFERENCES `paket_layanan` (`id_paket`),
  CONSTRAINT `fk_transaction_pos_customer` FOREIGN KEY (`id_pos_customer`) REFERENCES `pos_customers` (`id_customer`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `wishlists` (
  `id_user` INT NOT NULL,
  `id_product` INT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_user`, `id_product`),
  CONSTRAINT `fk_wishlist_user` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`) ON DELETE CASCADE,
  CONSTRAINT `fk_wishlist_product` FOREIGN KEY (`id_product`) REFERENCES `seller_products` (`id_product`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `chat_messages` (
  `id_message` BIGINT NOT NULL AUTO_INCREMENT,
  `id_buyer` INT NOT NULL,
  `id_seller` INT NOT NULL,
  `id_product` INT DEFAULT NULL,
  `sender_id` INT NOT NULL,
  `message` TEXT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_message`),
  KEY `idx_chat_thread` (`id_buyer`, `id_seller`, `created_at`),
  CONSTRAINT `fk_chat_buyer` FOREIGN KEY (`id_buyer`) REFERENCES `users` (`id_user`) ON DELETE CASCADE,
  CONSTRAINT `fk_chat_seller` FOREIGN KEY (`id_seller`) REFERENCES `users` (`id_user`) ON DELETE CASCADE,
  CONSTRAINT `fk_chat_sender` FOREIGN KEY (`sender_id`) REFERENCES `users` (`id_user`) ON DELETE CASCADE,
  CONSTRAINT `fk_chat_product` FOREIGN KEY (`id_product`) REFERENCES `seller_products` (`id_product`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `vouchers` (
  `id_voucher` INT NOT NULL AUTO_INCREMENT,
  `id_depot` INT DEFAULT NULL,
  `code` VARCHAR(40) NOT NULL,
  `discount_type` ENUM('fixed', 'percent') NOT NULL,
  `discount_value` DECIMAL(12,2) NOT NULL,
  `minimum_order` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `starts_at` DATETIME NOT NULL,
  `ends_at` DATETIME NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id_voucher`),
  UNIQUE KEY `uq_voucher_code` (`code`),
  CONSTRAINT `fk_voucher_depot` FOREIGN KEY (`id_depot`) REFERENCES `depot_penjual` (`id_depot`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `product_reviews` (
  `id_review` INT NOT NULL AUTO_INCREMENT,
  `id_transaksi` INT NOT NULL,
  `id_user` INT NOT NULL,
  `id_depot` INT NOT NULL,
  `rating` TINYINT NOT NULL,
  `review` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_review`),
  UNIQUE KEY `uq_review_transaction` (`id_transaksi`),
  KEY `idx_review_depot` (`id_depot`, `created_at`),
  CONSTRAINT `fk_review_order` FOREIGN KEY (`id_transaksi`) REFERENCES `transaksi` (`id_transaksi`) ON DELETE CASCADE,
  CONSTRAINT `fk_review_user` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`) ON DELETE CASCADE,
  CONSTRAINT `fk_review_depot` FOREIGN KEY (`id_depot`) REFERENCES `depot_penjual` (`id_depot`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `order_returns` (
  `id_return` INT NOT NULL AUTO_INCREMENT,
  `id_transaksi` INT NOT NULL,
  `id_user` INT NOT NULL,
  `reason` VARCHAR(100) NOT NULL,
  `description` TEXT NOT NULL,
  `evidence_url` VARCHAR(500) DEFAULT NULL,
  `status` ENUM('diajukan', 'ditinjau', 'disetujui', 'ditolak', 'selesai') NOT NULL DEFAULT 'diajukan',
  `admin_note` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_return`),
  KEY `idx_return_status_date` (`status`, `created_at`),
  CONSTRAINT `fk_return_order` FOREIGN KEY (`id_transaksi`) REFERENCES `transaksi` (`id_transaksi`) ON DELETE CASCADE,
  CONSTRAINT `fk_return_user` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `shipping_services` (
  `id_shipping` INT NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `base_fee` DECIMAL(12,2) NOT NULL DEFAULT 5000,
  `included_km` DECIMAL(5,2) NOT NULL DEFAULT 2,
  `extra_fee_per_km` DECIMAL(12,2) NOT NULL DEFAULT 2000,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id_shipping`),
  UNIQUE KEY `uq_shipping_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `shipping_services` (`name`)
VALUES ('Kurir Depot')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

CREATE TABLE IF NOT EXISTS `voucher_redemptions` (
  `id_voucher` INT NOT NULL,
  `id_transaksi` INT NOT NULL,
  `id_user` INT NOT NULL,
  `discount_amount` DECIMAL(12,2) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_voucher`, `id_transaksi`),
  CONSTRAINT `fk_redemption_voucher` FOREIGN KEY (`id_voucher`) REFERENCES `vouchers` (`id_voucher`),
  CONSTRAINT `fk_redemption_order` FOREIGN KEY (`id_transaksi`) REFERENCES `transaksi` (`id_transaksi`) ON DELETE CASCADE,
  CONSTRAINT `fk_redemption_user` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `merchant_bank_accounts` (
  `id_account` INT NOT NULL AUTO_INCREMENT,
  `id_user` INT NOT NULL,
  `bank_name` VARCHAR(80) NOT NULL,
  `account_number` VARCHAR(80) NOT NULL,
  `account_holder` VARCHAR(150) NOT NULL,
  `is_default` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id_account`),
  KEY `idx_bank_account_user` (`id_user`),
  CONSTRAINT `fk_bank_account_user` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `seller_payouts` (
  `id_payout` INT NOT NULL AUTO_INCREMENT,
  `id_user` INT NOT NULL,
  `amount` DECIMAL(12,2) NOT NULL,
  `status` ENUM('diajukan', 'diproses', 'dibayar', 'ditolak') NOT NULL DEFAULT 'diajukan',
  `reference_number` VARCHAR(120) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_payout`),
  KEY `idx_payout_user_status` (`id_user`, `status`),
  CONSTRAINT `fk_payout_user` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `laporan_krisis_warga` (
  `id_laporan` INT NOT NULL AUTO_INCREMENT,
  `id_user` INT DEFAULT NULL,
  `nama_pelapor` VARCHAR(100) NOT NULL,
  `no_telepon` VARCHAR(30) DEFAULT NULL,
  `lokasi_nama` VARCHAR(150) NOT NULL,
  `kecamatan` VARCHAR(100) NOT NULL,
  `latitude` DECIMAL(10,7) NOT NULL,
  `longitude` DECIMAL(10,7) NOT NULL,
  `kondisi_air` ENUM('kering_total', 'surut_parah', 'kotor_berbau') NOT NULL,
  `deskripsi` TEXT DEFAULT NULL,
  `status_verifikasi` ENUM('menunggu', 'terverifikasi', 'ditolak') NOT NULL DEFAULT 'menunggu',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_laporan`),
  KEY `idx_report_status_date` (`status_verifikasi`, `created_at`),
  CONSTRAINT `fk_report_user` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `survei_bor` (
  `id_survei` INT NOT NULL AUTO_INCREMENT,
  `id_user` INT DEFAULT NULL,
  `nama_pemohon` VARCHAR(100) NOT NULL,
  `no_hp` VARCHAR(30) NOT NULL,
  `jenis_layanan` ENUM('bor_rumah', 'bor_komersial', 'filter_kolong') NOT NULL,
  `alamat_lengkap` TEXT NOT NULL,
  `catatan` TEXT DEFAULT NULL,
  `status` ENUM('menunggu_jadwal', 'disurvei', 'selesai') NOT NULL DEFAULT 'menunggu_jadwal',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_survei`),
  KEY `idx_survey_status_date` (`status`, `created_at`),
  CONSTRAINT `fk_survey_user` FOREIGN KEY (`id_user`) REFERENCES `users` (`id_user`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add fields required by the current API when this script is imported over
-- an older version of the database.
DELIMITER $$
DROP PROCEDURE IF EXISTS `air_pasti_ensure_column`$$
CREATE PROCEDURE `air_pasti_ensure_column`(
  IN p_table VARCHAR(64),
  IN p_column VARCHAR(64),
  IN p_definition VARCHAR(255)
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = p_table
      AND COLUMN_NAME = p_column
  ) THEN
    SET @air_pasti_column_sql = CONCAT(
      'ALTER TABLE `', p_table, '` ADD COLUMN `', p_column, '` ', p_definition
    );
    PREPARE air_pasti_column_statement FROM @air_pasti_column_sql;
    EXECUTE air_pasti_column_statement;
    DEALLOCATE PREPARE air_pasti_column_statement;
  END IF;
END$$
DELIMITER ;

CALL `air_pasti_ensure_column`('users', 'is_active', 'TINYINT(1) NOT NULL DEFAULT 1');
CALL `air_pasti_ensure_column`('transaksi', 'sales_channel', "ENUM('online','pos') NOT NULL DEFAULT 'online'");
CALL `air_pasti_ensure_column`('transaksi', 'diskon', 'DECIMAL(12,2) NOT NULL DEFAULT 0.00');
CALL `air_pasti_ensure_column`('transaksi', 'id_pos_customer', 'INT DEFAULT NULL');
CALL `air_pasti_ensure_column`('seller_products', 'payment_methods', "VARCHAR(120) NOT NULL DEFAULT 'transfer_bank,qris,e_wallet,cod'");
CALL `air_pasti_ensure_column`('seller_products', 'delivery_mode', "ENUM('kurir_depot','ambil_di_depot','keduanya') NOT NULL DEFAULT 'keduanya'");
CALL `air_pasti_ensure_column`('depot_penjual', 'jenis_depot', "ENUM('depot_isi_ulang','amdk','pengeboran','filter') NOT NULL DEFAULT 'depot_isi_ulang'");
DROP PROCEDURE `air_pasti_ensure_column`;

ALTER TABLE `transaksi`
  MODIFY `metode_bayar` ENUM('transfer_bank', 'qris', 'e_wallet', 'cod', 'tunai') NOT NULL DEFAULT 'transfer_bank',
  MODIFY `status_pengiriman` ENUM('menunggu', 'diproses', 'diantar', 'selesai', 'dibatalkan') NOT NULL DEFAULT 'menunggu';

DELIMITER $$
DROP PROCEDURE IF EXISTS `air_pasti_ensure_pos_customer_fk`$$
CREATE PROCEDURE `air_pasti_ensure_pos_customer_fk`()
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
    WHERE CONSTRAINT_SCHEMA = DATABASE()
      AND TABLE_NAME = 'transaksi'
      AND COLUMN_NAME = 'id_pos_customer'
      AND REFERENCED_TABLE_NAME = 'pos_customers'
      AND REFERENCED_COLUMN_NAME = 'id_customer'
  ) THEN
    ALTER TABLE `transaksi`
      ADD CONSTRAINT `fk_transaction_pos_customer`
      FOREIGN KEY (`id_pos_customer`) REFERENCES `pos_customers` (`id_customer`) ON DELETE SET NULL;
  END IF;
END$$
DELIMITER ;
CALL `air_pasti_ensure_pos_customer_fk`();
DROP PROCEDURE `air_pasti_ensure_pos_customer_fk`;
