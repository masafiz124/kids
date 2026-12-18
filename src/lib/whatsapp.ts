import { ServiceOrder } from '../types';
import { buildPublicNotaUrl, computeWarrantyInfo, formatRp, formatTanggalId, normalizePhone, triggerFileDownload } from './format';

export function buildWaNotaMessage(order: ServiceOrder, isStatusUpdate = false): string {
  const link = buildPublicNotaUrl(order.kode);
  const warranty = computeWarrantyInfo(order.tanggal, order.garansiHari);
  const warrantyLine = warranty.hasWarranty
    ? `Garansi: ${order.garansiHari} hari (s.d. ${formatTanggalId(warranty.expiryDateStr)})`
    : 'Garansi: Non-garansi';

  const greeting = isStatusUpdate
    ? `Halo Kak *${order.nama}*, update status servis HP Anda di *iKIDS SERVICE*:`
    : `Halo Kak *${order.nama}*, terima kasih telah mempercayakan servis HP di *iKIDS SERVICE*. Berikut detail nota digital Anda:`;

  return [
    greeting,
    '',
    `No. Nota: *${order.kode}*`,
    `Tanggal: ${formatTanggalId(order.tanggal)}`,
    `Tipe HP: ${order.tipeHp}`,
    `Kerusakan: ${order.kerusakan}`,
    order.partJasa ? `Part/Jasa: ${order.partJasa} (${order.qty}x)` : null,
    `Biaya: *${formatRp(order.biaya)}*`,
    `Status Servis: *${order.status}*`,
    `Pembayaran: ${order.statusBayar} (${order.metodeBayar})`,
    warrantyLine,
    '',
    `Pantau status & garansi online:`,
    link,
    '',
    `Terima kasih — iKIDS SERVICE`,
  ]
    .filter((line): line is string => line !== null)
    .join('\n');
}

export function buildWaDirectHref(wa: string, message: string): string {
  const normalized = normalizePhone(wa);
  if (!normalized) return `https://wa.me/?text=${encodeURIComponent(message)}`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export interface SavedWaContact {
  nama: string;
  wa: string;
  waNormalized: string;
  totalServis: number;
  lastTanggal: string;
  lastHp: string;
}

export function extractUniqueWaContacts(orders: ServiceOrder[]): SavedWaContact[] {
  const map = new Map<string, SavedWaContact>();
  const sorted = [...orders].sort((a, b) => (b.tanggal || '').localeCompare(a.tanggal || ''));
  for (const o of sorted) {
    const norm = normalizePhone(o.wa);
    if (!norm) continue;
    const existing = map.get(norm);
    if (existing) {
      existing.totalServis += 1;
    } else {
      map.set(norm, {
        nama: o.nama,
        wa: o.wa,
        waNormalized: norm,
        totalServis: 1,
        lastTanggal: o.tanggal,
        lastHp: o.tipeHp,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
}

export function exportContactsAsVcf(contacts: SavedWaContact[]): void {
  const cards = contacts.map((c) => {
    const safeName = c.nama.replace(/[;\r\n]/g, ' ').trim();
    const safeHp = c.lastHp.replace(/[;\r\n]/g, ' ').trim();
    return [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${safeName} (iKIDS)`,
      `N:;${safeName};;;`,
      `TEL;TYPE=CELL:+${c.waNormalized}`,
      `NOTE:Pelanggan iKIDS SERVICE - ${safeHp} (${c.totalServis}x servis)`,
      'END:VCARD',
    ].join('\r\n');
  });
  triggerFileDownload(cards.join('\r\n'), 'Kontak_WA_iKIDS_SERVICE.vcf', 'text/vcard;charset=utf-8');
}
