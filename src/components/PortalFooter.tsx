import {FOOTER_CREDIT} from '../js/i18n';

export function PortalFooter() {
  return (
    <footer
      className="no-print mt-12 border-t theme-border px-4 py-5 text-center"
      style={{backgroundColor: 'color-mix(in srgb, var(--theme-bg) 96%, #000)'}}
    >
      <p className="light-gold-text mx-auto max-w-4xl text-xs font-semibold tracking-wide sm:text-sm">
        {FOOTER_CREDIT}
      </p>
    </footer>
  );
}
