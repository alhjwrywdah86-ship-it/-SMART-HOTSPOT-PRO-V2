import {
  BarChart3,
  Check,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  ImagePlus,
  Layers,
  Lock,
  LogOut,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  Server,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Wallet,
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
import {getStoredLanguage, setStoredLanguage} from '../js/storage';
import type {
  HotspotCard,
  Language,
  NetworkStats,
  PublicNetworkConfig,
  SalesLog,
} from '../types/hotspot';
import {PortalFooter} from './PortalFooter';
import {PortalHeader} from './PortalHeader';

type AdminTab = 'overview' | 'identity' | 'wallets' | 'packages' | 'cards' | 'integrations';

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

  // New Wallet Draft
  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletCode, setNewWalletCode] = useState('');
  const [newWalletNote, setNewWalletNote] = useState('');
  const [newWalletSteps, setNewWalletSteps] = useState('');

  // New Package Draft
  const [newPkgName, setNewPkgName] = useState('');
  const [newPkgSpeed, setNewPkgSpeed] = useState(STANDARD_SPEED_TIERS[3].ar);
  const [newPkgDuration, setNewPkgDuration] = useState('');
  const [newPkgPrice, setNewPkgPrice] = useState(200);
  const [newPkgCurrency, setNewPkgCurrency] = useState('ريال');
  const [newPkgDesc, setNewPkgDesc] = useState('');

  // New POS Draft
  const [newPosName, setNewPosName] = useState('');
  const [newPosArea, setNewPosArea] = useState('');
  const [newPosPhone, setNewPosPhone] = useState('');
  const [newPosHours, setNewPosHours] = useState('');

  // New Guide Draft
  const [newGuideQ, setNewGuideQ] = useState('');
  const [newGuideA, setNewGuideA] = useState('');

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isAr ? 'rtl' : 'ltr';
    setStoredLanguage(lang);
  }, [isAr, lang]);

  useEffect(() => {
    void getSystemMode().then(setMode);
  }, []);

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
      const updated = await adminUpdateNetwork(token, override || network);
      setNetwork(updated);
      showToast(isAr ? 'تم حفظ إعدادات الشبكة بنجاح' : 'Network settings saved');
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

  const applyStarterTemplate = async () => {
    if (!network || !token) return;
    const starter: Partial<PublicNetworkConfig> = {
      tagline: network.tagline || (isAr ? 'إنترنت فائق السرعة واستقرار عالي' : 'High-Speed Reliable Wi-Fi'),
      welcomeMessage:
        network.welcomeMessage ||
        (isAr
          ? 'أهلاً بك في بوابة شبكتنا. أدخل رقم الكرت أو اشترِ عبر المحافظ الإلكترونية فوراً.'
          : 'Welcome to our network portal. Enter your voucher or purchase via e-wallets.'),
      religiousCard:
        network.religiousCard ||
        '﴿ وَقُل رَّبِّ زِدْنِي عِلْمًا ﴾ — اللهم بارك لنا في أوقاتنا وأعمالنا.',
      unifiedWalletCode: network.unifiedWalletCode || '100200',
      wallets:
        network.wallets.length > 0
          ? network.wallets
          : [
              {
                id: crypto.randomUUID(),
                name: isAr ? 'محفظة تجارية (قابلة للتعديل)' : 'Commercial Wallet (Editable)',
                code: '100200',
                note: isAr ? 'متاح 24 ساعة بدون إنترنت' : 'Available 24/7 offline',
                steps: [
                  isAr ? 'افتح تطبيق المحفظة واختر الدفع للمتاجر / نقاط البيع.' : 'Open wallet app and select Merchant Payment.',
                  isAr ? 'أدخل كود الشبكة الموحد وحدد مبلغ الباقة.' : 'Enter the unified network code and package amount.',
                  isAr ? 'ستصلك رسالة تحتوي على رقم الكرت للدخول فوراً.' : 'Receive your numeric voucher code immediately.',
                ],
              },
            ],
      packages:
        network.packages.length > 0
          ? network.packages
          : [
              {
                id: crypto.randomUUID(),
                name: isAr ? 'باقة ساعتين' : '2-Hour Pass',
                speedLabel: STANDARD_SPEED_TIERS[3].ar,
                durationLabel: isAr ? 'ساعتان' : '2 Hours',
                price: 100,
                currency: 'ريال',
                description: isAr ? 'مناسبة للتصفح السريع والواتساب' : 'Great for quick browsing',
              },
              {
                id: crypto.randomUUID(),
                name: isAr ? 'باقة يوم كامل' : '24-Hour Pass',
                speedLabel: STANDARD_SPEED_TIERS[4].ar,
                durationLabel: isAr ? '24 ساعة' : '24 Hours',
                price: 250,
                currency: 'ريال',
                description: isAr ? 'سرعة عالية طوال اليوم' : 'High speed all day',
              },
              {
                id: crypto.randomUUID(),
                name: isAr ? 'باقة أسبوعية' : 'Weekly Pass',
                speedLabel: STANDARD_SPEED_TIERS[5].ar,
                durationLabel: isAr ? '7 أيام' : '7 Days',
                price: 1000,
                currency: 'ريال',
                description: isAr ? 'مخصصة للاستخدام المستمر والبث' : 'For continuous streaming & work',
              },
            ],
      instructions:
        network.instructions.length > 0
          ? network.instructions
          : [
              {
                id: crypto.randomUUID(),
                question: isAr ? 'كيف أدخل بالإنترنت بعد شراء الكرت؟' : 'How do I connect after buying a voucher?',
                answer: isAr
                  ? 'أدخل رقم الكرت المكون من 8 أو 9 أرقام في خانة الدخول واضغط تسجيل الدخول والتحقق الفوري.'
                  : 'Enter your 8- or 9-digit card number in the login field and tap Login & Verify.',
              },
            ],
    };
    await handleSaveNetwork(starter);
  };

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
    const headers = ['CardNumber', 'Password', 'Speed', 'Duration', 'Price', 'Currency', 'Status', 'Batch', 'CreatedAt', 'UsedAt'];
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
    <div className="flex min-h-screen flex-col bg-[#070709] text-[#F5F3EE]">
      <PortalHeader
        lang={lang}
        onToggleLang={() => setLang((p) => (p === 'ar' ? 'en' : 'ar'))}
        mode={mode}
        brandTitle={network ? `${network.name} · Admin` : 'SMART HOTSPOT PRO · Admin'}
        page="admin"
      />

      {toast && (
        <div className="no-print fixed bottom-6 end-6 z-50 rounded-xl border border-[#D4AF37]/50 bg-[#14141B] px-4 py-3 text-xs font-bold text-[#F0CF6B] shadow-2xl">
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
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D4AF37]/40 bg-[#121218]">
                  <ShieldCheck className="h-6 w-6 text-[#D4AF37]" />
                </div>
                <h1 className="font-display text-xl font-bold gold-gradient-text sm:text-2xl">
                  {isAr ? 'لوحة تحكم مالك الشبكة' : 'Network Owner Console'}
                </h1>
                <p className="mt-1 text-xs text-[#C8C2B4]">
                  {isAr
                    ? 'عزل كامل للبيانات لكل شبكة (Multi-Tenant)'
                    : 'Strict multi-tenant isolation per network'}
                </p>
              </div>

              {/* Segmented Auth Mode */}
              <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-[#D4AF37]/20 bg-[#0B0B10] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError('');
                  }}
                  className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                    authMode === 'register'
                      ? 'gold-gradient-bg'
                      : 'text-[#C8C2B4] hover:text-[#F5F3EE]'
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
                      : 'text-[#C8C2B4] hover:text-[#F5F3EE]'
                  }`}
                >
                  {isAr ? 'دخول شبكة قائمة' : 'Owner Sign In'}
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#C8C2B4]">
                    {isAr
                      ? 'معرّف الشبكة (إنجليزي بدون مسافات، مثال: my_net)'
                      : 'Network Slug (English, no spaces, e.g. my_net)'}
                  </label>
                  <input
                    type="text"
                    required
                    value={authSlug}
                    onChange={(e) => setAuthSlug(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                    placeholder="alnoor_net"
                    className="font-mono-num min-h-[46px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3.5 text-sm text-[#F0CF6B] outline-none focus:border-[#D4AF37]"
                  />
                </div>

                {authMode === 'register' && (
                  <>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#C8C2B4]">
                        {isAr ? 'اسم الشبكة التجاري' : 'Commercial Network Name'}
                      </label>
                      <input
                        type="text"
                        required
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        placeholder={isAr ? 'اكتب اسم شبكتك هنا' : 'Enter your network name'}
                        className="min-h-[46px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3.5 text-sm text-[#F5F3EE] outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#C8C2B4]">
                        {isAr ? 'البريد الإلكتروني للمالك' : 'Owner Email'}
                      </label>
                      <input
                        type="email"
                        required
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        placeholder="owner@example.com"
                        className="min-h-[46px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3.5 text-sm text-[#F5F3EE] outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#C8C2B4]">
                    {isAr ? 'كلمة المرور' : 'Password'}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="••••••"
                    className="min-h-[46px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3.5 text-sm text-[#F5F3EE] outline-none focus:border-[#D4AF37]"
                  />
                </div>

                {authError && (
                  <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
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
            {/* Console Sub-bar: Tenant Identity & Logout */}
            <div className="luxury-surface flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-4">
              <div>
                <div className="flex items-center gap-2 text-base font-bold text-[#F5F3EE]">
                  <span>{network.name}</span>
                  <span className="text-[#D4AF37]">·</span>
                  <span className="font-mono-num text-xs text-[#F0CF6B]">?net={network.slug}</span>
                </div>
                <div className="mt-0.5 text-xs text-[#C8C2B4]">{ownerEmail}</div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={applyStarterTemplate}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-[#15151C] px-3.5 py-2 text-xs font-semibold text-[#F0CF6B] hover:border-[#D4AF37]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{isAr ? 'تعبئة قوالب البداية' : 'Load Starter Template'}</span>
                </button>

                <a
                  href={`./index.html?net=${encodeURIComponent(network.slug)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/30 bg-[#15151C] px-3.5 py-2 text-xs font-semibold text-[#F5F3EE] hover:border-[#D4AF37]"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[#D4AF37]" />
                  <span>{isAr ? 'معاينة بوابة المشترك' : 'Preview Portal'}</span>
                </a>

                <button
                  type="button"
                  onClick={() => {
                    setToken('');
                    setNetwork(null);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-950/30 px-3.5 py-2 text-xs font-semibold text-red-200 hover:bg-red-900/40"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{isAr ? 'خروج' : 'Sign Out'}</span>
                </button>
              </div>
            </div>

            {/* Navigation Tabs */}
            <nav className="flex flex-wrap gap-1.5 rounded-2xl border border-[#D4AF37]/20 bg-[#0D0D12] p-1.5">
              {(
                [
                  {id: 'overview', icon: BarChart3, label: isAr ? 'الإحصائيات والتقارير' : 'Overview & Logs'},
                  {id: 'identity', icon: Settings, label: isAr ? 'هوية الشبكة والإعلانات' : 'Identity & Ads'},
                  {id: 'wallets', icon: Wallet, label: isAr ? 'المحافظ والكود الموحد' : 'Wallets'},
                  {id: 'packages', icon: Layers, label: isAr ? 'الباقات ونقاط البيع' : 'Packages & POS'},
                  {id: 'cards', icon: CreditCard, label: isAr ? 'إدارة وتوليد الكروت' : 'Voucher Cards'},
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
                    className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                      active
                        ? 'gold-gradient-bg'
                        : 'text-[#C8C2B4] hover:bg-[#171720] hover:text-[#F5F3EE]'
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
                  <div className="luxury-surface rounded-2xl p-5">
                    <div className="text-xs text-[#C8C2B4]">
                      {isAr ? 'إجمالي الكروت' : 'Total Cards'}
                    </div>
                    <div className="font-mono-num mt-2 text-3xl font-extrabold text-[#F5F3EE]">
                      {stats.totalCards}
                    </div>
                  </div>
                  <div className="luxury-surface rounded-2xl p-5">
                    <div className="text-xs text-[#C8C2B4]">
                      {isAr ? 'الكروت المتاحة' : 'Available Cards'}
                    </div>
                    <div className="font-mono-num mt-2 text-3xl font-extrabold text-emerald-400">
                      {stats.availableCards}
                    </div>
                  </div>
                  <div className="luxury-surface rounded-2xl p-5">
                    <div className="text-xs text-[#C8C2B4]">
                      {isAr ? 'الكروت المستخدمة' : 'Used Cards'}
                    </div>
                    <div className="font-mono-num mt-2 text-3xl font-extrabold text-[#F0CF6B]">
                      {stats.usedCards}
                    </div>
                  </div>
                  <div className="luxury-surface rounded-2xl p-5">
                    <div className="text-xs text-[#C8C2B4]">
                      {isAr ? 'إجمالي المبيعات' : 'Total Sales'}
                    </div>
                    <div className="font-mono-num mt-2 text-3xl font-extrabold gold-gradient-text">
                      {stats.totalSales} {stats.currency}
                    </div>
                  </div>
                </div>

                {/* Subscriber Link Generator */}
                <div className="luxury-surface flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#D4AF37]">
                      {isAr ? 'رابط بوابة المشترك الخاصة بشبكتك' : 'Your Tenant Subscriber Portal Link'}
                    </div>
                    <div className="font-mono-num mt-1 truncate text-sm text-[#F5F3EE]">
                      {subscriberUrl}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyValue('sub-url', subscriberUrl)}
                    className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl gold-gradient-bg px-4 text-xs font-bold"
                  >
                    {copiedId === 'sub-url' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    <span>{copiedId === 'sub-url' ? (isAr ? 'تم النسخ' : 'Copied') : (isAr ? 'نسخ الرابط' : 'Copy Link')}</span>
                  </button>
                </div>

                {/* Activity & Sales Log */}
                <div className="luxury-surface rounded-2xl p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#F5F3EE]">
                      {isAr ? 'سجل العمليات والمبيعات' : 'Operations & Sales Log'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => void refreshDashboard(token)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[#F0CF6B] hover:underline"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>{isAr ? 'تحديث' : 'Refresh'}</span>
                    </button>
                  </div>

                  {logs.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#8F897C]">
                      {isAr ? 'لا توجد عمليات مسجلة بعد.' : 'No operations logged yet.'}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-start text-xs">
                        <thead>
                          <tr className="border-b border-[#D4AF37]/20 text-[#C8C2B4]">
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'النوع' : 'Event'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'الكرت / الدفعة' : 'Card / Batch'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'السرعة' : 'Speed'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'القيمة' : 'Amount'}</th>
                            <th className="py-2.5 text-start">{isAr ? 'التوقيت' : 'Timestamp'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#D4AF37]/10">
                          {logs.slice(0, 40).map((log) => (
                            <tr key={log.id} className="hover:bg-[#16161E]">
                              <td className="py-2.5 pe-3 font-semibold text-[#F0CF6B]">
                                {log.eventType === 'redeem'
                                  ? isAr
                                    ? 'تفعيل كرت'
                                    : 'Redeem'
                                  : isAr
                                    ? 'توليد دفعة'
                                    : 'Generate'}
                              </td>
                              <td className="font-mono-num py-2.5 pe-3 text-[#F5F3EE]">
                                {log.cardNumber}
                              </td>
                              <td className="py-2.5 pe-3 text-[#C8C2B4]">{log.speedLabel}</td>
                              <td className="font-mono-num py-2.5 pe-3 text-[#F5F3EE]">
                                {log.amount} {log.currency}
                              </td>
                              <td className="font-mono-num py-2.5 text-[#8F897C]">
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

            {/* TAB 2: NETWORK IDENTITY & ADS */}
            {activeTab === 'identity' && (
              <div className="luxury-surface space-y-5 rounded-2xl p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-[#F5F3EE]">
                    {isAr ? 'تخصيص هوية الشبكة والإعلان' : 'Customize Network Identity & Banner'}
                  </h2>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveNetwork()}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl gold-gradient-bg px-4 text-xs font-bold"
                  >
                    <Save className="h-4 w-4" />
                    <span>{saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? 'حفظ التغييرات' : 'Save Changes')}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#C8C2B4]">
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
                      className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3.5 text-sm text-[#F0CF6B] outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#C8C2B4]">
                      {isAr ? 'اسم الشبكة' : 'Network Name'}
                    </label>
                    <input
                      type="text"
                      value={network.name}
                      onChange={(e) => setNetwork({...network, name: e.target.value})}
                      className="min-h-[44px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3.5 text-sm text-[#F5F3EE] outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#C8C2B4]">
                      {isAr ? 'العبارة التعريفية' : 'Tagline'}
                    </label>
                    <input
                      type="text"
                      value={network.tagline}
                      onChange={(e) => setNetwork({...network, tagline: e.target.value})}
                      className="min-h-[44px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3.5 text-sm text-[#F5F3EE] outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#C8C2B4]">
                      {isAr ? 'رقم خدمة العملاء' : 'Customer Support Phone'}
                    </label>
                    <input
                      type="text"
                      value={network.supportPhone}
                      onChange={(e) => setNetwork({...network, supportPhone: e.target.value})}
                      className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3.5 text-sm text-[#F5F3EE] outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#C8C2B4]">
                    {isAr ? 'الرسالة الترحيبية' : 'Welcome Message'}
                  </label>
                  <textarea
                    rows={2}
                    value={network.welcomeMessage}
                    onChange={(e) => setNetwork({...network, welcomeMessage: e.target.value})}
                    className="w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] p-3 text-sm text-[#F5F3EE] outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#C8C2B4]">
                    {isAr ? 'العبارة الدينية / بطاقة آية أو ذكر أو توعية' : 'Religious / Awareness Card'}
                  </label>
                  <textarea
                    rows={2}
                    value={network.religiousCard}
                    onChange={(e) => setNetwork({...network, religiousCard: e.target.value})}
                    className="w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] p-3 text-sm text-[#F5F3EE] outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#C8C2B4]">
                      {isAr ? 'نص بنر العروض / الإعلان' : 'Promo Banner / Ad Text'}
                    </label>
                    <input
                      type="text"
                      value={network.promoBannerText}
                      onChange={(e) => setNetwork({...network, promoBannerText: e.target.value})}
                      className="min-h-[44px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3.5 text-sm text-[#F5F3EE] outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#C8C2B4]">
                      {isAr ? 'رابط العرض (اختياري https://...)' : 'Promo Banner URL (optional)'}
                    </label>
                    <input
                      type="url"
                      value={network.promoBannerUrl}
                      onChange={(e) => setNetwork({...network, promoBannerUrl: e.target.value})}
                      className="min-h-[44px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3.5 text-sm text-[#F5F3EE] outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                {/* Logo Upload */}
                <div className="flex flex-wrap items-center gap-4 border-t border-[#D4AF37]/15 pt-4">
                  {network.logoUrl && (
                    <img
                      src={network.logoUrl}
                      alt={network.name}
                      className="h-16 w-16 rounded-2xl border border-[#D4AF37]/30 object-cover"
                    />
                  )}
                  <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#D4AF37]/35 bg-[#15151C] px-4 text-xs font-bold text-[#F0CF6B] hover:border-[#D4AF37]">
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
                      className="text-xs text-red-300 hover:underline"
                    >
                      {isAr ? 'إزالة الشعار' : 'Remove Logo'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: WALLETS & UNIFIED CODE */}
            {activeTab === 'wallets' && (
              <div className="space-y-6">
                <div className="luxury-surface space-y-4 rounded-2xl p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-[#F5F3EE]">
                      {isAr ? 'كود الشبكة الموحد وإدارة المحافظ' : 'Unified Code & E-Wallets'}
                    </h2>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveNetwork()}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl gold-gradient-bg px-4 text-xs font-bold"
                    >
                      <Save className="h-4 w-4" />
                      <span>{isAr ? 'حفظ المحافظ' : 'Save Wallets'}</span>
                    </button>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#C8C2B4]">
                      {isAr ? 'كود الشبكة الموحد' : 'Unified Network Code'}
                    </label>
                    <input
                      type="text"
                      value={network.unifiedWalletCode}
                      onChange={(e) =>
                        setNetwork({...network, unifiedWalletCode: e.target.value})
                      }
                      className="font-mono-num min-h-[44px] max-w-xs rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3.5 text-sm font-bold text-[#F0CF6B] outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  {/* Add Wallet Form */}
                  <div className="grid grid-cols-1 gap-3 border-t border-[#D4AF37]/15 pt-4 sm:grid-cols-3">
                    <input
                      type="text"
                      value={newWalletName}
                      onChange={(e) => setNewWalletName(e.target.value)}
                      placeholder={isAr ? 'اسم المحفظة / البنك' : 'Wallet / Bank Name'}
                      className="min-h-[44px] rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-xs text-[#F5F3EE]"
                    />
                    <input
                      type="text"
                      value={newWalletCode}
                      onChange={(e) => setNewWalletCode(e.target.value)}
                      placeholder={isAr ? 'كود الشراء / التاجر' : 'Merchant Code'}
                      className="font-mono-num min-h-[44px] rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-xs text-[#F0CF6B]"
                    />
                    <input
                      type="text"
                      value={newWalletNote}
                      onChange={(e) => setNewWalletNote(e.target.value)}
                      placeholder={isAr ? 'ملاحظة قصيرة (اختياري)' : 'Short note (optional)'}
                      className="min-h-[44px] rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-xs text-[#F5F3EE]"
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={newWalletSteps}
                    onChange={(e) => setNewWalletSteps(e.target.value)}
                    placeholder={
                      isAr
                        ? 'اكتب خطوات الشراء والدفع (كل خطوة في سطر مستقل)...'
                        : 'Enter purchase steps (one step per line)...'
                    }
                    className="w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] p-3 text-xs text-[#F5F3EE]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newWalletName.trim() || !newWalletCode.trim()) return;
                      const steps = newWalletSteps
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      const nextWallets = [
                        ...network.wallets,
                        {
                          id: crypto.randomUUID(),
                          name: newWalletName.trim(),
                          code: newWalletCode.trim(),
                          note: newWalletNote.trim(),
                          steps,
                        },
                      ];
                      setNetwork({...network, wallets: nextWallets});
                      setNewWalletName('');
                      setNewWalletCode('');
                      setNewWalletNote('');
                      setNewWalletSteps('');
                    }}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#15151C] px-4 text-xs font-bold text-[#F0CF6B] hover:border-[#D4AF37]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isAr ? 'إضافة المحفظة' : 'Add Wallet'}</span>
                  </button>
                </div>

                {/* Wallets List */}
                <div className="luxury-surface divide-y divide-[#D4AF37]/15 rounded-2xl p-5">
                  {network.wallets.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#8F897C]">
                      {isAr ? 'لا توجد محافظ مضافة بعد.' : 'No wallets added yet.'}
                    </p>
                  ) : (
                    network.wallets.map((w) => (
                      <div key={w.id} className="flex items-start justify-between gap-4 py-3.5">
                        <div>
                          <div className="text-sm font-bold text-[#F5F3EE]">
                            {w.name} ·{' '}
                            <span className="font-mono-num text-[#F0CF6B]">{w.code}</span>
                          </div>
                          {w.steps.length > 0 && (
                            <div className="mt-1 text-xs text-[#C8C2B4]">
                              {w.steps.length} {isAr ? 'خطوات شراء' : 'steps'}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setNetwork({
                              ...network,
                              wallets: network.wallets.filter((x) => x.id !== w.id),
                            })
                          }
                          className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-red-500/30 text-red-300 hover:bg-red-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: PACKAGES, POS & GUIDE */}
            {activeTab === 'packages' && (
              <div className="space-y-6">
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveNetwork()}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl gold-gradient-bg px-5 text-xs font-bold"
                  >
                    <Save className="h-4 w-4" />
                    <span>{isAr ? 'حفظ الباقات ونقاط البيع والإرشادات' : 'Save All Sections'}</span>
                  </button>
                </div>

                {/* Packages */}
                <div className="luxury-surface space-y-4 rounded-2xl p-6">
                  <h3 className="text-base font-bold text-[#F5F3EE]">
                    {isAr ? 'إدارة الباقات والسرعات والأسعار' : 'Packages, Speeds & Pricing'}
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <input
                      type="text"
                      value={newPkgName}
                      onChange={(e) => setNewPkgName(e.target.value)}
                      placeholder={isAr ? 'اسم الباقة (مثال: باقة يومية)' : 'Package Name'}
                      className="min-h-[42px] rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-xs"
                    />
                    <select
                      value={newPkgSpeed}
                      onChange={(e) => setNewPkgSpeed(e.target.value)}
                      className="min-h-[42px] rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-xs"
                    >
                      {STANDARD_SPEED_TIERS.map((s) => (
                        <option key={s.id} value={isAr ? s.ar : s.en}>
                          {isAr ? s.ar : s.en}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={newPkgDuration}
                      onChange={(e) => setNewPkgDuration(e.target.value)}
                      placeholder={isAr ? 'المدة (مثال: 24 ساعة)' : 'Duration (e.g. 24h)'}
                      className="min-h-[42px] rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      value={newPkgPrice}
                      onChange={(e) => setNewPkgPrice(Number(e.target.value))}
                      placeholder={isAr ? 'السعر' : 'Price'}
                      className="font-mono-num min-h-[42px] rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-xs"
                    />
                    <input
                      type="text"
                      value={newPkgCurrency}
                      onChange={(e) => setNewPkgCurrency(e.target.value)}
                      placeholder={isAr ? 'العملة' : 'Currency'}
                      className="min-h-[42px] rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-xs"
                    />
                    <input
                      type="text"
                      value={newPkgDesc}
                      onChange={(e) => setNewPkgDesc(e.target.value)}
                      placeholder={isAr ? 'وصف مختصر' : 'Short description'}
                      className="min-h-[42px] rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newPkgName.trim() || !newPkgDuration.trim()) return;
                      setNetwork({
                        ...network,
                        packages: [
                          ...network.packages,
                          {
                            id: crypto.randomUUID(),
                            name: newPkgName.trim(),
                            speedLabel: newPkgSpeed,
                            durationLabel: newPkgDuration.trim(),
                            price: newPkgPrice,
                            currency: newPkgCurrency.trim() || 'ريال',
                            description: newPkgDesc.trim(),
                          },
                        ],
                      });
                      setNewPkgName('');
                      setNewPkgDuration('');
                      setNewPkgDesc('');
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#15151C] px-4 text-xs font-bold text-[#F0CF6B]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isAr ? 'إضافة باقة' : 'Add Package'}</span>
                  </button>

                  <div className="divide-y divide-[#D4AF37]/15">
                    {network.packages.map((p) => (
                      <div key={p.id} className="flex items-center justify-between py-2.5 text-xs">
                        <div>
                          <span className="font-bold text-[#F5F3EE]">{p.name}</span> ·{' '}
                          <span className="text-[#D4AF37]">{p.speedLabel}</span> ·{' '}
                          <span className="text-[#C8C2B4]">{p.durationLabel}</span> ·{' '}
                          <span className="font-mono-num font-bold text-[#F0CF6B]">
                            {p.price} {p.currency}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setNetwork({
                              ...network,
                              packages: network.packages.filter((x) => x.id !== p.id),
                            })
                          }
                          className="text-red-300 hover:text-red-200"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* POS Locations */}
                <div className="luxury-surface space-y-4 rounded-2xl p-6">
                  <h3 className="text-base font-bold text-[#F5F3EE]">
                    {isAr ? 'نقاط البيع' : 'Points of Sale'}
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <input
                      type="text"
                      value={newPosName}
                      onChange={(e) => setNewPosName(e.target.value)}
                      placeholder={isAr ? 'اسم المحل / البقالة' : 'Shop Name'}
                      className="min-h-[42px] rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-xs"
                    />
                    <input
                      type="text"
                      value={newPosArea}
                      onChange={(e) => setNewPosArea(e.target.value)}
                      placeholder={isAr ? 'الحي / الشارع' : 'Area / Street'}
                      className="min-h-[42px] rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-xs"
                    />
                    <input
                      type="text"
                      value={newPosPhone}
                      onChange={(e) => setNewPosPhone(e.target.value)}
                      placeholder={isAr ? 'رقم الهاتف' : 'Phone'}
                      className="font-mono-num min-h-[42px] rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-xs"
                    />
                    <input
                      type="text"
                      value={newPosHours}
                      onChange={(e) => setNewPosHours(e.target.value)}
                      placeholder={isAr ? 'ساعات العمل' : 'Hours'}
                      className="min-h-[42px] rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newPosName.trim()) return;
                      setNetwork({
                        ...network,
                        posLocations: [
                          ...network.posLocations,
                          {
                            id: crypto.randomUUID(),
                            name: newPosName.trim(),
                            area: newPosArea.trim(),
                            phone: newPosPhone.trim(),
                            hours: newPosHours.trim(),
                          },
                        ],
                      });
                      setNewPosName('');
                      setNewPosArea('');
                      setNewPosPhone('');
                      setNewPosHours('');
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#15151C] px-4 text-xs font-bold text-[#F0CF6B]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{isAr ? 'إضافة نقطة بيع' : 'Add POS'}</span>
                  </button>

                  <div className="divide-y divide-[#D4AF37]/15">
                    {network.posLocations.map((pos) => (
                      <div key={pos.id} className="flex items-center justify-between py-2.5 text-xs">
                        <span>
                          <strong className="text-[#F5F3EE]">{pos.name}</strong> · {pos.area} ·{' '}
                          {pos.phone}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setNetwork({
                              ...network,
                              posLocations: network.posLocations.filter((x) => x.id !== pos.id),
                            })
                          }
                          className="text-red-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Guide / FAQ */}
                <div className="luxury-surface space-y-4 rounded-2xl p-6">
                  <h3 className="text-base font-bold text-[#F5F3EE]">
                    {isAr ? 'إرشادات الاشتراك والأسئلة الشائعة' : 'Subscription Guide & FAQ'}
                  </h3>
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={newGuideQ}
                      onChange={(e) => setNewGuideQ(e.target.value)}
                      placeholder={isAr ? 'السؤال أو العنوان' : 'Question / Heading'}
                      className="min-h-[42px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-xs"
                    />
                    <textarea
                      rows={2}
                      value={newGuideA}
                      onChange={(e) => setNewGuideA(e.target.value)}
                      placeholder={isAr ? 'الشرح أو الإجابة' : 'Answer / Details'}
                      className="w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] p-3 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newGuideQ.trim() || !newGuideA.trim()) return;
                        setNetwork({
                          ...network,
                          instructions: [
                            ...network.instructions,
                            {
                              id: crypto.randomUUID(),
                              question: newGuideQ.trim(),
                              answer: newGuideA.trim(),
                            },
                          ],
                        });
                        setNewGuideQ('');
                        setNewGuideA('');
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/40 bg-[#15151C] px-4 text-xs font-bold text-[#F0CF6B]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{isAr ? 'إضافة إرشاد' : 'Add Guide Item'}</span>
                    </button>
                  </div>

                  <div className="divide-y divide-[#D4AF37]/15">
                    {network.instructions.map((g) => (
                      <div key={g.id} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                        <div>
                          <div className="font-bold text-[#F0CF6B]">{g.question}</div>
                          <div className="mt-0.5 text-[#C8C2B4]">{g.answer}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setNetwork({
                              ...network,
                              instructions: network.instructions.filter((x) => x.id !== g.id),
                            })
                          }
                          className="text-red-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: VOUCHER CARDS GENERATOR & TABLE */}
            {activeTab === 'cards' && (
              <div className="space-y-6">
                {/* Batch Generator */}
                <form
                  onSubmit={handleGenerateBatch}
                  className="luxury-surface space-y-4 rounded-2xl p-6"
                >
                  <h2 className="text-lg font-bold text-[#F5F3EE]">
                    {isAr
                      ? 'توليد دفعة كروت رقمية (من 1 إلى 500 كرت)'
                      : 'Generate Numeric Voucher Batch (1–500)'}
                  </h2>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-xs text-[#C8C2B4]">
                        {isAr ? 'العدد (1-500)' : 'Count (1-500)'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={500}
                        required
                        value={genCount}
                        onChange={(e) => setGenCount(Number(e.target.value))}
                        className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-sm text-[#F0CF6B]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-[#C8C2B4]">
                        {isAr ? 'طول رقم الكرت' : 'Card Digits'}
                      </label>
                      <select
                        value={genDigits}
                        onChange={(e) => setGenDigits(Number(e.target.value) === 9 ? 9 : 8)}
                        className="min-h-[44px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-sm"
                      >
                        <option value={8}>{isAr ? '8 خانات رقمية' : '8 Numeric Digits'}</option>
                        <option value={9}>{isAr ? '9 خانات رقمية' : '9 Numeric Digits'}</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-[#C8C2B4]">
                        {isAr ? 'السرعة / الباقة' : 'Speed / Profile'}
                      </label>
                      <select
                        value={genSpeed}
                        onChange={(e) => setGenSpeed(e.target.value)}
                        className="min-h-[44px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-sm"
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
                      <label className="mb-1 block text-xs text-[#C8C2B4]">
                        {isAr ? 'مدة الاشتراك' : 'Duration'}
                      </label>
                      <input
                        type="text"
                        required
                        value={genDuration}
                        onChange={(e) => setGenDuration(e.target.value)}
                        className="min-h-[44px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-[#C8C2B4]">
                        {isAr ? 'السعر' : 'Price'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        required
                        value={genPrice}
                        onChange={(e) => setGenPrice(Number(e.target.value))}
                        className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-[#C8C2B4]">
                        {isAr ? 'العملة' : 'Currency'}
                      </label>
                      <input
                        type="text"
                        value={genCurrency}
                        onChange={(e) => setGenCurrency(e.target.value)}
                        className="min-h-[44px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs text-[#C8C2B4]">
                        {isAr ? 'اسم الدفعة (اختياري)' : 'Batch Name (optional)'}
                      </label>
                      <input
                        type="text"
                        value={genBatchName}
                        onChange={(e) => setGenBatchName(e.target.value)}
                        placeholder="Batch-01"
                        className="min-h-[44px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-sm"
                      />
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 pt-5 text-xs text-[#C8C2B4]">
                      <input
                        type="checkbox"
                        checked={genIncludePin}
                        onChange={(e) => setGenIncludePin(e.target.checked)}
                        className="h-4 w-4 accent-[#D4AF37]"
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

                {/* Cards Table + Print + CSV */}
                <div className="luxury-surface space-y-4 rounded-2xl p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 start-3 h-3.5 w-3.5 -translate-y-1/2 text-[#D4AF37]" />
                        <input
                          type="search"
                          value={cardSearch}
                          onChange={(e) => setCardSearch(e.target.value)}
                          placeholder={isAr ? 'بحث برقم الكرت أو الدفعة...' : 'Search card or batch...'}
                          className="min-h-[40px] rounded-xl border border-[#D4AF37]/25 bg-[#09090D] ps-9 pe-3 text-xs"
                        />
                      </div>

                      <select
                        value={cardStatusFilter}
                        onChange={(e) =>
                          setCardStatusFilter(e.target.value as 'all' | 'available' | 'used')
                        }
                        className="min-h-[40px] rounded-xl border border-[#D4AF37]/25 bg-[#09090D] px-3 text-xs"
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
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-[#15151C] px-3.5 text-xs font-bold text-[#F0CF6B]"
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
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-950/30 px-3 text-xs font-semibold text-red-200"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{isAr ? 'حذف المستخدمة' : 'Clear Used'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {filteredCards.length === 0 ? (
                    <p className="py-10 text-center text-xs text-[#8F897C]">
                      {isAr
                        ? 'لا توجد كروت مطابقة. قم بتوليد دفعة جديدة من الأعلى.'
                        : 'No matching vouchers. Generate a batch above.'}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-start text-xs">
                        <thead>
                          <tr className="border-b border-[#D4AF37]/20 text-[#C8C2B4]">
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'رقم الكرت' : 'Card #'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'كلمة المرور' : 'PIN'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'السرعة' : 'Speed'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'المدة' : 'Duration'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'السعر' : 'Price'}</th>
                            <th className="py-2.5 pe-3 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                            <th className="py-2.5 text-end">{isAr ? 'إجراء' : 'Action'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#D4AF37]/10">
                          {filteredCards.slice(0, 200).map((c) => (
                            <tr key={c.id} className="hover:bg-[#16161E]">
                              <td className="font-mono-num py-2.5 pe-3 font-bold text-[#F0CF6B]">
                                {c.cardNumber}
                              </td>
                              <td className="font-mono-num py-2.5 pe-3 text-[#C8C2B4]">
                                {c.password}
                              </td>
                              <td className="py-2.5 pe-3 text-[#F5F3EE]">{c.speedLabel}</td>
                              <td className="py-2.5 pe-3 text-[#C8C2B4]">{c.durationLabel}</td>
                              <td className="font-mono-num py-2.5 pe-3 text-[#F5F3EE]">
                                {c.price} {c.currency}
                              </td>
                              <td className="py-2.5 pe-3 font-semibold">
                                {c.status === 'available' ? (
                                  <span className="text-emerald-400">
                                    {isAr ? 'متاح' : 'Available'}
                                  </span>
                                ) : (
                                  <span className="text-amber-300">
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

            {/* TAB 6: SUPABASE & MIKROTIK INTEGRATIONS */}
            {activeTab === 'integrations' && (
              <div className="space-y-6">
                <div className="luxury-surface space-y-3 rounded-2xl p-6">
                  <h2 className="text-lg font-bold text-[#F5F3EE]">
                    {isAr ? 'الربط السحابي (Supabase Multi-Tenant)' : 'Supabase Multi-Tenant Cloud'}
                  </h2>
                  <p className="text-xs leading-relaxed text-[#C8C2B4]">
                    {isAr
                      ? 'النظام مهيأ للربط المباشر مع جداول Supabase (networks, cards, sales_logs) ودوال التحقق الآمنة (get_public_network, redeem_hotspot_card) مع التبديل التلقائي للوضع المحلي عند عدم توفر الاتصال السحابي.'
                      : 'Ready for Supabase tables (networks, cards, sales_logs) and RPC functions (get_public_network, redeem_hotspot_card) with seamless local fallback.'}
                  </p>
                  <div className="font-mono-num rounded-xl border border-[#D4AF37]/20 bg-[#09090D] p-3 text-xs text-[#F0CF6B]">
                    Supabase Endpoint: https://cxnkbjxqrsvrvpprpwsi.supabase.co
                  </div>
                </div>

                <div className="luxury-surface space-y-3 rounded-2xl p-6">
                  <h2 className="text-lg font-bold text-[#F5F3EE]">
                    {isAr ? 'توجيه MikroTik Hotspot' : 'MikroTik Hotspot Redirect'}
                  </h2>
                  <p className="text-xs text-[#C8C2B4]">
                    {isAr
                      ? 'ضع الرابط التالي في ملف mikrotik/login.html وارفع الملف إلى مجلد hotspot في الراوتر:'
                      : 'Configure mikrotik/login.html with your tenant portal URL and upload it to your router hotspot directory:'}
                  </p>
                  <pre className="font-mono-num overflow-x-auto rounded-xl border border-[#D4AF37]/20 bg-[#09090D] p-4 text-xs text-[#F5F3EE]" dir="ltr">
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

      <PortalFooter />
    </div>
  );
}
