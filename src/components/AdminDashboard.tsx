import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  BookOpen,
  Check,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  ImagePlus,
  Layers,
  Lock,
  LogOut,
  MapPin,
  Palette,
  Pencil,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import {type ChangeEvent, type FormEvent, useCallback, useEffect, useMemo, useState} from 'react';
import {
  adminBulkDeleteCards,
  adminDeleteCard,
  adminFetchDashboard,
  adminGenerateCards,
  adminLoginNetwork,
  adminRegisterNetwork,
  adminUpdateNetwork,
  buildRelativePortalUrl,
  getSystemMode,
} from '../js/apiClient';
import {STANDARD_SPEED_TIERS} from '../js/i18n';
import {buildCleanResetPatch, buildDefaultTemplatePatch} from '../js/starterTemplate';
import {getStoredLanguage, setStoredLanguage} from '../js/storage';
import {applyThemeToDocument, resolveEffectiveTheme} from '../js/themeManager';
import {
  type BorderPreset,
  DEFAULT_NETWORK_THEME,
  type GuideItem,
  type HotspotCard,
  type InternetPackage,
  type Language,
  type NetworkStats,
  type NetworkThemeConfig,
  type PosLocation,
  type PublicNetworkConfig,
  type SalesLog,
  type WalletOption,
} from '../types/hotspot';
import {PortalFooter} from './PortalFooter';
import {PortalHeader} from './PortalHeader';
import {WALLET_ICON_PRESETS, WalletIconBadge} from './WalletIconBadge';

type AdminTab =
  | 'overview'
  | 'identity'
  | 'wallets'
  | 'packages'
  | 'pos'
  | 'features'
  | 'cards'
  | 'integrations';

const BG_PRESETS = [
  {id: 'royal-navy', labelAr: 'كحلي داكن مريح (افتراضي)', labelEn: 'Deep Navy (Default)', bg: '#0A1120', surface: '#111D38'},
  {id: 'charcoal', labelAr: 'فحمي أنيق', labelEn: 'Charcoal Slate', bg: '#111827', surface: '#1E293B'},
  {id: 'indigo', labelAr: 'نيلي ليلي', labelEn: 'Midnight Indigo', bg: '#13112E', surface: '#1F1B4B'},
  {id: 'obsidian', labelAr: 'داكن عميق', labelEn: 'Deep Dark', bg: '#070B16', surface: '#10182C'},
];

const GOLD_PRESETS = [
  {id: 'satin-gold', labelAr: 'ذهبي دافئ مريح (افتراضي)', labelEn: 'Warm Satin Gold (Default)', hex: '#E5B84B'},
  {id: 'luminous', labelAr: 'ذهبي فاتح مشرق', labelEn: 'Luminous Light Gold', hex: '#F0D27A'},
  {id: 'amber-gold', labelAr: 'ذهبي غني متوازن', labelEn: 'Rich Amber Gold', hex: '#D49B2A'},
  {id: 'champagne', labelAr: 'ذهبي شامبين ناعم', labelEn: 'Soft Champagne Gold', hex: '#E6C973'},
];

export function AdminDashboard() {
  const [lang, setLang] = useState<Language>(() => getStoredLanguage());
  const isAr = lang === 'ar';
  const [mode, setMode] = useState<'cloud' | 'local'>('local');

  // Auth held strictly in memory
  const [token, setToken] = useState<string>('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');
  const [authSlug, setAuthSlug] = useState('');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [network, setNetwork] = useState<PublicNetworkConfig | null>(null);
  const [ownerEmail, setOwnerEmail] = useState('');
  const [stats, setStats] = useState<NetworkStats>({
    totalCards: 0,
    availableCards: 0,
    usedCards: 0,
    totalSales: 0,
    currency: 'ريال',
  });
  const [cards, setCards] = useState<HotspotCard[]>([]);
  const [logs, setLogs] = useState<SalesLog[]>([]);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  // Card Generator State
  const [genCount, setGenCount] = useState(20);
  const [genDigits, setGenDigits] = useState<8 | 9>(8);
  const [genSpeed, setGenSpeed] = useState(STANDARD_SPEED_TIERS[3].ar);
  const [genDuration, setGenDuration] = useState('يوم كامل (24 ساعة)');
  const [genPrice, setGenPrice] = useState(200);
  const [genCurrency, setGenCurrency] = useState('ريال');
  const [genBatchName, setGenBatchName] = useState('');
  const [genIncludePin, setGenIncludePin] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Cards Table Filter
  const [cardSearch, setCardSearch] = useState('');
  const [cardStatusFilter, setCardStatusFilter] = useState<'all' | 'available' | 'used'>('all');

  // Wallet Draft & Edit State
  const [editingWalletId, setEditingWalletId] = useState<string | null>(null);
  const [walletName, setWalletName] = useState('');
  const [walletCode, setWalletCode] = useState('');
  const [walletIcon, setWalletIcon] = useState('wallet');
  const [walletNote, setWalletNote] = useState('');
  const [walletSteps, setWalletSteps] = useState('');

  // Package Draft & Edit State
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pkgName, setPkgName] = useState('');
  const [pkgSpeed, setPkgSpeed] = useState(STANDARD_SPEED_TIERS[3].ar);
  const [pkgCustomSpeedMode, setPkgCustomSpeedMode] = useState(false);
  const [pkgDuration, setPkgDuration] = useState('');
  const [pkgPrice, setPkgPrice] = useState(200);
  const [pkgCurrency, setPkgCurrency] = useState('ريال');
  const [pkgDesc, setPkgDesc] = useState('');
  const [pkgFeatured, setPkgFeatured] = useState(false);

  // POS Draft & Edit State
  const [editingPosId, setEditingPosId] = useState<string | null>(null);
  const [posName, setPosName] = useState('');
  const [posArea, setPosArea] = useState('');
  const [posPhone, setPosPhone] = useState('');
  const [posHours, setPosHours] = useState('');

  // Guide Draft & Edit State
  const [editingGuideId, setEditingGuideId] = useState<string | null>(null);
  const [guideQ, setGuideQ] = useState('');
  const [guideA, setGuideA] = useState('');

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isAr ? 'rtl' : 'ltr';
    setStoredLanguage(lang);
  }, [isAr, lang]);

  useEffect(() => {
    void getSystemMode().then(setMode);
  }, []);

  useEffect(() => {
    applyThemeToDocument(network?.theme || DEFAULT_NETWORK_THEME);
  }, [network?.theme]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2800);
  };

  const refreshDashboard = useCallback(async (authToken: string) => {
    const data = await adminFetchDashboard(authToken);
    setNetwork(data.network);
    setOwnerEmail(data.ownerEmail);
    setStats(data.stats);
    setCards(data.cards);
    setLogs(data.logs);
  }, []);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const cleanSlug = authSlug.trim().toLowerCase();
      const res =
        authMode === 'register'
          ? await adminRegisterNetwork({
              slug: cleanSlug,
              name: authName.trim(),
              ownerEmail: authEmail.trim(),
              password: authPassword,
            })
          : await adminLoginNetwork({
              slug: cleanSlug,
              password: authPassword,
            });

      setToken(res.token);
      await refreshDashboard(res.token);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'ERROR';
      if (code === 'INVALID_SLUG') {
        setAuthError(
          isAr
            ? 'معرّف الشبكة يجب أن يكون بالإنجليزية وبدون مسافات (2-40 حرفاً).'
            : 'Network slug must be 2-40 English alphanumeric characters without spaces.',
        );
      } else if (code === 'SLUG_TAKEN') {
        setAuthError(
          isAr ? 'معرّف الشبكة مستخدم مسبقاً، اختر معرّفاً آخر.' : 'This network slug is already taken.',
        );
      } else if (code === 'WEAK_PASSWORD') {
        setAuthError(
          isAr ? 'كلمة المرور يجب أن لا تقل عن 6 أحرف.' : 'Password must be at least 6 characters.',
        );
      } else {
        setAuthError(
          isAr
            ? 'بيانات الدخول غير صحيحة أو تعذر الاتصال بالخادم.'
            : 'Invalid credentials or unable to reach server.',
        );
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveNetwork = async (override?: Partial<PublicNetworkConfig>) => {
    if (!token || !network) return;
    setSaving(true);
    try {
      const payload = override ? {...network, ...override} : network;
      const updated = await adminUpdateNetwork(token, payload);
      setNetwork(updated);
      showToast(isAr ? 'تم حفظ التغييرات وتحديث البوابة فوراً' : 'Changes saved and synced');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error';
      showToast(
        msg === 'SLUG_TAKEN'
          ? isAr
            ? 'معرّف الشبكة محجوز'
            : 'Slug already taken'
          : isAr
            ? 'تعذر حفظ الإعدادات'
            : 'Failed to save settings',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !network) return;
    if (file.size > 1_500_000) {
      showToast(isAr ? 'حجم الشعار كبير جداً (الحد 1.5MB)' : 'Logo file too large (max 1.5MB)');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNetwork({...network, logoUrl: reader.result});
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleWalletIconUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 600_000) {
      showToast(isAr ? 'حجم الأيقونة كبير جداً (الحد 600KB)' : 'Icon too large (max 600KB)');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setWalletIcon(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const applyStarterTemplate = async () => {
    if (!network || !token) return;
    const patch = buildDefaultTemplatePatch(isAr);
    await handleSaveNetwork({
      tagline: network.tagline || patch.tagline,
      welcomeMessage: network.welcomeMessage || patch.welcomeMessage,
      religiousCard: network.religiousCard || patch.religiousCard,
      continueTitle: network.continueTitle || patch.continueTitle,
      continueMessage: network.continueMessage || patch.continueMessage,
      supportPhone: network.supportPhone || patch.supportPhone,
      supportHours: network.supportHours || patch.supportHours,
      supportMessage: network.supportMessage || patch.supportMessage,
      promoBannerText: network.promoBannerText || patch.promoBannerText,
      unifiedWalletCode: network.unifiedWalletCode || patch.unifiedWalletCode,
      theme: network.theme || patch.theme,
      wallets: network.wallets.length > 0 ? network.wallets : patch.wallets,
      packages: network.packages.length > 0 ? network.packages : patch.packages,
      posLocations: network.posLocations.length > 0 ? network.posLocations : patch.posLocations,
      instructions: network.instructions.length > 0 ? network.instructions : patch.instructions,
    });
  };

  const confirmResetToDefault = async (resetMode: 'theme_only' | 'clean_all') => {
    if (!network || !token) return;
    setResetConfirmOpen(false);
    if (resetMode === 'theme_only') {
      await handleSaveNetwork({theme: {...DEFAULT_NETWORK_THEME}});
      showToast(
        isAr
          ? 'تمت استعادة الألوان والحواف الافتراضية المريحة للعين بنجاح'
          : 'Default eye-friendly colors & borders restored',
      );
      return;
    }

    await handleSaveNetwork(buildCleanResetPatch());
    showToast(
      isAr
        ? 'تم تفريغ المحتوى وإعادة البوابة للوضع الافتراضي النظيف بنجاح'
        : 'Portal data cleared and restored to clean default state',
    );
  };

  const effectiveTheme = useMemo(
    () => resolveEffectiveTheme(network?.theme),
    [network?.theme],
  );

  const updateThemeField = (patch: Partial<NetworkThemeConfig>) => {
    if (!network) return;
    const merged: NetworkThemeConfig = {
      ...effectiveTheme,
      ...patch,
    };
    if (patch.borderPreset === 'blue') merged.borderColor = '#3B82F6';
    else if (patch.borderPreset === 'red') merged.borderColor = '#EF4444';
    setNetwork({...network, theme: merged});
  };

  // Wallet CRUD + Reorder
  const resetWalletForm = () => {
    setEditingWalletId(null);
    setWalletName('');
    setWalletCode('');
    setWalletIcon('wallet');
    setWalletNote('');
    setWalletSteps('');
  };

  const handleSaveWalletDraft = async () => {
    if (!network) return;
    if (!walletName.trim() || !walletCode.trim()) {
      showToast(
        isAr
          ? 'يرجى كتابة اسم المحفظة والكود الخاص بها أولاً'
          : 'Please enter both wallet name and merchant code',
      );
      return;
    }
    const steps = walletSteps
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const entry: WalletOption = {
      id: editingWalletId || crypto.randomUUID(),
      name: walletName.trim(),
      code: walletCode.trim(),
      icon: walletIcon || 'wallet',
      note: walletNote.trim(),
      steps,
    };

    const nextWallets = editingWalletId
      ? network.wallets.map((w) => (w.id === editingWalletId ? entry : w))
      : [...network.wallets, entry];

    resetWalletForm();
    await handleSaveNetwork({wallets: nextWallets});
  };

  const startEditWallet = (w: WalletOption) => {
    setEditingWalletId(w.id);
    setWalletName(w.name);
    setWalletCode(w.code);
    setWalletIcon(w.icon || 'wallet');
    setWalletNote(w.note || '');
    setWalletSteps(w.steps.join('\n'));
  };

  const moveWallet = async (index: number, direction: -1 | 1) => {
    if (!network) return;
    const target = index + direction;
    if (target < 0 || target >= network.wallets.length) return;
    const next = [...network.wallets];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    await handleSaveNetwork({wallets: next});
  };

  // Package CRUD
  const resetPkgForm = () => {
    setEditingPkgId(null);
    setPkgName('');
    setPkgSpeed(STANDARD_SPEED_TIERS[3].ar);
    setPkgCustomSpeedMode(false);
    setPkgDuration('');
    setPkgPrice(200);
    setPkgCurrency('ريال');
    setPkgDesc('');
    setPkgFeatured(false);
  };

  const handleSavePkgDraft = async () => {
    if (!network) return;
    if (!pkgName.trim() || !pkgDuration.trim() || !pkgSpeed.trim()) {
      showToast(
        isAr
          ? 'يرجى إدخال اسم الباقة والسرعة والمدة أولاً'
          : 'Please enter package name, speed, and duration',
      );
      return;
    }
    const entry: InternetPackage = {
      id: editingPkgId || crypto.randomUUID(),
      name: pkgName.trim(),
      speedLabel: pkgSpeed.trim(),
      durationLabel: pkgDuration.trim(),
      price: Number(pkgPrice) || 0,
      currency: pkgCurrency.trim() || 'ريال',
      description: pkgDesc.trim(),
      featured: pkgFeatured,
    };
    const nextPackages = editingPkgId
      ? network.packages.map((p) => (p.id === editingPkgId ? entry : p))
      : [...network.packages, entry];

    resetPkgForm();
    await handleSaveNetwork({packages: nextPackages});
  };

  const startEditPkg = (p: InternetPackage) => {
    const isStandardSpeed = STANDARD_SPEED_TIERS.some(
      (s) => s.ar === p.speedLabel || s.en === p.speedLabel,
    );
    setEditingPkgId(p.id);
    setPkgName(p.name);
    setPkgSpeed(p.speedLabel);
    setPkgCustomSpeedMode(!isStandardSpeed);
    setPkgDuration(p.durationLabel);
    setPkgPrice(p.price);
    setPkgCurrency(p.currency);
    setPkgDesc(p.description || '');
    setPkgFeatured(Boolean(p.featured));
  };

  // POS CRUD
  const resetPosForm = () => {
    setEditingPosId(null);
    setPosName('');
    setPosArea('');
    setPosPhone('');
    setPosHours('');
  };

  const handleSavePosDraft = async () => {
    if (!network) return;
    if (!posName.trim()) {
      showToast(isAr ? 'يرجى إدخال اسم نقطة البيع أولاً' : 'Please enter point of sale name');
      return;
    }
    const entry: PosLocation = {
      id: editingPosId || crypto.randomUUID(),
      name: posName.trim(),
      area: posArea.trim(),
      phone: posPhone.trim(),
      hours: posHours.trim(),
    };
    const nextPos = editingPosId
      ? network.posLocations.map((p) => (p.id === editingPosId ? entry : p))
      : [...network.posLocations, entry];

    resetPosForm();
    await handleSaveNetwork({posLocations: nextPos});
  };

  const startEditPos = (p: PosLocation) => {
    setEditingPosId(p.id);
    setPosName(p.name);
    setPosArea(p.area);
    setPosPhone(p.phone || '');
    setPosHours(p.hours || '');
  };

  // Guide CRUD
  const resetGuideForm = () => {
    setEditingGuideId(null);
    setGuideQ('');
    setGuideA('');
  };

  const handleSaveGuideDraft = async () => {
    if (!network) return;
    if (!guideQ.trim() || !guideA.trim()) {
      showToast(isAr ? 'يرجى إدخال السؤال والشرح أولاً' : 'Please enter question and answer');
      return;
    }
    const entry: GuideItem = {
      id: editingGuideId || crypto.randomUUID(),
      question: guideQ.trim(),
      answer: guideA.trim(),
    };
    const nextGuide = editingGuideId
      ? network.instructions.map((g) => (g.id === editingGuideId ? entry : g))
      : [...network.instructions, entry];

    resetGuideForm();
    await handleSaveNetwork({instructions: nextGuide});
  };

  const startEditGuide = (g: GuideItem) => {
    setEditingGuideId(g.id);
    setGuideQ(g.question);
    setGuideA(g.answer);
  };

  // Voucher Batch Generator
  const handleGenerateBatch = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setGenerating(true);
    try {
      await adminGenerateCards(token, {
        count: genCount,
        digits: genDigits,
        speedLabel: genSpeed,
        durationLabel: genDuration,
        price: genPrice,
        currency: genCurrency,
        batchName: genBatchName,
        includePassword: genIncludePin,
      });
      await refreshDashboard(token);
      showToast(
        isAr ? `تم توليد ${genCount} كرت بنجاح` : `Generated ${genCount} vouchers successfully`,
      );
    } catch {
      showToast(isAr ? 'تأكد من أن العدد بين 1 و 500' : 'Count must be between 1 and 500');
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteCard = async (id: string) => {
    if (!token) return;
    await adminDeleteCard(token, id);
    await refreshDashboard(token);
  };

  const handleBulkDelete = async (status: 'used' | 'available') => {
    if (!token) return;
    const deleted = await adminBulkDeleteCards(token, status);
    await refreshDashboard(token);
    showToast(isAr ? `تم حذف ${deleted} كرت` : `Deleted ${deleted} cards`);
  };

  const filteredCards = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    return cards.filter((c) => {
      if (cardStatusFilter !== 'all' && c.status !== cardStatusFilter) return false;
      if (!q) return true;
      return (
        c.cardNumber.includes(q) ||
        c.speedLabel.toLowerCase().includes(q) ||
        (c.batchName || '').toLowerCase().includes(q)
      );
    });
  }, [cardSearch, cardStatusFilter, cards]);

  const exportCsv = () => {
    const headers = [
      'CardNumber',
      'Password',
      'Speed',
      'Duration',
      'Price',
      'Currency',
      'Status',
      'Batch',
      'CreatedAt',
      'UsedAt',
    ];
    const rows = filteredCards.map((c) => [
      c.cardNumber,
      c.password,
      `"${c.speedLabel.replace(/"/g, '""')}"`,
      `"${c.durationLabel.replace(/"/g, '""')}"`,
      c.price,
      `"${c.currency}"`,
      c.status,
      `"${(c.batchName || '').replace(/"/g, '""')}"`,
      c.createdAt,
      c.usedAt || '',
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${network?.slug || 'hotspot'}-cards.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const subscriberUrl = useMemo(() => {
    if (typeof window === 'undefined' || !network) return '';
    return buildRelativePortalUrl(network.slug);
  }, [network]);

  const copyValue = async (id: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex min-h-screen flex-col text-[#F8FAFC]">
      <PortalHeader
        lang={lang}
        onToggleLang={() => setLang((p) => (p === 'ar' ? 'en' : 'ar'))}
        mode={mode}
        brandTitle={network ? `${network.name} · Admin` : 'SMART HOTSPOT PRO · Admin'}
        page="admin"
      />

      {toast && (
        <div className="no-print fixed bottom-6 end-6 z-50 rounded-xl border theme-border-strong bg-[#0A1328] px-4 py-3 text-xs font-bold light-gold-text shadow-2xl">
          {toast}
        </div>
      )}

      {/* Print-Only Voucher Sheet */}
      {network && (
        <div className="hidden print-only">
          <div className="mb-3 border-b border-black pb-2 text-center">
            <h2 className="text-lg font-bold">{network.name}</h2>
            <p className="text-xs">
              {subscriberUrl} · {network.supportPhone}
            </p>
          </div>
          <div className="voucher-print-grid">
            {filteredCards.slice(0, 120).map((c) => (
              <div key={c.id} className="voucher-print-item">
                <div className="text-[11px] font-bold">{network.name}</div>
                <div className="my-1 font-mono text-base font-extrabold tracking-wider">
                  {c.cardNumber}
                </div>
                {c.password && c.password !== c.cardNumber && (
                  <div className="text-[10px]">PIN: {c.password}</div>
                )}
                <div className="text-[10px]">
                  {c.speedLabel} · {c.durationLabel}
                </div>
                <div className="mt-0.5 text-[11px] font-bold">
                  {c.price} {c.currency}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <main className="no-print mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {!token || !network ? (
          /* Multi-Tenant Owner Auth Screen */
          <div className="mx-auto max-w-md">
            <div className="luxury-surface-elevated rounded-3xl p-6 sm:p-8">
              <div className="mb-6 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border theme-border bg-[#091122]/85">
                  <ShieldCheck className="h-6 w-6 light-gold-text" />
                </div>
                <h1 className="font-display text-xl font-bold gold-gradient-text sm:text-2xl">
                  {isAr ? 'لوحة تحكم مالك الشبكة' : 'Network Owner Console'}
                </h1>
                <p className="mt-1 text-xs text-[#CBD5E1]">
                  {isAr
                    ? 'عزل كامل للبيانات لكل شبكة (Multi-Tenant)'
                    : 'Strict multi-tenant isolation per network'}
                </p>
              </div>

              <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border theme-border bg-[#080F1E]/85 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError('');
                  }}
                  className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                    authMode === 'register'
                      ? 'gold-gradient-bg'
                      : 'text-[#CBD5E1] hover:text-[#F8FAFC]'
                  }`}
                >
                  {isAr ? 'إنشاء شبكة جديدة' : 'Create Network'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError('');
                  }}
                  className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                    authMode === 'login'
                      ? 'gold-gradient-bg'
                      : 'text-[#CBD5E1] hover:text-[#F8FAFC]'
                  }`}
                >
                  {isAr ? 'دخول شبكة قائمة' : 'Owner Sign In'}
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                    {isAr
                      ? 'معرّف الشبكة (إنجليزي بدون مسافات، مثال: my_net)'
                      : 'Network Slug (English, no spaces, e.g. my_net)'}
                  </label>
                  <input
                    type="text"
                    required
                    value={authSlug}
                    onChange={(e) => setAuthSlug(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                    placeholder="my_network"
                    className="theme-input font-mono-num light-gold-text min-h-[46px] w-full rounded-xl px-3.5 text-sm"
                  />
                </div>

                {authMode === 'register' && (
                  <>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                        {isAr ? 'اسم الشبكة التجاري' : 'Commercial Network Name'}
                      </label>
                      <input
                        type="text"
                        required
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        placeholder={isAr ? 'اكتب اسم شبكتك هنا' : 'Enter your network name'}
                        className="theme-input min-h-[46px] w-full rounded-xl px-3.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                        {isAr ? 'البريد الإلكتروني للمالك' : 'Owner Email'}
                      </label>
                      <input
                        type="email"
                        required
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="owner@example.com"
                        className="theme-input min-h-[46px] w-full rounded-xl px-3.5 text-sm"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                    {isAr ? 'كلمة المرور' : 'Password'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="••••••"
                    className="theme-input min-h-[46px] w-full rounded-xl px-3.5 text-sm"
                  />
                </div>

                {authError && (
                  <div className="rounded-xl border border-red-500/45 bg-red-950/40 p-3 text-xs text-red-200">
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl gold-gradient-bg text-sm font-bold disabled:opacity-60"
                >
                  {authMode === 'register' ? (
                    <UserPlus className="h-4 w-4" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                  <span>
                    {authLoading
                      ? isAr
                        ? 'جاري المعالجة...'
                        : 'Processing...'
                      : authMode === 'register'
                        ? isAr
                          ? 'إنشاء الشبكة وفتح اللوحة'
                          : 'Create Network & Open Console'
                        : isAr
                          ? 'تسجيل الدخول للوحة'
                          : 'Sign In to Console'}
                  </span>
                </button>
              </form>
            </div>
          </div>
        ) : (
          /* Authenticated Multi-Tenant Console */
          <div className="space-y-6">
            {/* Console Sub-bar */}
            <div className="gold-card flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
              <div>
                <div className="flex items-center gap-2 text-base font-extrabold light-gold-text">
                  <span>{network.name}</span>
                  <span className="text-[#CBD5E1]/60">·</span>
                  <span className="font-mono-num rounded-md border theme-border bg-[#070E1D] px-2 py-0.5 text-xs light-gold-text">
                    ?net={network.slug}
                  </span>
                </div>
                <div className="mt-1 text-xs font-semibold text-[#CBD5E1]">{ownerEmail}</div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={applyStarterTemplate}
                  className="gold-inner-dark light-gold-text inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{isAr ? 'تعبئة قوالب البداية' : 'Load Starter Template'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setResetConfirmOpen(true)}
                  className="gold-inner-dark inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-[#F8FAFC]"
                >
                  <RotateCcw className="h-3.5 w-3.5 light-gold-text" />
                  <span>{isAr ? 'العودة للوضع الافتراضي' : 'Reset to Default'}</span>
                </button>

                <a
                  href={`./index.html?net=${encodeURIComponent(network.slug)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gold-inner-dark inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-[#F8FAFC]"
                >
                  <ExternalLink className="h-3.5 w-3.5 light-gold-text" />
                  <span>{isAr ? 'معاينة بوابة المشترك' : 'Preview Portal'}</span>
                </a>

                <button
                  type="button"
                  onClick={() => {
                    setToken('');
                    setNetwork(null);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 border-red-600 bg-red-950/90 px-3.5 py-2 text-xs font-bold text-red-100 hover:bg-red-900"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{isAr ? 'خروج' : 'Sign Out'}</span>
                </button>
              </div>
            </div>

            {/* Organized Multi-Tab Navigation */}
            <nav className="luxury-surface flex flex-wrap gap-2 rounded-2xl p-2">
              {(
                [
                  {id: 'overview', icon: BarChart3, label: isAr ? 'الإحصائيات والتقارير' : 'Overview'},
                  {id: 'identity', icon: Palette, label: isAr ? 'الهوية والألوان' : 'Identity & Colors'},
                  {id: 'wallets', icon: Wallet, label: isAr ? 'المحافظ وشراء الكروت' : 'Wallets & Purchase'},
                  {id: 'packages', icon: Layers, label: isAr ? 'الأسعار والباقات' : 'Prices & Packages'},
                  {id: 'pos', icon: MapPin, label: isAr ? 'نقاط البيع' : 'Points of Sale'},
                  {id: 'features', icon: Sparkles, label: isAr ? 'بيانات البطاقات والمزايا والدعم' : 'Cards, Features & Support'},
                  {id: 'cards', icon: CreditCard, label: isAr ? 'إدارة الكروت' : 'Voucher Cards'},
                  {id: 'integrations', icon: Server, label: isAr ? 'Supabase و MikroTik' : 'Integrations'},
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-all whitespace-nowrap ${
                      active
                        ? 'gold-gradient-bg shadow-md'
                        : 'theme-btn-outline text-[#CBD5E1] hover:light-gold-text'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* TAB 1: OVERVIEW & REPORTS */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <div className="gold-card rounded-2xl p-5">
                    <div className="text-xs font-bold text-[#CBD5E1]">
                      {isAr ? 'إجمالي الكروت' : 'Total Cards'}
                    </div>
                    <div className="font-mono-num mt-2 text-3xl font-extrabold light-gold-text">
                      {stats.totalCards}
                    </div>
                  </div>
                  <div className="gold-card rounded-2xl p-5">
                    <div className="text-xs font-bold text-[#CBD5E1]">
                      {isAr ? 'الكروت المتاحة' : 'Available Cards'}
                    </div>
                    <div className="font-mono-num gold-inner-dark mt-2 inline-block rounded-xl px-3 py-1 text-2xl font-extrabold text-emerald-400">
                      {stats.availableCards}
                    </div>
                  </div>
                  <div className="gold-card rounded-2xl p-5">
                    <div className="text-xs font-bold text-[#CBD5E1]">
                      {isAr ? 'الكروت المستخدمة' : 'Used Cards'}
                    </div>
                    <div className="font-mono-num mt-2 text-3xl font-extrabold text-[#F8FAFC]">
                      {stats.usedCards}
                    </div>
                  </div>
                  <div className="gold-card rounded-2xl p-5">
                    <div className="text-xs font-bold text-[#CBD5E1]">
                      {isAr ? 'إجمالي المبيعات' : 'Total Sales'}
                    </div>
                    <div className="font-mono-num gold-inner-dark light-gold-text mt-2 inline-block rounded-xl px-3 py-1 text-xl font-extrabold">
                      {stats.totalSales} {stats.currency}
                    </div>
                  </div>
                </div>

                <div className="gold-card flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#CBD5E1]">
                      {isAr ? 'رابط بوابة المشترك الخاصة بشبكتك' : 'Your Tenant Subscriber Portal Link'}
                    </div>
                    <div className="font-mono-num mt-1 truncate text-sm font-bold light-gold-text">
                      {subscriberUrl}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyValue('sub-url', subscriberUrl)}
                    className="gold-inner-dark light-gold-text inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold"
                  >
                    {copiedId === 'sub-url' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    <span>{copiedId === 'sub-url' ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ الرابط' : 'Copy Link')}</span>
                  </button>
                </div>

                <div className="luxury-surface rounded-2xl p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="light-gold-text text-base font-bold">
                      {isAr ? 'سجل العمليات والمبيعات' : 'Operations & Sales Log'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => void refreshDashboard(token)}
                      className="theme-btn-outline light-gold-text inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{isAr ? 'تحديث' : 'Refresh'}</span>
                    </button>
                  </div>

                  {logs.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#94A3B8]">
                      {isAr ? 'لا توجد عمليات مسجلة بعد.' : 'No operations logged yet.'}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-start text-xs">
                        <thead>
                          <tr className="border-b-2 theme-border-strong text-[#CBD5E1]">
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'النوع' : 'Event'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'الكرت / الدفعة' : 'Card / Batch'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'السرعة' : 'Speed'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'القيمة' : 'Amount'}</th>
                            <th className="py-2.5 text-start">{isAr ? 'التوقيت' : 'Timestamp'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y theme-divider">
                          {logs.slice(0, 40).map((log) => (
                            <tr key={log.id} className="hover:bg-white/5">
                              <td className="light-gold-text py-2.5 pe-3 font-semibold">
                                {log.eventType === 'redeem'
                                  ? isAr
                                    ? 'تفعيل كرت'
                                    : 'Redeem'
                                  : isAr
                                    ? 'توليد دفعة'
                                    : 'Generate'}
                              </td>
                              <td className="font-mono-num py-2.5 pe-3 text-[#F8FAFC]">
                                {log.cardNumber}
                              </td>
                              <td className="py-2.5 pe-3 text-[#CBD5E1]">{log.speedLabel}</td>
                              <td className="font-mono-num py-2.5 pe-3 text-[#F8FAFC]">
                                {log.amount} {log.currency}
                              </td>
                              <td className="font-mono-num py-2.5 text-[#94A3B8]">
                                {new Date(log.createdAt).toLocaleString(isAr ? 'ar-YE' : 'en-US')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: IDENTITY, LOGO & COLORS CUSTOMIZER */}
            {activeTab === 'identity' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Color & Border Studio */}
                  <div className="luxury-surface space-y-6 rounded-2xl p-6 lg:col-span-7">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="light-gold-text text-lg font-extrabold">
                          {isAr
                            ? 'تخصيص الألوان والخلفيات والبطاقات الذهبية والحواف'
                            : 'Background, Bright Gold & Blue/Red Borders'}
                        </h2>
                        <p className="mt-0.5 text-xs text-[#CBD5E1]">
                          {isAr
                            ? 'تطبيق فوري على البطاقات والأزرار والقوائم مع حفظ الإعدادات لبوابة المشترك.'
                            : 'Applies immediately across cards, buttons & menus and saves directly to your portal.'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setResetConfirmOpen(true)}
                          className="theme-btn-outline inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold"
                        >
                          <RotateCcw className="h-3.5 w-3.5 light-gold-text" />
                          <span>{isAr ? 'العودة للوضع الافتراضي' : 'Reset Default'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleSaveNetwork()}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl gold-gradient-bg px-4 text-xs font-extrabold"
                        >
                          <Save className="h-4 w-4" />
                          <span>{saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? 'حفظ الألوان' : 'Save Colors')}</span>
                        </button>
                      </div>
                    </div>

                    {/* Background Presets + Pickers */}
                    <div className="space-y-3 border-t theme-divider pt-4">
                      <div className="text-xs font-bold text-[#F8FAFC]">
                        {isAr ? '1. لون الخلفية الرئيسية' : '1. Main Portal Background'}
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {BG_PRESETS.map((preset) => {
                          const selected =
                            effectiveTheme.bgColor.toLowerCase() === preset.bg.toLowerCase();
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() =>
                                updateThemeField({bgColor: preset.bg, surfaceColor: preset.surface})
                              }
                              className={`flex flex-col items-start gap-2 rounded-xl border-2 p-3 text-start text-xs transition-all ${
                                selected
                                  ? 'gold-option-card light-gold-text font-extrabold'
                                  : 'theme-border bg-[#080F1E]/70 text-[#E2E8F0] hover:bg-white/5'
                              }`}
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="h-4 w-4 rounded-full border border-white/40"
                                  style={{backgroundColor: preset.bg}}
                                />
                                <span
                                  className="h-4 w-4 rounded-full border border-white/40"
                                  style={{backgroundColor: preset.surface}}
                                />
                              </div>
                              <span>{isAr ? preset.labelAr : preset.labelEn}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                        <label className="theme-input flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-xs">
                          <span>{isAr ? 'منتقي لون الخلفية' : 'Custom Background'}</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num text-[#CBD5E1]">
                              {effectiveTheme.bgColor}
                            </span>
                            <input
                              type="color"
                              value={effectiveTheme.bgColor}
                              onChange={(e) => updateThemeField({bgColor: e.target.value})}
                              className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent"
                            />
                          </div>
                        </label>

                        <label className="theme-input flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-xs">
                          <span>{isAr ? 'منتقي لون اللوحات الداكنة' : 'Dark Panel Surface'}</span>
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num text-[#CBD5E1]">
                              {effectiveTheme.surfaceColor}
                            </span>
                            <input
                              type="color"
                              value={effectiveTheme.surfaceColor}
                              onChange={(e) => updateThemeField({surfaceColor: e.target.value})}
                              className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent"
                            />
                          </div>
                        </label>
                      </div>
                    </div>

                    {/* Bright Gold Picker */}
                    <div className="space-y-3 border-t theme-divider pt-4">
                      <div className="text-xs font-bold text-[#F8FAFC]">
                        {isAr ? '2. درجة الذهبي الناصع للبطاقات والأزرار' : '2. Bright Gold Tone for Cards & Buttons'}
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {GOLD_PRESETS.map((g) => {
                          const selected =
                            effectiveTheme.lightGoldColor.toLowerCase() === g.hex.toLowerCase();
                          return (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => updateThemeField({lightGoldColor: g.hex})}
                              className={`flex items-center gap-2 rounded-xl border-2 p-3 text-start text-xs ${
                                selected
                                  ? 'gold-option-card light-gold-text font-extrabold'
                                  : 'theme-border bg-[#080F1E]/70 text-[#E2E8F0] hover:bg-white/5'
                              }`}
                            >
                              <span
                                className="h-4 w-4 shrink-0 rounded-full border border-black/40"
                                style={{backgroundColor: g.hex}}
                              />
                              <span className="truncate">{isAr ? g.labelAr : g.labelEn}</span>
                            </button>
                          );
                        })}
                      </div>

                      <label className="theme-input flex max-w-xs items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-xs">
                        <span>{isAr ? 'منتقي درجة الذهبي الناصع' : 'Custom Bright Gold'}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num text-[#CBD5E1]">
                            {effectiveTheme.lightGoldColor}
                          </span>
                          <input
                            type="color"
                            value={effectiveTheme.lightGoldColor}
                            onChange={(e) => updateThemeField({lightGoldColor: e.target.value})}
                            className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent"
                          />
                        </div>
                      </label>
                    </div>

                    {/* Border Style (Blue / Red / Custom) */}
                    <div className="space-y-3 border-t theme-divider pt-4">
                      <div className="text-xs font-bold text-[#F8FAFC]">
                        {isAr ? '3. اختيار حواف البطاقات والقوائم (أزرق / أحمر / مخصّص)' : '3. Card & Menu Borders (Blue / Red / Custom)'}
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {(
                          [
                            {id: 'blue', labelAr: 'حواف زرقاء (Blue)', labelEn: 'Blue Borders', hex: '#3B82F6'},
                            {id: 'red', labelAr: 'حواف حمراء (Red)', labelEn: 'Red Borders', hex: '#EF4444'},
                            {id: 'custom', labelAr: 'لون حواف مخصّص', labelEn: 'Custom Border Color', hex: effectiveTheme.borderColor},
                          ] as Array<{id: BorderPreset; labelAr: string; labelEn: string; hex: string}>
                        ).map((opt) => {
                          const active = effectiveTheme.borderPreset === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                updateThemeField({
                                  borderPreset: opt.id,
                                  borderColor: opt.hex,
                                })
                              }
                              className={`flex items-center gap-2.5 rounded-xl border-2 p-3.5 text-xs font-extrabold ${
                                active
                                  ? 'gold-option-card light-gold-text'
                                  : 'theme-border bg-[#080F1E]/70 text-[#E2E8F0] hover:bg-white/5'
                              }`}
                            >
                              <span
                                className="h-4 w-4 rounded-full border border-white/40"
                                style={{backgroundColor: opt.hex}}
                              />
                              <span>{isAr ? opt.labelAr : opt.labelEn}</span>
                            </button>
                          );
                        })}
                      </div>

                      <label className="theme-input flex max-w-xs items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-xs">
                        <span>{isAr ? 'منتقي لون الحواف المخصّص' : 'Custom Border Picker'}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num text-[#CBD5E1]">
                            {effectiveTheme.borderColor}
                          </span>
                          <input
                            type="color"
                            value={effectiveTheme.borderColor}
                            onChange={(e) =>
                              updateThemeField({
                                borderPreset: 'custom',
                                borderColor: e.target.value,
                              })
                            }
                            className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent"
                          />
                        </div>
                      </label>
                    </div>
                  </div>

                  {/* Live Card & Border Preview */}
                  <div className="luxury-surface-elevated flex flex-col justify-between rounded-2xl p-6 lg:col-span-5">
                    <div className="space-y-4">
                      <div className="text-xs font-bold light-gold-text">
                        {isAr ? 'معاينة فورية لشكل البطاقات المريحة والحواف' : 'Live Card & Border Preview'}
                      </div>

                      <div className="gold-card rounded-2xl p-5 space-y-3.5">
                        <div>
                          <div className="font-display text-lg font-extrabold light-gold-text">
                            {network.name}
                          </div>
                          <p className="mt-0.5 text-xs font-semibold text-[#CBD5E1]">
                            {network.tagline || (isAr ? 'بطاقة متوازنة بإطلالة ذهبية ناعمة وحواف بارزة' : 'Balanced satin-gold card with bold border')}
                          </p>
                        </div>

                        <input
                          type="text"
                          readOnly
                          value="48291053"
                          className="theme-input font-mono-num light-gold-text min-h-[44px] w-full rounded-xl px-3 text-center text-base font-extrabold tracking-widest"
                        />

                        <select
                          disabled
                          className="theme-input min-h-[42px] w-full rounded-xl px-3 text-xs font-bold"
                        >
                          <option>{STANDARD_SPEED_TIERS[3].ar}</option>
                        </select>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            className="gold-gradient-bg min-h-[42px] rounded-xl text-xs font-extrabold"
                          >
                            {isAr ? 'دخول بالكرت' : 'Card Login'}
                          </button>
                          <button
                            type="button"
                            className="theme-btn-outline min-h-[42px] rounded-xl text-xs font-bold"
                          >
                            {isAr ? 'شراء عبر المحافظ' : 'Buy via Wallets'}
                          </button>
                        </div>
                      </div>

                      <div className="gold-glow-footer rounded-xl px-3 py-2 text-center text-[11px] font-extrabold text-[#071024]">
                        {isAr ? 'معاينة التذييل الذهبي المتوهج' : 'Glowing Gold Footer Preview'}
                      </div>
                    </div>

                    <p className="mt-4 text-xs leading-relaxed text-[#94A3B8]">
                      {isAr
                        ? 'تُطبق الألوان والحواف فوراً على بطاقات الواجهة الرئيسية والأزرار والقوائم والتذييل الذهبي المتوهج.'
                        : 'Applied instantly to subscriber portal cards, buttons, menus, and glowing gold footer.'}
                    </p>
                  </div>
                </div>

                {/* Network Identity & Logo Card */}
                <div className="luxury-surface space-y-5 rounded-2xl p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="light-gold-text text-lg font-extrabold">
                      {isAr ? 'الهوية الأساسية وشعار الشبكة' : 'Network Identity & Logo'}
                    </h2>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveNetwork()}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl gold-gradient-bg px-4 text-xs font-extrabold"
                    >
                      <Save className="h-4 w-4" />
                      <span>{saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? 'حفظ الهوية والشعار' : 'Save Identity')}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                        {isAr ? 'معرّف الشبكة (?net=...)' : 'Network Slug (?net=...)'}
                      </label>
                      <input
                        type="text"
                        value={network.slug}
                        onChange={(e) =>
                          setNetwork({
                            ...network,
                            slug: e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''),
                          })
                        }
                        className="theme-input font-mono-num light-gold-text min-h-[44px] w-full rounded-xl px-3.5 text-sm font-bold"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                        {isAr ? 'اسم الشبكة التجاري' : 'Commercial Network Name'}
                      </label>
                      <input
                        type="text"
                        value={network.name}
                        onChange={(e) => setNetwork({...network, name: e.target.value})}
                        className="theme-input min-h-[44px] w-full rounded-xl px-3.5 text-sm font-bold"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 border-t theme-divider pt-4">
                    {network.logoUrl && (
                      <img
                        src={network.logoUrl}
                        alt={network.name}
                        className="h-16 w-16 rounded-2xl border-2 theme-border-strong object-cover"
                      />
                    )}
                    <label className="gold-gradient-bg inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-extrabold">
                      <ImagePlus className="h-4 w-4" />
                      <span>{isAr ? 'رفع شعار الشبكة' : 'Upload Network Logo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="sr-only"
                      />
                    </label>
                    {network.logoUrl && (
                      <button
                        type="button"
                        onClick={() => setNetwork({...network, logoUrl: ''})}
                        className="text-xs font-semibold text-red-300 hover:underline"
                      >
                        {isAr ? 'إزالة الشعار' : 'Remove Logo'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: WALLETS & PURCHASE STEPS */}
            {activeTab === 'wallets' && (
              <div className="space-y-6">
                <div className="gold-card space-y-4 rounded-2xl p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-extrabold light-gold-text">
                        {isAr ? 'المحافظ وشراء الكروت' : 'Wallets & Card Purchases'}
                      </h2>
                      <p className="mt-0.5 text-xs font-bold text-[#CBD5E1]">
                        {isAr ? 'عدد المحافظ المدعومة تلقائياً:' : 'Supported Wallets Count:'}{' '}
                        <span className="font-mono-num gold-inner-dark light-gold-text ms-1 inline-block rounded-lg px-2.5 py-0.5 font-extrabold">
                          {network.wallets.length}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveNetwork()}
                      className="gold-gradient-bg inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold"
                    >
                      <Save className="h-4 w-4" />
                      <span>{isAr ? 'حفظ الكود الموحد' : 'Save Unified Code'}</span>
                    </button>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-extrabold text-[#CBD5E1]">
                      {isAr ? 'كود الشبكة الموحد' : 'Unified Network Code'}
                    </label>
                    <input
                      type="text"
                      value={network.unifiedWalletCode}
                      onChange={(e) =>
                        setNetwork({...network, unifiedWalletCode: e.target.value})
                      }
                      placeholder="000000"
                      className="theme-input font-mono-num light-gold-text min-h-[46px] w-full max-w-xs rounded-xl px-3.5 text-sm font-extrabold"
                    />
                  </div>
                </div>

                {/* Add / Edit Wallet Form */}
                <div className="luxury-surface space-y-4 rounded-2xl p-6">
                  <div className="flex items-center justify-between">
                    <h3 className="light-gold-text text-base font-bold">
                      {editingWalletId
                        ? isAr
                          ? 'تعديل بيانات المحفظة'
                          : 'Edit Wallet'
                        : isAr
                          ? 'إضافة محفظة أو بنك جديد'
                          : 'Add New Wallet / Bank'}
                    </h3>
                    {editingWalletId && (
                      <button
                        type="button"
                        onClick={resetWalletForm}
                        className="text-xs text-[#CBD5E1] hover:underline"
                      >
                        {isAr ? 'إلغاء التعديل' : 'Cancel Edit'}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <input
                      type="text"
                      value={walletName}
                      onChange={(e) => setWalletName(e.target.value)}
                      placeholder={isAr ? 'اسم المحفظة / البنك' : 'Wallet / Bank Name'}
                      className="theme-input min-h-[44px] rounded-xl px-3 text-xs"
                    />
                    <input
                      type="text"
                      value={walletCode}
                      onChange={(e) => setWalletCode(e.target.value)}
                      placeholder={isAr ? 'كود المحفظة / كود الشبكة' : 'Wallet / Merchant Code'}
                      className="theme-input font-mono-num light-gold-text min-h-[44px] rounded-xl px-3 text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={walletNote}
                      onChange={(e) => setWalletNote(e.target.value)}
                      placeholder={isAr ? 'ملاحظة قصيرة (مثال: متاح 24 ساعة)' : 'Short note'}
                      className="theme-input min-h-[44px] rounded-xl px-3 text-xs"
                    />
                  </div>

                  {/* Icon / Logo selector */}
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-semibold text-[#CBD5E1]">
                      {isAr ? 'الشعار / الأيقونة:' : 'Icon / Logo:'}
                    </span>
                    <select
                      value={
                        WALLET_ICON_PRESETS.some((p) => p.id === walletIcon)
                          ? walletIcon
                          : 'custom'
                      }
                      onChange={(e) => {
                        if (e.target.value !== 'custom') setWalletIcon(e.target.value);
                      }}
                      className="theme-input min-h-[40px] rounded-xl px-3 text-xs"
                    >
                      {WALLET_ICON_PRESETS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {isAr ? p.labelAr : p.labelEn}
                        </option>
                      ))}
                      {!WALLET_ICON_PRESETS.some((p) => p.id === walletIcon) && (
                        <option value="custom">{isAr ? 'شعار مرفوع' : 'Uploaded Logo'}</option>
                      )}
                    </select>

                    <label className="theme-btn-outline inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-bold light-gold-text">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>{isAr ? 'أو رفع شعار المحفظة' : 'Upload Logo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleWalletIconUpload}
                        className="sr-only"
                      />
                    </label>

                    <WalletIconBadge icon={walletIcon} name={walletName || 'Wallet'} size="sm" />
                  </div>

                  <textarea
                    rows={3}
                    value={walletSteps}
                    onChange={(e) => setWalletSteps(e.target.value)}
                    placeholder={
                      isAr
                        ? 'اكتب الخطوات التفصيلية لشراء الكرت (كل خطوة في سطر مستقل)...'
                        : 'Enter detailed purchase steps (one step per line)...'
                    }
                    className="theme-input w-full rounded-xl p-3 text-xs"
                  />

                  <button
                    type="button"
                    onClick={() => void handleSaveWalletDraft()}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl gold-gradient-bg px-5 text-xs font-extrabold"
                  >
                    {editingWalletId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    <span>
                      {editingWalletId
                        ? isAr
                          ? 'حفظ تعديل المحفظة'
                          : 'Save Wallet Changes'
                        : isAr
                          ? 'إضافة المحفظة وحفظها'
                          : 'Add & Save Wallet'}
                    </span>
                  </button>
                </div>

                {/* Wallets List */}
                <div className="luxury-surface space-y-3 rounded-2xl p-5">
                  {network.wallets.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#94A3B8]">
                      {isAr ? 'لا توجد محافظ مضافة بعد.' : 'No wallets added yet.'}
                    </p>
                  ) : (
                    network.wallets.map((w, idx) => (
                      <div
                        key={w.id}
                        className="gold-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <WalletIconBadge icon={w.icon} name={w.name} />
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold light-gold-text">
                              {w.name} ·{' '}
                              <span className="font-mono-num gold-inner-dark light-gold-text rounded-md px-2 py-0.5 text-xs">
                                {w.code}
                              </span>
                            </div>
                            <div className="mt-1 text-xs font-semibold text-[#CBD5E1]">
                              {w.steps.length} {isAr ? 'خطوات شراء' : 'steps'}
                              {w.note ? ` · ${w.note}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => void moveWallet(idx, -1)}
                            title={isAr ? 'تحريك للأعلى' : 'Move Up'}
                            className="gold-inner-dark light-gold-text flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg disabled:opacity-40"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === network.wallets.length - 1}
                            onClick={() => void moveWallet(idx, 1)}
                            title={isAr ? 'تحريك للأسفل' : 'Move Down'}
                            className="gold-inner-dark light-gold-text flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg disabled:opacity-40"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditWallet(w)}
                            title={isAr ? 'تعديل' : 'Edit'}
                            className="gold-inner-dark light-gold-text flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleSaveNetwork({
                                wallets: network.wallets.filter((x) => x.id !== w.id),
                              })
                            }
                            title={isAr ? 'حذف' : 'Delete'}
                            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border-2 border-red-600 bg-red-950/90 text-red-200 hover:bg-red-900"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: STANDALONE PRICES & PACKAGES */}
            {activeTab === 'packages' && (
              <div className="space-y-6">
                <div className="luxury-surface space-y-4 rounded-2xl p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="light-gold-text text-lg font-extrabold">
                      {editingPkgId
                        ? isAr
                          ? 'تعديل الباقة'
                          : 'Edit Package'
                        : isAr
                          ? 'الأسعار والباقات والسرعات'
                          : 'Prices, Packages & Speeds'}
                    </h2>
                    {editingPkgId && (
                      <button
                        type="button"
                        onClick={resetPkgForm}
                        className="text-xs text-[#CBD5E1] hover:underline"
                      >
                        {isAr ? 'إلغاء التعديل' : 'Cancel Edit'}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <input
                      type="text"
                      value={pkgName}
                      onChange={(e) => setPkgName(e.target.value)}
                      placeholder={isAr ? 'اسم الباقة (مثال: باقة يومية)' : 'Package Name'}
                      className="theme-input min-h-[44px] rounded-xl px-3 text-xs"
                    />
                    <div className="space-y-2">
                      <select
                        value={pkgCustomSpeedMode ? '__custom__' : pkgSpeed}
                        onChange={(e) => {
                          if (e.target.value === '__custom__') {
                            setPkgCustomSpeedMode(true);
                            setPkgSpeed('');
                          } else {
                            setPkgCustomSpeedMode(false);
                            setPkgSpeed(e.target.value);
                          }
                        }}
                        className="theme-input min-h-[44px] w-full rounded-xl px-3 text-xs"
                      >
                        {STANDARD_SPEED_TIERS.map((s) => (
                          <option key={s.id} value={isAr ? s.ar : s.en}>
                            {isAr ? s.ar : s.en}
                          </option>
                        ))}
                        <option value="__custom__">
                          {isAr ? 'سرعة مخصصة...' : 'Custom speed...'}
                        </option>
                      </select>
                      {pkgCustomSpeedMode && (
                        <input
                          type="text"
                          value={pkgSpeed}
                          onChange={(e) => setPkgSpeed(e.target.value)}
                          placeholder={isAr ? 'اكتب السرعة المخصصة (مثال: 6 ميجا)' : 'Enter custom speed'}
                          className="theme-input min-h-[40px] w-full rounded-xl px-3 text-xs"
                        />
                      )}
                    </div>
                    <input
                      type="text"
                      value={pkgDuration}
                      onChange={(e) => setPkgDuration(e.target.value)}
                      placeholder={isAr ? 'المدة (مثال: 24 ساعة)' : 'Duration (e.g. 24h)'}
                      className="theme-input min-h-[44px] rounded-xl px-3 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      value={pkgPrice}
                      onChange={(e) => setPkgPrice(Number(e.target.value))}
                      placeholder={isAr ? 'السعر' : 'Price'}
                      className="theme-input font-mono-num min-h-[44px] rounded-xl px-3 text-xs font-bold"
                    />
                    <input
                      type="text"
                      value={pkgCurrency}
                      onChange={(e) => setPkgCurrency(e.target.value)}
                      placeholder={isAr ? 'العملة' : 'Currency'}
                      className="theme-input min-h-[44px] rounded-xl px-3 text-xs"
                    />
                    <input
                      type="text"
                      value={pkgDesc}
                      onChange={(e) => setPkgDesc(e.target.value)}
                      placeholder={isAr ? 'وصف مختصر' : 'Short description'}
                      className="theme-input min-h-[44px] rounded-xl px-3 text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#CBD5E1]">
                      <input
                        type="checkbox"
                        checked={pkgFeatured}
                        onChange={(e) => setPkgFeatured(e.target.checked)}
                        className="h-4 w-4 accent-[var(--theme-border-hex)]"
                      />
                      <span>{isAr ? 'تمييز هذه الباقة بنجمة' : 'Highlight as Featured'}</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => void handleSavePkgDraft()}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl gold-gradient-bg px-5 text-xs font-extrabold"
                    >
                      {editingPkgId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                      <span>
                        {editingPkgId
                          ? isAr
                            ? 'حفظ تعديل الباقة'
                            : 'Save Package'
                          : isAr
                            ? 'إضافة الباقة وحفظها'
                            : 'Add & Save Package'}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="luxury-surface space-y-3 rounded-2xl p-6">
                  {network.packages.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#94A3B8]">
                      {isAr ? 'لا توجد باقات مضافة بعد.' : 'No packages added yet.'}
                    </p>
                  ) : (
                    network.packages.map((p) => (
                      <div
                        key={p.id}
                        className="gold-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2.5">
                          {p.featured && (
                            <span className="gold-inner-dark flex h-7 w-7 items-center justify-center rounded-lg">
                              <Star className="h-3.5 w-3.5 fill-current light-gold-text" />
                            </span>
                          )}
                          <div>
                            <div className="text-sm font-extrabold light-gold-text">{p.name}</div>
                            <div className="mt-0.5 font-semibold text-[#CBD5E1]">
                              {p.speedLabel} · {p.durationLabel} ·{' '}
                              <span className="font-mono-num gold-inner-dark light-gold-text rounded-md px-2 py-0.5 font-bold">
                                {p.price} {p.currency}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditPkg(p)}
                            className="gold-inner-dark light-gold-text flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleSaveNetwork({
                                packages: network.packages.filter((x) => x.id !== p.id),
                              })
                            }
                            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border-2 border-red-600 bg-red-950/90 text-red-200 hover:bg-red-900"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: STANDALONE POINTS OF SALE (POS) */}
            {activeTab === 'pos' && (
              <div className="space-y-6">
                <div className="luxury-surface space-y-4 rounded-2xl p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="light-gold-text text-lg font-extrabold">
                      {editingPosId
                        ? isAr
                          ? 'تعديل نقطة البيع'
                          : 'Edit Point of Sale'
                        : isAr
                          ? 'إدارة نقاط البيع المعتمدة'
                          : 'Authorized Points of Sale'}
                    </h2>
                    {editingPosId && (
                      <button
                        type="button"
                        onClick={resetPosForm}
                        className="text-xs text-[#CBD5E1] hover:underline"
                      >
                        {isAr ? 'إلغاء التعديل' : 'Cancel'}
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <input
                      type="text"
                      value={posName}
                      onChange={(e) => setPosName(e.target.value)}
                      placeholder={isAr ? 'اسم النقطة / المحل' : 'Shop Name'}
                      className="theme-input min-h-[44px] rounded-xl px-3 text-xs"
                    />
                    <input
                      type="text"
                      value={posArea}
                      onChange={(e) => setPosArea(e.target.value)}
                      placeholder={isAr ? 'الموقع / الحي' : 'Location / Area'}
                      className="theme-input min-h-[44px] rounded-xl px-3 text-xs"
                    />
                    <input
                      type="text"
                      value={posHours}
                      onChange={(e) => setPosHours(e.target.value)}
                      placeholder={isAr ? 'أوقات العمل' : 'Working Hours'}
                      className="theme-input min-h-[44px] rounded-xl px-3 text-xs"
                    />
                    <input
                      type="text"
                      value={posPhone}
                      onChange={(e) => setPosPhone(e.target.value)}
                      placeholder={isAr ? 'رقم التواصل' : 'Contact Phone'}
                      className="theme-input font-mono-num min-h-[44px] rounded-xl px-3 text-xs font-bold"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSavePosDraft()}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl gold-gradient-bg px-5 text-xs font-extrabold"
                  >
                    {editingPosId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                    <span>
                      {editingPosId
                        ? isAr
                          ? 'حفظ تعديل النقطة'
                          : 'Save POS'
                        : isAr
                          ? 'إضافة نقطة بيع وحفظها'
                          : 'Add & Save POS'}
                    </span>
                  </button>
                </div>

                <div className="luxury-surface space-y-3 rounded-2xl p-6">
                  {network.posLocations.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#94A3B8]">
                      {isAr ? 'لا توجد نقاط بيع مسجلة بعد.' : 'No points of sale added yet.'}
                    </p>
                  ) : (
                    network.posLocations.map((pos) => (
                      <div
                        key={pos.id}
                        className="gold-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-xs"
                      >
                        <div>
                          <div className="text-sm font-extrabold light-gold-text">{pos.name}</div>
                          <div className="mt-0.5 font-semibold text-[#CBD5E1]">
                            {[pos.area, pos.hours, pos.phone].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditPos(pos)}
                            className="gold-inner-dark light-gold-text flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleSaveNetwork({
                                posLocations: network.posLocations.filter((x) => x.id !== pos.id),
                              })
                            }
                            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border-2 border-red-600 bg-red-950/90 text-red-200 hover:bg-red-900"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 6: CARDS, FEATURES, SUPPORT & GUIDE */}
            {activeTab === 'features' && (
              <div className="space-y-6">
                {/* Support Card */}
                <div className="luxury-surface space-y-4 rounded-2xl p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Phone className="h-5 w-5 light-gold-text" />
                      <h2 className="light-gold-text text-base font-extrabold">
                        {isAr ? 'بيانات خدمة العملاء والدعم الفني' : 'Customer Support Settings'}
                      </h2>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveNetwork()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl gold-gradient-bg px-4 text-xs font-extrabold"
                    >
                      <Save className="h-4 w-4" />
                      <span>{isAr ? 'حفظ الدعم' : 'Save Support'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                        {isAr ? 'رقم خدمة العملاء / واتساب' : 'Support Phone / WhatsApp'}
                      </label>
                      <input
                        type="text"
                        value={network.supportPhone}
                        onChange={(e) => setNetwork({...network, supportPhone: e.target.value})}
                        className="theme-input font-mono-num min-h-[44px] w-full rounded-xl px-3.5 text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                        {isAr ? 'ساعات العمل' : 'Support Working Hours'}
                      </label>
                      <input
                        type="text"
                        value={network.supportHours || ''}
                        onChange={(e) => setNetwork({...network, supportHours: e.target.value})}
                        placeholder={isAr ? 'مثال: 8 صباحاً - 11 مساءً' : 'e.g. 8:00 AM - 11:00 PM'}
                        className="theme-input min-h-[44px] w-full rounded-xl px-3.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                        {isAr ? 'رسالة خدمة العملاء' : 'Support Card Message'}
                      </label>
                      <input
                        type="text"
                        value={network.supportMessage || ''}
                        onChange={(e) => setNetwork({...network, supportMessage: e.target.value})}
                        placeholder={isAr ? 'نص توضيحي داخل بطاقة الدعم...' : 'Support message...'}
                        className="theme-input min-h-[44px] w-full rounded-xl px-3.5 text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Tagline, Welcome, Religious, Continue, Ads */}
                <div className="luxury-surface space-y-4 rounded-2xl p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-5 w-5 light-gold-text" />
                      <h2 className="light-gold-text text-base font-extrabold">
                        {isAr
                          ? 'البطاقة الدينية، الترحيب، «أكمل من حيث توقفت» والإعلانات'
                          : 'Welcome, Religious Card, Resume Banner & Ads'}
                      </h2>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveNetwork()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl gold-gradient-bg px-4 text-xs font-extrabold"
                    >
                      <Save className="h-4 w-4" />
                      <span>{isAr ? 'حفظ البطاقات والنصوص' : 'Save Feature Cards'}</span>
                    </button>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                      {isAr ? 'العبارة التعريفية للشبكة' : 'Network Tagline'}
                    </label>
                    <input
                      type="text"
                      value={network.tagline}
                      onChange={(e) => setNetwork({...network, tagline: e.target.value})}
                      className="theme-input min-h-[44px] w-full rounded-xl px-3.5 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                        {isAr ? 'الرسالة الترحيبية' : 'Welcome Message'}
                      </label>
                      <textarea
                        rows={2}
                        value={network.welcomeMessage}
                        onChange={(e) => setNetwork({...network, welcomeMessage: e.target.value})}
                        className="theme-input w-full rounded-xl p-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                        {isAr ? 'العبارة الدينية / بطاقة توعوية' : 'Religious / Awareness Card'}
                      </label>
                      <textarea
                        rows={2}
                        value={network.religiousCard}
                        onChange={(e) => setNetwork({...network, religiousCard: e.target.value})}
                        className="theme-input w-full rounded-xl p-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                        {isAr ? 'عنوان بطاقة «أكمل من حيث توقفت»' : 'Continue Section Title'}
                      </label>
                      <input
                        type="text"
                        value={network.continueTitle || ''}
                        onChange={(e) => setNetwork({...network, continueTitle: e.target.value})}
                        placeholder={isAr ? 'أكمل من حيث توقفت' : 'Continue Where You Left Off'}
                        className="theme-input min-h-[44px] w-full rounded-xl px-3.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                        {isAr ? 'رسالة بطاقة «أكمل من حيث توقفت»' : 'Continue Section Message'}
                      </label>
                      <input
                        type="text"
                        value={network.continueMessage || ''}
                        onChange={(e) => setNetwork({...network, continueMessage: e.target.value})}
                        placeholder={isAr ? 'رسالة تذكيرية للمشترك...' : 'Short resume note...'}
                        className="theme-input min-h-[44px] w-full rounded-xl px-3.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                        {isAr ? 'نص بنر العروض / الإعلان' : 'Promo Banner / Ad Text'}
                      </label>
                      <input
                        type="text"
                        value={network.promoBannerText}
                        onChange={(e) => setNetwork({...network, promoBannerText: e.target.value})}
                        className="theme-input min-h-[44px] w-full rounded-xl px-3.5 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                        {isAr ? 'رابط العرض (اختياري https://...)' : 'Promo Banner URL (optional)'}
                      </label>
                      <input
                        type="url"
                        value={network.promoBannerUrl}
                        onChange={(e) => setNetwork({...network, promoBannerUrl: e.target.value})}
                        className="theme-input min-h-[44px] w-full rounded-xl px-3.5 text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Guide / FAQ CRUD */}
                <div className="luxury-surface space-y-4 rounded-2xl p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BookOpen className="h-5 w-5 light-gold-text" />
                      <h3 className="light-gold-text text-base font-extrabold">
                        {editingGuideId
                          ? isAr
                            ? 'تعديل الإرشاد'
                            : 'Edit Guide Item'
                          : isAr
                            ? 'إرشادات الاشتراك والأسئلة الشائعة'
                            : 'Subscription Guide & FAQ'}
                      </h3>
                    </div>
                    {editingGuideId && (
                      <button
                        type="button"
                        onClick={resetGuideForm}
                        className="text-xs text-[#CBD5E1] hover:underline"
                      >
                        {isAr ? 'إلغاء' : 'Cancel'}
                      </button>
                    )}
                  </div>

                  <div className="space-y-3">
                    <input
                      type="text"
                      value={guideQ}
                      onChange={(e) => setGuideQ(e.target.value)}
                      placeholder={isAr ? 'السؤال أو العنوان' : 'Question / Heading'}
                      className="theme-input min-h-[44px] w-full rounded-xl px-3 text-xs"
                    />
                    <textarea
                      rows={2}
                      value={guideA}
                      onChange={(e) => setGuideA(e.target.value)}
                      placeholder={isAr ? 'الشرح أو الإجابة' : 'Answer / Details'}
                      className="theme-input w-full rounded-xl p-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveGuideDraft()}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl gold-gradient-bg px-4 text-xs font-extrabold"
                    >
                      {editingGuideId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                      <span>
                        {editingGuideId
                          ? isAr
                            ? 'حفظ التعديل'
                            : 'Save Guide'
                          : isAr
                            ? 'إضافة إرشاد وحفظه'
                            : 'Add & Save Guide'}
                      </span>
                    </button>
                  </div>

                  <div className="space-y-2.5 pt-2">
                    {network.instructions.map((g) => (
                      <div
                        key={g.id}
                        className="gold-card flex items-start justify-between gap-3 rounded-2xl p-4 text-xs"
                      >
                        <div>
                          <div className="font-extrabold light-gold-text">{g.question}</div>
                          <div className="mt-1 font-semibold text-[#CBD5E1]">{g.answer}</div>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditGuide(g)}
                            className="gold-inner-dark light-gold-text flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleSaveNetwork({
                                instructions: network.instructions.filter((x) => x.id !== g.id),
                              })
                            }
                            className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border-2 border-red-600 bg-red-950/90 text-red-200 hover:bg-red-900"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: VOUCHER CARDS GENERATOR & TABLE */}
            {activeTab === 'cards' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleGenerateBatch}
                  className="luxury-surface space-y-4 rounded-2xl p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="light-gold-text text-lg font-bold">
                      {isAr
                        ? 'توليد دفعة كروت رقمية (من 1 إلى 500 كرت)'
                        : 'Generate Numeric Voucher Batch (1–500)'}
                    </h2>

                    {network.packages.length > 0 && (
                      <select
                        defaultValue=""
                        onChange={(e) => {
                          const selectedPkg = network.packages.find((p) => p.id === e.target.value);
                          if (!selectedPkg) return;
                          setGenSpeed(selectedPkg.speedLabel);
                          setGenDuration(selectedPkg.durationLabel);
                          setGenPrice(selectedPkg.price);
                          setGenCurrency(selectedPkg.currency);
                          setGenBatchName(selectedPkg.name);
                        }}
                        className="theme-input min-h-[40px] rounded-xl px-3 text-xs font-semibold light-gold-text"
                      >
                        <option value="">
                          {isAr ? 'تعبئة تلقائية من باقات الشبكة...' : 'Quick-fill from packages...'}
                        </option>
                        {network.packages.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.price} {p.currency})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-xs text-[#CBD5E1]">
                        {isAr ? 'العدد (1-500)' : 'Count (1-500)'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={500}
                        required
                        value={genCount}
                        onChange={(e) => setGenCount(Number(e.target.value))}
                        className="theme-input font-mono-num light-gold-text min-h-[44px] w-full rounded-xl px-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-[#CBD5E1]">
                        {isAr ? 'طول رقم الكرت' : 'Card Digits'}
                      </label>
                      <select
                        value={genDigits}
                        onChange={(e) => setGenDigits(Number(e.target.value) === 9 ? 9 : 8)}
                        className="theme-input min-h-[44px] w-full rounded-xl px-3 text-sm"
                      >
                        <option value={8}>{isAr ? '8 خانات رقمية' : '8 Numeric Digits'}</option>
                        <option value={9}>{isAr ? '9 خانات رقمية' : '9 Numeric Digits'}</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-[#CBD5E1]">
                        {isAr ? 'السرعة / الباقة' : 'Speed / Profile'}
                      </label>
                      <select
                        value={genSpeed}
                        onChange={(e) => setGenSpeed(e.target.value)}
                        className="theme-input min-h-[44px] w-full rounded-xl px-3 text-sm"
                      >
                        {[
                          ...network.packages.map((p) => p.speedLabel),
                          ...STANDARD_SPEED_TIERS.map((s) => (isAr ? s.ar : s.en)),
                        ]
                          .filter((v, i, arr) => arr.indexOf(v) === i)
                          .map((speed) => (
                            <option key={speed} value={speed}>
                              {speed}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-[#CBD5E1]">
                        {isAr ? 'مدة الاشتراك' : 'Duration'}
                      </label>
                      <input
                        type="text"
                        required
                        value={genDuration}
                        onChange={(e) => setGenDuration(e.target.value)}
                        className="theme-input min-h-[44px] w-full rounded-xl px-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-[#CBD5E1]">
                        {isAr ? 'السعر' : 'Price'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={genPrice}
                        onChange={(e) => setGenPrice(Number(e.target.value))}
                        className="theme-input font-mono-num min-h-[44px] w-full rounded-xl px-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-[#CBD5E1]">
                        {isAr ? 'العملة' : 'Currency'}
                      </label>
                      <input
                        type="text"
                        value={genCurrency}
                        onChange={(e) => setGenCurrency(e.target.value)}
                        className="theme-input min-h-[44px] w-full rounded-xl px-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-[#CBD5E1]">
                        {isAr ? 'اسم الدفعة (اختياري)' : 'Batch Name (optional)'}
                      </label>
                      <input
                        type="text"
                        value={genBatchName}
                        onChange={(e) => setGenBatchName(e.target.value)}
                        placeholder="Batch-01"
                        className="theme-input min-h-[44px] w-full rounded-xl px-3 text-sm"
                      />
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 pt-5 text-xs text-[#CBD5E1]">
                      <input
                        type="checkbox"
                        checked={genIncludePin}
                        onChange={(e) => setGenIncludePin(e.target.checked)}
                        className="h-4 w-4 accent-[var(--theme-border-hex)]"
                      />
                      <span>{isAr ? 'توليد كلمة مرور منفصلة' : 'Separate 4-digit PIN'}</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={generating}
                    className="inline-flex min-h-[46px] items-center gap-2 rounded-xl gold-gradient-bg px-6 text-xs font-bold"
                  >
                    <Plus className="h-4 w-4" />
                    <span>
                      {generating
                        ? isAr
                          ? 'جاري التوليد...'
                          : 'Generating...'
                        : isAr
                          ? 'توليد الكروت الآن'
                          : 'Generate Vouchers'}
                    </span>
                  </button>
                </form>

                <div className="luxury-surface space-y-4 rounded-2xl p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 start-3 h-3.5 w-3.5 -translate-y-1/2 light-gold-text" />
                        <input
                          type="search"
                          value={cardSearch}
                          onChange={(e) => setCardSearch(e.target.value)}
                          placeholder={isAr ? 'بحث برقم الكرت أو الدفعة...' : 'Search card or batch...'}
                          className="theme-input min-h-[40px] rounded-xl ps-9 pe-3 text-xs"
                        />
                      </div>

                      <select
                        value={cardStatusFilter}
                        onChange={(e) =>
                          setCardStatusFilter(e.target.value as 'all' | 'available' | 'used')
                        }
                        className="theme-input min-h-[40px] rounded-xl px-3 text-xs"
                      >
                        <option value="all">{isAr ? 'كل الحالات' : 'All Statuses'}</option>
                        <option value="available">{isAr ? 'متاح فقط' : 'Available Only'}</option>
                        <option value="used">{isAr ? 'مستخدم فقط' : 'Used Only'}</option>
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="theme-btn-outline light-gold-text inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>{isAr ? 'طباعة الكروت' : 'Print Cards'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={exportCsv}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl gold-gradient-bg px-3.5 text-xs font-bold"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>{isAr ? 'تصدير CSV' : 'Export CSV'}</span>
                      </button>

                      {stats.usedCards > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleBulkDelete('used')}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-950/35 px-3 text-xs font-semibold text-red-200"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{isAr ? 'حذف المستخدمة' : 'Clear Used'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {filteredCards.length === 0 ? (
                    <p className="py-10 text-center text-xs text-[#94A3B8]">
                      {isAr
                        ? 'لا توجد كروت مطابقة. قم بتوليد دفعة جديدة من الأعلى.'
                        : 'No matching vouchers. Generate a batch above.'}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-start text-xs">
                        <thead>
                          <tr className="border-b theme-border text-[#CBD5E1]">
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'رقم الكرت' : 'Card #'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'كلمة المرور' : 'PIN'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'السرعة' : 'Speed'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'المدة' : 'Duration'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'السعر' : 'Price'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                            <th className="py-2.5 text-end">{isAr ? 'إجراء' : 'Action'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y theme-divider">
                          {filteredCards.slice(0, 200).map((c) => (
                            <tr key={c.id} className="hover:bg-white/5">
                              <td className="font-mono-num light-gold-text py-2.5 pe-3 font-bold">
                                {c.cardNumber}
                              </td>
                              <td className="font-mono-num py-2.5 pe-3 text-[#CBD5E1]">
                                {c.password}
                              </td>
                              <td className="py-2.5 pe-3 text-[#F8FAFC]">{c.speedLabel}</td>
                              <td className="py-2.5 pe-3 text-[#CBD5E1]">{c.durationLabel}</td>
                              <td className="font-mono-num py-2.5 pe-3 text-[#F8FAFC]">
                                {c.price} {c.currency}
                              </td>
                              <td className="py-2.5 pe-3 font-semibold">
                                {c.status === 'available' ? (
                                  <span className="text-emerald-400">
                                    {isAr ? 'متاح' : 'Available'}
                                  </span>
                                ) : (
                                  <span className="light-gold-text">
                                    {isAr ? 'مستخدم' : 'Used'}
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 text-end">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteCard(c.id)}
                                  className="text-red-300 hover:text-red-200"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 7: SUPABASE & MIKROTIK INTEGRATIONS */}
            {activeTab === 'integrations' && (
              <div className="space-y-6">
                <div className="luxury-surface space-y-3 rounded-2xl p-6">
                  <h2 className="light-gold-text text-lg font-bold">
                    {isAr ? 'الربط السحابي (Supabase Multi-Tenant)' : 'Supabase Multi-Tenant Cloud'}
                  </h2>
                  <p className="text-xs leading-relaxed text-[#CBD5E1]">
                    {isAr
                      ? 'النظام مهيأ للربط المباشر مع جداول Supabase (networks, cards, sales_logs) ودوال التحقق الآمنة (get_public_network, redeem_hotspot_card) مع التبديل التلقائي للوضع المحلي عند عدم توفر الاتصال السحابي.'
                      : 'Ready for Supabase tables (networks, cards, sales_logs) and RPC functions (get_public_network, redeem_hotspot_card) with seamless local fallback.'}
                  </p>
                  <div className="font-mono-num light-gold-text rounded-xl border theme-border bg-[#080F1E]/85 p-3 text-xs">
                    Supabase Endpoint: https://cxnkbjxqrsvrvpprpwsi.supabase.co
                  </div>
                </div>

                <div className="luxury-surface space-y-3 rounded-2xl p-6">
                  <h2 className="light-gold-text text-lg font-bold">
                    {isAr ? 'توجيه MikroTik Hotspot' : 'MikroTik Hotspot Redirect'}
                  </h2>
                  <p className="text-xs text-[#CBD5E1]">
                    {isAr
                      ? 'ضع الرابط التالي في ملف mikrotik/login.html وارفع الملف إلى مجلد hotspot في الراوتر:'
                      : 'Configure mikrotik/login.html with your tenant portal URL and upload it to your router hotspot directory:'}
                  </p>
                  <pre
                    className="font-mono-num overflow-x-auto rounded-xl border theme-border bg-[#080F1E]/85 p-4 text-xs text-[#F8FAFC]"
                    dir="ltr"
                  >
{`<form id="redirectForm" method="get" action="${subscriberUrl}">
  <input type="hidden" name="net" value="${network.slug}" />
  <input type="hidden" name="mac" value="$(mac)" />
  <input type="hidden" name="ip" value="$(ip)" />
  <input type="hidden" name="link-login-only" value="$(link-login-only)" />
  <input type="hidden" name="link-orig" value="$(link-orig)" />
</form>`}
                  </pre>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Reset to Default Confirmation Modal */}
      {resetConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="luxury-surface-elevated w-full max-w-md rounded-2xl p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-5 w-5 light-gold-text" />
                <h3 className="text-base font-bold light-gold-text">
                  {isAr ? 'تأكيد العودة للوضع الافتراضي' : 'Confirm Reset to Default'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="theme-btn-outline flex h-9 w-9 items-center justify-center rounded-lg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
              {isAr
                ? 'اختر نوع الاستعادة المطلوبة: استعادة الألوان والحواف الافتراضية فقط، أو تفريغ جميع البيانات المخصصة (المحافظ والباقات ونقاط البيع والإرشادات) والعودة لبوابة نظيفة جاهزة لبيانات شبكتك. ستبقى كروتك المولدة وحسابك كما هي.'
                : 'Choose reset scope: restore default eye-friendly colors & borders only, or wipe all customized wallets, packages, POS, and guide content back to a clean default portal. Your voucher cards and owner account remain intact.'}
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => void confirmResetToDefault('theme_only')}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl gold-gradient-bg px-4 text-xs font-extrabold"
              >
                <Palette className="h-3.5 w-3.5" />
                <span>
                  {isAr
                    ? 'استعادة الألوان والحواف الافتراضية فقط'
                    : 'Restore Default Colors & Borders Only'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void confirmResetToDefault('clean_all')}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border-2 border-red-500/80 bg-red-950/75 px-4 text-xs font-bold text-red-100 hover:bg-red-900/90"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>
                  {isAr
                    ? 'تفريغ البيانات والعودة للوضع الافتراضي النظيف'
                    : 'Clear Content & Reset to Clean Default'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="theme-btn-outline min-h-[40px] w-full rounded-xl px-4 text-xs font-semibold"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      <PortalFooter />
    </div>
  );
}
