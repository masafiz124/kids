import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Plus, Printer, RotateCcw, Trash2 } from 'lucide-react';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  ExpenseEntry,
  ServiceOrder,
  SkuItem,
  StockInEntry,
  StockOutEntry,
} from '../types';
import { extractDatePart, formatNum, formatRp, formatTanggalId, formatWaktuId, todayDateStr } from '../lib/format';

export interface LaporanFilters {
  tglDari: string;
  tglSampai: string;
  bulan: string;
  tahun: string;
  search: string;
  jenis: string;
  brand: string;
  status: string;
}

interface TabLaporanProps {
  skus: SkuItem[];
  stockIn: StockInEntry[];
  stockOut: StockOutEntry[];
  orders: ServiceOrder[];
  expenses: ExpenseEntry[];
  filters: LaporanFilters;
  onChangeFilters: (patch: Partial<LaporanFilters>) => void;
  onResetPeriode: () => void;
  onResetBarang: () => void;
  hideSensitive: boolean;
  onToggleSensitive: () => void;
  onDownloadPdf: (kind: 'masuk' | 'keluar') => void;
  onAddExpense: (input: { tanggal: string; kategori: string; keterangan: string; jumlah: number }) => Promise<void>;
  onDeleteExpense: (entry: ExpenseEntry) => void;
}

const BULAN_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const TabLaporan: React.FC<TabLaporanProps> = ({
  skus,
  stockIn,
  stockOut,
  orders,
  expenses,
  filters,
  onChangeFilters,
  onResetPeriode,
  onResetBarang,
  hideSensitive,
  onToggleSensitive,
  onDownloadPdf,
  onAddExpense,
  onDeleteExpense,
}) => {
  const [expTgl, setExpTgl] = useState(todayDateStr());
  const [expKat, setExpKat] = useState(DEFAULT_EXPENSE_CATEGORIES[0]);
  const [expKet, setExpKet] = useState('');
  const [expJumlah, setExpJumlah] = useState('');
  const [savingExp, setSavingExp] = useState(false);

  const skuMap = useMemo(() => new Map(skus.map((s) => [s.id, s])), [skus]);

  const years = useMemo(() => {
    const cur = new Date().getFullYear();
    const set = new Set<string>([String(cur), String(cur - 1), String(cur - 2)]);
    for (const e of stockIn) if (e.waktu) set.add(e.waktu.slice(0, 4));
    for (const e of stockOut) if (e.waktu) set.add(e.waktu.slice(0, 4));
    for (const e of expenses) if (e.tanggal) set.add(e.tanggal.slice(0, 4));
    return Array.from(set).filter((y) => /^\d{4}$/.test(y)).sort((a, b) => b.localeCompare(a));
  }, [stockIn, stockOut, expenses]);

  const matchDate = (raw: string) => {
    const d = extractDatePart(raw);
    if (!d) return false;
    if (filters.tglDari && d < filters.tglDari) return false;
    if (filters.tglSampai && d > filters.tglSampai) return false;
    if (filters.tahun && !d.startsWith(filters.tahun)) return false;
    if (filters.bulan && d.slice(5, 7) !== filters.bulan) return false;
    return true;
  };

  const matchItem = (row: { skuId: string; sku: string; namaBarang: string; jenis: string; brand: string }) => {
    const q = filters.search.trim().toLowerCase();
    if (q && !`${row.sku} ${row.namaBarang} ${row.jenis} ${row.brand}`.toLowerCase().includes(q)) {
      return false;
    }
    if (filters.jenis && !row.jenis.toLowerCase().includes(filters.jenis.toLowerCase())) return false;
    if (filters.brand && !row.brand.toLowerCase().includes(filters.brand.toLowerCase())) return false;
    if (filters.status) {
      const s = skuMap.get(row.skuId);
      if (!s) return false;
      if (filters.status === 'aman' && s.stok <= s.minStok) return false;
      if (filters.status === 'kritis' && s.stok > s.minStok) return false;
      if (filters.status === 'kosong' && s.stok > 0) return false;
    }
    return true;
  };

  const filteredIn = useMemo(
    () => stockIn.filter((e) => matchDate(e.waktu) && matchItem(e)),
    [stockIn, filters, skuMap]
  );

  const filteredOut = useMemo(
    () => stockOut.filter((e) => matchDate(e.waktu) && matchItem(e)),
    [stockOut, filters, skuMap]
  );

  const filteredExp = useMemo(() => expenses.filter((e) => matchDate(e.tanggal)), [expenses, filters]);

  const filteredServiceJasaOnly = useMemo(
    () => orders.filter((o) => matchDate(o.tanggal) && !o.autoStok && o.status !== 'Batal'),
    [orders, filters]
  );

  const totals = useMemo(() => {
    const modalMasuk = filteredIn.reduce((s, e) => s + e.subtotal, 0);
    const qtyMasuk = filteredIn.reduce((s, e) => s + e.qty, 0);
    const omzetKeluar = filteredOut.reduce((s, e) => s + e.subtotalJual, 0);
    const qtyKeluar = filteredOut.reduce((s, e) => s + e.qty, 0);
    const hppKeluar = filteredOut.reduce((s, e) => s + e.subtotalModal, 0);
    const labaKeluar = omzetKeluar - hppKeluar;
    const jasaServisNonStok = filteredServiceJasaOnly.reduce((s, o) => s + o.biaya, 0);
    const totalPengeluaran = filteredExp.reduce((s, e) => s + e.jumlah, 0);
    const labaKotorTotal = labaKeluar + jasaServisNonStok;
    const labaBersih = labaKotorTotal - totalPengeluaran;
    return {
      modalMasuk,
      qtyMasuk,
      omzetKeluar,
      qtyKeluar,
      hppKeluar,
      labaKeluar,
      jasaServisNonStok,
      totalPengeluaran,
      labaKotorTotal,
      labaBersih,
    };
  }, [filteredIn, filteredOut, filteredExp, filteredServiceJasaOnly]);

  const handleExpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const jumlah = Number(expJumlah);
    if (!expKet.trim() || !Number.isFinite(jumlah) || jumlah <= 0) return;
    setSavingExp(true);
    try {
      await onAddExpense({
        tanggal: expTgl || todayDateStr(),
        kategori: expKat || 'Lain-lain',
        keterangan: expKet.trim(),
        jumlah,
      });
      setExpKet('');
      setExpJumlah('');
    } finally {
      setSavingExp(false);
    }
  };

  return (
    <section id="tab-laporan" className="owner-only space-y-6">
      {/* Header & Print Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-50">Laporan Keuangan &amp; Cetak PDF</h2>
          <p className="text-xs text-slate-400">
            Rekap arus barang masuk, barang keluar, profit kotor, pengeluaran toko, dan laba bersih periode.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleSensitive}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
          >
            {hideSensitive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {hideSensitive ? 'Tampilkan Nominal' : 'Sensor Nominal'}
          </button>
          <button
            type="button"
            onClick={() => onDownloadPdf('masuk')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5 text-emerald-400" />
            PDF Barang Masuk
          </button>
          <button
            type="button"
            onClick={() => onDownloadPdf('keluar')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            PDF Barang Keluar
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="lap-tgl-dari" className="block text-xs text-slate-400">
              Dari Tanggal
            </label>
            <input
              id="lap-tgl-dari"
              type="date"
              value={filters.tglDari}
              onChange={(e) => onChangeFilters({ tglDari: e.target.value })}
              className="font-mono-num mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="lap-tgl-sampai" className="block text-xs text-slate-400">
              Sampai Tanggal
            </label>
            <input
              id="lap-tgl-sampai"
              type="date"
              value={filters.tglSampai}
              onChange={(e) => onChangeFilters({ tglSampai: e.target.value })}
              className="font-mono-num mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="lap-bulan" className="block text-xs text-slate-400">
              Bulan
            </label>
            <select
              id="lap-bulan"
              value={filters.bulan}
              onChange={(e) => onChangeFilters({ bulan: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            >
              <option value="">Semua Bulan</option>
              {BULAN_NAMES.map((name, idx) => {
                const val = String(idx + 1).padStart(2, '0');
                return (
                  <option key={val} value={val}>
                    {name}
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label htmlFor="lap-tahun" className="block text-xs text-slate-400">
              Tahun
            </label>
            <select
              id="lap-tahun"
              value={filters.tahun}
              onChange={(e) => onChangeFilters({ tahun: e.target.value })}
              className="font-mono-num mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
            >
              <option value="">Semua Tahun</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={onResetPeriode}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Periode
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 border-t border-slate-800 pt-4 sm:grid-cols-2 lg:grid-cols-5">
          <input
            id="lap-search"
            type="text"
            value={filters.search}
            onChange={(e) => onChangeFilters({ search: e.target.value })}
            placeholder="Cari SKU / nama barang..."
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
          />
          <input
            id="lap-jenis"
            type="text"
            value={filters.jenis}
            onChange={(e) => onChangeFilters({ jenis: e.target.value })}
            placeholder="Filter jenis..."
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
          />
          <input
            id="lap-brand"
            type="text"
            value={filters.brand}
            onChange={(e) => onChangeFilters({ brand: e.target.value })}
            placeholder="Filter brand..."
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
          />
          <select
            id="lap-status"
            value={filters.status}
            onChange={(e) => onChangeFilters({ status: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
          >
            <option value="">Semua Status Stok</option>
            <option value="aman">Aman</option>
            <option value="kritis">Kritis</option>
            <option value="kosong">Kosong</option>
          </select>
          <button
            type="button"
            onClick={onResetBarang}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Barang
          </button>
        </div>
      </div>

      {/* 4 Financial KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-400">Modal Barang Masuk</p>
          <p id="lap-total-modal" className="font-mono-num mt-2 text-2xl font-bold text-slate-50">
            {formatRp(totals.modalMasuk, hideSensitive)}
          </p>
          <p className="font-mono-num mt-1 text-xs text-slate-500">
            Qty: <span id="lap-qty-masuk">{formatNum(totals.qtyMasuk)}</span> unit
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-400">Omzet Barang Keluar</p>
          <p id="lap-total-omzet" className="font-mono-num mt-2 text-2xl font-bold text-slate-50">
            {formatRp(totals.omzetKeluar, hideSensitive)}
          </p>
          <p className="font-mono-num mt-1 text-xs text-slate-500">
            Qty: <span id="lap-qty-keluar">{formatNum(totals.qtyKeluar)}</span> unit
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-400">Modal Barang Keluar (HPP)</p>
          <p id="lap-total-hpp" className="font-mono-num mt-2 text-2xl font-bold text-amber-400">
            {formatRp(totals.hppKeluar, hideSensitive)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Harga pokok unit terjual</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-400">Profit Barang Keluar</p>
          <p
            id="lap-total-laba"
            className={`font-mono-num mt-2 text-2xl font-bold ${
              totals.labaKeluar >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatRp(totals.labaKeluar, hideSensitive)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Omzet dikurangi HPP</p>
        </div>
      </div>

      {/* Profit & Loss + Operational Expenses */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 lg:col-span-5">
          <h3 className="text-base font-semibold text-slate-50">Laba Rugi Periode</h3>
          <p className="text-xs text-slate-400">Ringkasan pendapatan, HPP, dan biaya operasional.</p>
          <dl id="lr-body" className="mt-4 divide-y divide-slate-800 text-sm">
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-300">Omzet Barang Keluar</dt>
              <dd className="font-mono-num text-slate-100">{formatRp(totals.omzetKeluar, hideSensitive)}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-400">HPP Barang Keluar</dt>
              <dd className="font-mono-num text-rose-300">-{formatRp(totals.hppKeluar, hideSensitive)}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-300">Profit Penjualan Sparepart</dt>
              <dd className="font-mono-num font-medium text-emerald-400">
                {formatRp(totals.labaKeluar, hideSensitive)}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-300">Pendapatan Jasa Servis (Non-SKU)</dt>
              <dd className="font-mono-num text-slate-100">
                {formatRp(totals.jasaServisNonStok, hideSensitive)}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-300">Total Laba Kotor</dt>
              <dd className="font-mono-num font-semibold text-slate-50">
                {formatRp(totals.labaKotorTotal, hideSensitive)}
              </dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-slate-400">Total Pengeluaran Toko</dt>
              <dd className="font-mono-num text-rose-300">
                -{formatRp(totals.totalPengeluaran, hideSensitive)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between py-3.5">
              <dt className="font-semibold text-slate-100">Laba Bersih Periode</dt>
              <dd
                className={`font-mono-num text-lg font-bold ${
                  totals.labaBersih >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatRp(totals.labaBersih, hideSensitive)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 lg:col-span-7">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-50">Pengeluaran Toko</h3>
              <p className="text-xs text-slate-400">Catat biaya listrik, sewa, peralatan, atau operasional lain.</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-slate-400">Total Periode</p>
              <p id="exp-total" className="font-mono-num text-sm font-bold text-rose-400">
                {formatRp(totals.totalPengeluaran, hideSensitive)}
              </p>
            </div>
          </div>

          <form onSubmit={handleExpSubmit} className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-12">
            <input
              id="exp-tgl"
              type="date"
              required
              value={expTgl}
              onChange={(e) => setExpTgl(e.target.value)}
              className="font-mono-num rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 sm:col-span-3"
            />
            <select
              id="exp-kat"
              value={expKat}
              onChange={(e) => setExpKat(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 sm:col-span-3"
            >
              {DEFAULT_EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              id="exp-ket"
              type="text"
              required
              value={expKet}
              onChange={(e) => setExpKet(e.target.value)}
              placeholder="Keterangan pengeluaran"
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 sm:col-span-3"
            />
            <input
              id="exp-jumlah"
              type="number"
              required
              min={1}
              value={expJumlah}
              onChange={(e) => setExpJumlah(e.target.value)}
              placeholder="Nominal"
              className="font-mono-num rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-right text-xs text-slate-100 placeholder:text-slate-500 sm:col-span-2"
            />
            <button
              type="submit"
              disabled={savingExp}
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60 sm:col-span-1"
              title="Catat pengeluaran"
            >
              <Plus className="h-4 w-4" />
              <span className="sm:hidden">Catat</span>
            </button>
          </form>

          <div className="mt-4 max-h-64 overflow-x-auto overflow-y-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 font-medium text-slate-400">
                  <th className="py-2 pr-3">Tanggal</th>
                  <th className="py-2 pr-3">Kategori</th>
                  <th className="py-2 pr-3">Keterangan</th>
                  <th className="py-2 pr-3 text-right">Jumlah</th>
                  <th className="py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody id="table-pengeluaran" className="divide-y divide-slate-800/70">
                {filteredExp.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Belum ada pengeluaran tercatat pada periode ini.
                    </td>
                  </tr>
                ) : (
                  filteredExp.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-800/40">
                      <td className="font-mono-num py-2 pr-3 text-slate-300 whitespace-nowrap">
                        {formatTanggalId(e.tanggal)}
                      </td>
                      <td className="py-2 pr-3 text-slate-300">{e.kategori}</td>
                      <td className="py-2 pr-3 text-slate-100">{e.keterangan}</td>
                      <td className="font-mono-num py-2 pr-3 text-right font-medium text-rose-300">
                        {formatRp(e.jumlah, hideSensitive)}
                      </td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(e)}
                          aria-label="Hapus pengeluaran"
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recap Tables */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <h3 className="text-base font-semibold text-slate-50">
          Rekap Barang Masuk ({formatNum(filteredIn.length)})
        </h3>
        <div className="mt-3 max-h-80 overflow-x-auto overflow-y-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 font-medium text-slate-400">
                <th className="py-2 pr-3">Waktu</th>
                <th className="py-2 pr-3">Pemasok</th>
                <th className="py-2 pr-3">SKU</th>
                <th className="py-2 pr-3">Barang</th>
                <th className="py-2 pr-3 text-right">Modal</th>
                <th className="py-2 pr-3 text-right">Qty</th>
                <th className="py-2 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody id="lap-table-masuk" className="divide-y divide-slate-800/70">
              {filteredIn.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Tidak ada data barang masuk pada periode ini.
                  </td>
                </tr>
              ) : (
                filteredIn.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-800/40">
                    <td className="font-mono-num py-2 pr-3 text-slate-300 whitespace-nowrap">
                      {formatWaktuId(e.waktu)}
                    </td>
                    <td className="py-2 pr-3 text-slate-300">{e.pemasok}</td>
                    <td className="font-mono-num py-2 pr-3 text-slate-400">{e.sku}</td>
                    <td className="py-2 pr-3 text-slate-100">{e.namaBarang}</td>
                    <td className="font-mono-num py-2 pr-3 text-right text-slate-300">
                      {formatRp(e.modal, hideSensitive)}
                    </td>
                    <td className="font-mono-num py-2 pr-3 text-right text-emerald-400">{formatNum(e.qty)}</td>
                    <td className="font-mono-num py-2 text-right font-medium text-slate-100">
                      {formatRp(e.subtotal, hideSensitive)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <h3 className="text-base font-semibold text-slate-50">
          Rekap Barang Keluar ({formatNum(filteredOut.length)})
        </h3>
        <div className="mt-3 max-h-80 overflow-x-auto overflow-y-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 font-medium text-slate-400">
                <th className="py-2 pr-3">Waktu</th>
                <th className="py-2 pr-3">Keterangan / Customer</th>
                <th className="py-2 pr-3">SKU</th>
                <th className="py-2 pr-3">Barang</th>
                <th className="py-2 pr-3 text-right">Qty</th>
                <th className="py-2 pr-3 text-right">HPP</th>
                <th className="py-2 pr-3 text-right">Omzet</th>
                <th className="py-2 text-right">Profit</th>
              </tr>
            </thead>
            <tbody id="lap-table-keluar" className="divide-y divide-slate-800/70">
              {filteredOut.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Tidak ada data barang keluar pada periode ini.
                  </td>
                </tr>
              ) : (
                filteredOut.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-800/40">
                    <td className="font-mono-num py-2 pr-3 text-slate-300 whitespace-nowrap">
                      {formatWaktuId(e.waktu)}
                    </td>
                    <td className="py-2 pr-3 text-slate-300">{e.keterangan}</td>
                    <td className="font-mono-num py-2 pr-3 text-slate-400">{e.sku}</td>
                    <td className="py-2 pr-3 text-slate-100">{e.namaBarang}</td>
                    <td className="font-mono-num py-2 pr-3 text-right text-amber-400">{formatNum(e.qty)}</td>
                    <td className="font-mono-num py-2 pr-3 text-right text-slate-300">
                      {formatRp(e.subtotalModal, hideSensitive)}
                    </td>
                    <td className="font-mono-num py-2 pr-3 text-right text-slate-100">
                      {formatRp(e.subtotalJual, hideSensitive)}
                    </td>
                    <td className="font-mono-num py-2 text-right font-medium text-emerald-400">
                      {formatRp(e.subtotalJual - e.subtotalModal, hideSensitive)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
