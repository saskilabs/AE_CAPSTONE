import { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { orderApi } from '../services/api.js';
import { exportTransactionsCSV, formatRupiah } from '../utils/format.js';
import { validateReportDateRange } from '../utils/validation.js';
import { AlertBanner, Button } from '../components/atoms/index.js';
import { LoadMoreFooter, MetricCard, PageHeader } from '../components/molecules/index.js';
import {
  FinanceSettingsPanel,
  ReportFilterBar,
  TransactionHistoryTable,
} from '../components/organisms/index.js';

export const VISIBLE_TRANSACTIONS_PAGE_SIZE = 25;

export default function ReportsPage({ initialOrders = [], initialFinanceData = null } = {}) {
  const [orders, setOrders] = useState(() =>
    initialOrders.length > 0 ? initialOrders : orderApi.getCachedList?.() || []
  );
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [visibleCount, setVisibleCount] = useState(VISIBLE_TRANSACTIONS_PAGE_SIZE);

  useEffect(() => {
    let active = true;
    orderApi
      .list({ force: true })
      .then((list) => {
        if (active) setOrders(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setVisibleCount(VISIBLE_TRANSACTIONS_PAGE_SIZE);
  }, [statusFilter, startDate, endDate]);

  const dateValidation = useMemo(
    () => validateReportDateRange({ startDate, endDate }),
    [startDate, endDate]
  );

  const filtered = useMemo(() => {
    if (!dateValidation.valid) return [];
    return orders.filter((order) => {
      if (statusFilter !== 'Semua' && order.status !== statusFilter) return false;
      const day = order.createdAt.slice(0, 10);
      if (startDate && day < startDate) return false;
      if (endDate && day > endDate) return false;
      return true;
    });
  }, [orders, statusFilter, startDate, endDate, dateValidation.valid]);

  const validFiltered = filtered.filter((o) => o.status !== 'Dibatalkan');
  const totalRevenue = validFiltered.reduce((sum, o) => sum + o.totalAmount, 0);
  const avgOrder = validFiltered.length > 0 ? Math.round(totalRevenue / validFiltered.length) : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Riwayat Transaksi & Laporan"
        subtitle="Pantau seluruh riwayat transaksi, saring berdasarkan tanggal, dan ekspor laporan CSV."
        actions={
          <Button
            variant="dark"
            onClick={() => exportTransactionsCSV(filtered)}
            disabled={filtered.length === 0}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Ekspor CSV
          </Button>
        }
      />

      <ReportFilterBar
        startDate={startDate}
        endDate={endDate}
        statusFilter={statusFilter}
        dateError={dateValidation.errors.dateRange}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
        onStatusChange={setStatusFilter}
      />

      {!dateValidation.valid && <AlertBanner message={dateValidation.message} />}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <MetricCard
          label="Total Pendapatan (Valid)"
          value={formatRupiah(totalRevenue)}
          accent="text-[#C84B24]"
        />
        <MetricCard label="Jumlah Transaksi" value={`${filtered.length} transaksi`} />
        <MetricCard label="Rata-rata per Transaksi" value={formatRupiah(avgOrder)} />
      </div>

      <FinanceSettingsPanel initialData={initialFinanceData} />

      <TransactionHistoryTable orders={filtered.slice(0, visibleCount)} />

      <LoadMoreFooter
        shownCount={Math.min(visibleCount, filtered.length)}
        totalCount={filtered.length}
        itemLabel="transaksi"
        onLoadMore={() => setVisibleCount((c) => c + VISIBLE_TRANSACTIONS_PAGE_SIZE)}
      />
    </div>
  );
}
