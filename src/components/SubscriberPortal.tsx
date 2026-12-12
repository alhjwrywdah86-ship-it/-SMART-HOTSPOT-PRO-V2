import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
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
  Wallet,
  Wifi,
} from 'lucide-react';
import {type FormEvent, useCallback, useEffect, useMemo, useState} from 'react';
import {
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
import {
  type AdvancedCardOptions,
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
import {WalletModal} from './WalletModal';

const HERO_BACKDROP = '/src/assets/images/hero_network_obsidian_1797084499538.jpg';
const AD_BACKDROP = '/src/assets/images/ad_banner_gold_1797084498820.jpg';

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

  // Speed dropdown options: merge network owner's packages + standard speeds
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

  // Quick search results across packages, wallets, POS, and guide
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
    return `${window.location.origin}/?net=${encodeURIComponent(network.slug)}`;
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

  return (
    <div className="flex min-h-screen flex-col bg-[#070709] text-[#F5F3EE]">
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
            <div className="h-52 animate-pulse rounded-3xl bg-[#131319]" />
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="h-96 animate-pulse rounded-3xl bg-[#131319] lg:col-span-7" />
              <div className="h-96 animate-pulse rounded-3xl bg-[#131319] lg:col-span-5" />
            </div>
          </div>
        ) : !network ? (
          /* Fresh Commercial State — Zero Hardcoded Network Data */
          <section className="luxury-surface-elevated relative overflow-hidden rounded-3xl p-8 text-center sm:p-12">
            <img
              src={HERO_BACKDROP}
              alt=""
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
            />
            <div className="relative z-10 mx-auto max-w-xl space-y-5">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#D4AF37]/40 bg-[#121218]">
                <Wifi className="h-8 w-8 text-[#D4AF37]" />
              </div>
              <h1 className="font-display text-2xl font-bold gold-gradient-text sm:text-3xl">
                {t.setupNeededTitle}
              </h1>
              <p className="text-sm leading-relaxed text-[#C8C2B4] sm:text-base">
                {t.setupNeededDesc}
              </p>
              <div className="pt-2">
                <a
                  href="/admin.html"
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
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070709] via-[#0B0B10]/85 to-[#070709]/65" />

              <div className="relative z-10 p-6 sm:p-8 lg:p-10">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-start gap-4 sm:items-center sm:gap-5">
                    {network.logoUrl ? (
                      <img
                        src={network.logoUrl}
                        alt={network.name}
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 shrink-0 rounded-2xl border border-[#D4AF37]/40 bg-[#0A0A0D] object-cover sm:h-20 sm:w-20"
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#D4AF37]/40 bg-[#121218] sm:h-20 sm:w-20">
                        <Wifi className="h-8 w-8 text-[#D4AF37]" />
                      </div>
                    )}

                    <div className="min-w-0 space-y-1.5">
                      <h1 className="font-display text-2xl font-extrabold tracking-tight gold-gradient-text sm:text-3xl lg:text-4xl">
                        {network.name}
                      </h1>
                      {network.tagline && (
                        <p className="text-sm font-medium text-[#F0CF6B] sm:text-base">
                          {network.tagline}
                        </p>
                      )}
                      {network.welcomeMessage && (
                        <p className="max-w-2xl text-xs leading-relaxed text-[#C8C2B4] sm:text-sm">
                          {network.welcomeMessage}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Multi-Tenant Switcher if >1 network exists */}
                  {availableNetworks.length > 1 && (
                    <div className="shrink-0">
                      <label className="mb-1 block text-[11px] font-semibold text-[#C8C2B4]">
                        {t.switchNetwork}
                      </label>
                      <select
                        value={network.slug}
                        onChange={(e) => handleSwitchNetwork(e.target.value)}
                        className="min-h-[42px] rounded-xl border border-[#D4AF37]/30 bg-[#0D0D12]/90 px-3 text-xs font-semibold text-[#F5F3EE] outline-none focus:border-[#D4AF37]"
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

                {/* Religious / Awareness Card */}
                {network.religiousCard && (
                  <div className="mt-6 border-t border-[#D4AF37]/20 pt-4">
                    <p className="flex items-start gap-2.5 text-xs leading-relaxed text-[#F5F3EE]/90 sm:text-sm">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" />
                      <span>{network.religiousCard}</span>
                    </p>
                  </div>
                )}
              </div>
            </section>

            {/* 2. Quick Portal Search + Continue Where You Left Off */}
            <section className="space-y-4">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 start-4 h-4 w-4 -translate-y-1/2 text-[#D4AF37]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="min-h-[48px] w-full rounded-2xl border border-[#D4AF37]/25 bg-[#111117] ps-11 pe-4 text-sm text-[#F5F3EE] placeholder-[#8F897C] outline-none transition-colors focus:border-[#D4AF37]"
                />
              </div>

              {searchResults && (
                <div className="luxury-surface rounded-2xl p-4">
                  {searchResults.length === 0 ? (
                    <p className="text-center text-xs text-[#8F897C]">{t.searchNoResults}</p>
                  ) : (
                    <div className="divide-y divide-[#D4AF37]/15">
                      {searchResults.slice(0, 8).map((res) => (
                        <button
                          key={res.id}
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            jumpToSection(res.target);
                          }}
                          className="flex w-full items-center justify-between gap-4 py-2.5 text-start transition-colors hover:text-[#F0CF6B]"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-[#F5F3EE]">
                              {res.title}
                            </div>
                            <div className="truncate text-xs text-[#C8C2B4]">{res.subtitle}</div>
                          </div>
                          <span className="shrink-0 text-[11px] font-medium text-[#D4AF37]">
                            {res.type}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Continue Where You Left Off */}
              {continueState &&
                (continueState.lastCardNumber ||
                  continueState.lastSpeed ||
                  continueState.lastSection) && (
                  <div className="luxury-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
                    <div className="flex items-center gap-2.5 text-xs font-bold text-[#F0CF6B]">
                      <RotateCcw className="h-4 w-4 text-[#D4AF37]" />
                      <span>{t.continueTitle}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {continueState.lastCardNumber && (
                        <button
                          type="button"
                          onClick={() => {
                            setCardNumber(continueState.lastCardNumber || '');
                            jumpToSection('section-login');
                          }}
                          className="min-h-[38px] rounded-xl border border-[#D4AF37]/30 bg-[#171720] px-3 py-1.5 text-xs font-semibold text-[#F5F3EE] hover:border-[#D4AF37]"
                        >
                          {t.continueResumeCard}:{' '}
                          <span className="font-mono-num text-[#F0CF6B]">
                            {continueState.lastCardNumber}
                          </span>
                        </button>
                      )}

                      {continueState.lastSpeed && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSpeed(continueState.lastSpeed || '');
                            jumpToSection('section-login');
                          }}
                          className="min-h-[38px] rounded-xl border border-[#D4AF37]/25 bg-[#14141B] px-3 py-1.5 text-xs text-[#C8C2B4] hover:text-[#F5F3EE]"
                        >
                          {t.continueResumeSpeed}: {continueState.lastSpeed}
                        </button>
                      )}

                      {continueState.lastSection && (
                        <button
                          type="button"
                          onClick={() => jumpToSection(continueState.lastSection || 'section-login')}
                          className="min-h-[38px] rounded-xl border border-[#D4AF37]/25 bg-[#14141B] px-3 py-1.5 text-xs text-[#C8C2B4] hover:text-[#F5F3EE]"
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
                      <h2 className="text-xl font-bold text-[#F5F3EE] sm:text-2xl">
                        {t.cardLoginTitle}
                      </h2>
                      <p className="mt-1 text-xs text-[#C8C2B4] sm:text-sm">
                        {t.cardLoginSubtitle}
                      </p>
                    </div>
                    <CreditCard className="h-6 w-6 shrink-0 text-[#D4AF37]" />
                  </div>

                  <form onSubmit={handleSubmitLogin} className="space-y-4">
                    {/* Card Digits Input */}
                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor="voucher-input"
                          className="text-xs font-semibold text-[#C8C2B4]"
                        >
                          {t.cardNumberLabel}
                        </label>
                        <button
                          type="button"
                          onClick={() => setSavedCardsModalOpen(true)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-bold text-[#F0CF6B] hover:underline"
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
                          className="font-mono-num min-h-[52px] flex-1 rounded-xl border border-[#D4AF37]/30 bg-[#09090D] px-4 text-center text-lg font-bold tracking-[0.18em] text-[#F0CF6B] placeholder-[#676258] outline-none transition-colors focus:border-[#D4AF37]"
                        />

                        <button
                          type="button"
                          onClick={() => setQrModalOpen(true)}
                          className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/35 bg-[#15151C] px-4 text-xs font-bold text-[#F0CF6B] transition-colors hover:border-[#D4AF37] whitespace-nowrap"
                        >
                          <QrCode className="h-4 w-4" />
                          <span>{t.qrQuickLogin}</span>
                        </button>
                      </div>
                    </div>

                    {/* Speed / Package Selector */}
                    <div>
                      <label
                        htmlFor="speed-select"
                        className="mb-2 block text-xs font-semibold text-[#C8C2B4]"
                      >
                        {t.speedSelectLabel}
                      </label>
                      <select
                        id="speed-select"
                        value={selectedSpeed}
                        onChange={(e) => handleSpeedChange(e.target.value)}
                        className="min-h-[48px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-4 text-sm font-medium text-[#F5F3EE] outline-none focus:border-[#D4AF37]"
                      >
                        {speedChoices.map((choice) => (
                          <option key={choice.value} value={choice.value}>
                            {choice.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Advanced Options Trigger + Summary */}
                    <div className="rounded-2xl border border-[#D4AF37]/15 bg-[#0D0D13] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setAdvModalOpen(true)}
                          className="inline-flex min-h-[40px] items-center gap-2 text-xs font-bold text-[#F0CF6B] hover:underline"
                        >
                          <Sliders className="h-4 w-4 text-[#D4AF37]" />
                          <span>{t.advancedOptionsBtn}</span>
                        </button>
                        <span className="text-[11px] text-[#C8C2B4]">
                          {activeAdvSummary.slice(0, 2).join(' · ')}
                        </span>
                      </div>
                    </div>

                    {/* Error Banner */}
                    {formError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-950/40 p-3.5 text-xs font-medium leading-relaxed text-red-200 sm:text-sm"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                        <span>{formError}</span>
                      </div>
                    )}

                    {/* Success Receipt */}
                    {redeemResult?.ok && redeemResult.card && (
                      <div className="space-y-3 rounded-2xl border border-emerald-500/40 bg-emerald-950/25 p-4">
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
                            <div className="text-[#A39E93]">{t.receiptCardNumber}</div>
                            <div className="font-mono-num mt-0.5 font-bold text-[#F5F3EE]">
                              {redeemResult.card.cardNumber}
                            </div>
                          </div>
                          <div>
                            <div className="text-[#A39E93]">{t.receiptSpeed}</div>
                            <div className="mt-0.5 font-semibold text-[#F0CF6B]">
                              {redeemResult.card.speedLabel}
                            </div>
                          </div>
                          <div>
                            <div className="text-[#A39E93]">{t.receiptDuration}</div>
                            <div className="mt-0.5 font-semibold text-[#F5F3EE]">
                              {redeemResult.card.durationLabel}
                            </div>
                          </div>
                          <div>
                            <div className="text-[#A39E93]">{t.receiptPrice}</div>
                            <div className="font-mono-num mt-0.5 font-bold text-[#F5F3EE]">
                              {redeemResult.card.price} {redeemResult.card.currency}
                            </div>
                          </div>
                          <div>
                            <div className="text-[#A39E93]">{t.receiptStatus}</div>
                            <div className="mt-0.5 font-bold text-emerald-300">
                              {t.receiptActive}
                            </div>
                          </div>
                        </div>

                        {/* Optional MikroTik Router Redirect Submit when running inside Hotspot Captive Flow */}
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

                    {/* Primary Submit */}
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
                      <h2 className="text-xl font-bold text-[#F5F3EE]">{t.walletHeroTitle}</h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#C8C2B4] sm:text-sm">
                        {t.walletHeroDesc}
                      </p>
                    </div>
                    <Wallet className="h-6 w-6 shrink-0 text-[#D4AF37]" />
                  </div>

                  {/* Unified Network Code */}
                  <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#0C0C11] p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-[#C8C2B4]">{t.unifiedCodeLabel}</div>
                        <div className="font-mono-num mt-1 text-2xl font-extrabold text-[#F0CF6B]">
                          {network.unifiedWalletCode || '—'}
                        </div>
                      </div>

                      {network.unifiedWalletCode && (
                        <button
                          type="button"
                          onClick={() => copyText('unified-card', network.unifiedWalletCode)}
                          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-[#171720] px-3.5 py-2 text-xs font-bold text-[#F0CF6B] hover:border-[#D4AF37]"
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

                    <div className="mt-3 border-t border-[#D4AF37]/15 pt-2.5 text-xs text-[#C8C2B4] tabular-nums">
                      <span className="font-mono-num font-bold text-[#F5F3EE]">
                        {network.wallets.length}
                      </span>{' '}
                      {t.supportedWalletsCount}
                    </div>
                  </div>

                  {/* Preview list of wallet names */}
                  {network.wallets.length > 0 && (
                    <div className="divide-y divide-[#D4AF37]/10 rounded-xl border border-[#D4AF37]/15 bg-[#0A0A0E] px-4">
                      {network.wallets.slice(0, 4).map((w) => (
                        <div
                          key={w.id}
                          className="flex items-center justify-between py-2.5 text-xs"
                        >
                          <span className="font-semibold text-[#F5F3EE]">{w.name}</span>
                          <span className="font-mono-num text-[#F0CF6B]">{w.code}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setWalletModalOpen(true)}
                  className="mt-6 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/50 bg-[#171720] px-5 text-sm font-bold text-[#F0CF6B] transition-colors hover:bg-[#D4AF37] hover:text-[#09090C]"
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
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070709]/95 via-[#0B0B10]/85 to-[#070709]/80" />
                <div className="relative z-10 flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center sm:p-7">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-[#D4AF37]">{t.offersSection}</div>
                    <p className="text-base font-bold text-[#F5F3EE] sm:text-lg">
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
                  <h2 className="text-xl font-bold text-[#F5F3EE]">{t.packagesSection}</h2>
                  <span className="font-mono-num text-xs text-[#C8C2B4]">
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
                      className="luxury-surface flex flex-col justify-between rounded-2xl p-5 text-start transition-colors hover:border-[#D4AF37]/50"
                    >
                      <div>
                        <div className="text-base font-bold text-[#F5F3EE]">{pkg.name}</div>
                        <div className="mt-1 text-xs font-medium text-[#D4AF37]">
                          {pkg.speedLabel}
                        </div>
                        {pkg.description && (
                          <p className="mt-2 text-xs leading-relaxed text-[#C8C2B4]">
                            {pkg.description}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 flex items-baseline justify-between border-t border-[#D4AF37]/15 pt-3">
                        <span className="text-xs text-[#C8C2B4]">{pkg.durationLabel}</span>
                        <span className="font-mono-num text-lg font-extrabold text-[#F0CF6B]">
                          {pkg.price} {pkg.currency}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* 6. Services Grid: POS Locations, Customer Support, Guide & Share */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* POS Locations */}
              <section
                id="section-pos"
                className="luxury-surface rounded-3xl p-6 lg:col-span-6"
              >
                <div className="mb-4 flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-[#D4AF37]" />
                  <h2 className="text-lg font-bold text-[#F5F3EE]">{t.posSection}</h2>
                </div>

                {network.posLocations.length === 0 ? (
                  <p className="text-xs text-[#8F897C]">
                    {lang === 'ar'
                      ? 'سيتم إضافة نقاط البيع من قبل مالك الشبكة قريباً.'
                      : 'Points of sale will be listed by the network owner soon.'}
                  </p>
                ) : (
                  <div className="divide-y divide-[#D4AF37]/15">
                    {network.posLocations.map((pos) => (
                      <div key={pos.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#F5F3EE]">{pos.name}</div>
                          <div className="mt-0.5 text-xs text-[#C8C2B4]">
                            {[pos.area, pos.hours].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        {pos.phone && (
                          <a
                            href={`tel:${pos.phone}`}
                            className="font-mono-num shrink-0 text-xs font-semibold text-[#F0CF6B] hover:underline"
                          >
                            {pos.phone}
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Support & Quick Share */}
              <section className="luxury-surface flex flex-col justify-between rounded-3xl p-6 lg:col-span-6">
                <div>
                  <div className="mb-4 flex items-center gap-2">
                    <Phone className="h-5 w-5 text-[#D4AF37]" />
                    <h2 className="text-lg font-bold text-[#F5F3EE]">{t.supportSection}</h2>
                  </div>

                  {network.supportPhone ? (
                    <div className="space-y-3">
                      <div className="font-mono-num text-2xl font-extrabold text-[#F0CF6B]">
                        {network.supportPhone}
                      </div>
                      <div className="flex flex-wrap gap-2.5">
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
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37]/35 bg-[#15151C] px-4 py-2 text-xs font-bold text-[#F5F3EE] hover:border-[#D4AF37]"
                        >
                          <MessageCircle className="h-4 w-4 text-[#D4AF37]" />
                          <span>{t.whatsappSupport}</span>
                        </a>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#8F897C]">
                      {lang === 'ar'
                        ? 'رقم خدمة العملاء غير مضبوط بعد.'
                        : 'Support phone number is not configured yet.'}
                    </p>
                  )}
                </div>

                {/* Quick Share */}
                <div className="mt-6 border-t border-[#D4AF37]/15 pt-4">
                  <div className="mb-2.5 flex items-center gap-2 text-xs font-bold text-[#C8C2B4]">
                    <Share2 className="h-3.5 w-3.5 text-[#D4AF37]" />
                    <span>{t.sharePortal}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => copyText('share-link', portalShareUrl)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/25 bg-[#121218] px-3.5 py-2 text-xs font-semibold text-[#F5F3EE] hover:border-[#D4AF37]"
                    >
                      {copiedKey === 'share-link' ? (
                        <Check className="h-3.5 w-3.5 text-[#D4AF37]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-[#D4AF37]" />
                      )}
                      <span>{copiedKey === 'share-link' ? t.copied : t.shareCopyLink}</span>
                    </button>

                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(`${network.name}\n${portalShareUrl}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/25 bg-[#121218] px-3.5 py-2 text-xs font-semibold text-[#F5F3EE] hover:border-[#D4AF37]"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-[#D4AF37]" />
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
                  <BookOpen className="h-5 w-5 text-[#D4AF37]" />
                  <h2 className="text-lg font-bold text-[#F5F3EE]">{t.guideSection}</h2>
                </div>
                <div className="divide-y divide-[#D4AF37]/15">
                  {network.instructions.map((item) => (
                    <div key={item.id} className="py-3.5">
                      <div className="flex items-start gap-2 text-sm font-bold text-[#F0CF6B]">
                        <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" />
                        <span>{item.question}</span>
                      </div>
                      <p className="mt-1.5 ps-6 text-xs leading-relaxed text-[#C8C2B4] sm:text-sm">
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

      {/* Interactive Modals */}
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
