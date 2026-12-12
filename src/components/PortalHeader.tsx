import {Cloud, HardDrive, Languages, Menu, ShieldCheck, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {getT} from '../js/i18n';
import type {Language} from '../types/hotspot';

interface PortalHeaderProps {
  lang: Language;
  onToggleLang: () => void;
  mode: 'cloud' | 'local';
  brandTitle: string;
  page: 'portal' | 'admin';
  onOpenSection?: (sectionId: string) => void;
}

export function PortalHeader({
  lang,
  onToggleLang,
  mode,
  brandTitle,
  page,
  onOpenSection,
}: PortalHeaderProps) {
  const t = getT(lang);
  const [now, setNow] = useState(() => new Date());
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const dateText = now.toLocaleDateString(lang === 'ar' ? 'ar-YE' : 'en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const timeText = now.toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const navItems =
    page === 'portal'
      ? [
          {id: 'section-login', label: t.cardLoginTitle},
          {id: 'section-wallets', label: t.navWallets},
          {id: 'section-packages', label: t.packagesSection},
          {id: 'section-pos', label: t.posSection},
          {id: 'section-guide', label: t.guideSection},
        ]
      : [];

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#D4AF37]/20 bg-[#070709]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Brand + Live Date/Time + Connection Status */}
        <div className="flex min-w-0 items-center gap-3">
          <a
            href={page === 'admin' ? './admin.html' : './index.html'}
            className="font-display truncate text-base font-bold tracking-tight gold-gradient-text sm:text-lg"
          >
            {brandTitle || t.brandFallback}
          </a>

          <span className="hidden h-4 w-px bg-[#D4AF37]/25 sm:inline-block" aria-hidden="true" />

          <div className="hidden items-center gap-2 text-xs text-[#C8C2B4] tabular-nums sm:flex">
            <span>{dateText}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-[#F0CF6B]">{timeText}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-[#C8C2B4]">
              {mode === 'cloud' ? (
                <Cloud className="h-3.5 w-3.5 text-[#D4AF37]" />
              ) : (
                <HardDrive className="h-3.5 w-3.5 text-[#C8C2B4]" />
              )}
              <span>{mode === 'cloud' ? t.cloudMode : t.localMode}</span>
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D4AF37]/25 bg-[#131319] px-3 py-1.5 text-xs font-semibold text-[#F5F3EE] transition-colors hover:border-[#D4AF37]/60 whitespace-nowrap"
          >
            <Languages className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span>{t.languageLabel}</span>
          </button>

          {page === 'portal' ? (
            <a
              href="./admin.html"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg gold-gradient-bg px-3.5 py-1.5 text-xs font-bold transition-transform active:scale-[0.98] whitespace-nowrap"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{t.adminPanel}</span>
            </a>
          ) : (
            <a
              href="./index.html"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg gold-gradient-bg px-3.5 py-1.5 text-xs font-bold transition-transform active:scale-[0.98] whitespace-nowrap"
            >
              <span>{t.subscriberPortal}</span>
            </a>
          )}

          {page === 'portal' && (
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={t.menu}
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#D4AF37]/25 bg-[#131319] text-[#F0CF6B] transition-colors hover:border-[#D4AF37]/60"
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Compact Mobile Date/Time & Connection Strip */}
      <div className="flex items-center justify-between border-t border-[#D4AF37]/10 px-4 py-1 text-[11px] text-[#C8C2B4] tabular-nums sm:hidden">
        <span>
          {dateText} · <span className="font-mono-num text-[#F0CF6B]">{timeText}</span>
        </span>
        <span className="inline-flex items-center gap-1">
          {mode === 'cloud' ? (
            <Cloud className="h-3 w-3 text-[#D4AF37]" />
          ) : (
            <HardDrive className="h-3 w-3 text-[#C8C2B4]" />
          )}
          <span>{mode === 'cloud' ? t.cloudMode : t.localMode}</span>
        </span>
      </div>

      {/* Dropdown Quick Menu */}
      {menuOpen && page === 'portal' && (
        <nav className="border-t border-[#D4AF37]/20 bg-[#0D0D11] px-4 py-3 sm:px-6">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSection?.(item.id);
                }}
                className="min-h-[40px] rounded-lg border border-[#D4AF37]/20 bg-[#15151C] px-3.5 py-2 text-xs font-medium text-[#F5F3EE] transition-colors hover:border-[#D4AF37]/50 hover:text-[#F0CF6B]"
              >
                {item.label}
              </button>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
