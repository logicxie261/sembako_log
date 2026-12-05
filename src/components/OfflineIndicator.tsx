import React from 'react';
import {RefreshCw, WifiOff} from 'lucide-react';
import {useRegisterSW} from 'virtual:pwa-register/react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        setInterval(() => {
          registration.update().catch(() => {});
        }, 60 * 60 * 1000);
      }
    },
  });

  if (isOnline && !needRefresh) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:right-auto z-40 flex flex-col gap-2 max-w-sm no-print">
      {!isOnline && (
        <div className="flex items-center gap-2.5 rounded-xl bg-amber-700 px-3.5 py-2.5 text-xs font-semibold text-white shadow-lg border border-amber-600">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Mode Offline — Data tetap aman tersimpan di perangkat ini.</span>
        </div>
      )}

      {needRefresh && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-white shadow-lg border border-slate-700">
          <span>Versi baru aplikasi tersedia.</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              className="text-slate-300 hover:text-white px-2 py-1"
            >
              Nanti
            </button>
            <button
              type="button"
              onClick={() => void updateServiceWorker(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1.5 font-semibold text-white transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Perbarui
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
