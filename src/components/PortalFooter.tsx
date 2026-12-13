import {FOOTER_CREDIT} from '../js/i18n';

export function PortalFooter() {
  return (
    <footer className="no-print mx-auto mt-10 w-full max-w-6xl px-4 pb-6 sm:px-6">
      <div className="gold-glow-footer rounded-2xl px-5 py-4 text-center">
        <p className="text-sm font-extrabold tracking-wide text-[#071024] sm:text-base">
          {FOOTER_CREDIT}
        </p>
      </div>
    </footer>
  );
}
