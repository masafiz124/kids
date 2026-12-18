import React, { useMemo } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { ServiceOrder, SkuItem, StockInEntry, StockOutEntry } from '../types';
import { computeWarrantyInfo, extractDatePart, formatNum, formatRp } from '../lib/format';

interface TabRingkasanProps {
  skus: SkuItem[];
  stockIn: StockInEntry[];
  stockOut: StockOutEntry[];
  orders: ServiceOrder[];
  isOwner: boolean;
  lastUpdatedText: string;
  onRefresh: () => void;
  onJumpKritis: () => void;
  onOpenDiagramSku: (sku: SkuItem) => void;
}

export const TabRingkasan: React.FC<TabRingkasanProps> = ({
  skus,
  stockIn,
  stockOut,
  orders,
  isOwner,
  lastUpdatedText,
  onRefresh,
  onJumpKritis,
  onOpenDiagramSku,
}) => {
  const analytics = useMemo(() => {
    const aman = skus.filter((s) => s.stok > s.minStok);
    const kritis = skus.filter((s) => s.stok > 0 && s.stok <= s.minStok);
    const kosong = skus.filter((s) => s.stok === 0);

    const totalUnit = skus.reduce((sum, s) => sum + s.stok, 0);
    const nilaiModal = skus.reduce((sum, s) => sum + s.stok * s.modal, 0);
    const potensiOmzet = skus.reduce((sum, s) => sum + s.stok * s.jual, 0);

    const byJenis = new Map<string, number>();
    const byBrand = new Map<string, number>();
    for (const s of skus) {
      byJenis.set(s.jenis || 'Lainnya', (byJenis.get(s.jenis || 'Lainnya') || 0) + s.stok);
      byBrand.set(s.brand || 'Universal', (byBrand.get(s.brand || 'Universal') || 0) + s.stok);
    }
    const jenisList = Array.from(byJenis.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const brandList = Array.from(byBrand.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8);

    const prioritasRestock = [...kritis, ...kosong]
      .sort((a, b) => (a.stok - a.minStok) - (b.stok - b.minStok) || a.stok - b.stok)
      .slice(0, 8);

    // 14-day stock movement trend
    const days: Array<{ key: string; label: string; masuk: number; keluar: number }> = [];
    const now = new Date();
    const dayMap = new Map<string, { masuk: number; keluar: number }>();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      dayMap.set(key, { masuk: 0, keluar: 0 });
      days.push({ key, label, masuk: 0, keluar: 0 });
    }
    for (const e of stockIn) {
      const slot = dayMap.get(extractDatePart(e.waktu));
      if (slot) slot.masuk += e.qty;
    }
    for (const e of stockOut) {
      const slot = dayMap.get(extractDatePart(e.waktu));
      if (slot) slot.keluar += e.qty;
    }
    for (const d of days) {
      const slot = dayMap.get(d.key)!;
      d.masuk = slot.masuk;
      d.keluar = slot.keluar;
    }
    const maxTrend = Math.max(1, ...days.flatMap((d) => [d.masuk, d.keluar]));

    // Top sellers 30 days
    const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30);
    const cutoffKey = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(cutoff.getDate()).padStart(2, '0')}`;
    const topMap = new Map<string, { sku: string; nama: string; qty: number; omzet: number }>();
    for (const e of stockOut) {
      if (extractDatePart(e.waktu) < cutoffKey) continue;
      const cur = topMap.get(e.sku) ?? { sku: e.sku, nama: e.namaBarang, qty: 0, omzet: 0 };
      cur.qty += e.qty;
      cur.omzet += e.subtotalJual;
      topMap.set(e.sku, cur);
    }
    const top30 = Array.from(topMap.values()).sort((a, b) => b.qty - a.qty).slice(0, 7);

    // Service status distribution
    const statusOrder = ['Antrean', 'Dikerjakan', 'Menunggu Part', 'Selesai', 'Diambil', 'Batal'];
    const servisCounts = statusOrder.map((st) => ({
      status: st,
      count: orders.filter((o) => o.status === st).length,
    }));

    // Payment & Warranty stats
    const lunas = orders.filter((o) => o.statusBayar === 'Lunas').reduce((s, o) => s + o.biaya, 0);
    const dp = orders.filter((o) => o.statusBayar === 'DP').reduce((s, o) => s + o.biaya, 0);
    const belumLunas = orders.filter((o) => o.statusBayar === 'Belum Lunas').reduce((s, o) => s + o.biaya, 0);
    const tunaiCount = orders.filter((o) => o.metodeBayar === 'Tunai').length;
    const transferCount = orders.filter((o) => o.metodeBayar === 'Transfer').length;
    let garansiAktif = 0;
    let garansiHabis = 0;
    for (const o of orders) {
      const w = computeWarrantyInfo(o.tanggal, o.garansiHari);
      if (w.hasWarranty) {
        if (w.expired) garansiHabis += 1;
        else garansiAktif += 1;
      }
    }

    const activeServices = orders.filter(
      (o) => o.status === 'Antrean' || o.status === 'Dikerjakan' || o.status === 'Menunggu Part'
    ).length;

    const omzet30 = stockOut
      .filter((e) => extractDatePart(e.waktu) >= cutoffKey)
      .reduce((s, e) => s + e.subtotalJual, 0);

    return {
      amanCount: aman.length,
      kritisCount: kritis.length,
      kosongCount: kosong.length,
      kosongList: kosong.slice(0, 8),
      totalUnit,
      nilaiModal,
      potensiOmzet,
      jenisList,
      brandList,
      prioritasRestock,
      days,
      maxTrend,
      top30,
      servisCounts,
      lunas,
      dp,
      belumLunas,
      tunaiCount,
      transferCount,
      garansiAktif,
      garansiHabis,
      activeServices,
      omzet30,
    };
  }, [skus, stockIn, stockOut, orders]);

  // SVG Donut math
  const totalSku = Math.max(1, skus.length);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const amanLen = (analytics.amanCount / totalSku) * circumference;
  const kritisLen = (analytics.kritisCount / totalSku) * circumference;
  const kosongLen = (analytics.kosongCount / totalSku) * circumference;

  const maxJenis = Math.max(1, ...analytics.jenisList.map(([, v]) => v));
  const maxBrand = Math.max(1, ...analytics.brandList.map(([, v]) => v));
  const maxTop = Math.max(1, ...analytics.top30.map((t) => t.qty));

  return (
    <section id="tab-ringkasan" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-50">Ringkasan Operasional</h2>
          <p id="ring-sub" className="font-mono-num mt-0.5 text-xs text-slate-400">
            {lastUpdatedText}
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800"
        >
          <RefreshCw className="h-3.5 w-3.5 text-emerald-400" />
          Perbarui Ringkasan
        </button>
      </div>

      {/* Alert strip */}
      <div
        id="ring-alert"
        className={
          analytics.kritisCount + analytics.kosongCount > 0
            ? 'flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-slate-900 px-5 py-3.5 text-sm'
            : 'hidden'
        }
      >
        <div className="flex items-center gap-2.5 text-slate-200">
          <AlertTriangle className="h-4.5 w-4.5 shrink-0 text-amber-400" />
          <span>
            Terdapat{' '}
            <strong className="font-mono-num text-rose-400">{analytics.kosongCount}</strong> SKU kosong dan{' '}
            <strong className="font-mono-num text-amber-400">{analytics.kritisCount}</strong> SKU menipis
            yang memerlukan restock.
          </span>
        </div>
        <button
          type="button"
          onClick={onJumpKritis}
          className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
        >
          Lihat daftar stok kritis →
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div id="ring-kpi" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-400">Total Stok Sparepart</p>
          <p className="font-mono-num mt-2 text-2xl font-bold text-slate-50">
            {formatNum(analytics.totalUnit)} <span className="text-sm font-normal text-slate-400">unit</span>
          </p>
          <p className="font-mono-num mt-1 text-xs text-slate-500">{formatNum(skus.length)} jenis SKU</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-400">
            {isOwner ? 'Nilai Modal Stok' : 'SKU Kondisi Aman'}
          </p>
          <p className="font-mono-num mt-2 text-2xl font-bold text-slate-50">
            {isOwner ? formatRp(analytics.nilaiModal) : formatNum(analytics.amanCount)}
          </p>
          <p className="font-mono-num mt-1 text-xs text-slate-500">
            {isOwner
              ? `Potensi omzet ${formatRp(analytics.potensiOmzet)}`
              : `Dari ${formatNum(skus.length)} total SKU`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-400">Omzet Barang Keluar (30 Hr)</p>
          <p className="font-mono-num mt-2 text-2xl font-bold text-emerald-400">
            {formatRp(analytics.omzet30)}
          </p>
          <p className="font-mono-num mt-1 text-xs text-slate-500">{formatNum(stockOut.length)} total log keluar</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-400">Servis Dalam Proses</p>
          <p className="font-mono-num mt-2 text-2xl font-bold text-sky-400">
            {formatNum(analytics.activeServices)}
          </p>
          <p className="font-mono-num mt-1 text-xs text-slate-500">
            Dari {formatNum(orders.length)} total nota · {formatNum(analytics.garansiAktif)} garansi aktif
          </p>
        </div>
      </div>

      {/* Row 1: Donut + Jenis + Brand */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="text-sm font-semibold text-slate-100">Kondisi Stok</h3>
          <div id="ring-donut" className="mt-5 flex items-center gap-6">
            <svg viewBox="0 0 140 140" className="h-36 w-36 shrink-0 -rotate-90" aria-label="Diagram kondisi stok">
              <circle cx="70" cy="70" r={radius} fill="none" stroke="#1e293b" strokeWidth="16" />
              {skus.length > 0 && (
                <>
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="16"
                    strokeDasharray={`${amanLen} ${circumference}`}
                    strokeDashoffset={0}
                  />
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="16"
                    strokeDasharray={`${kritisLen} ${circumference}`}
                    strokeDashoffset={-amanLen}
                  />
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke="#f43f5e"
                    strokeWidth="16"
                    strokeDasharray={`${kosongLen} ${circumference}`}
                    strokeDashoffset={-(amanLen + kritisLen)}
                  />
                </>
              )}
              <text
                x="70"
                y="67"
                textAnchor="middle"
                transform="rotate(90 70 70)"
                className="fill-slate-100 font-mono text-xl font-bold"
              >
                {skus.length}
              </text>
              <text
                x="70"
                y="84"
                textAnchor="middle"
                transform="rotate(90 70 70)"
                className="fill-slate-400 text-[10px]"
              >
                SKU
              </text>
            </svg>
            <dl className="flex-1 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <dt className="text-emerald-400">Aman</dt>
                <dd className="font-mono-num font-semibold text-slate-100">{formatNum(analytics.amanCount)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-amber-400">Menipis</dt>
                <dd className="font-mono-num font-semibold text-slate-100">{formatNum(analytics.kritisCount)}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-rose-400">Kosong</dt>
                <dd className="font-mono-num font-semibold text-slate-100">{formatNum(analytics.kosongCount)}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="text-sm font-semibold text-slate-100">Stok per Jenis Sparepart</h3>
          <div id="ring-jenis" className="mt-4 space-y-3">
            {analytics.jenisList.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">Belum ada data SKU.</p>
            ) : (
              analytics.jenisList.map(([label, qty]) => (
                <div key={label}>
                  <div className="flex justify-between text-xs">
                    <span className="truncate pr-2 text-slate-300">{label}</span>
                    <span className="font-mono-num text-slate-200">{formatNum(qty)}</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.max(4, Math.round((qty / maxJenis) * 100))}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="text-sm font-semibold text-slate-100">Stok per Merk</h3>
          <div id="ring-brand" className="mt-4 space-y-3">
            {analytics.brandList.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">Belum ada data SKU.</p>
            ) : (
              analytics.brandList.map(([label, qty]) => (
                <div key={label}>
                  <div className="flex justify-between text-xs">
                    <span className="truncate pr-2 text-slate-300">{label}</span>
                    <span className="font-mono-num text-slate-200">{formatNum(qty)}</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-sky-400"
                      style={{ width: `${Math.max(4, Math.round((qty / maxBrand) * 100))}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Row 2: 14-day Trend + Top Sellers 30d */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-100">Pergerakan Stok 14 Hari Terakhir</h3>
            <div className="flex items-center gap-4 text-xs text-slate-400">
              <span className="text-emerald-400">Masuk</span>
              <span className="text-amber-400">Keluar</span>
            </div>
          </div>
          <div id="ring-trend" className="mt-5 overflow-x-auto">
            <div className="flex h-48 min-w-[460px] items-end justify-between gap-2 border-b border-slate-800 pb-2">
              {analytics.days.map((d) => {
                const hIn = Math.round((d.masuk / analytics.maxTrend) * 100);
                const hOut = Math.round((d.keluar / analytics.maxTrend) * 100);
                return (
                  <div key={d.key} className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end">
                    <div className="flex h-36 w-full items-end justify-center gap-0.5">
                      <div
                        title={`${d.label} — Masuk: ${d.masuk}`}
                        className="w-2.5 rounded-t bg-emerald-500/90 transition-all"
                        style={{ height: d.masuk > 0 ? `${Math.max(6, hIn)}%` : '2px', opacity: d.masuk > 0 ? 1 : 0.15 }}
                      />
                      <div
                        title={`${d.label} — Keluar: ${d.keluar}`}
                        className="w-2.5 rounded-t bg-amber-400/90 transition-all"
                        style={{ height: d.keluar > 0 ? `${Math.max(6, hOut)}%` : '2px', opacity: d.keluar > 0 ? 1 : 0.15 }}
                      />
                    </div>
                    <span className="font-mono-num text-[10px] text-slate-500">{d.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5 lg:col-span-5">
          <h3 className="text-sm font-semibold text-slate-100">Paling Laku 30 Hari</h3>
          <div id="ring-top" className="mt-4 space-y-3">
            {analytics.top30.length === 0 ? (
              <p className="py-12 text-center text-xs text-slate-500">
                Belum ada transaksi barang keluar dalam 30 hari terakhir.
              </p>
            ) : (
              analytics.top30.map((t) => (
                <div key={t.sku}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate text-slate-200">{t.nama}</span>
                    <span className="font-mono-num shrink-0 font-semibold text-emerald-400">
                      {formatNum(t.qty)} pcs
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-400"
                      style={{ width: `${Math.max(6, Math.round((t.qty / maxTop) * 100))}%` }}
                    />
                  </div>
                  <p className="font-mono-num mt-0.5 text-[11px] text-slate-500">
                    {t.sku} · {formatRp(t.omzet)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Priority Restock + Out of Stock + Service Status + Payment & Warranty */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="text-sm font-semibold text-slate-100">Prioritas Restock</h3>
          <div id="ring-restock" className="mt-3 divide-y divide-slate-800/70 text-xs">
            {analytics.prioritasRestock.length === 0 ? (
              <p className="py-6 text-slate-500">Tidak ada barang menipis.</p>
            ) : (
              analytics.prioritasRestock.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onOpenDiagramSku(s)}
                  className="flex w-full items-center justify-between gap-2 py-2 text-left hover:text-emerald-300"
                >
                  <span className="truncate text-slate-300">
                    {s.brand} {s.tipe}
                  </span>
                  <span className="font-mono-num shrink-0 font-semibold text-amber-400">
                    {s.stok}/{s.minStok}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="text-sm font-semibold text-slate-100">Barang Kosong</h3>
          <div id="ring-kosong" className="mt-3 divide-y divide-slate-800/70 text-xs">
            {analytics.kosongList.length === 0 ? (
              <p className="py-6 text-slate-500">Tidak ada SKU dengan stok 0.</p>
            ) : (
              analytics.kosongList.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onOpenDiagramSku(s)}
                  className="flex w-full items-center justify-between gap-2 py-2 text-left hover:text-rose-300"
                >
                  <span className="truncate text-slate-300">
                    {s.brand} {s.tipe}
                  </span>
                  <span className="font-mono-num shrink-0 font-semibold text-rose-400">0</span>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="text-sm font-semibold text-slate-100">Status Servis</h3>
          <dl id="ring-servis" className="mt-3 divide-y divide-slate-800/70 text-xs">
            {analytics.servisCounts.map((row) => (
              <div key={row.status} className="flex items-center justify-between py-2">
                <dt className="text-slate-300">{row.status}</dt>
                <dd className="font-mono-num font-semibold text-slate-100">{formatNum(row.count)}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <h3 className="text-sm font-semibold text-slate-100">Pembayaran &amp; Garansi</h3>
          <dl id="ring-bayar" className="mt-3 divide-y divide-slate-800/70 text-xs">
            <div className="flex items-center justify-between py-2">
              <dt className="text-emerald-400">Lunas</dt>
              <dd className="font-mono-num font-semibold text-slate-100">{formatRp(analytics.lunas)}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-sky-400">DP</dt>
              <dd className="font-mono-num font-semibold text-slate-100">{formatRp(analytics.dp)}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-amber-400">Belum Lunas</dt>
              <dd className="font-mono-num font-semibold text-slate-100">{formatRp(analytics.belumLunas)}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-slate-400">Tunai / Transfer</dt>
              <dd className="font-mono-num text-slate-200">
                {analytics.tunaiCount} / {analytics.transferCount}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="text-slate-400">Garansi Aktif / Habis</dt>
              <dd className="font-mono-num text-slate-200">
                {analytics.garansiAktif} / {analytics.garansiHabis}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
};
