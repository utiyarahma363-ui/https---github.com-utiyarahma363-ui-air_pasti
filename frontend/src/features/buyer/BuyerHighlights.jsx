import { ArrowRight, PackageCheck, ShoppingBag } from 'lucide-react';

export default function BuyerHighlights({ data, onBrowse }) {
  const activeOrders = data.orders?.filter((order) => !['selesai', 'dibatalkan'].includes(order.status_pengiriman)).length || 0;
  return <section className="grid gap-3 sm:grid-cols-2">
    <button onClick={onBrowse} className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-sky-200 hover:shadow-md">
      <span className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-sky-50 text-prussian"><ShoppingBag size={21} /></span><span><b className="block text-sm text-prussian">Jelajahi depot terverifikasi</b><span className="text-xs text-slate-500">Pilih air bersih dari mitra sekitar</span></span></span><ArrowRight size={18} className="shrink-0 text-muted" />
    </button>
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><PackageCheck size={21} /></span>
      <span><b className="block text-sm text-prussian">{activeOrders} pesanan sedang berjalan</b><span className="text-xs text-slate-500">Lihat status terbaru pada riwayat pesanan</span></span>
    </div>
  </section>;
}
