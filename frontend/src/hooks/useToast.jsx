import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'success', duration = 4000) => {
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => removeToast(id), duration);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => {
          const isError = t.type === 'error';
          const isInfo = t.type === 'info';
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-2xl px-4 py-3.5 shadow-elevated border backdrop-blur-sm transition-all duration-200 ${
                isError
                  ? 'bg-white border-poci-red/30 text-stone-800'
                  : isInfo
                  ? 'bg-white border-poci-orange/40 text-stone-800'
                  : 'bg-white border-poci-green/35 text-stone-800'
              }`}
            >
              {isError ? (
                <AlertCircle className="w-5 h-5 text-poci-red shrink-0 mt-0.5" />
              ) : isInfo ? (
                <Info className="w-5 h-5 text-poci-orange shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-poci-green shrink-0 mt-0.5" />
              )}
              <p className="text-sm font-medium leading-snug flex-1">{t.message}</p>
              <button
                onClick={() => removeToast(t.id)}
                className="text-stone-400 hover:text-stone-600 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
