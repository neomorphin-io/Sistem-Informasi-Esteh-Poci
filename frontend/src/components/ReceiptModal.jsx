import React, { useEffect } from 'react';
import { Printer, CheckCircle2, X, CupSoda } from 'lucide-react';
import { formatRupiah, formatDate, resolveAssetUrl } from '../utils/formatters';

export default function ReceiptModal({ open, onClose, transaction, settings, onNewOrder }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !transaction) return null;

  const bizName = settings?.businessName || 'ES TEH POCI NUSANTARA';
  const outletName = settings?.outletName || 'Outlet Utama';
  const address = settings?.address || '';
  const phone = settings?.phone || '';
  const headerText = settings?.receiptHeader || bizName;
  const footerText =
    settings?.receiptFooter || 'Terima kasih telah menikmati kesegaran Es Teh Poci!';
  const showLogo = settings?.showLogoOnReceipt !== false;
  const showCustomer = settings?.showCustomerOnReceipt !== false;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/50 backdrop-blur-[2px] overflow-y-auto">
      <div className="bg-white w-full max-w-md rounded-3xl shadow-elevated border border-stone-100 overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-4 bg-poci-cream/70 border-b border-stone-200/70">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-poci-green" />
            <span className="font-bold text-sm text-stone-800">Struk Transaksi Penjualan</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-stone-500 hover:bg-stone-200/60 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable thermal receipt area */}
        <div className="p-6 max-h-[70vh] overflow-y-auto bg-stone-50/50">
          <div
            id="printable-receipt"
            className="bg-white mx-auto max-w-[320px] rounded-2xl p-5 shadow-sm border border-dashed border-stone-300 font-mono text-xs text-stone-800"
          >
            <div className="text-center pb-3 border-b border-dashed border-stone-300">
              {showLogo && (
                <div className="flex justify-center mb-2">
                  {settings?.logoUrl ? (
                    <img
                      src={resolveAssetUrl(settings.logoUrl)}
                      alt="Logo"
                      className="h-12 w-12 object-contain rounded-full"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-poci-brown text-white flex items-center justify-center">
                      <CupSoda className="w-5 h-5" />
                    </div>
                  )}
                </div>
              )}
              <p className="font-bold text-sm uppercase whitespace-pre-line">{headerText}</p>
              <p className="text-[11px] text-stone-500 mt-0.5">{outletName}</p>
              {address && <p className="text-[10px] text-stone-500 mt-0.5">{address}</p>}
              {phone && <p className="text-[10px] text-stone-500">Telp: {phone}</p>}
            </div>

            <div className="py-2.5 border-b border-dashed border-stone-300 space-y-1 text-[11px] tabular-nums">
              <div className="flex justify-between">
                <span>No. Struk</span>
                <span className="font-bold">{transaction.transactionNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Tanggal</span>
                <span>{formatDate(transaction.createdAt, true)}</span>
              </div>
              <div className="flex justify-between">
                <span>Kasir</span>
                <span>{transaction.cashier?.fullName || '-'}</span>
              </div>
              {showCustomer && transaction.customer && (
                <div className="flex justify-between">
                  <span>Pelanggan</span>
                  <span>{transaction.customer.name}</span>
                </div>
              )}
              {transaction.status === 'CANCELLED' && (
                <div className="text-center bg-poci-red-soft text-poci-red font-bold py-1 rounded mt-1">
                  *** DIBATALKAN ***
                </div>
              )}
            </div>

            <div className="py-3 border-b border-dashed border-stone-300 space-y-2">
              {(transaction.details || []).map((item) => (
                <div key={item.id}>
                  <div className="font-bold text-stone-800">
                    {item.productNameSnapshot}
                    {item.variantNameSnapshot ? ` (${item.variantNameSnapshot})` : ''}
                  </div>
                  {item.notes && (
                    <div className="text-[10px] text-stone-500 italic">* {item.notes}</div>
                  )}
                  <div className="flex justify-between text-[11px] text-stone-600 mt-0.5">
                    <span>
                      {item.quantity} x {formatRupiah(item.unitPriceSnapshot)}
                    </span>
                    <span className="font-semibold text-stone-800">
                      {formatRupiah(item.subtotal)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="py-2.5 border-b border-dashed border-stone-300 space-y-1 text-[11px] tabular-nums">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatRupiah(transaction.subtotal)}</span>
              </div>
              {Number(transaction.discountAmount) > 0 && (
                <div className="flex justify-between text-poci-green">
                  <span>Diskon</span>
                  <span>-{formatRupiah(transaction.discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm pt-1 text-stone-900">
                <span>TOTAL</span>
                <span>{formatRupiah(transaction.totalAmount)}</span>
              </div>
              <div className="flex justify-between pt-1">
                <span>Metode Bayar</span>
                <span className="font-semibold">
                  {transaction.paymentMethod === 'CASH' ? 'Tunai' : 'QRIS'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Uang Diterima</span>
                <span>{formatRupiah(transaction.amountPaid)}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span>Kembalian</span>
                <span>{formatRupiah(transaction.changeAmount)}</span>
              </div>
            </div>

            <div className="pt-3 text-center text-[10px] text-stone-500 whitespace-pre-line">
              {footerText}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-white border-t border-stone-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-poci-brown/25 text-poci-brown text-xs font-bold hover:bg-poci-cream transition"
          >
            <Printer className="w-4 h-4" />
            Cetak Struk
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onNewOrder) onNewOrder();
            }}
            className="px-5 py-2.5 rounded-xl bg-poci-orange hover:bg-poci-orange-dark text-white text-xs font-bold shadow-sm transition"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
}
