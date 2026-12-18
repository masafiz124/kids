import React from 'react';
import { PrintTarget, ServiceOrder, StockInEntry, StockOutEntry } from '../types';
import { computeWarrantyInfo, formatNum, formatRp, formatTanggalId, formatWaktuId } from '../lib/format';

interface PrintAreasProps {
  target: PrintTarget;
  periodLabel: string;
  stockIn: StockInEntry[];
  stockOut: StockOutEntry[];
  notaOrder: ServiceOrder | null;
}

export const PrintAreas: React.FC<PrintAreasProps> = ({
  target,
  periodLabel,
  stockIn,
  stockOut,
  notaOrder,
}) => {
  const totalInQty = stockIn.reduce((s, e) => s + e.qty, 0);
  const totalInModal = stockIn.reduce((s, e) => s + e.subtotal, 0);

  const totalOutQty = stockOut.reduce((s, e) => s + e.qty, 0);
  const totalOutHpp = stockOut.reduce((s, e) => s + e.subtotalModal, 0);
  const totalOutOmzet = stockOut.reduce((s, e) => s + e.subtotalJual, 0);

  const warranty = notaOrder ? computeWarrantyInfo(notaOrder.tanggal, notaOrder.garansiHari) : null;

  return (
    <>
      {/* Print Area: Barang Masuk */}
      <div
        id="print-area-masuk"
        className={`print-only bg-white text-slate-900 ${target === 'masuk' ? 'print-active' : ''}`}
      >
        <div className="mb-4 flex items-start justify-between border-b-2 border-slate-900 pb-3">
          <div>
            <h1 className="text-xl font-bold">iKIDS SERVICE</h1>
            <p className="text-xs text-slate-600">Laporan Rekap Barang Masuk / Restock Sparepart</p>
          </div>
          <div className="text-right text-xs">
            <p className="font-semibold">Periode: {periodLabel}</p>
            <p className="text-slate-600">Dicetak: {new Date().toLocaleString('id-ID')}</p>
          </div>
        </div>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 text-left">
              <th className="border border-slate-300 px-2 py-1.5">Waktu</th>
              <th className="border border-slate-300 px-2 py-1.5">Pemasok</th>
              <th className="border border-slate-300 px-2 py-1.5">SKU</th>
              <th className="border border-slate-300 px-2 py-1.5">Barang</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Modal</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Qty</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {stockIn.map((e) => (
              <tr key={e.id}>
                <td className="border border-slate-300 px-2 py-1">{formatWaktuId(e.waktu)}</td>
                <td className="border border-slate-300 px-2 py-1">{e.pemasok}</td>
                <td className="border border-slate-300 px-2 py-1 font-mono">{e.sku}</td>
                <td className="border border-slate-300 px-2 py-1">{e.namaBarang}</td>
                <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatRp(e.modal)}</td>
                <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(e.qty)}</td>
                <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatRp(e.subtotal)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 font-bold">
              <td colSpan={5} className="border border-slate-300 px-2 py-1.5 text-right">
                TOTAL
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatNum(totalInQty)}</td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatRp(totalInModal)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Print Area: Barang Keluar */}
      <div
        id="print-area-keluar"
        className={`print-only bg-white text-slate-900 ${target === 'keluar' ? 'print-active' : ''}`}
      >
        <div className="mb-4 flex items-start justify-between border-b-2 border-slate-900 pb-3">
          <div>
            <h1 className="text-xl font-bold">iKIDS SERVICE</h1>
            <p className="text-xs text-slate-600">Laporan Rekap Barang Keluar &amp; Profit Penjualan</p>
          </div>
          <div className="text-right text-xs">
            <p className="font-semibold">Periode: {periodLabel}</p>
            <p className="text-slate-600">Dicetak: {new Date().toLocaleString('id-ID')}</p>
          </div>
        </div>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 text-left">
              <th className="border border-slate-300 px-2 py-1.5">Waktu</th>
              <th className="border border-slate-300 px-2 py-1.5">Keterangan</th>
              <th className="border border-slate-300 px-2 py-1.5">SKU</th>
              <th className="border border-slate-300 px-2 py-1.5">Barang</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Qty</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">HPP</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Omzet</th>
              <th className="border border-slate-300 px-2 py-1.5 text-right">Profit</th>
            </tr>
          </thead>
          <tbody>
            {stockOut.map((e) => (
              <tr key={e.id}>
                <td className="border border-slate-300 px-2 py-1">{formatWaktuId(e.waktu)}</td>
                <td className="border border-slate-300 px-2 py-1">{e.keterangan}</td>
                <td className="border border-slate-300 px-2 py-1 font-mono">{e.sku}</td>
                <td className="border border-slate-300 px-2 py-1">{e.namaBarang}</td>
                <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatNum(e.qty)}</td>
                <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatRp(e.subtotalModal)}</td>
                <td className="border border-slate-300 px-2 py-1 text-right font-mono">{formatRp(e.subtotalJual)}</td>
                <td className="border border-slate-300 px-2 py-1 text-right font-mono">
                  {formatRp(e.subtotalJual - e.subtotalModal)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-slate-100 font-bold">
              <td colSpan={4} className="border border-slate-300 px-2 py-1.5 text-right">
                TOTAL
              </td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatNum(totalOutQty)}</td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatRp(totalOutHpp)}</td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">{formatRp(totalOutOmzet)}</td>
              <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                {formatRp(totalOutOmzet - totalOutHpp)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Print Area: Nota Servis */}
      <div
        id="print-area-nota"
        className={`print-only bg-white text-slate-900 ${target === 'nota' ? 'print-active' : ''}`}
      >
        {notaOrder && warranty && (
          <div className="mx-auto max-w-lg border border-slate-400 p-6">
            <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
              <div>
                <h1 className="text-lg font-bold">iKIDS SERVICE</h1>
                <p className="text-xs text-slate-600">Nota Servis &amp; Bukti Garansi</p>
              </div>
              <div className="text-right text-xs">
                <p className="font-mono font-bold">{notaOrder.kode}</p>
                <p>{formatTanggalId(notaOrder.tanggal)}</p>
              </div>
            </div>

            <table className="mt-4 w-full text-xs">
              <tbody>
                <tr>
                  <td className="py-1 text-slate-600">Pelanggan</td>
                  <td className="py-1 text-right font-semibold">{notaOrder.nama}</td>
                </tr>
                <tr>
                  <td className="py-1 text-slate-600">No. WhatsApp</td>
                  <td className="py-1 text-right font-mono">{notaOrder.wa || '-'}</td>
                </tr>
                <tr>
                  <td className="py-1 text-slate-600">Tipe Perangkat</td>
                  <td className="py-1 text-right font-semibold">{notaOrder.tipeHp}</td>
                </tr>
                <tr>
                  <td className="py-1 text-slate-600">Keluhan / Kerusakan</td>
                  <td className="py-1 text-right">{notaOrder.kerusakan}</td>
                </tr>
                <tr>
                  <td className="py-1 text-slate-600">Part / Jasa</td>
                  <td className="py-1 text-right">
                    {notaOrder.partJasa} ({notaOrder.qty}x)
                  </td>
                </tr>
                <tr>
                  <td className="py-1 text-slate-600">Status Servis</td>
                  <td className="py-1 text-right font-semibold">{notaOrder.status}</td>
                </tr>
                <tr>
                  <td className="py-1 text-slate-600">Pembayaran</td>
                  <td className="py-1 text-right font-semibold">
                    {notaOrder.statusBayar} ({notaOrder.metodeBayar})
                  </td>
                </tr>
                <tr className="border-t border-slate-400 text-sm font-bold">
                  <td className="pt-2">Total Biaya</td>
                  <td className="pt-2 text-right font-mono">{formatRp(notaOrder.biaya)}</td>
                </tr>
              </tbody>
            </table>

            <div className="mt-4 border-t border-slate-300 pt-3 text-xs">
              <p className="font-semibold">
                {warranty.hasWarranty
                  ? `Garansi: ${notaOrder.garansiHari} hari (s.d. ${formatTanggalId(warranty.expiryDateStr)})`
                  : 'Garansi: Non-garansi'}
              </p>
              {notaOrder.garansiCatatan && (
                <p className="mt-1 text-[11px] text-slate-600">{notaOrder.garansiCatatan}</p>
              )}
            </div>

            <p className="mt-5 text-center text-[11px] text-slate-500">
              Terima kasih telah mempercayakan perbaikan perangkat Anda di iKIDS SERVICE.
            </p>
          </div>
        )}
      </div>
    </>
  );
};
