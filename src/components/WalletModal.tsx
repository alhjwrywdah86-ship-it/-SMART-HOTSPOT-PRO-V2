import {Check, ChevronDown, ChevronUp, Copy, Wallet, X} from 'lucide-react';
import {useState} from 'react';
import {getT} from '../js/i18n';
import type {Language, WalletOption} from '../types/hotspot';
import {WalletIconBadge} from './WalletIconBadge';

interface WalletModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  unifiedCode: string;
  wallets: WalletOption[];
}

export function WalletModal({open, onClose, lang, unifiedCode, wallets}: WalletModalProps) {
  const t = getT(lang);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (!open) return null;

  const copyValue = async (id: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="luxury-surface-elevated flex max-h-[88vh] w-full max-w-xl flex-col rounded-t-3xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b theme-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Wallet className="h-5 w-5 light-gold-text" />
            <div>
              <h3 className="text-base font-bold light-gold-text">{t.walletModalTitle}</h3>
              <p className="text-xs text-[#CBD5E1]">{t.walletModalSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="theme-btn-outline flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {unifiedCode && (
            <div className="flex items-center justify-between gap-3 rounded-xl border theme-border bg-[#091122]/80 px-4 py-3">
              <div>
                <div className="text-xs text-[#CBD5E1]">{t.unifiedCodeLabel}</div>
                <div className="font-mono-num light-gold-text text-lg font-bold">
                  {unifiedCode}
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyValue('unified', unifiedCode)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg gold-gradient-bg px-3.5 py-2 text-xs font-bold"
              >
                {copiedId === 'unified' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>{t.copied}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>{t.copyCode}</span>
                  </>
                )}
              </button>
            </div>
          )}

          {wallets.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#94A3B8]">{t.noWalletsConfigured}</p>
          ) : (
            <div className="divide-y theme-divider rounded-xl border theme-border bg-[#080F1E]/80">
              {wallets.map((w) => {
                const isExpanded = expandedId === w.id;
                return (
                  <div key={w.id} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <WalletIconBadge icon={w.icon} name={w.name} />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-bold text-[#F8FAFC]">{w.name}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#CBD5E1]">
                            <span className="font-mono-num light-gold-text font-semibold">
                              {w.code}
                            </span>
                            {w.note && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{w.note}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copyValue(w.id, w.code)}
                          className="theme-btn-outline inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold light-gold-text"
                        >
                          {copiedId === w.id ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>{t.copied}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>{t.copyCode}</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : w.id)}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-lg gold-gradient-bg px-3 py-1.5 text-xs font-bold"
                        >
                          <span>{isExpanded ? t.hideStepsBtn : t.stepsBtn}</span>
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {isExpanded && w.steps.length > 0 && (
                      <ol className="mt-3 space-y-1.5 border-t theme-divider pt-3 text-xs leading-relaxed text-[#CBD5E1]">
                        {w.steps.map((step, i) => (
                          <li key={i} className="flex gap-2">
                            <span className="font-mono-num light-gold-text font-bold">
                              {i + 1}.
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
