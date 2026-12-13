import {AlertTriangle, Home, RefreshCw, ShieldCheck} from 'lucide-react';
import {Component, type ErrorInfo, type ReactNode} from 'react';
import {FOOTER_CREDIT} from '../js/i18n';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack: string;
  showDetails: boolean;
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      errorStack: '',
      showDetails: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<AppErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unknown runtime error',
      errorStack: error?.stack || '',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('SMART HOTSPOT PRO Boundary caught error:', error, errorInfo);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        lang="ar"
        className="flex min-h-screen flex-col justify-between bg-[#0A1120] text-[#F8FAFC]"
      >
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-10">
          <div className="luxury-surface-elevated w-full rounded-3xl p-6 sm:p-8">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border theme-border bg-[#091122]">
                <AlertTriangle className="h-6 w-6 light-gold-text" />
              </div>
              <div>
                <h1 className="font-display text-lg font-bold gold-gradient-text sm:text-xl">
                  شاشة تشخيص النظام · System Diagnostic Screen
                </h1>
                <p className="text-xs text-[#C8C2B4]">
                  تعذر تحميل جزء من الواجهة أو توجد إعدادات ناقصة — Diagnostic details below
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-2xl border border-red-500/35 bg-red-950/30 p-4 text-xs sm:text-sm">
              <div className="font-bold text-red-200">
                حدث خطأ غير متوقع / Unexpected Runtime Error:
              </div>
              <div className="font-mono-num break-words text-red-100" dir="ltr">
                {this.state.errorMessage}
              </div>
            </div>

            <p className="mt-4 text-xs leading-relaxed text-[#C8C2B4]">
              تلميح: إذا كنت تشغّل البوابة عبر GitHub Pages بدون خادم سحابي، يعمل النظام تلقائياً
              بالوضع المحلي عبر متصفحك. يمكنك إعادة تحميل الصفحة أو فتح لوحة الإدارة لتهيئة شبكتك.
              <br />
              <span dir="ltr" className="mt-1 inline-block text-[#A39E93]">
                Tip: On static GitHub Pages without a backend server, the app uses automatic local
                storage fallback. Reload or open the Admin Console to configure your network.
              </span>
            </p>

            {this.state.errorStack && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() =>
                    this.setState((prev) => ({showDetails: !prev.showDetails}))
                  }
                  className="text-xs font-semibold text-[#F0CF6B] hover:underline"
                >
                  {this.state.showDetails
                    ? 'إخفاء التفاصيل التقنية / Hide Technical Details'
                    : 'عرض التفاصيل التقنية / Show Technical Details'}
                </button>
                {this.state.showDetails && (
                  <pre
                    dir="ltr"
                    className="font-mono-num mt-2 max-h-48 overflow-auto rounded-xl border border-[#D4AF37]/20 bg-[#0A0A0E] p-3 text-[11px] text-[#C8C2B4]"
                  >
                    {this.state.errorStack}
                  </pre>
                )}
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl gold-gradient-bg px-4 text-xs font-bold"
              >
                <RefreshCw className="h-4 w-4" />
                <span>إعادة التحميل / Reload</span>
              </button>
              <a
                href="./index.html"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37]/30 bg-[#15151C] px-4 text-xs font-semibold text-[#F5F3EE] hover:border-[#D4AF37]"
              >
                <Home className="h-4 w-4 text-[#D4AF37]" />
                <span>بوابة المشتركين / Portal</span>
              </a>
              <a
                href="./admin.html"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37]/30 bg-[#15151C] px-4 text-xs font-semibold text-[#F5F3EE] hover:border-[#D4AF37]"
              >
                <ShieldCheck className="h-4 w-4 text-[#D4AF37]" />
                <span>لوحة الإدارة / Admin</span>
              </a>
            </div>
          </div>
        </main>

        <footer className="mx-auto w-full max-w-2xl px-4 pb-6">
          <div className="gold-glow-footer rounded-2xl px-5 py-4 text-center">
            <p className="text-sm font-extrabold tracking-wide text-[#071024] sm:text-base">
              {FOOTER_CREDIT}
            </p>
          </div>
        </footer>
      </div>
    );
  }
}
