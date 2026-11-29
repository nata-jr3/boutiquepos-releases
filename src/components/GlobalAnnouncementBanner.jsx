import React, { useState, useEffect } from 'react';
import { useTenant } from '../context/TenantContext';
import { useLanguage } from '../context/LanguageContext';
import { Megaphone, X } from 'lucide-react';

export default function GlobalAnnouncementBanner() {
  const { activeAnnouncement } = useTenant();
  const { lang } = useLanguage();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (activeAnnouncement) {
      const dismissedId = sessionStorage.getItem('boutique_dismissed_ann_id');
      if (dismissedId === activeAnnouncement.id) {
        setDismissed(true);
      } else {
        setDismissed(false);
      }
    }
  }, [activeAnnouncement?.id]);

  if (!activeAnnouncement || !activeAnnouncement.is_active || dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('boutique_dismissed_ann_id', activeAnnouncement.id);
    } catch {}
  };

  const message =
    lang === 'am'
      ? activeAnnouncement.message_am || activeAnnouncement.message_en
      : activeAnnouncement.message_en || activeAnnouncement.message_am;

  return (
    <aside
      aria-label="System announcement"
      className="bg-gradient-to-r from-amber-500 via-boutique-600 to-amber-600 text-white px-3.5 py-2 text-xs font-bold shadow-md z-25 relative animate-in slide-in-from-top duration-300 border-b border-amber-600/40"
    >
      <div className="max-w-md mx-auto flex items-center justify-between space-x-2">
        <div className="flex items-center space-x-2 min-w-0">
          <span className="p-1 rounded-lg bg-white/20 backdrop-blur-xs shrink-0 flex items-center justify-center">
            <Megaphone className="w-3.5 h-3.5 text-amber-100" />
          </span>
          <p className="text-[11px] sm:text-xs text-white leading-tight font-extrabold truncate">
            {message}
          </p>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          className="w-5 h-5 rounded-full bg-black/20 hover:bg-black/35 text-white/90 hover:text-white flex items-center justify-center shrink-0 transition active-press ml-1"
          aria-label="Dismiss announcement"
          title="Dismiss for this session"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    </aside>
  );
}
