import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  HelpCircle,
  History,
  MapPin,
  MessageCircle,
  Phone,
  QrCode,
  RotateCcw,
  Search,
  Share2,
  Shield,
  Sliders,
  Sparkles,
  Star,
  Wallet,
  Wifi,
} from 'lucide-react';
import {type FormEvent, useCallback, useEffect, useMemo, useState} from 'react';
import {
  buildRelativePortalUrl,
  fetchPublicNetwork,
  getQueryParam,
  getSystemMode,
  listPublicNetworks,
  type NetworkSummary,
  parseMikroTikParams,
  redeemHotspotCard,
} from '../js/apiClient';
import {getT, STANDARD_SPEED_TIERS} from '../js/i18n';
import {
  getContinueState,
  getOrCreateDeviceId,
  getSavedCards,
  getStoredAdvancedOptions,
  getStoredLanguage,
  removeSavedCardLocally,
  saveCardLocally,
  setStoredAdvancedOptions,
  setStoredLanguage,
  updateContinueState,
} from '../js/storage';
import {applyThemeToDocument} from '../js/themeManager';
import {
  type AdvancedCardOptions,
  DEFAULT_NETWORK_THEME,
  type Language,
  type PublicNetworkConfig,
  type RedeemResult,
  type SavedLocalCard,
} from '../types/hotspot';
import {AdvancedOptionsModal} from './AdvancedOptionsModal';
import {PortalFooter} from './PortalFooter';
import {PortalHeader} from './PortalHeader';
import {QrScannerModal} from './QrScannerModal';
import {QuickNavRail} from './QuickNavRail';
import {SavedCardsModal} from './SavedCardsModal';
import {WalletIconBadge} from './WalletIconBadge';
import {WalletModal} from './WalletModal';

const HERO_BACKDROP = './src/assets/images/hero_network_obsidian_1797084499538.jpg';
const AD_BACKDROP = './src/assets/images/ad_banner_gold_1797084498820.jpg';

export function SubscriberPortal() {
  const [lang, setLang] = useState<Language>(() => getStoredLanguage());
  const t = getT(lang);

  const [mode, setMode] = useState<'cloud' | 'local'>('local');
  const [loading, setLoading] = useState(true);
  const [network, setNetwork] = useState<PublicNetworkConfig | null>(null);
  const [availableNetworks, setAvailableNetworks] = useState<NetworkSummary[]>([]);

  // Login Form state
  const [cardNumber, setCardNumber] = useState('');
  const [selectedSpeed, setSelectedSpeed] = useState('');
  const [advOptions, setAdvOptions] = useState<AdvancedCardOptions>(() =>
    getStoredAdvancedOptions(),
  );
  const [submitting, setSubmitting] = useState(false);
  const [redeemResult, setRedeemResult] = useState<RedeemResult | null>(null);
  const [formError, setFormError] = useState('');

  // Local device state
  const [savedCards, setSavedCards] = useState<SavedLocalCard[]>([]);
  const [continueState, setContinueState] = useState(() => getContinueState(''));

  // Search & copy state
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Modals
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [savedCardsModalOpen, setSavedCardsModalOpen] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [advModalOpen, setAdvModalOpen] = useState(false);

  const mikrotik = useMemo(() => parseMikroTikParams(), []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    setStoredLanguage(lang);
  }, [lang]);

  useEffect(() => {
    applyThemeToDocument(network?.theme || DEFAULT_NETWORK_THEME);
  }, [network?.theme]);

  const loadPortalData = useCallback(async (requestedSlug?: string) => {
    setLoading(true);
    const [sysMode, netList, netConfig] = await Promise.all([
      getSystemMode(),
      listPublicNetworks(),
      fetchPublicNetwork(requestedSlug),
    ]);
    setMode(sysMode);
    setAvailableNetworks(netList);
    setNetwork(netConfig);

    if (netConfig) {
      applyThemeToDocument(netConfig.theme || DEFAULT_NETWORK_THEME);
      setSavedCards(getSavedCards(netConfig.slug));
      const cont = getContinueState(netConfig.slug);
      setContinueState(cont);

      const urlCard = getQueryParam('card').replace(/\D/g, '');
      if (/^[0-9]{8,9}$/.test(urlCard)) {
        setCardNumber(urlCard);
      } else if (cont?.lastCardNumber) {
        setCardNumber(cont.lastCardNumber);
      }

      if (cont?.lastSpeed) {
        setSelectedSpeed(cont.lastSpeed);
      } else if (netConfig.packages.length > 0) {
        setSelectedSpeed(netConfig.packages[0].speedLabel);
      } else {
        setSelectedSpeed(STANDARD_SPEED_TIERS[0].ar);
      }
    } else {
      applyThemeToDocument(DEFAULT_NETWORK_THEME);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const slug = getQueryParam('net');
    void loadPortalData(slug || undefined);
  }, [loadPortalData]);

  const toggleLang = () => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));

  const jumpToSection = useCallback(
    (sectionId: string) => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({behavior: 'smooth', block: 'start'});
      }
      if (network?.slug) {
        updateContinueState(network.slug, {lastSection: sectionId});
        setContinueState(getContinueState(network.slug));
      }
    },
    [network?.slug],
  );

  const copyText = async (key: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCardInput = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '').slice(0, 9);
    setCardNumber(digitsOnly);
    setFormError('');
    setRedeemResult(null);
  };

  const handleSpeedChange = (val: string) => {
    setSelectedSpeed(val);
    if (network?.slug) {
      updateContinueState(network.slug, {lastSpeed: val});
      setContinueState(getContinueState(network.slug));
    }
  };

  const handleSaveCurrentCard = () => {
    if (!network || !/^[0-9]{8,9}$/.test(cardNumber)) return;
    const updated = saveCardLocally({
      cardNumber,
      networkSlug: network.slug,
      speedLabel: selectedSpeed,
      savedAt: new Date().toISOString(),
    });
    setSavedCards(updated);
  };

  const handleRemoveSavedCard = (num: string) => {
    if (!network) return;
    setSavedCards(removeSavedCardLocally(num, network.slug));
  };

  const handleAdvChange = (next: AdvancedCardOptions) => {
    setAdvOptions(next);
    setStoredAdvancedOptions(next);
  };

  const handleSubmitLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!network) return;

    const cleanCard = cardNumber.trim();
    if (!/^[0-9]{8,9}$/.test(cleanCard)) {
      setFormError(t.errInvalidFormat);
      setRedeemResult(null);
      return;
    }

    setSubmitting(true);
    setFormError('');
    setRedeemResult(null);

    try {
      const deviceId = getOrCreateDeviceId();
      const result = await redeemHotspotCard({
        networkSlug: network.slug,
        cardNumber: cleanCard,
        selectedSpeed,
        deviceId,
        advancedOptions: advOptions,
      });

      if (!result.ok) {
        if (result.code === 'INVALID_FORMAT') setFormError(t.errInvalidFormat);
        else if (result.code === 'ALREADY_USED') setFormError(t.errAlreadyUsed);
        else if (result.code === 'DEVICE_LOCKED') setFormError(t.errDeviceLocked);
        else if (result.code === 'NETWORK_NOT_FOUND') setFormError(t.errNetworkNotFound);
        else setFormError(t.errCardNotFound);
        setRedeemResult(result);
      } else {
        setRedeemResult(result);
        const updatedSaved = saveCardLocally({
          cardNumber: cleanCard,
          networkSlug: network.slug,
          speedLabel: result.card?.speedLabel || selectedSpeed,
          durationLabel: result.card?.durationLabel,
          price: result.card?.price,
          currency: result.card?.currency,
          savedAt: new Date().toISOString(),
        });
        setSavedCards(updatedSaved);
        updateContinueState(network.slug, {
          lastCardNumber: cleanCard,
          lastSpeed: result.card?.speedLabel || selectedSpeed,
        });
        setContinueState(getContinueState(network.slug));
      }
    } catch {
      setFormError(t.errCardNotFound);
    } finally {
      setSubmitting(false);
    }
  };

  const speedChoices = useMemo(() => {
    const custom = (network?.packages || []).map((p) => ({
      value: p.speedLabel,
      label: `${p.name} — ${p.speedLabel} (${p.price} ${p.currency})`,
    }));
    const standard = STANDARD_SPEED_TIERS.map((s) => ({
      value: lang === 'ar' ? s.ar : s.en,
      label: lang === 'ar' ? s.ar : s.en,
    }));
    const seen = new Set<string>();
    const combined: Array<{value: string; label: string}> = [];
    for (const item of [...custom, ...standard]) {
      if (!seen.has(item.value)) {
        seen.add(item.value);
        combined.push(item);
      }
    }
    return combined;
  }, [lang, network?.packages]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !network) return null;

    const results: Array<{id: string; type: string; title: string; subtitle: string; target: string}> = [];

    network.packages.forEach((p) => {
      if (
        p.name.toLowerCase().includes(q) ||
        p.speedLabel.toLowerCase().includes(q) ||
        p.durationLabel.toLowerCase().includes(q) ||
        String(p.price).includes(q)
      ) {
        results.push({
          id: `pkg-${p.id}`,
          type: t.packagesSection,
          title: p.name,
          subtitle: `${p.speedLabel} · ${p.durationLabel} · ${p.price} ${p.currency}`,
          target: 'section-packages',
        });
      }
    });

    network.wallets.forEach((w) => {
      if (w.name.toLowerCase().includes(q) || w.code.toLowerCase().includes(q)) {
        results.push({
          id: `wal-${w.id}`,
          type: t.navWallets,
          title: w.name,
          subtitle: w.code,
          target: 'section-wallets',
        });
      }
    });

    network.posLocations.forEach((pos) => {
      if (pos.name.toLowerCase().includes(q) || pos.area.toLowerCase().includes(q)) {
        results.push({
          id: `pos-${pos.id}`,
          type: t.posSection,
          title: pos.name,
          subtitle: [pos.area, pos.phone].filter(Boolean).join(' · '),
          target: 'section-pos',
        });
      }
    });

    network.instructions.forEach((g) => {
      if (g.question.toLowerCase().includes(q) || g.answer.toLowerCase().includes(q)) {
        results.push({
          id: `guide-${g.id}`,
          type: t.guideSection,
          title: g.question,
          subtitle: g.answer,
          target: 'section-guide',
        });
      }
    });

    return results;
  }, [network, searchQuery, t]);

  const portalShareUrl = useMemo(() => {
    if (typeof window === 'undefined' || !network) return '';
    return buildRelativePortalUrl(network.slug);
  }, [network]);

  const activeAdvSummary = useMemo(() => {
    const items: string[] = [];
    if (advOptions.disableUpdates) items.push(t.advDisableUpdates);
    if (advOptions.whatsappFacebookMode === 'social_only') items.push(t.advSocialOnly);
    if (advOptions.userCount !== 'default') items.push(`${advOptions.userCount} ${lang === 'ar' ? 'مستخدم' : 'Users'}`);
    if (advOptions.deviceBinding === 'bind') items.push(t.advDeviceBind);
    if (advOptions.deviceBinding === 'unbind') items.push(t.advDeviceUnbind);
    items.push(advOptions.vpnMode === 'gaming_calls' ? t.advVpnEnable : t.advVpnDisable);
    return items;
  }, [advOptions, lang, t]);

  const handleSwitchNetwork = (slug: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set('net', slug);
    window.history.replaceState({}, '', url.toString());
    void loadPortalData(slug);
  };

  const hasSupportInfo = Boolean(
    network?.supportPhone || network?.supportHours || network?.supportMessage,
  );
  const showContinueBanner = Boolean(
    network?.continueMessage ||
      (continueState &&
        (continueState.lastCardNumber ||
          continueState.lastSpeed ||
          continueState.lastSection)),
  );

  return (
    <div className="flex min-h-screen flex-col text-[#F8FAFC]">
      <PortalHeader
        lang={lang}
        onToggleLang={toggleLang}
        mode={mode}
        brandTitle={network?.name || t.brandFallback}
        page="portal"
        onOpenSection={jumpToSection}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {loading ? (
          <div className="space-y-6">
            <div className="h-52 animate-pulse rounded-3xl bg-white/5" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="h-96 animate-pulse rounded-3xl bg-white/5 lg:col-span-7" />
              <div className="h-96 animate-pulse rounded-3xl bg-white/5 lg:col-span-5" />
            </div>
          </div>
        ) : !network ? (
          /* Fresh Commercial State — Zero Hardcoded Network Data */
          <section className="luxury-surface-elevated relative overflow-hidden rounded-3xl p-8 text-center sm:p-12">
            <img
              src={HERO_BACKDROP}
              alt=""
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
            />
            <div className="relative z-10 mx-auto max-w-xl space-y-5">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border theme-border bg-[#091122]/85">
                <Wifi className="h-8 w-8 light-gold-text" />
              </div>
              <h1 className="font-display text-2xl font-bold gold-gradient-text sm:text-3xl">
                {t.setupNeededTitle}
              </h1>
              <p className="text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
                {t.setupNeededDesc}
              </p>
              <div className="pt-2">
                <a
                  href="./admin.html"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl gold-gradient-bg px-6 py-3 text-sm font-bold shadow-lg"
                >
                  <Shield className="h-4 w-4" />
                  <span>{t.goToAdmin}</span>
                </a>
              </div>
            </div>
          </section>
        ) : (
          <div className="space-y-8">
            {/* 1. Network Identity Hero & Religious / Awareness Card */}
            <section className="luxury-surface-elevated relative overflow-hidden rounded-3xl">
              <img
                src={HERO_BACKDROP}
                alt={network.name}
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, color-mix(in srgb, var(--theme-bg) 62%, transparent) 0%, color-mix(in srgb, var(--theme-bg) 88%, transparent) 60%, var(--theme-bg) 100%)',
                }}
              />

              <div className="relative z-10 p-6 sm:p-8 lg:p-10">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-start gap-4 sm:items-center sm:gap-5">
                    {network.logoUrl ? (
                      <img
                        src={network.logoUrl}
                        alt={network.name}
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 shrink-0 rounded-2xl border theme-border-strong bg-[#070B16] object-cover sm:h-20 sm:w-20"
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border theme-border-strong bg-[#0A1328]/85 sm:h-20 sm:w-20">
                        <Wifi className="h-8 w-8 light-gold-text" />
                      </div>
                    )}

                    <div className="min-w-0 space-y-1.5">
                      <h1 className="font-display text-2xl font-extrabold tracking-tight gold-gradient-text sm:text-3xl lg:text-4xl">
                        {network.name}
                      </h1>
                      {network.tagline && (
                        <p className="light-gold-text text-sm font-semibold sm:text-base">
                          {network.tagline}
                        </p>
                      )}
                      {network.welcomeMessage && (
                        <p className="max-w-2xl text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
                          {network.welcomeMessage}
                        </p>
                      )}
                    </div>
                  </div>

                  {availableNetworks.length > 1 && (
                    <div className="shrink-0">
                      <label className="mb-1 block text-[11px] font-semibold text-[#CBD5E1]">
                        {t.switchNetwork}
                      </label>
                      <select
                        value={network.slug}
                        onChange={(e) => handleSwitchNetwork(e.target.value)}
                        className="theme-input min-h-[42px] rounded-xl px-3 text-xs font-semibold"
                      >
                        {availableNetworks.map((item) => (
                          <option key={item.slug} value={item.slug}>
                            {item.name} (?net={item.slug})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {network.religiousCard && (
                  <div className="mt-6 border-t theme-divider pt-4">
                    <p className="flex items-start gap-2.5 text-xs leading-relaxed text-[#F8FAFC]/90 sm:text-sm">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 light-gold-text" />
                      <span>{network.religiousCard}</span>
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* 2. Quick Portal Search + Continue Where You Left Off */}
            <section className="space-y-4">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 start-4 h-4 w-4 -translate-y-1/2 light-gold-text" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="theme-input min-h-[48px] w-full rounded-2xl ps-11 pe-4 text-sm placeholder-[#94A3B8]"
                />
              </div>

              {searchResults && (
                <div className="luxury-surface rounded-2xl p-4">
                  {searchResults.length === 0 ? (
                    <p className="text-center text-xs text-[#94A3B8]">{t.searchNoResults}</p>
                  ) : (
                    <div className="divide-y theme-divider">
                      {searchResults.slice(0, 8).map((res) => (
                        <button
                          key={res.id}
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            jumpToSection(res.target);
                          }}
                          className="flex w-full items-center justify-between gap-4 py-2.5 text-start transition-colors hover:light-gold-text"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-[#F8FAFC]">
                              {res.title}
                            </div>
                            <div className="truncate text-xs text-[#CBD5E1]">{res.subtitle}</div>
                          </div>
                          <span className="light-gold-text shrink-0 text-[11px] font-medium">
                            {res.type}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {showContinueBanner && (
                <div className="luxury-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
                  <div className="space-y-0.5">
                    <div className="light-gold-text flex items-center gap-2 text-xs font-bold sm:text-sm">
                      <RotateCcw className="h-4 w-4" />
                      <span>{network.continueTitle || t.continueTitle}</span>
                    </div>
                    {network.continueMessage && (
                      <p className="text-xs text-[#CBD5E1]">{network.continueMessage}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {continueState?.lastCardNumber && (
                      <button
                        type="button"
                        onClick={() => {
                          setCardNumber(continueState.lastCardNumber || '');
                          jumpToSection('section-login');
                        }}
                        className="theme-btn-outline min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-semibold"
                      >
                        {t.continueResumeCard}:{' '}
                        <span className="font-mono-num light-gold-text">
                          {continueState.lastCardNumber}
                        </span>
                      </button>
                    )}

                    {continueState?.lastSpeed && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSpeed(continueState.lastSpeed || '');
                          jumpToSection('section-login');
                        }}
                        className="theme-btn-outline min-h-[38px] rounded-xl px-3 py-1.5 text-xs text-[#CBD5E1]"
                      >
                        {t.continueResumeSpeed}: {continueState.lastSpeed}
                      </button>
                    )}

                    {continueState?.lastSection && (
                      <button
                        type="button"
                        onClick={() => jumpToSection(continueState.lastSection || 'section-login')}
                        className="theme-btn-outline min-h-[38px] rounded-xl px-3 py-1.5 text-xs text-[#CBD5E1]"
                      >
                        {t.continueResumeSection}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* 3. Main Two-Column Workspace: Card Login + E-Wallet Purchase */}
            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
              {/* Card Login Form */}
              <section
                id="section-login"
                className="luxury-surface-elevated flex flex-col justify-between rounded-3xl p-6 sm:p-7 lg:col-span-7"
              >
                <div>
                  <div className="mb-5 flex items-start justify-between gap-3">
                    <div>
                      <h2 className="light-gold-text text-xl font-bold sm:text-2xl">
                        {t.cardLoginTitle}
                      </h2>
                      <p className="mt-1 text-xs text-[#CBD5E1] sm:text-sm">
                        {t.cardLoginSubtitle}
                      </p>
                    </div>
                    <CreditCard className="h-6 w-6 shrink-0 light-gold-text" />
                  </div>

                  <form onSubmit={handleSubmitLogin} className="space-y-4">
                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor="voucher-input"
                          className="text-xs font-semibold text-[#CBD5E1]"
                        >
                          {t.cardNumberLabel}
                        </label>
                        <button
                          type="button"
                          onClick={() => setSavedCardsModalOpen(true)}
                          className="light-gold-text inline-flex min-h-[36px] items-center gap-1.5 text-xs font-bold hover:underline"
                        >
                          <History className="h-3.5 w-3.5" />
                          <span>
                            {t.chooseSavedCard} ({savedCards.length})
                          </span>
                        </button>
                      </div>

                      <div className="flex flex-col gap-2.5 sm:flex-row">
                        <input
                          id="voucher-input"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={9}
                          value={cardNumber}
                          onChange={(e) => handleCardInput(e.target.value)}
                          placeholder={t.cardNumberPlaceholder}
                          className="theme-input font-mono-num light-gold-text min-h-[52px] flex-1 rounded-xl px-4 text-center text-lg font-bold tracking-[0.18em] placeholder-[#64748B]"
                        />

                        <button
                          type="button"
                          onClick={() => setQrModalOpen(true)}
                          className="theme-btn-outline light-gold-text inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold whitespace-nowrap"
                        >
                          <QrCode className="h-4 w-4" />
                          <span>{t.qrQuickLogin}</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="speed-select"
                        className="mb-2 block text-xs font-semibold text-[#CBD5E1]"
                      >
                        {t.speedSelectLabel}
                      </label>
                      <select
                        id="speed-select"
                        value={selectedSpeed}
                        onChange={(e) => handleSpeedChange(e.target.value)}
                        className="theme-input min-h-[48px] w-full rounded-xl px-4 text-sm font-medium"
                      >
                        {speedChoices.map((choice) => (
                          <option key={choice.value} value={choice.value}>
                            {choice.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="rounded-2xl border theme-border bg-[#080F1E]/75 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setAdvModalOpen(true)}
                          className="light-gold-text inline-flex min-h-[40px] items-center gap-2 text-xs font-bold hover:underline"
                        >
                          <Sliders className="h-4 w-4" />
                          <span>{t.advancedOptionsBtn}</span>
                        </button>
                        <span className="text-[11px] text-[#CBD5E1]">
                          {activeAdvSummary.slice(0, 2).join(' · ')}
                        </span>
                      </div>
                    </div>

                    {formError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 rounded-xl border border-red-500/50 bg-red-950/45 p-3.5 text-xs font-medium leading-relaxed text-red-200 sm:text-sm"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                        <span>{formError}</span>
                      </div>
                    )}

                    {redeemResult?.ok && redeemResult.card && (
                      <div className="space-y-3 rounded-2xl border border-emerald-500/45 bg-emerald-950/30 p-4">
                        <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
                          <CheckCircle2 className="h-5 w-5 shrink-0" />
                          <span>
                            {redeemResult.code === 'RECONNECTED'
                              ? t.successReconnected
                              : t.successTitle}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 border-t border-emerald-500/20 pt-3 text-xs sm:grid-cols-3">
                          <div>
                            <div className="text-[#94A3B8]">{t.receiptCardNumber}</div>
                            <div className="font-mono-num mt-0.5 font-bold text-[#F8FAFC]">
                              {redeemResult.card.cardNumber}
                            </div>
                          </div>
                          <div>
                            <div className="text-[#94A3B8]">{t.receiptSpeed}</div>
                            <div className="light-gold-text mt-0.5 font-semibold">
                              {redeemResult.card.speedLabel}
                            </div>
                          </div>
                          <div>
                            <div className="text-[#94A3B8]">{t.receiptDuration}</div>
                            <div className="mt-0.5 font-semibold text-[#F8FAFC]">
                              {redeemResult.card.durationLabel}
                            </div>
                          </div>
                          <div>
                            <div className="text-[#94A3B8]">{t.receiptPrice}</div>
                            <div className="font-mono-num mt-0.5 font-bold text-[#F8FAFC]">
                              {redeemResult.card.price} {redeemResult.card.currency}
                            </div>
                          </div>
                          <div>
                            <div className="text-[#94A3B8]">{t.receiptStatus}</div>
                            <div className="mt-0.5 font-bold text-emerald-300">
                              {t.receiptActive}
                            </div>
                          </div>
                        </div>

                        {mikrotik.linkLoginOnly && (
                          <form action={mikrotik.linkLoginOnly} method="post" className="pt-2">
                            <input type="hidden" name="username" value={redeemResult.card.cardNumber} />
                            <input type="hidden" name="password" value={redeemResult.card.password} />
                            {mikrotik.linkOrig && (
                              <input type="hidden" name="dst" value={mikrotik.linkOrig} />
                            )}
                            <button
                              type="submit"
                              className="min-h-[44px] w-full rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-500"
                            >
                              {t.connectRouterBtn}
                            </button>
                          </form>
                        )}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="min-h-[52px] w-full rounded-xl gold-gradient-bg px-6 text-sm font-extrabold tracking-wide shadow-lg transition-transform active:scale-[0.99] disabled:opacity-60 sm:text-base"
                    >
                      {submitting ? t.verifying : t.loginSubmitBtn}
                    </button>
                  </form>
                </div>
              </section>

              {/* Buy Card via E-Wallets Card */}
              <section
                id="section-wallets"
                className="luxury-surface flex flex-col justify-between rounded-3xl p-6 sm:p-7 lg:col-span-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="light-gold-text text-xl font-bold">{t.walletHeroTitle}</h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
                        {t.walletHeroDesc}
                      </p>
                    </div>
                    <Wallet className="h-6 w-6 shrink-0 light-gold-text" />
                  </div>

                  {/* Unified Network Code */}
                  <div className="rounded-2xl border theme-border bg-[#080F1E]/80 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-[#CBD5E1]">{t.unifiedCodeLabel}</div>
                        <div className="font-mono-num light-gold-text mt-1 text-2xl font-extrabold">
                          {network.unifiedWalletCode || '—'}
                        </div>
                      </div>

                      {network.unifiedWalletCode && (
                        <button
                          type="button"
                          onClick={() => copyText('unified-card', network.unifiedWalletCode)}
                          className="theme-btn-outline light-gold-text inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
                        >
                          {copiedKey === 'unified-card' ? (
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
                      )}
                    </div>

                    <div className="mt-3 border-t theme-divider pt-2.5 text-xs text-[#CBD5E1] tabular-nums">
                      <span className="font-mono-num light-gold-text font-bold">
                        {network.wallets.length}
                      </span>{' '}
                      {t.supportedWalletsCount}
                    </div>
                  </div>

                  {network.wallets.length > 0 && (
                    <div className="divide-y theme-divider rounded-xl border theme-border bg-[#080F1E]/75 px-4">
                      {network.wallets.slice(0, 4).map((w) => (
                        <div
                          key={w.id}
                          className="flex items-center justify-between gap-2 py-2.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <WalletIconBadge icon={w.icon} name={w.name} size="sm" />
                            <span className="truncate font-semibold text-[#F8FAFC]">{w.name}</span>
                          </div>
                          <span className="font-mono-num light-gold-text shrink-0 font-semibold">
                            {w.code}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setWalletModalOpen(true)}
                  className="theme-btn-outline light-gold-text mt-6 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold"
                >
                  <Wallet className="h-4 w-4" />
                  <span>{t.openWalletsBtn}</span>
                </button>
              </section>
            </div>

            {/* 4. Owner Promo Banner / Offers */}
            {network.promoBannerText && (
              <section className="luxury-surface relative overflow-hidden rounded-3xl">
                <img
                  src={AD_BACKDROP}
                  alt={t.offersSection}
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(90deg, color-mix(in srgb, var(--theme-bg) 92%, transparent) 0%, color-mix(in srgb, var(--theme-bg) 78%, transparent) 100%)',
                  }}
                />
                <div className="relative z-10 flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center sm:p-7">
                  <div className="space-y-1">
                    <div className="light-gold-text text-xs font-semibold">{t.offersSection}</div>
                    <p className="text-base font-bold text-[#F8FAFC] sm:text-lg">
                      {network.promoBannerText}
                    </p>
                  </div>
                  {network.promoBannerUrl && /^https?:\/\//i.test(network.promoBannerUrl) && (
                    <a
                      href={network.promoBannerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl gold-gradient-bg px-4 py-2 text-xs font-bold"
                    >
                      <span>{lang === 'ar' ? 'استعراض العرض' : 'View Offer'}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </section>
            )}

            {/* 5. Packages & Pricing */}
            {network.packages.length > 0 && (
              <section id="section-packages" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="light-gold-text text-xl font-bold">{t.packagesSection}</h2>
                  <span className="font-mono-num text-xs text-[#CBD5E1]">
                    {network.packages.length}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {network.packages.map((pkg) => (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => {
                        handleSpeedChange(pkg.speedLabel);
                        jumpToSection('section-login');
                      }}
                      className={`${
                        pkg.featured ? 'luxury-surface-elevated' : 'luxury-surface'
                      } flex flex-col justify-between rounded-2xl p-5 text-start transition-transform hover:-translate-y-0.5`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-base font-bold text-[#F8FAFC]">{pkg.name}</span>
                          {pkg.featured && (
                            <Star className="h-4 w-4 shrink-0 fill-current light-gold-text" />
                          )}
                        </div>
                        <div className="light-gold-text mt-1 text-xs font-semibold">
                          {pkg.speedLabel}
                        </div>
                        {pkg.description && (
                          <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                            {pkg.description}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 flex items-baseline justify-between border-t theme-divider pt-3">
                        <span className="text-xs text-[#CBD5E1]">{pkg.durationLabel}</span>
                        <span className="font-mono-num light-gold-text text-lg font-extrabold">
                          {pkg.price} {pkg.currency}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* 6. Services Grid: POS Locations, Customer Support & Quick Share */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <section
                id="section-pos"
                className="luxury-surface rounded-3xl p-6 lg:col-span-6"
              >
                <div className="mb-4 flex items-center gap-2">
                  <MapPin className="h-5 w-5 light-gold-text" />
                  <h2 className="light-gold-text text-lg font-bold">{t.posSection}</h2>
                </div>

                {network.posLocations.length === 0 ? (
                  <p className="text-xs text-[#94A3B8]">
                    {lang === 'ar'
                      ? 'يمكنك إضافة نقاط البيع المعتمدة من لوحة التحكم.'
                      : 'Authorized points of sale can be added from the Admin Console.'}
                  </p>
                ) : (
                  <div className="divide-y theme-divider">
                    {network.posLocations.map((pos) => (
                      <div key={pos.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#F8FAFC]">{pos.name}</div>
                          <div className="mt-0.5 text-xs text-[#CBD5E1]">
                            {[pos.area, pos.hours].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        {pos.phone && (
                          <a
                            href={`tel:${pos.phone}`}
                            className="font-mono-num light-gold-text shrink-0 text-xs font-semibold hover:underline"
                          >
                            {pos.phone}
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="luxury-surface flex flex-col justify-between rounded-3xl p-6 lg:col-span-6">
                <div>
                  <div className="mb-4 flex items-center gap-2">
                    <Phone className="h-5 w-5 light-gold-text" />
                    <h2 className="light-gold-text text-lg font-bold">{t.supportSection}</h2>
                  </div>

                  {hasSupportInfo ? (
                    <div className="space-y-3">
                      {network.supportPhone && (
                        <div className="font-mono-num light-gold-text text-2xl font-extrabold">
                          {network.supportPhone}
                        </div>
                      )}
                      {network.supportHours && (
                        <div className="flex items-center gap-2 text-xs text-[#CBD5E1]">
                          <Clock className="h-3.5 w-3.5 light-gold-text" />
                          <span>{network.supportHours}</span>
                        </div>
                      )}
                      {network.supportMessage && (
                        <p className="text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
                          {network.supportMessage}
                        </p>
                      )}
                      {network.supportPhone && (
                        <div className="flex flex-wrap gap-2.5 pt-1">
                          <a
                            href={`tel:${network.supportPhone}`}
                            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl gold-gradient-bg px-4 py-2 text-xs font-bold"
                          >
                            <Phone className="h-4 w-4" />
                            <span>{t.callSupport}</span>
                          </a>
                          <a
                            href={`https://wa.me/${network.supportPhone.replace(/\D/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="theme-btn-outline inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold"
                          >
                            <MessageCircle className="h-4 w-4 light-gold-text" />
                            <span>{t.whatsappSupport}</span>
                          </a>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-[#94A3B8]">
                      {lang === 'ar'
                        ? 'أضف رقم خدمة العملاء وساعات الدعم من لوحة التحكم.'
                        : 'Configure support phone and hours in the Admin Console.'}
                    </p>
                  )}
                </div>

                <div className="mt-6 border-t theme-divider pt-4">
                  <div className="mb-2.5 flex items-center gap-2 text-xs font-bold text-[#CBD5E1]">
                    <Share2 className="h-3.5 w-3.5 light-gold-text" />
                    <span>{t.sharePortal}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => copyText('share-link', portalShareUrl)}
                      className="theme-btn-outline inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                    >
                      {copiedKey === 'share-link' ? (
                        <Check className="h-3.5 w-3.5 light-gold-text" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 light-gold-text" />
                      )}
                      <span>{copiedKey === 'share-link' ? t.copied : t.shareCopyLink}</span>
                    </button>

                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(`${network.name}\n${portalShareUrl}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="theme-btn-outline inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                    >
                      <MessageCircle className="h-3.5 w-3.5 light-gold-text" />
                      <span>{t.shareWhatsApp}</span>
                    </a>
                  </div>
                </div>
              </section>
            </div>

            {/* 7. Subscription Instructions & FAQs */}
            {network.instructions.length > 0 && (
              <section id="section-guide" className="luxury-surface rounded-3xl p-6">
                <div className="mb-4 flex items-center gap-2">
                  <BookOpen className="h-5 w-5 light-gold-text" />
                  <h2 className="light-gold-text text-lg font-bold">{t.guideSection}</h2>
                </div>
                <div className="divide-y theme-divider">
                  {network.instructions.map((item) => (
                    <div key={item.id} className="py-3.5">
                      <div className="light-gold-text flex items-start gap-2 text-sm font-bold">
                        <HelpCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{item.question}</span>
                      </div>
                      <p className="mt-1.5 ps-6 text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
                        {item.answer}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>

      {network && <QuickNavRail lang={lang} onJump={jumpToSection} />}
      <PortalFooter />

      <WalletModal
        open={walletModalOpen}
        onClose={() => setWalletModalOpen(false)}
        lang={lang}
        unifiedCode={network?.unifiedWalletCode || ''}
        wallets={network?.wallets || []}
      />

      <SavedCardsModal
        open={savedCardsModalOpen}
        onClose={() => setSavedCardsModalOpen(false)}
        lang={lang}
        savedCards={savedCards}
        currentCardNumber={cardNumber}
        onSelectCard={(num) => handleCardInput(num)}
        onSaveCurrent={handleSaveCurrentCard}
        onRemoveCard={handleRemoveSavedCard}
      />

      <QrScannerModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        lang={lang}
        onDetectedCode={(code) => handleCardInput(code)}
      />

      <AdvancedOptionsModal
        open={advModalOpen}
        onClose={() => setAdvModalOpen(false)}
        lang={lang}
        options={advOptions}
        onChange={handleAdvChange}
      />
    </div>
  );
}
