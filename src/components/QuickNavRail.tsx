import {ArrowDown, ArrowUp, CreditCard, Layers, Package, Wallet} from 'lucide-react';
import {getT} from '../js/i18n';
import type {Language} from '../types/hotspot';

interface QuickNavRailProps {
  lang: Language;
  onJump: (sectionId: string) => void;
}

export function QuickNavRail({lang, onJump}: QuickNavRailProps) {
  const t = getT(lang);
  const sidePos = lang === 'ar' ? 'left-2.5 sm:left-4' : 'right-2.5 sm:right-4';

  const scrollToTop = () => window.scrollTo({top: 0, behavior: 'smooth'});
  const scrollToBottom = () =>
    window.scrollTo({top: document.documentElement.scrollHeight, behavior: 'smooth'});

  return (
    <aside
      aria-label="Quick navigation"
      className={`no-print fixed bottom-20 ${sidePos} luxury-surface z-30 flex flex-col gap-1.5 rounded-2xl p-1.5 backdrop-blur-md`}
    >
      <button
        type="button"
        onClick={scrollToTop}
        title={t.navTop}
        className="light-gold-text flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-white/10"
      >
        <ArrowUp className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => onJump('section-login')}
        title={t.navLogin}
        className="flex h-10 w-10 items-center justify-center rounded-xl text-[#CBD5E1] transition-colors hover:bg-white/10 hover:light-gold-text"
      >
        <CreditCard className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => onJump('section-wallets')}
        title={t.navWallets}
        className="flex h-10 w-10 items-center justify-center rounded-xl text-[#CBD5E1] transition-colors hover:bg-white/10 hover:light-gold-text"
      >
        <Wallet className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => onJump('section-packages')}
        title={t.navPackages}
        className="flex h-10 w-10 items-center justify-center rounded-xl text-[#CBD5E1] transition-colors hover:bg-white/10 hover:light-gold-text"
      >
        <Package className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={() => onJump('section-pos')}
        title={t.navServices}
        className="flex h-10 w-10 items-center justify-center rounded-xl text-[#CBD5E1] transition-colors hover:bg-white/10 hover:light-gold-text"
      >
        <Layers className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={scrollToBottom}
        title={t.navBottom}
        className="light-gold-text flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-white/10"
      >
        <ArrowDown className="h-4 w-4" />
      </button>
    </aside>
  );
}
