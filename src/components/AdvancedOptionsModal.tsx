import {Sliders, X} from 'lucide-react';
import {getT} from '../js/i18n';
import type {AdvancedCardOptions, Language} from '../types/hotspot';

interface AdvancedOptionsModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  options: AdvancedCardOptions;
  onChange: (next: AdvancedCardOptions) => void;
}

export function AdvancedOptionsModal({
  open,
  onClose,
  lang,
  options,
  onChange,
}: AdvancedOptionsModalProps) {
  const t = getT(lang);
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="luxury-surface-elevated flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl sm:rounded-2xl">
        <div className="gold-card flex items-center justify-between rounded-t-3xl border-b-2 theme-border-strong px-5 py-4 sm:rounded-t-2xl">
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 light-gold-text" />
            <h3 className="light-gold-text text-base font-extrabold">{t.advTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="gold-inner-dark flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl light-gold-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto p-5">
          {/* 1. Disable Updates */}
          <label className="gold-option-card flex cursor-pointer items-center justify-between gap-4 rounded-2xl p-4">
            <div>
              <div className="light-gold-text text-sm font-extrabold">{t.advDisableUpdates}</div>
              <div className="mt-0.5 text-xs font-medium text-[#CBD5E1]">{t.advDisableUpdatesDesc}</div>
            </div>
            <input
              type="checkbox"
              checked={options.disableUpdates}
              onChange={(e) => onChange({...options, disableUpdates: e.target.checked})}
              className="h-5 w-5 accent-[var(--theme-gold-light)]"
            />
          </label>

          {/* 2. WhatsApp & Facebook Card */}
          <div className="gold-option-card rounded-2xl p-4">
            <label className="light-gold-text mb-2 block text-sm font-extrabold">
              {t.advSocialLabel}
            </label>
            <select
              value={options.whatsappFacebookMode}
              onChange={(e) =>
                onChange({
                  ...options,
                  whatsappFacebookMode: e.target.value as AdvancedCardOptions['whatsappFacebookMode'],
                })
              }
              className="theme-input min-h-[44px] w-full rounded-xl px-3 text-sm font-semibold"
            >
              <option value="normal">{t.advSocialNormal}</option>
              <option value="social_only">{t.advSocialOnly}</option>
            </select>
          </div>

          {/* 3. Number of Users */}
          <div className="gold-option-card rounded-2xl p-4">
            <label className="light-gold-text mb-2 block text-sm font-extrabold">
              {t.advUsersLabel}
            </label>
            <select
              value={options.userCount}
              onChange={(e) =>
                onChange({
                  ...options,
                  userCount: e.target.value as AdvancedCardOptions['userCount'],
                })
              }
              className="theme-input min-h-[44px] w-full rounded-xl px-3 text-sm font-semibold"
            >
              <option value="default">{t.advUsersDefault}</option>
              <option value="1">{t.advUsers1}</option>
              <option value="2">{t.advUsers2}</option>
              <option value="3">{t.advUsers3}</option>
              <option value="4">{t.advUsers4}</option>
              <option value="5">{t.advUsers5}</option>
            </select>
          </div>

          {/* 4. Device Binding */}
          <div className="gold-option-card rounded-2xl p-4">
            <label className="light-gold-text mb-2 block text-sm font-extrabold">
              {t.advDeviceLabel}
            </label>
            <select
              value={options.deviceBinding}
              onChange={(e) =>
                onChange({
                  ...options,
                  deviceBinding: e.target.value as AdvancedCardOptions['deviceBinding'],
                })
              }
              className="theme-input min-h-[44px] w-full rounded-xl px-3 text-sm font-semibold"
            >
              <option value="none">{t.advDeviceNone}</option>
              <option value="bind">{t.advDeviceBind}</option>
              <option value="unbind">{t.advDeviceUnbind}</option>
            </select>
          </div>

          {/* 5. VPN for Gaming & Calls */}
          <div className="gold-option-card rounded-2xl p-4">
            <label className="light-gold-text mb-2 block text-sm font-extrabold">
              {t.advVpnLabel}
            </label>
            <select
              value={options.vpnMode}
              onChange={(e) =>
                onChange({
                  ...options,
                  vpnMode: e.target.value as AdvancedCardOptions['vpnMode'],
                })
              }
              className="theme-input min-h-[44px] w-full rounded-xl px-3 text-sm font-semibold"
            >
              <option value="gaming_calls">{t.advVpnEnable}</option>
              <option value="disable_all">{t.advVpnDisable}</option>
            </select>
          </div>
        </div>

        <div className="border-t-2 theme-border-strong px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] w-full rounded-xl gold-gradient-bg text-sm font-extrabold"
          >
            {t.saveOptions}
          </button>
        </div>
      </div>
    </div>
  );
}
