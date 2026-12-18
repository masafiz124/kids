const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const numFormatter = new Intl.NumberFormat('id-ID');

export function formatRp(value: number, masked = false): string {
  if (masked) return 'Rp ••••••';
  const safe = Number.isFinite(value) ? value : 0;
  return idrFormatter.format(safe);
}

export function formatNum(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return numFormatter.format(safe);
}

export function todayDateStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function nowDateTimeLocalStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${hh}:${mm}`;
}

export function extractDatePart(dateOrDateTime: string): string {
  if (!dateOrDateTime) return '';
  return dateOrDateTime.slice(0, 10);
}

export function formatTanggalId(dateStr: string): string {
  if (!dateStr) return '-';
  const raw = dateStr.slice(0, 10);
  const parts = raw.split('-');
  if (parts.length !== 3) return dateStr;
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const idx = Number(parts[1]) - 1;
  return `${parts[2]} ${bulan[idx] ?? parts[1]} ${parts[0]}`;
}

export function formatWaktuId(dateTimeStr: string): string {
  if (!dateTimeStr) return '-';
  const tgl = formatTanggalId(dateTimeStr);
  if (dateTimeStr.length >= 16 && dateTimeStr.includes('T')) {
    return `${tgl}, ${dateTimeStr.slice(11, 16)}`;
  }
  return tgl;
}

export function formatTimestampId(ts: unknown): string {
  if (!ts) return '-';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    const d = (ts as { toDate: () => Date }).toDate();
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  if (typeof ts === 'string' || typeof ts === 'number') {
    const d = new Date(ts);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  }
  return '-';
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function generateNotaKode(dateStr: string): string {
  const cleanDate = (dateStr || todayDateStr()).replace(/[^0-9]/g, '').slice(0, 8);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `IKS-${cleanDate}-${rand}`;
}

export function normalizePhone(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function getPhoneLast4(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  return digits.slice(-4);
}

export function maskCustomerName(nama: string): string {
  const trimmed = (nama || '').trim();
  if (!trimmed) return 'Pelanggan';
  return trimmed
    .split(/\s+/)
    .map((word) => {
      if (word.length <= 2) return `${word[0]}*`;
      return `${word.slice(0, 2)}${'*'.repeat(Math.min(4, word.length - 2))}`;
    })
    .join(' ');
}

export function extractNotaKodeFromInput(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://') || trimmed.includes('?nota=')) {
      const normalized = trimmed.includes('://') ? trimmed : `https://example.com/${trimmed.replace(/^\//, '')}`;
      const u = new URL(normalized);
      const fromParam = u.searchParams.get('nota');
      if (fromParam) return fromParam.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    }
  } catch {
    // Fallback to regex matching below
  }
  const match = trimmed.match(/IKS-[A-Za-z0-9_-]+/i);
  if (match) return match[0].toUpperCase();
  return trimmed.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function computeWarrantyInfo(tanggal: string, garansiHari: number): {
  hasWarranty: boolean;
  expired: boolean;
  expiryDateStr: string;
  daysLeft: number;
} {
  const days = Math.max(0, Math.floor(Number(garansiHari) || 0));
  if (!days || !tanggal) {
    return { hasWarranty: false, expired: false, expiryDateStr: '-', daysLeft: 0 };
  }
  const base = new Date(`${tanggal.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(base.getTime())) {
    return { hasWarranty: false, expired: false, expiryDateStr: '-', daysLeft: 0 };
  }
  const exp = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  const now = new Date();
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.ceil((exp.getTime() - todayMidnight.getTime()) / (24 * 60 * 60 * 1000));
  const y = exp.getFullYear();
  const m = String(exp.getMonth() + 1).padStart(2, '0');
  const d = String(exp.getDate()).padStart(2, '0');
  return {
    hasWarranty: true,
    expired: diffDays < 0,
    expiryDateStr: `${y}-${m}-${d}`,
    daysLeft: diffDays,
  };
}

export function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

export function clampNum(val: unknown, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function getBaseAppUrl(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

export function buildPublicNotaUrl(kode: string): string {
  return `${getBaseAppUrl()}?nota=${encodeURIComponent(kode)}`;
}

export function buildPublicCekUrl(): string {
  return `${getBaseAppUrl()}?cek`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(ta);
  return ok;
}

export function compressImageToDataUrl(file: File, maxDim = 760, quality = 0.65): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        let q = quality;
        let dataUrl = canvas.toDataURL('image/jpeg', q);
        while (dataUrl.length > 170000 && q > 0.25) {
          q -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', q);
        }
        if (dataUrl.length > 175000) {
          reject(new Error('Ukuran gambar masih terlalu besar setelah kompresi. Gunakan foto yang lebih kecil.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
