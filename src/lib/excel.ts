import * as XLSX from 'xlsx';
import { clampNum, clampStr } from './format';

export interface ParsedSkuImportRow {
  jenis: string;
  brand: string;
  tipe: string;
  sku: string;
  modal: number;
  jual: number;
  stok: number;
  minStok: number;
}

export interface ParsedMasukImportRow {
  sku: string;
  modal: number;
  qty: number;
}

export function downloadSkuTemplateXlsx(): void {
  const rows = [
    {
      Jenis: 'LCD / Touchscreen',
      Brand: 'iPhone / Apple',
      'Tipe HP': 'iPhone 11 Original Incell',
      SKU: 'LCD-IP11-INC',
      'Harga Modal': 195000,
      'Harga Jual': 420000,
      'Stok Awal': 6,
      'Stok Minimum': 2,
    },
    {
      Jenis: 'Baterai',
      Brand: 'Samsung',
      'Tipe HP': 'Galaxy A52 / A52s EB-BA526ABY',
      SKU: 'BAT-SMA52-ORI',
      'Harga Modal': 85000,
      'Harga Jual': 225000,
      'Stok Awal': 8,
      'Stok Minimum': 3,
    },
  ];
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 22 },
    { wch: 18 },
    { wch: 30 },
    { wch: 18 },
    { wch: 14 },
    { wch: 14 },
    { wch: 12 },
    { wch: 14 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_SKU');
  XLSX.writeFile(wb, 'Template_Master_SKU_iKIDS.xlsx');
}

export function downloadMasukTemplateXlsx(): void {
  const rows = [
    {
      SKU: 'LCD-IP11-INC',
      'Harga Modal': 190000,
      'Qty Masuk': 5,
    },
    {
      SKU: 'BAT-SMA52-ORI',
      'Harga Modal': 82000,
      'Qty Masuk': 10,
    },
  ];
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 22 }, { wch: 16 }, { wch: 14 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Barang_Masuk');
  XLSX.writeFile(wb, 'Template_Barang_Masuk_iKIDS.xlsx');
}

function getField(row: Record<string, unknown>, candidates: string[]): unknown {
  const entries = Object.entries(row);
  for (const cand of candidates) {
    const target = cand.toLowerCase();
    const hit = entries.find(([k]) => k.trim().toLowerCase() === target);
    if (hit !== undefined && hit[1] !== '') return hit[1];
  }
  return undefined;
}

function sanitizeSkuCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_\-./ ]/g, '')
    .slice(0, 64);
}

export async function parseSkuExcelFile(file: File): Promise<ParsedSkuImportRow[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return [];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const out: ParsedSkuImportRow[] = [];

  for (const r of rawRows) {
    const sku = sanitizeSkuCode(String(getField(r, ['sku', 'kode', 'kode sku', 'kode barang']) ?? ''));
    const tipe = clampStr(getField(r, ['tipe hp', 'tipe', 'model', 'model hp', 'nama', 'nama barang']), 140);
    if (!sku || !tipe) continue;
    out.push({
      jenis: clampStr(getField(r, ['jenis', 'kategori', 'jenis sparepart']) || 'Sparepart', 80),
      brand: clampStr(getField(r, ['brand', 'merk', 'merek']) || 'Universal', 80),
      tipe,
      sku,
      modal: clampNum(String(getField(r, ['harga modal', 'modal', 'hpp']) ?? '0').replace(/[^\d.-]/g, ''), 0, 1_000_000_000),
      jual: clampNum(String(getField(r, ['harga jual', 'jual', 'harga']) ?? '0').replace(/[^\d.-]/g, ''), 0, 1_000_000_000),
      stok: clampNum(String(getField(r, ['stok awal', 'stok', 'qty']) ?? '0').replace(/[^\d.-]/g, ''), 0, 1_000_000),
      minStok: clampNum(String(getField(r, ['stok minimum', 'min stok', 'minimum', 'min']) ?? '2').replace(/[^\d.-]/g, ''), 0, 1_000_000),
    });
  }
  return out;
}

export async function parseMasukExcelFile(file: File): Promise<ParsedMasukImportRow[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return [];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const out: ParsedMasukImportRow[] = [];

  for (const r of rawRows) {
    const sku = sanitizeSkuCode(String(getField(r, ['sku', 'kode', 'kode sku']) ?? ''));
    const qty = clampNum(String(getField(r, ['qty masuk', 'qty', 'jumlah', 'masuk']) ?? '0').replace(/[^\d.-]/g, ''), 0, 100_000);
    if (!sku || qty <= 0) continue;
    const modalRaw = getField(r, ['harga modal', 'modal', 'hpp']);
    const modal =
      modalRaw !== undefined
        ? clampNum(String(modalRaw).replace(/[^\d.-]/g, ''), 0, 1_000_000_000)
        : 0;
    out.push({ sku, modal, qty });
  }
  return out;
}
