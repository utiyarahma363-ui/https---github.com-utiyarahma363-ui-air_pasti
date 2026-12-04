const fs = require('fs');
const path = require('path');
const db = require('../config/db');

async function run() {
  await db.initDatabase();
  try {
    const rows = await db.query(`
      SELECT sp.id_product, sp.category, sp.image_url, p.nama_paket, sp.stock, sp.is_active
      FROM seller_products sp
      JOIN paket_layanan p ON p.id_paket = sp.id_paket
      WHERE sp.is_active = 1
      ORDER BY sp.category, p.nama_paket
    `);
    const publicRoot = path.resolve(__dirname, '..', '..', 'frontend', 'public');
    const reportRows = rows.map((row) => {
      const imageUrl = row.image_url || '';
      const localPath = imageUrl.startsWith('/images/')
        ? path.join(publicRoot, imageUrl.replace(/^\/+/, ''))
        : null;
      const exists = Boolean(localPath && fs.existsSync(localPath));
      const size = exists ? fs.statSync(localPath).size : 0;
      const content = exists && size > 0 ? fs.readFileSync(localPath, 'utf8') : '';
      const svg = content.trim().startsWith('<svg');
      const animated = svg && content.includes('@keyframes float') && content.includes('class="float"');
      const threeDimensionalStyle = svg && content.includes('linearGradient') && content.includes('feDropShadow');
      const squareCanvas = svg && /viewBox="0 0 512 512"/.test(content);
      const verified = exists && svg && animated && threeDimensionalStyle && squareCanvas;
      return {
        id_product: row.id_product,
        product_name: row.nama_paket,
        category: row.category,
        image_url: imageUrl,
        source: imageUrl ? 'AIR PASTI locally generated animated 3D-style icon' : null,
        license: 'Original local SVG artwork; no third-party image license required',
        source_page: null,
        animated,
        three_dimensional_style: threeDimensionalStyle,
        square_canvas: squareCanvas,
        verified,
        status: verified ? 'Valid' : 'Gagal',
        file_size: size
      };
    });
    const validCount = reportRows.filter((row) => row.verified).length;
    const failedCount = reportRows.length - validCount;
    const imageCounts = new Map();
    for (const row of reportRows) {
      imageCounts.set(row.image_url, (imageCounts.get(row.image_url) || 0) + 1);
    }
    const duplicateImages = [...imageCounts.entries()]
      .filter(([url, count]) => url && count > 1)
      .map(([url, count]) => ({ url, count }));

    const jsonReport = {
      generated_at: new Date().toISOString(),
      total_active_products: rows.length,
      products_with_image_field: reportRows.filter((row) => row.image_url).length,
      verified_images: validCount,
      failed_images: failedCount,
      duplicate_image_urls: duplicateImages,
      products: reportRows
    };
    const jsonPath = path.resolve(__dirname, '..', '..', 'PRODUCT_IMAGE_SOURCES.json');
    fs.writeFileSync(jsonPath, JSON.stringify(jsonReport, null, 2));

    const lines = [
      '# AIR PASTI - Laporan Gambar Produk',
      '',
      `Tanggal: ${new Date().toISOString().slice(0, 10)}`,
      '',
      '## Ringkasan',
      '',
      `- Produk aktif: ${rows.length}`,
      `- Produk memiliki kolom gambar: ${jsonReport.products_with_image_field}`,
      `- Gambar SVG lokal terverifikasi: ${validCount}`,
      `- Gambar gagal: ${failedCount}`,
      `- URL gambar duplikat: ${duplicateImages.length}`,
      '',
      '> Gambar produk berupa ikon SVG animasi bergaya 3D yang dibuat secara lokal oleh AIR PASTI, bukan foto produk atau foto merek.',
      '',
      '| No. | Nama Produk | Kategori | Link Gambar | Sumber | Lisensi | Status |',
      '|---:|---|---|---|---|---|---|'
    ];
    reportRows.forEach((row, index) => {
      lines.push(`| ${index + 1} | ${row.product_name.replace(/\|/g, '\\|')} | ${row.category} | \`${row.image_url || '-'}\` | ${row.source || '-'} | ${row.license} | ${row.status} |`);
    });
    fs.writeFileSync(path.resolve(__dirname, '..', '..', 'PRODUCT_IMAGE_REPORT.md'), lines.join('\n'));

    console.log(JSON.stringify({
      total_active_products: rows.length,
      products_with_image_field: jsonReport.products_with_image_field,
      verified_images: validCount,
      failed_images: failedCount,
      duplicate_image_urls: duplicateImages
    }, null, 2));
  } finally {
    await db.closeDatabase();
  }
}

run().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
