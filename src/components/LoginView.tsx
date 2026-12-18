import React, { useState } from 'react';
import { Eye, EyeOff, ShieldCheck, Smartphone } from 'lucide-react';

interface LoginViewProps {
  onEmailLogin: (email: string, password: string) => Promise<void>;
  onGoogleLogin: () => Promise<void>;
  onForgotPassword: (email: string) => Promise<void>;
  message: { type: 'error' | 'success' | 'info'; text: string } | null;
  busy: boolean;
  onOpenCekGaransi: () => void;
  showPassword: boolean;
  onTogglePassword: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onEmailLogin,
  onGoogleLogin,
  onForgotPassword,
  message,
  busy,
  onOpenCekGaransi,
  showPassword,
  onTogglePassword,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onEmailLogin(email.trim(), password);
  };

  const msgColor =
    message?.type === 'error'
      ? 'border-rose-500/40 bg-rose-950/40 text-rose-200'
      : message?.type === 'success'
      ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
      : 'border-slate-700 bg-slate-800/60 text-slate-200';

  return (
    <div
      id="login-wrapper"
      className="flex min-h-screen w-full flex-col bg-slate-950 text-slate-100 lg:flex-row"
    >
      {/* Left Brand Panel */}
      <div className="flex flex-col justify-between border-b border-slate-800/80 bg-slate-950 px-6 py-10 lg:w-1/2 lg:border-r lg:border-b-0 lg:px-16 lg:py-14">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/30 bg-slate-900 text-emerald-400">
            <Smartphone className="h-5 w-5" />
          </div>
          <span className="text-lg font-bold tracking-tight text-slate-50">iKIDS SERVICE</span>
        </div>

        <div className="my-12 max-w-lg lg:my-0">
          <p className="text-sm font-medium text-emerald-400">Sistem Operasional Toko Servis HP</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-50 sm:text-4xl">
            Manajemen Stok, Nota Servis &amp; Laporan Keuangan
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-400 sm:text-base">
            Pantau stok sparepart real-time, catat barang masuk &amp; keluar massal, terbitkan nota
            digital dengan tautan pantau pelanggan, serta susun laporan laba rugi siap cetak.
          </p>

          <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-slate-800 pt-8">
            <div>
              <dt className="text-xs text-slate-400">Inventaris</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-100">SKU &amp; Excel</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Layanan</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-100">Nota &amp; WA</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Keuangan</dt>
              <dd className="mt-1 text-sm font-semibold text-slate-100">Laba Rugi PDF</dd>
            </div>
          </dl>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-slate-800/80 pt-6 text-xs text-slate-500">
          <span>iKIDS SERVICE</span>
          <a
            href="?cek"
            onClick={(e) => {
              e.preventDefault();
              onOpenCekGaransi();
            }}
            className="inline-flex items-center gap-1.5 font-medium text-emerald-400 hover:text-emerald-300"
          >
            <ShieldCheck className="h-4 w-4" />
            Cek Status &amp; Garansi Pelanggan
          </a>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex flex-1 items-center justify-center px-6 py-12 lg:px-16">
        <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-6 sm:p-8">
          <h2 className="text-xl font-bold text-slate-50">Masuk ke Panel Admin</h2>
          <p className="mt-1.5 text-sm text-slate-400">
            Gunakan akun owner atau teknisi yang terdaftar untuk mengakses data toko.
          </p>

          <button
            type="button"
            disabled={busy}
            onClick={() => void onGoogleLogin()}
            className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.24-.94 2.29-2 3v2.49h3.23c1.89-1.74 2.98-4.3 2.98-7.35 0-.38-.03-.75-.1-1.12z"
              />
              <path
                fill="currentColor"
                d="M12.17 21c2.7 0 4.96-.9 6.62-2.43l-3.23-2.49c-.9.6-2.04.96-3.39.96-2.6 0-4.81-1.76-5.6-4.12H3.23v2.57A10 10 0 0 0 12.17 21z"
              />
              <path
                fill="currentColor"
                d="M6.57 12.92a5.98 5.98 0 0 1 0-3.84V6.51H3.23a10 10 0 0 0 0 8.98l3.34-2.57z"
              />
              <path
                fill="currentColor"
                d="M12.17 5.96c1.47 0 2.79.5 3.83 1.5l2.87-2.87C17.13 2.98 14.87 2 12.17 2a10 10 0 0 0-8.94 4.51l3.34 2.57c.79-2.36 3-4.12 5.6-4.12z"
              />
            </svg>
            {busy ? 'Memproses...' : 'Masuk dengan Google'}
          </button>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-800" />
            <span className="text-xs text-slate-500">atau masuk dengan email</span>
            <div className="h-px flex-1 bg-slate-800" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-slate-300">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@ikidsservice.com"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-300">
                  Password
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onForgotPassword(email.trim())}
                  className="text-xs text-emerald-400 hover:text-emerald-300 disabled:opacity-50"
                >
                  Lupa password?
                </button>
              </div>
              <div className="relative mt-1.5">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2.5 pr-11 pl-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={onTogglePassword}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1.5 text-slate-400 hover:text-slate-100"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div
              id="login-message"
              aria-live="polite"
              className={message ? `rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${msgColor}` : 'hidden'}
            >
              {message?.text}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-700 disabled:opacity-60"
            >
              {busy ? 'Memeriksa akun...' : 'Masuk dengan Email'}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-800 pt-5 text-center">
            <a
              href="?cek"
              onClick={(e) => {
                e.preventDefault();
                onOpenCekGaransi();
              }}
              className="text-sm font-medium text-slate-300 hover:text-emerald-400"
            >
              Pelanggan? Cek status servis &amp; garansi di sini
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
