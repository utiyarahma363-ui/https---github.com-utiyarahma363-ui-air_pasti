import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowRight, BadgeCheck, Box, ChartNoAxesCombined, Droplets,
  FlaskConical, Heart, LogIn, LogOut, MapPin, Menu, MessageCircle, PackageCheck,
  Search, ShieldCheck, ShoppingBag, Store, TriangleAlert, Truck, X
} from 'lucide-react';
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet';
import { api, apiUrl } from './api';
import BuyerHighlights from './features/buyer/BuyerHighlights';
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
  return imageUrl.startsWith('/images/') ? imageUrl : apiUrl(imageUrl);
}

function getProductImageUrl(product) {
  if (product.image_url) return productImageUrl(product.image_url);
  const details = `${product.category || ''} ${product.name || ''}`.toLowerCase();
  const image = /sumur|bor/.test(details) ? 'sumur-bor.svg'
    : /filter/.test(details) ? 'filter-air.svg'
      : /kemasan|botol|amdk/.test(details) ? 'air-kemasan.svg'
        : /bulan/.test(details) ? 'paket-bulanan.svg'
          : /minggu|langganan/.test(details) ? 'paket-mingguan.svg'
            : 'galon-isi-ulang.svg';
  return `/images/products/${image}`;
}

function ProductDetailDialog({ product, user, onClose, onOrder, onWishlist, onChat }) {
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const image = getProductImageUrl(product);
  const price = Number(product.promo_price ?? product.price);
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
      <div className="relative min-h-64 bg-gradient-to-br from-sky-50 to-water md:min-h-[500px]">
        {image ? <img src={image} alt={product.name} className="absolute inset-0 h-full w-full object-cover" /> : <div className="grid h-full min-h-64 place-items-center"><Droplets size={76} className="text-aqua-600" /></div>}
        <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold capitalize text-prussian shadow">{product.category?.replaceAll('-', ' ') || 'Produk air bersih'}</span>
        {product.seller_name?.includes('(Demo)') && <span className="absolute bottom-4 left-4 rounded-full bg-slate-900/80 px-3 py-1.5 text-xs font-bold text-white">GAMBAR & PRODUK DEMO</span>}
      </div>
      <div className="flex flex-col p-5 sm:p-7">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-muted">Informasi produk</p>
        <h2 id="product-detail-title" className="mt-2 pr-7 text-2xl font-bold leading-tight text-prussian sm:text-3xl">{product.name}</h2>
        <p className="mt-2 text-sm text-slate-500">{product.seller_name} · {product.kecamatan}</p>
        <div className="mt-5 flex flex-wrap items-end gap-3">
          <p className="text-3xl font-extrabold text-aqua-600">{money(price)}</p>
          {product.promo_price != null && Number(product.promo_price) < Number(product.price) && <p className="pb-1 text-sm text-slate-400 line-through">{money(product.price)}</p>}
          <span className="mb-1 rounded-full bg-amber-50 px-2.5 py-1 text-sm font-bold text-amber-700">★ {Number(product.rating || 0).toFixed(1)}</span>
        </div>
        <p className="mt-5 text-sm leading-6 text-slate-600">{product.description || 'Produk air bersih dari depot mitra AIR PASTI.'}</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-sand p-3"><p className="text-xs text-slate-500">Ketersediaan</p><p className="mt-1 font-bold text-prussian">{Number(product.stock) > 0 ? `${product.stock} tersedia` : 'Stok habis'}</p></div>
          <div className="rounded-xl bg-sand p-3"><p className="text-xs text-slate-500">Satuan</p><p className="mt-1 font-bold capitalize text-prussian">{product.unit || 'per unit'}</p></div>
          {product.weight_gram > 0 && <div className="rounded-xl bg-sand p-3"><p className="text-xs text-slate-500">Perkiraan berat</p><p className="mt-1 font-bold text-prussian">{Number(product.weight_gram).toLocaleString('id-ID')} gram</p></div>}
          <div className="rounded-xl bg-sand p-3"><p className="text-xs text-slate-500">Toko</p><p className="mt-1 flex items-center gap-1.5 font-bold text-prussian">{product.seller_name?.includes('(Demo)') ? 'Data simulasi' : <><BadgeCheck size={15} className="text-emerald-600" /> Mitra terverifikasi</>}</p></div>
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
  return <div id="air-pasti-map" className="h-[360px] overflow-hidden rounded-xl border border-slate-200">
    <MapContainer center={[-2.1, 106.0]} zoom={8} scrollWheelZoom={false} className="h-full w-full">
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {crisis.filter((point) => hasValidCoordinates(point.latitude, point.longitude)).map((point) => {
        const position = [Number(point.latitude), Number(point.longitude)];
        return <LocationMarker key={`crisis-${point.id_titik}`} markerKey={`crisis-${point.id_titik}`} position={position} radius={9} color={crisisColors[point.tingkat_krisis]} selectedKey={selectedKey} onSelect={onSelectLocation} title={point.nama_lokasi}>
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
  </div>;
}

function AuthDialog({ onClose, onSignedIn }) {
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState('pembeli');
  const [captcha, setCaptcha] = useState(null);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const refreshCaptcha = useCallback(async () => {
    setCaptcha(null);
    setAnswer('');
    try { setCaptcha(await api('/auth/captcha')); }
    catch (e) { setError(e.message); }
  }, []);
  useEffect(() => {
    refreshCaptcha();
    const timer = window.setInterval(refreshCaptcha, 90 * 1000);
    return () => window.clearInterval(timer);
  }, [refreshCaptcha]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const payload = mode === 'login'
        ? { identifier: form.identifier, password: form.password, website: form.website, humanConfirmed: form.humanConfirmed === 'true', captchaId: captcha.captchaId, captchaAnswer: answer }
        : { ...form, role, humanConfirmed: form.humanConfirmed === 'true', captchaId: captcha.captchaId, captchaAnswer: answer };
      const result = await api(`/auth/${mode}`, { method: 'POST', body: JSON.stringify(payload) });
      localStorage.setItem('air_pasti_token', result.token);
      onSignedIn(result.user);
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
      <p className="mt-2 text-sm text-slate-500">Akun admin hanya dibuat melalui pengaturan server.</p>
      <form className="mt-6 space-y-4" onSubmit={submit}>
        <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">
          <input name="website" tabIndex="-1" autoComplete="off" />
        </div>
        {mode === 'login' ? <>
          <Field label="Email atau nomor telepon" name="identifier" autoComplete="username" required />
          <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        </> : <>
          <Field label="Nama lengkap" name="full_name" autoComplete="name" required />
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Nomor telepon" name="phone_number" autoComplete="tel" required /><Field label="Email" name="email" type="email" autoComplete="email" required /></div>
          <Field label="Password (minimal 8 karakter)" name="password" type="password" minLength="8" autoComplete="new-password" required />
          <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Jenis akun</span><select className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-2.5" value={role} onChange={(e) => setRole(e.target.value)}><option value="pembeli">Pembeli</option><option value="penjual">Penjual depot</option></select></label>
          {role === 'penjual' && <div className="space-y-3 rounded-xl bg-alabaster p-4">
            <Field label="Nama depot" name="depot_name" required /><Field label="Alamat depot" name="address" required />
            <div className="grid gap-3 sm:grid-cols-3"><Field label="Kecamatan" name="kecamatan" required /><Field label="Latitude" name="latitude" type="number" step="any" required /><Field label="Longitude" name="longitude" type="number" step="any" required /></div>
            <Field label="Izin Dinkes (opsional)" name="izin_dinkes" /><Field label="Sertifikat halal (opsional)" name="sertifikat_halal" />
          </div>}
        </>}
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-alabaster p-3">
          {captcha?.svg ? <img src={captcha.svg} alt={`Tantangan ${captcha.question}`} width="140" height="40" className="h-10 w-[140px] rounded-md border border-slate-200 bg-white" /> : <span className="grid h-10 w-[140px] place-items-center rounded-md bg-white text-xs text-slate-500">Memuat verifikasi...</span>}
          <label className="min-w-0 flex-1 text-xs text-slate-600">Jawab tantangan<input aria-label="Jawaban captcha" inputMode="numeric" autoComplete="off" className="focus-ring mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" value={answer} onChange={(e) => setAnswer(e.target.value)} required /></label>
          <Button type="button" variant="secondary" className="px-3" onClick={refreshCaptcha} aria-label="Ganti tantangan captcha">Ganti</Button>
          <p className="w-full text-[11px] text-slate-500">Tantangan otomatis diperbarui setiap 90 detik.</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700"><input name="humanConfirmed" type="checkbox" value="true" required className="h-4 w-4 accent-prussian" />Saya manusia dan bukan robot</label>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy || !captcha}>{busy ? 'Memproses...' : mode === 'login' ? 'Masuk' : 'Buat akun'}</Button>
      </form>
      <button className="mt-4 w-full text-center text-sm font-semibold text-muted hover:text-prussian" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); refreshCaptcha(); }}>{mode === 'login' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk'}</button>
    </Panel>
  </div>;
}

function ProductCard({ product, user, onOrder, onChat, onOpenDetails, onWishlist }) {
  const price = product.promo_price == null ? product.price : product.promo_price;
  return <article className="group flex overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_6px_20px_rgba(15,42,67,.06)] transition duration-200 hover:-translate-y-1 hover:border-sky-200 hover:shadow-[0_12px_28px_rgba(15,42,67,.12)]">
    <div className="flex w-full flex-col">
    <button type="button" onClick={() => onOpenDetails(product)} aria-label={`Lihat detail ${product.name}`} className="focus-ring relative block h-44 w-full overflow-hidden bg-gradient-to-br from-sky-50 to-water/70 text-left sm:h-48">
      <img src={getProductImageUrl(product)} alt={product.name} loading="lazy" decoding="async" width="800" height="600" className="h-full w-full object-cover transition duration-300 hover:scale-105" />
      <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-prussian shadow-sm">{product.category || 'Produk air'}</span>
      {product.promo_price != null && Number(product.promo_price) < Number(product.price) && <span className="absolute right-3 top-3 rounded-full bg-red-500 px-2 py-1 text-[10px] font-bold text-white">HEMAT</span>}
      {product.seller_name?.includes('(Demo)') && <span className="absolute bottom-3 left-3 rounded-full bg-slate-900/75 px-2.5 py-1 text-[10px] font-bold text-white">DEMO</span>}
      {user?.role === 'pembeli' && <span role="button" tabIndex={0} onClick={(event) => { event.stopPropagation(); onWishlist(product); }} onKeyDown={(event) => { if (event.key === 'Enter') { event.stopPropagation(); onWishlist(product); } }} className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-white/95 text-prussian shadow-md transition hover:scale-105 hover:text-red-500" aria-label={`Simpan ${product.name}`}><Heart size={17} /></span>}
    </button>
    <div className="flex flex-1 flex-col p-4">
      <div className="flex items-start justify-between gap-2"><button type="button" onClick={() => onOpenDetails(product)} className="focus-ring rounded text-left font-bold leading-snug text-prussian hover:text-aqua-600">{product.name}</button>{product.seller_name?.includes('(Demo)') ? <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">DEMO</span> : <BadgeCheck size={18} className="shrink-0 text-emerald-700" aria-label="Depot terverifikasi" />}</div>
      <p className="mt-1 text-sm text-slate-500">{product.seller_name} · {product.kecamatan}</p>
      <p className="mt-3 line-clamp-2 min-h-10 text-sm text-slate-600">{product.description || 'Produk air bersih dari depot mitra Bangka.'}</p>
      <button type="button" onClick={() => onOpenDetails(product)} className="focus-ring mt-2 inline-flex w-fit items-center gap-1 text-xs font-bold text-aqua-600 hover:text-prussian">Lihat detail <ArrowRight size={14} /></button>
      <div className="mt-auto pt-4"><div className="flex items-end justify-between gap-2"><div><p className="text-xl font-bold text-aqua-600">{money(price)}</p>{product.promo_price != null && Number(product.promo_price) < Number(product.price) && <p className="-mt-1 text-[11px] text-slate-400 line-through">{money(product.price)}</p>}<p className="mt-1 text-xs text-slate-500">{product.unit} · stok {product.stock}</p></div><span className="rounded-full bg-amber-50 px-2 py-1 text-sm font-semibold text-amber-700">★ {Number(product.rating || 0).toFixed(1)}</span></div>
      <div className="mt-3 grid grid-cols-2 gap-2"><Button onClick={() => onOrder(product)} disabled={product.stock < 1} className="bg-aqua-600 text-prussian hover:bg-aqua-500"><ShoppingBag size={16} />Pesan</Button>{user?.role === 'pembeli' && <Button variant="secondary" onClick={() => onChat(product)}><MessageCircle size={16} />Chat</Button>}</div></div>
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
      <h2 className="mt-1 text-2xl font-bold text-prussian">{product.name}</h2>
      <p className="mt-1 text-sm text-slate-500">{product.seller_name} · {money(product.promo_price ?? product.price)}</p>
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

function Dashboard({ user, data, refresh, refreshCatalog, setNotice, onOpenChat, onBrowse }) {
  const [busy, setBusy] = useState(false);

  async function uploadProof(orderId, file) {
    const body = new FormData();
    body.append('bukti_transfer', file);
    try { await api(`/orders/${orderId}/upload-payment`, { method: 'POST', body }); setNotice('Bukti pembayaran terkirim untuk diverifikasi.'); await refresh(); }
    catch (e) { setNotice(e.message); }
  }
  if (!data) return <Panel><p className="text-sm text-slate-500">Memuat dashboard...</p></Panel>;

  if (user.role === 'pembeli') return <div className="space-y-5">
    <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-prussian to-[#1c5d7a] p-6 text-white sm:flex-row sm:items-center"><div><p className="text-sm font-semibold uppercase tracking-wider text-sky-200">Dashboard pembeli</p><h2 className="mt-1 text-2xl font-bold">Ringkasan kebutuhan air</h2><p className="mt-1 text-sm text-sky-100">Pantau pesanan, alamat, wishlist, dan transaksi dalam satu tempat.</p></div><div className="rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm"><span className="block text-xs text-sky-200">Status akun</span><b>{user.full_name}</b></div></div>
    <BuyerHighlights data={data} onBrowse={onBrowse} />
    <div className="grid gap-4 sm:grid-cols-2"><Stat icon={PackageCheck} label="Total pesanan" value={data.summary?.order_count || 0} /><Stat icon={ShoppingBag} label="Belanja terbayar" value={money(data.summary?.spend)} /></div>
    <Panel><h3 className="text-lg font-bold text-prussian">Riwayat pesanan</h3><div className="mt-4 divide-y divide-slate-100">{data.orders?.length ? data.orders.map((o) => <div key={o.id_transaksi} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><b className="text-prussian">{o.nama_paket}</b><p className="text-sm text-slate-500">{o.kode_transaksi} · {o.nama_depot} · {money(o.total_bayar)}</p></div><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-water px-2.5 py-1 text-xs font-semibold">{o.status_bayar} · {o.status_pengiriman}</span>{o.status_bayar === 'menunggu_bukti' && <label className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-prussian">Unggah bukti<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => e.target.files[0] && uploadProof(o.id_transaksi, e.target.files[0])} /></label>}{o.status_pengiriman === 'diantar' && <Button className="px-3 py-1.5 text-xs" onClick={async () => { try { await api(`/app/orders/${o.id_transaksi}/confirm`, { method: 'PATCH' }); setNotice('Penerimaan pesanan dikonfirmasi.'); refresh(); } catch (e) { setNotice(e.message); } }}>Pesanan tiba</Button>}</div></div>) : <p className="py-5 text-sm text-slate-500">Belum ada transaksi. Pilih produk dari katalog untuk mulai memesan.</p>}</div></Panel>
    <Panel><h3 className="text-lg font-bold text-prussian">Riwayat retur & ulasan</h3><div className="mt-3 divide-y divide-slate-100">{data.orders?.filter((o) => o.status_pengiriman === 'selesai').map((o) => <div key={o.id_transaksi} className="py-3"><b className="text-prussian">{o.nama_paket}</b><BuyerOrderFeedback order={o} refresh={refresh} setNotice={setNotice} /></div>)}{!data.orders?.some((o) => o.status_pengiriman === 'selesai') && <p className="text-sm text-slate-500">Opsi ulasan dan retur tersedia setelah pesanan diterima.</p>}</div></Panel>
    <AddressManager setNotice={setNotice} />
    <Panel><h3 className="text-lg font-bold text-prussian">Wishlist</h3><div className="mt-3 flex flex-wrap gap-2">{data.wishlist?.length ? data.wishlist.map((item) => <span key={item.id_product} className="rounded-full bg-alabaster px-3 py-2 text-sm">{item.name} · {money(item.promo_price ?? item.price)}</span>) : <p className="text-sm text-slate-500">Produk yang disimpan akan muncul di sini.</p>}</div></Panel>
  </div>;

  if (user.role === 'penjual') return <div className="space-y-5">
    <div className="rounded-2xl bg-gradient-to-r from-prussian to-[#1c5d7a] p-6 text-white"><p className="text-sm font-semibold uppercase tracking-wider text-sky-200">Seller center</p><h2 className="mt-1 text-2xl font-bold">{data.depot?.nama_depot || 'Dashboard penjual'}</h2><p className="mt-2 text-sm text-sky-100">Status verifikasi depot: <b className="text-white">{data.depot?.status_verifikasi}</b></p></div>
    <div className="grid gap-4 sm:grid-cols-2"><Stat icon={ShoppingBag} label="Pesanan online" value={data.summary?.order_count || 0} /><Stat icon={ChartNoAxesCombined} label="Penjualan terbayar" value={money(data.summary?.sales)} /></div>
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
  </div>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [page, setPage] = useState('peta');
  const [showAuth, setShowAuth] = useState(false);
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
    if (!localStorage.getItem('air_pasti_token')) { setDashboard(null); return; }
    try { const profile = await api('/auth/me'); setUser(profile.user); setDashboard(await api('/app/dashboard')); }
    catch (e) { localStorage.removeItem('air_pasti_token'); setUser(null); setDashboard(null); setNotice(e.message); }
  }, []);
  useEffect(() => { refreshData(); refreshDashboard(); }, [refreshData, refreshDashboard]);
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
  function openCheckout(product) {
    setDetailProduct(null);
    if (user?.role === 'pembeli') setSelectedProduct(product);
    else if (user) setNotice('Checkout hanya tersedia untuk akun pembeli.');
    else setShowAuth(true);
  }
  function openProductChat(product) {
    setDetailProduct(null);
    if (user) setChatProduct({ id_user: product.seller_id, name: product.seller_name, currentUserId: user.id_user });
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
      setSelectedProduct(null); setPage('dashboard'); await refreshData(); await refreshDashboard();
    } catch (e) { setNotice(e.message); }
  }
  function signOut() {
    localStorage.removeItem('air_pasti_token'); setUser(null); setDashboard(null); setPage('peta'); setNotice('Anda telah keluar.');
  }
  const nav = [
    { id: 'peta', label: 'Peta air', icon: MapPin },
    { id: 'katalog', label: 'Belanja', icon: Store },
    { id: 'kualitas', label: 'Kualitas', icon: FlaskConical },
    { id: 'lapor', label: 'Lapor krisis', icon: TriangleAlert },
    ...(user ? [{ id: 'dashboard', label: 'Dashboard', icon: user.role === 'admin' ? ShieldCheck : user.role === 'penjual' ? Box : ShoppingBag }] : [])
  ];

  return <div className="min-h-screen bg-transparent">
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 shadow-sm backdrop-blur"><div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
      <button className="flex items-center gap-3 text-left" onClick={() => setPage('peta')}><span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-prussian to-[#1c5d7a] text-white shadow-md"><Droplets size={24} /></span><span><b className="block text-lg leading-tight tracking-tight text-prussian">AIR PASTI</b><span className="text-xs text-muted">Air bersih untuk Bangka</span></span></button>
      <nav className="hidden items-center gap-1 md:flex">{nav.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setPage(id)} className={`focus-ring inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${page === id ? 'bg-prussian text-white shadow-sm' : 'text-slate-600 hover:bg-sky-50 hover:text-prussian'}`}><Icon size={16} />{label}</button>)}</nav>
      <div className="hidden items-center gap-2 md:flex">{user ? <><span className="max-w-40 truncate text-sm font-semibold text-prussian">{user.full_name}</span><Button variant="secondary" className="px-3" onClick={signOut}><LogOut size={16} />Keluar</Button></> : <Button onClick={() => setShowAuth(true)}><LogIn size={16} />Masuk / Daftar</Button>}</div>
      <button className="focus-ring rounded-xl p-2 text-prussian md:hidden" onClick={() => setMenuOpen(!menuOpen)} aria-label="Navigasi"><Menu /></button>
    </div>{menuOpen && <div className="border-t border-slate-200 bg-white p-3 md:hidden">{nav.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => { setPage(id); setMenuOpen(false); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left font-semibold text-prussian"><Icon size={18} />{label}</button>)}{user ? <button onClick={signOut} className="flex w-full items-center gap-3 px-3 py-3 text-left text-sm text-red-700"><LogOut size={18} />Keluar</button> : <button onClick={() => { setShowAuth(true); setMenuOpen(false); }} className="flex w-full items-center gap-3 px-3 py-3 text-left text-sm text-prussian"><LogIn size={18} />Masuk atau daftar</button>}</div>}</header>

    <main className="mx-auto max-w-7xl px-4 pb-24 pt-7 sm:px-6 sm:py-10 lg:px-8">
      {notice && <div role="status" className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-prussian"><span>{notice}</span><button aria-label="Tutup notifikasi" onClick={() => setNotice('')}><X size={17} /></button></div>}
      {page === 'peta' && <div className="space-y-6">
        <section className="grid items-center gap-6 rounded-3xl bg-prussian px-6 py-8 text-white sm:px-9 sm:py-10 lg:grid-cols-[1.2fr_.8fr]"><div><p className="text-sm font-semibold uppercase tracking-[.2em] text-sky-200">Data publik · Bangka</p><h1 className="mt-3 max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">Temukan air bersih. Pahami kondisi wilayah.</h1><p className="mt-4 max-w-xl text-sm leading-6 text-slate-200 sm:text-base">Peta titik krisis, sumber air, dan depot mitra dalam satu layanan informasi yang mudah diakses.</p><Button variant="secondary" className="mt-6" onClick={() => setPage('katalog')}>Jelajahi depot <ArrowRight size={16} /></Button></div><div className="grid grid-cols-3 gap-3">{[['Titik krisis', crisis.length, 'text-red-200'], ['Sumber air', sources.length, 'text-sky-200'], ['Depot mitra', depots.length, 'text-emerald-200']].map(([label, count, color]) => <div key={label} className="rounded-2xl border border-white/15 bg-white/5 p-4"><p className={`text-xs ${color}`}>{label}</p><p className="mt-2 text-3xl font-bold">{count}</p></div>)}</div></section>
        <div className="grid gap-5 lg:grid-cols-[1.35fr_.65fr]"><Panel><div className="mb-4 flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold text-prussian">Peta kondisi air Bangka</h2><p className="mt-1 text-sm text-slate-500">Pilih penanda atau kartu lokasi untuk melihat posisi lebih dekat.</p></div><div className="flex flex-wrap gap-3 text-xs"><span>🔴 Krisis berat</span><span>🔵 Sumber air</span><span>🟢 Depot</span></div></div><MapView crisis={crisis} sources={sources} depots={depots} selectedKey={selectedMapLocation?.key} onSelectLocation={setSelectedMapLocation} /></Panel><Panel><h2 className="text-xl font-bold text-prussian">Lokasi prioritas</h2><p className="mt-1 text-sm text-slate-500">Pilih lokasi untuk menyorotnya di peta.</p><div className="mt-3 space-y-2">{crisis.slice(0, 5).map((p) => {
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

      {page === 'katalog' && <div className="space-y-6">
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-prussian via-[#194c69] to-[#2e7993] px-5 py-6 text-white sm:px-8 sm:py-8">
          <div className="absolute -right-14 -top-20 h-52 w-52 rounded-full border-[32px] border-white/5"></div>
          <div className="relative max-w-2xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-sky-200">Marketplace AIR PASTI</p><h1 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">Air bersih langsung dari depot terverifikasi</h1><p className="mt-2 text-sm text-sky-100">Pesan galon, paket langganan, pengeboran, atau layanan filter.</p></div>
          <label className="relative mt-5 block max-w-3xl"><Search className="absolute left-4 top-3.5 text-slate-400" size={19} /><input className="focus-ring h-12 w-full rounded-xl border-0 bg-white pl-12 pr-4 text-prussian shadow-lg placeholder:text-slate-400" placeholder="Cari produk, depot, atau kecamatan" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        </section>
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[
          ['Galon isi ulang', 'Isi ulang', Droplets, 'galon-isi-ulang'],
          ['Pengeboran', 'Sumur bor', Box, 'sumur-bor'],
          ['Filter air', 'Perawatan', ShieldCheck, 'filter-air'],
          ['Paket langganan', 'Bulanan', PackageCheck, 'paket-langganan']
        ].map(([label, note, Icon, value]) => <button key={label} onClick={() => setCategory(category === value ? '' : value)} className={`flex min-h-20 items-center gap-3 rounded-2xl border p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${category === value ? 'border-sky-400 bg-sky-50 ring-2 ring-sky-100' : 'border-slate-200 bg-white hover:border-sky-200'}`}><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sky-50 text-prussian"><Icon size={21} /></span><span className="min-w-0"><b className="block text-sm text-prussian">{label}</b><span className="text-xs text-slate-500">{note}</span></span></button>)}</section>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-muted">Rekomendasi untuk Anda</p><h2 className="mt-1 text-2xl font-bold text-prussian">Produk & depot air bersih</h2></div><div className="grid grid-cols-2 gap-2 sm:flex"><select className="focus-ring min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">Semua kategori</option>{[...new Set(products.map((p) => p.category).filter(Boolean))].map((c) => <option key={c}>{c}</option>)}</select><select className="focus-ring min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" value={sort} onChange={(e) => setSort(e.target.value)}><option value="recommended">Rekomendasi</option><option value="lowest">Harga terendah</option><option value="highest">Harga tertinggi</option><option value="rating">Penilaian tertinggi</option><option value="promo">Promo terbaik</option></select></div></div>
        <div className="grid gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-2 lg:grid-cols-4"><select aria-label="Metode pembayaran" className="focus-ring min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" value={payment} onChange={(e) => setPayment(e.target.value)}><option value="">Semua pembayaran</option><option value="transfer_bank">Transfer</option><option value="qris">QRIS</option><option value="e_wallet">Dompet digital</option><option value="cod">COD</option></select><select aria-label="Metode pengiriman" className="focus-ring min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" value={delivery} onChange={(e) => setDelivery(e.target.value)}><option value="">Semua pengiriman</option><option value="kurir_depot">Kurir depot</option><option value="ambil_di_depot">Ambil di depot</option></select><select aria-label="Tipe penjual" className="focus-ring min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" value={sellerType} onChange={(e) => setSellerType(e.target.value)}><option value="">Semua tipe penjual</option><option value="depot_isi_ulang">Depot isi ulang</option><option value="amdk">AMDK</option><option value="pengeboran">Pengeboran</option><option value="filter">Filter air</option></select><select aria-label="Penilaian" className="focus-ring min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" value={minRating} onChange={(e) => setMinRating(e.target.value)}><option value="">Semua penilaian</option><option value="4">4★ ke atas</option><option value="3">3★ ke atas</option></select></div>
        {(search || category || payment || delivery || sellerType || minRating) && <div className="flex flex-wrap items-center gap-2 text-xs"><span className="font-semibold text-slate-500">Filter aktif:</span>{search && <span className="rounded-full bg-sky-50 px-3 py-1.5 text-prussian">Cari: {search}</span>}{category && <span className="rounded-full bg-sky-50 px-3 py-1.5 text-prussian">{category}</span>}<button type="button" onClick={() => { setSearch(''); setCategory(''); setPayment(''); setDelivery(''); setSellerType(''); setMinRating(''); }} className="font-bold text-red-600 hover:underline">Hapus semua</button></div>}
        {filtered.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{filtered.map((p) => <ProductCard key={p.id_product} product={p} user={user} onOrder={openCheckout} onChat={openProductChat} onOpenDetails={setDetailProduct} onWishlist={saveWishlist} />)}</div> : <Panel className="py-12 text-center"><Store className="mx-auto text-muted" size={32} /><h2 className="mt-3 text-lg font-bold text-prussian">Belum ada produk yang cocok</h2><p className="mt-1 text-sm text-slate-500">Coba kata kunci atau filter yang berbeda.</p><Button variant="secondary" className="mt-4" onClick={() => { setSearch(''); setCategory(''); setPayment(''); setDelivery(''); setSellerType(''); setMinRating(''); }}>Hapus filter</Button></Panel>}
      </div>}
      {page === 'kualitas' && <WaterQuality depots={depots} />}
      {page === 'lapor' && <CrisisReport onNotice={setNotice} />}
      {page === 'dashboard' && user && <Dashboard user={user} data={dashboard} refresh={refreshDashboard} refreshCatalog={refreshData} setNotice={setNotice} onBrowse={() => setPage('katalog')} onOpenChat={(target) => setChatProduct({ ...target, currentUserId: user.id_user })} />}
      {page === 'dashboard' && !user && <Panel className="py-14 text-center"><ShieldCheck className="mx-auto text-muted" size={34} /><h2 className="mt-3 text-xl font-bold text-prussian">Masuk untuk membuka dashboard</h2><Button className="mt-4" onClick={() => setShowAuth(true)}>Masuk atau daftar</Button></Panel>}
    </main>
    <footer className="border-t border-slate-200 bg-white"><div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8"><span>© AIR PASTI · Informasi dan layanan air bersih Bangka</span><span>Informasi kualitas air memerlukan pengujian resmi dan pembaruan rutin.</span></div></footer>
    <nav className="fixed inset-x-0 bottom-0 z-40 grid border-t border-slate-200 bg-white/95 px-2 py-2 shadow-[0_-6px_20px_rgba(16,42,67,0.08)] backdrop-blur md:hidden" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
      {nav.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setPage(id)} className={`focus-ring flex flex-col items-center gap-1 rounded-lg py-1 text-[11px] font-semibold ${page === id ? 'text-aqua-600' : 'text-slate-500'}`}><Icon size={19} />{label}</button>)}
    </nav>

    {showAuth && <AuthDialog onClose={() => setShowAuth(false)} onSignedIn={(next) => { setUser(next); setPage('dashboard'); refreshDashboard(); }} />}
    {detailProduct && <ProductDetailDialog product={detailProduct} user={user} onClose={() => setDetailProduct(null)} onOrder={openCheckout} onWishlist={saveWishlist} onChat={openProductChat} />}
    {selectedProduct && <CheckoutDialog product={selectedProduct} addresses={savedAddresses} onClose={() => setSelectedProduct(null)} onSubmit={submitOrder} />}
    {chatProduct && <ChatDialog target={chatProduct} onClose={() => setChatProduct(null)} setNotice={setNotice} />}
  </div>;
}
