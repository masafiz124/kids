import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Printer, Search, ShieldAlert, ShieldCheck, Smartphone } from 'lucide-react';
import { PublicNota } from '../types';
import {
  computeWarrantyInfo,
  extractNotaKodeFromInput,
  formatRp,
  formatTanggalId,
  getPhoneLast4,
} from '../lib/format';
import { fetchPublicNotaByKode } from '../services/firestoreService';

function statusTextTone(status: string): string {
  switch (status) {
    case 'Selesai':
    case 'Diambil':
    case 'Lunas':
      return 'text-emerald-400 print:text-emerald-700';
    case 'Dikerjakan':
    case 'DP':
      return 'text-sky-400 print:text-sky-700';
    case 'Menunggu Part':
    case 'Antrean':
    case 'Belum Lunas':
      return 'text-amber-400 print:text-amber-700';
    case 'Batal':
      return 'text-rose-400 print:text-rose-700';
    default:
      return 'text-slate-200 print:text-slate-900';
  }
}

interface PublicNotaViewProps {
  kode: string;
  onGoCek: () => void;
  onGoLogin: () => void;
}

export const PublicNotaView: React.FC<PublicNotaViewProps> = ({ kode, onGoCek, onGoLogin }) => {
  const [nota, setNota] = useState<PublicNota | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchPublicNotaByKode(kode);
        if (!active) return;
        if (!res) {
          setError('Nota tidak ditemukan. Pastikan kode nota sesuai dengan yang tertera di pesan WhatsApp.');
          setNota(null);
        } else {
          setNota(res);
        }
      } catch {
        if (!active) return;
        setError('Gagal memuat data nota. Periksa koneksi internet Anda lalu coba lagi.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [kode]);

  const warranty = nota ? computeWarrantyInfo(nota.tanggal, nota.garansiHari) : null;

  return (
    <div
      id="public-nota-wrapper"
      className="print-public-active min-h-screen bg-slate-950 px-4 py-8 text-slate-100 sm:px-6 sm:py-12"
    >
      <div className="mx-auto max-w-xl">
        <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onGoCek}
            className="inline-flex items-center gap-1.5 text-sm text-slate-300 hover:text-emerald-400"
          >
            <ArrowLeft className="h-4 w-4" />
            Cek garansi lain
          </button>
          <div className="flex items-center gap-2">
            {nota && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
              >
                <Printer className="h-4 w-4" />
                Cetak Nota
              </button>
            )}
            <button
              type="button"
              onClick={onGoLogin}
              className="rounded-lg border border-slate-800 px-3 py-2 text-xs text-slate-400 hover:bg-slate-900 hover:text-slate-200"
            >
              Admin
            </button>
          </div>
        </div>

        <div className="public-nota-sheet rounded-xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-5 print:border-slate-300">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/30 bg-slate-950 text-emerald-400 print:border-slate-400 print:bg-white print:text-slate-900">
                <Smartphone className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-50 print:text-slate-900">iKIDS SERVICE</h1>
                <p className="text-xs text-slate-400 print:text-slate-600">Nota Digital &amp; Kartu Garansi</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-400 print:text-slate-600">Kode Nota</p>
              <p id="pub-nota-kode" className="font-mono-num text-sm font-bold text-emerald-400 print:text-slate-900">
                {kode.toUpperCase()}
              </p>
            </div>
          </div>

          <div id="pub-nota-content" className="mt-6">
            {loading && (
              <div className="space-y-3 py-6">
                <div className="h-4 w-2/3 animate-pulse rounded bg-slate-800" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-slate-800" />
                <div className="h-16 w-full animate-pulse rounded bg-slate-800" />
              </div>
            )}

            {!loading && error && (
              <div className="py-8 text-center">
                <ShieldAlert className="mx-auto h-10 w-10 text-amber-400" />
                <p className="mt-3 text-sm text-slate-300">{error}</p>
                <button
                  type="button"
                  onClick={onGoCek}
                  className="mt-5 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  Cari Kode Lain
                </button>
              </div>
            )}

            {!loading && nota && warranty && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-slate-400 print:text-slate-600">Pelanggan</p>
                    <p className="mt-0.5 font-medium text-slate-100 print:text-slate-900">
                      {nota.namaMasked}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400 print:text-slate-600">Tanggal Masuk</p>
                    <p className="font-mono-num mt-0.5 font-medium text-slate-100 print:text-slate-900">
                      {formatTanggalId(nota.tanggal)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 print:text-slate-600">Tipe Perangkat</p>
                    <p className="mt-0.5 font-medium text-slate-100 print:text-slate-900">
                      {nota.tipeHp}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400 print:text-slate-600">Status Servis</p>
                    <p className={`mt-0.5 font-semibold ${statusTextTone(nota.status)}`}>
                      {nota.status}
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-slate-800 border-y border-slate-800 text-sm print:divide-slate-300 print:border-slate-300">
                  <div className="flex justify-between gap-4 py-3">
                    <span className="text-slate-400 print:text-slate-600">Keluhan / Kerusakan</span>
                    <span className="text-right font-medium text-slate-100 print:text-slate-900">
                      {nota.kerusakan}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 py-3">
                    <span className="text-slate-400 print:text-slate-600">Part / Jasa</span>
                    <span className="text-right font-medium text-slate-100 print:text-slate-900">
                      {nota.partJasa || 'Jasa Servis'} ({nota.qty}x)
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 py-3">
                    <span className="text-slate-400 print:text-slate-600">Pembayaran</span>
                    <span className={`text-right font-semibold ${statusTextTone(nota.statusBayar)}`}>
                      {nota.statusBayar} · {nota.metodeBayar}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 py-3.5">
                    <span className="font-medium text-slate-200 print:text-slate-900">Total Biaya</span>
                    <span className="font-mono-num text-lg font-bold text-slate-50 print:text-slate-900">
                      {formatRp(nota.biaya)}
                    </span>
                  </div>
                </div>

                <div className="rounded-lg bg-slate-950 p-4 print:border print:border-slate-300 print:bg-slate-50">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    {warranty.hasWarranty ? (
                      warranty.expired ? (
                        <>
                          <ShieldAlert className="h-4 w-4 text-rose-400 print:text-rose-700" />
                          <span className="text-rose-400 print:text-rose-700">
                            Masa Garansi Berakhir ({formatTanggalId(warranty.expiryDateStr)})
                          </span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-emerald-400 print:text-emerald-700" />
                          <span className="text-emerald-400 print:text-emerald-700">
                            Garansi Aktif · Sisa {warranty.daysLeft} hari (s.d. {formatTanggalId(warranty.expiryDateStr)})
                          </span>
                        </>
                      )
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4 text-slate-400" />
                        <span className="text-slate-300 print:text-slate-700">Tanpa Garansi</span>
                      </>
                    )}
                  </div>
                  {nota.garansiCatatan && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-400 print:text-slate-600">
                      {nota.garansiCatatan}
                    </p>
                  )}
                </div>

                <p className="text-center text-xs text-slate-500 print:text-slate-600">
                  Simpan kode nota ini sebagai bukti resmi pengambilan &amp; klaim garansi di iKIDS SERVICE.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface CekGaransiViewProps {
  showWaField: boolean;
  onToggleWa: () => void;
  onOpenNota: (kode: string) => void;
  onGoLogin: () => void;
}

export const CekGaransiView: React.FC<CekGaransiViewProps> = ({
  showWaField,
  onToggleWa,
  onOpenNota,
  onGoLogin,
}) => {
  const [inputKode, setInputKode] = useState('');
  const [inputWa, setInputWa] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'info'; text: string } | null>(null);
  const [result, setResult] = useState<PublicNota | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const kode = extractNotaKodeFromInput(inputKode);
    if (!kode || kode.length < 4) {
      setMessage({ type: 'error', text: 'Masukkan nomor nota yang valid atau tempel link nota dari WhatsApp.' });
      setResult(null);
      return;
    }

    setLoading(true);
    setMessage(null);
    setResult(null);
    try {
      const nota = await fetchPublicNotaByKode(kode);
      if (!nota) {
        setMessage({ type: 'error', text: `Nota dengan kode "${kode}" tidak ditemukan.` });
        return;
      }
      if (showWaField && inputWa.trim()) {
        const last4 = getPhoneLast4(inputWa);
        if (nota.waLast4 && last4 !== nota.waLast4) {
          setMessage({
            type: 'error',
            text: 'Nomor WhatsApp verifikasi tidak cocok dengan data nota ini.',
          });
          return;
        }
      }
      setResult(nota);
    } catch {
      setMessage({ type: 'error', text: 'Gagal memeriksa nota. Coba beberapa saat lagi.' });
    } finally {
      setLoading(false);
    }
  };

  const warranty = result ? computeWarrantyInfo(result.tanggal, result.garansiHari) : null;

  return (
    <div id="cek-wrapper" className="min-h-screen bg-slate-950 px-4 py-10 text-slate-100 sm:px-6 sm:py-16">
      <div className="mx-auto max-w-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-slate-900 text-emerald-400">
              <Smartphone className="h-4 w-4" />
            </div>
            <span className="text-base font-bold text-slate-50">iKIDS SERVICE</span>
          </div>
          <button
            type="button"
            onClick={onGoLogin}
            className="text-xs font-medium text-slate-400 hover:text-emerald-400"
          >
            Login Admin
          </button>
        </div>

        <div className="mt-8 rounded-xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-slate-50">Cek Status &amp; Garansi</h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Masukkan nomor nota atau tempel tautan nota yang dikirim melalui WhatsApp.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="cek-input" className="block text-xs font-medium text-slate-300">
                Nomor Nota atau Link WhatsApp
              </label>
              <input
                id="cek-input"
                type="text"
                required
                value={inputKode}
                onChange={(e) => setInputKode(e.target.value)}
                placeholder="Contoh: IKS-20261211-4821"
                className="font-mono-num mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <button
                type="button"
                onClick={onToggleWa}
                className="text-xs font-medium text-slate-400 hover:text-emerald-400"
              >
                {showWaField ? 'Sembunyikan verifikasi No. WA' : '+ Tambah verifikasi 4 digit terakhir / No. WA'}
              </button>
              {showWaField && (
                <input
                  id="cek-wa"
                  type="tel"
                  value={inputWa}
                  onChange={(e) => setInputWa(e.target.value)}
                  placeholder="Contoh: 081234567890 atau 7890"
                  className="font-mono-num mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              )}
            </div>

            <div
              id="cek-message"
              aria-live="polite"
              className={
                message
                  ? 'rounded-lg border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200'
                  : 'hidden'
              }
            >
              {message?.text}
            </div>

            <button
              id="cek-submit"
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
            >
              <Search className="h-4 w-4" />
              {loading ? 'Mencari nota...' : 'Cek Garansi Sekarang'}
            </button>
          </form>

          <div id="cek-hasil" className="mt-6">
            {result && warranty && (
              <div className="border-t border-slate-800 pt-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono-num text-sm font-bold text-emerald-400">{result.kode}</p>
                    <p className="mt-0.5 text-base font-semibold text-slate-100">{result.tipeHp}</p>
                    <p className="text-xs text-slate-400">
                      {result.namaMasked} · {formatTanggalId(result.tanggal)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-semibold ${statusTextTone(result.status)}`}>{result.status}</p>
                    <p className={`text-xs ${statusTextTone(result.statusBayar)}`}>
                      {result.statusBayar} · {result.metodeBayar}
                    </p>
                  </div>
                </div>

                <dl className="mt-4 divide-y divide-slate-800 text-sm">
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-slate-400">Kerusakan</dt>
                    <dd className="text-right text-slate-100">{result.kerusakan}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-slate-400">Part / Jasa</dt>
                    <dd className="text-right text-slate-100">
                      {result.partJasa} ({result.qty}x)
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-slate-400">Biaya</dt>
                    <dd className="font-mono-num font-semibold text-slate-100">{formatRp(result.biaya)}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-slate-400">Garansi</dt>
                    <dd
                      className={`text-right font-medium ${
                        !warranty.hasWarranty
                          ? 'text-slate-400'
                          : warranty.expired
                          ? 'text-rose-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {!warranty.hasWarranty
                        ? 'Non-garansi'
                        : warranty.expired
                        ? `Berakhir (${formatTanggalId(warranty.expiryDateStr)})`
                        : `Aktif · sisa ${warranty.daysLeft} hari`}
                    </dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={() => onOpenNota(result.kode)}
                  className="mt-4 w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:bg-slate-700"
                >
                  Buka Nota Lengkap &amp; Cetak
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
