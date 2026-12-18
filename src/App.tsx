import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { Clock, LogOut, MailCheck, RefreshCw, Smartphone } from 'lucide-react';
import {
  auth,
  FIREBASE_CONSOLE_UPGRADE_URL,
  googleProvider,
  isQuotaExceededError,
  testFirestoreConnection,
} from './firebase';
import {
  AdminTab,
  BOOTSTRAP_OWNER_EMAIL,
  CloudBackup,
  DEFAULT_GARANSI_CATATAN,
  ExpenseEntry,
  MassKeluarRow,
  MassMasukRow,
  MassPelangganRow,
  PaymentMethod,
  PaymentStatus,
  PrintTarget,
  ServiceOrder,
  ServiceStatus,
  SkuItem,
  StockInEntry,
  StockOutEntry,
  SyncState,
  ToastItem,
  UiModalState,
  UserProfile,
  UserRole,
  WaQueueItem,
} from './types';
import {
  buildPublicCekUrl,
  buildPublicNotaUrl,
  copyTextToClipboard,
  extractDatePart,
  makeSafeId,
  nowDateTimeLocalStr,
  todayDateStr,
  triggerFileDownload,
} from './lib/format';
import {
  downloadMasukTemplateXlsx,
  downloadSkuTemplateXlsx,
  parseMasukExcelFile,
  parseSkuExcelFile,
} from './lib/excel';
import { buildWaNotaMessage, exportContactsAsVcf, extractUniqueWaContacts } from './lib/whatsapp';
import { useOnlineStatus, usePWAInstall } from './lib/pwa';
import {
  addExpenseEntry,
  clearAllShopData,
  createCloudBackup,
  deleteCloudBackup,
  deleteExpenseEntry,
  deleteServiceOrder,
  deleteSkuItem,
  deleteStockInEntry,
  deleteStockOutEntry,
  ensureUserProfile,
  fetchAllAppData,
  importSkusBatch,
  restoreSnapshotData,
  saveMassServiceOrders,
  saveMassStockIn,
  saveMassStockOut,
  saveSkuItem,
  updateServiceOrderFields,
  updateUserRole,
} from './services/firestoreService';
import { GlobalUI } from './components/GlobalUI';
import { LoginView } from './components/LoginView';
import { CekGaransiView, PublicNotaView } from './components/PublicViews';
import { AdminHeader } from './components/AdminHeader';
import { TabRingkasan } from './components/TabRingkasan';
import { TabStok } from './components/TabStok';
import { TabMasuk } from './components/TabMasuk';
import { TabKeluar } from './components/TabKeluar';
import { TabPelanggan } from './components/TabPelanggan';
import { LaporanFilters, TabLaporan } from './components/TabLaporan';
import { Modals } from './components/Modals';
import { PrintAreas } from './components/PrintAreas';

type RouteState =
  | { mode: 'admin' }
  | { mode: 'cek' }
  | { mode: 'nota'; kode: string };

function readRouteFromUrl(): RouteState {
  const params = new URLSearchParams(window.location.search);
  const nota = params.get('nota');
  if (nota && nota.trim()) {
    return { mode: 'nota', kode: nota.trim().toUpperCase() };
  }
  if (params.has('cek')) {
    return { mode: 'cek' };
  }
  return { mode: 'admin' };
}

function emptyMasukRow(): MassMasukRow {
  return { rowId: makeSafeId('RM'), skuId: '', modal: 0, qty: 1 };
}

function emptyKeluarRow(): MassKeluarRow {
  return { rowId: makeSafeId('RK'), skuId: '', qty: 1 };
}

function emptyPelangganRow(): MassPelangganRow {
  return {
    rowId: makeSafeId('RP'),
    nama: '',
    wa: '',
    tipeHp: '',
    kerusakan: '',
    skuId: '',
    partJasa: '',
    qty: 1,
    biaya: 0,
    status: 'Antrean',
    statusBayar: 'Belum Lunas',
    metodeBayar: 'Tunai',
    garansiHari: 7,
  };
}

const DEFAULT_LAPORAN_FILTERS: LaporanFilters = {
  tglDari: '',
  tglSampai: '',
  bulan: '',
  tahun: String(new Date().getFullYear()),
  search: '',
  jenis: '',
  brand: '',
  status: '',
};

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => readRouteFromUrl());
  const isOnline = useOnlineStatus();
  const pwa = usePWAInstall();

  // Auth state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [loginMsg, setLoginMsg] = useState<{ type: 'error' | 'success' | 'info'; text: string } | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [cekShowWa, setCekShowWa] = useState(false);

  // Domain data state
  const [skus, setSkus] = useState<SkuItem[]>([]);
  const [stockIn, setStockIn] = useState<StockInEntry[]>([]);
  const [stockOut, setStockOut] = useState<StockOutEntry[]>([]);
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [expenses, setExpenses] = useState<ExpenseEntry[]>([]);
  const [backups, setBackups] = useState<CloudBackup[]>([]);
  const [teamUsers, setTeamUsers] = useState<UserProfile[]>([]);

  const [dataLoading, setDataLoading] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [lastUpdatedText, setLastUpdatedText] = useState('Memuat ringkasan...');

  // Navigation & preferences
  const [activeTab, setActiveTab] = useState<AdminTab>('ringkasan');
  const [hideDashSensitive, setHideDashSensitive] = useState(false);
  const [hideLapSensitive, setHideLapSensitive] = useState(false);
  const [stokStatusFilter, setStokStatusFilter] = useState('');

  // Global UI state
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [uiModal, setUiModal] = useState<UiModalState>({
    open: false,
    tone: 'info',
    title: '',
    message: '',
    buttons: [],
  });
  const [waQueue, setWaQueue] = useState<WaQueueItem[]>(() => {
    try {
      const raw = localStorage.getItem('ikids_wa_queue');
      return raw ? (JSON.parse(raw) as WaQueueItem[]) : [];
    } catch {
      return [];
    }
  });

  // Bulk form drafts
  const [masukWaktu, setMasukWaktu] = useState(nowDateTimeLocalStr());
  const [masukPemasok, setMasukPemasok] = useState('');
  const [masukRows, setMasukRows] = useState<MassMasukRow[]>([emptyMasukRow()]);
  const [savingMasuk, setSavingMasuk] = useState(false);

  const [keluarWaktu, setKeluarWaktu] = useState(nowDateTimeLocalStr());
  const [keluarKet, setKeluarKet] = useState('');
  const [keluarRows, setKeluarRows] = useState<MassKeluarRow[]>([emptyKeluarRow()]);
  const [savingKeluar, setSavingKeluar] = useState(false);

  const [pelTgl, setPelTgl] = useState(todayDateStr());
  const [pelGaransiCatatan, setPelGaransiCatatan] = useState(DEFAULT_GARANSI_CATATAN);
  const [pelRows, setPelRows] = useState<MassPelangganRow[]>([emptyPelangganRow()]);
  const [pelAutoStok, setPelAutoStok] = useState(true);
  const [pelAutoWa, setPelAutoWa] = useState(true);
  const [pelAutoWaStatus, setPelAutoWaStatus] = useState(true);
  const [savingPel, setSavingPel] = useState(false);

  // Report filters
  const [lapFilters, setLapFilters] = useState<LaporanFilters>(DEFAULT_LAPORAN_FILTERS);

  // Domain modals
  const [diagramSku, setDiagramSku] = useState<SkuItem | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [buktiOrder, setBuktiOrder] = useState<ServiceOrder | null>(null);
  const [notaOrder, setNotaOrder] = useState<ServiceOrder | null>(null);
  const [riwayatTarget, setRiwayatTarget] = useState<{ nama: string; wa: string } | null>(null);
  const [masterModalOpen, setMasterModalOpen] = useState(false);
  const [editingSku, setEditingSku] = useState<SkuItem | null>(null);
  const [savingMaster, setSavingMaster] = useState(false);

  // Print target
  const [printTarget, setPrintTarget] = useState<PrintTarget>('none');
  const [printNotaOrder, setPrintNotaOrder] = useState<ServiceOrder | null>(null);

  const toast = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = makeSafeId('TST');
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const closeUiModal = useCallback(() => {
    setUiModal((prev) => ({ ...prev, open: false }));
  }, []);

  const showConfirm = useCallback(
    (opts: {
      title: string;
      message: string;
      confirmLabel: string;
      tone?: UiModalState['tone'];
      danger?: boolean;
      onConfirm: () => void | Promise<void>;
    }) => {
      setUiModal({
        open: true,
        tone: opts.tone ?? (opts.danger ? 'danger' : 'warning'),
        title: opts.title,
        message: opts.message,
        buttons: [
          { label: 'Batal', variant: 'ghost', onClick: closeUiModal },
          {
            label: opts.confirmLabel,
            variant: opts.danger ? 'danger' : 'primary',
            onClick: async () => {
              closeUiModal();
              await opts.onConfirm();
            },
          },
        ],
      });
    },
    [closeUiModal]
  );

  const reportError = useCallback(
    (err: unknown, fallback: string) => {
      if (isQuotaExceededError(err)) {
        setUiModal({
          open: true,
          tone: 'warning',
          title: 'Kuota Harian Firestore Tercapai',
          message: `Kuota gratis harian Firestore telah habis dan akan direset besok tengah malam waktu Pasifik. Anda dapat membuka Firebase Console untuk mengelola paket:\n${FIREBASE_CONSOLE_UPGRADE_URL}`,
          buttons: [{ label: 'Tutup', variant: 'primary', onClick: closeUiModal }],
        });
        return;
      }
      const msg = err instanceof Error ? err.message : fallback;
      const friendly = msg.startsWith('{') ? fallback : msg;
      toast(friendly, 'error');
    },
    [closeUiModal, toast]
  );

  // Persist WA queue locally
  useEffect(() => {
    try {
      localStorage.setItem('ikids_wa_queue', JSON.stringify(waQueue.slice(0, 40)));
    } catch {
      // Ignore storage quota errors
    }
  }, [waQueue]);

  // URL navigation sync
  const navigate = useCallback((next: RouteState) => {
    const base = window.location.pathname;
    const url =
      next.mode === 'nota'
        ? `${base}?nota=${encodeURIComponent(next.kode)}`
        : next.mode === 'cek'
        ? `${base}?cek`
        : base;
    window.history.pushState({}, '', url);
    setRoute(next);
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(readRouteFromUrl());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Reset print mode after browser print dialog closes
  useEffect(() => {
    const onAfterPrint = () => setPrintTarget('none');
    window.addEventListener('afterprint', onAfterPrint);
    return () => window.removeEventListener('afterprint', onAfterPrint);
  }, []);

  // Startup Firestore connectivity check
  useEffect(() => {
    void testFirestoreConnection().then((ok) => {
      if (!ok) setSyncState('offline');
    });
  }, []);

  useEffect(() => {
    if (!isOnline) setSyncState('offline');
  }, [isOnline]);

  // Derived role
  const isBootOwner =
    Boolean(user?.emailVerified) &&
    (user?.email || '').toLowerCase() === BOOTSTRAP_OWNER_EMAIL.toLowerCase();
  const effectiveRole: UserRole = isBootOwner ? 'owner' : profile?.role ?? 'pending';
  const isOwner = effectiveRole === 'owner';

  const pullFromFirebase = useCallback(
    async (silent = false, overrideRole?: UserRole) => {
      const targetRole = overrideRole ?? effectiveRole;
      if (!auth.currentUser || targetRole === 'pending') return;
      setSyncState('syncing');
      if (!silent) setDataLoading(true);
      try {
        const res = await fetchAllAppData(targetRole);
        setSkus(res.skus);
        setStockIn(res.stockIn);
        setStockOut(res.stockOut);
        setOrders(res.serviceOrders);
        setExpenses(res.expenses);
        setBackups(res.backups);
        setTeamUsers(res.users);
        setSyncState('synced');
        const timeStr = new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        setLastUpdatedText(`Diperbarui pukul ${timeStr} · ${res.skus.length} SKU · ${res.serviceOrders.length} Nota`);
        if (!silent) toast('Data cloud berhasil dimuat ulang.', 'success');
      } catch (err) {
        setSyncState('error');
        reportError(err, 'Gagal memuat data dari Firestore. Periksa izin akun atau koneksi.');
      } finally {
        setDataLoading(false);
      }
    },
    [effectiveRole, reportError, toast]
  );

  // Auth listener & profile hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (!u) {
        setProfile(null);
        setSkus([]);
        setStockIn([]);
        setStockOut([]);
        setOrders([]);
        setExpenses([]);
        setBackups([]);
        setTeamUsers([]);
        setAuthReady(true);
        return;
      }

      try {
        const p = await ensureUserProfile(u);
        setProfile(p);
        setAuthReady(true);
        if (u.emailVerified && p.role !== 'pending') {
          await pullFromFirebase(true, p.role);
        }
      } catch (err) {
        setAuthReady(true);
        reportError(err, 'Gagal membaca profil pengguna.');
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auth handlers
  const handleEmailLogin = async (email: string, password: string) => {
    setAuthBusy(true);
    setLoginMsg(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setLoginMsg({
          type: 'info',
          text: 'Login Email/Password belum diaktifkan di Firebase Console (Authentication → Sign-in method → Email/Password). Gunakan tombol "Masuk dengan Google" di atas atau aktifkan provider tersebut terlebih dahulu.',
        });
      } else if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        setLoginMsg({ type: 'error', text: 'Email atau password tidak valid.' });
      } else if (code === 'auth/too-many-requests') {
        setLoginMsg({ type: 'error', text: 'Terlalu banyak percobaan gagal. Coba beberapa menit lagi.' });
      } else {
        setLoginMsg({ type: 'error', text: 'Gagal masuk. Periksa koneksi atau gunakan Masuk dengan Google.' });
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthBusy(true);
    setLoginMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user') {
        setLoginMsg({ type: 'error', text: 'Gagal masuk dengan Google. Pastikan popup tidak diblokir browser.' });
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleForgotPassword = async (email: string) => {
    if (!email) {
      setLoginMsg({ type: 'info', text: 'Masukkan alamat email Anda terlebih dahulu lalu klik Lupa password.' });
      return;
    }
    setAuthBusy(true);
    setLoginMsg(null);
    try {
      await sendPasswordResetEmail(auth, email);
      setLoginMsg({ type: 'success', text: `Tautan reset password telah dikirim ke ${email}.` });
    } catch {
      setLoginMsg({
        type: 'error',
        text: 'Gagal mengirim email reset password. Pastikan email terdaftar dan metode Email/Password aktif.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setActiveTab('ringkasan');
    toast('Anda telah keluar dari panel admin.', 'info');
  };

  const switchTab = useCallback(
    (tab: AdminTab) => {
      if (tab === 'laporan' && !isOwner) {
        toast('Tab Laporan & PDF hanya dapat diakses oleh Owner.', 'warning');
        return;
      }
      setActiveTab(tab);
    },
    [isOwner, toast]
  );

  // WA queue helper
  const enqueueWa = useCallback(
    (order: ServiceOrder, isStatusUpdate = false) => {
      const item: WaQueueItem = {
        id: makeSafeId('WA'),
        kode: order.kode,
        nama: order.nama,
        wa: order.wa,
        tipeHp: order.tipeHp,
        status: order.status,
        message: buildWaNotaMessage(order, isStatusUpdate),
        createdAt: Date.now(),
      };
      setWaQueue((prev) => [item, ...prev.filter((x) => x.kode !== order.kode)]);
      toast(`Nota ${order.kode} masuk ke antrean WhatsApp.`, 'info');
    },
    [toast]
  );

  // PWA install trigger
  const handleInstallPwa = async () => {
    if (pwa.isInstallable) {
      const outcome = await pwa.install();
      if (outcome === 'accepted') toast('iKIDS SERVICE berhasil dipasang.', 'success');
      return;
    }
    if (pwa.isIOS) {
      setUiModal({
        open: true,
        tone: 'info',
        title: 'Pasang di iPhone / iPad',
        message: '1. Ketuk tombol Bagikan (Share) di bilah bawah Safari.\n2. Gulir ke bawah lalu pilih "Tambahkan ke Layar Utama" (Add to Home Screen).',
        buttons: [{ label: 'Mengerti', variant: 'primary', onClick: closeUiModal }],
      });
    }
  };

  // Stock & SKU actions
  const lowStockCount = useMemo(() => skus.filter((s) => s.stok <= s.minStok).length, [skus]);

  const filterStokMenipis = useCallback(() => {
    setActiveTab('dashboard');
    setStokStatusFilter('kritis');
  }, []);

  const salinDaftarRestock = useCallback(async () => {
    const list = skus.filter((s) => s.stok <= s.minStok).sort((a, b) => a.stok - b.stok);
    if (list.length === 0) {
      toast('Semua stok dalam kondisi aman.', 'info');
      return;
    }
    const text = [
      `*DAFTAR RESTOCK iKIDS SERVICE* (${todayDateStr()})`,
      ...list.map((s, i) => `${i + 1}. [${s.sku}] ${s.brand} ${s.tipe} — sisa ${s.stok} (min ${s.minStok})`),
    ].join('\n');
    const ok = await copyTextToClipboard(text);
    toast(ok ? 'Daftar restock berhasil disalin.' : 'Gagal menyalin daftar restock.', ok ? 'success' : 'error');
  }, [skus, toast]);

  const handleSaveMasterSku = async (payload: {
    id?: string;
    jenis: string;
    brand: string;
    tipe: string;
    sku: string;
    modal: number;
    jual: number;
    stok: number;
    minStok: number;
  }) => {
    setSavingMaster(true);
    try {
      await saveSkuItem(payload);
      setMasterModalOpen(false);
      setEditingSku(null);
      toast(payload.id ? 'SKU berhasil diperbarui.' : 'SKU baru berhasil ditambahkan.', 'success');
      await pullFromFirebase(true);
    } catch (err) {
      reportError(err, 'Gagal menyimpan SKU.');
    } finally {
      setSavingMaster(false);
    }
  };

  const handleDeleteSku = (sku: SkuItem) => {
    showConfirm({
      title: 'Hapus SKU Sparepart?',
      message: `Hapus "${sku.brand} ${sku.tipe}" (${sku.sku}) dari katalog master?`,
      confirmLabel: 'Hapus SKU',
      danger: true,
      onConfirm: async () => {
        try {
          await deleteSkuItem(sku.id);
          toast('SKU dihapus.', 'success');
          await pullFromFirebase(true);
        } catch (err) {
          reportError(err, 'Gagal menghapus SKU.');
        }
      },
    });
  };

  const handleImportExcelSku = async (file: File) => {
    try {
      const parsed = await parseSkuExcelFile(file);
      if (parsed.length === 0) {
        toast('Tidak ada baris valid. Pastikan kolom SKU dan Tipe HP terisi.', 'warning');
        return;
      }
      const res = await importSkusBatch(parsed, skus);
      toast(`Import selesai: ${res.created} SKU baru, ${res.updated} diperbarui.`, 'success');
      await pullFromFirebase(true);
    } catch (err) {
      reportError(err, 'Gagal mengimpor file Excel SKU.');
    }
  };

  // Stock In actions
  const handleSaveMasukMassal = async () => {
    const valid = masukRows.filter((r) => r.skuId && r.qty > 0);
    if (valid.length === 0) {
      toast('Pilih minimal 1 SKU sparepart dengan qty lebih dari 0.', 'warning');
      return;
    }
    setSavingMasuk(true);
    try {
      const count = await saveMassStockIn(masukWaktu, masukPemasok || 'Pemasok Umum', valid, skus);
      setMasukRows([emptyMasukRow()]);
      setMasukWaktu(nowDateTimeLocalStr());
      toast(`${count} item barang masuk berhasil disimpan.`, 'success');
      await pullFromFirebase(true);
    } catch (err) {
      reportError(err, 'Gagal menyimpan barang masuk.');
    } finally {
      setSavingMasuk(false);
    }
  };

  const handleImportExcelMasuk = async (file: File) => {
    try {
      const parsed = await parseMasukExcelFile(file);
      const byCode = new Map(skus.map((s) => [s.sku.toUpperCase(), s]));
      const nextRows: MassMasukRow[] = [];
      let missing = 0;
      for (const r of parsed) {
        const hit = byCode.get(r.sku.toUpperCase());
        if (!hit) {
          missing += 1;
          continue;
        }
        nextRows.push({
          rowId: makeSafeId('RM'),
          skuId: hit.id,
          modal: r.modal > 0 ? r.modal : hit.modal,
          qty: r.qty,
        });
      }
      if (nextRows.length === 0) {
        toast('Tidak ada SKU dari file Excel yang cocok dengan master sparepart.', 'warning');
        return;
      }
      setMasukRows(nextRows);
      toast(
        `${nextRows.length} baris dimuat ke form.` + (missing > 0 ? ` ${missing} SKU tidak ditemukan.` : ''),
        missing > 0 ? 'warning' : 'success'
      );
    } catch (err) {
      reportError(err, 'Gagal membaca file Excel barang masuk.');
    }
  };

  const handleDeleteStockIn = (entry: StockInEntry) => {
    showConfirm({
      title: 'Hapus Riwayat Barang Masuk?',
      message: `Hapus ${entry.qty}x ${entry.namaBarang}? Stok master akan dikurangi kembali sebanyak ${entry.qty}.`,
      confirmLabel: 'Hapus',
      danger: true,
      onConfirm: async () => {
        try {
          const hit = skus.find((s) => s.id === entry.skuId);
          await deleteStockInEntry(entry, hit);
          toast('Riwayat barang masuk dihapus & stok disesuaikan.', 'success');
          await pullFromFirebase(true);
        } catch (err) {
          reportError(err, 'Gagal menghapus riwayat barang masuk.');
        }
      },
    });
  };

  // Stock Out actions
  const handleSaveKeluarMassal = async () => {
    const valid = keluarRows.filter((r) => r.skuId && r.qty > 0);
    if (valid.length === 0) {
      toast('Pilih minimal 1 SKU sparepart untuk dikeluarkan.', 'warning');
      return;
    }
    setSavingKeluar(true);
    try {
      const count = await saveMassStockOut(keluarWaktu, keluarKet || 'Penjualan Langsung', valid, skus);
      setKeluarRows([emptyKeluarRow()]);
      setKeluarWaktu(nowDateTimeLocalStr());
      toast(`${count} item barang keluar berhasil dicatat.`, 'success');
      await pullFromFirebase(true);
    } catch (err) {
      reportError(err, 'Gagal menyimpan barang keluar.');
    } finally {
      setSavingKeluar(false);
    }
  };

  const handleDeleteStockOut = (entry: StockOutEntry) => {
    showConfirm({
      title: 'Hapus Riwayat Barang Keluar?',
      message: `Hapus ${entry.qty}x ${entry.namaBarang}? Stok master akan dikembalikan sebanyak ${entry.qty}.`,
      confirmLabel: 'Hapus',
      danger: true,
      onConfirm: async () => {
        try {
          const hit = skus.find((s) => s.id === entry.skuId);
          await deleteStockOutEntry(entry, hit);
          toast('Riwayat barang keluar dihapus & stok dikembalikan.', 'success');
          await pullFromFirebase(true);
        } catch (err) {
          reportError(err, 'Gagal menghapus riwayat barang keluar.');
        }
      },
    });
  };

  // Service order actions
  const handleSavePelanggan = async () => {
    const valid = pelRows.filter((r) => r.nama.trim() && r.tipeHp.trim() && r.kerusakan.trim());
    if (valid.length === 0) {
      toast('Lengkapi minimal 1 baris pelanggan (Nama, Tipe HP, dan Kerusakan wajib diisi).', 'warning');
      return;
    }
    setSavingPel(true);
    try {
      const created = await saveMassServiceOrders(pelTgl, pelGaransiCatatan, valid, pelAutoStok, skus);
      setPelRows([emptyPelangganRow()]);
      toast(`${created.length} nota servis berhasil disimpan.`, 'success');
      if (pelAutoWa) {
        const items: WaQueueItem[] = created.map((o) => ({
          id: makeSafeId('WA'),
          kode: o.kode,
          nama: o.nama,
          wa: o.wa,
          tipeHp: o.tipeHp,
          status: o.status,
          message: buildWaNotaMessage(o, false),
          createdAt: Date.now(),
        }));
        setWaQueue((prev) => [...items, ...prev]);
      }
      await pullFromFirebase(true);
    } catch (err) {
      reportError(err, 'Gagal menyimpan nota servis.');
    } finally {
      setSavingPel(false);
    }
  };

  const handleQuickUpdateOrder = async (
    order: ServiceOrder,
    patch: Partial<{ status: ServiceStatus; statusBayar: PaymentStatus; metodeBayar: PaymentMethod }>
  ) => {
    try {
      await updateServiceOrderFields(order, patch);
      const updated = { ...order, ...patch };
      setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)));
      if (notaOrder?.id === order.id) setNotaOrder(updated);
      toast(`Nota ${order.kode} diperbarui.`, 'success');
      if (patch.status && patch.status !== order.status && pelAutoWaStatus) {
        enqueueWa(updated, true);
      }
    } catch (err) {
      reportError(err, 'Gagal memperbarui status nota.');
    }
  };

  const handleSaveBuktiTransfer = async (order: ServiceOrder, dataUrl: string) => {
    try {
      await updateServiceOrderFields(order, { buktiTransfer: dataUrl });
      const updated = { ...order, buktiTransfer: dataUrl };
      setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)));
      setBuktiOrder(updated);
      toast(dataUrl ? 'Bukti transfer berhasil disimpan.' : 'Bukti transfer dihapus.', 'success');
    } catch (err) {
      reportError(err, 'Gagal menyimpan bukti transfer.');
    }
  };

  const handleSimpanGaransiNota = async (order: ServiceOrder, hari: number, catatan: string) => {
    try {
      await updateServiceOrderFields(order, { garansiHari: hari, garansiCatatan: catatan });
      const updated = { ...order, garansiHari: hari, garansiCatatan: catatan };
      setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)));
      setNotaOrder(updated);
      toast('Pengaturan garansi berhasil disimpan.', 'success');
    } catch (err) {
      reportError(err, 'Gagal menyimpan garansi.');
    }
  };

  const handleDeleteOrder = (order: ServiceOrder) => {
    showConfirm({
      title: 'Hapus Nota Servis?',
      message: `Hapus nota ${order.kode} atas nama ${order.nama}? Halaman cek garansi publik untuk nota ini juga akan dihapus.`,
      confirmLabel: 'Hapus Nota',
      danger: true,
      onConfirm: async () => {
        try {
          await deleteServiceOrder(order);
          toast(`Nota ${order.kode} dihapus.`, 'success');
          await pullFromFirebase(true);
        } catch (err) {
          reportError(err, 'Gagal menghapus nota.');
        }
      },
    });
  };

  // Expense actions
  const handleAddExpense = async (input: {
    tanggal: string;
    kategori: string;
    keterangan: string;
    jumlah: number;
  }) => {
    try {
      await addExpenseEntry(input);
      toast('Pengeluaran dicatat.', 'success');
      await pullFromFirebase(true);
    } catch (err) {
      reportError(err, 'Gagal mencatat pengeluaran.');
    }
  };

  const handleDeleteExpense = (entry: ExpenseEntry) => {
    showConfirm({
      title: 'Hapus Pengeluaran?',
      message: `Hapus pengeluaran "${entry.keterangan}"?`,
      confirmLabel: 'Hapus',
      danger: true,
      onConfirm: async () => {
        try {
          await deleteExpenseEntry(entry.id);
          toast('Pengeluaran dihapus.', 'success');
          await pullFromFirebase(true);
        } catch (err) {
          reportError(err, 'Gagal menghapus pengeluaran.');
        }
      },
    });
  };

  // Backup & Reset actions
  const exportBackupJson = useCallback(() => {
    const payload = {
      app: 'iKIDS SERVICE',
      exportedAt: new Date().toISOString(),
      skus,
      stockIn,
      stockOut,
      serviceOrders: orders,
      expenses,
    };
    triggerFileDownload(
      JSON.stringify(payload, null, 2),
      `Backup_iKIDS_SERVICE_${todayDateStr()}.json`,
      'application/json;charset=utf-8'
    );
    toast('File backup JSON berhasil diunduh.', 'success');
  }, [skus, stockIn, stockOut, orders, expenses, toast]);

  const importBackupJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      showConfirm({
        title: 'Pulihkan Data dari Backup JSON?',
        message: 'Data di dalam file JSON akan digabung/menimpa dokumen dengan ID yang sama di Firestore.',
        confirmLabel: 'Pulihkan Sekarang',
        onConfirm: async () => {
          setBackupBusy(true);
          try {
            const count = await restoreSnapshotData({
              skus: Array.isArray(parsed.skus) ? parsed.skus : [],
              stockIn: Array.isArray(parsed.stockIn) ? parsed.stockIn : [],
              stockOut: Array.isArray(parsed.stockOut) ? parsed.stockOut : [],
              serviceOrders: Array.isArray(parsed.serviceOrders) ? parsed.serviceOrders : [],
              expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
            });
            toast(`Pemulihan selesai (${count} entri diproses).`, 'success');
            await pullFromFirebase(true);
          } catch (err) {
            reportError(err, 'Gagal memulihkan backup JSON.');
          } finally {
            setBackupBusy(false);
          }
        },
      });
    } catch {
      toast('Format file JSON tidak valid.', 'error');
    }
  };

  const handleCreateCloudBackup = async () => {
    setBackupBusy(true);
    try {
      const label = `Snapshot ${new Date().toLocaleString('id-ID')}`;
      await createCloudBackup(label, { skus, stockIn, stockOut, serviceOrders: orders, expenses });
      toast('Cadangan cloud berhasil dibuat.', 'success');
      await pullFromFirebase(true);
    } catch (err) {
      reportError(err, 'Gagal membuat cadangan cloud.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRestoreCloudBackup = (bkp: CloudBackup) => {
    showConfirm({
      title: 'Pulihkan Snapshot Cloud?',
      message: `Pulihkan data dari "${bkp.label}" (${bkp.skuCount} SKU, ${bkp.orderCount} nota)?`,
      confirmLabel: 'Pulihkan',
      onConfirm: async () => {
        setBackupBusy(true);
        try {
          const count = await restoreSnapshotData({
            skus: bkp.skus,
            stockIn: bkp.stockIn,
            stockOut: bkp.stockOut,
            serviceOrders: bkp.serviceOrders,
            expenses: bkp.expenses,
          });
          toast(`Snapshot dipulihkan (${count} entri).`, 'success');
          await pullFromFirebase(true);
        } catch (err) {
          reportError(err, 'Gagal memulihkan snapshot cloud.');
        } finally {
          setBackupBusy(false);
        }
      },
    });
  };

  const handleDeleteCloudBackup = (bkp: CloudBackup) => {
    showConfirm({
      title: 'Hapus Snapshot Cloud?',
      message: `Hapus cadangan "${bkp.label}" secara permanen?`,
      confirmLabel: 'Hapus',
      danger: true,
      onConfirm: async () => {
        try {
          await deleteCloudBackup(bkp.id);
          toast('Snapshot cloud dihapus.', 'success');
          await pullFromFirebase(true);
        } catch (err) {
          reportError(err, 'Gagal menghapus snapshot.');
        }
      },
    });
  };

  const resetSemuaData = useCallback(() => {
    if (!isOwner) return;
    showConfirm({
      title: 'Kosongkan Semua Data Toko?',
      message:
        'Tindakan ini akan menghapus seluruh master SKU, riwayat barang masuk/keluar, nota servis, dan pengeluaran. Unduh backup JSON terlebih dahulu jika diperlukan.',
      confirmLabel: 'Ya, Kosongkan Semua',
      danger: true,
      onConfirm: async () => {
        try {
          setBackupBusy(true);
          const count = await clearAllShopData({
            skus,
            stockIn,
            stockOut,
            serviceOrders: orders,
            expenses,
          });
          toast(`${count} dokumen berhasil dihapus.`, 'success');
          await pullFromFirebase(true);
        } catch (err) {
          reportError(err, 'Gagal mengosongkan data.');
        } finally {
          setBackupBusy(false);
        }
      },
    });
  }, [isOwner, showConfirm, skus, stockIn, stockOut, orders, expenses, toast, pullFromFirebase, reportError]);

  const handleChangeUserRole = async (uid: string, role: UserRole) => {
    try {
      await updateUserRole(uid, role);
      setTeamUsers((prev) => prev.map((u) => (u.id === uid ? { ...u, role } : u)));
      toast(`Peran pengguna diubah menjadi ${role}.`, 'success');
    } catch (err) {
      reportError(err, 'Gagal mengubah peran pengguna.');
    }
  };

  // Filtered arrays for PrintAreas
  const skuMap = useMemo(() => new Map(skus.map((s) => [s.id, s])), [skus]);
  const printFilteredIn = useMemo(() => {
    return stockIn.filter((e) => {
      const d = extractDatePart(e.waktu);
      if (lapFilters.tglDari && d < lapFilters.tglDari) return false;
      if (lapFilters.tglSampai && d > lapFilters.tglSampai) return false;
      if (lapFilters.tahun && !d.startsWith(lapFilters.tahun)) return false;
      if (lapFilters.bulan && d.slice(5, 7) !== lapFilters.bulan) return false;
      const q = lapFilters.search.trim().toLowerCase();
      if (q && !`${e.sku} ${e.namaBarang} ${e.jenis} ${e.brand}`.toLowerCase().includes(q)) return false;
      if (lapFilters.jenis && !e.jenis.toLowerCase().includes(lapFilters.jenis.toLowerCase())) return false;
      if (lapFilters.brand && !e.brand.toLowerCase().includes(lapFilters.brand.toLowerCase())) return false;
      if (lapFilters.status) {
        const s = skuMap.get(e.skuId);
        if (!s) return false;
        if (lapFilters.status === 'aman' && s.stok <= s.minStok) return false;
        if (lapFilters.status === 'kritis' && s.stok > s.minStok) return false;
        if (lapFilters.status === 'kosong' && s.stok > 0) return false;
      }
      return true;
    });
  }, [stockIn, lapFilters, skuMap]);

  const printFilteredOut = useMemo(() => {
    return stockOut.filter((e) => {
      const d = extractDatePart(e.waktu);
      if (lapFilters.tglDari && d < lapFilters.tglDari) return false;
      if (lapFilters.tglSampai && d > lapFilters.tglSampai) return false;
      if (lapFilters.tahun && !d.startsWith(lapFilters.tahun)) return false;
      if (lapFilters.bulan && d.slice(5, 7) !== lapFilters.bulan) return false;
      const q = lapFilters.search.trim().toLowerCase();
      if (q && !`${e.sku} ${e.namaBarang} ${e.jenis} ${e.brand}`.toLowerCase().includes(q)) return false;
      if (lapFilters.jenis && !e.jenis.toLowerCase().includes(lapFilters.jenis.toLowerCase())) return false;
      if (lapFilters.brand && !e.brand.toLowerCase().includes(lapFilters.brand.toLowerCase())) return false;
      if (lapFilters.status) {
        const s = skuMap.get(e.skuId);
        if (!s) return false;
        if (lapFilters.status === 'aman' && s.stok <= s.minStok) return false;
        if (lapFilters.status === 'kritis' && s.stok > s.minStok) return false;
        if (lapFilters.status === 'kosong' && s.stok > 0) return false;
      }
      return true;
    });
  }, [stockOut, lapFilters, skuMap]);

  const printPeriodLabel = useMemo(() => {
    if (lapFilters.tglDari || lapFilters.tglSampai) {
      return `${lapFilters.tglDari || '...'} s.d. ${lapFilters.tglSampai || '...'}`;
    }
    if (lapFilters.bulan && lapFilters.tahun) return `Bulan ${lapFilters.bulan} / ${lapFilters.tahun}`;
    if (lapFilters.tahun) return `Tahun ${lapFilters.tahun}`;
    return 'Semua Periode';
  }, [lapFilters]);

  const triggerPrint = useCallback((kind: 'masuk' | 'keluar' | 'nota', orderForNota?: ServiceOrder) => {
    if (orderForNota) setPrintNotaOrder(orderForNota);
    setPrintTarget(kind);
    window.setTimeout(() => {
      window.print();
    }, 100);
  }, []);

  const salinLinkCekGaransi = useCallback(async () => {
    const ok = await copyTextToClipboard(buildPublicCekUrl());
    toast(ok ? 'Link cek garansi disalin ke clipboard.' : 'Gagal menyalin link.', ok ? 'success' : 'error');
  }, [toast]);

  const salinLinkNota = useCallback(
    async (kode: string) => {
      const ok = await copyTextToClipboard(buildPublicNotaUrl(kode));
      toast(ok ? `Link nota ${kode} disalin.` : 'Gagal menyalin link.', ok ? 'success' : 'error');
    },
    [toast]
  );

  const downloadVcfContacts = useCallback(() => {
    const contacts = extractUniqueWaContacts(orders);
    if (contacts.length === 0) {
      toast('Belum ada nomor WA pelanggan tersimpan.', 'info');
      return;
    }
    exportContactsAsVcf(contacts);
    toast(`${contacts.length} kontak WA diunduh sebagai .vcf.`, 'success');
  }, [orders, toast]);

  // Expose requested legacy-compatible global function references on window
  const apiRef = useRef<Record<string, unknown>>({});
  apiRef.current = {
    togglePasswordVisibility: () => setShowPassword((v) => !v),
    handleForgotPassword: () => {
      const el = document.getElementById('login-email') as HTMLInputElement | null;
      void handleForgotPassword(el?.value?.trim() || '');
    },
    cekToggleWa: () => setCekShowWa((v) => !v),
    switchTab,
    openBackupModal: () => setBackupOpen(true),
    pullFromFirebase: (silent = false) => pullFromFirebase(silent),
    logout: handleLogout,
    renderRingkasan: () => pullFromFirebase(false),
    filterStokMenipis,
    salinDaftarRestock,
    toggleSensitive: (scope: 'dash' | 'lap') => {
      if (scope === 'lap') setHideLapSensitive((v) => !v);
      else setHideDashSensitive((v) => !v);
    },
    resetSemuaData,
    downloadTemplateExcelSku: downloadSkuTemplateXlsx,
    openModalTambahMaster: () => {
      setEditingSku(null);
      setMasterModalOpen(true);
    },
    tambahBarisMasuk: () => setMasukRows((prev) => [...prev, emptyMasukRow()]),
    simpanBarangMasukMassal: handleSaveMasukMassal,
    downloadTemplateExcelMasuk: downloadMasukTemplateXlsx,
    importExcelMasuk: (e: Event) => {
      const f = (e.target as HTMLInputElement | null)?.files?.[0];
      if (f) void handleImportExcelMasuk(f);
    },
    tambahBarisKeluar: () => setKeluarRows((prev) => [...prev, emptyKeluarRow()]),
    simpanBarangKeluarMassal: handleSaveKeluarMassal,
    tambahBarisPelangganMassal: () => setPelRows((prev) => [...prev, emptyPelangganRow()]),
    simpanPelanggan: handleSavePelanggan,
    salinLinkCekGaransi,
    downloadVcfContacts,
    downloadPdf: (kind: 'masuk' | 'keluar') => triggerPrint(kind),
    resetPeriodeLaporan: () =>
      setLapFilters((prev) => ({ ...prev, tglDari: '', tglSampai: '', bulan: '', tahun: '' })),
    resetFilterLaporan: () =>
      setLapFilters((prev) => ({ ...prev, search: '', jenis: '', brand: '', status: '' })),
    exportBackupJson,
    importBackupJson: (e: Event) => {
      const f = (e.target as HTMLInputElement | null)?.files?.[0];
      if (f) void importBackupJson(f);
    },
    salinLinkNota: () => {
      if (notaOrder) void salinLinkNota(notaOrder.kode);
    },
    simpanGaransiNota: () => {
      if (!notaOrder) return;
      const hEl = document.getElementById('nota-garansi-hari') as HTMLInputElement | null;
      const cEl = document.getElementById('nota-garansi-catatan') as HTMLInputElement | null;
      void handleSimpanGaransiNota(notaOrder, Number(hEl?.value || 0), cEl?.value || '');
    },
    cetakNotaPdf: () => {
      if (notaOrder) triggerPrint('nota', notaOrder);
    },
  };

  useEffect(() => {
    const win = window as unknown as Record<string, unknown>;
    const keys = Object.keys(apiRef.current);
    for (const key of keys) {
      win[key] = (...args: unknown[]) => {
        const fn = apiRef.current[key];
        if (typeof fn === 'function') return fn(...args);
        return undefined;
      };
    }
    return () => {
      for (const key of keys) {
        delete win[key];
      }
    };
  }, []);

  // Render Public Views (no login required)
  if (route.mode === 'nota') {
    return (
      <>
        <PublicNotaView
          kode={route.kode}
          onGoCek={() => navigate({ mode: 'cek' })}
          onGoLogin={() => navigate({ mode: 'admin' })}
        />
        <GlobalUI
          toasts={toasts}
          onDismissToast={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
          modal={uiModal}
          onCloseModal={closeUiModal}
          waQueue={[]}
          onRemoveWaItem={() => {}}
          onClearWaQueue={() => {}}
          onCopyWaMessage={() => {}}
          isOnline={isOnline}
        />
      </>
    );
  }

  if (route.mode === 'cek') {
    return (
      <>
        <CekGaransiView
          showWaField={cekShowWa}
          onToggleWa={() => setCekShowWa((v) => !v)}
          onOpenNota={(kode) => navigate({ mode: 'nota', kode })}
          onGoLogin={() => navigate({ mode: 'admin' })}
        />
        <GlobalUI
          toasts={toasts}
          onDismissToast={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
          modal={uiModal}
          onCloseModal={closeUiModal}
          waQueue={[]}
          onRemoveWaItem={() => {}}
          onClearWaQueue={() => {}}
          onCopyWaMessage={() => {}}
          isOnline={isOnline}
        />
      </>
    );
  }

  // Auth loading screen
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <div className="flex items-center gap-3 text-sm">
          <Smartphone className="h-5 w-5 text-emerald-400" />
          <span>Memuat iKIDS SERVICE...</span>
        </div>
      </div>
    );
  }

  // Login screen
  if (!user) {
    return (
      <>
        <LoginView
          onEmailLogin={handleEmailLogin}
          onGoogleLogin={handleGoogleLogin}
          onForgotPassword={handleForgotPassword}
          message={loginMsg}
          busy={authBusy}
          onOpenCekGaransi={() => navigate({ mode: 'cek' })}
          showPassword={showPassword}
          onTogglePassword={() => setShowPassword((v) => !v)}
        />
        <GlobalUI
          toasts={toasts}
          onDismissToast={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
          modal={uiModal}
          onCloseModal={closeUiModal}
          waQueue={[]}
          onRemoveWaItem={() => {}}
          onClearWaQueue={() => {}}
          onCopyWaMessage={() => {}}
          isOnline={isOnline}
        />
      </>
    );
  }

  // Unverified email gate (for email/password accounts before verification)
  if (!user.emailVerified) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-slate-100">
        <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-6 text-center">
          <MailCheck className="mx-auto h-10 w-10 text-amber-400" />
          <h2 className="mt-4 text-lg font-bold text-slate-50">Verifikasi Email Diperlukan</h2>
          <p className="mt-2 text-sm text-slate-400">
            Email <span className="text-slate-200">{user.email}</span> belum terverifikasi. Periksa kotak
            masuk Anda untuk melindungi data toko.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  await sendEmailVerification(user);
                  toast('Email verifikasi berhasil dikirim ulang.', 'success');
                } catch {
                  toast('Gagal mengirim email verifikasi. Coba lagi nanti.', 'error');
                }
              }}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Kirim Ulang Email Verifikasi
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800"
            >
              <RefreshCw className="h-4 w-4" />
              Saya Sudah Verifikasi
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs text-slate-400 hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Pending approval gate for non-owner new signups
  if (effectiveRole === 'pending') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-slate-100">
        <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-6 text-center">
          <Clock className="mx-auto h-10 w-10 text-amber-400" />
          <h2 className="mt-4 text-lg font-bold text-slate-50">Menunggu Persetujuan Owner</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Akun <span className="text-slate-200">{user.email}</span> sudah terdaftar namun belum memiliki
            akses operasional. Hubungi Owner (<span className="text-emerald-400">{BOOTSTRAP_OWNER_EMAIL}</span>)
            untuk mengaktifkan peran <strong>staff</strong>.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
            >
              <RefreshCw className="h-4 w-4" />
              Periksa Status Akses
            </button>
            <button
              type="button"
              onClick={() => navigate({ mode: 'cek' })}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-200 hover:bg-slate-800"
            >
              Buka Cek Garansi Publik
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs text-slate-400 hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Main Admin Application
  return (
    <>
      <div id="admin-app-wrapper" className="no-print min-h-screen bg-slate-950 text-slate-100">
        <AdminHeader
          activeTab={activeTab}
          onSwitchTab={switchTab}
          lowStockCount={lowStockCount}
          syncState={syncState}
          role={effectiveRole}
          email={user.email || ''}
          isOwner={isOwner}
          canInstallPwa={!pwa.isInstalled && (pwa.isInstallable || pwa.isIOS)}
          onInstallPwa={() => void handleInstallPwa()}
          onOpenBackup={() => setBackupOpen(true)}
          onRefreshCloud={() => void pullFromFirebase(false)}
          onLogout={() => void handleLogout()}
        />

        <main className="mx-auto max-w-[1440px] px-4 py-6 pb-20 sm:px-6">
          {activeTab === 'ringkasan' && (
            <TabRingkasan
              skus={skus}
              stockIn={stockIn}
              stockOut={stockOut}
              orders={orders}
              isOwner={isOwner}
              lastUpdatedText={lastUpdatedText}
              onRefresh={() => void pullFromFirebase(false)}
              onJumpKritis={filterStokMenipis}
              onOpenDiagramSku={(s) => setDiagramSku(s)}
            />
          )}

          {activeTab === 'dashboard' && (
            <TabStok
              skus={skus}
              isOwner={isOwner}
              hideSensitive={hideDashSensitive}
              onToggleSensitive={() => setHideDashSensitive((v) => !v)}
              statusFilter={stokStatusFilter}
              onChangeStatusFilter={setStokStatusFilter}
              onFilterStokMenipis={filterStokMenipis}
              onSalinDaftarRestock={() => void salinDaftarRestock()}
              onResetSemuaData={resetSemuaData}
              onOpenBackupModal={() => setBackupOpen(true)}
              onDownloadTemplateSku={downloadSkuTemplateXlsx}
              onImportExcelSku={handleImportExcelSku}
              onOpenTambahMaster={() => {
                setEditingSku(null);
                setMasterModalOpen(true);
              }}
              onOpenEditMaster={(s) => {
                setEditingSku(s);
                setMasterModalOpen(true);
              }}
              onOpenDiagramSku={(s) => setDiagramSku(s)}
              onDeleteSku={handleDeleteSku}
              loading={dataLoading}
            />
          )}

          {activeTab === 'masuk' && (
            <TabMasuk
              skus={skus}
              stockIn={stockIn}
              isOwner={isOwner}
              waktu={masukWaktu}
              onChangeWaktu={setMasukWaktu}
              pemasok={masukPemasok}
              onChangePemasok={setMasukPemasok}
              rows={masukRows}
              onChangeRow={(rowId, patch) =>
                setMasukRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)))
              }
              onAddRow={() => setMasukRows((prev) => [...prev, emptyMasukRow()])}
              onRemoveRow={(rowId) =>
                setMasukRows((prev) => (prev.length > 1 ? prev.filter((r) => r.rowId !== rowId) : prev))
              }
              onSaveMassal={handleSaveMasukMassal}
              onDownloadTemplate={downloadMasukTemplateXlsx}
              onImportExcel={handleImportExcelMasuk}
              onDeleteEntry={handleDeleteStockIn}
              saving={savingMasuk}
            />
          )}

          {activeTab === 'keluar' && (
            <TabKeluar
              skus={skus}
              stockOut={stockOut}
              isOwner={isOwner}
              waktu={keluarWaktu}
              onChangeWaktu={setKeluarWaktu}
              keterangan={keluarKet}
              onChangeKeterangan={setKeluarKet}
              rows={keluarRows}
              onChangeRow={(rowId, patch) =>
                setKeluarRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)))
              }
              onAddRow={() => setKeluarRows((prev) => [...prev, emptyKeluarRow()])}
              onRemoveRow={(rowId) =>
                setKeluarRows((prev) => (prev.length > 1 ? prev.filter((r) => r.rowId !== rowId) : prev))
              }
              onSaveMassal={handleSaveKeluarMassal}
              onDeleteEntry={handleDeleteStockOut}
              saving={savingKeluar}
            />
          )}

          {activeTab === 'pelanggan' && (
            <TabPelanggan
              skus={skus}
              orders={orders}
              isOwner={isOwner}
              tanggal={pelTgl}
              onChangeTanggal={setPelTgl}
              garansiCatatan={pelGaransiCatatan}
              onChangeGaransiCatatan={setPelGaransiCatatan}
              rows={pelRows}
              onChangeRow={(rowId, patch) =>
                setPelRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)))
              }
              onAddRow={() => setPelRows((prev) => [...prev, emptyPelangganRow()])}
              onRemoveRow={(rowId) =>
                setPelRows((prev) => (prev.length > 1 ? prev.filter((r) => r.rowId !== rowId) : prev))
              }
              autoStok={pelAutoStok}
              onChangeAutoStok={setPelAutoStok}
              autoWa={pelAutoWa}
              onChangeAutoWa={setPelAutoWa}
              autoWaStatus={pelAutoWaStatus}
              onChangeAutoWaStatus={setPelAutoWaStatus}
              onSavePelanggan={handleSavePelanggan}
              onQuickUpdateOrder={handleQuickUpdateOrder}
              onOpenNota={(o) => setNotaOrder(o)}
              onOpenRiwayat={(nama, wa) => setRiwayatTarget({ nama, wa })}
              onOpenBukti={(o) => setBuktiOrder(o)}
              onEnqueueWa={enqueueWa}
              onDeleteOrder={handleDeleteOrder}
              onSalinLinkCekGaransi={() => void salinLinkCekGaransi()}
              onDownloadVcf={downloadVcfContacts}
              saving={savingPel}
            />
          )}

          {activeTab === 'laporan' && isOwner && (
            <TabLaporan
              skus={skus}
              stockIn={stockIn}
              stockOut={stockOut}
              orders={orders}
              expenses={expenses}
              filters={lapFilters}
              onChangeFilters={(patch) => setLapFilters((prev) => ({ ...prev, ...patch }))}
              onResetPeriode={() =>
                setLapFilters((prev) => ({ ...prev, tglDari: '', tglSampai: '', bulan: '', tahun: '' }))
              }
              onResetBarang={() =>
                setLapFilters((prev) => ({ ...prev, search: '', jenis: '', brand: '', status: '' }))
              }
              hideSensitive={hideLapSensitive}
              onToggleSensitive={() => setHideLapSensitive((v) => !v)}
              onDownloadPdf={(kind) => triggerPrint(kind)}
              onAddExpense={handleAddExpense}
              onDeleteExpense={handleDeleteExpense}
            />
          )}
        </main>
      </div>

      {/* Domain Modals */}
      <Modals
        skus={skus}
        stockIn={stockIn}
        stockOut={stockOut}
        orders={orders}
        backups={backups}
        users={teamUsers}
        currentUid={user.uid}
        isOwner={isOwner}
        diagramSku={diagramSku}
        onCloseDiagram={() => setDiagramSku(null)}
        backupOpen={backupOpen}
        onCloseBackup={() => setBackupOpen(false)}
        onExportJson={exportBackupJson}
        onImportJson={importBackupJson}
        onCreateCloudBackup={handleCreateCloudBackup}
        onRestoreCloudBackup={handleRestoreCloudBackup}
        onDeleteCloudBackup={handleDeleteCloudBackup}
        onResetSemuaData={resetSemuaData}
        onChangeUserRole={handleChangeUserRole}
        backupBusy={backupBusy}
        buktiOrder={buktiOrder}
        onCloseBukti={() => setBuktiOrder(null)}
        onSaveBuktiTransfer={handleSaveBuktiTransfer}
        notaOrder={notaOrder}
        onCloseNota={() => setNotaOrder(null)}
        onSalinLinkNota={(kode) => void salinLinkNota(kode)}
        onSimpanGaransiNota={handleSimpanGaransiNota}
        onCetakNotaPdf={(o) => triggerPrint('nota', o)}
        onEnqueueWa={(o) => enqueueWa(o, false)}
        riwayatTarget={riwayatTarget}
        onCloseRiwayat={() => setRiwayatTarget(null)}
        onSelectOrderFromRiwayat={(o) => setNotaOrder(o)}
        masterModalOpen={masterModalOpen}
        editingSku={editingSku}
        onCloseMasterModal={() => {
          setMasterModalOpen(false);
          setEditingSku(null);
        }}
        onSaveMasterSku={handleSaveMasterSku}
        savingMaster={savingMaster}
      />

      {/* Print Areas */}
      <PrintAreas
        target={printTarget}
        periodLabel={printPeriodLabel}
        stockIn={printFilteredIn}
        stockOut={printFilteredOut}
        notaOrder={printNotaOrder}
      />

      {/* Global Toast, Dialog Modal, Offline Banner & WA Queue */}
      <GlobalUI
        toasts={toasts}
        onDismissToast={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        modal={uiModal}
        onCloseModal={closeUiModal}
        waQueue={waQueue}
        onRemoveWaItem={(id) => setWaQueue((prev) => prev.filter((w) => w.id !== id))}
        onClearWaQueue={() => setWaQueue([])}
        onCopyWaMessage={async (text) => {
          const ok = await copyTextToClipboard(text);
          toast(ok ? 'Pesan WhatsApp disalin.' : 'Gagal menyalin pesan.', ok ? 'success' : 'error');
        }}
        isOnline={isOnline}
      />
    </>
  );
}
