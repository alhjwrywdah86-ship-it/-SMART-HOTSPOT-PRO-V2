import {FOOTER_CREDIT} from '../js/i18n';

export function PortalFooter() {
  return (
    <footer className="no-print mt-12 border-t border-[#D4AF37]/20 bg-[#060608] px-4 py-5 text-center">
      <p className="mx-auto max-w-4xl text-xs font-semibold tracking-wide text-[#D4AF37] sm:text-sm">
        {FOOTER_CREDIT}
      </p>
    </footer>
  );
}
