import React, { useMemo, useRef, useState } from 'react';
import { FileDown, FileUp, Plus, RotateCcw, Save, Search, Trash2 } from 'lucide-react';
import { MassMasukRow, SkuItem, StockInEntry } from '../types';
import { extractDatePart, formatNum, formatRp, formatWaktuId } from '../lib/format';

interface TabMasukProps {
  skus: SkuItem[];
  stockIn: StockInEntry[];
  isOwner: boolean;
  waktu: string;
  onChangeWaktu: (val: string) => void;
  pemasok: string;
  onChangePemasok: (val: string) => void;
  rows: MassMasukRow[];
  onChangeRow: (rowId: string, patch: Partial<MassMasukRow>) => void;
  onAddRow: () => void;
  onRemoveRow: (rowId: string) => void;
  onSaveMassal: () => Promise<void>;
  onDownloadTemplate: () => void;
  onImportExcel: (file: File) => Promise<void>;
  onDeleteEntry: (entry: StockInEntry) => void;
  saving: boolean;
}

export const TabMasuk: React.FC<TabMasukProps> = ({
  skus,
  stockIn,
  isOwner,
  waktu,
  onChangeWaktu,
  pemasok,
  onChangePemasok,
  rows,
  onChangeRow,
  onAddRow,
  onRemoveRow,
  onSaveMassal,
  onDownloadTemplate,
  onImportExcel,
  onDeleteEntry,
  saving,
}) => {
  const [cari, setCari] = useState('');
  const [dari, setDari] = useState('');
  const [sampai, setSampai] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const skuMap = useMemo(() => new Map(skus.map((s) => [s.id, s])), [skus]);

  const savedSuppliers = useMemo(() => {
    const defaults = ['Supplier Pusat', 'Distributor Lokal', 'Marketplace / Online', 'Retur Garansi'];
    const set = new Set([...defaults, ...stockIn.map((e) => e.pemasok).filter(Boolean)]);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [stockIn]);

  const draftTotal = useMemo(
    () => rows.reduce((sum, r) => sum + (Number(r.modal) || 0) * (Number(r.qty) || 0), 0),
    [rows]
  );

  const filteredLog = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return stockIn.filter((e) => {
      if (q) {
        const hay = `${e.sku} ${e.namaBarang} ${e.pemasok} ${e.jenis} ${e.brand}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const d = extractDatePart(e.waktu);
      if (dari && d < dari) return false;
      if (sampai && d > sampai) return false;
      return true;
    });
  }, [stockIn, cari, dari, sampai]);

  return (
    <section id="tab-masuk" className="space-y-6">
      {/* Bulk Stock In Form */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">Catat Barang Masuk (Restock Massal)</h2>
            <p className="text-xs text-slate-400">
              Tambahkan beberapa sparepart sekaligus. Stok dan harga modal terbaru akan otomatis diperbarui.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onDownloadTemplate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" />
              Template Excel Masuk
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void onImportExcel(file);
                  e.target.value = '';
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
            >
              <FileUp className="h-3.5 w-3.5" />
              Import Excel Masuk
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 border-y border-slate-800 py-4 md:grid-cols-3">
          <div>
            <label htmlFor="global-masuk-waktu" className="block text-xs font-medium text-slate-300">
              Waktu Masuk
            </label>
            <input
              id="global-masuk-waktu"
              type="datetime-local"
              value={waktu}
              onChange={(e) => onChangeWaktu(e.target.value)}
              className="font-mono-num mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="global-masuk-pemasok-select" className="block text-xs font-medium text-slate-300">
              Pilih Pemasok Tersimpan
            </label>
            <select
              id="global-masuk-pemasok-select"
              value={savedSuppliers.includes(pemasok) ? pemasok : ''}
              onChange={(e) => {
                if (e.target.value) onChangePemasok(e.target.value);
              }}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            >
              <option value="">-- Pilih pemasok --</option>
              {savedSuppliers.map((sup) => (
                <option key={sup} value={sup}>
                  {sup}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="global-masuk-pemasok" className="block text-xs font-medium text-slate-300">
              Atau Ketik Nama Pemasok
            </label>
            <input
              id="global-masuk-pemasok"
              type="text"
              value={pemasok}
              onChange={(e) => onChangePemasok(e.target.value)}
              placeholder="Contoh: Toko Sparepart Jaya"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                <th className="w-[46%] py-2 pr-3">Sparepart / SKU</th>
                <th className="w-[20%] py-2 pr-3 text-right">Harga Modal (Rp)</th>
                <th className="w-[12%] py-2 pr-3 text-right">Qty Masuk</th>
                <th className="w-[16%] py-2 pr-3 text-right">Subtotal</th>
                <th className="w-[6%] py-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody id="container-baris-masuk" className="divide-y divide-slate-800/70">
              {rows.map((row) => {
                const sub = (Number(row.modal) || 0) * (Number(row.qty) || 0);
                return (
                  <tr key={row.rowId}>
                    <td className="py-2 pr-3">
                      <select
                        value={row.skuId}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          const found = skuMap.get(nextId);
                          onChangeRow(row.rowId, {
                            skuId: nextId,
                            modal: found ? found.modal : row.modal,
                          });
                        }}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="">-- Pilih SKU Sparepart --</option>
                        {skus.map((s) => (
                          <option key={s.id} value={s.id}>
                            [{s.sku}] {s.brand} {s.tipe} (Stok: {s.stok})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min={0}
                        value={row.modal}
                        onChange={(e) => onChangeRow(row.rowId, { modal: Math.max(0, Number(e.target.value) || 0) })}
                        className="font-mono-num w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-right text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min={1}
                        value={row.qty}
                        onChange={(e) => onChangeRow(row.rowId, { qty: Math.max(1, Number(e.target.value) || 1) })}
                        className="font-mono-num w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-right text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
                      />
                    </td>
                    <td className="font-mono-num py-2 pr-3 text-right text-sm font-medium text-slate-200">
                      {formatRp(sub)}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveRow(row.rowId)}
                        disabled={rows.length <= 1}
                        aria-label="Hapus baris"
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400 disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={onAddRow}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            Tambah Baris Item
          </button>

          <div className="flex flex-wrap items-center gap-4">
            <div className="text-right">
              <p className="text-xs text-slate-400">Estimasi Total Modal</p>
              <p className="font-mono-num text-base font-bold text-slate-50">{formatRp(draftTotal)}</p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void onSaveMassal()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Menyimpan...' : 'Simpan Semua Barang Masuk'}
            </button>
          </div>
        </div>
      </div>

      {/* History Table */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-50">Riwayat Barang Masuk</h3>
            <p className="font-mono-num text-xs text-slate-400">{formatNum(filteredLog.length)} transaksi tercatat</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:flex-none">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                id="cari-log-masuk"
                type="text"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari SKU, barang, pemasok..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <input
              id="log-masuk-dari"
              type="date"
              value={dari}
              onChange={(e) => setDari(e.target.value)}
              className="font-mono-num rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
            />
            <input
              id="log-masuk-sampai"
              type="date"
              value={sampai}
              onChange={(e) => setSampai(e.target.value)}
              className="font-mono-num rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
            />
            <button
              type="button"
              onClick={() => {
                setCari('');
                setDari('');
                setSampai('');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                <th className="py-2.5 pr-3">Waktu</th>
                <th className="py-2.5 pr-3">Pemasok</th>
                <th className="py-2.5 pr-3">SKU</th>
                <th className="py-2.5 pr-3">Barang</th>
                {isOwner && <th className="owner-only py-2.5 pr-3 text-right">Modal</th>}
                <th className="py-2.5 pr-3 text-right">Qty</th>
                {isOwner && <th className="owner-only py-2.5 pr-3 text-right">Subtotal</th>}
                {isOwner && <th className="owner-only py-2.5 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody id="table-log-masuk" className="divide-y divide-slate-800/70">
              {filteredLog.length === 0 ? (
                <tr>
                  <td colSpan={isOwner ? 8 : 5} className="py-10 text-center text-sm text-slate-500">
                    Belum ada riwayat barang masuk untuk filter ini.
                  </td>
                </tr>
              ) : (
                filteredLog.slice(0, 150).map((e) => (
                  <tr key={e.id} className="hover:bg-slate-800/40">
                    <td className="font-mono-num py-2.5 pr-3 text-xs text-slate-300 whitespace-nowrap">
                      {formatWaktuId(e.waktu)}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-200">{e.pemasok}</td>
                    <td className="font-mono-num py-2.5 pr-3 text-xs text-slate-400">{e.sku}</td>
                    <td className="py-2.5 pr-3">
                      <span className="text-slate-100">{e.namaBarang}</span>
                      <span className="block text-xs text-slate-500">{e.jenis}</span>
                    </td>
                    {isOwner && (
                      <td className="owner-only font-mono-num py-2.5 pr-3 text-right text-slate-300">
                        {formatRp(e.modal)}
                      </td>
                    )}
                    <td className="font-mono-num py-2.5 pr-3 text-right font-semibold text-emerald-400">
                      +{formatNum(e.qty)}
                    </td>
                    {isOwner && (
                      <td className="owner-only font-mono-num py-2.5 pr-3 text-right font-medium text-slate-100">
                        {formatRp(e.subtotal)}
                      </td>
                    )}
                    {isOwner && (
                      <td className="owner-only py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(e)}
                          title="Hapus transaksi & kembalikan stok"
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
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
