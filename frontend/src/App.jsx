import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowRight, BadgeCheck, Box, ChartNoAxesCombined, Droplets,
  FlaskConical, Heart, LogIn, LogOut, MapPin, Menu, MessageCircle, PackageCheck,
  Search, ShieldCheck, ShoppingBag, Store, TriangleAlert, Truck, X,
  LayoutDashboard, Users, Package, ShoppingCart, Bell, Settings, FileText, ChevronLeft
} from 'lucide-react';
import { CircleMarker, MapContainer, Popup, TileLayer, useMap, ZoomControl } from 'react-leaflet';
import { api, apiUrl, checkApiHealth } from './api';
import BuyerHighlights from './features/buyer/BuyerHighlights';
import OrderHistory from './features/buyer/OrderHistory';
import SellerSalesReport from './features/seller/SalesReport';
import AdminSalesReport from './features/admin/SalesReport';
import CrisisReport from './features/public/CrisisReport';
import WaterQuality from './features/public/WaterQuality';
import { optimizeProductImage } from './features/shared/image';

const money = (value) => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0
}).format(Number(value || 0));
const crisisColors = { berat: '#b34238', sedang: '#d28a2f', ringan: '#51826a' };
const hasValidCoordinates = (latitude, longitude) => latitude != null && longitude != null
  && latitude !== '' && longitude !== ''
  && Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude))
  && Number(latitude) >= -90 && Number(latitude) <= 90
  && Number(longitude) >= -180 && Number(longitude) <= 180;

const appBasePath = window.location.pathname === '/air_pasti' || window.location.pathname.startsWith('/air_pasti/')
  ? '/air_pasti'
  : '';
const appHomePath = appBasePath ? `${appBasePath}/` : '/';
const appPath = (path) => `${appBasePath}${path}`;
const marketplacePath = appPath('/marketplace');
const isMarketplacePath = (path) => path === marketplacePath || path === `${marketplacePath}/`;
const dashboardPaths = {
  admin: appPath('/admin'),
  penjual: appPath('/seller/dashboard'),
  pembeli: appPath('/buyer/dashboard'),
  kurir: appPath('/courier/dashboard')
};
const dashboardPathRoles = new Map(Object.entries(dashboardPaths).map(([role, path]) => [path, role]));
for (const [role, path] of Object.entries({
  admin: '/admin/dashboard',
  penjual: '/seller/dashboard',
  pembeli: '/buyer/dashboard',
  kurir: '/courier/dashboard'
})) {
  dashboardPathRoles.set(path, role);
  dashboardPathRoles.set(appPath(path), role);
}

function Button({ children, variant = 'primary', className = '', ...props }) {
  const styles = variant === 'secondary'
    ? 'border border-slate-200 bg-white text-prussian hover:bg-slate-50'
    : variant === 'quiet' ? 'text-muted hover:bg-water/60' : 'bg-prussian text-white hover:bg-[#1c4568]';
  return <button className={`focus-ring inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`} {...props}>{children}</button>;
}

function Panel({ children, className = '' }) {
  return <section className={`rounded-2xl border border-slate-200/80 bg-white p-5 shadow-panel sm:p-6 ${className}`}>{children}</section>;
}

function Field({ label, className = '', ...props }) {
  return <label className={`block space-y-1.5 text-sm font-medium text-slate-700 ${className}`}>
    <span>{label}</span>
    <input className="focus-ring w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 font-normal outline-none placeholder:text-slate-400" {...props} />
  </label>;
}

function productImageUrl(imageUrl) {
  if (!imageUrl) return null;
  return imageUrl.startsWith('/images/') ? `${appBasePath}${imageUrl}` : apiUrl(imageUrl);
}

function getProductImageUrl(product) {
  if (product.image_url) return productImageUrl(product.image_url);
  const details = `${product.category || ''} ${product.name || ''}`.toLowerCase();
  const image = /air-mineral/.test(details) ? 'air-mineral.svg'
    : /air-isi-ulang|isi ulang/.test(details) ? 'air-isi-ulang.svg'
      : /galon-kosong/.test(details) ? 'galon-kosong.svg'
        : /perlengkapan-depot|tutup galon|segel|keran|pompa/.test(details) ? 'perlengkapan-depot.svg'
          : /sumur|bor/.test(details) ? 'sumur-bor.svg'
            : /filter/.test(details) ? 'filter-air.svg'
              : /kemasan|botol|amdk/.test(details) ? 'air-kemasan.svg'
                : /bulan/.test(details) ? 'paket-bulanan.svg'
                  : /minggu|langganan/.test(details) ? 'paket-mingguan.svg'
                    : 'galon-isi-ulang.svg';
  return `${appBasePath}/images/products/${image}`;
}

function isDemoListing(product) {
  return product.seller_name?.includes('(Demo)') || product.name?.startsWith('[DEMO ');
}

function displayProductName(name) {
  return String(name || '')
    .replace(/^\s*\[DEMO[^\]]*\]\s*/i, '')
    .replace(/\s*\(Demo\)\s*$/i, '')
    .trim();
}

function displaySellerName(name) {
  return String(name || '').replace(/\s*\(Demo\)\s*$/i, '').trim();
}

function ProductImage({ product, className = '', loading = 'lazy' }) {
  const [failed, setFailed] = useState(false);
  const image = getProductImageUrl(product);
  const details = `${product.category || ''} ${product.name || ''}`.toLowerCase();
  const isService = /sumur|bor|tangki|pengiriman|langganan/.test(details);
  const FallbackIcon = /filter/.test(details) ? FlaskConical : isService ? Truck : Droplets;

  if (!image || failed) {
    return <div role="img" aria-label={`Gambar ${displayProductName(product.name)} belum tersedia`} className={`grid place-items-center bg-gradient-to-br from-sky-50 to-water/70 ${className}`}>
      <div className="flex flex-col items-center gap-2 text-aqua-600">
        <FallbackIcon size={42} strokeWidth={1.7} />
        <span className="text-xs font-semibold text-slate-500">Gambar belum tersedia</span>
      </div>
    </div>;
  }

  return <img
    src={image}
    alt={displayProductName(product.name)}
    loading={loading}
    decoding="async"
    width="800"
    height="800"
    className={`${className} ${isService ? 'object-cover' : 'object-contain'}`}
    onError={() => setFailed(true)}
  />;
}

function ProductDetailDialog({ product, user, onClose, onOrder, onWishlist, onChat }) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const price = Number(product.promo_price ?? product.price);
  const isDemoProduct = isDemoListing(product);
  const productName = displayProductName(product.name);
  const sellerName = displaySellerName(product.seller_name);
  const paymentLabels = {
    transfer_bank: 'Transfer bank',
    qris: 'QRIS',
    e_wallet: 'Dompet digital',
    cod: 'Bayar di tempat'
  };
  const deliveryLabel = {
    kurir_depot: 'Diantar kurir depot',
    ambil_di_depot: 'Ambil di depot',
    keduanya: 'Kurir atau ambil di depot'
  };

  return <div className="fixed inset-0 z-[1000] grid place-items-center overflow-y-auto bg-prussian/60 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section role="dialog" aria-modal="true" aria-labelledby="product-detail-title" className="relative my-auto grid max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white shadow-2xl md:grid-cols-2">
      <button onClick={onClose} className="focus-ring absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-white/95 text-prussian shadow-md" aria-label="Tutup detail produk"><X size={20} /></button>
      <div className="relative aspect-square bg-gradient-to-br from-sky-50 to-water md:min-h-[500px]">
        <ProductImage product={product} loading="eager" className="absolute inset-0 h-full w-full p-5" />
        <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold capitalize text-prussian shadow">{product.category?.replaceAll('-', ' ') || 'Produk air bersih'}</span>
      </div>
      <div className="flex flex-col p-5 sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-muted">Informasi produk</p>
        <h2 id="product-detail-title" className="mt-2 pr-7 text-2xl font-bold leading-tight text-prussian sm:text-3xl">{productName}</h2>
        <p className="mt-2 text-sm text-slate-500">{sellerName} · {product.kecamatan}</p>
        <div className="mt-5 flex flex-wrap items-end gap-3">
          <p className="text-3xl font-extrabold text-aqua-600">{money(price)}</p>
          {product.promo_price != null && Number(product.promo_price) < Number(product.price) && <p className="pb-1 text-sm text-slate-400 line-through">{money(product.price)}</p>}
          <span className="mb-1 rounded-full bg-amber-50 px-2.5 py-1 text-sm font-bold text-amber-700">★ {Number(product.rating || 0).toFixed(1)}</span>
        </div>
        {!isDemoProduct && <p className="mt-5 text-sm leading-6 text-slate-600">{product.description || 'Produk air bersih dari depot mitra AIR PASTI.'}</p>}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-sand p-3"><p className="text-xs text-slate-500">Ketersediaan</p><p className="mt-1 font-bold text-prussian">{Number(product.stock) > 0 ? `${product.stock} tersedia` : 'Stok habis'}</p></div>
          <div className="rounded-xl bg-sand p-3"><p className="text-xs text-slate-500">Satuan</p><p className="mt-1 font-bold capitalize text-prussian">{product.unit || 'per unit'}</p></div>
          {product.weight_gram > 0 && <div className="rounded-xl bg-sand p-3"><p className="text-xs text-slate-500">Perkiraan berat</p><p className="mt-1 font-bold text-prussian">{Number(product.weight_gram).toLocaleString('id-ID')} gram</p></div>}
          <div className="rounded-xl bg-sand p-3"><p className="text-xs text-slate-500">Toko</p><p className="mt-1 flex items-center gap-1.5 font-bold text-prussian">{isDemoProduct ? sellerName : <><BadgeCheck size={15} className="text-emerald-600" /> Mitra terverifikasi</>}</p></div>
        </div>
        <div className="mt-4 space-y-3 rounded-xl border border-slate-100 p-4">
          <div className="flex items-start gap-2 text-sm text-slate-600"><Truck size={17} className="mt-0.5 shrink-0 text-muted" /><span>{deliveryLabel[product.delivery_mode] || 'Kurir atau ambil di depot'}</span></div>
          <div className="flex items-start gap-2 text-sm text-slate-600"><BadgeCheck size={17} className="mt-0.5 shrink-0 text-muted" /><span>{String(product.payment_methods || '').split(',').filter(Boolean).map((method) => paymentLabels[method] || method).join(' · ') || 'Metode pembayaran dikonfirmasi saat pemesanan'}</span></div>
        </div>
        <div className="mt-auto grid gap-2 pt-5 sm:grid-cols-[1fr_auto_auto]">
          <Button className="min-h-12 bg-aqua-600 text-prussian hover:bg-aqua-500" disabled={Number(product.stock) < 1} onClick={() => onOrder(product)}><ShoppingBag size={17} />Pesan produk</Button>
          {user?.role === 'pembeli' && <>
            <Button variant="secondary" className="min-h-12" aria-label="Simpan produk ke wishlist" onClick={() => onWishlist(product)}><Heart size={17} /></Button>
            <Button variant="secondary" className="min-h-12" onClick={() => onChat(product)}><MessageCircle size={17} />Chat</Button>
          </>}
        </div>
      </div>
    </section>
  </div>;
}

function LocationMarker({ markerKey, position, color, radius, selectedKey, onSelect, title, children }) {
  const markerRef = useRef(null);
  const map = useMap();
  const selected = selectedKey === markerKey;
  const [latitude, longitude] = position;

  useEffect(() => {
    if (!selected) return;
    map.flyTo([latitude, longitude], Math.max(map.getZoom(), 13), { duration: 0.6 });
    markerRef.current?.openPopup();
  }, [latitude, longitude, map, selected]);

  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${position[0]},${position[1]}`;
  return <CircleMarker
    ref={markerRef}
    center={position}
    radius={selected ? radius + 3 : radius}
    pathOptions={{ color, fillOpacity: 0.85, weight: selected ? 4 : 2 }}
    eventHandlers={{ click: () => onSelect({ key: markerKey, position, title }) }}
  >
    <Popup>
      <div className="min-w-40 space-y-1">
        <div className="font-bold text-prussian">{children}</div>
        <a href={mapUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-9 items-center gap-1 font-semibold text-sky-700 underline">
          <MapPin size={14} /> Buka lokasi di Google Maps
        </a>
      </div>
    </Popup>
  </CircleMarker>;
}

function MapView({ crisis, sources, depots, selectedKey, onSelectLocation }) {
  return <div id="air-pasti-map" className="relative h-[380px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 sm:h-[420px] lg:h-[460px]">
    <MapContainer
      center={[-2.16, 106.10]}
      zoom={9}
      minZoom={7}
      maxZoom={18}
      scrollWheelZoom={false}
      zoomControl={false}
      className="h-full w-full"
    >
      <ZoomControl position="topleft" />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {crisis.filter((point) => hasValidCoordinates(point.latitude, point.longitude)).map((point) => {
        const position = [Number(point.latitude), Number(point.longitude)];
        return <LocationMarker key={`crisis-${point.id_titik}`} markerKey={`crisis-${point.id_titik}`} position={position} radius={9} color={crisisColors[point.tingkat_krisis] || '#ef4444'} selectedKey={selectedKey} onSelect={onSelectLocation} title={point.nama_lokasi}>
          <>{point.nama_lokasi}<br />Krisis {point.tingkat_krisis}<br />{point.kecamatan}, {point.kabupaten || 'Bangka'}{point.jumlah_rumah_terdampak ? <><br />{Number(point.jumlah_rumah_terdampak).toLocaleString('id-ID')} rumah terdampak</> : null}{point.keterangan ? <><br />{point.keterangan}</> : null}</>
        </LocationMarker>;
      })}
      {sources.filter((point) => hasValidCoordinates(point.latitude, point.longitude)).map((point) => {
        const position = [Number(point.latitude), Number(point.longitude)];
        return <LocationMarker key={`source-${point.id_sumber}`} markerKey={`source-${point.id_sumber}`} position={position} radius={7} color="#087eaa" selectedKey={selectedKey} onSelect={onSelectLocation} title={point.nama_sumber || point.jenis}>
          <>{point.nama_sumber || point.jenis}<br />{point.jenis} · {point.kualitas_air || 'kualitas belum dicatat'}{point.kedalaman_meter ? <><br />Kedalaman {point.kedalaman_meter} m</> : null}</>
        </LocationMarker>;
      })}
      {depots.filter((point) => hasValidCoordinates(point.latitude, point.longitude)).map((point) => {
        const position = [Number(point.latitude), Number(point.longitude)];
        return <LocationMarker key={`depot-${point.id_depot}`} markerKey={`depot-${point.id_depot}`} position={position} radius={8} color="#059669" selectedKey={selectedKey} onSelect={onSelectLocation} title={point.nama_depot}>
          <>{point.nama_depot}<br />{point.alamat}<br />{point.kecamatan}{point.phone_number ? <><br />Tel. {point.phone_number}</> : null}</>
        </LocationMarker>;
      })}
    </MapContainer>
    <div className="pointer-events-none absolute bottom-3 left-3 z-[500] flex flex-wrap gap-1.5 rounded-xl border border-white/80 bg-white/95 px-3 py-2 shadow-md backdrop-blur">
      <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600"><i className="h-2.5 w-2.5 rounded-full bg-red-500"></i>Krisis</span>
      <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600"><i className="h-2.5 w-2.5 rounded-full bg-sky-600"></i>Sumber</span>
      <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600"><i className="h-2.5 w-2.5 rounded-full bg-emerald-600"></i>Depot</span>
    </div>
  </div>;
}

function TurnstileWidget({ siteKey, resetKey, onToken, onError }) {
  const containerRef = useRef(null);
  const onTokenRef = useRef(onToken);
  const onErrorRef = useRef(onError);

  useEffect(() => { onTokenRef.current = onToken; }, [onToken]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);

  useEffect(() => {
    let active = true;
    let widgetId = null;
    let script = null;
    const handleScriptError = () => {
      onErrorRef.current('Layanan CAPTCHA gagal dimuat. Periksa koneksi internet lalu coba lagi.');
      script?.remove();
    };

    const renderWidget = () => {
      if (!active || !window.turnstile || !containerRef.current) return;
      try {
        widgetId = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          size: 'flexible',
          callback: (token) => onTokenRef.current(token),
          'expired-callback': () => onTokenRef.current(''),
          'error-callback': () => {
            onTokenRef.current('');
            onErrorRef.current('Verifikasi CAPTCHA gagal. Silakan coba lagi.')
          }
        });
      } catch {
        onErrorRef.current('Widget CAPTCHA gagal dimuat. Silakan coba lagi.')
      }
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      script = document.querySelector('script[data-air-pasti-turnstile]');
      if (!script) {
        script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.dataset.airPastiTurnstile = 'true';
        document.head.appendChild(script);
      }
      script.addEventListener('load', renderWidget);
      script.addEventListener('error', handleScriptError, { once: true });
    }

    return () => {
      active = false;
      script?.removeEventListener('load', renderWidget);
      script?.removeEventListener('error', handleScriptError);
      if (widgetId !== null && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, [siteKey, resetKey]);

  return <div ref={containerRef} className="min-w-0 max-w-full" aria-label="Verifikasi Cloudflare Turnstile" />;
}

function AuthDialog({ onClose, onSignedIn }) {
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState('pembeli');
  const [captcha, setCaptcha] = useState(null);
  const [captchaToken, setCaptchaToken] = useState('');
  const [captchaVersion, setCaptchaVersion] = useState(0);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const refreshCaptcha = useCallback(async () => {
    setCaptcha(null);
    setCaptchaToken('');
    setAnswer('');
    try {
      setCaptcha(await api('/auth/captcha'));
      setCaptchaVersion((version) => version + 1);
    }
    catch (e) { setError(e.message); }
  }, []);
  useEffect(() => {
    refreshCaptcha();
  }, [refreshCaptcha]);
  useEffect(() => {
    if (captcha?.provider !== 'math') return undefined;
    const timer = window.setInterval(refreshCaptcha, 90 * 1000);
    return () => window.clearInterval(timer);
  }, [captcha?.provider, refreshCaptcha]);

  async function submit(event) {
    event.preventDefault();
    if (!captcha || (captcha.provider === 'turnstile' && !captchaToken)) {
      setError('Selesaikan verifikasi CAPTCHA sebelum melanjutkan.');
      return;
    }
    setBusy(true);
    setError('');
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const captchaPayload = captcha.provider === 'turnstile'
        ? { turnstileToken: captchaToken, website: form.website }
        : {
          website: form.website,
          humanConfirmed: form.humanConfirmed === 'true',
          captchaId: captcha.captchaId,
          captchaAnswer: answer
        };
      const payload = mode === 'login'
        ? { identifier: form.identifier, password: form.password, ...captchaPayload }
        : {
          ...form,
          role,
          available_schedules: role === 'kurir'
            ? [...new FormData(event.currentTarget).getAll('available_schedules')]
            : undefined,
          ...captchaPayload
        };
      const result = await api(`/auth/${mode}`, { method: 'POST', body: JSON.stringify(payload) });
      localStorage.setItem('air_pasti_token', result.token);
      onSignedIn(result.user, { mode, message: result.message });
      onClose();
    } catch (e) {
      setError(e.message);
      refreshCaptcha();
    } finally { setBusy(false); }
  }

  return <div className="fixed inset-0 z-[1000] grid place-items-center bg-prussian/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <Panel className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto p-6 sm:p-8">
      <button onClick={onClose} className="focus-ring absolute right-4 top-4 rounded-lg p-2 text-muted" aria-label="Tutup"><X size={19} /></button>
      <p className="text-xs font-bold uppercase tracking-[.18em] text-muted">Akses AIR PASTI</p>
      <h2 className="mt-2 text-2xl font-bold text-prussian">{mode === 'login' ? 'Masuk ke akun' : 'Daftar akun baru'}</h2>
      <p className="mt-2 text-sm text-slate-500">{mode === 'register' ? 'Gabung Bersama AIR PASTI — pilih jenis akun yang sesuai.' : 'Akun admin dibuat melalui mekanisme khusus.'}</p>
      <form className="mt-6 space-y-4" onSubmit={submit}>
        <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
          <input name="website" tabIndex="-1" autoComplete="off" />
        </div>
        {mode === 'register' && <div className="grid gap-2 sm:grid-cols-2">
          {[
            ['pembeli', 'Pembeli', 'Belanja produk dan pesan antar'],
            ['penjual', 'Penjual / Depot', 'Kelola produk dan pesanan'],
            ['kurir', 'Kurir Mitra', 'Terima tugas pengantaran'],
            ['admin', 'Admin', 'Akses khusus — tidak tersedia untuk pendaftaran publik']
          ].map(([value, title, description]) => <button type="button" key={value} disabled={value === 'admin'} onClick={() => setRole(value)} className={`rounded-xl border p-3 text-left ${role === value ? 'border-sky-500 bg-sky-50 ring-2 ring-sky-100' : 'border-slate-200 bg-white'} ${value === 'admin' ? 'cursor-not-allowed opacity-60' : 'hover:border-sky-300'}`}><b className="block text-sm text-prussian">{title}</b><span className="mt-1 block text-xs text-slate-500">{description}</span></button>)}
        </div>}
        {mode === 'login' ? <>
          <Field label="Email atau nomor telepon" name="identifier" autoComplete="username" required />
          <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        </> : <>
          <Field label="Nama lengkap" name="full_name" autoComplete="name" required />
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Nomor telepon" name="phone_number" autoComplete="tel" required /><Field label="Email" name="email" type="email" autoComplete="email" required /></div>
          <Field label="Password (minimal 8 karakter)" name="password" type="password" minLength="8" autoComplete="new-password" required />
          <Field label="Konfirmasi password" name="password_confirmation" type="password" minLength="8" autoComplete="new-password" required />
          <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Jenis akun</span><select className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5" value={role} onChange={(e) => setRole(e.target.value)}><option value="pembeli">Pembeli</option><option value="penjual">Penjual / pemilik depot</option><option value="kurir">Kurir / mitra pengantaran</option></select></label>
          {role === 'pembeli' && <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Alamat pengiriman</span><textarea name="address" required rows="2" placeholder="Alamat lengkap" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5" /></label>}
          {role === 'penjual' && <div className="space-y-3 rounded-xl bg-alabaster p-4">
            <Field label="Nama depot" name="depot_name" required /><Field label="Alamat depot" name="address" required />
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Provinsi" name="provinsi" /><Field label="Kabupaten/kota" name="kabupaten_kota" /></div>
            <div className="grid gap-3 sm:grid-cols-3"><Field label="Kecamatan" name="kecamatan" required /><Field label="Kelurahan/desa" name="kelurahan" /><Field label="Kode pos" name="kode_pos" /></div>
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Nomor telepon depot" name="nomor_telepon_depot" /><Field label="Deskripsi depot" name="deskripsi" /></div>
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Latitude" name="latitude" type="number" step="any" required /><Field label="Longitude" name="longitude" type="number" step="any" required /></div>
            <Field label="Izin Dinkes (opsional)" name="izin_dinkes" /><Field label="Sertifikat halal (opsional)" name="sertifikat_halal" />
          </div>}
          {role === 'kurir' && <div className="space-y-3 rounded-xl bg-alabaster p-4">
            <Field label="Alamat tempat tinggal" name="courier_address" required />
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Provinsi" name="provinsi" /><Field label="Kabupaten/kota" name="kabupaten_kota" /></div>
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Kecamatan" name="kecamatan" /><Field label="Kelurahan/desa" name="kelurahan" /></div>
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Latitude GPS" name="latitude" type="number" step="any" /><Field label="Longitude GPS" name="longitude" type="number" step="any" /></div>
            <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Jenis kendaraan</span><select name="vehicle_type" required className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5"><option value="motor">Sepeda motor</option><option value="mobil">Mobil</option><option value="angkut">Kendaraan angkut lainnya</option></select></label>
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Merek kendaraan" name="vehicle_brand" /><Field label="Nomor polisi" name="vehicle_plate" /></div>
            <div className="grid gap-3 sm:grid-cols-2"><Field label="Kapasitas angkut" name="vehicle_capacity" /><Field label="Radius pengantaran (km)" name="delivery_radius_km" type="number" min="1" defaultValue="10" /></div>
            <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Jenis pekerjaan</span><select name="work_type" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5"><option value="fleksibel">Waktu fleksibel</option><option value="sampingan">Pekerjaan sampingan</option><option value="paruh_waktu">Paruh waktu</option><option value="jadwal">Waktu dengan jadwal tertentu</option></select></label>
            <fieldset className="grid grid-cols-2 gap-2 text-sm"><legend className="mb-2 font-medium text-slate-700">Ketersediaan waktu</legend>{['Pagi','Siang','Sore','Malam','Fleksibel'].map((time) => <label key={time} className="flex items-center gap-2"><input type="checkbox" name="available_schedules" value={time} className="h-4 w-4" />{time}</label>)}</fieldset>
          </div>}
        </>}
        <div className="min-w-0 rounded-xl bg-alabaster p-3">
          {captcha?.provider === 'turnstile' ? <>
            <TurnstileWidget
              key={captchaVersion}
              siteKey={captcha.siteKey}
              resetKey={captchaVersion}
              onToken={setCaptchaToken}
              onError={setError}
            />
            <p className="mt-2 text-[11px] text-slate-500">Verifikasi dilindungi Cloudflare Turnstile.</p>
            <Button type="button" variant="secondary" className="mt-2 px-3" onClick={refreshCaptcha}>Muat ulang verifikasi</Button>
          </> : captcha?.svg ? <div className="flex flex-wrap items-center gap-3">
            <img src={captcha.svg} alt={`Tantangan ${captcha.question}`} width="140" height="40" className="h-10 w-[140px] rounded-md border border-slate-200 bg-white" />
            <label className="min-w-0 flex-1 text-xs text-slate-600">Jawab tantangan<input aria-label="Jawaban captcha" inputMode="numeric" autoComplete="off" className="focus-ring mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" value={answer} onChange={(e) => setAnswer(e.target.value)} required /></label>
            <Button type="button" variant="secondary" className="px-3" onClick={refreshCaptcha} aria-label="Ganti tantangan captcha">Ganti</Button>
            <p className="w-full text-[11px] text-slate-500">Tantangan otomatis diperbarui setiap 90 detik.</p>
          </div> : <span className="grid h-16 place-items-center text-xs text-slate-500">Memuat verifikasi...</span>}
        </div>
        {captcha?.provider !== 'turnstile' && <label className="flex items-center gap-2 text-sm text-slate-700"><input name="humanConfirmed" type="checkbox" value="true" required className="h-4 w-4 accent-prussian" />Saya manusia dan bukan robot</label>}
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy || !captcha || (captcha.provider === 'turnstile' && !captchaToken)}>{busy ? 'Memproses...' : mode === 'login' ? 'Masuk' : 'Buat akun'}</Button>
      </form>
      <button className="mt-4 w-full text-center text-sm font-semibold text-muted hover:text-prussian" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); refreshCaptcha(); }}>{mode === 'login' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk'}</button>
    </Panel>
  </div>;
}

function ProductCard({ product, user, onOrder, onChat, onOpenDetails, onWishlist, onAddCart }) {
  const price = product.promo_price == null ? product.price : product.promo_price;
  const isDemoProduct = isDemoListing(product);
  const productName = displayProductName(product.name);
  const sellerName = displaySellerName(product.seller_name);
  return <article className="group flex overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_6px_20px_rgba(15,42,67,.06)] transition duration-200 hover:-translate-y-1 hover:border-sky-200 hover:shadow-[0_12px_28px_rgba(15,42,67,.12)]">
    <div className="flex w-full flex-col">
    <button type="button" onClick={() => onOpenDetails(product)} aria-label={`Lihat detail ${productName}`} className="focus-ring relative block aspect-square w-full overflow-hidden bg-gradient-to-br from-sky-50 to-water/70 text-left">
      <ProductImage product={product} className="h-full w-full p-3 transition duration-300 group-hover:scale-105" />
      <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-prussian shadow-sm">{product.category || 'Produk air'}</span>
      {product.promo_price != null && Number(product.promo_price) < Number(product.price) && <span className="absolute right-3 top-3 rounded-full bg-red-500 px-2 py-1 text-[10px] font-bold text-white">HEMAT</span>}
      {user?.role === 'pembeli' && <span role="button" tabIndex={0} onClick={(event) => { event.stopPropagation(); onWishlist(product); }} onKeyDown={(event) => { if (event.key === 'Enter') { event.stopPropagation(); onWishlist(product); } }} className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-white/95 text-prussian shadow-md transition hover:scale-105 hover:text-red-500" aria-label={`Simpan ${productName}`}><Heart size={17} /></span>}
    </button>
    <div className="flex flex-1 flex-col p-4">
      <div className="flex items-start justify-between gap-2"><button type="button" onClick={() => onOpenDetails(product)} className="focus-ring rounded text-left font-bold leading-snug text-prussian hover:text-aqua-600">{productName}</button>{!isDemoProduct && <BadgeCheck size={18} className="shrink-0 text-emerald-700" aria-label="Depot terverifikasi" />}</div>
      <p className="mt-1 text-sm text-slate-500">{sellerName} · {product.kecamatan}</p>
      {!isDemoProduct && <p className="mt-3 line-clamp-2 min-h-10 text-sm text-slate-600">{product.description || 'Produk air bersih dari depot mitra Bangka.'}</p>}
      <button type="button" onClick={() => onOpenDetails(product)} className="focus-ring mt-2 inline-flex w-fit items-center gap-1 text-xs font-bold text-aqua-600 hover:text-prussian">Lihat detail <ArrowRight size={14} /></button>
      <div className="mt-auto pt-4"><div className="flex items-end justify-between gap-2"><div><p className="text-xl font-bold text-aqua-600">{money(price)}</p>{product.promo_price != null && Number(product.promo_price) < Number(product.price) && <p className="-mt-1 text-[11px] text-slate-400 line-through">{money(product.price)}</p>}<p className="mt-1 text-xs text-slate-500">{product.unit} · stok {product.stock}</p>{Number(product.sold_quantity) > 0 && <p className="mt-0.5 text-[11px] font-semibold text-slate-500">{Number(product.sold_quantity).toLocaleString('id-ID')} terjual</p>}</div>{Number(product.rating) > 0 ? <span className="rounded-full bg-amber-50 px-2 py-1 text-sm font-semibold text-amber-700">★ {Number(product.rating).toFixed(1)}</span> : <span className="text-[11px] text-slate-400">Belum ada ulasan</span>}</div>
      <div className="mt-3 grid grid-cols-2 gap-2"><Button onClick={() => onOrder(product)} disabled={product.stock < 1} className="bg-aqua-600 text-prussian hover:bg-aqua-500"><ShoppingBag size={16} />Pesan</Button><Button variant="secondary" onClick={() => onAddCart(product)} disabled={product.stock < 1}><ShoppingBag size={16} />Keranjang</Button></div>{user?.role === 'pembeli' && <Button variant="quiet" className="mt-2 w-full" onClick={() => onChat(product)}><MessageCircle size={16} />Chat penjual</Button>}</div>
    </div>
    </div>
  </article>;
}

function Stat({ icon: Icon, label, value, note }) {
  return <Panel className="p-5"><div className="flex items-start justify-between"><p className="text-sm font-medium text-muted">{label}</p><Icon size={19} className="text-muted" /></div><p className="mt-3 text-2xl font-bold tracking-tight text-prussian">{value}</p>{note && <p className="mt-1 text-xs text-slate-500">{note}</p>}</Panel>;
}

function ChatDialog({ target, onClose, setNotice }) {
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const loadMessages = useCallback(async () => {
    try { const result = await api(`/app/chat/${target.id_user}`); setMessages(result.data || []); setError(''); }
    catch (e) { setError(e.message); }
  }, [target.id_user]);
  useEffect(() => { loadMessages(); }, [loadMessages]);
  async function send(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const message = new FormData(form).get('message');
    setBusy(true);
    try {
      await api(`/app/chat/${target.id_user}`, { method: 'POST', body: JSON.stringify({ message }) });
      form.reset();
      await loadMessages();
    } catch (e) { setNotice(e.message); }
    finally { setBusy(false); }
  }
  return <div className="fixed inset-0 z-[1000] grid place-items-center bg-prussian/50 p-4">
    <Panel className="relative flex max-h-[85vh] w-full max-w-lg flex-col">
      <button onClick={onClose} className="absolute right-4 top-4 rounded-lg p-2 text-muted" aria-label="Tutup"><X size={19} /></button>
      <h2 className="text-xl font-bold text-prussian">Chat · {target.name}</h2>
      <div className="mt-4 min-h-40 flex-1 space-y-2 overflow-y-auto rounded-xl bg-alabaster p-3">
        {messages.map((message) => <p key={message.id_message} className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${Number(message.sender_id) === Number(target.currentUserId) ? 'ml-auto bg-prussian text-white' : 'bg-white text-slate-700'}`}>{message.message}<span className="mt-1 block text-[10px] opacity-70">{new Date(message.created_at).toLocaleString('id-ID')}</span></p>)}
        {!messages.length && !error && <p className="text-sm text-slate-500">Belum ada pesan. Mulai percakapan dengan penjual/pembeli.</p>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={send}><input name="message" maxLength="2000" required placeholder="Tulis pesan..." className="focus-ring min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5" /><Button disabled={busy}><MessageCircle size={16} />Kirim</Button></form>
    </Panel>
  </div>;
}

function BuyerOrderFeedback({ order, refresh, setNotice }) {
  const [busy, setBusy] = useState(false);
  if (order.status_pengiriman !== 'selesai') return null;
  return <div className="mt-2 grid gap-2 sm:grid-cols-2">
    <form className="space-y-2 rounded-xl bg-alabaster p-3" onSubmit={async (event) => {
      event.preventDefault(); setBusy(true);
      const form = new FormData(event.currentTarget);
      try { await api(`/app/orders/${order.id_transaksi}/reviews`, { method: 'POST', body: JSON.stringify({ rating: Number(form.get('rating')), review: form.get('review') }) }); setNotice('Ulasan berhasil dikirim.'); event.currentTarget.reset(); }
      catch (e) { setNotice(e.message); } finally { setBusy(false); }
    }}>
      <p className="text-sm font-semibold text-prussian">Nilai pesanan</p>
      <div className="flex gap-2"><select name="rating" className="focus-ring rounded-lg border border-slate-200 bg-white px-2" defaultValue="5"><option value="5">5 ★</option><option value="4">4 ★</option><option value="3">3 ★</option><option value="2">2 ★</option><option value="1">1 ★</option></select><input name="review" maxLength="2000" placeholder="Ulasan (opsional)" className="focus-ring min-w-0 flex-1 rounded-lg border border-slate-200 px-2 py-1.5" /></div>
      <Button disabled={busy} className="px-3 py-1.5 text-xs">Kirim ulasan</Button>
    </form>
    <form className="space-y-2 rounded-xl bg-alabaster p-3" onSubmit={async (event) => {
      event.preventDefault(); setBusy(true);
      const form = new FormData(event.currentTarget);
      try { await api(`/app/orders/${order.id_transaksi}/returns`, { method: 'POST', body: JSON.stringify({ reason: form.get('reason'), description: form.get('description') }) }); setNotice('Pengajuan retur dikirim untuk ditinjau admin.'); event.currentTarget.reset(); await refresh(); }
      catch (e) { setNotice(e.message); } finally { setBusy(false); }
    }}>
      <p className="text-sm font-semibold text-prussian">Ajukan retur / komplain</p>
      <div className="flex gap-2"><select name="reason" className="focus-ring rounded-lg border border-slate-200 bg-white px-2"><option>Barang rusak</option><option>Tidak sesuai pesanan</option><option>Kualitas tidak sesuai</option><option>Lainnya</option></select><input name="description" required maxLength="2000" placeholder="Jelaskan masalah" className="focus-ring min-w-0 flex-1 rounded-lg border border-slate-200 px-2 py-1.5" /></div>
      <Button disabled={busy} variant="secondary" className="px-3 py-1.5 text-xs">Kirim pengajuan</Button>
    </form>
  </div>;
}

function AddressManager({ setNotice }) {
  const [addresses, setAddresses] = useState([]);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(async () => {
    try { const result = await api('/app/addresses'); setAddresses(result.data || []); }
    catch (e) { setNotice(e.message); }
  }, [setNotice]);
  useEffect(() => { refresh(); }, [refresh]);
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await api('/app/addresses', { method: 'POST', body: JSON.stringify({ ...form, latitude: Number(form.latitude), longitude: Number(form.longitude), is_default: form.is_default === 'on' }) });
      event.currentTarget.reset();
      setNotice('Alamat pengiriman tersimpan.');
      await refresh();
    } catch (e) { setNotice(e.message); }
    finally { setBusy(false); }
  }
  return <Panel><h3 className="text-lg font-bold text-prussian">Alamat pengiriman</h3>
    <div className="mt-3 space-y-2">{addresses.map((address) => <p key={address.id_address} className="rounded-lg bg-alabaster p-3 text-sm"><b>{address.label}{address.is_default ? ' · Utama' : ''}</b> — {address.recipient_name}, {address.address}, {address.kecamatan}</p>)}</div>
    <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={save}>
      <Field label="Label alamat" name="label" defaultValue="Rumah" required /><Field label="Nama penerima" name="recipient_name" required />
      <Field label="Telepon" name="phone_number" required /><Field label="Kecamatan" name="kecamatan" required />
      <label className="space-y-1.5 text-sm font-medium text-slate-700 sm:col-span-2"><span>Alamat lengkap</span><textarea name="address" required rows="2" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-normal" /></label>
      <Field label="Latitude" name="latitude" type="number" step="any" required /><Field label="Longitude" name="longitude" type="number" step="any" required />
      <label className="flex items-center gap-2 text-sm text-slate-600"><input name="is_default" type="checkbox" /> Jadikan alamat utama</label>
      <div className="sm:col-span-2"><Button disabled={busy}>Simpan alamat</Button></div>
    </form>
  </Panel>;
}

function CheckoutDialog({ product, addresses, onClose, onSubmit }) {
  return <div className="fixed inset-0 z-[1000] grid place-items-center overflow-y-auto bg-prussian/50 p-4">
    <Panel className="relative my-auto w-full max-w-lg p-6">
      <button onClick={onClose} className="absolute right-4 top-4 rounded-lg p-2 text-muted" aria-label="Tutup"><X size={19} /></button>
      <p className="text-xs font-bold uppercase tracking-wider text-muted">Checkout</p>
      <h2 className="mt-1 text-2xl font-bold text-prussian">{displayProductName(product.name)}</h2>
      <p className="mt-1 text-sm text-slate-500">{displaySellerName(product.seller_name)} · {money(product.promo_price ?? product.price)}</p>
      <form className="mt-5 space-y-3" onSubmit={onSubmit}>
        <Field label="Jumlah" name="quantity" type="number" min="1" max={product.stock} defaultValue="1" required />
        <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Metode pengiriman</span>
          <select name="delivery_method" defaultValue={product.delivery_mode === 'ambil_di_depot' ? 'ambil_di_depot' : 'kurir_depot'} className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5">
            {product.delivery_mode !== 'ambil_di_depot' && <option value="kurir_depot">Kurir depot</option>}
            {product.delivery_mode !== 'kurir_depot' && <option value="ambil_di_depot">Ambil di depot</option>}
          </select>
        </label>
        {addresses.length > 0 && <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Gunakan alamat tersimpan</span>
          <select name="id_address" defaultValue="" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5">
            <option value="">Masukkan alamat secara manual</option>
            {addresses.map((address) => <option key={address.id_address} value={address.id_address}>{address.label} · {address.address}, {address.kecamatan}</option>)}
          </select>
        </label>}
        <Field label="Alamat pengiriman (jika tidak memilih alamat tersimpan)" name="address" placeholder="Jalan, nomor rumah, kelurahan" />
        <div className="grid grid-cols-2 gap-3"><Field label="Latitude pengiriman" name="latitude" type="number" step="any" defaultValue="-1.8700" /><Field label="Longitude pengiriman" name="longitude" type="number" step="any" defaultValue="106.1200" /></div>
        <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Pembayaran</span>
          <select name="payment_method" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5">
            {String(product.payment_methods).split(',').map((method) => <option key={method} value={method}>{({ transfer_bank: 'Transfer bank', qris: 'QRIS', e_wallet: 'Dompet digital', cod: 'COD' })[method]}</option>)}
          </select>
        </label>
        <Field label="Kode voucher (opsional)" name="voucher_code" />
        <label className="block text-sm font-medium text-slate-700">Bukti pembayaran (JPG/PNG/WebP, maks 2 MB; wajib selain COD)<input name="proof" type="file" accept="image/png,image/jpeg,image/webp" className="mt-1.5 block w-full text-sm" /></label>
        <p className="rounded-lg bg-water/50 p-3 text-xs leading-5 text-prussian">Ongkir dihitung berdasarkan jarak dan radius depot. Transfer/QRIS/dompet digital perlu unggah bukti untuk diverifikasi.</p>
        <Button type="submit" className="w-full"><Truck size={16} />Buat pesanan</Button>
      </form>
    </Panel>
  </div>;
}

function AdminDataTable({ columns, rows, emptyMessage = 'Tidak ada data.' }) {
  return <div className="overflow-x-auto">
    <table className="w-full min-w-[760px] text-left text-sm">
      <thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500">{columns.map((column) => <th key={column.label} className="py-3 pr-4">{column.label}</th>)}</tr></thead>
      <tbody className="divide-y divide-slate-100">{rows.map((row, index) => <tr key={row.id_activity || row.id_user || row.id_depot || row.id_product || row.id_transaksi || row.id_job || row.id_laporan || row.name || row.nama_paket || row.day || index}>
        {columns.map((column) => <td key={column.label} className="py-3 pr-4 align-top">{column.render(row)}</td>)}
      </tr>)}</tbody>
    </table>
    {!rows.length && <p className="py-8 text-center text-sm text-slate-500">{emptyMessage}</p>}
  </div>;
}

function AdminSectionView({
  section, data, loading, error, setNotice, refreshSection, setSection,
  busy, updateDepotStatus, updateProduct, updatePayment, updateCrisisReport,
  productCategory, setProductCategory, analyticsDraft, setAnalyticsDraft,
  applyAnalyticsRange, clearAnalyticsRange
}) {
  const [selectedMapLocation, setSelectedMapLocation] = useState(null);
  if (section === 'verification') return <div className="space-y-5">
    <PendingDepotPanel setNotice={setNotice} refresh={refreshSection} />
    <PendingCourierPanel setNotice={setNotice} refresh={refreshSection} />
  </div>;
  if (section === 'sales' || section === 'finance') {
    return <AdminSalesReport title={section === 'sales' ? 'Laporan penjualan seluruh platform' : 'Laporan keuangan seluruh platform'} />;
  }
  if (loading) return <Panel><p className="text-sm text-slate-500">Memuat data dari MySQL...</p></Panel>;
  if (error) return <Panel><p role="alert" className="text-sm text-red-700">{error}</p></Panel>;

  if (section === 'analytics') {
    const report = data?.analytics || {};
    const statusTotal = (field, value) => (report.order_status_counts || [])
      .filter((row) => row[field] === value)
      .reduce((sum, row) => sum + Number(row.total || 0), 0);
    return <div className="space-y-5">
      <Panel>
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto]" onSubmit={applyAnalyticsRange}>
          <label className="text-xs font-semibold text-slate-600">Dari tanggal<input type="date" value={analyticsDraft.from} onChange={(event) => setAnalyticsDraft({ ...analyticsDraft, from: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" /></label>
          <label className="text-xs font-semibold text-slate-600">Sampai tanggal<input type="date" value={analyticsDraft.to} onChange={(event) => setAnalyticsDraft({ ...analyticsDraft, to: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" /></label>
          <Button type="submit" className="self-end">Terapkan periode</Button>
          <Button type="button" variant="secondary" className="self-end" onClick={clearAnalyticsRange}>Semua periode</Button>
        </form>
        <p className="mt-2 text-xs text-slate-500">Penjualan dan peringkat hanya menghitung pesanan lunas. Tanpa rentang tanggal, pembeli baru dihitung dari 30 hari terakhir.</p>
      </Panel>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Omzet lunas', money(report.total_sales)],
          ['Pesanan pada periode', Number(report.total_orders || 0).toLocaleString('id-ID')],
          ['Pembeli aktif', Number(report.total_buyers || 0).toLocaleString('id-ID')],
          ['Pembeli baru', Number(report.new_buyers || 0).toLocaleString('id-ID')]
        ].map(([label, value]) => <Panel key={label} className="p-4"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-xl font-bold text-prussian">{value}</p></Panel>)}
      </div>
      <Panel><h3 className="font-bold text-prussian">Status seluruh pesanan pada periode</h3><div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {[['Menunggu pembayaran', 'status_bayar', 'menunggu_bukti'], ['Menunggu verifikasi', 'status_bayar', 'menunggu_verifikasi'], ['Ditolak', 'status_bayar', 'ditolak'], ['Lunas', 'status_bayar', 'lunas'], ['Menunggu diproses', 'status_pengiriman', 'menunggu'], ['Diproses', 'status_pengiriman', 'diproses'], ['Dikirim', 'status_pengiriman', 'diantar'], ['Selesai', 'status_pengiriman', 'selesai'], ['Dibatalkan', 'status_pengiriman', 'dibatalkan']].map(([label, field, value]) => <div key={label} className="flex items-center justify-between rounded-lg bg-alabaster px-3 py-2 text-sm"><span>{label}</span><b>{statusTotal(field, value).toLocaleString('id-ID')}</b></div>)}
      </div></Panel>
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel><h3 className="font-bold text-prussian">Paket berdasarkan transaksi</h3><AdminDataTable columns={[
          { label: 'Paket', render: (row) => row.nama_paket },
          { label: 'Transaksi', render: (row) => Number(row.total_order || 0).toLocaleString('id-ID') },
          { label: 'Unit', render: (row) => Number(row.total_galon || 0).toLocaleString('id-ID') },
          { label: 'Omzet', render: (row) => money(row.total_omzet) }
        ]} rows={report.top_volume_packages || []} /></Panel>
        <Panel><h3 className="font-bold text-prussian">Depot teratas</h3><AdminDataTable columns={[
          { label: 'Depot', render: (row) => row.nama_depot },
          { label: 'Wilayah', render: (row) => row.kecamatan || '—' },
          { label: 'Transaksi', render: (row) => Number(row.total_transaksi || 0).toLocaleString('id-ID') },
          { label: 'Unit terjual', render: (row) => Number(row.total_produk || 0).toLocaleString('id-ID') },
          { label: 'Omzet lunas', render: (row) => money(row.omzet) }
        ]} rows={report.top_sellers || []} /></Panel>
      </div>
    </div>;
  }
  if (section === 'sellers') return <Panel>
    <h3 className="mb-4 text-lg font-bold text-prussian">Penjual dan depot dari MySQL</h3>
    <AdminDataTable columns={[
      { label: 'Depot / pemilik', render: (row) => <><b>{row.nama_depot}</b><p className="text-xs text-slate-500">{row.owner_name}</p></> },
      { label: 'Kontak', render: (row) => <>{row.email}<p className="text-xs text-slate-500">{row.phone_number}</p></> },
      { label: 'Lokasi', render: (row) => `${row.kecamatan || '—'}${row.kabupaten_kota ? `, ${row.kabupaten_kota}` : ''}` },
      { label: 'Produk', render: (row) => Number(row.product_count || 0).toLocaleString('id-ID') },
      { label: 'Verifikasi', render: (row) => <span className="capitalize">{row.status_verifikasi}</span> },
      { label: 'Tindakan', render: (row) => row.status_verifikasi === 'pending' ? <div className="flex gap-2"><Button disabled={busy} className="px-2 py-1 text-xs" onClick={() => updateDepotStatus(row.id_depot, 'verified')}>Setujui</Button><Button disabled={busy} variant="secondary" className="px-2 py-1 text-xs" onClick={() => updateDepotStatus(row.id_depot, 'rejected')}>Tolak</Button></div> : '—' }
    ]} rows={data?.data || []} emptyMessage="Belum ada data depot." />
  </Panel>;
  if (section === 'products') {
    const rows = data?.data || [];
    const categories = [...new Set(rows.map((row) => row.category).filter(Boolean))].sort();
    const filteredRows = productCategory ? rows.filter((row) => row.category === productCategory) : rows;
    return <Panel>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h3 className="text-lg font-bold text-prussian">Produk dan kategori</h3><p className="text-sm text-slate-500">{rows.length} produk terdaftar</p></div><label className="text-xs font-semibold text-slate-600">Kategori<select value={productCategory} onChange={(event) => setProductCategory(event.target.value)} className="focus-ring mt-1 block min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"><option value="">Semua kategori</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label></div>
      <AdminDataTable columns={[
        { label: 'Produk', render: (row) => <><b>{row.name}</b><p className="text-xs text-slate-500">{row.nama_depot}</p></> },
        { label: 'Kategori', render: (row) => row.category || '—' },
        { label: 'Harga', render: (row) => money(row.price) },
        { label: 'Stok', render: (row) => Number(row.stock || 0).toLocaleString('id-ID') },
        { label: 'Status', render: (row) => row.is_active ? 'Aktif' : 'Nonaktif' },
        { label: 'Tindakan', render: (row) => <Button disabled={busy} variant="secondary" className="px-2 py-1 text-xs" onClick={() => updateProduct(row.id_product, { is_active: !row.is_active })}>{row.is_active ? 'Nonaktifkan' : 'Aktifkan'}</Button> }
      ]} rows={filteredRows} emptyMessage="Tidak ada produk pada kategori ini." />
    </Panel>;
  }
  if (section === 'orders' || section === 'payments' || section === 'deliveries') {
    const allOrders = data?.data || [];
    const rows = section === 'payments'
      ? allOrders.filter((row) => row.status_bayar !== 'lunas')
      : section === 'deliveries'
        ? allOrders.filter((row) => row.status_pengiriman !== 'selesai')
        : allOrders;
    return <Panel>
      <h3 className="mb-4 text-lg font-bold text-prussian">{section === 'payments' ? 'Manajemen pembayaran' : section === 'deliveries' ? 'Status pengiriman' : 'Transaksi dari MySQL'}</h3>
      <AdminDataTable columns={[
        { label: 'Transaksi', render: (row) => <><b>{row.kode_transaksi}</b><p className="text-xs text-slate-500">{new Date(row.created_at).toLocaleString('id-ID')}</p></> },
        { label: 'Pembeli / produk', render: (row) => <>{row.nama_pembeli}<p className="text-xs text-slate-500">{row.nama_paket}</p></> },
        { label: 'Depot', render: (row) => row.nama_depot },
        { label: 'Total', render: (row) => money(row.total_bayar) },
        { label: 'Pembayaran', render: (row) => <span className="capitalize">{String(row.status_bayar || '').replaceAll('_', ' ')}</span> },
        { label: 'Pengiriman', render: (row) => <span className="capitalize">{String(row.status_pengiriman || '').replaceAll('_', ' ')}</span> },
        ...(section === 'payments' ? [{ label: 'Tindakan', render: (row) => row.status_bayar === 'menunggu_verifikasi' ? <div className="flex gap-2"><Button disabled={busy} className="px-2 py-1 text-xs" onClick={() => updatePayment(row.id_transaksi, 'lunas')}>Setujui</Button><Button disabled={busy} variant="secondary" className="px-2 py-1 text-xs" onClick={() => updatePayment(row.id_transaksi, 'ditolak')}>Tolak</Button></div> : '—' }] : [])
      ]} rows={rows} emptyMessage="Belum ada transaksi pada bagian ini." />
    </Panel>;
  }
  if (section === 'jobs') return <Panel>
    <h3 className="mb-4 text-lg font-bold text-prussian">Rekrutmen kurir</h3>
    <AdminDataTable columns={[
      { label: 'Lowongan', render: (row) => <><b>{row.title}</b><p className="text-xs text-slate-500">{row.nama_depot}</p></> },
      { label: 'Wilayah', render: (row) => row.delivery_area },
      { label: 'Kendaraan / jadwal', render: (row) => `${row.vehicle_type} · ${row.work_type}` },
      { label: 'Pembayaran', render: (row) => `${row.payment_type}${row.payment_details ? ` · ${row.payment_details}` : ''}` },
      { label: 'Lamaran', render: (row) => Number(row.application_count || 0).toLocaleString('id-ID') },
      { label: 'Status', render: (row) => row.status }
    ]} rows={data?.data || []} emptyMessage="Belum ada lowongan kurir." />
  </Panel>;
  if (section === 'map') return <Panel>
    <h3 className="mb-4 text-lg font-bold text-prussian">Peta depot dan sumber air</h3>
    <MapView crisis={data?.data?.crisis || []} sources={data?.data?.sources || []} depots={data?.data?.depots || []} selectedKey={selectedMapLocation?.key} onSelectLocation={setSelectedMapLocation} />
  </Panel>;
  if (section === 'quality') return <WaterQuality depots={data?.data || []} />;
  if (section === 'crisis') return <Panel>
    <h3 className="mb-4 text-lg font-bold text-prussian">Laporan krisis air warga</h3>
    <AdminDataTable columns={[
      { label: 'Lokasi / pelapor', render: (row) => <><b>{row.lokasi_nama}</b><p className="text-xs text-slate-500">{row.nama_pelapor} · {row.kecamatan}</p></> },
      { label: 'Kondisi', render: (row) => String(row.kondisi_air || '').replaceAll('_', ' ') },
      { label: 'Koordinat', render: (row) => `${row.latitude}, ${row.longitude}` },
      { label: 'Status', render: (row) => row.status_verifikasi },
      { label: 'Tindakan', render: (row) => row.status_verifikasi === 'menunggu' ? <div className="flex gap-2"><Button disabled={busy} className="px-2 py-1 text-xs" onClick={() => updateCrisisReport(row.id_laporan, 'terverifikasi')}>Verifikasi</Button><Button disabled={busy} variant="secondary" className="px-2 py-1 text-xs" onClick={() => updateCrisisReport(row.id_laporan, 'ditolak')}>Tolak</Button></div> : '—' }
    ]} rows={data?.data || []} emptyMessage="Belum ada laporan krisis." />
  </Panel>;
  if (section === 'notifications') {
    const counts = data?.data || {};
    const items = [
      ['Depo menunggu verifikasi', counts.pending_depots, 'sellers'],
      ['Kurir menunggu verifikasi', counts.pending_couriers, 'verification'],
      ['Pembayaran menunggu verifikasi', counts.pending_payments, 'payments'],
      ['Laporan krisis menunggu tinjauan', counts.pending_reports, 'crisis']
    ];
    return <Panel><h3 className="mb-4 text-lg font-bold text-prussian">Pemberitahuan operasional</h3><div className="grid gap-3 sm:grid-cols-2">{items.map(([label, count, target]) => <button key={label} onClick={() => setSection(target)} className="rounded-xl border border-slate-200 p-4 text-left hover:border-sky-300"><span className="text-sm text-slate-500">{label}</span><b className="mt-2 block text-2xl text-prussian">{Number(count || 0).toLocaleString('id-ID')}</b></button>)}</div></Panel>;
  }
  if (section === 'logs') return <Panel>
    <h3 className="mb-4 text-lg font-bold text-prussian">Aktivitas admin</h3>
    <AdminDataTable columns={[
      { label: 'Waktu', render: (row) => new Date(row.created_at).toLocaleString('id-ID') },
      { label: 'Admin', render: (row) => row.admin_name },
      { label: 'Aksi', render: (row) => row.method },
      { label: 'Resource', render: (row) => row.resource },
      { label: 'Status API', render: (row) => row.status_code }
    ]} rows={data?.data || []} emptyMessage="Belum ada perubahan admin yang tercatat." />
  </Panel>;
  if (section === 'settings') {
    const system = data?.data || {};
    return <Panel><h3 className="text-lg font-bold text-prussian">Status sistem</h3><div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-alabaster p-4"><p className="text-sm text-slate-500">API</p><b>{system.api || '—'}</b></div><div className="rounded-xl bg-alabaster p-4"><p className="text-sm text-slate-500">Database MySQL</p><b>{system.database || '—'}</b></div><div className="rounded-xl bg-alabaster p-4"><p className="text-sm text-slate-500">Database aktif</p><b>{system.database_name || '—'}</b></div><div className="rounded-xl bg-alabaster p-4"><p className="text-sm text-slate-500">Pemeriksaan terakhir</p><b>{system.checked_at ? new Date(system.checked_at).toLocaleString('id-ID') : '—'}</b></div></div></Panel>;
  }
  return <Panel><p className="text-sm text-slate-500">Bagian dashboard tidak tersedia.</p></Panel>;
}

function AdminDashboardLayout({ data, refresh, setNotice }) {
  const [section, setSection] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [userCount, setUserCount] = useState(0);
  const [userSearch, setUserSearch] = useState('');
  const [userRole, setUserRole] = useState('');
  const userRequestId = useRef(0);
  const [sectionData, setSectionData] = useState(null);
  const sectionRequestId = useRef(0);
  const [sectionLoading, setSectionLoading] = useState(false);
  const [sectionError, setSectionError] = useState('');
  const [analyticsRange, setAnalyticsRange] = useState({ from: '', to: '' });
  const [analyticsDraft, setAnalyticsDraft] = useState({ from: '', to: '' });
  const [productCategory, setProductCategory] = useState('');
  const [busy, setBusy] = useState(false);

  const loadOverview = useCallback(async () => {
    try { setOverview(await api('/admin/overview')); }
    catch (error) { setNotice(error.message); }
  }, [setNotice]);

  const loadUsers = useCallback(async () => {
    const requestId = ++userRequestId.current;
    try {
      const params = new URLSearchParams();
      if (userSearch) params.set('search', userSearch);
      const selectedRole = section === 'buyers' ? 'pembeli' : section === 'couriers' ? 'kurir' : userRole;
      if (selectedRole) params.set('role', selectedRole);
      const result = await api(`/admin/users?${params.toString()}`);
      if (requestId === userRequestId.current) {
        setUsers(result.data || []);
        setUserCount(Number(result.count || 0));
      }
    } catch (error) { if (requestId === userRequestId.current) setNotice(error.message); }
  }, [section, setNotice, userRole, userSearch]);

  const loadSection = useCallback(async () => {
    const endpoints = {
      analytics: '/admin/analytics',
      sellers: '/admin/depots',
      products: '/app/admin/products',
      orders: '/admin/all-orders',
      payments: '/admin/all-orders',
      deliveries: '/admin/all-orders',
      jobs: '/admin/courier-jobs',
      map: '/admin/map-data',
      quality: '/admin/quality',
      crisis: '/admin/crisis-reports',
      notifications: '/admin/notifications',
      logs: '/admin/activity',
      settings: '/admin/settings'
    };
    if (!endpoints[section]) return;
    const requestId = ++sectionRequestId.current;
    setSectionData(null);
    setSectionLoading(true);
    setSectionError('');
    try {
      const params = new URLSearchParams();
      if (section === 'analytics') {
        if (analyticsRange.from) params.set('from', analyticsRange.from);
        if (analyticsRange.to) params.set('to', analyticsRange.to);
      }
      const queryString = params.toString();
      const result = await api(`${endpoints[section]}${queryString ? `?${queryString}` : ''}`);
      if (requestId === sectionRequestId.current) setSectionData({ section, result });
    } catch (error) {
      if (requestId === sectionRequestId.current) setSectionError(error.message);
    } finally {
      if (requestId === sectionRequestId.current) setSectionLoading(false);
    }
  }, [analyticsRange, section]);

  function applyAnalyticsRange(event) {
    event.preventDefault();
    if (analyticsDraft.from && analyticsDraft.to && analyticsDraft.from > analyticsDraft.to) {
      setNotice('Tanggal awal tidak boleh melewati tanggal akhir.');
      return;
    }
    setAnalyticsRange({ ...analyticsDraft });
  }

  function clearAnalyticsRange() {
    const emptyRange = { from: '', to: '' };
    setAnalyticsDraft(emptyRange);
    setAnalyticsRange(emptyRange);
  }

  useEffect(() => {
    sectionRequestId.current += 1;
    userRequestId.current += 1;
    setSectionData(null);
    setSectionError('');
    setSectionLoading(false);
    if (section === 'dashboard') loadOverview();
    else if (['users', 'buyers', 'couriers'].includes(section)) loadUsers();
    else if (section !== 'verification' && section !== 'sales' && section !== 'finance') loadSection();
    else setSectionLoading(false);
  }, [loadOverview, loadSection, loadUsers, section]);

  async function updateUserStatus(id, isActive) {
    setBusy(true);
    try {
      await api(`/admin/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ is_active: isActive }) });
      setNotice(isActive ? 'Pengguna diaktifkan.' : 'Pengguna dinonaktifkan.');
      await loadUsers();
      await loadOverview();
    } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }

  async function updateDepotStatus(id, status) {
    setBusy(true);
    try {
      await api(`/admin/verify-depot/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setNotice(status === 'verified' ? 'Depot diverifikasi.' : 'Pendaftaran depot ditolak.');
      await Promise.all([loadSection(), loadOverview(), refresh?.()]);
    } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }

  async function updateProduct(id, values) {
    setBusy(true);
    try {
      await api(`/app/admin/products/${id}`, { method: 'PATCH', body: JSON.stringify(values) });
      setNotice('Produk diperbarui.');
      await Promise.all([loadSection(), loadOverview()]);
    } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }

  async function updatePayment(id, status_bayar) {
    setBusy(true);
    try {
      await api(`/admin/verify-payment/${id}`, { method: 'PATCH', body: JSON.stringify({ status_bayar }) });
      setNotice(status_bayar === 'lunas' ? 'Pembayaran diverifikasi.' : 'Pembayaran ditolak.');
      await Promise.all([loadSection(), loadOverview(), refresh?.()]);
    } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }

  async function updateCrisisReport(id, status) {
    setBusy(true);
    try {
      await api(`/admin/crisis-reports/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setNotice('Status laporan krisis diperbarui.');
      await Promise.all([loadSection(), loadOverview(), refresh?.()]);
    } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }

  const menuGroups = [
    { title: 'Utama', items: [
      ['dashboard', 'Dashboard', LayoutDashboard],
      ['analytics', 'Analitik', ChartNoAxesCombined]
    ] },
    { title: 'Pengguna & Mitra', items: [
      ['users', 'Manajemen Pengguna', Users],
      ['buyers', 'Manajemen Pembeli', ShoppingBag],
      ['sellers', 'Penjual & Depot', Store],
      ['couriers', 'Kurir', Truck],
      ['verification', 'Verifikasi Akun', ShieldCheck]
    ] },
    { title: 'Operasional', items: [
      ['products', 'Produk', Package],
      ['orders', 'Transaksi', ShoppingCart],
      ['payments', 'Pembayaran', Activity],
      ['deliveries', 'Pengiriman', Truck],
      ['jobs', 'Rekrutmen Kurir', Users]
    ] },
    { title: 'Laporan', items: [
      ['sales', 'Laporan Penjualan', ChartNoAxesCombined],
      ['finance', 'Laporan Keuangan', FileText]
    ] },
    { title: 'AIR PASTI', items: [
      ['map', 'Peta Depot', MapPin],
      ['quality', 'Kualitas Air', Droplets],
      ['crisis', 'Laporan Krisis', TriangleAlert]
    ] },
    { title: 'Sistem', items: [
      ['notifications', 'Notifikasi', Bell],
      ['logs', 'Log Aktivitas', FileText],
      ['settings', 'Pengaturan', Settings]
    ] }
  ];

  const summary = overview?.summary || {};
  const cards = [
    ['Pengguna', summary.users, Users],
    ['Pembeli', summary.buyers, ShoppingBag],
    ['Penjual', summary.sellers, Store],
    ['Kurir', summary.couriers, Truck],
    ['Depot', summary.depots, MapPin],
    ['Produk Aktif', summary.active_products, Package],
    ['Pesanan', summary.transactions, ShoppingCart],
    ['Menunggu Proses', summary.waiting_orders, Activity],
    ['Pesanan Selesai', summary.completed_orders, PackageCheck],
    ['Pendapatan', summary.revenue, ChartNoAxesCombined],
    ['Laporan Warga', summary.reports, TriangleAlert]
  ];

  return <div className="relative min-h-[650px] overflow-hidden rounded-3xl border border-slate-200 bg-slate-50 md:flex">
    <aside className={`absolute inset-y-0 left-0 z-20 flex w-64 flex-col border-r border-slate-200 bg-prussian text-white transition-transform duration-200 md:relative md:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="flex h-20 items-center gap-3 border-b border-white/10 px-5"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-prussian"><Droplets size={22} /></span><div><b className="block">AIR PASTI</b><span className="text-xs text-sky-200">Admin Center</span></div></div>
      <nav className="flex-1 overflow-y-auto px-3 py-4">{menuGroups.map((group) => <div key={group.title} className="mb-4"><p className="mb-1 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-sky-300">{group.title}</p>{group.items.map(([id, label, Icon]) => <button key={id} onClick={() => { setSection(id); if (window.innerWidth < 768) setSidebarOpen(false); }} className={`mb-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${section === id ? 'bg-white text-prussian shadow-sm' : 'text-slate-200 hover:bg-white/10'}`}><Icon size={17} />{label}</button>)}</div>)}</nav>
    </aside>
    {sidebarOpen && <button aria-label="Tutup sidebar" className="absolute inset-0 z-10 bg-prussian/30 md:hidden" onClick={() => setSidebarOpen(false)} />}
    <main className="absolute inset-y-0 right-0 w-full overflow-y-auto md:static md:w-auto md:min-w-0 md:flex-1">
      <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6"><div className="flex items-center gap-3"><button className="rounded-lg p-2 text-prussian md:hidden" onClick={() => setSidebarOpen(true)} aria-label="Buka sidebar"><Menu size={20} /></button><div><p className="text-xs text-slate-500">Admin / {section}</p><h2 className="font-bold capitalize text-prussian">{section === 'dashboard' ? 'Ringkasan' : section.replaceAll('-', ' ')}</h2></div></div><div className="flex items-center gap-2"><button className="relative rounded-lg p-2 text-slate-600" aria-label="Notifikasi"><Bell size={19} /><span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-red-500"></span></button></div></header>
      <div className="p-4 sm:p-6">
        {section === 'dashboard' && (!overview ? <Panel><p className="text-sm text-slate-500">Memuat ringkasan admin...</p></Panel> : <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(([label, value, Icon]) => <Panel key={label} className="p-4"><div className="flex items-start justify-between"><p className="text-sm text-slate-500">{label}</p><Icon size={18} className="text-muted" /></div><p className="mt-2 text-2xl font-bold text-prussian">{label === 'Pendapatan' ? money(value || 0) : Number(value || 0).toLocaleString('id-ID')}</p></Panel>)}</div>
          <div className="grid gap-5 xl:grid-cols-2">
            <Panel><h3 className="font-bold text-prussian">Penjualan 30 Hari Terakhir</h3><div className="mt-4 space-y-2">{overview.charts?.sales_daily?.length ? overview.charts.sales_daily.map((row) => <div key={row.date} className="grid grid-cols-[90px_1fr_auto] items-center gap-3 text-xs"><span className="text-slate-500">{new Date(row.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })}</span><span className="h-2 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-aqua-500" style={{ width: `${Math.min(100, Number(row.revenue) ? 20 + Number(row.revenue) / Math.max(1, overview.summary.revenue) * 80 : 5)}%` }} /></span><b>{row.orders} pesanan</b></div>) : <p className="text-sm text-slate-500">Belum ada data penjualan.</p>}</div></Panel>
            <Panel><h3 className="font-bold text-prussian">Pesanan Terbaru</h3><div className="mt-3 divide-y divide-slate-100">{overview.latest_orders?.map((order) => <div key={order.id_transaksi} className="flex items-center justify-between gap-3 py-3"><div><b className="text-sm text-prussian">{order.kode_transaksi}</b><p className="text-xs text-slate-500">{order.buyer_name} · {order.nama_depot}</p></div><b className="text-sm text-prussian">{money(order.total_bayar)}</b></div>)}{!overview.latest_orders?.length && <p className="py-3 text-sm text-slate-500">Belum ada pesanan.</p>}</div></Panel>
          </div>
          <div className="grid gap-5 xl:grid-cols-2"><Panel><h3 className="font-bold text-prussian">Produk Terlaris</h3><div className="mt-3 divide-y divide-slate-100">{overview.top_products?.map((item) => <div key={item.name} className="flex items-center justify-between py-3 text-sm"><b>{item.name}</b><span className="text-slate-500">{Number(item.quantity).toLocaleString('id-ID')} unit</span></div>)}{!overview.top_products?.length && <p className="py-3 text-sm text-slate-500">Belum ada data.</p>}</div></Panel><Panel><h3 className="font-bold text-prussian">Depot dengan Penjualan Tertinggi</h3><div className="mt-3 divide-y divide-slate-100">{overview.top_depots?.map((item) => <div key={item.name} className="flex items-center justify-between py-3 text-sm"><div><b>{item.name}</b><p className="text-xs text-slate-500">{item.kecamatan}</p></div><b>{money(item.revenue)}</b></div>)}{!overview.top_depots?.length && <p className="py-3 text-sm text-slate-500">Belum ada data.</p>}</div></Panel></div>
        </div>)}
        {section === 'users' && <Panel><div className="flex flex-col justify-between gap-3 sm:flex-row"><div><h3 className="text-lg font-bold text-prussian">Manajemen Pengguna</h3><p className="text-sm text-slate-500">{users.length} pengguna pada halaman ini</p></div><div className="flex flex-wrap gap-2"><input value={userSearch} onChange={(event) => setUserSearch(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && loadUsers()} placeholder="Cari nama, email, atau HP" className="focus-ring min-h-10 rounded-xl border border-slate-200 px-3 text-sm" /><select value={userRole} onChange={(event) => setUserRole(event.target.value)} className="focus-ring min-h-10 rounded-xl border border-slate-200 px-3 text-sm"><option value="">Semua role</option><option value="pembeli">Pembeli</option><option value="penjual">Penjual</option><option value="kurir">Kurir</option><option value="admin">Admin</option></select></div></div><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500"><th className="py-3">ID</th><th>Nama</th><th>Email / HP</th><th>Role</th><th>Status</th><th>Terdaftar</th><th>Aksi</th></tr></thead><tbody>{users.map((item) => <tr key={item.id_user} className="border-b border-slate-100"><td className="py-3">#{item.id_user}</td><td><b>{item.full_name}</b></td><td><span className="block">{item.email}</span><span className="text-xs text-slate-500">{item.phone_number}</span></td><td><span className="rounded-full bg-sky-50 px-2 py-1 text-xs font-bold capitalize text-sky-700">{item.role}</span></td><td><span className={`rounded-full px-2 py-1 text-xs font-bold ${item.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>{item.is_active ? 'Aktif' : 'Dinonaktifkan'}</span></td><td>{new Date(item.created_at).toLocaleDateString('id-ID')}</td><td>{item.role !== 'admin' && <Button variant="secondary" className="px-3 py-1.5 text-xs" disabled={busy} onClick={() => updateUserStatus(item.id_user, !item.is_active)}>{item.is_active ? 'Nonaktifkan' : 'Aktifkan'}</Button>}</td></tr>)}</tbody></table>{!users.length && <p className="py-10 text-center text-sm text-slate-500">Tidak ada pengguna yang cocok.</p>}</div></Panel>}
        {['buyers', 'couriers'].includes(section) && <Panel>
          <div className="mb-4"><h3 className="text-lg font-bold text-prussian">{section === 'buyers' ? 'Manajemen Pembeli' : 'Manajemen Kurir'}</h3><p className="text-sm text-slate-500">{userCount.toLocaleString('id-ID')} akun dari MySQL</p></div>
          <AdminDataTable columns={[
            { label: 'Nama', render: (row) => row.full_name },
            { label: 'Email / telepon', render: (row) => <>{row.email}<p className="text-xs text-slate-500">{row.phone_number}</p></> },
            { label: 'Role', render: (row) => row.role },
            { label: 'Status akun', render: (row) => row.is_active ? 'Aktif' : 'Dinonaktifkan' },
            { label: 'Verifikasi', render: (row) => row.depot_verification_status || row.courier_verification_status || 'Tidak diperlukan' },
            { label: 'Terdaftar', render: (row) => new Date(row.created_at).toLocaleDateString('id-ID') },
            { label: 'Tindakan', render: (row) => <Button disabled={busy} variant="secondary" className="px-2 py-1 text-xs" onClick={() => updateUserStatus(row.id_user, !row.is_active)}>{row.is_active ? 'Nonaktifkan' : 'Aktifkan'}</Button> }
          ]} rows={users} emptyMessage="Belum ada akun pada bagian ini." />
        </Panel>}
        {!['dashboard', 'users', 'buyers', 'couriers'].includes(section) && <AdminSectionView
          section={section}
          data={sectionData?.section === section ? sectionData.result : null}
          loading={sectionLoading || (sectionData?.section !== section && !sectionError)}
          error={sectionError}
          setNotice={setNotice}
          refreshSection={loadSection}
          setSection={setSection}
          busy={busy}
          updateDepotStatus={updateDepotStatus}
          updateProduct={updateProduct}
          updatePayment={updatePayment}
          updateCrisisReport={updateCrisisReport}
          productCategory={productCategory}
          setProductCategory={setProductCategory}
          analyticsDraft={analyticsDraft}
          setAnalyticsDraft={setAnalyticsDraft}
          applyAnalyticsRange={applyAnalyticsRange}
          clearAnalyticsRange={clearAnalyticsRange}
        />}
      </div>
    </main>
  </div>;
}

function PendingDepotPanel({ setNotice, refresh }) {
  const [depots, setDepots] = useState([]);
  const [busy, setBusy] = useState(false);
  const loadDepots = useCallback(async () => {
    try { setDepots((await api('/admin/depots?status=pending')).data || []); }
    catch (error) { setNotice(error.message); }
  }, [setNotice]);
  useEffect(() => { loadDepots(); }, [loadDepots]);
  async function verify(id, status) {
    setBusy(true);
    try {
      await api(`/admin/verify-depot/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setNotice(status === 'verified' ? 'Depot diverifikasi.' : 'Pendaftaran depot ditolak.');
      await Promise.all([loadDepots(), refresh?.()]);
    } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }
  return <Panel><h3 className="text-lg font-bold text-prussian">Verifikasi Penjual dan Depot</h3><div className="mt-3 divide-y divide-slate-100">{depots.map((depot) => <div key={depot.id_depot} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><b>{depot.nama_depot}</b><p className="text-sm text-slate-500">{depot.owner_name} · {depot.email} · {depot.phone_number}</p><p className="text-xs text-slate-500">{depot.kecamatan}, {depot.kabupaten_kota}</p></div><div className="flex gap-2"><Button className="px-3 py-1.5 text-xs" disabled={busy} onClick={() => verify(depot.id_depot, 'verified')}>Verifikasi</Button><Button variant="secondary" className="px-3 py-1.5 text-xs" disabled={busy} onClick={() => verify(depot.id_depot, 'rejected')}>Tolak</Button></div></div>)}{!depots.length && <p className="py-3 text-sm text-slate-500">Tidak ada depot yang menunggu verifikasi.</p>}</div></Panel>;
}

function PendingCourierPanel({ setNotice, refresh }) {
  const [profiles, setProfiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const loadProfiles = useCallback(async () => {
    try { setProfiles((await api('/courier/admin/pending-profiles')).data || []); }
    catch (error) { setNotice(error.message); }
  }, [setNotice]);
  useEffect(() => { loadProfiles(); }, [loadProfiles]);
  async function verify(id, status) {
    setBusy(true);
    try {
      await api(`/courier/admin/profiles/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setNotice(status === 'verified' ? 'Kurir diverifikasi.' : 'Pendaftaran kurir ditolak.');
      await Promise.all([loadProfiles(), refresh?.()]);
    } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }
  return <Panel><h3 className="text-lg font-bold text-prussian">Verifikasi Kurir</h3><div className="mt-3 divide-y divide-slate-100">{profiles.map((profile) => <div key={profile.id_courier_profile} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><b>{profile.full_name}</b><p className="text-sm text-slate-500">{profile.phone_number} · {profile.vehicle_type} · {profile.kabupaten_kota || '-'}</p></div><div className="flex gap-2"><Button className="px-3 py-1.5 text-xs" disabled={busy} onClick={() => verify(profile.id_courier_profile, 'verified')}>Verifikasi</Button><Button variant="secondary" className="px-3 py-1.5 text-xs" disabled={busy} onClick={() => verify(profile.id_courier_profile, 'rejected')}>Tolak</Button></div></div>)}{!profiles.length && <p className="text-sm text-slate-500">Tidak ada profil kurir yang menunggu verifikasi.</p>}</div></Panel>;
}

function RecruitCourierPanel({ setNotice, refresh }) {
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [couriers, setCouriers] = useState([]);
  const [busy, setBusy] = useState(false);

  const loadRecruitment = useCallback(async () => {
    try {
      const [jobResult, applicationResult, courierResult] = await Promise.all([
        api('/courier/seller/jobs'),
        api('/courier/seller/applications'),
        api('/courier/seller/couriers')
      ]);
      setJobs(jobResult.data || []);
      setApplications(applicationResult.data || []);
      setCouriers(courierResult.data || []);
    } catch (error) { setNotice(error.message); }
  }, [setNotice]);

  useEffect(() => { loadRecruitment(); }, [loadRecruitment]);

  async function createJob(event) {
    event.preventDefault();
    setBusy(true);
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await api('/courier/seller/jobs', { method: 'POST', body: JSON.stringify({
        title: form.title,
        description: form.description,
        vehicle_type: form.vehicle_type,
        work_type: form.work_type,
        schedules: form.schedules ? form.schedules.split(',').map((item) => item.trim()) : [],
        delivery_area: form.delivery_area,
        payment_type: form.payment_type,
        payment_details: form.payment_details,
        required_couriers: Number(form.required_couriers),
        requirements: form.requirements
      }) });
      setNotice('Lowongan kurir berhasil dibuat.');
      event.currentTarget.reset();
      await Promise.all([loadRecruitment(), refresh?.()]);
    } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }

  async function reviewApplication(id, status) {
    setBusy(true);
    try {
      await api(`/courier/seller/applications/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setNotice(status === 'accepted' ? 'Lamaran diterima.' : status === 'rejected' ? 'Lamaran ditolak.' : 'Lamaran ditinjau.');
      await loadRecruitment();
    } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }

  return <div className="grid gap-5 lg:grid-cols-2">
    <Panel><h3 className="text-lg font-bold text-prussian">Rekrut Kurir</h3><form className="mt-4 space-y-3" onSubmit={createJob}>
      <Field label="Nama lowongan" name="title" required />
      <Field label="Area pengantaran" name="delivery_area" required />
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Jenis kendaraan</span><select name="vehicle_type" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5"><option value="semua">Semua</option><option value="motor">Sepeda motor</option><option value="mobil">Mobil</option><option value="angkut">Kendaraan angkut</option></select></label>
        <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Jenis pekerjaan</span><select name="work_type" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5"><option value="fleksibel">Fleksibel</option><option value="sampingan">Sampingan</option><option value="paruh_waktu">Paruh waktu</option><option value="jadwal">Dengan jadwal</option></select></label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Sistem pembayaran</span><select name="payment_type" required className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5"><option value="per_pengantaran">Per pengantaran</option><option value="harian">Harian</option><option value="mingguan">Mingguan</option><option value="kesepakatan">Kesepakatan</option></select></label>
        <Field label="Jumlah kurir" name="required_couriers" type="number" min="1" defaultValue="1" required />
      </div>
      <Field label="Detail upah atau pembayaran" name="payment_details" />
      <Field label="Jadwal (pisahkan koma)" name="schedules" placeholder="Pagi, Sore" />
      <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Deskripsi pekerjaan</span><textarea name="description" rows="2" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5" /></label>
      <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Persyaratan</span><textarea name="requirements" rows="2" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5" /></label>
      <Button disabled={busy}>Buat Lowongan</Button>
    </form></Panel>
    <div className="space-y-5">
      <Panel><h3 className="text-lg font-bold text-prussian">Lowongan Aktif</h3><div className="mt-3 divide-y divide-slate-100">{jobs.map((job) => <div key={job.id_job} className="py-3"><b>{job.title}</b><p className="text-sm text-slate-500">{job.delivery_area} · {job.status} · {job.required_couriers} kurir</p></div>)}{!jobs.length && <p className="text-sm text-slate-500">Belum ada lowongan.</p>}</div></Panel>
      <Panel><h3 className="text-lg font-bold text-prussian">Lamaran Kurir</h3><div className="mt-3 divide-y divide-slate-100">{applications.map((item) => <div key={item.id_application} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><b>{item.full_name}</b><p className="text-sm text-slate-500">{item.job_title} · {item.vehicle_type} · {item.status}</p></div>{item.status !== 'accepted' && item.status !== 'rejected' && <div className="flex gap-2"><Button className="px-3 py-1 text-xs" disabled={busy} onClick={() => reviewApplication(item.id_application, 'accepted')}>Terima</Button><Button variant="secondary" className="px-3 py-1 text-xs" disabled={busy} onClick={() => reviewApplication(item.id_application, 'rejected')}>Tolak</Button></div>}</div>)}{!applications.length && <p className="text-sm text-slate-500">Belum ada lamaran.</p>}</div></Panel>
      <Panel><h3 className="text-lg font-bold text-prussian">Kurir Depot</h3><div className="mt-3 divide-y divide-slate-100">{couriers.map((item) => <div key={item.id_depot_courier} className="py-3"><b>{item.full_name}</b><p className="text-sm text-slate-500">{item.vehicle_type} · {item.status} · {item.availability_status}</p></div>)}{!couriers.length && <p className="text-sm text-slate-500">Belum ada kurir bergabung.</p>}</div></Panel>
    </div>
  </div>;
}

function CourierDashboard({ user, data, refresh, setNotice }) {
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [busy, setBusy] = useState(false);

  const loadCourierData = useCallback(async () => {
    try {
      const [jobResult, applicationResult, assignmentResult] = await Promise.all([
        api('/courier/jobs'), api('/courier/applications'), api('/courier/assignments')
      ]);
      setJobs(jobResult.data || []);
      setApplications(applicationResult.data || []);
      setAssignments(assignmentResult.data || []);
    } catch (error) { setNotice(error.message); }
  }, [setNotice]);

  useEffect(() => { loadCourierData(); }, [loadCourierData]);

  async function toggleAvailability() {
    if (!data?.courier_profile) return setNotice('Profil kurir belum tersedia.');
    const next = data.courier_profile.availability_status === 'tersedia' ? 'tidak_tersedia' : 'tersedia';
    setBusy(true);
    try {
      await api('/courier/profile', { method: 'PATCH', body: JSON.stringify({ availability_status: next }) });
      setNotice(next === 'tersedia' ? 'Status ketersediaan aktif.' : 'Status ketersediaan dinonaktifkan.');
      await refresh();
    } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }

  async function applyJob(jobId) {
    setBusy(true);
    try {
      await api('/courier/applications', { method: 'POST', body: JSON.stringify({ id_job: jobId }) });
      setNotice('Lamaran kurir dikirim.');
      await loadCourierData();
    } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }

  async function updateAssignment(id, status) {
    setBusy(true);
    try {
      await api(`/courier/assignments/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setNotice('Status pengantaran diperbarui.');
      await Promise.all([refresh(), loadCourierData()]);
    } catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }

  const profile = data?.courier_profile;
  const summary = data?.summary || {};
  return <div className="space-y-5">
    <div className="rounded-2xl bg-gradient-to-r from-prussian to-[#1c5d7a] p-6 text-white">
      <p className="text-sm font-semibold uppercase tracking-wider text-sky-200">Dashboard kurir</p>
      <h2 className="mt-1 text-2xl font-bold">{user.full_name}</h2>
      <p className="mt-2 text-sm text-sky-100">Status akun: <b>{profile?.status_verifikasi || 'pending'}</b></p>
      {profile?.status_verifikasi !== 'verified' && <p className="mt-2 rounded-lg bg-white/10 px-3 py-2 text-sm">Profil Anda menunggu verifikasi admin. Fitur operasional belum aktif.</p>}
      {profile?.status_verifikasi === 'verified' && <Button variant="secondary" className="mt-4" disabled={busy} onClick={toggleAvailability}>{profile.availability_status === 'tersedia' ? 'Tidak Tersedia' : 'Aktif Bekerja'}</Button>}
    </div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Stat icon={Store} label="Depot bergabung" value={summary.depot_count || 0} />
      <Stat icon={PackageCheck} label="Tugas baru" value={summary.new_orders || 0} />
      <Stat icon={Truck} label="Pengantaran aktif" value={summary.active_deliveries || 0} />
      <Stat icon={ChartNoAxesCombined} label="Penghasilan" value={money(summary.earnings_paid || 0)} />
    </div>
    <Panel><h3 className="text-lg font-bold text-prussian">Pesanan pengantaran</h3><div className="mt-3 divide-y divide-slate-100">{assignments.map((item) => <div key={item.id_assignment} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><b>{item.kode_transaksi} · {item.nama_depot}</b><p className="text-sm text-slate-500">{item.status} · {item.alamat_antar}</p></div>{profile?.status_verifikasi === 'verified' && <div className="flex gap-2">{item.status === 'offered' && <Button className="px-3 py-1.5 text-xs" disabled={busy} onClick={() => updateAssignment(item.id_assignment, 'accepted')}>Terima</Button>} {item.status === 'accepted' && <Button className="px-3 py-1.5 text-xs" disabled={busy} onClick={() => updateAssignment(item.id_assignment, 'picked_up')}>Ambil Pesanan</Button>} {item.status === 'picked_up' && <Button className="px-3 py-1.5 text-xs" disabled={busy} onClick={() => updateAssignment(item.id_assignment, 'on_delivery')}>Mulai Antar</Button>} {item.status === 'on_delivery' && <Button className="px-3 py-1.5 text-xs" disabled={busy} onClick={() => updateAssignment(item.id_assignment, 'delivered')}>Selesaikan</Button>}</div>}</div>)}{!assignments.length && <p className="py-3 text-sm text-slate-500">Belum ada tugas pengantaran.</p>}</div></Panel>
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel><h3 className="text-lg font-bold text-prussian">Lowongan depot</h3><div className="mt-3 space-y-2">{jobs.map((job) => <div key={job.id_job} className="rounded-xl border border-slate-100 p-3"><b>{job.title}</b><p className="mt-1 text-sm text-slate-500">{job.nama_depot} · {job.delivery_area}</p><p className="mt-1 text-xs text-slate-500">{job.work_type} · {job.payment_type}</p>{profile?.status_verifikasi === 'verified' && <Button className="mt-3 px-3 py-1.5 text-xs" disabled={busy} onClick={() => applyJob(job.id_job)}>Lamar Sekarang</Button>}</div>)}{!jobs.length && <p className="text-sm text-slate-500">Belum ada lowongan terbuka.</p>}</div></Panel>
      <Panel><h3 className="text-lg font-bold text-prussian">Lamaran saya</h3><div className="mt-3 divide-y divide-slate-100">{applications.map((item) => <div key={item.id_application} className="py-3"><b>{item.title}</b><p className="text-sm text-slate-500">{item.nama_depot} · Status: {item.status}</p></div>)}{!applications.length && <p className="text-sm text-slate-500">Belum ada lamaran.</p>}</div></Panel>
    </div>
  </div>;
}

function Dashboard({ user, data, refresh, refreshCatalog, setNotice, onOpenChat, onBrowse }) {
  const [busy, setBusy] = useState(false);

  async function uploadProof(orderId, file) {
    const body = new FormData();
    body.append('bukti_transfer', file);
    try {
      await api(`/orders/${orderId}/upload-payment`, { method: 'POST', body });
      setNotice('Bukti pembayaran terkirim untuk diverifikasi.');
      await refresh();
      return true;
    } catch (e) {
      setNotice(e.message);
      return false;
    }
  }
  if (!data) return <Panel><p className="text-sm text-slate-500">Memuat dashboard...</p></Panel>;

  if (user.role === 'kurir') return <CourierDashboard user={user} data={data} refresh={refresh} setNotice={setNotice} />;
  if (user.role === 'admin') return <AdminDashboardLayout data={data} refresh={refresh} setNotice={setNotice} />;

  if (user.role === 'pembeli') return <div className="space-y-5">
    <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-prussian to-[#1c5d7a] p-6 text-white sm:flex-row sm:items-center"><div><p className="text-sm font-semibold uppercase tracking-wider text-sky-200">Dashboard pembeli</p><h2 className="mt-1 text-2xl font-bold">Ringkasan kebutuhan air</h2><p className="mt-1 text-sm text-sky-100">Pantau pesanan, alamat, wishlist, dan transaksi dalam satu tempat.</p></div><div className="rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm"><span className="block text-xs text-sky-200">Status akun</span><b>{user.full_name}</b></div></div>
    <BuyerHighlights data={data} onBrowse={onBrowse} />
    <div className="grid gap-4 sm:grid-cols-2"><Stat icon={PackageCheck} label="Total pesanan" value={data.summary?.order_count || 0} /><Stat icon={ShoppingBag} label="Belanja terbayar" value={money(data.summary?.spend)} /></div>
    <OrderHistory onUploadProof={uploadProof} refreshSignal={data} />
    <Panel><h3 className="text-lg font-bold text-prussian">Pesanan dalam pengantaran</h3><div className="mt-3 divide-y divide-slate-100">{data.orders?.filter((o) => o.status_pengiriman === 'diantar').map((o) => <div key={o.id_transaksi} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><b className="text-prussian">{o.nama_paket}</b><p className="text-sm text-slate-500">{o.kode_transaksi} · {o.nama_depot}</p></div><Button className="px-3 py-2 text-xs" onClick={async () => { try { await api(`/app/orders/${o.id_transaksi}/confirm`, { method: 'PATCH' }); setNotice('Penerimaan pesanan dikonfirmasi.'); refresh(); } catch (e) { setNotice(e.message); } }}>Pesanan tiba</Button></div>)}{!data.orders?.some((o) => o.status_pengiriman === 'diantar') && <p className="py-3 text-sm text-slate-500">Konfirmasi penerimaan akan muncul ketika pesanan sedang diantar.</p>}</div></Panel>
    <Panel><h3 className="text-lg font-bold text-prussian">Riwayat retur & ulasan</h3><div className="mt-3 divide-y divide-slate-100">{data.orders?.filter((o) => o.status_pengiriman === 'selesai').map((o) => <div key={o.id_transaksi} className="py-3"><b className="text-prussian">{o.nama_paket}</b><BuyerOrderFeedback order={o} refresh={refresh} setNotice={setNotice} /></div>)}{!data.orders?.some((o) => o.status_pengiriman === 'selesai') && <p className="text-sm text-slate-500">Opsi ulasan dan retur tersedia setelah pesanan diterima.</p>}</div></Panel>
    <AddressManager setNotice={setNotice} />
    <Panel><h3 className="text-lg font-bold text-prussian">Wishlist</h3><div className="mt-3 flex flex-wrap gap-2">{data.wishlist?.length ? data.wishlist.map((item) => <span key={item.id_product} className="rounded-full bg-alabaster px-3 py-2 text-sm">{item.name} · {money(item.promo_price ?? item.price)}</span>) : <p className="text-sm text-slate-500">Produk yang disimpan akan muncul di sini.</p>}</div></Panel>
  </div>;

  if (user.role === 'penjual') return <div className="space-y-5">
    <div className="rounded-2xl bg-gradient-to-r from-prussian to-[#1c5d7a] p-6 text-white"><p className="text-sm font-semibold uppercase tracking-wider text-sky-200">Seller center</p><h2 className="mt-1 text-2xl font-bold">{data.depot?.nama_depot || 'Dashboard penjual'}</h2><p className="mt-2 text-sm text-sky-100">Status verifikasi depot: <b className="text-white">{data.depot?.status_verifikasi}</b></p></div>
    <div className="grid gap-4 sm:grid-cols-2"><Stat icon={ShoppingBag} label="Pesanan online" value={data.summary?.order_count || 0} /><Stat icon={ChartNoAxesCombined} label="Penjualan terbayar" value={money(data.summary?.sales)} /></div>
    <RecruitCourierPanel setNotice={setNotice} refresh={refresh} />
    <SellerSalesReport />
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel><h3 className="text-lg font-bold text-prussian">Tambah produk</h3><form className="mt-4 space-y-3" onSubmit={async (e) => { e.preventDefault(); const formElement = e.currentTarget; setBusy(true); const form = new FormData(formElement); const image = form.get('image'); try { if (image?.size) form.set('image', await optimizeProductImage(image)); await api('/app/seller/products', { method: 'POST', body: form }); formElement.reset(); setNotice('Produk disimpan ke katalog.'); await Promise.all([refresh(), refreshCatalog?.()]); } catch (err) { setNotice(err.message); } finally { setBusy(false); } }}>
        <Field label="Nama produk / paket" name="name" required />
        <div className="grid grid-cols-2 gap-3"><Field label="Harga (Rp)" name="price" type="number" min="1" required /><Field label="Stok" name="stock" type="number" min="0" required /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Tipe produk</span><select name="type" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5"><option value="galon">Galon isi ulang</option><option value="bor">Pengeboran sumur</option><option value="filter">Filter air</option></select></label>
          <Field label="Satuan" name="unit" defaultValue="per galon" required />
        </div>
        <div className="grid gap-3 sm:grid-cols-2"><Field label="Kategori" name="category" defaultValue="air-minum" /><Field label="Harga promo (opsional)" name="promo_price" type="number" min="1" /></div>
        <div className="grid gap-3 sm:grid-cols-2"><Field label="Berat perkiraan (gram)" name="weight_gram" type="number" min="1" defaultValue="19000" /><label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Pengiriman</span><select name="delivery_mode" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5"><option value="keduanya">Kurir atau ambil</option><option value="kurir_depot">Kurir depot</option><option value="ambil_di_depot">Ambil di depot</option></select></label></div>
        <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Deskripsi</span><textarea name="description" rows="3" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-normal" /></label>
        <label className="block text-sm font-medium text-slate-700">Foto JPG/PNG/WebP<input name="image" type="file" accept="image/png,image/jpeg,image/webp" className="mt-1.5 block w-full text-sm" /></label><Button disabled={busy}><Box size={16} />Simpan produk</Button>
      </form></Panel>
      <Panel><h3 className="text-lg font-bold text-prussian">POS depot</h3><p className="mt-1 text-sm text-slate-500">Penjualan langsung tercatat sebagai transaksi dan mengurangi stok.</p><form className="mt-4 space-y-3" onSubmit={async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)); try { await api('/app/pos', { method: 'POST', body: JSON.stringify({ ...f, quantity: Number(f.quantity) }) }); setNotice('Transaksi POS dicatat dan stok diperbarui.'); e.currentTarget.reset(); await refresh(); } catch (err) { setNotice(err.message); } }}>
        <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Produk</span><select name="id_product" required className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5"><option value="">Pilih produk</option>{data.products?.map((p) => <option key={p.id_product} value={p.id_product}>{p.name} · stok {p.stock}</option>)}</select></label>
        <div className="grid grid-cols-2 gap-3"><Field label="Jumlah" name="quantity" type="number" min="1" defaultValue="1" required /><label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Pembayaran</span><select name="payment_method" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5"><option value="tunai">Tunai</option><option value="qris">QRIS</option><option value="transfer_bank">Transfer</option><option value="e_wallet">Dompet digital</option></select></label></div>
        <Field label="Nama pelanggan (opsional)" name="customer_name" /><Field label="Telepon pelanggan (opsional)" name="customer_phone" /><Button type="submit"><ShoppingBag size={16} />Catat penjualan</Button>
      </form></Panel>
      <Panel><h3 className="text-lg font-bold text-prussian">Promosi voucher</h3><form className="mt-4 space-y-3" onSubmit={async (e) => { e.preventDefault(); const form = new FormData(e.currentTarget); const payload = Object.fromEntries(form.entries()); try { await api('/app/seller/vouchers', { method: 'POST', body: JSON.stringify({ ...payload, discount_value: Number(payload.discount_value), minimum_order: Number(payload.minimum_order || 0) }) }); setNotice('Voucher toko berhasil dibuat.'); e.currentTarget.reset(); } catch (err) { setNotice(err.message); } }}>
        <div className="grid grid-cols-2 gap-3"><Field label="Kode voucher" name="code" required /><label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Jenis diskon</span><select name="discount_type" className="focus-ring w-full rounded-xl border border-slate-200 px-3 py-2.5"><option value="percent">Persentase</option><option value="fixed">Potongan rupiah</option></select></label></div>
        <div className="grid grid-cols-2 gap-3"><Field label="Nilai diskon" name="discount_value" type="number" min="1" required /><Field label="Minimum belanja" name="minimum_order" type="number" min="0" defaultValue="0" /></div>
        <div className="grid grid-cols-2 gap-3"><Field label="Mulai" name="starts_at" type="datetime-local" required /><Field label="Berakhir" name="ends_at" type="datetime-local" required /></div><Button>Buat voucher</Button>
      </form></Panel>
    </div>
    <Panel><h3 className="text-lg font-bold text-prussian">Katalog & stok</h3><div className="mt-3 divide-y divide-slate-100">{data.products?.map((p) => <div key={p.id_product} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><b>{p.name}</b><p className="text-sm text-slate-500">{money(p.price)} · {p.unit}</p></div><label className="flex items-center gap-2 text-sm">Stok<input className="focus-ring w-20 rounded-lg border border-slate-200 px-2 py-1.5" type="number" min="0" defaultValue={p.stock} onBlur={async (e) => { if (Number(e.target.value) !== Number(p.stock)) { try { await api(`/app/seller/products/${p.id_product}`, { method: 'PATCH', body: JSON.stringify({ stock: Number(e.target.value) }) }); setNotice('Stok diperbarui.'); refresh(); } catch (err) { setNotice(err.message); } } }} /></label></div>)}</div></Panel>
    <Panel><h3 className="text-lg font-bold text-prussian">Pesanan terbaru</h3><div className="mt-3 divide-y divide-slate-100">{data.orders?.map((o) => <div key={o.id_transaksi} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><b>{o.product_name}</b><p className="text-sm text-slate-500">{o.buyer_name} · {o.jumlah_galon} unit · {money(o.total_bayar)} · {o.status_bayar}</p></div><div className="flex gap-2">{['lunas', 'menunggu_bukti'].includes(o.status_bayar) && o.status_pengiriman === 'menunggu' && <Button className="px-3 py-2 text-xs" onClick={async () => { try { await api(`/app/seller/orders/${o.id_transaksi}`, { method: 'PATCH', body: JSON.stringify({ status_pengiriman: 'diproses' }) }); setNotice('Pesanan diproses.'); refresh(); } catch (e) { setNotice(e.message); } }}>Proses</Button>}{o.status_pengiriman === 'diproses' && <Button className="px-3 py-2 text-xs" onClick={async () => { try { await api(`/app/seller/orders/${o.id_transaksi}`, { method: 'PATCH', body: JSON.stringify({ status_pengiriman: 'diantar' }) }); setNotice('Pesanan sedang diantar.'); refresh(); } catch (e) { setNotice(e.message); } }}>Kirim</Button>}<Button variant="secondary" className="px-3 py-2 text-xs" onClick={() => onOpenChat({ id_user: o.id_user, name: o.buyer_name })}>Chat pelanggan</Button></div></div>)}{!data.orders?.length && <p className="py-3 text-sm text-slate-500">Belum ada pesanan online.</p>}</div></Panel>
  </div>;

  return <div className="space-y-5">
    <div className="rounded-2xl bg-gradient-to-r from-prussian to-[#1c5d7a] p-6 text-white"><p className="text-sm font-semibold uppercase tracking-wider text-sky-200">Control room</p><h2 className="mt-1 text-2xl font-bold">Dashboard administrator</h2><p className="mt-2 text-sm text-sky-100">Ringkasan dihitung langsung dari transaksi dan pengguna MySQL.</p></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Stat icon={ChartNoAxesCombined} label="Penjualan lunas" value={money(data.summary?.sales)} /><Stat icon={PackageCheck} label="Total pesanan" value={data.summary?.orders || 0} /><Stat icon={Store} label="Pembeli terdaftar" value={data.summary?.buyers || 0} /><Stat icon={Activity} label="Produk terlaris" value={data.top_products?.[0]?.name || '—'} note={data.top_products?.[0] ? `${data.top_products[0].quantity} unit` : 'Belum ada transaksi'} /></div>
    <AdminSalesReport />
    <div className="grid gap-5 lg:grid-cols-2"><Panel><h3 className="text-lg font-bold text-prussian">Top seller</h3><div className="mt-3 divide-y divide-slate-100">{data.top_sellers?.map((s, i) => <div key={s.name} className="flex items-center justify-between py-3"><div className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-lg bg-water font-bold text-prussian">{i + 1}</span><div><b>{s.name}</b><p className="text-xs text-slate-500">{s.kecamatan} · {s.orders} pesanan</p></div></div><b>{money(s.sales)}</b></div>)}</div></Panel><Panel><h3 className="text-lg font-bold text-prussian">Produk paling diminati</h3><div className="mt-3 divide-y divide-slate-100">{data.top_products?.map((p) => <div key={p.name} className="flex justify-between py-3"><b>{p.name}</b><span className="text-sm text-muted">{p.quantity} unit · {p.orders} pesanan</span></div>)}</div></Panel></div>
    <Panel><h3 className="text-lg font-bold text-prussian">Pesanan terbaru</h3><div className="mt-3 divide-y divide-slate-100">{data.recent_orders?.map((o) => <div key={o.id_transaksi} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><b>{o.kode_transaksi} · {o.nama_paket}</b><p className="text-sm text-slate-500">{o.buyer_name} · {o.nama_depot} · {money(o.total_bayar)}</p></div>{o.status_bayar === 'menunggu_verifikasi' && <div className="flex gap-2"><Button className="px-3 py-2 text-xs" onClick={async () => { try { await api(`/admin/verify-payment/${o.id_transaksi}`, { method: 'PATCH', body: JSON.stringify({ status_bayar: 'lunas' }) }); setNotice('Pembayaran diverifikasi.'); refresh(); } catch (e) { setNotice(e.message); } }}>Setujui</Button><Button variant="secondary" className="px-3 py-2 text-xs" onClick={async () => { try { await api(`/admin/verify-payment/${o.id_transaksi}`, { method: 'PATCH', body: JSON.stringify({ status_bayar: 'ditolak' }) }); setNotice('Pembayaran ditolak.'); refresh(); } catch (e) { setNotice(e.message); } }}>Tolak</Button></div>}</div>)}</div></Panel>
    <Panel><h3 className="text-lg font-bold text-prussian">Pengajuan retur</h3><div className="mt-3 divide-y divide-slate-100">{data.pending_returns?.map((item) => <div key={item.id_return} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><b>{item.kode_transaksi} · {item.buyer_name}</b><p className="text-sm text-slate-500">{item.reason} · {item.description}</p></div><div className="flex gap-2"><Button className="px-3 py-2 text-xs" onClick={async () => { try { await api(`/app/admin/returns/${item.id_return}`, { method: 'PATCH', body: JSON.stringify({ status: 'disetujui' }) }); setNotice('Retur disetujui.'); refresh(); } catch (e) { setNotice(e.message); } }}>Setujui</Button><Button variant="secondary" className="px-3 py-2 text-xs" onClick={async () => { try { await api(`/app/admin/returns/${item.id_return}`, { method: 'PATCH', body: JSON.stringify({ status: 'ditolak' }) }); setNotice('Retur ditolak.'); refresh(); } catch (e) { setNotice(e.message); } }}>Tolak</Button></div></div>)}{!data.pending_returns?.length && <p className="py-3 text-sm text-slate-500">Tidak ada pengajuan retur yang menunggu.</p>}</div></Panel>
    <Panel><h3 className="text-lg font-bold text-prussian">Verifikasi depot penjual</h3><div className="mt-3 divide-y divide-slate-100">{data.pending_depots?.map((depot) => <div key={depot.id_depot} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><b>{depot.nama_depot}</b><p className="text-sm text-slate-500">{depot.full_name} · {depot.email} · {depot.kecamatan}</p></div><div className="flex gap-2"><Button className="px-3 py-2 text-xs" onClick={async () => { try { await api(`/admin/verify-depot/${depot.id_depot}`, { method: 'PATCH', body: JSON.stringify({ status: 'verified' }) }); setNotice('Depot diverifikasi.'); refresh(); } catch (e) { setNotice(e.message); } }}>Verifikasi</Button><Button variant="secondary" className="px-3 py-2 text-xs" onClick={async () => { try { await api(`/admin/verify-depot/${depot.id_depot}`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected' }) }); setNotice('Pendaftaran depot ditolak.'); refresh(); } catch (e) { setNotice(e.message); } }}>Tolak</Button></div></div>)}{!data.pending_depots?.length && <p className="py-3 text-sm text-slate-500">Tidak ada depot yang menunggu verifikasi.</p>}</div></Panel>
    <PendingCourierPanel setNotice={setNotice} refresh={refresh} />
  </div>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState(() => isMarketplacePath(window.location.pathname) ? 'katalog' : 'peta');
  const [showAuth, setShowAuth] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [products, setProducts] = useState([]);
  const [crisis, setCrisis] = useState([]);
  const [sources, setSources] = useState([]);
  const [depots, setDepots] = useState([]);
  const [selectedMapLocation, setSelectedMapLocation] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [payment, setPayment] = useState('');
  const [delivery, setDelivery] = useState('');
  const [sellerType, setSellerType] = useState('');
  const [minRating, setMinRating] = useState('');
  const [sort, setSort] = useState('recommended');
  const [notice, setNotice] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [detailProduct, setDetailProduct] = useState(null);
  const [chatProduct, setChatProduct] = useState(null);
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [apiStatus, setApiStatus] = useState({ checking: true, online: false, database: 'unknown', message: '' });

  const refreshApiStatus = useCallback(async () => {
    setApiStatus((current) => ({ ...current, checking: true }));
    const result = await checkApiHealth();
    setApiStatus({ ...result, checking: false });
  }, []);

  function focusMapLocation(location) {
    setSelectedMapLocation(location);
    document.getElementById('air-pasti-map')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  const refreshData = useCallback(async () => {
    try {
      const [p, c, s, d] = await Promise.all([api('/app/products'), api('/geospatial/titik-prioritas'), api('/geospatial/sumber-air'), api('/marketplace/depots')]);
      setProducts(p.data || []); setCrisis(c.data || []); setSources(s.data || []); setDepots(d.data || []);
    } catch (e) { setNotice(e.message); }
  }, []);
  const refreshDashboard = useCallback(async () => {
    const requestedRole = dashboardPathRoles.get(window.location.pathname);
    if (!localStorage.getItem('air_pasti_token')) {
      setDashboard(null);
      if (requestedRole) {
        window.history.replaceState({}, '', appHomePath);
        setPage('peta');
        setShowAuth(true);
      }
      return;
    }
    try {
      const profile = await api('/auth/me');
      setUser(profile.user);
      setDashboard(await api('/app/dashboard'));
      const rolePath = dashboardPaths[profile.user.role];
      if (requestedRole) {
        if (requestedRole !== profile.user.role) {
          setAccessDenied(true);
          setPage('dashboard');
        } else {
          if (window.location.pathname !== rolePath) window.history.replaceState({}, '', rolePath);
          setAccessDenied(false);
          setPage('dashboard');
        }
      } else {
        setAccessDenied(false);
      }
    }
    catch (e) {
      localStorage.removeItem('air_pasti_token');
      setUser(null);
      setDashboard(null);
      setAccessDenied(false);
      if (requestedRole) {
        window.history.replaceState({}, '', appHomePath);
        setPage('peta');
        setShowAuth(true);
      }
      setNotice(e.message);
    }
  }, []);
  useEffect(() => { refreshApiStatus(); refreshData(); refreshDashboard(); }, [refreshApiStatus, refreshData, refreshDashboard]);
  useEffect(() => {
    if (dashboardPathRoles.has(window.location.pathname) && !localStorage.getItem('air_pasti_token')) {
      window.history.replaceState({}, '', appHomePath);
      setPage('peta');
      setShowAuth(true);
    }
  }, []);
  useEffect(() => {
    const handleSessionExpired = () => {
      setUser(null);
      setDashboard(null);
      setAccessDenied(false);
      setPage(isMarketplacePath(window.location.pathname) ? 'katalog' : 'peta');
      if (dashboardPathRoles.has(window.location.pathname)) window.history.replaceState({}, '', appHomePath);
      setShowAuth(true);
      setNotice('Sesi Anda berakhir. Silakan masuk kembali.');
    };
    window.addEventListener('air-pasti:session-expired', handleSessionExpired);
    return () => window.removeEventListener('air-pasti:session-expired', handleSessionExpired);
  }, []);
  useEffect(() => {
    const handlePopState = () => {
      if (!dashboardPathRoles.has(window.location.pathname)) {
        setAccessDenied(false);
        setPage(isMarketplacePath(window.location.pathname) ? 'katalog' : 'peta');
      }
      refreshDashboard();
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [refreshDashboard]);
  useEffect(() => {
    if (selectedProduct && user?.role === 'pembeli') {
      api('/app/addresses').then((result) => setSavedAddresses(result.data || [])).catch((e) => setNotice(e.message));
    }
  }, [selectedProduct, user]);

  const filtered = useMemo(() => {
    const matches = products.filter((p) => {
    const text = `${p.name} ${p.seller_name} ${p.description || ''}`.toLowerCase();
    const price = Number(p.promo_price ?? p.price);
    return text.includes(search.toLowerCase()) && (!category || p.category === category)
      && (!payment || String(p.payment_methods || '').split(',').includes(payment))
      && (!delivery || p.delivery_mode === delivery || p.delivery_mode === 'keduanya')
      && (!sellerType || p.seller_type === sellerType)
      && (!minRating || Number(p.rating) >= Number(minRating))
      && Number.isFinite(price);
    });
    return [...matches].sort((a, b) => {
      const priceA = Number(a.promo_price ?? a.price);
      const priceB = Number(b.promo_price ?? b.price);
      if (sort === 'lowest') return priceA - priceB;
      if (sort === 'highest') return priceB - priceA;
      if (sort === 'rating') return Number(b.rating || 0) - Number(a.rating || 0);
      if (sort === 'promo') {
        const discountA = Number(a.price || 0) - Number(a.promo_price ?? a.price);
        const discountB = Number(b.price || 0) - Number(b.promo_price ?? b.price);
        return discountB - discountA;
      }
      return 0;
    });
  }, [products, search, category, payment, delivery, sellerType, minRating, sort]);

  async function saveWishlist(product) {
    if (!user) return setShowAuth(true);
    try { await api(`/app/wishlist/${product.id_product}`, { method: 'POST' }); setNotice('Produk disimpan ke wishlist.'); }
    catch (e) { setNotice(e.message); }
  }
  async function addToCart(product) {
    if (!user) return setShowAuth(true);
    if (user.role !== 'pembeli') return setNotice('Keranjang hanya tersedia untuk akun pembeli.');
    try {
      await api(`/app/cart/${product.id_product}`, { method: 'POST', body: JSON.stringify({ quantity: 1 }) });
      setNotice(`${displayProductName(product.name)} ditambahkan ke keranjang.`);
    } catch (e) { setNotice(e.message); }
  }
  function openCheckout(product) {
    setDetailProduct(null);
    if (user?.role === 'pembeli') setSelectedProduct(product);
    else if (user) setNotice('Checkout hanya tersedia untuk akun pembeli.');
    else setShowAuth(true);
  }
  function openProductChat(product) {
    setDetailProduct(null);
    if (user) setChatProduct({ id_user: product.seller_id, name: displaySellerName(product.seller_name), currentUserId: user.id_user });
    else setShowAuth(true);
  }
  async function submitOrder(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fields = Object.fromEntries(form.entries());
    const defaultAddress = savedAddresses.find((address) => Number(address.is_default) === 1) || savedAddresses[0];
    if (fields.payment_method !== 'cod' && !form.get('proof')?.size) {
      setNotice('Unggah bukti pembayaran untuk metode non-COD.');
      return;
    }
    try {
      const result = await api('/app/orders', { method: 'POST', body: JSON.stringify({
        id_product: selectedProduct.id_product,
        id_address: fields.id_address ? Number(fields.id_address)
          : (!Object.prototype.hasOwnProperty.call(fields, 'id_address') && !fields.address?.trim() ? defaultAddress?.id_address : undefined),
        quantity: Number(fields.quantity), payment_method: fields.payment_method,
        delivery_method: fields.delivery_method,
        address: fields.address, latitude: Number(fields.latitude), longitude: Number(fields.longitude), voucher_code: fields.voucher_code || undefined
      }) });
      const proof = form.get('proof');
      if (proof?.size) {
        const upload = new FormData(); upload.append('bukti_transfer', proof);
        await api(`/orders/${result.order.id_transaksi}/upload-payment`, { method: 'POST', body: upload });
      }
      setNotice(`Pesanan ${result.order.kode_transaksi} dibuat · total ${money(result.order.total_bayar)}.`);
      setSelectedProduct(null); openRoleDashboard(user.role); await refreshData(); await refreshDashboard();
    } catch (e) { setNotice(e.message); }
  }
  function signOut() {
    localStorage.removeItem('air_pasti_token');
    setUser(null);
    setDashboard(null);
    setAccessDenied(false);
    setPage('peta');
    window.history.replaceState({}, '', appHomePath);
    setNotice('Anda telah keluar.');
  }
  function navigateToPage(nextPage) {
    const nextPath = nextPage === 'katalog' ? marketplacePath : appHomePath;
    if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath);
    setAccessDenied(false);
    setPage(nextPage);
  }
  function openRoleDashboard(role) {
    const path = dashboardPaths[role];
    if (path) {
      window.history.pushState({}, '', path);
      setAccessDenied(false);
    }
    setPage('dashboard');
  }
  const nav = [
    { id: 'peta', label: 'Peta air', icon: MapPin },
    { id: 'katalog', label: 'Belanja', icon: Store },
    { id: 'kualitas', label: 'Kualitas', icon: FlaskConical },
    { id: 'lapor', label: 'Lapor krisis', icon: TriangleAlert },
    ...(user ? [{ id: 'dashboard', label: 'Dashboard', icon: user.role === 'admin' ? ShieldCheck : user.role === 'penjual' ? Box : user.role === 'kurir' ? Truck : ShoppingBag }] : [])
  ];

  return <div className="min-h-screen bg-transparent">
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 shadow-sm backdrop-blur"><div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
      <button className="flex items-center gap-3 text-left" onClick={() => navigateToPage('peta')}><span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-prussian to-[#1c5d7a] text-white shadow-md"><Droplets size={24} /></span><span><b className="block text-lg leading-tight tracking-tight text-prussian">AIR PASTI</b><span className="text-xs text-muted">Air bersih untuk Bangka</span></span></button>
      <nav className="hidden items-center gap-1 lg:flex">{nav.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => id === 'dashboard' ? openRoleDashboard(user.role) : navigateToPage(id)} className={`focus-ring inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${page === id ? 'bg-prussian text-white shadow-sm' : 'text-slate-600 hover:bg-sky-50 hover:text-prussian'}`}><Icon size={16} />{label}</button>)}</nav>
      <div className="hidden items-center gap-2 lg:flex">{user ? <><span className="max-w-40 truncate text-sm font-semibold text-prussian">{user.full_name}</span><Button variant="secondary" className="px-3" onClick={signOut}><LogOut size={16} />Keluar</Button></> : <Button onClick={() => setShowAuth(true)}><LogIn size={16} />Masuk / Daftar</Button>}</div>
      <button className="focus-ring rounded-xl p-2 text-prussian lg:hidden" onClick={() => setMenuOpen(!menuOpen)} aria-label="Navigasi"><Menu /></button>
    </div>{menuOpen && <div className="border-t border-slate-200 bg-white p-3 lg:hidden">{nav.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => { id === 'dashboard' ? openRoleDashboard(user.role) : navigateToPage(id); setMenuOpen(false); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left font-semibold text-prussian"><Icon size={18} />{label}</button>)}{user ? <button onClick={signOut} className="flex w-full items-center gap-3 px-3 py-3 text-left text-sm text-red-700"><LogOut size={18} />Keluar</button> : <button onClick={() => { setShowAuth(true); setMenuOpen(false); }} className="flex w-full items-center gap-3 px-3 py-3 text-left text-sm text-prussian"><LogIn size={18} />Masuk atau daftar</button>}</div>}</header>

    <main className="mx-auto max-w-7xl px-4 pb-24 pt-7 sm:px-6 sm:py-10 lg:px-8">
      {(!apiStatus.checking && !apiStatus.online) && <div role="alert" className="mb-5 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between">
        <div><p className="font-bold">Server API AIR PASTI belum dapat dijangkau</p><p className="mt-1">{apiStatus.message}</p><p className="mt-1 text-xs">Jalankan <b>start-air-pasti.bat</b>, tunggu backend aktif, lalu coba kembali.</p></div>
        <Button variant="secondary" className="shrink-0 border-red-200 text-red-800" onClick={refreshApiStatus} disabled={apiStatus.checking}><Activity size={16} />Coba Lagi</Button>
      </div>}
      {notice && <div role="status" className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-prussian"><span>{notice}</span><button aria-label="Tutup notifikasi" onClick={() => setNotice('')}><X size={17} /></button></div>}
      {accessDenied && <Panel className="py-14 text-center"><ShieldCheck className="mx-auto text-red-600" size={36} /><h1 className="mt-3 text-xl font-bold text-prussian">Akses ditolak</h1><p className="mx-auto mt-2 max-w-lg text-sm text-slate-500">Akun {user?.role || 'ini'} tidak memiliki izin untuk membuka dashboard pada URL tersebut.</p><Button className="mt-5" onClick={() => openRoleDashboard(user?.role)}>Kembali ke dashboard saya</Button></Panel>}
      {!accessDenied && page === 'peta' && <div className="space-y-6">
        <section className="grid items-center gap-6 rounded-3xl bg-prussian px-6 py-8 text-white sm:px-9 sm:py-10 lg:grid-cols-[1.2fr_.8fr]"><div><p className="text-sm font-semibold uppercase tracking-[.2em] text-sky-200">Data publik · Bangka</p><h1 className="mt-3 max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">Temukan air bersih. Pahami kondisi wilayah.</h1><p className="mt-4 max-w-xl text-sm leading-6 text-slate-200 sm:text-base">Peta titik krisis, sumber air, dan depot mitra dalam satu layanan informasi yang mudah diakses.</p><Button variant="secondary" className="mt-6" onClick={() => navigateToPage('katalog')}>Jelajahi depot <ArrowRight size={16} /></Button></div><div className="grid grid-cols-3 gap-3">{[['Titik krisis', crisis.length, 'text-red-200'], ['Sumber air', sources.length, 'text-sky-200'], ['Depot mitra', depots.length, 'text-emerald-200']].map(([label, count, color]) => <div key={label} className="rounded-2xl border border-white/15 bg-white/5 p-4"><p className={`text-xs ${color}`}>{label}</p><p className="mt-2 text-3xl font-bold">{count}</p></div>)}</div></section>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(280px,.45fr)]"><Panel className="min-w-0 p-4 sm:p-5"><div className="mb-4"><h2 className="text-xl font-bold text-prussian">Peta kondisi air Bangka</h2><p className="mt-1 text-sm text-slate-500">Pilih penanda atau kartu lokasi untuk melihat posisi lebih dekat.</p></div><MapView crisis={crisis} sources={sources} depots={depots} selectedKey={selectedMapLocation?.key} onSelectLocation={setSelectedMapLocation} /></Panel><Panel className="lg:max-h-[538px] lg:overflow-hidden"><h2 className="text-xl font-bold text-prussian">Lokasi prioritas</h2><p className="mt-1 text-sm text-slate-500">Pilih lokasi untuk menyorotnya di peta.</p><div className="mt-3 max-h-[430px] space-y-2 overflow-y-auto pr-1">{crisis.slice(0, 5).map((p) => {
          const key = `crisis-${p.id_titik}`;
          const mappable = hasValidCoordinates(p.latitude, p.longitude);
          return <button type="button" key={p.id_titik} disabled={!mappable} onClick={() => focusMapLocation({ key, position: [Number(p.latitude), Number(p.longitude)], title: p.nama_lokasi })} aria-pressed={selectedMapLocation?.key === key} className={`w-full rounded-xl p-3 text-left transition focus-ring disabled:cursor-not-allowed disabled:opacity-60 ${selectedMapLocation?.key === key ? 'bg-sky-50 ring-2 ring-sky-500' : 'bg-alabaster hover:bg-sky-50'}`}><div className="flex items-center justify-between gap-2"><b className="text-prussian">{p.nama_lokasi}</b><span className="rounded-full px-2 py-1 text-xs font-bold capitalize text-white" style={{ backgroundColor: crisisColors[p.tingkat_krisis] }}>{p.tingkat_krisis}</span></div><p className="mt-1 text-xs text-slate-500">{p.kecamatan}, {p.kabupaten || 'Bangka'}</p><p className="mt-2 text-sm text-slate-600">{p.keterangan || 'Belum ada keterangan tambahan.'}</p><span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-sky-700"><MapPin size={14} />{mappable ? 'Lihat di peta' : 'Koordinat belum tersedia'}</span></button>;
        })}</div></Panel></div>
        <Panel><h2 className="text-xl font-bold text-prussian">Sumber air terdata</h2><p className="mt-1 text-sm text-slate-500">Pilih sumber air untuk melihat lokasinya di peta.</p><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{sources.map((s) => {
          const key = `source-${s.id_sumber}`;
          const mappable = hasValidCoordinates(s.latitude, s.longitude);
          return <button type="button" key={s.id_sumber} disabled={!mappable} onClick={() => focusMapLocation({ key, position: [Number(s.latitude), Number(s.longitude)], title: s.nama_sumber || s.jenis })} aria-pressed={selectedMapLocation?.key === key} className={`rounded-xl border p-4 text-left transition focus-ring disabled:cursor-not-allowed disabled:opacity-60 ${selectedMapLocation?.key === key ? 'border-sky-400 bg-sky-50' : 'border-slate-100 hover:border-sky-200 hover:bg-sky-50'}`}><span className="flex items-start justify-between gap-2"><b>{s.nama_sumber || s.jenis}</b><Droplets size={17} className="shrink-0 text-muted" /></span><span className="mt-1 block text-sm text-slate-500">{s.jenis} · {s.kualitas_air || 'kualitas belum dicatat'}</span><span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-sky-700"><MapPin size={14} />{mappable ? 'Lihat di peta' : 'Koordinat belum tersedia'}</span></button>;
        })}</div></Panel>
        <Panel><h2 className="text-xl font-bold text-prussian">Depot mitra terverifikasi</h2><p className="mt-1 text-sm text-slate-500">Pilih depot untuk melihat lokasinya di peta.</p><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{depots.map((depot) => {
          const key = `depot-${depot.id_depot}`;
          const mappable = hasValidCoordinates(depot.latitude, depot.longitude);
          return <button type="button" key={depot.id_depot} disabled={!mappable} onClick={() => focusMapLocation({ key, position: [Number(depot.latitude), Number(depot.longitude)], title: depot.nama_depot })} aria-pressed={selectedMapLocation?.key === key} className={`rounded-xl border p-4 text-left transition focus-ring disabled:cursor-not-allowed disabled:opacity-60 ${selectedMapLocation?.key === key ? 'border-emerald-400 bg-emerald-50' : 'border-slate-100 hover:border-emerald-200 hover:bg-emerald-50'}`}><span className="flex items-start justify-between gap-2"><b>{depot.nama_depot}</b><Store size={17} className="shrink-0 text-muted" /></span><span className="mt-1 block text-sm text-slate-500">{depot.kecamatan}</span><span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-sky-700"><MapPin size={14} />{mappable ? 'Lihat di peta' : 'Koordinat belum tersedia'}</span></button>;
        })}</div></Panel>
      </div>}

      {!accessDenied && page === 'katalog' && <div className="space-y-6">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-prussian via-[#194c69] to-[#2e7993] px-5 py-6 text-white sm:px-8 sm:py-8">
          <div className="absolute -right-14 -top-20 h-52 w-52 rounded-full border-[32px] border-white/5"></div>
          <div className="relative max-w-2xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-sky-200">Marketplace AIR PASTI</p><h1 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">Air bersih langsung dari depot terverifikasi</h1><p className="mt-2 text-sm text-sky-100">Pesan galon, paket langganan, pengeboran, atau layanan filter.</p></div>
          <label className="relative mt-5 block max-w-3xl"><Search className="absolute left-4 top-3.5 text-slate-400" size={19} /><input className="focus-ring h-12 w-full rounded-xl border-0 bg-white pl-12 pr-4 text-prussian shadow-lg placeholder:text-slate-400" placeholder="Cari produk, depot, atau kecamatan" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        </section>
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[
          ['Galon isi ulang', 'Isi ulang', Droplets, 'galon-isi-ulang'],
          ['Air kemasan', 'Botol & gelas', Store, 'air-kemasan'],
          ['Air mineral', 'Kemasan mineral', Droplets, 'air-mineral'],
          ['Air isi ulang', 'Layanan isi', Droplets, 'air-isi-ulang'],
          ['Galon kosong', 'Galon baru & bekas', Box, 'galon-kosong'],
          ['Perlengkapan', 'Tutup, segel, keran', ShieldCheck, 'perlengkapan-depot'],
          ['Pengeboran', 'Sumur bor', Box, 'sumur-bor'],
          ['Filter air', 'Perawatan', ShieldCheck, 'filter-air'],
          ['Paket langganan', 'Bulanan', PackageCheck, 'paket-langganan']
        ].map(([label, note, Icon, value]) => <button key={label} onClick={() => setCategory(category === value ? '' : value)} className={`flex min-h-20 items-center gap-3 rounded-2xl border p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${category === value ? 'border-sky-400 bg-sky-50 ring-2 ring-sky-100' : 'border-slate-200 bg-white hover:border-sky-200'}`}><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-50 text-prussian"><Icon size={21} /></span><span className="min-w-0"><b className="block text-sm text-prussian">{label}</b><span className="text-xs text-slate-500">{note}</span></span></button>)}</section>
        <div id="catalog-products" className="scroll-mt-24 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-muted">Rekomendasi untuk Anda</p><h2 className="mt-1 text-2xl font-bold text-prussian">Produk & depot air bersih</h2></div><div className="grid grid-cols-2 gap-2 sm:flex"><select className="focus-ring min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">Semua kategori</option>{[...new Set(products.map((p) => p.category).filter(Boolean))].map((c) => <option key={c}>{c}</option>)}</select><select className="focus-ring min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" value={sort} onChange={(e) => setSort(e.target.value)}><option value="recommended">Rekomendasi</option><option value="lowest">Harga terendah</option><option value="highest">Harga tertinggi</option><option value="rating">Penilaian tertinggi</option><option value="promo">Promo terbaik</option></select></div></div>
        <div className="grid gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-2 lg:grid-cols-4"><select aria-label="Metode pembayaran" className="focus-ring min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" value={payment} onChange={(e) => setPayment(e.target.value)}><option value="">Semua pembayaran</option><option value="transfer_bank">Transfer</option><option value="qris">QRIS</option><option value="e_wallet">Dompet digital</option><option value="cod">COD</option></select><select aria-label="Metode pengiriman" className="focus-ring min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" value={delivery} onChange={(e) => setDelivery(e.target.value)}><option value="">Semua pengiriman</option><option value="kurir_depot">Kurir depot</option><option value="ambil_di_depot">Ambil di depot</option></select><select aria-label="Tipe penjual" className="focus-ring min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" value={sellerType} onChange={(e) => setSellerType(e.target.value)}><option value="">Semua tipe penjual</option><option value="depot_isi_ulang">Depot isi ulang</option><option value="amdk">AMDK</option><option value="pengeboran">Pengeboran</option><option value="filter">Filter air</option></select><select aria-label="Penilaian" className="focus-ring min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" value={minRating} onChange={(e) => setMinRating(e.target.value)}><option value="">Semua penilaian</option><option value="4">4★ ke atas</option><option value="3">3★ ke atas</option></select></div>
        {(search || category || payment || delivery || sellerType || minRating) && <div className="flex flex-wrap items-center gap-2 text-xs"><span className="font-semibold text-slate-500">Filter aktif:</span>{search && <span className="rounded-full bg-sky-50 px-3 py-1.5 text-prussian">Cari: {search}</span>}{category && <span className="rounded-full bg-sky-50 px-3 py-1.5 text-prussian">{category}</span>}<button type="button" onClick={() => { setSearch(''); setCategory(''); setPayment(''); setDelivery(''); setSellerType(''); setMinRating(''); }} className="font-bold text-red-600 hover:underline">Hapus semua</button></div>}
        {!search && !category && !payment && !delivery && !sellerType && !minRating ? <div className="space-y-8">{[...new Set(products.map((p) => p.category).filter(Boolean))].map((categoryName) => {
          const categoryProducts = products.filter((p) => p.category === categoryName).slice(0, 5);
          const title = ({ 'air-isi-ulang': 'Air Isi Ulang', 'air-kemasan': 'Air Minum Kemasan', 'air-mineral': 'Air Mineral', 'filter-air': 'Filter Air', 'galon-isi-ulang': 'Air Galon', 'galon-kosong': 'Galon Kosong', 'paket-langganan': 'Paket Langganan', 'perlengkapan-depot': 'Perlengkapan Depot', 'sumur-bor': 'Sumur Bor' })[categoryName] || categoryName.replaceAll('-', ' ');
          return <section key={categoryName} className="space-y-4">
            <div className="flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.14em] text-muted">Kategori</p><h3 className="mt-1 text-xl font-bold capitalize text-prussian">{title}</h3></div><Button variant="quiet" className="px-2" onClick={() => { setCategory(categoryName); document.getElementById('catalog-products')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>Lihat semua <ArrowRight size={15} /></Button></div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">{categoryProducts.map((p) => <ProductCard key={p.id_product} product={p} user={user} onOrder={openCheckout} onChat={openProductChat} onOpenDetails={setDetailProduct} onWishlist={saveWishlist} onAddCart={addToCart} />)}</div>
          </section>;
        })}</div> : filtered.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{filtered.map((p) => <ProductCard key={p.id_product} product={p} user={user} onOrder={openCheckout} onChat={openProductChat} onOpenDetails={setDetailProduct} onWishlist={saveWishlist} onAddCart={addToCart} />)}</div> : <Panel className="py-12 text-center"><Store className="mx-auto text-muted" size={32} /><h2 className="mt-3 text-lg font-bold text-prussian">Belum ada produk yang cocok</h2><p className="mt-1 text-sm text-slate-500">Coba kata kunci atau filter yang berbeda.</p><Button variant="secondary" className="mt-4" onClick={() => { setSearch(''); setCategory(''); setPayment(''); setDelivery(''); setSellerType(''); setMinRating(''); }}>Hapus filter</Button></Panel>}
      </div>}
      {!accessDenied && page === 'kualitas' && <WaterQuality depots={depots} />}
      {!accessDenied && page === 'lapor' && <CrisisReport onNotice={setNotice} />}
      {!accessDenied && page === 'dashboard' && user && <Dashboard user={user} data={dashboard} refresh={refreshDashboard} refreshCatalog={refreshData} setNotice={setNotice} onBrowse={() => navigateToPage('katalog')} onOpenChat={(target) => setChatProduct({ ...target, currentUserId: user.id_user })} />}
      {!accessDenied && page === 'dashboard' && !user && <Panel className="py-14 text-center"><ShieldCheck className="mx-auto text-muted" size={34} /><h2 className="mt-3 text-xl font-bold text-prussian">Masuk untuk membuka dashboard</h2><Button className="mt-4" onClick={() => setShowAuth(true)}>Masuk atau daftar</Button></Panel>}
    </main>
    <footer className="border-t border-slate-200 bg-white"><div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8"><span>© AIR PASTI · Informasi dan layanan air bersih Bangka</span><span>Informasi kualitas air memerlukan pengujian resmi dan pembaruan rutin.</span></div></footer>
    <nav className="fixed inset-x-0 bottom-0 z-40 grid border-t border-slate-200 bg-white/95 px-2 py-2 shadow-[0_-6px_20px_rgba(16,42,67,0.08)] backdrop-blur md:hidden" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
      {nav.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => id === 'dashboard' ? openRoleDashboard(user.role) : navigateToPage(id)} className={`focus-ring flex flex-col items-center gap-1 rounded-lg py-1 text-[11px] font-semibold ${page === id ? 'text-aqua-600' : 'text-slate-500'}`}><Icon size={19} />{label}</button>)}
    </nav>

    {showAuth && <AuthDialog onClose={() => setShowAuth(false)} onSignedIn={(next, authResult) => {
      setUser(next);
      refreshDashboard();
      const rolePath = dashboardPaths[next.role];
      if (rolePath) window.history.pushState({}, '', rolePath);
      setAccessDenied(false);
      setPage('dashboard');
      if (authResult?.mode === 'register') setNotice('Registrasi berhasil. Akun tersimpan di database dan Anda sudah masuk.');
      if (next.role === 'kurir') setNotice('Anda masuk sebagai kurir. Lengkapi profil dan tunggu verifikasi admin.');
      if (next.role === 'penjual') setNotice('Anda masuk sebagai penjual. Status depot perlu diverifikasi sebelum berjualan.');
    }} />}
    {detailProduct && <ProductDetailDialog product={detailProduct} user={user} onClose={() => setDetailProduct(null)} onOrder={openCheckout} onWishlist={saveWishlist} onChat={openProductChat} />}
    {selectedProduct && <CheckoutDialog product={selectedProduct} addresses={savedAddresses} onClose={() => setSelectedProduct(null)} onSubmit={submitOrder} />}
    {chatProduct && <ChatDialog target={chatProduct} onClose={() => setChatProduct(null)} setNotice={setNotice} />}
  </div>;
}
