export type UserRole = 'owner' | 'staff' | 'pending';

export type AdminTab = 'ringkasan' | 'dashboard' | 'masuk' | 'keluar' | 'pelanggan' | 'laporan';

export type ServiceStatus = 'Antrean' | 'Dikerjakan' | 'Menunggu Part' | 'Selesai' | 'Diambil' | 'Batal';
export type PaymentStatus = 'Belum Lunas' | 'DP' | 'Lunas';
export type PaymentMethod = 'Tunai' | 'Transfer';
export type SyncState = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export const SERVICE_STATUSES: ServiceStatus[] = [
  'Antrean',
  'Dikerjakan',
  'Menunggu Part',
  'Selesai',
  'Diambil',
  'Batal',
];

export const PAYMENT_STATUSES: PaymentStatus[] = ['Belum Lunas', 'DP', 'Lunas'];
export const PAYMENT_METHODS: PaymentMethod[] = ['Tunai', 'Transfer'];

export const DEFAULT_JENIS_LIST = [
  'LCD / Touchscreen',
  'Baterai',
  'Konektor Charger / PCB',
  'Flexible / Kabel',
  'Kamera',
  'Speaker / Mic',
  'Backdoor / Casing',
  'IC / Komponen Board',
  'Tempered Glass',
  'Aksesoris',
];

export const DEFAULT_BRAND_LIST = [
  'iPhone / Apple',
  'Samsung',
  'Xiaomi / Redmi / Poco',
  'OPPO',
  'Vivo',
  'Realme',
  'Infinix',
  'Itel / Tecno',
  'Asus',
  'Huawei',
  'Universal',
];

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Listrik & Internet',
  'Sewa Tempat',
  'Gaji & Bonus Teknisi',
  'Peralatan & Solder',
  'Ongkir & Transport',
  'ATK & Kemasan',
  'Konsumsi & Operasional',
  'Lain-lain',
];

export const BOOTSTRAP_OWNER_EMAIL = 'ikidsservicecisoka@gmail.com';
export const DEFAULT_GARANSI_CATATAN =
  'Garansi berlaku untuk kerusakan yang sama. Segel utuh, tidak pecah, tidak terkena cairan, dan bukan kesalahan pemakaian.';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface UserProfile {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SkuItem {
  id: string;
  jenis: string;
  brand: string;
  tipe: string;
  sku: string;
  modal: number;
  jual: number;
  stok: number;
  minStok: number;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StockInEntry {
  id: string;
  waktu: string; // YYYY-MM-DDTHH:mm
  pemasok: string;
  skuId: string;
  sku: string;
  namaBarang: string;
  jenis: string;
  brand: string;
  modal: number;
  qty: number;
  subtotal: number;
  createdBy: string;
  createdAt?: unknown;
}

export interface StockOutEntry {
  id: string;
  waktu: string; // YYYY-MM-DDTHH:mm
  keterangan: string;
  skuId: string;
  sku: string;
  namaBarang: string;
  jenis: string;
  brand: string;
  modal: number;
  jual: number;
  qty: number;
  subtotalModal: number;
  subtotalJual: number;
  notaKode: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface ServiceOrder {
  id: string;
  kode: string;
  tanggal: string; // YYYY-MM-DD
  nama: string;
  wa: string;
  waLast4: string;
  tipeHp: string;
  kerusakan: string;
  skuId: string;
  partJasa: string;
  qty: number;
  biaya: number;
  status: ServiceStatus;
  statusBayar: PaymentStatus;
  metodeBayar: PaymentMethod;
  buktiTransfer: string;
  garansiHari: number;
  garansiCatatan: string;
  autoStok: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicNota {
  kode: string;
  tanggal: string;
  namaMasked: string;
  waLast4: string;
  tipeHp: string;
  kerusakan: string;
  partJasa: string;
  qty: number;
  biaya: number;
  status: ServiceStatus;
  statusBayar: PaymentStatus;
  metodeBayar: PaymentMethod;
  garansiHari: number;
  garansiCatatan: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface ExpenseEntry {
  id: string;
  tanggal: string; // YYYY-MM-DD
  kategori: string;
  keterangan: string;
  jumlah: number;
  createdBy: string;
  createdAt?: unknown;
}

export interface CloudBackup {
  id: string;
  label: string;
  createdBy: string;
  createdByEmail: string;
  skuCount: number;
  inCount: number;
  outCount: number;
  orderCount: number;
  expenseCount: number;
  skus: Record<string, unknown>[];
  stockIn: Record<string, unknown>[];
  stockOut: Record<string, unknown>[];
  serviceOrders: Record<string, unknown>[];
  expenses: Record<string, unknown>[];
  createdAt?: unknown;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

export interface UiModalButton {
  label: string;
  variant?: 'primary' | 'danger' | 'ghost';
  onClick: () => void | Promise<void>;
}

export interface UiModalState {
  open: boolean;
  tone: 'info' | 'warning' | 'danger' | 'success';
  title: string;
  message: string;
  buttons: UiModalButton[];
}

export interface WaQueueItem {
  id: string;
  kode: string;
  nama: string;
  wa: string;
  tipeHp: string;
  status: ServiceStatus;
  message: string;
  createdAt: number;
}

export interface MassMasukRow {
  rowId: string;
  skuId: string;
  modal: number;
  qty: number;
}

export interface MassKeluarRow {
  rowId: string;
  skuId: string;
  qty: number;
}

export interface MassPelangganRow {
  rowId: string;
  nama: string;
  wa: string;
  tipeHp: string;
  kerusakan: string;
  skuId: string;
  partJasa: string;
  qty: number;
  biaya: number;
  status: ServiceStatus;
  statusBayar: PaymentStatus;
  metodeBayar: PaymentMethod;
  garansiHari: number;
}

export type PrintTarget = 'none' | 'masuk' | 'keluar' | 'nota';
