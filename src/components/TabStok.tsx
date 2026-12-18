import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart2,
  ChevronLeft,
  ChevronRight,
  Copy,
  DatabaseBackup,
  Eye,
  EyeOff,
  FileDown,
  FileUp,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { DEFAULT_BRAND_LIST, DEFAULT_JENIS_LIST, SkuItem } from '../types';
import { formatNum, formatRp } from '../lib/format';

const PAGE_SIZE = 20;

interface TabStokProps {
  skus: SkuItem[];
  isOwner: boolean;
  hideSensitive: boolean;
  onToggleSensitive: () => void;
  statusFilter: string;
  onChangeStatusFilter: (val: string) => void;
  onFilterStokMenipis: () => void;
  onSalinDaftarRestock: () => void;
  onResetSemuaData: () => void;
  onOpenBackupModal: () => void;
  onDownloadTemplateSku: () => void;
  onImportExcelSku: (file: File) => Promise<void>;
  onOpenTambahMaster: () => void;
  onOpenEditMaster: (sku: SkuItem) => void;
  onOpenDiagramSku: (sku: SkuItem) => void;
  onDeleteSku: (sku: SkuItem) => void;
  loading: boolean;
}

export const TabStok: React.FC<TabStokProps> = ({
  skus,
  isOwner,
  hideSensitive,
  onToggleSensitive,
  statusFilter,
  onChangeStatusFilter,
  onFilterStokMenipis,
  onSalinDaftarRestock,
  onResetSemuaData,
  onOpenBackupModal,
  onDownloadTemplateSku,
  onImportExcelSku,
  onOpenTambahMaster,
  onOpenEditMaster,
  onOpenDiagramSku,
  onDeleteSku,
  loading,
}) => {
  const [search, setSearch] = useState('');
  const [jenis, setJenis] = useState('');
  const [brand, setBrand] = useState('');
  const [page, setPage] = useState(1);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const jenisOptions = useMemo(() => {
    const set = new Set([...DEFAULT_JENIS_LIST, ...skus.map((s) => s.jenis)]);
    return Array.from(set).filter(Boolean).sort((a, b) => a.localeCompare(b, 'id'));
  }, [skus]);

  const brandOptions = useMemo(() => {
    const set = new Set([...DEFAULT_BRAND_LIST, ...skus.map((s) => s.brand)]);
    return Array.from(set).filter(Boolean).sort((a, b) => a.localeCompare(b, 'id'));
  }, [skus]);

  const lowStockItems = useMemo(
    () =>
      skus
        .filter((s) => s.stok <= s.minStok)
        .sort((a, b) => a.stok - b.stok || a.tipe.localeCompare(b.tipe, 'id')),
    [skus]
  );

  const kpi = useMemo(() => {
    let totalModal = 0;
    let totalJual = 0;
    let totalUnit = 0;
    for (const s of skus) {
      totalUnit += s.stok;
      totalModal += s.modal * s.stok;
      totalJual += s.jual * s.stok;
    }
    return {
      totalSku: skus.length,
      totalUnit,
      totalModal,
      totalJual,
      estimasiLaba: totalJual - totalModal,
      kritis: lowStockItems.length,
    };
  }, [skus, lowStockItems.length]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const jf = jenis.trim().toLowerCase();
    const bf = brand.trim().toLowerCase();
    return skus.filter((s) => {
      if (q) {
        const hay = `${s.sku} ${s.brand} ${s.tipe} ${s.jenis}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (jf && !s.jenis.toLowerCase().includes(jf)) return false;
      if (bf && !s.brand.toLowerCase().includes(bf)) return false;
      if (statusFilter === 'aman' && s.stok <= s.minStok) return false;
      if (statusFilter === 'kritis' && s.stok > s.minStok) return false;
      if (statusFilter === 'kosong' && s.stok > 0) return false;
      return true;
    });
  }, [skus, search, jenis, brand, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const resetFilters = () => {
    setSearch('');
    setJenis('');
    setBrand('');
    onChangeStatusFilter('');
    setPage(1);
  };

  const renderPager = (id: string) => (
    <div id={id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs text-slate-400">
      <span className="font-mono-num">
        Menampilkan {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
        {Math.min(safePage * PAGE_SIZE, filtered.length)} dari {formatNum(filtered.length)} SKU
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Sebelumnya
        </button>
        <span className="font-mono-num px-2 text-slate-200">
          {safePage} / {totalPages}
        </span>
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
        >
          Berikutnya
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );

  return (
    <section id="tab-dashboard" className="space-y-6">
      {/* Low Stock Restock Panel */}
      <div
        id="restock-panel"
        className={
          lowStockItems.length > 0
            ? 'rounded-xl border border-amber-500/30 bg-slate-900 p-4 sm:p-5'
            : 'hidden'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4.5 w-4.5 shrink-0 text-amber-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Perlu Restock ·{' '}
              <span id="restock-count" className="font-mono-num text-amber-400">
                {lowStockItems.length}
              </span>{' '}
              SKU menipis
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onFilterStokMenipis();
                setPage(1);
              }}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
            >
              Lihat di Tabel
            </button>
            <button
              type="button"
              onClick={onSalinDaftarRestock}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5" />
              Salin Daftar Restock
            </button>
          </div>
        </div>
        <div
          id="restock-list"
          className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 border-t border-slate-800 pt-3 text-xs sm:grid-cols-2 lg:grid-cols-3"
        >
          {lowStockItems.slice(0, 9).map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-2 py-0.5">
              <span className="truncate text-slate-300">
                <span className="font-mono-num text-slate-400">{item.sku}</span> · {item.brand} {item.tipe}
              </span>
              <span
                className={`font-mono-num shrink-0 font-semibold ${
                  item.stok === 0 ? 'text-rose-400' : 'text-amber-400'
                }`}
              >
                {item.stok}/{item.minStok}
              </span>
            </div>
          ))}
          {lowStockItems.length > 9 && (
            <p className="text-slate-500">+{lowStockItems.length - 9} item lainnya...</p>
          )}
        </div>
      </div>

      {/* 4 KPI Summary Strip */}
      <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${isOwner ? 'lg:grid-cols-4' : 'lg:grid-cols-2'}`}>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-400">Total Jenis SKU</p>
          <p id="kpi-sku" className="font-mono-num mt-2 text-2xl font-bold text-slate-50">
            {formatNum(kpi.totalSku)}
          </p>
          <p className="font-mono-num mt-1 text-xs text-slate-500">{formatNum(kpi.totalUnit)} unit tersedia</p>
        </div>

        {isOwner && (
          <div className="owner-only rounded-xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-400">Total Nilai Modal Stok</p>
              <button
                type="button"
                onClick={onToggleSensitive}
                aria-label={hideSensitive ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                {hideSensitive ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            <p id="kpi-modal" className="font-mono-num mt-2 text-2xl font-bold text-slate-50">
              {formatRp(kpi.totalModal, hideSensitive)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Akumulasi modal × stok saat ini</p>
          </div>
        )}

        {isOwner && (
          <div className="owner-only rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-xs font-medium text-slate-400">Potensi Omzet Stok</p>
            <p id="kpi-jual" className="font-mono-num mt-2 text-2xl font-bold text-emerald-400">
              {formatRp(kpi.totalJual, hideSensitive)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Est. laba:{' '}
              <span id="kpi-laba" className="font-mono-num font-medium text-slate-200">
                {formatRp(kpi.estimasiLaba, hideSensitive)}
              </span>
            </p>
          </div>
        )}

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-400">Stok Menipis / Kosong</p>
          <p
            id="kpi-kritis"
            className={`font-mono-num mt-2 text-2xl font-bold ${
              kpi.kritis > 0 ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            {formatNum(kpi.kritis)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {kpi.kritis > 0 ? 'Stok di bawah atau sama dengan minimum' : 'Semua stok dalam kondisi aman'}
          </p>
        </div>
      </div>

      {/* Master Sparepart Surface */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">Master Sparepart</h2>
            <p className="text-xs text-slate-400">
              Kelola katalog SKU, harga modal &amp; jual, batas minimum stok, serta import massal Excel.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isOwner && (
              <button
                type="button"
                onClick={onResetSemuaData}
                className="owner-only inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-950/50 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Kosongkan Data
              </button>
            )}
            {isOwner && (
              <button
                type="button"
                onClick={onOpenBackupModal}
                className="owner-only inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
              >
                <DatabaseBackup className="h-3.5 w-3.5" />
                Cadangan
              </button>
            )}
            <button
              type="button"
              onClick={onDownloadTemplateSku}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" />
              Template Excel
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void onImportExcelSku(file);
                  e.target.value = '';
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
            >
              <FileUp className="h-3.5 w-3.5" />
              Import Excel SKU
            </button>
            <button
              type="button"
              onClick={onOpenTambahMaster}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Tambah SKU Baru
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 border-y border-slate-800 py-4 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="filter-search"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari tipe HP, brand, atau SKU..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="lg:col-span-3">
            <input
              id="filter-jenis"
              list="datalist-filter-jenis"
              value={jenis}
              onChange={(e) => {
                setJenis(e.target.value);
                setPage(1);
              }}
              placeholder="Filter jenis sparepart"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <datalist id="datalist-filter-jenis">
              {jenisOptions.map((j) => (
                <option key={j} value={j} />
              ))}
            </datalist>
          </div>
          <div className="lg:col-span-2">
            <input
              id="filter-brand"
              list="datalist-filter-brand"
              value={brand}
              onChange={(e) => {
                setBrand(e.target.value);
                setPage(1);
              }}
              placeholder="Filter brand"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <datalist id="datalist-filter-brand">
              {brandOptions.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </div>
          <div className="lg:col-span-2">
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => {
                onChangeStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            >
              <option value="">Semua Status</option>
              <option value="aman">Stok Aman</option>
              <option value="kritis">Stok Kritis</option>
              <option value="kosong">Stok Kosong</option>
            </select>
          </div>
          <div className="lg:col-span-1">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="lg:hidden">Reset</span>
            </button>
          </div>
        </div>

        {renderPager('master-pager-top')}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                <th className="py-2.5 pr-4">Jenis</th>
                <th className="py-2.5 pr-4">Brand &amp; Tipe HP</th>
                <th className="py-2.5 pr-4">SKU</th>
                {isOwner && <th className="owner-only py-2.5 pr-4 text-right">Harga Modal</th>}
                <th className="py-2.5 pr-4 text-right">Harga Jual</th>
                <th className="py-2.5 pr-4 text-right">Stok</th>
                <th className="py-2.5 pr-4">Status</th>
                {isOwner && <th className="owner-only py-2.5 pr-4 text-right">Nilai Modal</th>}
                <th className="py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody id="master-table-body" className="divide-y divide-slate-800/70">
              {loading &&
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={isOwner ? 9 : 7} className="py-3">
                      <div className="h-5 w-full animate-pulse rounded bg-slate-800/60" />
                    </td>
                  </tr>
                ))}

              {!loading && paged.length === 0 && (
                <tr>
                  <td colSpan={isOwner ? 9 : 7} className="py-12 text-center text-sm text-slate-400">
                    {skus.length === 0 ? (
                      <div className="space-y-3">
                        <p>Belum ada master sparepart. Tambahkan SKU pertama atau import dari Excel.</p>
                        <button
                          type="button"
                          onClick={onOpenTambahMaster}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                        >
                          <Plus className="h-4 w-4" />
                          Tambah SKU Pertama
                        </button>
                      </div>
                    ) : (
                      'Tidak ada SKU yang cocok dengan filter pencarian.'
                    )}
                  </td>
                </tr>
              )}

              {!loading &&
                paged.map((item) => {
                  const statusLabel =
                    item.stok === 0 ? 'Kosong' : item.stok <= item.minStok ? 'Kritis' : 'Aman';
                  const statusColor =
                    item.stok === 0
                      ? 'text-rose-400'
                      : item.stok <= item.minStok
                      ? 'text-amber-400'
                      : 'text-emerald-400';

                  return (
                    <tr key={item.id} className="transition-colors hover:bg-slate-800/40">
                      <td className="py-2.5 pr-4 text-xs text-slate-300">{item.jenis}</td>
                      <td className="py-2.5 pr-4">
                        <span className="font-medium text-slate-100">{item.tipe}</span>
                        <span className="block text-xs text-slate-400">{item.brand}</span>
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-xs text-slate-300">{item.sku}</td>
                      {isOwner && (
                        <td className="owner-only font-mono-num py-2.5 pr-4 text-right text-slate-300">
                          {formatRp(item.modal, hideSensitive)}
                        </td>
                      )}
                      <td className="font-mono-num py-2.5 pr-4 text-right font-medium text-slate-100">
                        {formatRp(item.jual)}
                      </td>
                      <td className="font-mono-num py-2.5 pr-4 text-right">
                        <span className="font-semibold text-slate-100">{formatNum(item.stok)}</span>
                        <span className="text-xs text-slate-500"> / min {item.minStok}</span>
                      </td>
                      <td className={`py-2.5 pr-4 text-xs font-semibold ${statusColor}`}>{statusLabel}</td>
                      {isOwner && (
                        <td className="owner-only font-mono-num py-2.5 pr-4 text-right text-slate-300">
                          {formatRp(item.modal * item.stok, hideSensitive)}
                        </td>
                      )}
                      <td className="py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenDiagramSku(item)}
                            title="Lihat diagram pergerakan stok"
                            aria-label={`Diagram ${item.sku}`}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-sky-400"
                          >
                            <BarChart2 className="h-4 w-4" />
                          </button>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => onOpenEditMaster(item)}
                              title="Edit SKU"
                              aria-label={`Edit ${item.sku}`}
                              className="owner-only rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-emerald-400"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => onDeleteSku(item)}
                              title="Hapus SKU"
                              aria-label={`Hapus ${item.sku}`}
                              className="owner-only rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>

        {renderPager('master-pager-bottom')}
      </div>
    </section>
  );
};
