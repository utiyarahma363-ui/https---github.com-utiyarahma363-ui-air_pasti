import { useEffect, useState } from 'react';
import { api } from '../../api';
import { Button, Panel } from './ui';

const money = (value) => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0
}).format(Number(value || 0));

function currentMonth() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`;
}

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function downloadCsv(report) {
  const rows = [
    ['Tanggal', 'Transaksi', 'Transaksi lunas', 'Omzet lunas (Rp)'],
    ...report.daily.map((day) => [day.day, day.orders, day.paid_orders, day.sales])
  ];
  const csv = `\uFEFF${rows.map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `laporan-penjualan-${report.from}-${report.to}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function SalesReport({ title }) {
  const [from, setFrom] = useState(currentMonth);
  const [to, setTo] = useState(today);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load(event) {
    event?.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await api(`/app/reports?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
      setReport(result.report);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { load(); }, []);

  const chartDays = report?.daily.slice(-31) || [];
  const maxSales = Math.max(1, ...chartDays.map((day) => Number(day.sales)));

  return <Panel>
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
      <div><h3 className="text-lg font-bold text-prussian">{title}</h3><p className="mt-1 text-sm text-slate-500">Ringkasan transaksi dan omzet terverifikasi sesuai periode.</p></div>
      <Button variant="secondary" disabled={!report} onClick={() => report && downloadCsv(report)}>Unduh CSV</Button>
    </div>
    <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]" onSubmit={load}>
      <label className="text-xs font-semibold text-slate-600">Dari<input aria-label="Tanggal mulai laporan" type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} className="focus-ring mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" required /></label>
      <label className="text-xs font-semibold text-slate-600">Sampai<input aria-label="Tanggal akhir laporan" type="date" value={to} min={from} max={today()} onChange={(event) => setTo(event.target.value)} className="focus-ring mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" required /></label>
      <Button type="submit" className="self-end" disabled={busy}>{busy ? 'Memuat...' : 'Tampilkan'}</Button>
    </form>
    {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    {report && <>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Omzet lunas', money(report.summary.sales)],
          ['Transaksi', report.summary.orders],
          ['Transaksi lunas', report.summary.paid_orders],
          ['Jumlah produk', report.summary.units_sold]
        ].map(([label, value]) => <div key={label} className="rounded-xl bg-alabaster p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-bold text-prussian">{value}</p></div>)}
      </div>
      <div className="mt-5">
        <p className="text-sm font-semibold text-prussian">Omzet harian</p>
        {chartDays.length ? <div className="mt-3 flex h-36 items-end gap-1 overflow-x-auto rounded-xl bg-sky-50/70 px-3 pt-3" aria-label="Grafik omzet harian">
          {chartDays.map((day) => <div key={day.day} className="group flex h-full min-w-5 flex-1 flex-col items-center justify-end" title={`${day.day}: ${money(day.sales)}`}>
            <div className="w-full max-w-8 rounded-t bg-[#e86b45] transition hover:bg-prussian" style={{ height: `${Math.max(3, (Number(day.sales) / maxSales) * 100)}%` }} />
            <span className="mt-1 text-[9px] text-slate-500">{day.day.slice(-2)}</span>
          </div>)}
        </div> : <p className="mt-2 rounded-xl bg-alabaster p-4 text-sm text-slate-500">Belum ada transaksi pada periode ini.</p>}
      </div>
      <div className="mt-5 overflow-x-auto">
        <h4 className="mb-2 text-sm font-semibold text-prussian">Transaksi terbaru</h4>
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs text-slate-500"><tr><th className="py-2 pr-3">Tanggal</th><th className="py-2 pr-3">Kode</th><th className="py-2 pr-3">Kanal</th><th className="py-2 pr-3">Status</th><th className="py-2 text-right">Nilai</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{report.recent_orders.map((order) => <tr key={order.id_transaksi}><td className="py-2 pr-3">{new Date(order.created_at).toLocaleDateString('id-ID')}</td><td className="py-2 pr-3 font-medium text-prussian">{order.kode_transaksi}</td><td className="py-2 pr-3">{order.sales_channel === 'pos' ? 'POS' : 'Online'}</td><td className="py-2 pr-3 capitalize">{order.status_bayar.replaceAll('_', ' ')}</td><td className="py-2 text-right">{money(order.total_bayar)}</td></tr>)}</tbody>
        </table>
      </div>
    </>}
  </Panel>;
}
