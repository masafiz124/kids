import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { auth, db, handleFirestoreError } from '../firebase';
import {
  BOOTSTRAP_OWNER_EMAIL,
  CloudBackup,
  ExpenseEntry,
  MassKeluarRow,
  MassMasukRow,
  MassPelangganRow,
  OperationType,
  PaymentMethod,
  PaymentStatus,
  PublicNota,
  ServiceOrder,
  ServiceStatus,
  SkuItem,
  StockInEntry,
  StockOutEntry,
  UserProfile,
  UserRole,
} from '../types';
import {
  clampNum,
  clampStr,
  generateNotaKode,
  getPhoneLast4,
  makeSafeId,
  maskCustomerName,
} from '../lib/format';
import { ParsedSkuImportRow } from '../lib/excel';

const QUERY_LIMIT = 500;

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sesi login tidak ditemukan.');
  return uid;
}

function sanitizeSkuCode(raw: string): string {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_\-./ ]/g, '')
    .slice(0, 64);
  return cleaned || `SKU-${Date.now().toString().slice(-6)}`;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const isBootOwner =
    Boolean(user.emailVerified) &&
    (user.email || '').toLowerCase() === BOOTSTRAP_OWNER_EMAIL.toLowerCase();

  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as Omit<UserProfile, 'id'>;
      if (isBootOwner && data.role !== 'owner') {
        await updateDoc(ref, {
          role: 'owner',
          updatedAt: serverTimestamp(),
        });
        return { id: snap.id, ...data, role: 'owner' };
      }
      return { id: snap.id, ...data };
    }
    const role: UserRole = isBootOwner ? 'owner' : 'pending';
    const payload = {
      uid: user.uid,
      email: clampStr(user.email || 'user@ikids.local', 160),
      displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Pengguna', 120),
      role,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return { id: user.uid, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAllAppData(role: UserRole): Promise<{
  skus: SkuItem[];
  stockIn: StockInEntry[];
  stockOut: StockOutEntry[];
  serviceOrders: ServiceOrder[];
  expenses: ExpenseEntry[];
  backups: CloudBackup[];
  users: UserProfile[];
}> {
  if (role === 'pending') {
    return {
      skus: [],
      stockIn: [],
      stockOut: [],
      serviceOrders: [],
      expenses: [],
      backups: [],
      users: [],
    };
  }

  const readCol = async <T extends { id: string }>(colName: string, maxRows = QUERY_LIMIT): Promise<T[]> => {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(maxRows)));
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, colName);
    }
  };

  const [skus, stockIn, stockOut, serviceOrders, expenses, backups, users] = await Promise.all([
    readCol<SkuItem>('skus', QUERY_LIMIT),
    readCol<StockInEntry>('stock_in', QUERY_LIMIT),
    readCol<StockOutEntry>('stock_out', QUERY_LIMIT),
    readCol<ServiceOrder>('service_orders', QUERY_LIMIT),
    role === 'owner' ? readCol<ExpenseEntry>('expenses', QUERY_LIMIT) : Promise.resolve([]),
    role === 'owner' ? readCol<CloudBackup>('backups', 30) : Promise.resolve([]),
    role === 'owner' ? readCol<UserProfile>('users', 100) : Promise.resolve([]),
  ]);

  skus.sort((a, b) => `${a.brand} ${a.tipe}`.localeCompare(`${b.brand} ${b.tipe}`, 'id'));
  stockIn.sort((a, b) => (b.waktu || '').localeCompare(a.waktu || ''));
  stockOut.sort((a, b) => (b.waktu || '').localeCompare(a.waktu || ''));
  serviceOrders.sort((a, b) => {
    const cmp = (b.tanggal || '').localeCompare(a.tanggal || '');
    return cmp !== 0 ? cmp : (b.kode || '').localeCompare(a.kode || '');
  });
  expenses.sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));

  return { skus, stockIn, stockOut, serviceOrders, expenses, backups, users };
}

export async function fetchPublicNotaByKode(kode: string): Promise<PublicNota | null> {
  const safeKode = kode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!safeKode || safeKode.length < 4 || safeKode.length > 64) return null;
  const path = `public_notas/${safeKode}`;
  try {
    const snap = await getDoc(doc(db, 'public_notas', safeKode));
    if (!snap.exists()) return null;
    return snap.data() as PublicNota;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateUserRole(userId: string, role: UserRole): Promise<void> {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveSkuItem(
  input: {
    id?: string;
    jenis: string;
    brand: string;
    tipe: string;
    sku: string;
    modal: number;
    jual: number;
    stok: number;
    minStok: number;
  }
): Promise<string> {
  const uid = requireUid();
  const id = input.id ? input.id : makeSafeId('SKU');
  const path = `skus/${id}`;
  const clean = {
    jenis: clampStr(input.jenis || 'Sparepart', 80),
    brand: clampStr(input.brand || 'Universal', 80),
    tipe: clampStr(input.tipe, 140),
    sku: sanitizeSkuCode(input.sku),
    modal: clampNum(input.modal, 0, 1_000_000_000),
    jual: clampNum(input.jual, 0, 1_000_000_000),
    stok: clampNum(input.stok, 0, 1_000_000),
    minStok: clampNum(input.minStok, 0, 1_000_000),
  };

  try {
    if (input.id) {
      await updateDoc(doc(db, 'skus', id), {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'skus', id), {
        ...clean,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteSkuItem(skuId: string): Promise<void> {
  const path = `skus/${skuId}`;
  try {
    await deleteDoc(doc(db, 'skus', skuId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function importSkusBatch(rows: ParsedSkuImportRow[], existingSkus: SkuItem[]): Promise<{ created: number; updated: number }> {
  const uid = requireUid();
  const byCode = new Map(existingSkus.map((s) => [s.sku.toUpperCase(), s]));
  let created = 0;
  let updated = 0;

  const chunks: ParsedSkuImportRow[][] = [];
  for (let i = 0; i < rows.length; i += 200) {
    chunks.push(rows.slice(i, i + 200));
  }

  try {
    for (const chunk of chunks) {
      const batch = writeBatch(db);
      for (const r of chunk) {
        const hit = byCode.get(r.sku.toUpperCase());
        if (hit) {
          batch.update(doc(db, 'skus', hit.id), {
            jenis: r.jenis,
            brand: r.brand,
            tipe: r.tipe,
            sku: r.sku,
            modal: r.modal,
            jual: r.jual,
            stok: r.stok,
            minStok: r.minStok,
            updatedAt: serverTimestamp(),
          });
          updated += 1;
        } else {
          const newId = makeSafeId('SKU');
          batch.set(doc(db, 'skus', newId), {
            jenis: r.jenis,
            brand: r.brand,
            tipe: r.tipe,
            sku: r.sku,
            modal: r.modal,
            jual: r.jual,
            stok: r.stok,
            minStok: r.minStok,
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          created += 1;
        }
      }
      await batch.commit();
    }
    return { created, updated };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'skus');
  }
}

export async function saveMassStockIn(
  waktu: string,
  pemasok: string,
  rows: MassMasukRow[],
  skus: SkuItem[]
): Promise<number> {
  const uid = requireUid();
  const skuMap = new Map(skus.map((s) => [s.id, { ...s }]));
  const stockDeltas = new Map<string, { stok: number; modal: number }>();
  const validRows = rows.filter((r) => r.skuId && r.qty > 0 && skuMap.has(r.skuId));
  if (validRows.length === 0) return 0;

  try {
    const batch = writeBatch(db);
    for (const row of validRows) {
      const item = skuMap.get(row.skuId)!;
      const qty = clampNum(row.qty, 1, 100_000);
      const modal = row.modal >= 0 ? clampNum(row.modal, 0, 1_000_000_000) : item.modal;
      const subtotal = clampNum(modal * qty, 0, 100_000_000_000);
      const entryId = makeSafeId('IN');

      batch.set(doc(db, 'stock_in', entryId), {
        waktu: clampStr(waktu, 32),
        pemasok: clampStr(pemasok || 'Pemasok Umum', 120),
        skuId: item.id,
        sku: item.sku,
        namaBarang: clampStr(`${item.brand} ${item.tipe}`, 200),
        jenis: item.jenis,
        brand: item.brand,
        modal,
        qty,
        subtotal,
        createdBy: uid,
        createdAt: serverTimestamp(),
      });

      const prev = stockDeltas.get(item.id) ?? { stok: item.stok, modal: item.modal };
      stockDeltas.set(item.id, {
        stok: clampNum(prev.stok + qty, 0, 1_000_000),
        modal: modal > 0 ? modal : prev.modal,
      });
    }

    for (const [skuId, next] of stockDeltas.entries()) {
      batch.update(doc(db, 'skus', skuId), {
        stok: next.stok,
        modal: next.modal,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return validRows.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'stock_in');
  }
}

export async function deleteStockInEntry(entry: StockInEntry, currentSku?: SkuItem): Promise<void> {
  const path = `stock_in/${entry.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'stock_in', entry.id));
    if (currentSku) {
      batch.update(doc(db, 'skus', currentSku.id), {
        stok: clampNum(currentSku.stok - entry.qty, 0, 1_000_000),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveMassStockOut(
  waktu: string,
  keterangan: string,
  rows: MassKeluarRow[],
  skus: SkuItem[]
): Promise<number> {
  const uid = requireUid();
  const skuMap = new Map(skus.map((s) => [s.id, { ...s }]));
  const stockDeltas = new Map<string, number>();
  const validRows = rows.filter((r) => r.skuId && r.qty > 0 && skuMap.has(r.skuId));
  if (validRows.length === 0) return 0;

  // Validate sufficient stock across aggregated rows
  for (const row of validRows) {
    const item = skuMap.get(row.skuId)!;
    const prev = stockDeltas.get(item.id) ?? item.stok;
    const qty = clampNum(row.qty, 1, 100_000);
    if (prev < qty) {
      throw new Error(`Stok ${item.sku} (${item.tipe}) tidak mencukupi. Tersisa ${prev}.`);
    }
    stockDeltas.set(item.id, prev - qty);
  }

  try {
    const batch = writeBatch(db);
    for (const row of validRows) {
      const item = skuMap.get(row.skuId)!;
      const qty = clampNum(row.qty, 1, 100_000);
      const entryId = makeSafeId('OUT');
      batch.set(doc(db, 'stock_out', entryId), {
        waktu: clampStr(waktu, 32),
        keterangan: clampStr(keterangan || 'Penjualan Langsung', 180),
        skuId: item.id,
        sku: item.sku,
        namaBarang: clampStr(`${item.brand} ${item.tipe}`, 200),
        jenis: item.jenis,
        brand: item.brand,
        modal: item.modal,
        jual: item.jual,
        qty,
        subtotalModal: clampNum(item.modal * qty, 0, 100_000_000_000),
        subtotalJual: clampNum(item.jual * qty, 0, 100_000_000_000),
        notaKode: '',
        createdBy: uid,
        createdAt: serverTimestamp(),
      });
    }

    for (const [skuId, nextStok] of stockDeltas.entries()) {
      batch.update(doc(db, 'skus', skuId), {
        stok: clampNum(nextStok, 0, 1_000_000),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return validRows.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'stock_out');
  }
}

export async function deleteStockOutEntry(entry: StockOutEntry, currentSku?: SkuItem): Promise<void> {
  const path = `stock_out/${entry.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'stock_out', entry.id));
    if (currentSku) {
      batch.update(doc(db, 'skus', currentSku.id), {
        stok: clampNum(currentSku.stok + entry.qty, 0, 1_000_000),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveMassServiceOrders(
  tanggal: string,
  garansiCatatan: string,
  rows: MassPelangganRow[],
  autoStok: boolean,
  skus: SkuItem[]
): Promise<ServiceOrder[]> {
  const uid = requireUid();
  const skuMap = new Map(skus.map((s) => [s.id, { ...s }]));
  const stockDeltas = new Map<string, number>();
  const validRows = rows.filter((r) => r.nama.trim() && r.tipeHp.trim() && r.kerusakan.trim());
  if (validRows.length === 0) return [];

  if (autoStok) {
    for (const r of validRows) {
      if (r.skuId && r.qty > 0 && skuMap.has(r.skuId)) {
        const item = skuMap.get(r.skuId)!;
        const prev = stockDeltas.get(item.id) ?? item.stok;
        const qty = clampNum(r.qty, 1, 10_000);
        if (prev < qty) {
          throw new Error(`Stok part ${item.sku} tidak cukup untuk servis ${r.nama}. Tersisa ${prev}.`);
        }
        stockDeltas.set(item.id, prev - qty);
      }
    }
  }

  const createdOrders: ServiceOrder[] = [];
  const usedKodes = new Set<string>();
  const cleanCatatan = clampStr(garansiCatatan, 400);
  const nowTime = `${tanggal}T${new Date().toTimeString().slice(0, 5)}`;

  try {
    const batch = writeBatch(db);
    for (const r of validRows) {
      let kode = generateNotaKode(tanggal);
      while (usedKodes.has(kode)) {
        kode = generateNotaKode(tanggal);
      }
      usedKodes.add(kode);

      const skuItem = r.skuId ? skuMap.get(r.skuId) : undefined;
      const qty = clampNum(r.qty || 1, 0, 10_000);
      const biaya = clampNum(r.biaya, 0, 1_000_000_000);
      const nama = clampStr(r.nama, 120);
      const wa = clampStr(r.wa, 32);
      const waLast4 = getPhoneLast4(wa);
      const tipeHp = clampStr(r.tipeHp, 140);
      const kerusakan = clampStr(r.kerusakan, 300);
      const partJasa = clampStr(
        r.partJasa || (skuItem ? `${skuItem.brand} ${skuItem.tipe} (${skuItem.sku})` : 'Jasa Servis'),
        200
      );
      const garansiHari = clampNum(r.garansiHari, 0, 3650);

      const orderDoc = {
        kode,
        tanggal: clampStr(tanggal, 32),
        nama,
        wa,
        waLast4,
        tipeHp,
        kerusakan,
        skuId: skuItem ? skuItem.id : '',
        partJasa,
        qty,
        biaya,
        status: r.status,
        statusBayar: r.statusBayar,
        metodeBayar: r.metodeBayar,
        buktiTransfer: '',
        garansiHari,
        garansiCatatan: cleanCatatan,
        autoStok: Boolean(autoStok && skuItem && qty > 0),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const publicDoc = {
        kode,
        tanggal: orderDoc.tanggal,
        namaMasked: maskCustomerName(nama),
        waLast4,
        tipeHp,
        kerusakan,
        partJasa,
        qty,
        biaya,
        status: r.status,
        statusBayar: r.statusBayar,
        metodeBayar: r.metodeBayar,
        garansiHari,
        garansiCatatan: cleanCatatan,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      };

      batch.set(doc(db, 'service_orders', kode), orderDoc);
      batch.set(doc(db, 'public_notas', kode), publicDoc);

      if (autoStok && skuItem && qty > 0) {
        const outId = makeSafeId('OUT');
        batch.set(doc(db, 'stock_out', outId), {
          waktu: nowTime,
          keterangan: clampStr(`Servis ${nama} — ${tipeHp}`, 180),
          skuId: skuItem.id,
          sku: skuItem.sku,
          namaBarang: clampStr(`${skuItem.brand} ${skuItem.tipe}`, 200),
          jenis: skuItem.jenis,
          brand: skuItem.brand,
          modal: skuItem.modal,
          jual: qty > 0 ? Math.round(biaya / qty) : skuItem.jual,
          qty,
          subtotalModal: clampNum(skuItem.modal * qty, 0, 100_000_000_000),
          subtotalJual: clampNum(biaya, 0, 100_000_000_000),
          notaKode: kode,
          createdBy: uid,
          createdAt: serverTimestamp(),
        });
      }

      createdOrders.push({
        id: kode,
        ...orderDoc,
      });
    }

    if (autoStok) {
      for (const [skuId, nextStok] of stockDeltas.entries()) {
        batch.update(doc(db, 'skus', skuId), {
          stok: clampNum(nextStok, 0, 1_000_000),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
    return createdOrders;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'service_orders');
  }
}

export async function updateServiceOrderFields(
  order: ServiceOrder,
  patch: Partial<{
    status: ServiceStatus;
    statusBayar: PaymentStatus;
    metodeBayar: PaymentMethod;
    buktiTransfer: string;
    garansiHari: number;
    garansiCatatan: string;
  }>
): Promise<void> {
  const uid = requireUid();
  const path = `service_orders/${order.id}`;
  const cleanOrderPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.status !== undefined) cleanOrderPatch.status = patch.status;
  if (patch.statusBayar !== undefined) cleanOrderPatch.statusBayar = patch.statusBayar;
  if (patch.metodeBayar !== undefined) cleanOrderPatch.metodeBayar = patch.metodeBayar;
  if (patch.buktiTransfer !== undefined) cleanOrderPatch.buktiTransfer = clampStr(patch.buktiTransfer, 180000);
  if (patch.garansiHari !== undefined) cleanOrderPatch.garansiHari = clampNum(patch.garansiHari, 0, 3650);
  if (patch.garansiCatatan !== undefined) cleanOrderPatch.garansiCatatan = clampStr(patch.garansiCatatan, 400);

  const nextStatus = patch.status ?? order.status;
  const nextStatusBayar = patch.statusBayar ?? order.statusBayar;
  const nextMetode = patch.metodeBayar ?? order.metodeBayar;
  const nextGaransiHari = patch.garansiHari !== undefined ? clampNum(patch.garansiHari, 0, 3650) : order.garansiHari;
  const nextGaransiCatatan =
    patch.garansiCatatan !== undefined ? clampStr(patch.garansiCatatan, 400) : order.garansiCatatan;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'service_orders', order.id), cleanOrderPatch);
    batch.set(
      doc(db, 'public_notas', order.kode),
      {
        kode: order.kode,
        tanggal: order.tanggal,
        namaMasked: maskCustomerName(order.nama),
        waLast4: order.waLast4 || getPhoneLast4(order.wa),
        tipeHp: order.tipeHp,
        kerusakan: order.kerusakan,
        partJasa: order.partJasa,
        qty: order.qty,
        biaya: order.biaya,
        status: nextStatus,
        statusBayar: nextStatusBayar,
        metodeBayar: nextMetode,
        garansiHari: nextGaransiHari,
        garansiCatatan: nextGaransiCatatan,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteServiceOrder(order: ServiceOrder): Promise<void> {
  const path = `service_orders/${order.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'service_orders', order.id));
    batch.delete(doc(db, 'public_notas', order.kode));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addExpenseEntry(input: {
  tanggal: string;
  kategori: string;
  keterangan: string;
  jumlah: number;
}): Promise<string> {
  const uid = requireUid();
  const id = makeSafeId('EXP');
  const path = `expenses/${id}`;
  try {
    await setDoc(doc(db, 'expenses', id), {
      tanggal: clampStr(input.tanggal, 32),
      kategori: clampStr(input.kategori || 'Operasional', 80),
      keterangan: clampStr(input.keterangan, 240),
      jumlah: clampNum(input.jumlah, 1, 1_000_000_000),
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteExpenseEntry(id: string): Promise<void> {
  const path = `expenses/${id}`;
  try {
    await deleteDoc(doc(db, 'expenses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function stripTimestamps<T extends Record<string, unknown>>(items: T[], dropBukti = false): Record<string, unknown>[] {
  return items.slice(0, 500).map((item) => {
    const copy: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(item)) {
      if (k === 'createdAt' || k === 'updatedAt') continue;
      if (dropBukti && k === 'buktiTransfer') {
        copy[k] = '';
        continue;
      }
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        copy[k] = v;
      }
    }
    return copy;
  });
}

export async function createCloudBackup(
  label: string,
  data: {
    skus: SkuItem[];
    stockIn: StockInEntry[];
    stockOut: StockOutEntry[];
    serviceOrders: ServiceOrder[];
    expenses: ExpenseEntry[];
  }
): Promise<string> {
  const uid = requireUid();
  const email = auth.currentUser?.email || 'owner@ikids.local';
  const id = makeSafeId('BKP');
  const path = `backups/${id}`;
  try {
    await setDoc(doc(db, 'backups', id), {
      label: clampStr(label, 120),
      createdBy: uid,
      createdByEmail: clampStr(email, 160),
      skuCount: data.skus.length,
      inCount: data.stockIn.length,
      outCount: data.stockOut.length,
      orderCount: data.serviceOrders.length,
      expenseCount: data.expenses.length,
      skus: stripTimestamps(data.skus as unknown as Record<string, unknown>[]),
      stockIn: stripTimestamps(data.stockIn as unknown as Record<string, unknown>[]),
      stockOut: stripTimestamps(data.stockOut as unknown as Record<string, unknown>[]),
      // Exclude inline transfer proof images in cloud snapshot to stay comfortably below 1MB Firestore limit
      serviceOrders: stripTimestamps(data.serviceOrders as unknown as Record<string, unknown>[], true),
      expenses: stripTimestamps(data.expenses as unknown as Record<string, unknown>[]),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudBackup(id: string): Promise<void> {
  const path = `backups/${id}`;
  try {
    await deleteDoc(doc(db, 'backups', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function restoreSnapshotData(snapshot: {
  skus?: Record<string, unknown>[];
  stockIn?: Record<string, unknown>[];
  stockOut?: Record<string, unknown>[];
  serviceOrders?: Record<string, unknown>[];
  expenses?: Record<string, unknown>[];
}): Promise<number> {
  const uid = requireUid();
  const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [];

  for (const s of snapshot.skus ?? []) {
    const id = clampStr(s.id, 128).replace(/[^a-zA-Z0-9_-]/g, '') || makeSafeId('SKU');
    const tipe = clampStr(s.tipe, 140);
    if (!tipe) continue;
    ops.push((b) =>
      b.set(doc(db, 'skus', id), {
        jenis: clampStr(s.jenis || 'Sparepart', 80),
        brand: clampStr(s.brand || 'Universal', 80),
        tipe,
        sku: sanitizeSkuCode(String(s.sku || id)),
        modal: clampNum(s.modal, 0, 1_000_000_000),
        jual: clampNum(s.jual, 0, 1_000_000_000),
        stok: clampNum(s.stok, 0, 1_000_000),
        minStok: clampNum(s.minStok, 0, 1_000_000),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  }

  for (const row of snapshot.stockIn ?? []) {
    const id = clampStr(row.id, 128).replace(/[^a-zA-Z0-9_-]/g, '') || makeSafeId('IN');
    const skuId = clampStr(row.skuId, 128).replace(/[^a-zA-Z0-9_-]/g, '') || 'SKU-RESTORE';
    const qty = clampNum(row.qty, 1, 100_000);
    const modal = clampNum(row.modal, 0, 1_000_000_000);
    ops.push((b) =>
      b.set(doc(db, 'stock_in', id), {
        waktu: clampStr(row.waktu || '2026-01-01T09:00', 32),
        pemasok: clampStr(row.pemasok || 'Pemasok Umum', 120),
        skuId,
        sku: clampStr(row.sku || 'SKU', 64),
        namaBarang: clampStr(row.namaBarang || 'Sparepart', 200),
        jenis: clampStr(row.jenis || 'Sparepart', 80),
        brand: clampStr(row.brand || 'Universal', 80),
        modal,
        qty,
        subtotal: clampNum(row.subtotal ?? modal * qty, 0, 100_000_000_000),
        createdBy: uid,
        createdAt: serverTimestamp(),
      })
    );
  }

  for (const row of snapshot.stockOut ?? []) {
    const id = clampStr(row.id, 128).replace(/[^a-zA-Z0-9_-]/g, '') || makeSafeId('OUT');
    const skuId = clampStr(row.skuId, 128).replace(/[^a-zA-Z0-9_-]/g, '') || 'SKU-RESTORE';
    const qty = clampNum(row.qty, 1, 100_000);
    const modal = clampNum(row.modal, 0, 1_000_000_000);
    const jual = clampNum(row.jual, 0, 1_000_000_000);
    ops.push((b) =>
      b.set(doc(db, 'stock_out', id), {
        waktu: clampStr(row.waktu || '2026-01-01T09:00', 32),
        keterangan: clampStr(row.keterangan || 'Penjualan', 180),
        skuId,
        sku: clampStr(row.sku || 'SKU', 64),
        namaBarang: clampStr(row.namaBarang || 'Sparepart', 200),
        jenis: clampStr(row.jenis || 'Sparepart', 80),
        brand: clampStr(row.brand || 'Universal', 80),
        modal,
        jual,
        qty,
        subtotalModal: clampNum(row.subtotalModal ?? modal * qty, 0, 100_000_000_000),
        subtotalJual: clampNum(row.subtotalJual ?? jual * qty, 0, 100_000_000_000),
        notaKode: clampStr(row.notaKode || '', 64),
        createdBy: uid,
        createdAt: serverTimestamp(),
      })
    );
  }

  const validStatuses = new Set(['Antrean', 'Dikerjakan', 'Menunggu Part', 'Selesai', 'Diambil', 'Batal']);
  const validPay = new Set(['Belum Lunas', 'DP', 'Lunas']);
  const validMethod = new Set(['Tunai', 'Transfer']);

  for (const o of snapshot.serviceOrders ?? []) {
    const kode =
      clampStr(o.kode || o.id, 64)
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '') || generateNotaKode('2026-01-01');
    const nama = clampStr(o.nama || 'Pelanggan', 120);
    const wa = clampStr(o.wa || '', 32);
    const waLast4 = getPhoneLast4(wa);
    const status = validStatuses.has(String(o.status)) ? String(o.status) : 'Antrean';
    const statusBayar = validPay.has(String(o.statusBayar)) ? String(o.statusBayar) : 'Belum Lunas';
    const metodeBayar = validMethod.has(String(o.metodeBayar)) ? String(o.metodeBayar) : 'Tunai';
    const tanggal = clampStr(o.tanggal || '2026-01-01', 32);
    const tipeHp = clampStr(o.tipeHp || '-', 140);
    const kerusakan = clampStr(o.kerusakan || '-', 300);
    const partJasa = clampStr(o.partJasa || 'Jasa Servis', 200);
    const qty = clampNum(o.qty ?? 1, 0, 10_000);
    const biaya = clampNum(o.biaya ?? 0, 0, 1_000_000_000);
    const garansiHari = clampNum(o.garansiHari ?? 0, 0, 3650);
    const garansiCatatan = clampStr(o.garansiCatatan || '', 400);

    ops.push((b) => {
      b.set(doc(db, 'service_orders', kode), {
        kode,
        tanggal,
        nama,
        wa,
        waLast4,
        tipeHp,
        kerusakan,
        skuId: clampStr(o.skuId || '', 128),
        partJasa,
        qty,
        biaya,
        status,
        statusBayar,
        metodeBayar,
        buktiTransfer: clampStr(o.buktiTransfer || '', 180000),
        garansiHari,
        garansiCatatan,
        autoStok: Boolean(o.autoStok),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      b.set(doc(db, 'public_notas', kode), {
        kode,
        tanggal,
        namaMasked: maskCustomerName(nama),
        waLast4,
        tipeHp,
        kerusakan,
        partJasa,
        qty,
        biaya,
        status,
        statusBayar,
        metodeBayar,
        garansiHari,
        garansiCatatan,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    });
  }

  for (const e of snapshot.expenses ?? []) {
    const id = clampStr(e.id, 128).replace(/[^a-zA-Z0-9_-]/g, '') || makeSafeId('EXP');
    const jumlah = clampNum(e.jumlah, 1, 1_000_000_000);
    ops.push((b) =>
      b.set(doc(db, 'expenses', id), {
        tanggal: clampStr(e.tanggal || '2026-01-01', 32),
        kategori: clampStr(e.kategori || 'Operasional', 80),
        keterangan: clampStr(e.keterangan || 'Pengeluaran', 240),
        jumlah,
        createdBy: uid,
        createdAt: serverTimestamp(),
      })
    );
  }

  try {
    for (let i = 0; i < ops.length; i += 180) {
      const batch = writeBatch(db);
      for (const fn of ops.slice(i, i + 180)) {
        fn(batch);
      }
      await batch.commit();
    }
    return ops.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'restore');
  }
}

export async function clearAllShopData(current: {
  skus: SkuItem[];
  stockIn: StockInEntry[];
  stockOut: StockOutEntry[];
  serviceOrders: ServiceOrder[];
  expenses: ExpenseEntry[];
}): Promise<number> {
  const refs = [
    ...current.skus.map((x) => doc(db, 'skus', x.id)),
    ...current.stockIn.map((x) => doc(db, 'stock_in', x.id)),
    ...current.stockOut.map((x) => doc(db, 'stock_out', x.id)),
    ...current.serviceOrders.map((x) => doc(db, 'service_orders', x.id)),
    ...current.serviceOrders.map((x) => doc(db, 'public_notas', x.kode)),
    ...current.expenses.map((x) => doc(db, 'expenses', x.id)),
  ];

  try {
    for (let i = 0; i < refs.length; i += 350) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + 350)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
    return refs.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'clearAllShopData');
  }
}
