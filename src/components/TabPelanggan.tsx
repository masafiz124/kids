import React, { useMemo, useState } from 'react';
import {
  Contact,
  Copy,
  FileText,
  History,
  ImagePlus,
  MessageSquarePlus,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import {
  MassPelangganRow,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PaymentMethod,
  PaymentStatus,
  SERVICE_STATUSES,
  ServiceOrder,
  ServiceStatus,
  SkuItem,
} from '../types';
import { computeWarrantyInfo, formatNum, formatRp, formatTanggalId } from '../lib/format';
import { buildWaDirectHref, extractUniqueWaContacts } from '../lib/whatsapp';

interface TabPelangganProps {
  skus: SkuItem[];
  orders: ServiceOrder[];
  isOwner: boolean;
  tanggal: string;
  onChangeTanggal: (val: string) => void;
  garansiCatatan: string;
  onChangeGaransiCatatan: (val: string) => void;
  rows: MassPelangganRow[];
  onChangeRow: (rowId: string, patch: Partial<MassPelangganRow>) => void;
  onAddRow: () => void;
  onRemoveRow: (rowId: string) => void;
  autoStok: boolean;
  onChangeAutoStok: (val: boolean) => void;
  autoWa: boolean;
  onChangeAutoWa: (val: boolean) => void;
  autoWaStatus: boolean;
  onChangeAutoWaStatus: (val: boolean) => void;
  onSavePelanggan: () => Promise<void>;
  onQuickUpdateOrder: (
    order: ServiceOrder,
    patch: Partial<{ status: ServiceStatus; statusBayar: PaymentStatus; metodeBayar: PaymentMethod }>
  ) => Promise<void>;
  onOpenNota: (order: ServiceOrder) => void;
  onOpenRiwayat: (nama: string, wa: string) => void;
  onOpenBukti: (order: ServiceOrder) => void;
  onEnqueueWa: (order: ServiceOrder, isStatusUpdate?: boolean) => void;
  onDeleteOrder: (order: ServiceOrder) => void;
  onSalinLinkCekGaransi: () => void;
  onDownloadVcf: () => void;
  saving: boolean;
}

export const TabPelanggan: React.FC<TabPelangganProps> = ({
  skus,
  orders,
  isOwner,
  tanggal,
  onChangeTanggal,
  garansiCatatan,
  onChangeGaransiCatatan,
  rows,
  onChangeRow,
  onAddRow,
  onRemoveRow,
  autoStok,
  onChangeAutoStok,
  autoWa,
  onChangeAutoWa,
  autoWaStatus,
  onChangeAutoWaStatus,
  onSavePelanggan,
  onQuickUpdateOrder,
  onOpenNota,
  onOpenRiwayat,
  onOpenBukti,
  onEnqueueWa,
  onDeleteOrder,
  onSalinLinkCekGaransi,
  onDownloadVcf,
  saving,
}) => {
  const [cari, setCari] = useState('');
  const [filterServis, setFilterServis] = useState('');
  const [filterBayar, setFilterBayar] = useState('');
  const [filterMetode, setFilterMetode] = useState('');

  const skuMap = useMemo(() => new Map(skus.map((s) => [s.id, s])), [skus]);

  const uniqueNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const o of orders) {
      if (o.nama && !map.has(o.nama)) map.set(o.nama, o.wa);
    }
    return map;
  }, [orders]);

  const uniqueHps = useMemo(() => {
    return Array.from(new Set(orders.map((o) => o.tipeHp).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, 'id')
    );
  }, [orders]);

  const savedContacts = useMemo(() => extractUniqueWaContacts(orders), [orders]);

  const totalDraft = useMemo(() => rows.reduce((sum, r) => sum + (Number(r.biaya) || 0), 0), [rows]);

  const filteredOrders = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return orders.filter((o) => {
      if (q) {
        const hay = `${o.kode} ${o.nama} ${o.wa} ${o.tipeHp} ${o.kerusakan} ${o.partJasa}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filterServis && o.status !== filterServis) return false;
      if (filterBayar && o.statusBayar !== filterBayar) return false;
      if (filterMetode && o.metodeBayar !== filterMetode) return false;
      return true;
    });
  }, [orders, cari, filterServis, filterBayar, filterMetode]);

  return (
    <section id="tab-pelanggan" className="space-y-6">
      <datalist id="list-pelanggan-nama">
        {Array.from(uniqueNames.keys()).map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <datalist id="list-pelanggan-hp">
        {uniqueHps.map((hp) => (
          <option key={hp} value={hp} />
        ))}
      </datalist>

      {/* Bulk Service Invoice Form */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">Buat Nota Servis Pelanggan</h2>
            <p className="text-xs text-slate-400">
              Setiap baris otomatis menerbitkan kode nota unik beserta halaman pantau garansi publik.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddRow}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Baris Pelanggan
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 border-y border-slate-800 py-4 md:grid-cols-12">
          <div className="md:col-span-3">
            <label htmlFor="pel-tgl" className="block text-xs font-medium text-slate-300">
              Tanggal Servis
            </label>
            <input
              id="pel-tgl"
              type="date"
              value={tanggal}
              onChange={(e) => onChangeTanggal(e.target.value)}
              className="font-mono-num mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="md:col-span-9">
            <label htmlFor="pel-garansi-catatan" className="block text-xs font-medium text-slate-300">
              Ketentuan Garansi (tercetak pada nota)
            </label>
            <input
              id="pel-garansi-catatan"
              type="text"
              value={garansiCatatan}
              onChange={(e) => onChangeGaransiCatatan(e.target.value)}
              placeholder="Syarat & ketentuan klaim garansi..."
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[1160px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 font-medium text-slate-400">
                <th className="py-2 pr-2">Nama</th>
                <th className="py-2 pr-2">No. WA</th>
                <th className="py-2 pr-2">Tipe HP</th>
                <th className="py-2 pr-2">Kerusakan</th>
                <th className="py-2 pr-2">Part / Jasa (SKU)</th>
                <th className="w-16 py-2 pr-2 text-right">Qty</th>
                <th className="w-28 py-2 pr-2 text-right">Biaya (Rp)</th>
                <th className="w-32 py-2 pr-2">Status</th>
                <th className="w-32 py-2 pr-2">Bayar</th>
                <th className="w-20 py-2 pr-2 text-right">Garansi (hr)</th>
                <th className="w-10 py-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody id="container-pelanggan-massal" className="divide-y divide-slate-800/70">
              {rows.map((r) => (
                <tr key={r.rowId} className="align-top">
                  <td className="py-2 pr-2">
                    <input
                      list="list-pelanggan-nama"
                      value={r.nama}
                      onChange={(e) => {
                        const val = e.target.value;
                        const knownWa = uniqueNames.get(val);
                        onChangeRow(r.rowId, knownWa && !r.wa ? { nama: val, wa: knownWa } : { nama: val });
                      }}
                      placeholder="Nama pelanggan"
                      className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="tel"
                      value={r.wa}
                      onChange={(e) => onChangeRow(r.rowId, { wa: e.target.value })}
                      placeholder="08xxxxxxxxxx"
                      className="font-mono-num w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      list="list-pelanggan-hp"
                      value={r.tipeHp}
                      onChange={(e) => onChangeRow(r.rowId, { tipeHp: e.target.value })}
                      placeholder="iPhone 11"
                      className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="text"
                      value={r.kerusakan}
                      onChange={(e) => onChangeRow(r.rowId, { kerusakan: e.target.value })}
                      placeholder="LCD pecah / bergaris"
                      className="w-full rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500"
                    />
                  </td>
                  <td className="space-y-1 py-2 pr-2">
                    <select
                      value={r.skuId}
                      onChange={(e) => {
                        const id = e.target.value;
                        const s = skuMap.get(id);
                        onChangeRow(r.rowId, {
                          skuId: id,
                          partJasa: s ? `${s.brand} ${s.tipe}` : r.partJasa,
                          biaya: s ? s.jual * (r.qty || 1) : r.biaya,
                        });
                      }}
                      className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
                    >
                      <option value="">Jasa manual / tanpa SKU</option>
                      {skus.map((s) => (
                        <option key={s.id} value={s.id}>
                          [{s.sku}] {s.tipe} ({s.stok})
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={r.partJasa}
                      onChange={(e) => onChangeRow(r.rowId, { partJasa: e.target.value })}
                      placeholder="Keterangan part / jasa"
                      className="w-full rounded-md border border-slate-800 bg-slate-950 px-2 py-1 text-[11px] text-slate-300 placeholder:text-slate-500"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="number"
                      min={1}
                      value={r.qty}
                      onChange={(e) => {
                        const qty = Math.max(1, Number(e.target.value) || 1);
                        const s = r.skuId ? skuMap.get(r.skuId) : undefined;
                        onChangeRow(r.rowId, s ? { qty, biaya: s.jual * qty } : { qty });
                      }}
                      className="font-mono-num w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-right text-xs text-slate-100"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="number"
                      min={0}
                      value={r.biaya}
                      onChange={(e) => onChangeRow(r.rowId, { biaya: Math.max(0, Number(e.target.value) || 0) })}
                      className="font-mono-num w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-right text-xs text-slate-100"
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <select
                      value={r.status}
                      onChange={(e) => onChangeRow(r.rowId, { status: e.target.value as ServiceStatus })}
                      className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
                    >
                      {SERVICE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="space-y-1 py-2 pr-2">
                    <select
                      value={r.statusBayar}
                      onChange={(e) => onChangeRow(r.rowId, { statusBayar: e.target.value as PaymentStatus })}
                      className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
                    >
                      {PAYMENT_STATUSES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <select
                      value={r.metodeBayar}
                      onChange={(e) => onChangeRow(r.rowId, { metodeBayar: e.target.value as PaymentMethod })}
                      className="w-full rounded-md border border-slate-800 bg-slate-950 px-2 py-1 text-[11px] text-slate-300"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-2 pr-2">
                    <input
                      type="number"
                      min={0}
                      max={3650}
                      value={r.garansiHari}
                      onChange={(e) => onChangeRow(r.rowId, { garansiHari: Math.max(0, Number(e.target.value) || 0) })}
                      className="font-mono-num w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1.5 text-right text-xs text-slate-100"
                    />
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => onRemoveRow(r.rowId)}
                      disabled={rows.length <= 1}
                      aria-label="Hapus baris pelanggan"
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-col gap-4 border-t border-slate-800 pt-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                id="pel-auto-stok"
                type="checkbox"
                checked={autoStok}
                onChange={(e) => onChangeAutoStok(e.target.checked)}
                className="h-4 w-4 rounded border-slate-700 bg-slate-950 accent-emerald-500"
              />
              Potong stok part SKU otomatis
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                id="pel-auto-wa"
                type="checkbox"
                checked={autoWa}
                onChange={(e) => onChangeAutoWa(e.target.checked)}
                className="h-4 w-4 rounded border-slate-700 bg-slate-950 accent-emerald-500"
              />
              Masukkan ke antrean WA setelah simpan
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                id="pel-auto-wa-status"
                type="checkbox"
                checked={autoWaStatus}
                onChange={(e) => onChangeAutoWaStatus(e.target.checked)}
                className="h-4 w-4 rounded border-slate-700 bg-slate-950 accent-emerald-500"
              />
              Antrekan WA saat ubah status
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-4">
            <div className="text-right">
              <p className="text-xs text-slate-400">Total Biaya Nota</p>
              <p id="pel-total-display" className="font-mono-num text-lg font-bold text-emerald-400">
                {formatRp(totalDraft)}
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void onSavePelanggan()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Menyimpan...' : 'Simpan Nota'}
            </button>
          </div>
        </div>
      </div>

      {/* Service Orders Table */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-50">Riwayat Pelanggan &amp; Status Servis</h3>
            <p className="font-mono-num text-xs text-slate-400">{formatNum(filteredOrders.length)} nota ditemukan</p>
          </div>
          <button
            type="button"
            onClick={onSalinLinkCekGaransi}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-emerald-400 hover:bg-slate-800 whitespace-nowrap"
          >
            <Copy className="h-3.5 w-3.5" />
            Salin Link Cek Garansi
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 border-y border-slate-800 py-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              id="cari-pelanggan"
              type="text"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari kode nota, nama, WA, HP, kerusakan..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500"
            />
          </div>
          <select
            id="filter-pel-servis"
            value={filterServis}
            onChange={(e) => setFilterServis(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 lg:col-span-3"
          >
            <option value="">Semua Status Servis</option>
            {SERVICE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
          <select
            id="filter-pel-bayar"
            value={filterBayar}
            onChange={(e) => setFilterBayar(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 lg:col-span-2"
          >
            <option value="">Semua Pembayaran</option>
            {PAYMENT_STATUSES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            id="filter-pel-metode"
            value={filterMetode}
            onChange={(e) => setFilterMetode(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 lg:col-span-2"
          >
            <option value="">Semua Metode</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setCari('');
              setFilterServis('');
              setFilterBayar('');
              setFilterMetode('');
            }}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 lg:col-span-1"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                <th className="py-2.5 pr-3">Nota &amp; Tanggal</th>
                <th className="py-2.5 pr-3">Pelanggan</th>
                <th className="py-2.5 pr-3">Perangkat &amp; Kerusakan</th>
                <th className="py-2.5 pr-3 text-right">Biaya</th>
                <th className="py-2.5 pr-3">Status Servis</th>
                <th className="py-2.5 pr-3">Pembayaran</th>
                <th className="py-2.5 pr-3">Garansi</th>
                <th className="py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody id="table-pelanggan" className="divide-y divide-slate-800/70">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                    Belum ada data servis pelanggan yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredOrders.slice(0, 150).map((o) => {
                  const lockedForStaff = !isOwner && (o.status === 'Diambil' || o.status === 'Batal');
                  const warranty = computeWarrantyInfo(o.tanggal, o.garansiHari);
                  return (
                    <tr key={o.id} className="hover:bg-slate-800/40">
                      <td className="py-2.5 pr-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onOpenNota(o)}
                          className="font-mono-num text-xs font-semibold text-emerald-400 hover:underline"
                        >
                          {o.kode}
                        </button>
                        <span className="font-mono-num block text-xs text-slate-500">
                          {formatTanggalId(o.tanggal)}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="font-medium text-slate-100">{o.nama}</span>
                        <span className="font-mono-num block text-xs text-slate-400">{o.wa || '-'}</span>
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className="font-medium text-slate-100">{o.tipeHp}</span>
                        <span className="block text-xs text-slate-400">
                          {o.kerusakan} · {o.partJasa} ({o.qty}x)
                        </span>
                      </td>
                      <td className="font-mono-num py-2.5 pr-3 text-right font-semibold text-slate-100 whitespace-nowrap">
                        {formatRp(o.biaya)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <select
                          value={o.status}
                          disabled={lockedForStaff}
                          onChange={(e) =>
                            void onQuickUpdateOrder(o, { status: e.target.value as ServiceStatus })
                          }
                          className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 disabled:opacity-50"
                        >
                          {SERVICE_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-1.5">
                          <select
                            value={o.statusBayar}
                            disabled={lockedForStaff}
                            onChange={(e) =>
                              void onQuickUpdateOrder(o, { statusBayar: e.target.value as PaymentStatus })
                            }
                            className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 disabled:opacity-50"
                          >
                            {PAYMENT_STATUSES.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                          <select
                            value={o.metodeBayar}
                            disabled={lockedForStaff}
                            onChange={(e) =>
                              void onQuickUpdateOrder(o, { metodeBayar: e.target.value as PaymentMethod })
                            }
                            className="rounded-md border border-slate-800 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-300 disabled:opacity-50"
                          >
                            {PAYMENT_METHODS.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="font-mono-num py-2.5 pr-3 text-xs whitespace-nowrap">
                        {!warranty.hasWarranty ? (
                          <span className="text-slate-500">Non-garansi</span>
                        ) : warranty.expired ? (
                          <span className="text-rose-400">Habis</span>
                        ) : (
                          <span className="text-emerald-400">{warranty.daysLeft} hr</span>
                        )}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenNota(o)}
                            title="Buka nota digital"
                            className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-emerald-400"
                          >
                            <FileText className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenBukti(o)}
                            title={o.buktiTransfer ? 'Lihat bukti transfer' : 'Unggah bukti transfer'}
                            className={`rounded p-1.5 hover:bg-slate-800 ${
                              o.buktiTransfer ? 'text-sky-400' : 'text-slate-500 hover:text-sky-300'
                            }`}
                          >
                            <ImagePlus className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEnqueueWa(o, false)}
                            title="Masukkan ke antrean WhatsApp"
                            className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-emerald-400"
                          >
                            <MessageSquarePlus className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenRiwayat(o.nama, o.wa)}
                            title="Riwayat servis pelanggan ini"
                            className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                          >
                            <History className="h-4 w-4" />
                          </button>
                          {isOwner && (
                            <button
                              type="button"
                              onClick={() => onDeleteOrder(o)}
                              title="Hapus nota"
                              className="owner-only rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Saved WhatsApp Contacts */}
      <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-50">Nomor WA Tersimpan Otomatis</h3>
            <p className="font-mono-num text-xs text-slate-400">
              {formatNum(savedContacts.length)} kontak pelanggan unik dari riwayat nota
            </p>
          </div>
          <button
            type="button"
            disabled={savedContacts.length === 0}
            onClick={onDownloadVcf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
          >
            <Contact className="h-4 w-4 text-emerald-400" />
            Unduh Kontak .vcf
          </button>
        </div>

        <div
          id="saved-wa-list"
          className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 border-t border-slate-800 pt-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {savedContacts.length === 0 ? (
            <p className="text-xs text-slate-500">Nomor WhatsApp pelanggan akan terkumpul otomatis di sini.</p>
          ) : (
            savedContacts.slice(0, 60).map((c) => (
              <div
                key={c.waNormalized}
                className="flex items-center justify-between gap-3 border-b border-slate-800/60 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-100">{c.nama}</p>
                  <p className="font-mono-num text-slate-400">
                    {c.wa} · {c.totalServis}x servis
                  </p>
                </div>
                <a
                  href={buildWaDirectHref(c.wa, `Halo Kak ${c.nama}, ini dari iKIDS SERVICE.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 font-medium text-emerald-400 hover:underline"
                >
                  Chat
                </a>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
};
