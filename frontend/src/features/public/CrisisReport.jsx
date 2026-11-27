import { useState } from 'react';
import { LocateFixed, MapPinned, Send } from 'lucide-react';
import { api } from '../../api';
import { Button, Panel } from '../shared/ui';

const BANGKA_BOUNDS = { minLat: -3.2, maxLat: -1.4, minLng: 105.5, maxLng: 106.8 };

function isWithinBangka(latitude, longitude) {
  return latitude >= BANGKA_BOUNDS.minLat && latitude <= BANGKA_BOUNDS.maxLat
    && longitude >= BANGKA_BOUNDS.minLng && longitude <= BANGKA_BOUNDS.maxLng;
}

export default function CrisisReport({ onNotice }) {
  const [busy, setBusy] = useState(false);
  const [locationBusy, setLocationBusy] = useState(false);
  const [error, setError] = useState('');
  const [coordinates, setCoordinates] = useState({ latitude: '', longitude: '' });

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setError('Peramban ini tidak mendukung akses lokasi. Isi koordinat secara manual.');
      return;
    }
    setLocationBusy(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCoordinates({ latitude: coords.latitude.toFixed(6), longitude: coords.longitude.toFixed(6) });
        setLocationBusy(false);
      },
      () => {
        setError('Lokasi tidak dapat diakses. Izinkan akses lokasi atau isi koordinat secara manual.');
        setLocationBusy(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const latitude = Number(coordinates.latitude);
    const longitude = Number(coordinates.longitude);
    if (!isWithinBangka(latitude, longitude)) {
      setError('Titik laporan harus berada dalam wilayah layanan AIR PASTI di Pulau Bangka.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api('/geospatial/lapor-krisis', {
        method: 'POST',
        body: JSON.stringify({
          nama_pelapor: values.nama_pelapor,
          no_telepon: values.no_telepon,
          lokasi_nama: values.lokasi_nama,
          kecamatan: values.kecamatan,
          latitude,
          longitude,
          kondisi_air: values.kondisi_air,
          deskripsi: values.deskripsi
        })
      });
      form.reset();
      setCoordinates({ latitude: '', longitude: '' });
      onNotice('Laporan krisis berhasil dikirim dan menunggu verifikasi petugas.');
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-6">
    <section className="rounded-3xl bg-gradient-to-br from-prussian via-[#17496a] to-[#087e95] px-6 py-8 text-white sm:px-9 sm:py-10">
      <p className="text-xs font-bold uppercase tracking-[.2em] text-aqua-100">Layanan warga</p>
      <h1 className="mt-3 max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">Laporkan kondisi air di sekitar Anda.</h1>
      <p className="mt-4 max-w-2xl text-sm leading-6 text-sky-100 sm:text-base">Tandai lokasi yang mengalami kekeringan, air surut parah, atau air tercemar agar tim dapat meninjau dan memetakan laporan.</p>
    </section>
    <div className="grid gap-5 lg:grid-cols-[.8fr_1.2fr]">
      <Panel className="h-fit">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-sky-50 text-prussian"><MapPinned size={21} /></span>
        <h2 className="mt-4 text-xl font-bold text-prussian">Apa yang perlu disiapkan?</h2>
        <ul className="mt-3 space-y-3 text-sm leading-6 text-slate-600">
          <li>Nama lokasi dan kecamatan yang mudah dikenali.</li>
          <li>Pinpoint koordinat di Pulau Bangka. Anda dapat menggunakan GPS atau memasukkan koordinat manual.</li>
          <li>Deskripsi singkat kondisi air. Laporan akan ditinjau sebelum ditampilkan sebagai titik prioritas resmi.</li>
        </ul>
        <div className="mt-5 rounded-xl bg-sky-50 p-4 text-xs leading-5 text-prussian">Jika kondisi darurat mengancam keselamatan, hubungi petugas setempat secara langsung.</div>
      </Panel>
      <Panel>
        <h2 className="text-xl font-bold text-prussian">Formulir laporan warga</h2>
        <form className="mt-5 space-y-4" onSubmit={submit}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Nama pelapor</span><input name="nama_pelapor" required maxLength="120" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-3 font-normal" /></label>
            <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Nomor telepon <span className="font-normal text-slate-400">(opsional)</span></span><input name="no_telepon" type="tel" maxLength="30" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-3 font-normal" /></label>
            <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Nama lokasi</span><input name="lokasi_nama" required maxLength="160" placeholder="Contoh: Dusun Air Anyir" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-3 font-normal" /></label>
            <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Kecamatan</span><input name="kecamatan" required maxLength="100" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-3 font-normal" /></label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-prussian">Koordinat titik laporan</p>
            <Button type="button" variant="secondary" className="min-h-11" disabled={locationBusy} onClick={useCurrentLocation}><LocateFixed size={16} />{locationBusy ? 'Mencari lokasi...' : 'Gunakan lokasi saya'}</Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Latitude</span><input type="number" step="any" required value={coordinates.latitude} onChange={(event) => setCoordinates((current) => ({ ...current, latitude: event.target.value }))} placeholder="-1.870000" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-3 font-normal" /></label>
            <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Longitude</span><input type="number" step="any" required value={coordinates.longitude} onChange={(event) => setCoordinates((current) => ({ ...current, longitude: event.target.value }))} placeholder="106.120000" className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-3 font-normal" /></label>
          </div>
          <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Kondisi air</span><select name="kondisi_air" className="focus-ring w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 font-normal"><option value="kering_total">Kering total</option><option value="surut_parah">Air surut parah</option><option value="kotor_berbau">Air kotor atau berbau</option></select></label>
          <label className="block space-y-1.5 text-sm font-medium text-slate-700"><span>Keterangan tambahan <span className="font-normal text-slate-400">(opsional)</span></span><textarea name="deskripsi" rows="3" maxLength="2000" placeholder="Ceritakan kapan kondisi mulai terjadi dan dampaknya bagi warga." className="focus-ring w-full rounded-xl border border-slate-200 px-3.5 py-3 font-normal" /></label>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <Button type="submit" className="min-h-12 w-full bg-aqua-600 text-prussian hover:bg-aqua-500" disabled={busy}><Send size={17} />{busy ? 'Mengirim laporan...' : 'Kirim laporan'}</Button>
        </form>
      </Panel>
    </div>
  </div>;
}
