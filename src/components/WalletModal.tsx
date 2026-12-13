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
        <div className="gold-card flex items-center justify-between rounded-t-3xl border-b-2 theme-border-strong px-5 py-4 sm:rounded-t-2xl">
          <div className="flex items-center gap-2.5">
            <div className="gold-inner-dark flex h-10 w-10 items-center justify-center rounded-xl">
              <Wallet className="h-5 w-5 light-gold-text" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#071024]">{t.walletModalTitle}</h3>
              <p className="text-xs font-semibold text-[#1E293B]">{t.walletModalSubtitle}</p>
            </div>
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

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {unifiedCode && (
            <div className="gold-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
              <div>
                <div className="text-xs font-bold text-[#1E293B]">{t.unifiedCodeLabel}</div>
                <div className="font-mono-num text-xl font-extrabold text-[#071024]">
                  {unifiedCode}
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyValue('unified', unifiedCode)}
                className="gold-inner-dark inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold light-gold-text"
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
            <div className="space-y-3">
              {wallets.map((w) => {
                const isExpanded = expandedId === w.id;
                return (
                  <div key={w.id} className="gold-card rounded-2xl p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <WalletIconBadge icon={w.icon} name={w.name} />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-extrabold text-[#071024]">{w.name}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-[#1E293B]">
                            <span className="font-mono-num rounded-md bg-[#071024] px-2 py-0.5 font-bold light-gold-text">
                              {w.code}
                            </span>
                            {w.note && <span className="truncate">{w.note}</span>}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copyValue(w.id, w.code)}
                          className="gold-inner-dark inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold light-gold-text"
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
                          className="gold-inner-dark inline-flex min-h-[40px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-[#F8FAFC]"
                        >
                          <span>{isExpanded ? t.hideStepsBtn : t.stepsBtn}</span>
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5 light-gold-text" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5 light-gold-text" />
                          )}
                        </button>
                      </div>
                    </div>

                    {isExpanded && w.steps.length > 0 && (
                      <ol className="gold-inner-dark mt-3 space-y-2 rounded-xl p-3.5 text-xs leading-relaxed text-[#E2E8F0]">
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
