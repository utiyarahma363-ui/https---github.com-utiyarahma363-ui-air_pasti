import { useEffect, useState } from 'react';
import { API_URL, api } from '../../api';

const initialFilters = { search: '', payment_status: '', shipping_status: '', from: '', to: '' };
const paymentStatuses = [
  ['menunggu_bukti', 'Menunggu pembayaran'],
  ['menunggu_verifikasi', 'Menunggu verifikasi'],
  ['lunas', 'Pembayaran diterima'],
  ['ditolak', 'Pembayaran ditolak']
];
const shippingStatuses = [
  ['menunggu', 'Menunggu diproses'],
  ['diproses', 'Diproses'],
  ['diantar', 'Dikirim'],
  ['selesai', 'Selesai'],
  ['dibatalkan', 'Dibatalkan']
];

const money = (value) => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0
}).format(Number(value || 0));

function displayStatus(value) {
  return String(value || '').replaceAll('_', ' ');
}

function orderDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Tanggal tidak tersedia' : date.toLocaleString('id-ID');
}

export default function OrderHistory({ onUploadProof, refreshSignal }) {
  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState({ count: 0, total_pages: 0, data: [] });
  const [loading, setLoading] = useState(true);
  const [uploadingId, setUploadingId] = useState(null);
  const [error, setError] = useState('');
  const [proof, setProof] = useState(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), limit: '10' });
    Object.entries(appliedFilters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });

    setLoading(true);
    setError('');
    api(`/orders/my-orders?${params.toString()}`, { signal: controller.signal })
      .then((response) => {
        if (active) setResult(response);
      })
      .catch((requestError) => {
        if (active && requestError.name !== 'AbortError') setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [appliedFilters, page, refreshSignal, reload]);

  useEffect(() => () => {
    if (proof?.url) URL.revokeObjectURL(proof.url);
  }, [proof?.url]);

  async function showProof(orderId) {
    setError('');
    try {
      const token = localStorage.getItem('air_pasti_token');
      const response = await fetch(`${API_URL}/orders/${orderId}/payment-proof`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!response.ok) {
        let message = 'Bukti pembayaran tidak dapat dimuat.';
        try {
          const data = await response.json();
          message = data.message || message;
        } catch {
          message = `Bukti pembayaran gagal dimuat (${response.status}).`;
        }
        throw new Error(message);
      }
      const url = URL.createObjectURL(await response.blob());
      setProof({ id: orderId, url });
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function upload(orderId, file) {
    if (!file) return;
    setUploadingId(orderId);
    const uploaded = await onUploadProof(orderId, file);
    setUploadingId(null);
    if (uploaded) setReload((current) => current + 1);
  }

  function applyFilters(event) {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters });
  }

  function clearFilters() {
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
    setPage(1);
  }

  return <>
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-panel sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-prussian">Riwayat pembelian</h3>
          <p className="mt-1 text-sm text-slate-500">{result.count} pesanan ditemukan</p>
        </div>
      </div>
      <form className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={applyFilters}>
        <label className="text-xs font-semibold text-slate-600 sm:col-span-2 lg:col-span-1">
          Cari pesanan, depot, atau produk
          <input value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} maxLength="100" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" placeholder="Nomor pesanan atau kata kunci" />
        </label>
        <label className="text-xs font-semibold text-slate-600">
          Status pembayaran
          <select value={filters.payment_status} onChange={(event) => setFilters({ ...filters, payment_status: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal">
            <option value="">Semua status</option>
            {paymentStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-600">
          Status pesanan
          <select value={filters.shipping_status} onChange={(event) => setFilters({ ...filters, shipping_status: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal">
            <option value="">Semua status</option>
            {shippingStatuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-600">
          Dari tanggal
          <input type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" />
        </label>
        <label className="text-xs font-semibold text-slate-600">
          Sampai tanggal
          <input type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-normal" />
        </label>
        <div className="flex items-end gap-2">
          <button type="submit" className="min-h-10 rounded-xl bg-prussian px-4 py-2 text-sm font-semibold text-white hover:bg-[#1c4568]">Terapkan</button>
          <button type="button" onClick={clearFilters} className="min-h-10 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-prussian hover:bg-slate-50">Reset</button>
        </div>
      </form>

      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {loading ? <p className="py-8 text-center text-sm text-slate-500">Memuat riwayat pembelian...</p>
        : result.data?.length ? <div className="mt-4 space-y-3">
          {result.data.map((order) => <article key={order.id_transaksi} className="rounded-xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="break-all text-sm font-bold text-prussian">{order.kode_transaksi}</p>
                <p className="mt-1 text-xs text-slate-500">{orderDate(order.created_at)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold capitalize text-sky-800">{displayStatus(order.status_bayar)}</span>
                <span className="rounded-full bg-water px-2.5 py-1 text-xs font-semibold capitalize text-prussian">{displayStatus(order.status_pengiriman)}</span>
              </div>
            </div>
            <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <p className="font-semibold text-prussian">{order.nama_paket || 'Produk'}</p>
                <p className="text-slate-500">{order.jumlah_galon || 1} unit · {order.nama_depot || 'Depot'}</p>
                <p className="mt-1 text-xs text-slate-500">{order.alamat_antar || 'Alamat pengiriman tidak tersedia'}</p>
              </div>
              <div className="space-y-1 text-sm sm:text-right">
                <p>Subtotal <b>{money(order.subtotal)}</b></p>
                <p>Ongkir <b>{money(order.ongkir)}</b></p>
                {Number(order.diskon) > 0 && <p>Diskon <b>-{money(order.diskon)}</b></p>}
                <p className="text-base font-bold text-prussian">Total {money(order.total_bayar)}</p>
                <p className="text-xs capitalize text-slate-500">Bayar: {displayStatus(order.metode_bayar)}</p>
              </div>
            </div>
            <details className="mt-3 border-t border-slate-100 pt-3">
              <summary className="cursor-pointer text-sm font-semibold text-prussian">Detail pesanan & pelacakan</summary>
              <div className="mt-2 grid gap-1 text-sm text-slate-600 sm:grid-cols-2">
                <p>Depot: {order.alamat_depot || order.nama_depot || '—'}</p>
                <p>Status pengiriman: <span className="capitalize">{displayStatus(order.status_pengiriman)}</span></p>
                <p>Jumlah barang: {order.jumlah_galon || 1}</p>
                <p>Status pembayaran: <span className="capitalize">{displayStatus(order.status_bayar)}</span></p>
              </div>
            </details>
            <div className="mt-3 flex flex-wrap gap-2">
              {order.bukti_transfer && <button type="button" onClick={() => showProof(order.id_transaksi)} className="min-h-10 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-prussian hover:bg-slate-50">Lihat bukti pembayaran</button>}
              {['menunggu_bukti', 'ditolak'].includes(order.status_bayar) && !['cod', 'tunai'].includes(order.metode_bayar) && <label className={`min-h-10 cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-prussian hover:bg-slate-50 ${uploadingId === order.id_transaksi ? 'pointer-events-none opacity-50' : ''}`}>
                {uploadingId === order.id_transaksi ? 'Mengunggah...' : 'Unggah bukti'}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={uploadingId === order.id_transaksi} onChange={(event) => { upload(order.id_transaksi, event.target.files?.[0]); event.target.value = ''; }} />
              </label>}
            </div>
          </article>)}
          <div className="flex items-center justify-between gap-3 pt-2">
            <p className="text-xs text-slate-500">Halaman {result.page} dari {result.total_pages}</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1 || loading} className="min-h-10 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-prussian disabled:opacity-50">Sebelumnya</button>
              <button type="button" onClick={() => setPage((current) => Math.min(result.total_pages, current + 1))} disabled={page >= result.total_pages || loading} className="min-h-10 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-prussian disabled:opacity-50">Berikutnya</button>
            </div>
          </div>
        </div> : <p className="py-8 text-center text-sm text-slate-500">{result.count ? 'Tidak ada pesanan pada halaman ini.' : 'Belum ada pesanan yang sesuai filter.'}</p>}
    </section>

    {proof && <div className="fixed inset-0 z-[1200] grid place-items-center bg-prussian/70 p-4" onMouseDown={(event) => event.target === event.currentTarget && setProof(null)}>
      <section className="max-h-[92vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-bold text-prussian">Bukti pembayaran</h3>
          <button type="button" onClick={() => setProof(null)} className="rounded-lg px-3 py-2 text-sm font-semibold text-prussian hover:bg-slate-100">Tutup</button>
        </div>
        <img src={proof.url} alt={`Bukti pembayaran pesanan ${proof.id}`} className="mx-auto mt-4 max-h-[75vh] max-w-full rounded-lg object-contain" />
      </section>
    </div>}
  </>;
}
