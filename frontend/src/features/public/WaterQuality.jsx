import { BadgeCheck, FlaskConical, MapPin, TriangleAlert } from 'lucide-react';
import { Panel } from '../shared/ui';

function qualityStatus(depot) {
  if (Number(depot.has_quality_test) !== 1 || /SIMULASI|DEMO/i.test(depot.laboratorium_terbaru || '')) return false;
  const ph = Number(depot.ph_terbaru);
  const tds = Number(depot.tds_terbaru);
  return Number.isFinite(ph) && Number.isFinite(tds) && ph >= 6.5 && ph <= 8.5 && tds <= 300;
}

export default function WaterQuality({ depots }) {
  return <div className="space-y-6">
    <section className="rounded-3xl bg-gradient-to-br from-prussian via-[#17496a] to-[#087e95] px-6 py-8 text-white sm:px-9 sm:py-10">
      <p className="text-xs font-bold uppercase tracking-[.2em] text-aqua-100">Transparansi hasil uji</p>
      <h1 className="mt-3 max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">Kenali kualitas air sebelum memilih depot.</h1>
      <p className="mt-4 max-w-2xl text-sm leading-6 text-sky-100 sm:text-base">Ringkasan pH dan TDS dari hasil uji yang tercatat untuk mitra AIR PASTI. Pastikan tanggal dan dokumen uji terbaru langsung kepada depot.</p>
    </section>
    <div className="grid gap-4 sm:grid-cols-3">
      {[
        ['Rentang pH acuan', '6,5 – 8,5', 'pH yang umum digunakan sebagai acuan air minum'],
        ['TDS acuan', '≤ 300 ppm', 'Nilai padatan terlarut dari data yang tersedia'],
        ['Mitra terverifikasi', depots.length, 'Depot dengan status verifikasi aktif']
      ].map(([label, value, note]) => <Panel key={label} className="p-5">
        <p className="text-sm font-medium text-muted">{label}</p>
        <p className="mt-2 text-2xl font-bold text-prussian">{value}</p>
        <p className="mt-1 text-xs leading-5 text-slate-500">{note}</p>
      </Panel>)}
    </div>
    <Panel>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-prussian"><FlaskConical size={20} /></span>
        <div><h2 className="text-xl font-bold text-prussian">Hasil uji depot mitra</h2><p className="mt-1 text-sm text-slate-500">Angka berikut adalah data pengujian terbaru yang tersedia di sistem.</p></div>
      </div>
      {depots.length ? <div className="mt-5 grid gap-3 md:grid-cols-2">
        {depots.map((depot) => {
          const tested = Number(depot.has_quality_test) === 1;
          const simulated = /SIMULASI|DEMO/i.test(depot.laboratorium_terbaru || '');
          const suitable = tested && qualityStatus(depot);
          return <article key={depot.id_depot} className="rounded-2xl border border-slate-200 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h3 className="font-bold text-prussian">{depot.nama_depot}</h3><p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500"><MapPin size={14} />{depot.kecamatan || 'Wilayah Bangka'}</p></div>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${!tested || simulated ? 'bg-slate-100 text-slate-600' : suitable ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                {!tested ? <TriangleAlert size={15} /> : suitable ? <BadgeCheck size={15} /> : <TriangleAlert size={15} />}
                {!tested ? 'Belum ada hasil uji' : simulated ? 'Data simulasi' : suitable ? 'Dalam rentang acuan' : 'Perlu pemeriksaan'}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-sand p-3"><p className="text-xs text-slate-500">pH tercatat</p><p className="mt-1 text-xl font-bold text-prussian">{tested ? Number(depot.ph_terbaru).toFixed(1) : '—'}</p></div>
              <div className="rounded-xl bg-sand p-3"><p className="text-xs text-slate-500">TDS tercatat</p><p className="mt-1 text-xl font-bold text-prussian">{tested ? <>{Number(depot.tds_terbaru).toLocaleString('id-ID')} <span className="text-xs font-medium">ppm</span></> : '—'}</p></div>
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-500">{tested && depot.tanggal_uji_terbaru ? `Pengujian tercatat ${new Date(depot.tanggal_uji_terbaru).toLocaleDateString('id-ID')}. ` : ''}{depot.laboratorium_terbaru ? `Sumber: ${depot.laboratorium_terbaru}. ` : ''}Ringkasan ini bukan pengganti sertifikat laboratorium. Verifikasi dokumen dan tanggal pengujian kepada depot.</p>
          </article>;
        })}
      </div> : <p className="mt-5 rounded-xl bg-sand p-5 text-sm text-slate-600">Belum ada data depot terverifikasi. Silakan cek kembali nanti.</p>}
    </Panel>
  </div>;
}
