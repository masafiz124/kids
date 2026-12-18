import React from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  BarChart3,
  DatabaseBackup,
  Download,
  FileSpreadsheet,
  LogOut,
  Package,
  RefreshCw,
  Smartphone,
  Users,
} from 'lucide-react';
import { AdminTab, SyncState, UserRole } from '../types';

interface AdminHeaderProps {
  activeTab: AdminTab;
  onSwitchTab: (tab: AdminTab) => void;
  lowStockCount: number;
  syncState: SyncState;
  role: UserRole;
  email: string;
  isOwner: boolean;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onOpenBackup: () => void;
  onRefreshCloud: () => void;
  onLogout: () => void;
}

const TABS: Array<{
  id: AdminTab;
  label: string;
  icon: React.FC<{ className?: string }>;
  ownerOnly?: boolean;
}> = [
  { id: 'ringkasan', label: 'Ringkasan', icon: BarChart3 },
  { id: 'dashboard', label: 'Stok & SKU', icon: Package },
  { id: 'masuk', label: 'Barang Masuk', icon: ArrowDownToLine },
  { id: 'keluar', label: 'Barang Keluar', icon: ArrowUpFromLine },
  { id: 'pelanggan', label: 'Pelanggan & WA', icon: Users },
  { id: 'laporan', label: 'Laporan & PDF', icon: FileSpreadsheet, ownerOnly: true },
];

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  activeTab,
  onSwitchTab,
  lowStockCount,
  syncState,
  role,
  email,
  isOwner,
  canInstallPwa,
  onInstallPwa,
  onOpenBackup,
  onRefreshCloud,
  onLogout,
}) => {
  const syncLabel: Record<SyncState, { text: string; cls: string }> = {
    idle: { text: 'Siap', cls: 'text-slate-400' },
    syncing: { text: 'Menyinkronkan...', cls: 'text-sky-400' },
    synced: { text: 'Tersinkron', cls: 'text-emerald-400' },
    offline: { text: 'Offline', cls: 'text-amber-400' },
    error: { text: 'Gagal sinkron', cls: 'text-rose-400' },
  };
  const syncMeta = syncLabel[syncState];

  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-800 bg-slate-950/95 backdrop-blur-md">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        {/* Top Row: Brand & Utilities */}
        <div className="flex h-16 items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-slate-900 text-emerald-400">
              <Smartphone className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h1 className="truncate text-base font-bold tracking-tight text-slate-50 whitespace-nowrap">
                  iKIDS SERVICE
                </h1>
                <span aria-hidden="true" className="hidden text-slate-700 sm:inline">
                  ·
                </span>
                <span id="sync-badge" className={`hidden text-xs font-medium whitespace-nowrap sm:inline ${syncMeta.cls}`}>
                  {syncMeta.text}
                </span>
              </div>
              <p className="hidden truncate text-xs text-slate-400 md:block">
                Manajemen Stok, Nota Servis &amp; Laporan Keuangan
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {isOwner && (
              <button
                type="button"
                onClick={onOpenBackup}
                title="Cadangan data & akses tim"
                aria-label="Cadangan data"
                className="owner-only inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <DatabaseBackup className="h-4 w-4 text-emerald-400" />
                <span className="hidden lg:inline">Cadangan</span>
              </button>
            )}

            <button
              type="button"
              onClick={onRefreshCloud}
              disabled={syncState === 'syncing'}
              title="Muat ulang data cloud"
              aria-label="Muat ulang data cloud"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-2.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-4 w-4 ${syncState === 'syncing' ? 'animate-spin text-sky-400' : 'text-slate-300'}`} />
              <span className="hidden lg:inline">Sinkron</span>
            </button>

            <button
              id="btn-install"
              type="button"
              onClick={onInstallPwa}
              className={
                canInstallPwa
                  ? 'inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-500 px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0'
                  : 'hidden'
              }
            >
              <Download className="h-3.5 w-3.5" />
              <span>Pasang</span>
            </button>

            <div className="hidden h-5 w-px bg-slate-800 sm:block" />

            <div className="hidden max-w-[190px] text-right sm:block">
              <p id="user-role" className="text-[11px] font-semibold text-emerald-400 capitalize leading-tight">
                {role}
              </p>
              <p id="user-email" className="truncate text-xs text-slate-300 leading-tight" title={email}>
                {email}
              </p>
            </div>

            <button
              type="button"
              onClick={onLogout}
              title="Keluar dari akun"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 px-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/40 hover:bg-rose-950/40 hover:text-rose-200 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>

        {/* Navigation Tab Bar */}
        <nav
          aria-label="Navigasi utama"
          className="-mb-px flex items-center gap-1 overflow-x-auto border-t border-slate-800/70"
        >
          {TABS.filter((t) => !t.ownerOnly || isOwner).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSwitchTab(tab.id)}
                className={`relative inline-flex items-center gap-2 border-b-2 px-3.5 py-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  tab.ownerOnly ? 'owner-only ' : ''
                }${
                  active
                    ? 'border-emerald-500 text-emerald-400'
                    : 'border-transparent text-slate-400 hover:border-slate-700 hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
                {tab.id === 'dashboard' && (
                  <span
                    id="badge-kritis"
                    className={`font-mono-num text-xs font-semibold ${
                      lowStockCount > 0 ? 'text-amber-400' : 'hidden'
                    }`}
                  >
                    ({lowStockCount})
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
