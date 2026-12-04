import { useEffect, useState } from 'react';
import { API_URL } from '../../api';

export default function PaymentProofButton({ orderId, available }) {
  const [proof, setProof] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => () => {
    if (proof?.url) URL.revokeObjectURL(proof.url);
  }, [proof?.url]);

  async function openProof() {
    setError('');
    setLoading(true);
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
      setProof(url);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  return <>
    {available
      ? <button type="button" onClick={openProof} disabled={loading} className="min-h-9 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-prussian disabled:opacity-50">{loading ? 'Memuat...' : 'Lihat bukti'}</button>
      : <span className="text-xs text-slate-500">Belum ada</span>}
    {error && <p role="alert" className="mt-1 max-w-48 text-xs text-red-700">{error}</p>}
    {proof && <div className="fixed inset-0 z-[1200] grid place-items-center bg-prussian/70 p-4" onMouseDown={(event) => event.target === event.currentTarget && setProof(null)}>
      <section className="max-h-[92vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-bold text-prussian">Bukti pembayaran pesanan #{orderId}</h3>
          <button type="button" onClick={() => setProof(null)} className="rounded-lg px-3 py-2 text-sm font-semibold text-prussian hover:bg-slate-100">Tutup</button>
        </div>
        <img src={proof} alt={`Bukti pembayaran pesanan ${orderId}`} className="mx-auto mt-4 max-h-[75vh] max-w-full rounded-lg object-contain" />
      </section>
    </div>}
  </>;
}
