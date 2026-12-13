import {STANDARD_SPEED_TIERS} from './i18n';
import {
  DEFAULT_NETWORK_THEME,
  type PublicNetworkConfig,
} from '../types/hotspot';

export function buildDefaultTemplatePatch(
  isAr: boolean,
): Partial<PublicNetworkConfig> {
  return {
    tagline: isAr
      ? 'إنترنت فائق السرعة واستقرار عالي على مدار الساعة'
      : 'High-Speed Reliable Wi-Fi Around the Clock',
    welcomeMessage: isAr
      ? 'أهلاً بك في بوابة شبكتنا. أدخل رقم الكرت أو اشترِ كرتك عبر المحافظ الإلكترونية فوراً.'
      : 'Welcome to our network portal. Enter your voucher or buy instantly via e-wallets.',
    religiousCard:
      '﴿ وَقُل رَّبِّ زِدْنِي عِلْمًا ﴾ — اللهم بارك لنا في أوقاتنا وأعمالنا.',
    continueTitle: isAr ? 'أكمل من حيث توقفت' : 'Continue Where You Left Off',
    continueMessage: isAr
      ? 'عد بسرعة إلى آخر كرت أو سرعة أو قسم استخدمته على هذا الجهاز.'
      : 'Jump right back to your last saved card, speed tier, or visited section.',
    supportPhone: '770000000',
    supportHours: isAr ? 'يومياً من 8 صباحاً حتى 11 مساءً' : 'Daily 8:00 AM – 11:00 PM',
    supportMessage: isAr
      ? 'فريق الدعم الفني جاهز لخدمتك وحل أي استفسار عبر الاتصال أو واتساب.'
      : 'Our support team is ready to assist you via call or WhatsApp.',
    promoBannerText: isAr
      ? 'عروض خاصة على الباقات الأسبوعية والشهرية — سرعة وثبات مضمون'
      : 'Special deals on weekly & monthly plans — guaranteed speed and stability',
    unifiedWalletCode: '100200',
    theme: {...DEFAULT_NETWORK_THEME},
    wallets: [
      {
        id: 'wal-default-1',
        name: isAr ? 'المحفظة الموحدة / بنك إلكتروني' : 'Unified E-Wallet / Mobile Bank',
        code: '100200',
        icon: 'wallet',
        note: isAr ? 'متاح 24 ساعة مجاناً بدون إنترنت' : 'Available 24/7 free offline',
        steps: [
          isAr
            ? 'افتح تطبيق المحفظة أو البنك الإلكتروني واختر الدفع للتجار / شراء كروت الإنترنت.'
            : 'Open your wallet app and select Merchant Payment / Wi-Fi Cards.',
          isAr
            ? 'أدخل كود الشبكة أو المحفظة الموضح أعلاه ثم اختر الباقة والمبلغ.'
            : 'Enter the wallet code shown above and choose your package amount.',
          isAr
            ? 'أكّد العملية وستصلك رسالة نصية برقم الكرت الرقمي للدخول فوراً.'
            : 'Confirm payment to receive your numeric voucher code immediately.',
        ],
      },
      {
        id: 'wal-default-2',
        name: isAr ? 'محفظة الدفع السريع' : 'Quick Pay Wallet',
        code: '200300',
        icon: 'smartphone',
        note: isAr ? 'تفعيل فوري للكروت الرقمية' : 'Instant digital voucher delivery',
        steps: [
          isAr ? 'اختر خدمة دفع الفواتير والشبكات.' : 'Select Network & Bills payment.',
          isAr ? 'أدخل رقم الكود 200300 وحدد قيمة الكرت المطلوب.' : 'Enter code 200300 and select card value.',
          isAr ? 'استخدم الرقم المرسل في خانة تسجيل الدخول بالكرت.' : 'Enter the received digits into the Card Login box.',
        ],
      },
    ],
    packages: [
      {
        id: 'pkg-default-1',
        name: isAr ? 'باقة الساعتين' : '2-Hour Pass',
        speedLabel: STANDARD_SPEED_TIERS[3].ar,
        durationLabel: isAr ? 'ساعتان' : '2 Hours',
        price: 100,
        currency: 'ريال',
        description: isAr ? 'مناسبة للتصفح السريع وتطبيقات التواصل' : 'Great for quick browsing & chat',
        featured: false,
      },
      {
        id: 'pkg-default-2',
        name: isAr ? 'باقة اليوم الكامل' : '24-Hour Pass',
        speedLabel: STANDARD_SPEED_TIERS[4].ar,
        durationLabel: isAr ? '24 ساعة' : '24 Hours',
        price: 250,
        currency: 'ريال',
        description: isAr ? 'سرعة عالية وثبات ممتاز طوال اليوم' : 'High speed all day long',
        featured: true,
      },
      {
        id: 'pkg-default-3',
        name: isAr ? 'الباقة الأسبوعية' : 'Weekly Pass',
        speedLabel: STANDARD_SPEED_TIERS[5].ar,
        durationLabel: isAr ? '7 أيام' : '7 Days',
        price: 1000,
        currency: 'ريال',
        description: isAr ? 'مخصصة للعمل والبث المتواصل' : 'Built for streaming & remote work',
        featured: false,
      },
      {
        id: 'pkg-default-4',
        name: isAr ? 'الباقة الشهرية الفائقة' : 'Monthly Ultra',
        speedLabel: STANDARD_SPEED_TIERS[6].ar,
        durationLabel: isAr ? '30 يوماً' : '30 Days',
        price: 3500,
        currency: 'ريال',
        description: isAr ? 'أعلى أولوية في السرعة والألعاب' : 'Top priority speed & low ping',
        featured: true,
      },
    ],
    posLocations: [
      {
        id: 'pos-default-1',
        name: isAr ? 'نقطة البيع الرئيسية' : 'Main Authorized Point of Sale',
        area: isAr ? 'الشارع العام — وسط الحي' : 'Main Street — Downtown',
        hours: isAr ? '7 صباحاً – 12 منتصف الليل' : '7:00 AM – 12:00 AM',
        phone: '770000001',
      },
    ],
    instructions: [
      {
        id: 'guide-default-1',
        question: isAr ? 'كيف أدخل بالإنترنت بعد شراء الكرت؟' : 'How do I connect after buying a voucher?',
        answer: isAr
          ? 'أدخل رقم الكرت المكون من 8 أو 9 أرقام في خانة الدخول، اختر السرعة المناسبة، ثم اضغط تسجيل الدخول والتحقق الفوري.'
          : 'Enter your 8- or 9-digit card number in the login field, select your speed tier, and tap Login & Verify.',
      },
      {
        id: 'guide-default-2',
        question: isAr ? 'هل تعمل تطبيقات المحافظ بدون رصيد إنترنت؟' : 'Do wallet apps work without internet balance?',
        answer: isAr
          ? 'نعم، تطبيقات المحافظ المدعومة مضافة ضمن قائمة الوصول المجاني في الراوتر لتتمكن من شراء الكرت في أي وقت.'
          : 'Yes, supported wallet apps are whitelisted on the router walled garden for free offline card purchases.',
      },
    ],
  };
}
