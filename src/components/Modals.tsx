import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudUpload,
  Copy,
  Download,
  Printer,
  RotateCcw,
  Save,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CloudBackup,
  DEFAULT_BRAND_LIST,
  DEFAULT_JENIS_LIST,
  ServiceOrder,
  SkuItem,
  StockInEntry,
  StockOutEntry,
  UserProfile,
  UserRole,
} from '../types';
import {
  buildPublicNotaUrl,
  compressImageToDataUrl,
  computeWarrantyInfo,
  formatNum,
  formatRp,
  formatTanggalId,
  formatTimestampId,
  formatWaktuId,
  normalizePhone,
} from '../lib/format';
import { buildWaDirectHref, buildWaNotaMessage } from '../lib/whatsapp';

interface BackdropProps {
  id: string;
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

const ModalShell: React.FC<BackdropProps> = ({
  id,
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-lg',
  children,
}) => (
  <div
    id={id}
    role="dialog"
    aria-modal="true"
    aria-hidden={!open}
    className={`no-print fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs ${
      open ? 'flex' : 'hidden'
    }`}
    onClick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
  >
    <div
      className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-2xl ${maxWidthClass}`}
    >
      <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-5 py-4">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold text-slate-50">{title}</h3>
          {subtitle && <p className="mt-0.5 truncate text-xs text-slate-400">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup dialog"
          className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
        >
          <X className="h-4.5 w-4.5" />
        </button>
      </div>
      <div className="overflow-y-auto p-5">{children}</div>
    </div>
  </div>
);

interface ModalsProps {
  skus: SkuItem[];
  stockIn: StockInEntry[];
  stockOut: StockOutEntry[];
  orders: ServiceOrder[];
  backups: CloudBackup[];
  users: UserProfile[];
  currentUid: string;
  isOwner: boolean;

  // 1. SKU Diagram Modal
  diagramSku: SkuItem | null;
  onCloseDiagram: () => void;

  // 2. Backup & Team Modal
  backupOpen: boolean;
  onCloseBackup: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => Promise<void>;
  onCreateCloudBackup: () => Promise<void>;
  onRestoreCloudBackup: (bkp: CloudBackup) => void;
  onDeleteCloudBackup: (bkp: CloudBackup) => void;
  onResetSemuaData: () => void;
  onChangeUserRole: (uid: string, role: UserRole) => Promise<void>;
  backupBusy: boolean;

  // 3. Bukti Transfer Modal
  buktiOrder: ServiceOrder | null;
  onCloseBukti: () => void;
  onSaveBuktiTransfer: (order: ServiceOrder, dataUrl: string) => Promise<void>;

  // 4. Nota Servis Modal
  notaOrder: ServiceOrder | null;
  onCloseNota: () => void;
  onSalinLinkNota: (kode: string) => void;
  onSimpanGaransiNota: (order: ServiceOrder, hari: number, catatan: string) => Promise<void>;
  onCetakNotaPdf: (order: ServiceOrder) => void;
  onEnqueueWa: (order: ServiceOrder) => void;

  // 5. Riwayat Pelanggan Modal
  riwayatTarget: { nama: string; wa: string } | null;
  onCloseRiwayat: () => void;
  onSelectOrderFromRiwayat: (order: ServiceOrder) => void;

  // 6. Add/Edit Master SKU Modal
  masterModalOpen: boolean;
  editingSku: SkuItem | null;
  onCloseMasterModal: () => void;
  onSaveMasterSku: (payload: {
    id?: string;
    jenis: string;
    brand: string;
    tipe: string;
    sku: string;
    modal: number;
    jual: number;
    stok: number;
    minStok: number;
  }) => Promise<void>;
  savingMaster: boolean;
}

export const Modals: React.FC<ModalsProps> = ({
  skus,
  stockIn,
  stockOut,
  orders,
  backups,
  users,
  currentUid,
  isOwner,
  diagramSku,
  onCloseDiagram,
  backupOpen,
  onCloseBackup,
  onExportJson,
  onImportJson,
  onCreateCloudBackup,
  onRestoreCloudBackup,
  onDeleteCloudBackup,
  onResetSemuaData,
  onChangeUserRole,
  backupBusy,
  buktiOrder,
  onCloseBukti,
  onSaveBuktiTransfer,
  notaOrder,
  onCloseNota,
  onSalinLinkNota,
  onSimpanGaransiNota,
  onCetakNotaPdf,
  onEnqueueWa,
  riwayatTarget,
  onCloseRiwayat,
  onSelectOrderFromRiwayat,
  masterModalOpen,
  editingSku,
  onCloseMasterModal,
  onSaveMasterSku,
  savingMaster,
}) => {
  const backupFileRef = useRef<HTMLInputElement | null>(null);
  const buktiFileRef = useRef<HTMLInputElement | null>(null);
  const [buktiError, setBuktiError] = useState<string | null>(null);
  const [buktiBusy, setBuktiBusy] = useState(false);

  // Nota warranty local fields
  const [garansiHari, setGaransiHari] = useState(0);
  const [garansiCatatan, setGaransiCatatan] = useState('');
  const [savingGaransi, setSavingGaransi] = useState(false);

  useEffect(() => {
    if (notaOrder) {
      setGaransiHari(notaOrder.garansiHari || 0);
      setGaransiCatatan(notaOrder.garansiCatatan || '');
    }
  }, [notaOrder]);

  // Master SKU form local fields
  const [mJenis, setMJenis] = useState('');
  const [mBrand, setMBrand] = useState('');
  const [mTipe, setMTipe] = useState('');
  const [mSku, setMSku] = useState('');
  const [mModal, setMModal] = useState('0');
  const [mJual, setMJual] = useState('0');
  const [mStok, setMStok] = useState('0');
  const [mMin, setMMin] = useState('2');

  useEffect(() => {
    if (masterModalOpen) {
      if (editingSku) {
        setMJenis(editingSku.jenis);
        setMBrand(editingSku.brand);
        setMTipe(editingSku.tipe);
        setMSku(editingSku.sku);
        setMModal(String(editingSku.modal));
        setMJual(String(editingSku.jual));
        setMStok(String(editingSku.stok));
        setMMin(String(editingSku.minStok));
      } else {
        setMJenis('');
        setMBrand('');
        setMTipe('');
        setMSku('');
        setMModal('0');
        setMJual('0');
        setMStok('0');
        setMMin('2');
      }
    }
  }, [masterModalOpen, editingSku]);

  const jenisOptions = useMemo(
    () => Array.from(new Set([...DEFAULT_JENIS_LIST, ...skus.map((s) => s.jenis)])).filter(Boolean),
    [skus]
  );
  const brandOptions = useMemo(
    () => Array.from(new Set([...DEFAULT_BRAND_LIST, ...skus.map((s) => s.brand)])).filter(Boolean),
    [skus]
  );

  // Diagram SKU history
  const skuHistory = useMemo(() => {
    if (!diagramSku) return { totalIn: 0, totalOut: 0, events: [] as Array<{ id: string; waktu: string; type: 'in' | 'out'; qty: number; info: string }> };
    const ins = stockIn
      .filter((e) => e.skuId === diagramSku.id || e.sku === diagramSku.sku)
      .map((e) => ({ id: e.id, waktu: e.waktu, type: 'in' as const, qty: e.qty, info: `Masuk · ${e.pemasok}` }));
    const outs = stockOut
      .filter((e) => e.skuId === diagramSku.id || e.sku === diagramSku.sku)
      .map((e) => ({ id: e.id, waktu: e.waktu, type: 'out' as const, qty: e.qty, info: `Keluar · ${e.keterangan}` }));
    const events = [...ins, ...outs].sort((a, b) => b.waktu.localeCompare(a.waktu)).slice(0, 20);
    return {
      totalIn: ins.reduce((s, e) => s + e.qty, 0),
      totalOut: outs.reduce((s, e) => s + e.qty, 0),
      events,
    };
  }, [diagramSku, stockIn, stockOut]);

  // Customer service history
  const customerOrders = useMemo(() => {
    if (!riwayatTarget) return [];
    const normWa = normalizePhone(riwayatTarget.wa);
    const lowerName = riwayatTarget.nama.trim().toLowerCase();
    return orders.filter((o) => {
      if (normWa && normalizePhone(o.wa) === normWa) return true;
      return o.nama.trim().toLowerCase() === lowerName;
    });
  }, [riwayatTarget, orders]);

  const notaUrl = notaOrder ? buildPublicNotaUrl(notaOrder.kode) : '';
  const notaWaMessage = notaOrder ? buildWaNotaMessage(notaOrder, false) : '';
  const notaWarranty = notaOrder ? computeWarrantyInfo(notaOrder.tanggal, notaOrder.garansiHari) : null;

  return (
    <>
      {/* 1. Modal Diagram Stok SKU */}
      <ModalShell
        id="modal-sku-diagram"
        open={Boolean(diagramSku)}
        onClose={onCloseDiagram}
        title={diagramSku ? `${diagramSku.brand} ${diagramSku.tipe}` : 'Diagram Stok SKU'}
        subtitle={diagramSku ? `${diagramSku.sku} · ${diagramSku.jenis}` : undefined}
        maxWidthClass="max-w-xl"
      >
        <div id="sku-diagram-body" className="space-y-5">
          {diagramSku && (
            <>
              <div className="grid grid-cols-3 gap-3 border-b border-slate-800 pb-4 text-center">
                <div>
                  <p className="text-xs text-slate-400">Stok Saat Ini</p>
                  <p className="font-mono-num mt-1 text-xl font-bold text-slate-50">{formatNum(diagramSku.stok)}</p>
                  <p className="font-mono-num text-[11px] text-slate-500">Min {diagramSku.minStok}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Total Masuk</p>
                  <p className="font-mono-num mt-1 text-xl font-bold text-emerald-400">
                    +{formatNum(skuHistory.totalIn)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-400">Total Keluar</p>
                  <p className="font-mono-num mt-1 text-xl font-bold text-amber-400">
                    -{formatNum(skuHistory.totalOut)}
                  </p>
                </div>
              </div>

              {/* Proportional bar */}
              {(() => {
                const denom = Math.max(1, skuHistory.totalIn + skuHistory.totalOut, diagramSku.stok);
                return (
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <div className="flex justify-between text-slate-300">
                        <span>Akumulasi Masuk</span>
                        <span className="font-mono-num">{formatNum(skuHistory.totalIn)}</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-emerald-500"
                          style={{ width: `${Math.round((skuHistory.totalIn / denom) * 100)}%` }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-slate-300">
                        <span>Akumulasi Keluar</span>
                        <span className="font-mono-num">{formatNum(skuHistory.totalOut)}</span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-amber-400"
                          style={{ width: `${Math.round((skuHistory.totalOut / denom) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div>
                <h4 className="text-xs font-semibold text-slate-300">20 Mutasi Terakhir</h4>
                <div className="mt-2 max-h-60 divide-y divide-slate-800/70 overflow-y-auto text-xs">
                  {skuHistory.events.length === 0 ? (
                    <p className="py-6 text-center text-slate-500">Belum ada mutasi stok untuk SKU ini.</p>
                  ) : (
                    skuHistory.events.map((ev) => (
                      <div key={ev.id} className="flex items-center justify-between gap-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate text-slate-200">{ev.info}</p>
                          <p className="font-mono-num text-[11px] text-slate-500">{formatWaktuId(ev.waktu)}</p>
                        </div>
                        <span
                          className={`font-mono-num shrink-0 font-semibold ${
                            ev.type === 'in' ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {ev.type === 'in' ? `+${ev.qty}` : `-${ev.qty}`}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </ModalShell>

      {/* 2. Modal Cadangan Data & Akses Tim */}
      <ModalShell
        id="modal-backup"
        open={backupOpen}
        onClose={onCloseBackup}
        title="Cadangan Data & Akses Tim"
        subtitle="Ekspor/pulihkan file JSON, kelola snapshot cloud, dan atur peran akun."
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-800"
            >
              <Download className="h-4 w-4 text-emerald-400" />
              Unduh Backup JSON
            </button>

            <input
              ref={backupFileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void onImportJson(file);
                  e.target.value = '';
                }
              }}
            />
            <button
              type="button"
              disabled={backupBusy}
              onClick={() => backupFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-800 disabled:opacity-50"
            >
              <Upload className="h-4 w-4 text-sky-400" />
              Pulihkan dari JSON
            </button>

            <button
              id="btn-backup-now"
              type="button"
              disabled={backupBusy}
              onClick={() => void onCreateCloudBackup()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <CloudUpload className="h-4 w-4" />
              {backupBusy ? 'Memproses...' : 'Buat Cadangan Cloud Sekarang'}
            </button>
          </div>

          <div className="border-t border-slate-800 pt-4">
            <h4 className="text-sm font-semibold text-slate-100">Daftar Cadangan Cloud</h4>
            <div id="backup-cloud-list" className="mt-2 max-h-48 divide-y divide-slate-800/70 overflow-y-auto text-xs">
              {backups.length === 0 ? (
                <p className="py-5 text-slate-500">Belum ada snapshot cloud tersimpan.</p>
              ) : (
                backups.map((b) => (
                  <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-100">{b.label}</p>
                      <p className="font-mono-num text-[11px] text-slate-400">
                        {formatTimestampId(b.createdAt)} · {b.skuCount} SKU · {b.orderCount} Nota · {b.expenseCount} Pengeluaran
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRestoreCloudBackup(b)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1 text-slate-200 hover:bg-slate-800"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Pulihkan
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCloudBackup(b)}
                        aria-label="Hapus snapshot"
                        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {isOwner && (
            <div className="border-t border-slate-800 pt-4">
              <h4 className="text-sm font-semibold text-slate-100">Manajemen Akses Tim</h4>
              <p className="mt-0.5 text-xs text-slate-400">
                Pengguna baru berstatus <span className="text-amber-400">pending</span> hingga Anda menyetujuinya.
              </p>
              <div className="mt-2 max-h-44 divide-y divide-slate-800/70 overflow-y-auto text-xs">
                {users.map((u) => (
                  <div key={u.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-100">{u.displayName || u.email}</p>
                      <p className="truncate text-[11px] text-slate-400">{u.email}</p>
                    </div>
                    <select
                      value={u.role}
                      disabled={u.id === currentUid}
                      onChange={(e) => void onChangeUserRole(u.id, e.target.value as UserRole)}
                      className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-100 disabled:opacity-50"
                    >
                      <option value="owner">owner</option>
                      <option value="staff">staff</option>
                      <option value="pending">pending</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isOwner && (
            <div className="flex items-center justify-between gap-3 border-t border-rose-500/20 pt-4">
              <div>
                <p className="text-xs font-semibold text-rose-300">Zona Berbahaya</p>
                <p className="text-[11px] text-slate-400">Menghapus seluruh SKU, log, nota servis, dan pengeluaran.</p>
              </div>
              <button
                type="button"
                onClick={onResetSemuaData}
                className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 whitespace-nowrap"
              >
                Kosongkan Semua Data
              </button>
            </div>
          )}
        </div>
      </ModalShell>

      {/* 3. Modal Bukti Pembayaran Transfer */}
      <ModalShell
        id="modal-bukti-transfer"
        open={Boolean(buktiOrder)}
        onClose={() => {
          setBuktiError(null);
          onCloseBukti();
        }}
        title="Bukti Pembayaran Transfer"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p id="bukti-modal-info" className="text-xs text-slate-400">
            {buktiOrder
              ? `${buktiOrder.kode} · ${buktiOrder.nama} · ${formatRp(buktiOrder.biaya)} (${buktiOrder.statusBayar})`
              : ''}
          </p>

          <div id="bukti-modal-body" className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-center">
            {buktiOrder?.buktiTransfer ? (
              <img
                src={buktiOrder.buktiTransfer}
                alt={`Bukti transfer ${buktiOrder.kode}`}
                className="mx-auto max-h-80 rounded object-contain"
              />
            ) : (
              <p className="py-10 text-xs text-slate-500">Belum ada bukti transfer yang diunggah.</p>
            )}
          </div>

          {buktiError && <p className="text-xs text-rose-400">{buktiError}</p>}

          {buktiOrder && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                ref={buktiFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setBuktiError(null);
                  setBuktiBusy(true);
                  try {
                    const dataUrl = await compressImageToDataUrl(file);
                    await onSaveBuktiTransfer(buktiOrder, dataUrl);
                  } catch (err) {
                    setBuktiError(err instanceof Error ? err.message : 'Gagal memproses gambar.');
                  } finally {
                    setBuktiBusy(false);
                  }
                }}
              />
              <button
                type="button"
                disabled={buktiBusy}
                onClick={() => buktiFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                {buktiBusy ? 'Mengompres & menyimpan...' : buktiOrder.buktiTransfer ? 'Ganti Foto Bukti' : 'Unggah Foto Bukti'}
              </button>
              {buktiOrder.buktiTransfer && (
                <button
                  type="button"
                  disabled={buktiBusy}
                  onClick={() => void onSaveBuktiTransfer(buktiOrder, '')}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-3 py-2 text-xs text-rose-300 hover:bg-rose-950/40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus Bukti
                </button>
              )}
            </div>
          )}
        </div>
      </ModalShell>

      {/* 4. Modal Nota Servis */}
      <ModalShell
        id="modal-nota"
        open={Boolean(notaOrder)}
        onClose={onCloseNota}
        title="Nota Servis Digital"
        subtitle={notaOrder ? `${notaOrder.kode} · ${formatTanggalId(notaOrder.tanggal)}` : undefined}
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-5">
          <p id="nota-kode-tgl" className="hidden">
            {notaOrder ? `${notaOrder.kode} — ${formatTanggalId(notaOrder.tanggal)}` : ''}
          </p>

          <div id="nota-konten-modal" className="divide-y divide-slate-800 border-y border-slate-800 text-sm">
            {notaOrder && (
              <>
                <div className="flex justify-between gap-4 py-2.5">
                  <span className="text-slate-400">Pelanggan</span>
                  <span className="text-right font-medium text-slate-100">
                    {notaOrder.nama} {notaOrder.wa ? `(${notaOrder.wa})` : ''}
                  </span>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <span className="text-slate-400">Tipe HP</span>
                  <span className="text-right font-medium text-slate-100">{notaOrder.tipeHp}</span>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <span className="text-slate-400">Kerusakan</span>
                  <span className="text-right text-slate-200">{notaOrder.kerusakan}</span>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <span className="text-slate-400">Part / Jasa</span>
                  <span className="text-right text-slate-200">
                    {notaOrder.partJasa} ({notaOrder.qty}x)
                  </span>
                </div>
                <div className="flex justify-between gap-4 py-2.5">
                  <span className="text-slate-400">Status</span>
                  <span className="text-right font-medium text-emerald-400">
                    {notaOrder.status} · {notaOrder.statusBayar} ({notaOrder.metodeBayar})
                  </span>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <span className="font-medium text-slate-200">Total Biaya</span>
                  <span className="font-mono-num text-base font-bold text-slate-50">
                    {formatRp(notaOrder.biaya)}
                  </span>
                </div>
              </>
            )}
          </div>

          {notaOrder && (
            <>
              <div>
                <label htmlFor="nota-link-input" className="block text-xs font-medium text-slate-300">
                  Link Pantau Pelanggan (Publik tanpa login)
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="nota-link-input"
                    type="text"
                    readOnly
                    value={notaUrl}
                    className="font-mono-num min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-300"
                  />
                  <button
                    type="button"
                    onClick={() => onSalinLinkNota(notaOrder.kode)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 whitespace-nowrap"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Salin Link
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 border-t border-slate-800 pt-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">Pengaturan Garansi</span>
                  {notaWarranty?.hasWarranty && (
                    <span className={notaWarranty.expired ? 'text-rose-400' : 'text-emerald-400'}>
                      {notaWarranty.expired
                        ? `Berakhir ${formatTanggalId(notaWarranty.expiryDateStr)}`
                        : `Aktif s.d. ${formatTanggalId(notaWarranty.expiryDateStr)}`}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <div>
                    <label htmlFor="nota-garansi-hari" className="block text-[11px] text-slate-400">
                      Durasi (hari)
                    </label>
                    <input
                      id="nota-garansi-hari"
                      type="number"
                      min={0}
                      max={3650}
                      value={garansiHari}
                      onChange={(e) => setGaransiHari(Math.max(0, Number(e.target.value) || 0))}
                      className="font-mono-num mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="nota-garansi-catatan" className="block text-[11px] text-slate-400">
                      Catatan Ketentuan Garansi
                    </label>
                    <input
                      id="nota-garansi-catatan"
                      type="text"
                      value={garansiCatatan}
                      onChange={(e) => setGaransiCatatan(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={savingGaransi}
                  onClick={async () => {
                    setSavingGaransi(true);
                    try {
                      await onSimpanGaransiNota(notaOrder, garansiHari, garansiCatatan);
                    } finally {
                      setSavingGaransi(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingGaransi ? 'Menyimpan...' : 'Simpan Garansi'}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => onEnqueueWa(notaOrder)}
                  className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  + Antrean WA
                </button>
                <button
                  type="button"
                  onClick={() => onCetakNotaPdf(notaOrder)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Cetak / Simpan PDF
                </button>
                <a
                  id="btn-kirim-wa-modal"
                  href={buildWaDirectHref(notaOrder.wa, notaWaMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  <Send className="h-3.5 w-3.5" />
                  Kirim WA
                </a>
              </div>
            </>
          )}
        </div>
      </ModalShell>

      {/* 5. Modal Riwayat Pelanggan */}
      <ModalShell
        id="modal-riwayat-pel"
        open={Boolean(riwayatTarget)}
        onClose={onCloseRiwayat}
        title={riwayatTarget?.nama || 'Riwayat Pelanggan'}
        subtitle={
          riwayatTarget
            ? `${riwayatTarget.wa || 'Tanpa No. WA'} · ${customerOrders.length} kali servis`
            : undefined
        }
        maxWidthClass="max-w-xl"
      >
        <div className="hidden">
          <span id="riw-nama">{riwayatTarget?.nama}</span>
          <span id="riw-info">{riwayatTarget?.wa}</span>
        </div>
        <div id="riw-body" className="divide-y divide-slate-800 text-sm">
          {customerOrders.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">Belum ada riwayat servis.</p>
          ) : (
            customerOrders.map((o) => (
              <div key={o.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      onCloseRiwayat();
                      onSelectOrderFromRiwayat(o);
                    }}
                    className="font-mono-num text-xs font-semibold text-emerald-400 hover:underline"
                  >
                    {o.kode}
                  </button>
                  <p className="font-medium text-slate-100">{o.tipeHp}</p>
                  <p className="text-xs text-slate-400">
                    {o.kerusakan} · {formatTanggalId(o.tanggal)}
                  </p>
                </div>
                <div className="text-right whitespace-nowrap">
                  <p className="font-mono-num font-semibold text-slate-100">{formatRp(o.biaya)}</p>
                  <p className="text-xs text-slate-400">
                    {o.status} · {o.statusBayar}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </ModalShell>

      {/* 6. Modal Tambah / Edit SKU Master */}
      <ModalShell
        id="modal-master"
        open={masterModalOpen}
        onClose={onCloseMasterModal}
        title={editingSku ? 'Edit SKU Master' : 'Tambah SKU Sparepart Baru'}
        maxWidthClass="max-w-lg"
      >
        <form
          id="form-master"
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!mTipe.trim() || !mSku.trim()) return;
            await onSaveMasterSku({
              id: editingSku?.id,
              jenis: mJenis.trim() || 'Sparepart',
              brand: mBrand.trim() || 'Universal',
              tipe: mTipe.trim(),
              sku: mSku.trim(),
              modal: Math.max(0, Number(mModal) || 0),
              jual: Math.max(0, Number(mJual) || 0),
              stok: Math.max(0, Number(mStok) || 0),
              minStok: Math.max(0, Number(mMin) || 0),
            });
          }}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="master-jenis" className="block text-xs font-medium text-slate-300">
                Jenis Sparepart
              </label>
              <input
                id="master-jenis"
                list="datalist-master-jenis"
                required
                value={mJenis}
                onChange={(e) => setMJenis(e.target.value)}
                placeholder="LCD / Baterai / Konektor"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              />
              <datalist id="datalist-master-jenis">
                {jenisOptions.map((j) => (
                  <option key={j} value={j} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="master-brand" className="block text-xs font-medium text-slate-300">
                Brand / Merk
              </label>
              <input
                id="master-brand"
                list="datalist-master-brand"
                required
                value={mBrand}
                onChange={(e) => setMBrand(e.target.value)}
                placeholder="iPhone / Samsung / Xiaomi"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              />
              <datalist id="datalist-master-brand">
                {brandOptions.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="master-tipe" className="block text-xs font-medium text-slate-300">
                Tipe / Model HP
              </label>
              <input
                id="master-tipe"
                type="text"
                required
                value={mTipe}
                onChange={(e) => setMTipe(e.target.value)}
                placeholder="iPhone 11 Original Incell"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="master-sku" className="block text-xs font-medium text-slate-300">
                Kode SKU
              </label>
              <input
                id="master-sku"
                type="text"
                required
                value={mSku}
                onChange={(e) => setMSku(e.target.value)}
                placeholder="LCD-IP11-INC"
                className="font-mono-num mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="master-modal" className="block text-xs font-medium text-slate-300">
                Harga Modal (Rp)
              </label>
              <input
                id="master-modal"
                type="number"
                min={0}
                required
                value={mModal}
                onChange={(e) => setMModal(e.target.value)}
                className="font-mono-num mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-right text-sm text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="master-jual" className="block text-xs font-medium text-slate-300">
                Harga Jual (Rp)
              </label>
              <input
                id="master-jual"
                type="number"
                min={0}
                required
                value={mJual}
                onChange={(e) => setMJual(e.target.value)}
                className="font-mono-num mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-right text-sm text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="master-stok" className="block text-xs font-medium text-slate-300">
                {editingSku ? 'Stok Saat Ini' : 'Stok Awal'}
              </label>
              <input
                id="master-stok"
                type="number"
                min={0}
                required
                value={mStok}
                onChange={(e) => setMStok(e.target.value)}
                className="font-mono-num mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-right text-sm text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="master-min" className="block text-xs font-medium text-slate-300">
                Stok Minimum
              </label>
              <input
                id="master-min"
                type="number"
                min={0}
                required
                value={mMin}
                onChange={(e) => setMMin(e.target.value)}
                className="font-mono-num mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-right text-sm text-slate-100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onCloseMasterModal}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingMaster}
              className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
            >
              {savingMaster ? 'Menyimpan...' : editingSku ? 'Simpan Perubahan' : 'Simpan SKU'}
            </button>
          </div>
        </form>
      </ModalShell>
    </>
  );
};
