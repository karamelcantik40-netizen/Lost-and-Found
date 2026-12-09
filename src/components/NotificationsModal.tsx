import React from 'react';
import { Bell, CheckCheck, Sparkles, X } from 'lucide-react';
import type { AppNotification } from '../shared/types.ts';
import { formatIndonesianDate } from './HomePage.tsx';

interface NotificationsModalProps {
  notifications: AppNotification[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onSelectNotification: (notif: AppNotification) => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  notifications,
  onClose,
  onMarkAllRead,
  onSelectNotification,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-start sm:justify-end bg-[#221D29]/45 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="scrapbook-card w-full sm:max-w-md max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-2xl p-5">
        <div className="flex items-center justify-between border-b border-[#221D29]/15 pb-3 mb-3">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-[#221D29]" />
            <h2 className="text-lg font-bold text-[#221D29]">Notifikasi</h2>
          </div>
          <div className="flex items-center gap-2">
            {notifications.some((n) => !n.isRead) && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="min-h-[36px] px-2.5 rounded-lg border border-[#221D29]/25 bg-[#FFFDF8] text-xs font-semibold inline-flex items-center gap-1"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Baca Semua
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup notifikasi"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#221D29]/25 bg-[#FFFDF8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5">
          {notifications.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#5A5266]">
              Belum ada notifikasi terbaru.
            </div>
          ) : (
            notifications.map((notif) => (
              <button
                key={notif.id}
                type="button"
                onClick={() => onSelectNotification(notif)}
                className={`w-full rounded-xl border-[1.5px] p-3.5 text-left transition-colors ${
                  notif.isRead
                    ? 'border-[#221D29]/20 bg-[#FFFDF8]'
                    : 'border-[#221D29] bg-[#FFF4C4] shadow-[2px_2px_0px_#221D29]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-[#221D29] inline-flex items-center gap-1.5">
                    {notif.type === 'possible_match' && (
                      <Sparkles className="h-3.5 w-3.5 text-[#7A1432]" />
                    )}
                    {notif.title}
                  </span>
                  <span className="font-mono-num text-[10px] text-[#5A5266] shrink-0">
                    {formatIndonesianDate(notif.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#5A5266]">{notif.body}</p>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
