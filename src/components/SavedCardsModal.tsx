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
        <div className="gold-card flex items-center justify-between rounded-t-3xl border-b-2 theme-border-strong px-5 py-4 sm:rounded-t-2xl">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-[#071024]" />
            <h3 className="text-base font-extrabold text-[#071024]">{t.savedCardsTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="gold-inner-dark flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl light-gold-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {canSaveCurrent && (
            <button
              type="button"
              onClick={onSaveCurrent}
              className="gold-gradient-bg flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold"
            >
              <BookmarkPlus className="h-4 w-4" />
              <span>
                {t.saveCurrentCard}: <span className="font-mono-num">{currentCardNumber}</span>
              </span>
            </button>
          )}

          {savedCards.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#94A3B8]">{t.savedCardsEmpty}</p>
          ) : (
            <div className="space-y-2.5">
              {savedCards.map((c) => (
                <div
                  key={c.cardNumber}
                  className="gold-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectCard(c.cardNumber);
                      onClose();
                    }}
                    className="min-w-0 flex-1 text-start"
                  >
                    <div className="font-mono-num text-sm font-extrabold text-[#071024]">
                      {c.cardNumber}
                    </div>
                    <div className="mt-0.5 truncate text-xs font-semibold text-[#1E293B]">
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
                      className="gold-inner-dark min-h-[38px] rounded-xl px-3.5 py-1.5 text-xs font-bold light-gold-text"
                    >
                      {t.useCard}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveCard(c.cardNumber)}
                      aria-label={t.removeCard}
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border-2 border-red-600 bg-red-950/90 text-red-200 hover:bg-red-900"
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
