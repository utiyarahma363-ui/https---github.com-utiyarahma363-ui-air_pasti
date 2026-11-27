/**
 * AIR PASTI - CLIENT APPLICATION JAVASCRIPT
 * Platform Marketplace & Geospasial Distribusi Air Bersih (Pulau Bangka)
 * Kompatibel dengan Apache Laragon & Server Node.js
 * Fitur: Semua Ikon Interaktif, Dashboard Per Role Terpisah, & Enkripsi Bcrypt
 */

// Deteksi cerdas URL API untuk Apache vs Node.js
const API_BASE = (window.location.port === '3000')
  ? ''
  : (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:3000'
    : '';

const AppState = {
  currentUser: null,
  token: localStorage.getItem('air_pasti_token') || null,
  map: null,
  layerGroups: {
    krisis: null,
    sumber: null,
    depot: null,
    laporan: null
  },
  markers: [],
  depots: [],
  packages: [],
  crisisPoints: [],
  citizenReports: [],
  currentTab: 'home',
  authMode: 'login'
};

function formatRupiah(number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(number);
}

document.addEventListener('DOMContentLoaded', async () => {
  initLeafletMap();
  await checkCurrentUser();
  await loadGeospatialData();
  await loadCitizenReports();
  await loadMarketplacePackages();
  await loadDepots();
  loadCaptcha();
  lucide.createIcons();
});

// ========================================================
// 1. SISTEM AUTENTIKASI AMAN, BCRYPT & PERAN TERPISAH
// ========================================================

async function checkCurrentUser() {
  if (!AppState.token) {
    updateAuthUI(null);
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/auth/me`, {
      headers: { 'Authorization': `Bearer ${AppState.token}` }
    });
    const data = await res.json();
    if (data.success && data.user) {
      AppState.currentUser = data.user;
      AppState.currentUser.depot = data.depot;
      updateAuthUI(data.user);
    } else {
      logout();
    }
  } catch (err) {
    // Fallback jika API offline di Apache
    console.warn('API connection offline, using cached state.');
  }
}

function updateAuthUI(user) {
  const authContainer = document.getElementById('auth-container');
  const userPill = document.getElementById('user-profile-pill');
  const displayName = document.getElementById('user-display-name');
  const displayRole = document.getElementById('user-display-role');

  const tabBuyerBtn = document.getElementById('tab-buyer-btn');
  const tabSellerBtn = document.getElementById('tab-seller-btn');
  const tabCourierBtn = document.getElementById('tab-courier-btn');
  const tabAdminBtn = document.getElementById('tab-admin-btn');

  tabBuyerBtn.classList.add('hidden');
  tabSellerBtn.classList.add('hidden');
  tabCourierBtn.classList.add('hidden');
  tabAdminBtn.classList.add('hidden');

  if (user) {
    authContainer.classList.add('hidden');
    userPill.classList.remove('hidden');
    displayName.textContent = user.full_name;
    displayRole.textContent = (user.role === 'admin') ? 'ADMIN BUYER' : user.role.toUpperCase();

    if (user.role === 'pembeli') {
      tabBuyerBtn.classList.remove('hidden');
      const greeting = document.getElementById('buyer-greeting');
      if (greeting) greeting.textContent = `Halo, ${user.full_name}`;
    } else if (user.role === 'penjual') {
      tabSellerBtn.classList.remove('hidden');
      const depotTitle = document.getElementById('seller-depot-title');
      if (depotTitle) depotTitle.textContent = user.depot?.nama_depot || `Depot ${user.full_name}`;
    } else if (user.role === 'kurir') {
      tabCourierBtn.classList.remove('hidden');
    } else if (user.role === 'admin') {
      tabBuyerBtn.classList.remove('hidden');
      tabSellerBtn.classList.remove('hidden');
      tabCourierBtn.classList.remove('hidden');
      tabAdminBtn.classList.remove('hidden');
    }
  } else {
    authContainer.classList.remove('hidden');
    userPill.classList.add('hidden');
  }
  lucide.createIcons();
}

function logout() {
  localStorage.removeItem('air_pasti_token');
  AppState.token = null;
  AppState.currentUser = null;
  updateAuthUI(null);
  showTab('home');
  alert('Anda telah keluar dari akun.');
}

async function loadCaptcha() {
  try {
    const res = await fetch(`${API_BASE}/api/auth/captcha`);
    const data = await res.json();
    if (data.success) {
      // Show plain text question for better accessibility
      document.getElementById('captcha-svg-container').innerHTML = `<span class="px-3 py-1 font-bold text-brand-700 bg-sky-100 rounded text-sm">${data.question}</span>`;
      document.getElementById('auth-captcha-id').value = data.captchaId;
      document.getElementById('auth-captcha-input').value = '';
    }
  } catch (e) {
    // Fallback simple math question if the API fails
    document.getElementById('captcha-svg-container').innerHTML = `<span class="px-3 py-1 font-bold text-brand-700 bg-sky-100 rounded text-sm">7 + 8 = ?</span>`;
    document.getElementById('auth-captcha-id').value = 'fallback-captcha';
  }
}

function openAuthModal(mode = 'login') {
  AppState.authMode = mode;
  const modal = document.getElementById('auth-modal');
  const title = document.getElementById('auth-modal-title');
  const regFields = document.getElementById('auth-register-fields');
  const submitBtn = document.getElementById('auth-submit-btn');
  const prompt = document.getElementById('auth-toggle-prompt');
  const toggleBtn = document.getElementById('auth-toggle-btn');

  if (mode === 'register') {
    title.textContent = 'Daftar Akun AIR PASTI';
    regFields.classList.remove('hidden');
    submitBtn.textContent = 'Daftar Sekarang';
    prompt.textContent = 'Sudah memiliki akun?';
    toggleBtn.textContent = 'Masuk di Sini';
  } else {
    title.textContent = 'Masuk ke Akun';
    regFields.classList.add('hidden');
    submitBtn.textContent = 'Masuk';
    prompt.textContent = 'Belum punya akun?';
    toggleBtn.textContent = 'Daftar Sekarang';
  }

  loadCaptcha();
  modal.classList.remove('hidden');
  lucide.createIcons();
}

function toggleAuthMode() {
  openAuthModal(AppState.authMode === 'login' ? 'register' : 'login');
}

function toggleDepotRegisterFields() {
  const role = document.getElementById('auth-role').value;
  const extra = document.getElementById('auth-depot-extra');
  if (role === 'penjual') {
    extra.classList.remove('hidden');
  } else {
    extra.classList.add('hidden');
  }
}

function quickFillLogin(email, password) {
  document.getElementById('auth-email').value = email;
  document.getElementById('auth-password').value = password;
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  const email = document.getElementById('auth-email').value;
  const password = document.getElementById('auth-password').value;
  const captchaId = document.getElementById('auth-captcha-id').value;
  const captchaAnswer = document.getElementById('auth-captcha-input').value;

  if (AppState.authMode === 'login') {
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: email, password, captchaId, captchaAnswer })
      });
      const data = await res.json();
      if (data.success) {
        localStorage.setItem('air_pasti_token', data.token);
        AppState.token = data.token;
        AppState.currentUser = data.user;
        updateAuthUI(data.user);
        closeModal('auth-modal');
        alert(`Selamat datang kembali, ${data.user.full_name}!`);

        // Arahkan ke dashboard spesifik per role
        if (data.user.role === 'admin') showTab('admin');
        else if (data.user.role === 'penjual') showTab('seller');
        else if (data.user.role === 'kurir') showTab('courier');
        else showTab('buyer');
      } else {
        alert(data.message || 'Gagal login.');
        loadCaptcha();
      }
    } catch (e) {
      alert('Kendala koneksi ke server.');
      loadCaptcha();
    }
  } else {
    const full_name = document.getElementById('auth-name').value;
    const phone_number = document.getElementById('auth-phone').value;
    const role = document.getElementById('auth-role').value;
    const depot_name = document.getElementById('auth-depot-name').value;
    const kecamatan = document.getElementById('auth-depot-kecamatan').value;

    try {
      const res = await fetch(`${API_BASE}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name, phone_number, email, password, role, depot_name, kecamatan, captchaId, captchaAnswer })
      });
      const data = await res.json();
      if (data.success) {
        localStorage.setItem('air_pasti_token', data.token);
        AppState.token = data.token;
        AppState.currentUser = data.user;
        updateAuthUI(data.user);
        closeModal('auth-modal');
        alert('Registrasi akun berhasil!');
        if (role === 'penjual') showTab('seller');
        else if (role === 'kurir') showTab('courier');
        else showTab('buyer');
      } else {
        alert(data.message || 'Registrasi gagal.');
        loadCaptcha();
      }
    } catch (e) {
      alert('Terjadi kesalahan jaringan.');
      loadCaptcha();
    }
  }
}

// ========================================================
// 2. PEMETAAN GEOSPASIAL BANGKA (SEMUA IKON DIKLIK)
// ========================================================

function initLeafletMap() {
  if (AppState.map) return;
  const mapEl = document.getElementById('map');
  if (!mapEl || mapEl._leaflet_id) return;
  const bangkaCenter = [-1.9800, 106.1100];
  AppState.map = L.map('map', { scrollWheelZoom: false }).setView(bangkaCenter, 11);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '© OpenStreetMap | AIR PASTI Bangka'
  }).addTo(AppState.map);

  AppState.layerGroups.krisis = L.layerGroup().addTo(AppState.map);
  AppState.layerGroups.sumber = L.layerGroup().addTo(AppState.map);
  AppState.layerGroups.depot = L.layerGroup().addTo(AppState.map);
  AppState.layerGroups.laporan = L.layerGroup().addTo(AppState.map);

  AppState.map.on('click', function(e) {
    const lat = e.latlng.lat.toFixed(7);
    const lng = e.latlng.lng.toFixed(7);
    const coordsStr = `${lat}, ${lng}`;

    document.getElementById('calc-coords').value = coordsStr;
    document.getElementById('order-coords').value = coordsStr;

    L.popup()
      .setLatLng(e.latlng)
      .setContent(`
        <div class="p-1 text-xs space-y-1">
          <p class="font-bold text-slate-800">Titik Pengantaran Dipilih</p>
          <p class="text-slate-500 font-mono text-[10px]">${coordsStr}</p>
          <button onclick="openOrderModalWithCoords(${lat}, ${lng})" class="mt-1 w-full bg-brand-500 text-white font-bold px-2 py-1.5 rounded-lg text-xs clickable-icon">
            Pesan Galon ke Sini
          </button>
        </div>
      `)
      .openOn(AppState.map);
  });
}

function recenterMap() {
  if (AppState.map) {
    AppState.map.setView([-1.9800, 106.1100], 11);
  }
}

function filterMapLayer(layerKey) {
  if (layerKey === 'krisis') {
    AppState.map.setView([-1.8667, 106.1167], 13);
  } else if (layerKey === 'depot') {
    if (AppState.depots.length > 0) {
      const d = AppState.depots[0];
      AppState.map.setView([parseFloat(d.latitude), parseFloat(d.longitude)], 13);
    }
  } else if (layerKey === 'laporan') {
    AppState.map.setView([-1.9540, 106.1340], 13);
  } else if (layerKey === 'sumber') {
    AppState.map.setView([-2.0215, 106.0090], 12);
  }
}

function focusDepot(depotId) {
  showTab('home');
  const d = AppState.depots.find(dp => dp.id_depot === depotId);
  if (d && AppState.map) {
    AppState.map.setView([parseFloat(d.latitude), parseFloat(d.longitude)], 15);
    window.scrollTo({ top: 350, behavior: 'smooth' });
  }
}

function highlightTopSellerOnMap() {
  showTab('home');
  if (AppState.depots.length > 0) {
    focusDepot(AppState.depots[0].id_depot);
  }
}

async function loadGeospatialData() {
  try {
    const resKrisis = await fetch(`${API_BASE}/api/geospatial/titik-prioritas`);
    const dataKrisis = await resKrisis.json();
    if (dataKrisis.success) {
      AppState.crisisPoints = dataKrisis.data;
      document.getElementById('stat-krisis-count').textContent = `${dataKrisis.data.length} Lokasi`;

      dataKrisis.data.forEach(titik => {
        const isSevere = titik.tingkat_krisis === 'berat';
        const circleMarker = L.circleMarker([parseFloat(titik.latitude), parseFloat(titik.longitude)], {
          radius: isSevere ? 12 : 9,
          fillColor: isSevere ? '#ef4444' : '#f59e0b',
          color: '#ffffff',
          weight: 2,
          opacity: 1,
          fillOpacity: 0.85
        }).addTo(AppState.layerGroups.krisis);

        circleMarker.bindPopup(`
          <div class="p-1 space-y-1 text-xs">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase ${isSevere ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}">
              Krisis ${titik.tingkat_krisis}
            </span>
            <h4 class="font-bold text-slate-900 text-sm mt-1">${titik.nama_lokasi}</h4>
            <p class="text-slate-500 text-[11px]">${titik.kecamatan}, ${titik.kabupaten}</p>
            <p class="text-slate-700">${titik.keterangan || 'Membutuhkan pasokan air bersih rutin.'}</p>
            <p class="text-slate-400 text-[10px]">Terdampak: <strong>${titik.jumlah_rumah_terdampak || 100} Rumah</strong></p>
          </div>
        `);
      });
    }

    const resSumber = await fetch(`${API_BASE}/api/geospatial/sumber-air`);
    const dataSumber = await resSumber.json();
    if (dataSumber.success) {
      dataSumber.data.forEach(s => {
        L.circleMarker([parseFloat(s.latitude), parseFloat(s.longitude)], {
          radius: 8,
          fillColor: '#0284c7',
          color: '#ffffff',
          weight: 2,
          opacity: 1,
          fillOpacity: 0.8
        }).addTo(AppState.layerGroups.sumber).bindPopup(`
          <div class="p-1 text-xs">
            <span class="text-[10px] font-bold text-sky-700 uppercase">Sumber Air Baku</span>
            <p class="font-bold text-slate-900">${s.nama_sumber}</p>
            <p class="text-slate-500">Jenis: ${s.jenis} | Kualitas: ${s.kualitas_air}</p>
          </div>
        `);
      });
    }
  } catch (err) {}
}

async function loadCitizenReports() {
  try {
    const res = await fetch(`${API_BASE}/api/geospatial/laporan-warga`);
    const data = await res.json();
    if (data.success) {
      AppState.citizenReports = data.data;
      document.getElementById('stat-laporan-count').textContent = `${data.data.length} Laporan`;

      data.data.forEach(lap => {
        L.circleMarker([parseFloat(lap.latitude), parseFloat(lap.longitude)], {
          radius: 9,
          fillColor: '#9333ea',
          color: '#ffffff',
          weight: 2,
          opacity: 1,
          fillOpacity: 0.9
        }).addTo(AppState.layerGroups.laporan).bindPopup(`
          <div class="p-1 text-xs space-y-1">
            <span class="bg-purple-100 text-purple-800 text-[10px] font-bold px-1.5 py-0.5 rounded">Laporan Krisis Warga</span>
            <h4 class="font-bold text-slate-900">${lap.lokasi_nama} (${lap.kecamatan})</h4>
            <p class="text-slate-600">${lap.deskripsi}</p>
            <p class="text-slate-400 text-[10px]">Pelapor: ${lap.nama_pelapor}</p>
          </div>
        `);
      });
    }
  } catch (e) {}
}

async function loadDepots() {
  try {
    const res = await fetch(`${API_BASE}/api/marketplace/depots`);
    const data = await res.json();
    if (data.success) {
      AppState.depots = data.data;
      document.getElementById('stat-depot-count').textContent = `${data.data.length} Mitra`;

      data.data.forEach(depot => {
        const marker = L.circleMarker([parseFloat(depot.latitude), parseFloat(depot.longitude)], {
          radius: 11,
          fillColor: '#10b981',
          color: '#ffffff',
          weight: 3,
          opacity: 1,
          fillOpacity: 0.9
        }).addTo(AppState.layerGroups.depot);

        marker.bindPopup(`
          <div class="p-1 space-y-1.5 text-xs">
            <div class="flex items-center gap-1">
              <span class="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-1.5 py-0.5 rounded">Tersertifikasi</span>
              <span class="text-amber-500 font-bold">★ ${depot.rating}</span>
            </div>
            <h4 class="font-bold text-slate-900 text-sm">${depot.nama_depot}</h4>
            <p class="text-slate-500 text-[11px]">${depot.alamat}</p>
            <div class="p-2 bg-slate-50 rounded text-[11px] border border-slate-200 space-y-1">
              <p>• Izin Dinkes: <span class="font-mono">${depot.izin_dinkes}</span></p>
              <p>• Uji Lab: pH <strong>${depot.ph_terbaru || 7.4}</strong> | TDS <strong>${depot.tds_terbaru || 45} ppm</strong></p>
              <p>• Radius Antar: Max <strong>${depot.radius_maksimal_km || 10} KM</strong></p>
            </div>
            <button onclick="orderFromDepotDirect(${depot.id_depot})" class="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 rounded text-xs transition clickable-icon">
              Pesan Air dari Depot Ini
            </button>
          </div>
        `);
      });

      renderHomeDepots(data.data);
      populateDepotSelectOptions(data.data);
    }
  } catch (err) {}
}

function renderHomeDepots(depots) {
  const container = document.getElementById('home-depot-list');
  container.innerHTML = depots.map(d => `
    <div class="soft-card p-5 space-y-3">
      <div class="flex items-start justify-between">
        <div>
          <span class="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
            <i data-lucide="shield-check" onclick="openTraceModal()" title="Cek Sertifikat" class="w-3.5 h-3.5 clickable-icon"></i> Bersih & Halal Terverifikasi
          </span>
          <h4 class="font-bold text-slate-900 text-base mt-1.5">${d.nama_depot}</h4>
          <p class="text-xs text-slate-500">${d.alamat}, Kec. ${d.kecamatan}</p>
        </div>
        <div class="flex items-center gap-1.5">
          <a href="https://wa.me/62${(d.phone_number || '8123456789').replace(/^0/,'')}" target="_blank" title="Chat WhatsApp Depot" class="p-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl clickable-icon">
            <i data-lucide="message-circle" class="w-4 h-4"></i>
          </a>
          <button onclick="focusDepot(${d.id_depot})" title="Lihat di Peta" class="p-2 bg-sky-50 hover:bg-sky-100 text-sky-700 rounded-xl clickable-icon">
            <i data-lucide="map-pin" class="w-4 h-4"></i>
          </button>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-200">
        <div><span class="text-slate-400 block text-[10px]">Uji pH Air:</span><strong class="text-slate-800">${d.ph_terbaru || 7.3} (Normal)</strong></div>
        <div><span class="text-slate-400 block text-[10px]">TDS Air:</span><strong class="text-slate-800">${d.tds_terbaru || 48} ppm</strong></div>
      </div>

      <div class="flex items-center justify-between pt-1">
        <span class="text-xs text-slate-500">Radius Antar: <strong>${d.radius_maksimal_km || 10} KM</strong></span>
        <button onclick="orderFromDepotDirect(${d.id_depot})" class="btn-primary text-xs px-4 py-2 flex items-center gap-1.5 clickable-icon">
          Pesan Galon <i data-lucide="chevron-right" class="w-4 h-4"></i>
        </button>
      </div>
    </div>
  `).join('');
  lucide.createIcons();
}

function populateDepotSelectOptions(depots) {
  const calcSelect = document.getElementById('calc-depot-select');
  const orderSelect = document.getElementById('order-depot-id');
  const options = depots.map(d => `<option value="${d.id_depot}">${d.nama_depot} (${d.kecamatan} - Max ${d.radius_maksimal_km || 10} km)</option>`).join('');
  if (calcSelect) calcSelect.innerHTML = options;
  if (orderSelect) orderSelect.innerHTML = options;
}

// ========================================================
// 3. MARKETPLACE & KATALOG PAKET
// ========================================================

async function loadMarketplacePackages() {
  try {
    const res = await fetch(`${API_BASE}/api/marketplace/packages`);
    const data = await res.json();
    if (data.success) {
      AppState.packages = data.data;
      renderPackages(data.data);

      const calcPaketSelect = document.getElementById('calc-paket-select');
      if (calcPaketSelect) {
        calcPaketSelect.innerHTML = data.data.map(p => `
          <option value="${p.id_paket}">${p.nama_paket} - ${formatRupiah(p.harga)}</option>
        `).join('');
      }
    }
  } catch (err) {}
}

function renderPackages(packages) {
  const container = document.getElementById('packages-grid');
  container.innerHTML = packages.map(pkg => {
    const isSpecialService = pkg.jenis === 'bor' || pkg.jenis === 'filter';
    return `
      <div class="soft-card p-5 flex flex-col justify-between space-y-4">
        <div>
          <div class="flex justify-between items-start">
            <span class="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
              pkg.jenis === 'galon' ? 'bg-sky-100 text-sky-800' :
              pkg.jenis === 'bor' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
            }">
              ${pkg.jenis.toUpperCase()}
            </span>
            <span class="text-xs text-slate-400 font-medium">${pkg.satuan || ''}</span>
          </div>

          <h4 class="font-bold text-slate-900 text-base mt-2">${pkg.nama_paket}</h4>
          <p class="text-xs text-slate-500 mt-1 leading-relaxed">${pkg.keterangan || 'Layanan terpercaya untuk masyarakat Bangka.'}</p>
        </div>

        <div class="pt-3 border-t border-slate-100">
          <div class="flex items-baseline justify-between mb-3">
            <span class="text-xs text-slate-400">Harga Layanan:</span>
            <span class="text-lg font-extrabold text-brand-900">${formatRupiah(pkg.harga)}</span>
          </div>
          ${isSpecialService ? `
            <button onclick="openSurveiModal('${pkg.jenis}')" class="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 rounded-xl text-xs shadow-sm transition flex items-center justify-center gap-1.5 clickable-icon">
              <i data-lucide="hammer" class="w-4 h-4"></i> Ajukan Survei Teknisi
            </button>
          ` : `
            <button onclick="openOrderModal(${pkg.id_paket})" class="w-full btn-primary py-2.5 rounded-xl text-xs shadow-sm transition flex items-center justify-center gap-1.5 clickable-icon">
              <i data-lucide="shopping-cart" class="w-4 h-4"></i> Pesan Layanan Ini
            </button>
          `}
        </div>
      </div>
    `;
  }).join('');
  lucide.createIcons();
}

function filterPackages(type) {
  document.querySelectorAll('.pkg-tab-btn').forEach(b => {
    b.classList.remove('active', 'bg-white', 'text-brand-700', 'shadow-sm');
    b.classList.add('text-slate-600');
  });
  event.target.classList.add('active', 'bg-white', 'text-brand-700', 'shadow-sm');
  event.target.classList.remove('text-slate-600');

  if (type === 'all') {
    renderPackages(AppState.packages);
  } else {
    renderPackages(AppState.packages.filter(p => p.jenis === type));
  }
}

// ========================================================
// 4. KALKULASI ONGKIR & KURIR DINAMIS
// ========================================================

async function calculateShippingCost() {
  const depotId = document.getElementById('calc-depot-select').value;
  const paketId = document.getElementById('calc-paket-select').value;
  const qty = document.getElementById('calc-qty').value;
  const tipeGalon = document.getElementById('calc-tipe-galon').value;
  const coordsInput = document.getElementById('calc-coords').value.split(',');

  if (coordsInput.length !== 2) {
    alert('Format koordinat tidak valid.');
    return;
  }

  const lat = parseFloat(coordsInput[0].trim());
  const lng = parseFloat(coordsInput[1].trim());

  try {
    const res = await fetch(`${API_BASE}/api/shipping/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id_depot: depotId,
        id_paket: paketId,
        jumlah_galon: qty,
        tipe_galon: tipeGalon,
        user_lat: lat,
        user_lng: lng
      })
    });
    const data = await res.json();
    if (data.success) {
      document.getElementById('calc-result').classList.remove('hidden');
      document.getElementById('res-distance').textContent = `${data.jarak_km} KM`;
      document.getElementById('res-eta').textContent = `~ ${data.estimasi_pengantaran_menit} Menit`;
      document.getElementById('res-subtotal').textContent = formatRupiah(data.rincian_biaya.subtotal);
      document.getElementById('res-galon-baru').textContent = formatRupiah(data.rincian_biaya.biaya_galon_baru);
      document.getElementById('res-ongkir').textContent = formatRupiah(data.rincian_biaya.total_ongkir);
      document.getElementById('res-total').textContent = formatRupiah(data.rincian_biaya.total_bayar);

      const warningEl = document.getElementById('res-radius-warning');
      if (data.di_luar_jangkauan) {
        warningEl.classList.remove('hidden');
        warningEl.textContent = `⚠️ Peringatan: Jarak (${data.jarak_km} km) melebihi batas radius depot (${data.depot.radius_maksimal_km} km)!`;
      } else {
        warningEl.classList.add('hidden');
      }
    }
  } catch (err) {}
}

function useMyLocationForCalc() {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        document.getElementById('calc-coords').value = `${pos.coords.latitude.toFixed(7)}, ${pos.coords.longitude.toFixed(7)}`;
        calculateShippingCost();
      },
      () => {
        document.getElementById('calc-coords').value = '-1.8700000, 106.1200000';
        calculateShippingCost();
      }
    );
  }
}

// ========================================================
// 5. PEMESANAN AIR (CHECKOUT) & BUKTI TRANSFER
// ========================================================

function openOrderModal(packetId) {
  if (!AppState.currentUser) {
    alert('Silakan login terlebih dahulu untuk memesan air.');
    openAuthModal('login');
    return;
  }

  const pkg = AppState.packages.find(p => p.id_paket === packetId) || AppState.packages[0];
  document.getElementById('order-packet-name').value = `${pkg.nama_paket} (${formatRupiah(pkg.harga)})`;
  document.getElementById('order-packet-id').value = pkg.id_paket;

  updateOrderShippingLive();
  document.getElementById('order-modal').classList.remove('hidden');
  lucide.createIcons();
}

function orderFromDepotDirect(depotId) {
  if (!AppState.currentUser) {
    alert('Silakan login terlebih dahulu.');
    openAuthModal('login');
    return;
  }
  document.getElementById('order-depot-id').value = depotId;
  const defaultPkg = AppState.packages.find(p => p.jenis === 'galon') || AppState.packages[0];
  openOrderModal(defaultPkg.id_paket);
}

function openOrderModalWithCoords(lat, lng) {
  document.getElementById('order-coords').value = `${lat}, ${lng}`;
  const defaultPkg = AppState.packages[0];
  openOrderModal(defaultPkg.id_paket);
}

function setOrderCoordsFromGPS() {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition((pos) => {
      document.getElementById('order-coords').value = `${pos.coords.latitude.toFixed(7)}, ${pos.coords.longitude.toFixed(7)}`;
      updateOrderShippingLive();
    });
  }
}

async function updateOrderShippingLive() {
  const depotId = document.getElementById('order-depot-id').value;
  const paketId = document.getElementById('order-packet-id').value;
  const qty = document.getElementById('order-qty').value || 1;
  const tipeGalonEl = document.querySelector('input[name="order_tipe_galon"]:checked');
  const tipeGalon = tipeGalonEl ? tipeGalonEl.value : 'tukar_galon';
  const coords = document.getElementById('order-coords').value.split(',');

  if (coords.length !== 2 || !depotId || !paketId) return;

  const lat = parseFloat(coords[0].trim());
  const lng = parseFloat(coords[1].trim());

  try {
    const res = await fetch(`${API_BASE}/api/shipping/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id_depot: depotId,
        id_paket: paketId,
        jumlah_galon: qty,
        tipe_galon: tipeGalon,
        user_lat: lat,
        user_lng: lng
      })
    });
    const data = await res.json();
    if (data.success) {
      document.getElementById('order-summary-subtotal').textContent = formatRupiah(data.rincian_biaya.subtotal);
      document.getElementById('order-summary-galon-baru').textContent = formatRupiah(data.rincian_biaya.biaya_galon_baru);
      document.getElementById('order-summary-distance').textContent = data.jarak_km;
      document.getElementById('order-summary-ongkir').textContent = formatRupiah(data.rincian_biaya.total_ongkir);
      document.getElementById('order-summary-total').textContent = formatRupiah(data.rincian_biaya.total_bayar);

      const radiusWarning = document.getElementById('order-radius-warning');
      const submitBtn = document.getElementById('order-submit-btn');
      if (data.di_luar_jangkauan) {
        radiusWarning.classList.remove('hidden');
        document.getElementById('order-radius-warning-text').textContent = data.peringatan_jangkauan;
        submitBtn.disabled = true;
        submitBtn.classList.add('opacity-50', 'cursor-not-allowed');
      } else {
        radiusWarning.classList.add('hidden');
        submitBtn.disabled = false;
        submitBtn.classList.remove('opacity-50', 'cursor-not-allowed');
      }
    }
  } catch (e) {}
}

async function submitOrder(e) {
  e.preventDefault();
  const id_depot = document.getElementById('order-depot-id').value;
  const id_paket = document.getElementById('order-packet-id').value;
  const jumlah_galon = document.getElementById('order-qty').value;
  const tipeGalonEl = document.querySelector('input[name="order_tipe_galon"]:checked');
  const tipe_galon = tipeGalonEl ? tipeGalonEl.value : 'tukar_galon';
  const slot_waktu = document.getElementById('order-slot-waktu').value;
  const metode_bayar = document.getElementById('order-payment-method').value;
  const alamat_antar = document.getElementById('order-address').value;
  const coords = document.getElementById('order-coords').value.split(',');

  const latitude_antar = parseFloat(coords[0].trim());
  const longitude_antar = parseFloat(coords[1].trim());

  try {
    const res = await fetch(`${API_BASE}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${AppState.token}`
      },
      body: JSON.stringify({
        id_depot,
        id_paket,
        jumlah_galon,
        tipe_galon,
        slot_waktu,
        metode_bayar,
        alamat_antar,
        latitude_antar,
        longitude_antar
      })
    });
    const data = await res.json();
    if (data.success) {
      closeModal('order-modal');
      alert(`Pesanan berhasil dibuat! Segel Batch Air Anda: ${data.order.batch_qr_code}`);
      showTab('buyer');
      openPaymentModal(data.order.id_transaksi);
    } else {
      alert(data.message || 'Gagal memproses pesanan.');
    }
  } catch (err) {
    alert('Kendala jaringan.');
  }
}

function openPaymentModal(orderId) {
  document.getElementById('upload-order-id').value = orderId;
  document.getElementById('payment-modal').classList.remove('hidden');
}

async function submitPaymentProof(e) {
  e.preventDefault();
  const orderId = document.getElementById('upload-order-id').value;
  const fileInput = document.getElementById('payment-file-input');

  if (!fileInput.files || fileInput.files.length === 0) {
    alert('Pilih berkas bukti transfer terlebih dahulu.');
    return;
  }

  const formData = new FormData();
  formData.append('bukti_transfer', fileInput.files[0]);

  try {
    const res = await fetch(`${API_BASE}/api/orders/${orderId}/upload-payment`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${AppState.token}` },
      body: formData
    });
    const data = await res.json();
    if (data.success) {
      closeModal('payment-modal');
      alert(data.message);
      loadBuyerOrders();
    } else {
      alert(data.message || 'Gagal mengunggah berkas.');
    }
  } catch (err) {
    alert('Kendala upload berkas.');
  }
}

// ========================================================
// 6. DASHBOARDS TERPISAH (BUYER, SELLER, KURIR, ADMIN BUYER)
// ========================================================

AppState.buyerOrders = [];
AppState.currentBuyerFilter = 'semua';
let trackingMapInstance = null;

async function loadBuyerOrders() {
  if (!AppState.token) return;
  const container = document.getElementById('buyer-orders-container');
  try {
    const res = await fetch(`${API_BASE}/api/orders/my-orders`, {
      headers: { 'Authorization': `Bearer ${AppState.token}` }
    });
    const data = await res.json();
    if (data.success && Array.isArray(data.data)) {
      AppState.buyerOrders = data.data;
      renderFilteredBuyerOrders();
    } else {
      container.innerHTML = `<div class="p-8 text-center text-slate-400 text-xs">Belum ada riwayat pesanan.</div>`;
    }
  } catch (err) {
    console.error('Error loading buyer orders:', err);
  }
}

function filterBuyerOrders(status) {
  AppState.currentBuyerFilter = status;
  ['semua', 'menunggu_bukti', 'diproses', 'diantar', 'selesai'].forEach(tabKey => {
    const btn = document.getElementById(`buyer-tab-${tabKey}`);
    if (btn) {
      if (tabKey === status) {
        btn.className = 'pb-2.5 px-3 border-b-2 border-brand-500 text-brand-600 font-bold whitespace-nowrap';
      } else {
        btn.className = 'pb-2.5 px-3 border-b-2 border-transparent text-slate-500 hover:text-slate-800 whitespace-nowrap';
      }
    }
  });
  renderFilteredBuyerOrders();
}

function renderFilteredBuyerOrders() {
  const container = document.getElementById('buyer-orders-container');
  if (!container) return;

  let filtered = AppState.buyerOrders || [];
  if (AppState.currentBuyerFilter === 'menunggu_bukti') {
    filtered = filtered.filter(o => o.status_bayar === 'menunggu_bukti');
  } else if (AppState.currentBuyerFilter === 'diproses') {
    filtered = filtered.filter(o => o.status_bayar !== 'menunggu_bukti' && (o.status_pengiriman === 'menunggu' || o.status_pengiriman === 'diproses'));
  } else if (AppState.currentBuyerFilter === 'diantar') {
    filtered = filtered.filter(o => o.status_pengiriman === 'diantar');
  } else if (AppState.currentBuyerFilter === 'selesai') {
    filtered = filtered.filter(o => o.status_pengiriman === 'selesai');
  }

  if (filtered.length === 0) {
    container.innerHTML = `<div class="p-8 text-center text-slate-400 text-xs">Tidak ada pesanan pada kategori ini.</div>`;
    return;
  }

  container.innerHTML = filtered.map(order => {
    const isLunas = order.status_bayar === 'lunas';
    const isDiantar = order.status_pengiriman === 'diantar';
    const isSelesai = order.status_pengiriman === 'selesai';
    const isDiproses = ['menunggu', 'diproses'].includes(order.status_pengiriman);

    let statusBadge = '';
    if (order.status_bayar === 'menunggu_bukti') {
      statusBadge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">Belum Bayar</span>`;
    } else if (order.status_bayar === 'menunggu_verifikasi') {
      statusBadge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 border border-sky-200">Menunggu Verifikasi</span>`;
    } else if (isDiantar) {
      statusBadge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 border border-indigo-200 animate-pulse">🚚 Sedang Diantar Kurir</span>`;
    } else if (isSelesai) {
      statusBadge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">Pesanan Selesai</span>`;
    } else {
      statusBadge = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">Sedang Dikemas</span>`;
    }

    return `
      <div class="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition">
        <div class="space-y-1.5">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-mono font-bold text-slate-900 text-sm">${order.kode_transaksi}</span>
            <span class="text-xs text-slate-400">• ${new Date(order.created_at).toLocaleDateString('id-ID')}</span>
            ${statusBadge}
            <span onclick="inspectTrace('${order.batch_qr_code || 'AP-SGL-202611-0089'}')" title="Klik untuk cek sertifikat lab" class="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-pointer clickable-icon flex items-center gap-1">
              <i data-lucide="qr-code" class="w-3 h-3 text-emerald-600"></i> Segel: ${order.batch_qr_code || 'AP-SGL-0089'}
            </span>
          </div>

          <p class="text-xs text-slate-800 font-semibold">
            ${order.nama_paket} (${order.jumlah_galon} Galon) - [${order.tipe_galon === 'beli_galon_baru' ? 'Beli Galon Baru' : 'Tukar Galon'}] - Slot: ${order.slot_waktu || 'Pagi'}
          </p>

          <p class="text-[11px] text-slate-500 flex items-center gap-1">
            <i data-lucide="map-pin" class="w-3 h-3 text-red-500"></i> Antar ke: <span class="font-medium text-slate-700">${order.alamat_antar}</span>
          </p>

          <p class="text-[11px] text-slate-500">
            Depot Pengirim: <strong class="text-slate-700">${order.nama_depot}</strong>
          </p>
        </div>

        <div class="text-right sm:flex sm:flex-col sm:items-end justify-between space-y-2">
          <div class="text-right">
            <span class="text-[11px] text-slate-400 block">Total Belanja:</span>
            <span class="text-base font-extrabold text-brand-900 block">${formatRupiah(order.total_bayar)}</span>
          </div>

          <div class="flex gap-1.5 flex-wrap justify-end">
            <!-- Tombol Lacak Kurir Real-Time -->
            <button onclick="trackCourierDelivery(${order.id_transaksi})" title="Lacak Lokasi Kurir Pengantar" class="text-xs bg-sky-500 hover:bg-sky-600 text-white font-bold px-3 py-1.5 rounded-xl flex items-center gap-1 shadow-sm clickable-icon">
              <i data-lucide="navigation" class="w-3.5 h-3.5"></i> Lacak Kurir
            </button>

            <!-- Tombol Upload Bukti Bayar jika belum bayar -->
            ${order.status_bayar === 'menunggu_bukti' ? `
              <button onclick="openPaymentModal(${order.id_transaksi})" class="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-3 py-1.5 rounded-xl shadow-sm clickable-icon flex items-center gap-1">
                <i data-lucide="upload" class="w-3.5 h-3.5"></i> Bayar Sekarang
              </button>
            ` : order.bukti_transfer ? `
              <a href="${order.bukti_transfer}" target="_blank" class="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold px-2.5 py-1.5 rounded-xl border border-slate-200 flex items-center gap-1 clickable-icon">
                <i data-lucide="receipt" class="w-3.5 h-3.5 text-emerald-600"></i> Struk
              </a>
            ` : ''}

            <!-- Tombol Ulasan jika Selesai -->
            ${isSelesai ? `
              <button onclick="openReviewModal(${order.id_transaksi})" class="text-xs bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold px-3 py-1.5 rounded-xl flex items-center gap-1 clickable-icon">
                <i data-lucide="star" class="w-3.5 h-3.5 text-amber-500 fill-amber-400"></i> Beri Nilai
              </button>
            ` : ''}

            <!-- Tombol Pesan Ulang -->
            <button onclick="reorderFast(${order.id_paket}, ${order.id_depot})" title="Pesan Ulang Galon Ini" class="text-xs bg-brand-50 hover:bg-brand-100 text-brand-700 border border-brand-200 font-bold px-2.5 py-1.5 rounded-xl flex items-center gap-1 clickable-icon">
              <i data-lucide="repeat" class="w-3.5 h-3.5"></i> Beli Lagi
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  lucide.createIcons();
}

async function trackCourierDelivery(orderId) {
  if (!AppState.token) return;
  const modal = document.getElementById('tracking-modal');
  modal.classList.remove('hidden');

  try {
    const res = await fetch(`${API_BASE}/api/orders/${orderId}/tracking`, {
      headers: { 'Authorization': `Bearer ${AppState.token}` }
    });
    const data = await res.json();
    if (!data.success || !data.tracking) {
      alert(data.message || 'Data pelacakan kurir belum tersedia.');
      closeTrackingModal();
      return;
    }

    const t = data.tracking;
    document.getElementById('tracking-order-code').textContent = `Pesanan #${t.kode_transaksi} • Slot: ${t.slot_waktu || 'Pagi'}`;
    document.getElementById('tracking-courier-name').textContent = t.kurir.nama_kurir;
    document.getElementById('tracking-courier-vehicle').textContent = t.kurir.kendaraan;
    document.getElementById('tracking-courier-phone').href = `tel:${t.kurir.no_telepon}`;
    document.getElementById('tracking-depot-name').textContent = t.depot.nama_depot;
    document.getElementById('tracking-dest-address').textContent = t.tujuan_pembeli.alamat_antar;
    document.getElementById('tracking-remaining-dist').textContent = `${t.sisa_jarak_km} km (Total: ${t.jarak_total_km} km)`;
    document.getElementById('tracking-eta-text').textContent = `Estimasi Tiba: ~${t.estimasi_tiba_menit} Menit`;

    if (t.status_pengiriman === 'diantar') {
      document.getElementById('tracking-status-text').textContent = 'Kurir Sedang Bergerak Menuju Lokasi Anda';
    } else if (t.status_pengiriman === 'selesai') {
      document.getElementById('tracking-status-text').textContent = 'Pesanan Telah Selesai Diantar';
      document.getElementById('tracking-eta-text').textContent = 'Tiba di Lokasi';
    } else {
      document.getElementById('tracking-status-text').textContent = 'Pesanan Sedang Dipersiapkan di Depot';
    }

    setTimeout(() => {
      if (trackingMapInstance) {
        trackingMapInstance.remove();
        trackingMapInstance = null;
      }

      const depotLatLng = [t.depot.latitude, t.depot.longitude];
      const courierLatLng = [t.kurir.latitude, t.kurir.longitude];
      const destLatLng = [t.tujuan_pembeli.latitude, t.tujuan_pembeli.longitude];

      trackingMapInstance = L.map('tracking-map').setView(courierLatLng, 13);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18,
        attribution: '© OpenStreetMap | AIR PASTI Kurir'
      }).addTo(trackingMapInstance);

      // Marker Depot
      L.marker(depotLatLng).addTo(trackingMapInstance)
        .bindPopup(`<b>Depot: ${t.depot.nama_depot}</b><br>${t.depot.alamat}`).openPopup();

      // Marker Tujuan Pembeli
      L.marker(destLatLng).addTo(trackingMapInstance)
        .bindPopup(`<b>Tujuan: ${t.tujuan_pembeli.nama_penerima}</b><br>${t.tujuan_pembeli.alamat_antar}`);

      // Marker Kurir (Motor Roda Tiga Galon)
      const courierIcon = L.divIcon({
        className: 'custom-courier-icon',
        html: `<div class="w-8 h-8 rounded-full bg-brand-600 text-white border-2 border-white shadow-lg flex items-center justify-center animate-bounce text-xs font-bold">🚚</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16]
      });

      L.marker(courierLatLng, { icon: courierIcon }).addTo(trackingMapInstance)
        .bindPopup(`<b>${t.kurir.nama_kurir}</b><br>${t.kurir.kendaraan}<br>Sisa Jarak: ${t.sisa_jarak_km} km`);

      // Garis Rute Pengantaran (Dashed Blue Line)
      L.polyline([depotLatLng, courierLatLng, destLatLng], {
        color: '#0284c7',
        weight: 4,
        opacity: 0.8,
        dashArray: '8, 8'
      }).addTo(trackingMapInstance);

      const bounds = L.latLngBounds([depotLatLng, courierLatLng, destLatLng]);
      trackingMapInstance.fitBounds(bounds, { padding: [30, 30] });
      trackingMapInstance.invalidateSize();
    }, 150);

  } catch (err) {
    console.error('Error tracking courier:', err);
    alert('Terjadi kesalahan memuat titik kurir.');
  }
  lucide.createIcons();
}

function closeTrackingModal() {
  const modal = document.getElementById('tracking-modal');
  if (modal) modal.classList.add('hidden');
  if (trackingMapInstance) {
    trackingMapInstance.remove();
    trackingMapInstance = null;
  }
}

function openAddProductModal() {
  const modal = document.getElementById('add-product-modal');
  if (modal) modal.classList.remove('hidden');
  lucide.createIcons();
}

async function handleSellerAddProduct(event) {
  event.preventDefault();
  if (!AppState.token) {
    alert('Silakan login sebagai Penjual terlebih dahulu.');
    return;
  }

  const nama_layanan = document.getElementById('prod-name').value.trim();
  const harga = document.getElementById('prod-price').value;
  const satuan = document.getElementById('prod-unit').value.trim();
  const jenis = document.getElementById('prod-category').value;
  const keterangan = document.getElementById('prod-desc').value.trim();

  try {
    const res = await fetch(`${API_BASE}/api/marketplace/add-product`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${AppState.token}`
      },
      body: JSON.stringify({ nama_layanan, harga, satuan, jenis, keterangan })
    });
    const data = await res.json();
    if (data.success) {
      alert(`Sukses! Produk "${nama_layanan}" berhasil ditambahkan ke etalase marketplace.`);
      closeModal('add-product-modal');
      document.getElementById('add-product-form').reset();
      await loadMarketplacePackages();
      await loadSellerOrders();
    } else {
      alert(data.message || 'Gagal menambahkan produk.');
    }
  } catch (err) {
    console.error('Add product error:', err);
    alert('Terjadi kesalahan jaringan.');
  }
}

function reorderFast(paketId, depotId) {
  document.getElementById('order-depot-id').value = depotId;
  openOrderModal(paketId);
}

async function loadSellerOrders() {
  if (!AppState.token) return;
  const container = document.getElementById('seller-orders-container');
  try {
    const res = await fetch(`${API_BASE}/api/orders/merchant-orders`, {
      headers: { 'Authorization': `Bearer ${AppState.token}` }
    });
    const data = await res.json();
    if (data.success && data.data.length > 0) {
      document.getElementById('seller-stat-pending').textContent = `${data.data.filter(o => o.status_pengiriman !== 'selesai').length} Order`;
      container.innerHTML = data.data.map(order => `
        <div class="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 transition">
          <div class="space-y-1">
            <span class="font-bold text-slate-900 text-sm">${order.kode_transaksi}</span>
            <p class="text-xs text-slate-700">Pembeli: <strong>${order.nama_pembeli}</strong> (${order.telepon_pembeli})</p>
            <p class="text-xs text-slate-500">Layanan: ${order.nama_paket} | Qty: ${order.jumlah_galon} Galon [${order.tipe_galon === 'beli_galon_baru' ? 'Beli Baru' : 'Tukar'}]</p>
            <p class="text-[11px] text-slate-500">Slot: <strong>${order.slot_waktu || 'Pagi'}</strong> | Alamat: ${order.alamat_antar}</p>
          </div>
          <div class="flex items-center gap-3">
            <div class="text-right">
              <span class="text-sm font-bold text-slate-900 block">${formatRupiah(order.total_bayar)}</span>
              <span class="text-[11px] text-slate-500 uppercase">${order.status_bayar}</span>
            </div>
            <select onchange="updateOrderStatus(${order.id_transaksi}, this.value)" class="border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-semibold outline-none clickable-icon">
              <option value="menunggu" ${order.status_pengiriman === 'menunggu' ? 'selected' : ''}>Menunggu</option>
              <option value="diproses" ${order.status_pengiriman === 'diproses' ? 'selected' : ''}>Diproses</option>
              <option value="diantar" ${order.status_pengiriman === 'diantar' ? 'selected' : ''}>Sedang Diantar</option>
              <option value="selesai" ${order.status_pengiriman === 'selesai' ? 'selected' : ''}>Selesai Diterima</option>
            </select>
          </div>
        </div>
      `).join('');
    } else {
      container.innerHTML = `<div class="p-8 text-center text-slate-400 text-xs">Belum ada pesanan masuk ke depot Anda.</div>`;
    }
  } catch (e) {}
  lucide.createIcons();
}

function adjustStock(delta) {
  const stockEl = document.getElementById('seller-stat-stock');
  let current = parseInt(stockEl.textContent) || 180;
  current = Math.max(0, current + delta);
  stockEl.textContent = `${current} Galon`;
  alert(`Stok galon berhasil disesuaikan: ${current} Galon.`);
}

async function loadCourierTasks() {
  if (!AppState.token) return;
  const container = document.getElementById('courier-tasks-container');
  try {
    const res = await fetch(`${API_BASE}/api/orders/courier-tasks`, {
      headers: { 'Authorization': `Bearer ${AppState.token}` }
    });
    const data = await res.json();
    if (data.success && data.data.length > 0) {
      container.innerHTML = data.data.map(task => `
        <div class="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50 transition">
          <div class="space-y-1.5 flex-1">
            <div class="flex items-center gap-2">
              <span class="font-bold text-slate-900 text-base">${task.nama_pembeli}</span>
              <a href="tel:${task.telepon_pembeli}" title="Telepon Pembeli" class="text-xs text-brand-600 font-mono hover:underline flex items-center gap-1 clickable-icon">
                <i data-lucide="phone-call" class="w-3.5 h-3.5"></i> ${task.telepon_pembeli}
              </a>
              <span class="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded-full">Slot: ${task.slot_waktu || 'Pagi'}</span>
            </div>
            <p class="text-xs text-slate-700 font-semibold">${task.nama_paket} - ${task.jumlah_galon} Galon (${task.tipe_galon === 'beli_galon_baru' ? 'Beli Baru' : 'Tukar Galon'})</p>
            <p class="text-xs text-slate-600 bg-slate-100 p-2 rounded-xl">📍 <strong>Alamat Antar:</strong> ${task.alamat_antar}</p>
          </div>

          <div class="flex flex-col gap-2 items-end">
            <a href="https://www.google.com/maps/dir/?api=1&destination=${task.latitude_antar},${task.longitude_antar}" target="_blank" class="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-sm clickable-icon">
              <i data-lucide="navigation" class="w-4 h-4"></i> Rute Google Maps
            </a>
            <button onclick="confirmCourierDeliveryPrompt(${task.id_transaksi})" class="w-full sm:w-auto px-4 py-2 btn-primary text-xs flex items-center justify-center gap-1.5 shadow-sm clickable-icon">
              <i data-lucide="check-circle" class="w-4 h-4"></i> Serah Terima Selesai
            </button>
          </div>
        </div>
      `).join('');
    } else {
      container.innerHTML = `<div class="p-8 text-center text-slate-400 text-xs">Tidak ada tugas pengantaran galon yang perlu diantar saat ini. Kerja bagus!</div>`;
    }
  } catch (e) {}
  lucide.createIcons();
}

async function confirmCourierDeliveryPrompt(orderId) {
  const galonKosong = prompt('Berapa galon kosong yang berhasil diambil kembali dari rumah warga?', '1');
  if (galonKosong === null) return;

  try {
    const res = await fetch(`${API_BASE}/api/orders/${orderId}/courier-deliver`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${AppState.token}`
      },
      body: JSON.stringify({ galon_kosong_diambil: parseInt(galonKosong) || 0 })
    });
    const data = await res.json();
    alert(data.message);
    loadCourierTasks();
  } catch (e) {
    alert('Gagal konfirmasi kurir.');
  }
}

async function loadAdminAnalytics() {
  if (!AppState.token || AppState.currentUser?.role !== 'admin') return;
  try {
    const res = await fetch(`${API_BASE}/api/admin/analytics`, {
      headers: { 'Authorization': `Bearer ${AppState.token}` }
    });
    const data = await res.json();
    if (data.success) {
      const a = data.analytics;
      document.getElementById('kpi-sales').textContent = formatRupiah(a.total_sales);
      document.getElementById('kpi-orders').textContent = a.total_orders;
      document.getElementById('kpi-buyers').textContent = a.total_buyers;
      if (a.top_sellers && a.top_sellers.length > 0) {
        document.getElementById('kpi-top-seller').textContent = a.top_sellers[0].nama_depot;
      }

      const topPkgEl = document.getElementById('admin-top-packages');
      topPkgEl.innerHTML = a.top_volume_packages.map(p => `
        <div class="flex justify-between items-center p-2.5 bg-slate-50 rounded-xl border border-slate-200">
          <div>
            <strong class="text-slate-800 text-xs block">${p.nama_paket}</strong>
            <span class="text-slate-400 text-[10px]">${p.total_galon || p.total_order} Unit Dipesan</span>
          </div>
          <span class="font-bold text-emerald-600">${formatRupiah(p.total_omzet)}</span>
        </div>
      `).join('') || '<p class="text-slate-400 text-xs">Belum ada data transaksi.</p>';
    }

    const resDepots = await fetch(`${API_BASE}/api/admin/pending-depots`, {
      headers: { 'Authorization': `Bearer ${AppState.token}` }
    });
    const dataDepots = await resDepots.json();
    const pendingDepotContainer = document.getElementById('admin-pending-depots');
    if (dataDepots.success && dataDepots.data.length > 0) {
      pendingDepotContainer.innerHTML = dataDepots.data.map(d => `
        <div class="p-3 bg-amber-50 rounded-2xl border border-amber-200 space-y-2">
          <strong class="text-slate-900">${d.nama_depot}</strong>
          <p class="text-slate-500 text-[11px]">${d.alamat}, Kec. ${d.kecamatan}</p>
          <div class="flex gap-2 pt-1">
            <button onclick="verifyDepot(${d.id_depot}, 'verified')" class="px-3 py-1 bg-emerald-600 text-white rounded-lg font-bold text-xs clickable-icon">Terima</button>
            <button onclick="verifyDepot(${d.id_depot}, 'rejected')" class="px-3 py-1 bg-red-600 text-white rounded-lg font-bold text-xs clickable-icon">Tolak</button>
          </div>
        </div>
      `).join('');
    } else {
      pendingDepotContainer.innerHTML = `<p class="text-slate-400 text-xs">Tidak ada depot yang menunggu verifikasi.</p>`;
    }

    const resAudit = await fetch(`${API_BASE}/api/admin/all-orders`, {
      headers: { 'Authorization': `Bearer ${AppState.token}` }
    });
    const dataAudit = await resAudit.json();
    const auditContainer = document.getElementById('admin-audit-orders');
    if (dataAudit.success && dataAudit.data.length > 0) {
      auditContainer.innerHTML = dataAudit.data.map(t => `
        <div class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <strong class="text-slate-900">${t.kode_transaksi}</strong>
            <p class="text-slate-700">Pembeli: <strong>${t.nama_pembeli}</strong> | Total: <strong>${formatRupiah(t.total_bayar)}</strong></p>
            <span class="text-[10px] font-bold uppercase ${t.status_bayar === 'lunas' ? 'text-emerald-600' : 'text-amber-600'}">${t.status_bayar}</span>
          </div>
          <div class="flex items-center gap-2">
            ${t.bukti_transfer ? `<a href="${t.bukti_transfer}" target="_blank" class="px-3 py-1.5 bg-slate-100 text-slate-700 font-semibold rounded-lg text-xs clickable-icon">Periksa Struk</a>` : ''}
            ${t.status_bayar === 'menunggu_verifikasi' ? `
              <button onclick="verifyPayment(${t.id_transaksi}, 'lunas')" class="px-3 py-1.5 bg-emerald-600 text-white font-bold rounded-lg text-xs clickable-icon">Setujui</button>
              <button onclick="verifyPayment(${t.id_transaksi}, 'ditolak')" class="px-3 py-1.5 bg-red-600 text-white font-bold rounded-lg text-xs clickable-icon">Tolak</button>
            ` : ''}
          </div>
        </div>
      `).join('');
    }
  } catch (err) {}
  lucide.createIcons();
}

function scrollToAuditTable() {
  const el = document.getElementById('admin-audit-section');
  if (el) el.scrollIntoView({ behavior: 'smooth' });
}

function filterAuditOrders(status) {
  scrollToAuditTable();
  alert(`Menyaring transaksi dengan status: ${status.toUpperCase()}`);
}

async function verifyDepot(id, status) {
  try {
    const res = await fetch(`${API_BASE}/api/admin/verify-depot/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${AppState.token}` },
      body: JSON.stringify({ status })
    });
    const data = await res.json();
    alert(data.message);
    loadAdminAnalytics();
    loadDepots();
  } catch (e) {}
}

async function verifyPayment(id, status_bayar) {
  try {
    const res = await fetch(`${API_BASE}/api/admin/verify-payment/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${AppState.token}` },
      body: JSON.stringify({ status_bayar })
    });
    const data = await res.json();
    alert(data.message);
    loadAdminAnalytics();
  } catch (e) {}
}

// ========================================================
// 7. FITUR TAMBAHAN: LAPOR KRISIS, TRACEABILITY, & REVIEW
// ========================================================

function openLaporKrisisModal() {
  document.getElementById('lapor-krisis-modal').classList.remove('hidden');
  lucide.createIcons();
}

async function submitLaporKrisis(e) {
  e.preventDefault();
  const nama_pelapor = document.getElementById('lapor-nama').value;
  const no_telepon = document.getElementById('lapor-phone').value;
  const lokasi_nama = document.getElementById('lapor-lokasi').value;
  const kecamatan = document.getElementById('lapor-kecamatan').value;
  const kondisi_air = document.getElementById('lapor-kondisi').value;
  const deskripsi = document.getElementById('lapor-deskripsi').value;

  let lat = -1.8680;
  let lng = 106.1180;
  if (navigator.geolocation) {
    try {
      const pos = await new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej));
      lat = pos.coords.latitude;
      lng = pos.coords.longitude;
    } catch (err) {}
  }

  try {
    const res = await fetch(`${API_BASE}/api/geospatial/lapor-krisis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nama_pelapor, no_telepon, lokasi_nama, kecamatan, latitude: lat, longitude: lng, kondisi_air, deskripsi })
    });
    const data = await res.json();
    if (data.success) {
      closeModal('lapor-krisis-modal');
      alert(data.message);
      loadCitizenReports();
    }
  } catch (e) {
    alert('Gagal mengirim laporan.');
  }
}

function openTraceModal() {
  document.getElementById('trace-modal').classList.remove('hidden');
  lucide.createIcons();
}

function inspectTrace(batchCode) {
  document.getElementById('trace-code-input').value = batchCode;
  openTraceModal();
  verifyTraceBatch();
}

async function verifyTraceBatch() {
  const code = document.getElementById('trace-code-input').value.trim();
  if (!code) return;

  try {
    const res = await fetch(`${API_BASE}/api/orders/trace/${encodeURIComponent(code)}`);
    const data = await res.json();
    if (data.success) {
      const b = data.sertifikat_batch;
      document.getElementById('trace-depot-name').textContent = b.nama_depot;
      document.getElementById('trace-ph').textContent = b.hasil_uji_lab.ph.toFixed(2);
      document.getElementById('trace-tds').textContent = `${b.hasil_uji_lab.tds_ppm} ppm`;
      document.getElementById('trace-dinkes').textContent = b.izin_dinkes;
      document.getElementById('trace-halal').textContent = b.sertifikat_halal;
      document.getElementById('trace-lab').textContent = b.hasil_uji_lab.laboratorium;
    }
  } catch (e) {}
}

function openReviewModal(orderId) {
  document.getElementById('review-order-id').value = orderId;
  document.getElementById('review-modal').classList.remove('hidden');
  lucide.createIcons();
}

async function submitWaterReview(e) {
  e.preventDefault();
  const orderId = document.getElementById('review-order-id').value;
  const rating = document.getElementById('review-rating').value;
  const ulasan = document.getElementById('review-text').value;

  try {
    const res = await fetch(`${API_BASE}/api/orders/${orderId}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${AppState.token}`
      },
      body: JSON.stringify({ rating, ulasan })
    });
    const data = await res.json();
    if (data.success) {
      closeModal('review-modal');
      alert(data.message);
      loadBuyerOrders();
    }
  } catch (e) {
    alert('Gagal mengirim ulasan.');
  }
}

function openSurveiModal(jenis) {
  document.getElementById('survei-jenis').value = jenis === 'bor' ? 'bor_rumah' : 'filter_kolong';
  document.getElementById('survei-modal').classList.remove('hidden');
  lucide.createIcons();
}

async function submitSurveiBor(e) {
  e.preventDefault();
  const nama_pemohon = document.getElementById('survei-nama').value;
  const no_hp = document.getElementById('survei-phone').value;
  const jenis_layanan = document.getElementById('survei-jenis').value;
  const alamat_lengkap = document.getElementById('survei-alamat').value;

  try {
    const res = await fetch(`${API_BASE}/api/marketplace/survei-bor`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nama_pemohon, no_hp, jenis_layanan, alamat_lengkap })
    });
    const data = await res.json();
    if (data.success) {
      closeModal('survei-modal');
      alert(data.message);
    }
  } catch (e) {
    alert('Gagal mengirim permohonan survei.');
  }
}

// ========================================================
// 8. NAVIGASI TAB & MODAL HELPERS
// ========================================================

function showTab(tabName) {
  AppState.currentTab = tabName;
  const tabs = ['home', 'marketplace', 'shipping', 'buyer', 'seller', 'courier', 'admin'];
  tabs.forEach(t => {
    const el = document.getElementById(`tab-${t}`);
    if (el) {
      if (t === tabName) {
        el.classList.remove('hidden');
      } else {
        el.classList.add('hidden');
      }
    }
  });

  document.querySelectorAll('.mobile-nav-btn').forEach(b => b.classList.remove('text-brand-600'));

  if (tabName === 'home' && AppState.map) {
    setTimeout(() => AppState.map.invalidateSize(), 200);
  } else if (tabName === 'buyer') {
    loadBuyerOrders();
  } else if (tabName === 'seller') {
    loadSellerOrders();
  } else if (tabName === 'courier') {
    loadCourierTasks();
  } else if (tabName === 'admin') {
    loadAdminAnalytics();
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
  lucide.createIcons();
}

function handleMobileUserNav() {
  if (AppState.currentUser) {
    if (AppState.currentUser.role === 'admin') showTab('admin');
    else if (AppState.currentUser.role === 'penjual') showTab('seller');
    else if (AppState.currentUser.role === 'kurir') showTab('courier');
    else showTab('buyer');
  } else {
    openAuthModal('login');
  }
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.add('hidden');
}

window.onclick = function(event) {
  if (event.target.classList.contains('bg-slate-900/60')) {
    event.target.classList.add('hidden');
  }
};
