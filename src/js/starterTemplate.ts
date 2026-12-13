import {STANDARD_SPEED_TIERS} from './i18n';
import {
  DEFAULT_NETWORK_THEME,
  type PublicNetworkConfig,
} from '../types/hotspot';

/**
 * Clean empty reset patch — clears all sample/custom content back to a
 * fresh commercial multi-tenant state with the default eye-friendly theme.
 */
export function buildCleanResetPatch(): Partial<PublicNetworkConfig> {
  return {
    tagline: '',
    welcomeMessage: '',
    religiousCard: '',
    continueTitle: '',
    continueMessage: '',
    supportPhone: '',
    supportHours: '',
    supportMessage: '',
    promoBannerText: '',
    promoBannerUrl: '',
    unifiedWalletCode: '',
    theme: {...DEFAULT_NETWORK_THEME},
    wallets: [],
    packages: [],
    posLocations: [],
    instructions: [],
  };
}

/**
 * Neutral commercial preview template (used ONLY when explicitly launching
 * an isolated sandbox preview or when an owner asks to load sample blocks).
 * Contains zero hardcoded real-world network names or phone numbers.
 */
export function buildDefaultTemplatePatch(
  isAr: boolean,
): Partial<PublicNetworkConfig> {
  return {
    tagline: isAr
      ? 'إنترنت فائق السرعة واستقرار عالي على مدار الساعة'
      : 'High-Speed Reliable Wi-Fi Around the Clock',
    welcomeMessage: isAr
      ? 'أهلاً بك في بوابة شبكتك. أدخل رقم الكرت أو اشترِ كرتك عبر المحافظ الإلكترونية فوراً.'
      : 'Welcome to your network portal. Enter your voucher or purchase via e-wallets.',
    religiousCard:
      '﴿ وَقُل رَّبِّ زِدْنِي عِلْمًا ﴾ — اللهم بارك لنا في أوقاتنا وأعمالنا.',
    continueTitle: isAr ? 'أكمل من حيث توقفت' : 'Continue Where You Left Off',
    continueMessage: isAr
      ? 'عد بسرعة إلى آخر كرت أو سرعة أو قسم استخدمته على هذا الجهاز.'
      : 'Jump right back to your last saved card, speed tier, or visited section.',
    supportPhone: '',
    supportHours: isAr ? 'يومياً · 8:00 ص – 11:00 م' : 'Daily · 8:00 AM – 11:00 PM',
    supportMessage: isAr
      ? 'خصّص رقم الدعم الفني ورابط واتساب من لوحة التحكم.'
      : 'Configure your support phone and WhatsApp contact in the Admin Console.',
    promoBannerText: isAr
      ? 'مساحة مخصصة لإعلانات وعروض شبكتك — قابلة للتعديل من لوحة التحكم'
      : 'Dedicated announcement banner for your network offers — editable from Admin Console',
    unifiedWalletCode: '000000',
    theme: {...DEFAULT_NETWORK_THEME},
    wallets: [
      {
        id: 'wal-sample-1',
        name: isAr ? 'محفظة دفع إلكترونية (نموذج)' : 'E-Wallet Payment (Sample)',
        code: '000000',
        icon: 'wallet',
        note: isAr ? 'قم بتعديل الاسم والكود من لوحة التحكم' : 'Edit name & code in Admin Console',
        steps: [
          isAr
            ? 'افتح تطبيق المحفظة أو البنك الإلكتروني واختر خدمة دفع كروت الشبكات.'
            : 'Open your e-wallet app and select Wi-Fi Card / Merchant Payment.',
          isAr
            ? 'أدخل كود الشبكة المخصص ثم اختر الفئة المطلوبة.'
            : 'Enter your network code and select the desired package.',
          isAr
            ? 'أكّد الدفع ليصلك رقم الكرت الرقمي للدخول فوراً.'
            : 'Confirm payment to receive your numeric voucher code.',
        ],
      },
    ],
    packages: [
      {
        id: 'pkg-sample-1',
        name: isAr ? 'باقة اقتصادية' : 'Economy Plan',
        speedLabel: STANDARD_SPEED_TIERS[2].ar,
        durationLabel: isAr ? 'ساعتان' : '2 Hours',
        price: 100,
        currency: 'ريال',
        description: isAr ? 'مناسبة للتصفح السريع وتطبيقات المراسلة' : 'Ideal for browsing & chat',
        featured: false,
      },
      {
        id: 'pkg-sample-2',
        name: isAr ? 'باقة قياسية' : 'Standard Plan',
        speedLabel: STANDARD_SPEED_TIERS[1].ar,
        durationLabel: isAr ? '12 ساعة' : '12 Hours',
        price: 200,
        currency: 'ريال',
        description: isAr ? 'سرعة متوازنة للاستخدام اليومي' : 'Balanced speed for daily use',
        featured: false,
      },
      {
        id: 'pkg-sample-3',
        name: isAr ? 'باقة متقدمة' : 'Plus Plan',
        speedLabel: STANDARD_SPEED_TIERS[3].ar,
        durationLabel: isAr ? '24 ساعة' : '24 Hours',
        price: 300,
        currency: 'ريال',
        description: isAr ? 'ثبات ممتاز للفيديو والاجتماعات' : 'Great stability for video & calls',
        featured: true,
      },
      {
        id: 'pkg-sample-4',
        name: isAr ? 'باقة فائقة' : 'Ultra Plan',
        speedLabel: STANDARD_SPEED_TIERS[0].ar,
        durationLabel: isAr ? '7 أيام' : '7 Days',
        price: 1200,
        currency: 'ريال',
        description: isAr ? 'أعلى أولوية في السرعة والأداء' : 'Top priority speed & performance',
        featured: true,
      },
    ],
    posLocations: [
      {
        id: 'pos-sample-1',
        name: isAr ? 'نقطة بيع معتمدة (نموذج)' : 'Authorized Point of Sale (Sample)',
        area: isAr ? 'أضف اسم المنطقة من لوحة التحكم' : 'Add area from Admin Console',
        hours: isAr ? '8 صباحاً – 11 مساءً' : '8:00 AM – 11:00 PM',
        phone: '',
      },
    ],
    instructions: [
      {
        id: 'guide-sample-1',
        question: isAr ? 'كيف أدخل بالإنترنت بعد شراء الكرت؟' : 'How do I connect after buying a voucher?',
        answer: isAr
          ? 'أدخل رقم الكرت المكون من 8 أو 9 أرقام في خانة الدخول، اختر السرعة المناسبة، ثم اضغط تسجيل الدخول والتحقق الفوري.'
          : 'Enter your 8- or 9-digit card number in the login box, pick your speed tier, and tap Login & Verify.',
      },
    ],
  };
}
