-- ========================================================
-- AIR PASTI - DESAIN SISTEM & TEMA GAYA VISUAL (STYLE.SQL)
-- Konfigurasi Style Antarmuka Ramah Semua Usia (All-Ages Friendly)
-- Wilayah Implementasi: Kepulauan Bangka Belitung
-- ========================================================

USE `air_pasti`;

-- 1. TABEL KONFIGURASI TEMA & WARNA SOFT (COLOR PALETTE TOKENS)
CREATE TABLE IF NOT EXISTS `theme_styles` (
  `id_style` INT NOT NULL AUTO_INCREMENT,
  `category` ENUM('color', 'font', 'icon', 'component', 'image') NOT NULL,
  `token_key` VARCHAR(100) NOT NULL UNIQUE,
  `name` VARCHAR(150) NOT NULL,
  `hex_value` VARCHAR(30) DEFAULT NULL,
  `rgb_value` VARCHAR(50) DEFAULT NULL,
  `tailwind_class` VARCHAR(100) DEFAULT NULL,
  `role_description` TEXT NOT NULL,
  `accessibility_note` VARCHAR(255) DEFAULT NULL,
  `is_active` TINYINT(1) DEFAULT 1,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_style`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. TABEL ASET GAMBAR & ILUSTRASI BERSIH & LEMBUT
CREATE TABLE IF NOT EXISTS `theme_assets` (
  `id_asset` INT NOT NULL AUTO_INCREMENT,
  `asset_type` ENUM('hero_banner', 'badge', 'card_thumb', 'avatar', 'watermark') NOT NULL,
  `title` VARCHAR(150) NOT NULL,
  `file_url` VARCHAR(255) NOT NULL,
  `alt_text` VARCHAR(255) NOT NULL,
  `aspect_ratio` VARCHAR(20) DEFAULT '16:9',
  `recommended_size` VARCHAR(50) DEFAULT 'WebP < 150KB',
  `caption` TEXT DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id_asset`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. TABEL TIPOGRAFI & SKALA FONT TULISAN
CREATE TABLE IF NOT EXISTS `theme_typography` (
  `id_typo` INT NOT NULL AUTO_INCREMENT,
  `element` VARCHAR(50) NOT NULL,
  `font_family` VARCHAR(100) NOT NULL,
  `font_weight` VARCHAR(50) NOT NULL,
  `font_size_mobile` VARCHAR(30) NOT NULL,
  `font_size_desktop` VARCHAR(30) NOT NULL,
  `line_height` VARCHAR(30) NOT NULL,
  `letter_spacing` VARCHAR(30) DEFAULT 'normal',
  `purpose` TEXT NOT NULL,
  PRIMARY KEY (`id_typo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. TABEL IKONOGRAFI RAMAH SEMUA USIA
CREATE TABLE IF NOT EXISTS `theme_icons` (
  `id_icon` INT NOT NULL AUTO_INCREMENT,
  `icon_name` VARCHAR(100) NOT NULL,
  `library` VARCHAR(50) DEFAULT 'Lucide Icons',
  `stroke_width` DECIMAL(3,1) DEFAULT 1.8,
  `category` VARCHAR(50) NOT NULL,
  `default_color` VARCHAR(30) NOT NULL,
  `context_usage` TEXT NOT NULL,
  PRIMARY KEY (`id_icon`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ========================================================
-- SEED DATA: PALET WARNA SOFT & EYE-FRIENDLY
-- Memberikan rasa sejuk, higienis, bersih, ramah lansia & anak
-- ========================================================

INSERT INTO `theme_styles` (`category`, `token_key`, `name`, `hex_value`, `rgb_value`, `tailwind_class`, `role_description`, `accessibility_note`) VALUES
-- Warna Primer: Nuansa Samudra Sejuk & Percaya Diri
('color', 'color-primary-base', 'Ocean Breeze Soft', '#0284c7', 'rgb(2, 132, 199)', 'bg-sky-600', 'Warna brand utama AIR PASTI. Mewakili kemurnian air pegunungan dan kepastian pasokan.', 'Kontras rasio 4.6:1 terhadap putih (WCAG AA)'),
('color', 'color-primary-light', 'Sky Morning Pastel', '#e0f2fe', 'rgb(224, 242, 254)', 'bg-sky-100', 'Warna latar belakang highlight, badge, dan hover tombol. Memberikan kesan lapang.', 'Sangat lembut untuk mata lansia'),
('color', 'color-primary-deep', 'Abyssal Trust', '#075985', 'rgb(7, 89, 133)', 'text-sky-900', 'Warna judul utama (Heading) agar tajam dan mudah dibaca tanpa silau.', 'Kontras rasio 8.5:1 (WCAG AAA)'),

-- Warna Sekunder: Nuansa Mint Kesehatan & Kehalalan
('color', 'color-secondary-mint', 'Fresh Mint Hygiene', '#10b981', 'rgb(16, 185, 129)', 'bg-emerald-500', 'Menandakan status depot terverifikasi, sertifikat halal MUI, dan lolos uji pH/TDS Dinkes.', 'Kontras positif & ramah'),
('color', 'color-secondary-soft', 'Dewdrop Mint', '#ecfdf5', 'rgb(236, 253, 245)', 'bg-emerald-50', 'Latar belakang kartu depot resmi dan konfirmasi pembayaran sukses.', 'Lembut dan menenangkan'),

-- Warna Aksen: Pasir Hangat Pulau Bangka
('color', 'color-accent-sand', 'Bangka Golden Sand', '#f59e0b', 'rgb(245, 158, 11)', 'bg-amber-500', 'Warna bintang rating, paket langganan hemat, dan tombol promo.', 'Menghadirkan kehangatan lokal'),
('color', 'color-accent-soft', 'Warm Sand Glow', '#fef3c7', 'rgb(254, 243, 199)', 'bg-amber-100', 'Latar belakang pengumuman jadwal pengantaran kurir.', 'Mudah dibedakan anak-anak'),

-- Warna Status Krisis: Soft Coral (Bukan Merah Agresif)
('color', 'color-status-danger', 'Soft Coral Crisis', '#ef4444', 'rgb(239, 68, 68)', 'bg-red-500', 'Penanda titik krisis air berat di peta tanpa menimbulkan kepanikan visual.', 'Jelas di semua jenis layar'),
('color', 'color-status-soft', 'Coral Blush', '#fef2f2', 'rgb(254, 242, 242)', 'bg-red-50', 'Latar belakang peringatan kekeringan dan batas radius layanan.', 'Nyaman di mata saat malam hari'),

-- Warna Netral: Keramik Bersih & Slate
('color', 'color-neutral-bg', 'Ceramic Cloud White', '#f8fafc', 'rgb(248, 250, 252)', 'bg-slate-50', 'Latar belakang utama seluruh halaman. Tidak menyilaukan dibanding putih murni #ffffff.', 'Anti silau untuk semua umur'),
('color', 'color-neutral-card', 'Pure Lotus White', '#ffffff', 'rgb(255, 255, 255)', 'bg-white', 'Latar belakang kartu (Card surface) dengan bayangan lembut (soft ambient shadow).', 'Elevasi bersih'),
('color', 'color-neutral-border', 'Morning Mist Grey', '#e2e8f0', 'rgb(226, 232, 240)', 'border-slate-200', 'Garis tepi pemisah halus dan kartu profil depot.', 'Membantu pembacaan terstruktur'),
('color', 'color-neutral-text', 'Deep Slate Ink', '#1e293b', 'rgb(30, 41, 59)', 'text-slate-800', 'Warna teks utama konten artikel, form, dan rincian harga.', 'Sangat mudah dibaca semua usia')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `hex_value` = VALUES(`hex_value`);

-- ========================================================
-- SEED DATA: TIPOGRAFI RAMAH & TERBACA SEMPURNA
-- Menggunakan font Plus Jakarta Sans / Inter
-- ========================================================

INSERT INTO `theme_typography` (`element`, `font_family`, `font_weight`, `font_size_mobile`, `font_size_desktop`, `line_height`, `letter_spacing`, `purpose`) VALUES
('H1 - Judul Hero Utama', 'Plus Jakarta Sans, sans-serif', '800 (Extra Bold)', '26px', '38px', '1.25', '-0.025em', 'Judul landing page solusi krisis air Bangka, ramah dan menarik perhatian'),
('H2 - Judul Bagian / Tab', 'Plus Jakarta Sans, sans-serif', '700 (Bold)', '20px', '28px', '1.3', '-0.02em', 'Judul seksi Peta GIS, Katalog Depot, dan Dashboard Analitik'),
('H3 - Judul Kartu Depot', 'Plus Jakarta Sans, sans-serif', '600 (Semi Bold)', '16px', '20px', '1.4', '-0.01em', 'Nama depot air minum, nama paket langganan mingguan/bulanan'),
('Body - Teks Paragraf', 'Plus Jakarta Sans, Inter, sans-serif', '400 (Regular)', '14px', '16px', '1.6', 'normal', 'Deskripsi layanan, alamat pengantaran, dan rincian uji lab (sangat nyaman dibaca lansia)'),
('Button - Teks Tombol Aksi', 'Plus Jakarta Sans, sans-serif', '700 (Bold)', '13px', '15px', '1.0', '0.01em', 'Tombol "Pesan Galon", "Cek Ongkir", "Upload Struk", berukuran lega untuk layar sentuh'),
('Badge / Keterangan Kecil', 'Plus Jakarta Sans, monospace', '600 (Semi Bold)', '11px', '12px', '1.4', '0.02em', 'Nilai uji pH, angka TDS ppm, izin Dinkes, dan tanggal transaksi')
ON DUPLICATE KEY UPDATE `font_family` = VALUES(`font_family`);

-- ========================================================
-- SEED DATA: IKONOGRAFI RAMAH SEMUA USIA (LUCIDE ICONS)
-- Sudut membulat (stroke-width 1.8px) ramah dan tidak tajam
-- ========================================================

INSERT INTO `theme_icons` (`icon_name`, `library`, `stroke_width`, `category`, `default_color`, `context_usage`) VALUES
('droplet', 'Lucide Icons', 1.8, 'Brand & Produk', '#0284c7', 'Ikon logo tetesan air galon isi ulang higienis'),
('shield-check', 'Lucide Icons', 1.8, 'Sertifikasi', '#10b981', 'Penanda sertifikat halal MUI dan izin edar resmi Dinkes'),
('map-pin', 'Lucide Icons', 1.8, 'Geospasial', '#ef4444', 'Titik prioritas krisis air dan alamat pengantaran pembeli di Bangka'),
('truck', 'Lucide Icons', 1.8, 'Logistik', '#0284c7', 'Armada kurir pengantaran galon ke rumah warga'),
('flask-conical', 'Lucide Icons', 1.8, 'Kualitas Lab', '#0ea5e9', 'Ikon pengujian berkala nilai pH dan TDS air minum'),
('calculator', 'Lucide Icons', 1.8, 'Transparansi Biaya', '#f59e0b', 'Simulator hitung ongkos kirim berdasarkan jarak kilometer GPS'),
('shopping-bag', 'Lucide Icons', 1.8, 'Transaksi', '#075985', 'Pesanan aktif dan riwayat pembelian pelanggan'),
('heart-handshake', 'Lucide Icons', 1.8, 'Komunitas', '#ec4899', 'Kemitraan depot lokal dan kepedulian krisis air')
ON DUPLICATE KEY UPDATE `default_color` = VALUES(`default_color`);

-- ========================================================
-- SEED DATA: REKOMENDASI ASET GAMBAR & VISUAL BERSIH
-- Rasio aspek terstandarisasi, format WebP hemat kuota
-- ========================================================

INSERT INTO `theme_assets` (`asset_type`, `title`, `file_url`, `alt_text`, `aspect_ratio`, `recommended_size`, `caption`) VALUES
('hero_banner', 'Air Segar Alami Pegunungan Bangka', '/images/hero-bangka-water.webp', 'Keluarga menikmati air minum bersih dan segar di Bangka', '16:9', 'WebP < 120KB', 'Visual air bersih yang menyejukkan hati dan menjamin kepastian kualitas'),
('badge', 'Lencana Sertifikasi Halal & Dinkes', '/images/badge-verified-clean.webp', 'Badge jaminan air bersih tersertifikasi halal dan lolos uji laboratorium', '1:1', 'SVG / WebP < 25KB', 'Lencana kepercayaan yang disematkan pada setiap depot resmi'),
('card_thumb', 'Galon Isi Ulang Higienis Ozonisasi', '/images/galon-higienis.webp', 'Galon air minum bersih standar kesehatan', '4:3', 'WebP < 80KB', 'Galon tertutup rapat dan telah melewati proses ozonisasi & UV'),
('card_thumb', 'Peralatan Filter & Pengeboran Sumur', '/images/filter-sumur-bor.webp', 'Peralatan sumur bor dan filter air baku', '4:3', 'WebP < 90KB', 'Solusi jangka panjang untuk rumah tangga dan fasilitas umum di Bangka')
ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);

