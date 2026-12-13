import {Building2, CreditCard, Landmark, Smartphone, Wallet} from 'lucide-react';

interface WalletIconBadgeProps {
  icon?: string;
  name: string;
  size?: 'sm' | 'md';
}

export const WALLET_ICON_PRESETS = [
  {id: 'wallet', labelAr: 'محفظة إلكترونية', labelEn: 'E-Wallet'},
  {id: 'landmark', labelAr: 'بنك / مصرف', labelEn: 'Bank'},
  {id: 'smartphone', labelAr: 'تطبيق جوال', labelEn: 'Mobile App'},
  {id: 'credit-card', labelAr: 'بطاقة دفع', labelEn: 'Payment Card'},
  {id: 'building', labelAr: 'صراف / وكيل', labelEn: 'Exchange / Agent'},
] as const;

export function WalletIconBadge({icon, name, size = 'md'}: WalletIconBadgeProps) {
  const boxCls = size === 'sm' ? 'h-9 w-9 rounded-xl' : 'h-11 w-11 rounded-xl';
  const iconCls = size === 'sm' ? 'h-4 w-4 light-gold-text' : 'h-5 w-5 light-gold-text';

  if (
    icon &&
    (/^https?:\/\//i.test(icon) ||
      /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(icon))
  ) {
    return (
      <img
        src={icon}
        alt={name}
        referrerPolicy="no-referrer"
        className={`${boxCls} shrink-0 border theme-border bg-[#070B16] object-cover`}
      />
    );
  }

  return (
    <div
      className={`${boxCls} flex shrink-0 items-center justify-center border theme-border bg-[#0A1328]/80`}
    >
      {icon === 'landmark' ? (
        <Landmark className={iconCls} />
      ) : icon === 'smartphone' ? (
        <Smartphone className={iconCls} />
      ) : icon === 'credit-card' ? (
        <CreditCard className={iconCls} />
      ) : icon === 'building' ? (
        <Building2 className={iconCls} />
      ) : (
        <Wallet className={iconCls} />
      )}
    </div>
  );
}
