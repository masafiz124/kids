import React, { useMemo, useState } from 'react';
import { Plus, RotateCcw, Save, Search, Trash2 } from 'lucide-react';
import { MassKeluarRow, SkuItem, StockOutEntry } from '../types';
import { extractDatePart, formatNum, formatRp, formatWaktuId } from '../lib/format';

interface TabKeluarProps {
  skus: SkuItem[];
  stockOut: StockOutEntry[];
  isOwner: boolean;
  waktu: string;
  onChangeWaktu: (val: string) => void;
  keterangan: string;
  onChangeKeterangan: (val: string) => void;
  rows: MassKeluarRow[];
  onChangeRow: (rowId: string, patch: Partial<MassKeluarRow>) => void;
  onAddRow: () => void;
  onRemoveRow: (rowId: string) => void;
  onSaveMassal: () => Promise<void>;
  onDeleteEntry: (entry: StockOutEntry) => void;
  saving: boolean;
}

export const TabKeluar: React.FC<TabKeluarProps> = ({
  skus,
  stockOut,
  isOwner,
  waktu,
  onChangeWaktu,
  keterangan,
  onChangeKeterangan,
  rows,
  onChangeRow,
  onAddRow,
  onRemoveRow,
  onSaveMassal,
  onDeleteEntry,
  saving,
}) => {
  const [cari, setCari] = useState('');
  const [dari, setDari] = useState('');
  const [sampai, setSampai] = useState('');

  const skuMap = useMemo(() => new Map(skus.map((s) => [s.id, s])), [skus]);

  const savedKet = useMemo(() => {
    const defaults = ['Penjualan Langsung (Walk-in)', 'Grosir / Konter Rekanan', 'Pemakaian Internal Teknisi', 'Retur Supplier'];
    const set = new Set([...defaults, ...stockOut.map((e) => e.keterangan).filter(Boolean)]);
    return Array.from(set).slice(0, 30);
  }, [stockOut]);

  const draftOmzet = useMemo(
    () =>
      rows.reduce((sum, r) => {
        const s = skuMap.get(r.skuId);
        return sum + (s ? s.jual : 0) * (Number(r.qty) || 0);
      }, 0),
    [rows, skuMap]
  );

  const filteredLog = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return stockOut.filter((e) => {
      if (q) {
        const hay = `${e.sku} ${e.namaBarang} ${e.keterangan} ${e.notaKode} ${e.brand}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const d = extractDatePart(e.waktu);
      if (dari && d < dari) return false;
      if (sampai && d > sampai) return false;
      return true;
    });
  }, [stockOut, cari, dari, sampai]);

  return (
    <section id="tab-keluar" className="space-y-6">
      {/* Bulk Stock Out Form */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-50">Catat Barang Keluar / Penjualan</h2>
          <p className="text-xs text-slate-400">
            Kurangi stok sparepart untuk penjualan langsung, grosir rekanan, atau pemakaian teknisi.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 border-y border-slate-800 py-4 md:grid-cols-3">
          <div>
            <label htmlFor="global-keluar-waktu" className="block text-xs font-medium text-slate-300">
              Waktu Keluar
            </label>
            <input
              id="global-keluar-waktu"
              type="datetime-local"
              value={waktu}
              onChange={(e) => onChangeWaktu(e.target.value)}
              className="font-mono-num mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="global-keluar-ket-select" className="block text-xs font-medium text-slate-300">
              Pilih Customer / Keterangan
            </label>
            <select
              id="global-keluar-ket-select"
              value={savedKet.includes(keterangan) ? keterangan : ''}
              onChange={(e) => {
                if (e.target.value) onChangeKeterangan(e.target.value);
              }}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            >
              <option value="">-- Pilih keterangan --</option>
              {savedKet.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="global-keluar-ket" className="block text-xs font-medium text-slate-300">
              Atau Ketik Customer / Keterangan
            </label>
            <input
              id="global-keluar-ket"
              type="text"
              value={keterangan}
              onChange={(e) => onChangeKeterangan(e.target.value)}
              placeholder="Contoh: Pembeli Tunai / Konter Budi"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                <th className="w-[52%] py-2 pr-3">Sparepart / SKU</th>
                <th className="w-[14%] py-2 pr-3 text-right">Harga Jual</th>
                <th className="w-[12%] py-2 pr-3 text-right">Qty Keluar</th>
                <th className="w-[16%] py-2 pr-3 text-right">Subtotal</th>
                <th className="w-[6%] py-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody id="container-baris-keluar" className="divide-y divide-slate-800/70">
              {rows.map((row) => {
                const item = skuMap.get(row.skuId);
                const over = item ? row.qty > item.stok : false;
                return (
                  <tr key={row.rowId}>
                    <td className="py-2 pr-3">
                      <select
                        value={row.skuId}
                        onChange={(e) => onChangeRow(row.rowId, { skuId: e.target.value })}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="">-- Pilih SKU Sparepart --</option>
                        {skus.map((s) => (
                          <option key={s.id} value={s.id} disabled={s.stok <= 0}>
                            [{s.sku}] {s.brand} {s.tipe} — Stok: {s.stok}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="font-mono-num py-2 pr-3 text-right text-slate-300">
                      {item ? formatRp(item.jual) : '-'}
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min={1}
                        max={item?.stok || 10000}
                        value={row.qty}
                        onChange={(e) => onChangeRow(row.rowId, { qty: Math.max(1, Number(e.target.value) || 1) })}
                        className={`font-mono-num w-full rounded-lg border bg-slate-950 px-3 py-2 text-right text-sm text-slate-100 focus:outline-none ${
                          over ? 'border-rose-500' : 'border-slate-700 focus:border-emerald-500'
                        }`}
                      />
                    </td>
                    <td className="font-mono-num py-2 pr-3 text-right font-medium text-slate-100">
                      {item ? formatRp(item.jual * row.qty) : '-'}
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
              <p className="text-xs text-slate-400">Estimasi Omzet</p>
              <p className="font-mono-num text-base font-bold text-emerald-400">{formatRp(draftOmzet)}</p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void onSaveMassal()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Menyimpan...' : 'Simpan Barang Keluar'}
            </button>
          </div>
        </div>
      </div>

      {/* History Table */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-50">Riwayat Barang Keluar</h3>
            <p className="font-mono-num text-xs text-slate-400">{formatNum(filteredLog.length)} transaksi tercatat</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:flex-none">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                id="cari-log-keluar"
                type="text"
                value={cari}
                onChange={(e) => setCari(e.target.value)}
                placeholder="Cari SKU, barang, customer..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <input
              id="log-keluar-dari"
              type="date"
              value={dari}
              onChange={(e) => setDari(e.target.value)}
              className="font-mono-num rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
            />
            <input
              id="log-keluar-sampai"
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
                <th className="py-2.5 pr-3">Customer / Keterangan</th>
                <th className="py-2.5 pr-3">SKU</th>
                <th className="py-2.5 pr-3">Barang</th>
                <th className="py-2.5 pr-3 text-right">Qty</th>
                <th className="py-2.5 pr-3 text-right">Omzet</th>
                {isOwner && <th className="owner-only py-2.5 pr-3 text-right">Laba</th>}
                {isOwner && <th className="owner-only py-2.5 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody id="table-log-keluar" className="divide-y divide-slate-800/70">
              {filteredLog.length === 0 ? (
                <tr>
                  <td colSpan={isOwner ? 8 : 6} className="py-10 text-center text-sm text-slate-500">
                    Belum ada riwayat barang keluar untuk filter ini.
                  </td>
                </tr>
              ) : (
                filteredLog.slice(0, 150).map((e) => (
                  <tr key={e.id} className="hover:bg-slate-800/40">
                    <td className="font-mono-num py-2.5 pr-3 text-xs text-slate-300 whitespace-nowrap">
                      {formatWaktuId(e.waktu)}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="text-slate-200">{e.keterangan}</span>
                      {e.notaKode && (
                        <span className="font-mono-num block text-xs text-emerald-400">{e.notaKode}</span>
                      )}
                    </td>
                    <td className="font-mono-num py-2.5 pr-3 text-xs text-slate-400">{e.sku}</td>
                    <td className="py-2.5 pr-3 text-slate-100">{e.namaBarang}</td>
                    <td className="font-mono-num py-2.5 pr-3 text-right font-semibold text-amber-400">
                      -{formatNum(e.qty)}
                    </td>
                    <td className="font-mono-num py-2.5 pr-3 text-right font-medium text-slate-100">
                      {formatRp(e.subtotalJual)}
                    </td>
                    {isOwner && (
                      <td className="owner-only font-mono-num py-2.5 pr-3 text-right text-emerald-400">
                        {formatRp(e.subtotalJual - e.subtotalModal)}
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
