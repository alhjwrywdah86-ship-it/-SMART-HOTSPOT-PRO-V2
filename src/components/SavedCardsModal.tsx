import {BookmarkPlus, History, Trash2, X} from 'lucide-react';
import {getT} from '../js/i18n';
import type {Language, SavedLocalCard} from '../types/hotspot';

interface SavedCardsModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  savedCards: SavedLocalCard[];
  currentCardNumber: string;
  onSelectCard: (cardNumber: string) => void;
  onSaveCurrent: () => void;
  onRemoveCard: (cardNumber: string) => void;
}

export function SavedCardsModal({
  open,
  onClose,
  lang,
  savedCards,
  currentCardNumber,
  onSelectCard,
  onSaveCurrent,
  onRemoveCard,
}: SavedCardsModalProps) {
  const t = getT(lang);
  if (!open) return null;

  const canSaveCurrent = /^[0-9]{8,9}$/.test(currentCardNumber.trim());

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="luxury-surface-elevated flex max-h-[82vh] w-full max-w-md flex-col rounded-t-3xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#D4AF37]/20 px-5 py-4">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-[#D4AF37]" />
            <h3 className="text-base font-bold text-[#F5F3EE]">{t.savedCardsTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#D4AF37]/20 text-[#C8C2B4] hover:border-[#D4AF37]/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {canSaveCurrent && (
            <button
              type="button"
              onClick={onSaveCurrent}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#171720] px-4 py-2.5 text-xs font-bold text-[#F0CF6B] hover:border-[#D4AF37]"
            >
              <BookmarkPlus className="h-4 w-4" />
              <span>
                {t.saveCurrentCard}: <span className="font-mono-num">{currentCardNumber}</span>
              </span>
            </button>
          )}

          {savedCards.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#8F897C]">{t.savedCardsEmpty}</p>
          ) : (
            <div className="divide-y divide-[#D4AF37]/15 rounded-xl border border-[#D4AF37]/20 bg-[#0F0F14]">
              {savedCards.map((c) => (
                <div
                  key={c.cardNumber}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCard(c.cardNumber);
                      onClose();
                    }}
                    className="min-w-0 flex-1 text-start"
                  >
                    <div className="font-mono-num text-sm font-bold text-[#F0CF6B]">
                      {c.cardNumber}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-[#C8C2B4]">
                      {[c.speedLabel, c.durationLabel].filter(Boolean).join(' · ') ||
                        new Date(c.savedAt).toLocaleDateString(lang === 'ar' ? 'ar-YE' : 'en-US')}
                    </div>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCard(c.cardNumber);
                        onClose();
                      }}
                      className="min-h-[38px] rounded-lg gold-gradient-bg px-3 py-1.5 text-xs font-bold"
                    >
                      {t.useCard}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveCard(c.cardNumber)}
                      aria-label={t.removeCard}
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-red-500/30 bg-red-950/30 text-red-300 hover:bg-red-900/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
