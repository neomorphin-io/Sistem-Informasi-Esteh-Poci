import React, { useEffect } from 'react';
import { X, AlertTriangle, Inbox, RefreshCw } from 'lucide-react';

export function StatusBadge({ variant = 'neutral', children, dot = false }) {
  const styles = {
    success: 'bg-poci-green-soft text-poci-green border-poci-green/20',
    warning: 'bg-amber-50 text-amber-700 border-amber-200',
    danger: 'bg-poci-red-soft text-poci-red border-poci-red/20',
    orange: 'bg-poci-orange-soft text-poci-orange-dark border-poci-orange/25',
    brown: 'bg-poci-brown/10 text-poci-brown border-poci-brown/20',
    info: 'bg-sky-50 text-sky-700 border-sky-200',
    neutral: 'bg-stone-100 text-stone-600 border-stone-200',
  };

  const dotColors = {
    success: 'bg-poci-green',
    warning: 'bg-amber-500',
    danger: 'bg-poci-red',
    orange: 'bg-poci-orange',
    brown: 'bg-poci-brown',
    info: 'bg-sky-500',
    neutral: 'bg-stone-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${
        styles[variant] || styles.neutral
      }`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotColors[variant] || dotColors.neutral}`} />}
      {children}
    </span>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, tone = 'orange' }) {
  const tones = {
    orange: 'bg-amber-100/80 text-poci-orange-dark',
    green: 'bg-poci-green-soft text-poci-green',
    brown: 'bg-poci-brown/10 text-poci-brown',
    red: 'bg-poci-red-soft text-poci-red',
    pink: 'bg-rose-100/70 text-rose-600',
  };

  return (
    <div className="bg-white rounded-2xl p-5 shadow-card border border-stone-100 flex items-center gap-4 hover:shadow-md transition-shadow">
      {Icon && (
        <div
          className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${
            tones[tone] || tones.orange
          }`}
        >
          <Icon className="w-5 h-5" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-stone-500 truncate">{title}</p>
        <p className="text-xl sm:text-2xl font-extrabold text-stone-800 tracking-tight mt-0.5 truncate tabular-nums">
          {value}
        </p>
        {subtitle && <p className="text-[11px] text-stone-400 mt-0.5 truncate">{subtitle}</p>}
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, children, maxWidth = 'max-w-xl', footer }) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-stone-900/45 backdrop-blur-[2px]"
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`bg-white w-full ${maxWidth} max-h-[90vh] flex flex-col rounded-3xl shadow-elevated border border-stone-100 overflow-hidden animate-in fade-in zoom-in-95 duration-150`}
      >
        <div className="shrink-0 flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-stone-100">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-stone-800">{title}</h3>
            {subtitle && <p className="text-xs text-stone-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="w-8 h-8 rounded-full flex items-center justify-center text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6">{children}</div>
        {footer && (
          <div className="shrink-0 px-5 sm:px-6 py-3.5 bg-stone-50/80 border-t border-stone-100 flex items-center justify-end gap-2.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Konfirmasi Tindakan',
  message,
  confirmText = 'Ya, Lanjutkan',
  cancelText = 'Batal',
  danger = false,
  loading = false,
}) {
  if (!open) return null;
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="flex items-start gap-3.5">
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
            danger ? 'bg-poci-red-soft text-poci-red' : 'bg-poci-orange-soft text-poci-orange-dark'
          }`}
        >
          <AlertTriangle className="w-5 h-5" />
        </div>
        <p className="text-sm text-stone-600 leading-relaxed">{message}</p>
      </div>
      <div className="mt-6 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="px-4 py-2 rounded-xl text-sm font-semibold text-stone-600 hover:bg-stone-100 transition"
        >
          {cancelText}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={`px-4 py-2 rounded-xl text-sm font-semibold text-white shadow-sm transition disabled:opacity-60 ${
            danger ? 'bg-poci-red hover:bg-red-600' : 'bg-poci-brown hover:bg-poci-brown-dark'
          }`}
        >
          {loading ? 'Memproses...' : confirmText}
        </button>
      </div>
    </Modal>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title = 'Belum ada data',
  description = 'Data yang Anda cari belum tersedia.',
  action,
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4">
      <div className="w-14 h-14 rounded-2xl bg-poci-cream flex items-center justify-center text-poci-brown/60 mb-3">
        <Icon className="w-7 h-7" />
      </div>
      <h4 className="text-sm font-bold text-stone-700">{title}</h4>
      <p className="text-xs text-stone-500 max-w-sm mt-1">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="bg-white rounded-2xl border border-poci-red/25 p-8 text-center shadow-card">
      <div className="w-12 h-12 rounded-2xl bg-poci-red-soft text-poci-red flex items-center justify-center mx-auto mb-3">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h4 className="text-base font-bold text-stone-800">Gagal Memuat Data</h4>
      <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto mt-1">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-poci-brown text-white text-xs font-semibold hover:bg-poci-brown-dark transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Coba Lagi
        </button>
      )}
    </div>
  );
}

export function LoadingSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="h-12 bg-stone-200/70 rounded-xl w-full" />
      ))}
    </div>
  );
}

export function Pagination({ page, totalPages, onPageChange }) {
  if (!totalPages || totalPages <= 1) return null;

  const pages = [];
  for (let i = 1; i <= totalPages; i += 1) {
    if (i === 1 || i === totalPages || (i >= page - 1 && i <= page + 1)) {
      pages.push(i);
    }
  }

  return (
    <div className="flex items-center justify-between gap-2 pt-4 border-t border-stone-100 text-xs">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className="px-3 py-1.5 rounded-lg font-medium text-stone-600 hover:bg-stone-100 disabled:opacity-40 transition"
      >
        ← Sebelumnya
      </button>
      <div className="flex items-center gap-1">
        {pages.map((p, idx) => {
          const prev = pages[idx - 1];
          return (
            <React.Fragment key={p}>
              {prev && p - prev > 1 && <span className="px-1 text-stone-400">...</span>}
              <button
                type="button"
                onClick={() => onPageChange(p)}
                className={`w-8 h-8 rounded-lg font-bold transition ${
                  p === page
                    ? 'bg-poci-brown text-white shadow-sm'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                {p}
              </button>
            </React.Fragment>
          );
        })}
      </div>
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className="px-3 py-1.5 rounded-lg font-medium text-stone-600 hover:bg-stone-100 disabled:opacity-40 transition"
      >
        Berikutnya →
      </button>
    </div>
  );
}
