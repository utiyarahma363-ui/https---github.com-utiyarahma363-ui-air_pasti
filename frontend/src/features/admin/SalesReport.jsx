import SalesReport from '../shared/SalesReport';

export default function AdminSalesReport({ title = 'Laporan penjualan seluruh platform' }) {
  return <SalesReport title={title} />;
}
